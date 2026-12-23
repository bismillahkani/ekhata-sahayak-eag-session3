// The agent loop.
//
//   user message ──► Gemini (FULL history + tool declarations)
//                       │
//          text only? ──┴── function calls?
//              │                 │
//         final answer     validate args ─► run tool (or error) ─► results
//                                │
//                 append model turn + tool results to history ─► call Gemini again
//
// Every model turn and every tool result is kept in `history` and re-sent on
// the next call, so the model always sees the whole chain. Each step is
// reported through onEvent (the side panel draws it) and recorded in `log`.
// `callModel` is injected, so tests run the loop with a scripted model.

import { validateArgs, toGeminiSchema } from "./validate.js";
import { ToolError } from "./tools.js";

export const DEFAULT_MAX_STEPS = 12;

/** Gemini function declarations for a list of tools. */
export function toFunctionDeclarations(tools) {
  return tools.map((t) => {
    const decl = { name: t.name, description: t.description };
    if (t.parameters && Object.keys(t.parameters.properties || {}).length) decl.parameters = toGeminiSchema(t.parameters);
    return decl;
  });
}

/** Validate and run one function call. Never throws; errors become results. */
export async function executeToolCall(call, tools, ctx) {
  const tool = tools.find((t) => t.name === call.name);
  if (!tool) {
    return { error: `Unknown tool "${call.name}". Available tools: ${tools.map((t) => t.name).join(", ")}.` };
  }
  const args = call.args ?? {};
  const problems = validateArgs(tool.parameters || { type: "object", properties: {} }, args);
  if (problems.length) {
    return { error: `Invalid arguments for ${tool.name}: ${problems.join("; ")}. Fix them and call ${tool.name} again.` };
  }
  try {
    return await tool.run(args, ctx);
  } catch (e) {
    if (e instanceof ToolError) return { error: e.message };
    return { error: `${tool.name} failed unexpectedly: ${e.message}. You may retry once; if it fails again, tell the user.` };
  }
}

/**
 * Run one user turn to completion.
 * @param {object} o
 * @param {(req: {contents: object[], tools: object[], systemInstruction: string}) => Promise<{content: object, usage?: object, finishReason?: string}>} o.callModel
 * @param {object[]} o.tools          tool definitions (tools.js)
 * @param {object} o.ctx              tool context
 * @param {object[]} o.history        Gemini `contents`; appended to in place
 * @param {string} o.userMessage
 * @param {string} o.systemInstruction
 * @param {number} [o.maxSteps]       model calls allowed for this turn
 * @param {(e: object) => void} [o.onEvent]
 * @param {object[]} [o.log]          event log; appended to in place
 */
export async function runAgent({ callModel, tools, ctx, history, userMessage, systemInstruction, maxSteps = DEFAULT_MAX_STEPS, onEvent = () => {}, log = [] }) {
  const declarations = toFunctionDeclarations(tools);
  const emit = (event) => {
    const e = { t: new Date().toISOString(), ...event };
    log.push(e);
    onEvent(e);
  };

  history.push({ role: "user", parts: [{ text: userMessage }] });
  emit({ type: "user", text: userMessage });

  for (let step = 1; step <= maxSteps; step++) {
    emit({ type: "calling_model", step, history_length: history.length });
    let reply;
    try {
      reply = await callModel({ contents: history, tools: declarations, systemInstruction });
    } catch (e) {
      emit({ type: "error", step, message: e.message });
      return { ok: false, error: e.message, history, log };
    }

    const parts = reply?.content?.parts;
    if (!Array.isArray(parts) || parts.length === 0) {
      // Empty or malformed reply (e.g. MALFORMED_FUNCTION_CALL). Tell the model and go again.
      emit({ type: "model_empty", step, finishReason: reply?.finishReason ?? "unknown" });
      history.push({ role: "user", parts: [{ text: `Your last reply was empty or malformed (finish reason: ${reply?.finishReason ?? "unknown"}). Call one tool with valid arguments, or answer the user in plain text.` }] });
      continue;
    }

    // Keep the model's turn exactly as sent (Gemini 3 needs its thought signatures back).
    history.push({ role: "model", parts });
    const text = parts.filter((p) => typeof p.text === "string" && !p.thought).map((p) => p.text).join("").trim();
    const calls = parts.filter((p) => p.functionCall).map((p) => p.functionCall);
    emit({ type: "model", step, text, function_calls: calls.map((c) => ({ name: c.name, args: c.args ?? {} })), usage: reply.usage, finishReason: reply.finishReason });

    if (calls.length === 0) {
      emit({ type: "final", step, text });
      return { ok: true, text, history, log, steps: step };
    }

    const responses = [];
    for (const call of calls) {
      emit({ type: "tool_call", step, name: call.name, args: call.args ?? {} });
      const started = Date.now();
      const result = await executeToolCall(call, tools, ctx);
      emit({ type: "tool_result", step, name: call.name, ok: !result?.error, result, ms: Date.now() - started });
      const fr = { name: call.name, response: result?.error ? { error: result.error } : { result } };
      if (call.id) fr.id = call.id;
      responses.push({ functionResponse: fr });
    }
    history.push({ role: "user", parts: responses });
  }

  emit({ type: "gave_up", step: maxSteps, message: `Stopped after ${maxSteps} model calls without a final answer.` });
  return { ok: false, error: `Stopped after ${maxSteps} steps`, history, log };
}
