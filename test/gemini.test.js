import { test } from "node:test";
import assert from "node:assert/strict";
import { makeGeminiCaller } from "../src/lib/gemini.js";
import { toFunctionDeclarations } from "../src/lib/agent.js";
import { TOOLS } from "../src/lib/tools.js";

const ok = (body) => new Response(JSON.stringify(body), { status: 200 });

test("sends key in a header, full contents, tools and the system instruction", async () => {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, init });
    return ok({ candidates: [{ content: { role: "model", parts: [{ functionCall: { name: "read_page", args: {} } }] }, finishReason: "STOP" }], usageMetadata: { totalTokenCount: 10 } });
  };
  const call = makeGeminiCaller({ apiKey: "test-key", model: "gemini-test", fetchImpl });
  const contents = [{ role: "user", parts: [{ text: "hi" }] }];
  const r = await call({ contents, tools: toFunctionDeclarations(TOOLS), systemInstruction: "sys" });
  assert.match(seen[0].url, /models\/gemini-test:generateContent$/);
  assert.ok(!seen[0].url.includes("test-key"));
  assert.equal(seen[0].init.headers["x-goog-api-key"], "test-key");
  const body = JSON.parse(seen[0].init.body);
  assert.deepEqual(body.contents, contents);
  assert.equal(body.tools[0].functionDeclarations.length, TOOLS.length);
  assert.equal(body.systemInstruction.parts[0].text, "sys");
  assert.equal(r.content.parts[0].functionCall.name, "read_page");
  assert.equal(r.usage.totalTokenCount, 10);
});

test("API errors and blocked prompts become readable errors", async () => {
  const e429 = makeGeminiCaller({ apiKey: "k", fetchImpl: async () => new Response("quota", { status: 429 }) });
  await assert.rejects(e429({ contents: [] }), /Gemini API error 429: quota/);
  const blocked = makeGeminiCaller({ apiKey: "k", fetchImpl: async () => ok({ promptFeedback: { blockReason: "SAFETY" } }) });
  await assert.rejects(blocked({ contents: [] }), /blocked: SAFETY/);
});

test("no key gives a clear message", () => {
  assert.throws(() => makeGeminiCaller({ apiKey: "" }), /Options page/);
});
