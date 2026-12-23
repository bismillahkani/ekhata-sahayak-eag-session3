// Replays the demo conversation with a SCRIPTED model (no LLM, no key) through
// the real agent loop, real tools, the real mock portal page and server, and
// writes the log to logs/. Useful to see the exact shape of a run.
//
//   npm run replay
//
// For real LLM logs, use `npm run live` (needs a Gemini key in .env).

import { writeFile, mkdir } from "node:fs/promises";
import { startPortal, openPage, makeNodeCtx, userTicksDeclaration } from "./lib/node-harness.js";
import { makeScriptedModel } from "./lib/scripted-model.js";
import { logToMarkdown } from "./lib/log-to-md.js";
import { runAgent, toFunctionDeclarations } from "../src/lib/agent.js";
import { TOOLS } from "../src/lib/tools.js";
import { SYSTEM_INSTRUCTION } from "../src/lib/prompt.js";
import { DEMO_PROFILE } from "../src/lib/profile.js";

let t = Date.UTC(2026, 11, 23, 12, 0, 0);
const portal = await startPortal({ stageSeconds: 40, now: () => t });
const dom = await openPage(portal.url + "/");
const log = [];
const history = [];
const ctx = makeNodeCtx({
  dom,
  portalBase: portal.url,
  profile: DEMO_PROFILE,
  confirm: async ({ title }) => {
    log.push({ t: new Date().toISOString(), type: "user_confirmation", title, answer: "submit" });
    return true;
  },
});
const callModel = makeScriptedModel();
const run = (userMessage) => runAgent({ callModel, tools: TOOLS, ctx, history, log, userMessage, systemInstruction: SYSTEM_INSTRUCTION });

await run("Fill my e-Khata application from my saved details.");
userTicksDeclaration(dom);
log.push({ t: new Date().toISOString(), type: "user_action", text: "The user read the declaration and ticked it on the page." });
await run("I've read the declaration and ticked it. Please submit.");
t += 50_000;
log.push({ t: new Date().toISOString(), type: "user_action", text: "About a minute later." });
await run("What's the status of my application now?");

dom.window.close();
await portal.close();

const note = "SCRIPTED replay: the model's replies come from scripts/lib/scripted-model.js, not from an LLM. Tools, page and portal are real.";
await mkdir(new URL("../logs/", import.meta.url), { recursive: true });
const data = { app: "e-Khata Sahayak", model: "scripted (no LLM)", note, system_instruction: SYSTEM_INSTRUCTION, tools: toFunctionDeclarations(TOOLS), events: log, contents: history };
await writeFile(new URL("../logs/sample-scripted-run.json", import.meta.url), JSON.stringify(data, null, 2) + "\n");
await writeFile(new URL("../logs/sample-scripted-run.md", import.meta.url), logToMarkdown({ title: "Scripted replay of the demo on the mock portal", model: "scripted (no LLM)", note, events: log }));
console.log(`Wrote logs/sample-scripted-run.json and .md (${log.length} events, ${callModel.requests.length} model calls).`);
