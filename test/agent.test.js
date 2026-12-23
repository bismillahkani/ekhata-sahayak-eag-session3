import { test } from "node:test";
import assert from "node:assert/strict";
import { runAgent, executeToolCall, toFunctionDeclarations } from "../src/lib/agent.js";
import { ToolError } from "../src/lib/tools.js";

const echo = {
  name: "echo",
  description: "Echo text back",
  parameters: { type: "object", properties: { text: { type: "string", minLength: 1 } }, required: ["text"] },
  async run({ text }) { return { echoed: text }; },
};
const broken = { name: "broken", description: "x", parameters: { type: "object", properties: {} }, async run() { throw new ToolError("Helpful message for the model"); } };
const crashy = { name: "crashy", description: "x", parameters: { type: "object", properties: {} }, async run() { throw new TypeError("boom"); } };

function scripted(replies) {
  const requests = [];
  const call = async (req) => {
    requests.push(structuredClone(req));
    const r = replies.shift();
    return typeof r === "function" ? r(req) : { content: { role: "model", parts: r } };
  };
  call.requests = requests;
  return call;
}

test("loops: tool call, result back to the model, then final answer", async () => {
  const callModel = scripted([
    [{ text: "I'll echo." }, { functionCall: { name: "echo", args: { text: "hi" } } }],
    [{ text: "The tool said hi." }],
  ]);
  const events = [];
  const history = [];
  const r = await runAgent({ callModel, tools: [echo], ctx: {}, history, userMessage: "say hi", systemInstruction: "sys", onEvent: (e) => events.push(e.type) });
  assert.equal(r.ok, true);
  assert.equal(r.text, "The tool said hi.");
  assert.deepEqual(events, ["user", "calling_model", "model", "tool_call", "tool_result", "calling_model", "model", "final"]);
  // second call carries the FULL history: user, model turn with the call, tool result
  const second = callModel.requests[1].contents;
  assert.equal(second.length, 3);
  assert.deepEqual(second[2].parts[0].functionResponse, { name: "echo", response: { result: { echoed: "hi" } } });
  assert.equal(callModel.requests[0].systemInstruction, "sys");
  assert.equal(callModel.requests[0].tools[0].name, "echo");
});

test("history keeps growing across user turns and is re-sent every call", async () => {
  const callModel = scripted([[{ text: "one" }], [{ text: "two" }]]);
  const history = [];
  await runAgent({ callModel, tools: [echo], ctx: {}, history, userMessage: "a" });
  await runAgent({ callModel, tools: [echo], ctx: {}, history, userMessage: "b" });
  assert.equal(callModel.requests[1].contents.length, 3);
  assert.equal(callModel.requests[1].contents[0].parts[0].text, "a");
});

test("model parts are kept verbatim (thought signatures survive) and call ids are echoed", async () => {
  const callModel = scripted([
    [{ functionCall: { id: "c1", name: "echo", args: { text: "x" } }, thoughtSignature: "SIG" }],
    [{ text: "ok" }],
  ]);
  const history = [];
  await runAgent({ callModel, tools: [echo], ctx: {}, history, userMessage: "go" });
  assert.equal(history[1].parts[0].thoughtSignature, "SIG");
  assert.equal(history[2].parts[0].functionResponse.id, "c1");
});

test("bad arguments, unknown tools and tool errors go back to the model as helpful errors", async () => {
  assert.match((await executeToolCall({ name: "nope", args: {} }, [echo], {})).error, /Unknown tool "nope". Available tools: echo/);
  assert.match((await executeToolCall({ name: "echo", args: {} }, [echo], {})).error, /Invalid arguments for echo: args.text is required/);
  assert.equal((await executeToolCall({ name: "broken", args: {} }, [broken], {})).error, "Helpful message for the model");
  assert.match((await executeToolCall({ name: "crashy", args: {} }, [crashy], {})).error, /crashy failed unexpectedly: boom/);
});

test("the model can recover from a tool error in the next step", async () => {
  const callModel = scripted([
    [{ functionCall: { name: "echo", args: {} } }],
    (req) => {
      const err = req.contents.at(-1).parts[0].functionResponse.response.error;
      assert.match(err, /required/);
      return { content: { role: "model", parts: [{ functionCall: { name: "echo", args: { text: "fixed" } } }] } };
    },
    [{ text: "fixed it" }],
  ]);
  const r = await runAgent({ callModel, tools: [echo], ctx: {}, history: [], userMessage: "go" });
  assert.equal(r.text, "fixed it");
  assert.equal(r.log.filter((e) => e.type === "tool_result" && !e.ok).length, 1);
});

test("several calls in one turn all run and all results go back together", async () => {
  const callModel = scripted([
    [{ functionCall: { name: "echo", args: { text: "a" } } }, { functionCall: { name: "echo", args: { text: "b" } } }],
    [{ text: "done" }],
  ]);
  const history = [];
  await runAgent({ callModel, tools: [echo], ctx: {}, history, userMessage: "go" });
  assert.equal(history[2].parts.length, 2);
});

test("empty replies are retried, and the loop stops at maxSteps", async () => {
  const callModel = scripted([{ content: { parts: [] }, finishReason: "MALFORMED_FUNCTION_CALL" }, [{ text: "ok now" }]]);
  const r = await runAgent({ callModel, tools: [echo], ctx: {}, history: [], userMessage: "go" });
  assert.equal(r.text, "ok now");

  const forever = async () => ({ content: { parts: [{ functionCall: { name: "echo", args: { text: "x" } } }] } });
  const g = await runAgent({ callModel: forever, tools: [echo], ctx: {}, history: [], userMessage: "go", maxSteps: 3 });
  assert.equal(g.ok, false);
  assert.equal(g.log.at(-1).type, "gave_up");
});

test("a model API error ends the turn with the message", async () => {
  const r = await runAgent({ callModel: async () => { throw new Error("Gemini API error 429"); }, tools: [echo], ctx: {}, history: [], userMessage: "go" });
  assert.equal(r.ok, false);
  assert.match(r.error, /429/);
});

test("declarations omit parameters for tools without arguments", () => {
  const d = toFunctionDeclarations([echo, broken]);
  assert.ok(d[0].parameters);
  assert.equal(d[1].parameters, undefined);
});
