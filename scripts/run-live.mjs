// Runs the same demo with the REAL Gemini model from the terminal and saves the
// LLM log to logs/. The agent loop, tools, portal page (jsdom) and mock portal
// server are the same code the extension uses.
//
//   cp .env.example .env        # put your Gemini key in .env (never commit it)
//   npm run live                # asks you before submitting and before ticking
//   npm run live -- --yes       # you agree up front: tick the mock declaration and submit
//
// You play the applicant: on this mock page the script ticks the declaration
// and presses Submit in the confirm step only with your answer (or --yes).

import { writeFile, mkdir } from "node:fs/promises";
import readline from "node:readline/promises";
import { startPortal, openPage, makeNodeCtx, userTicksDeclaration } from "./lib/node-harness.js";
import { logToMarkdown } from "./lib/log-to-md.js";
import { runAgent, toFunctionDeclarations } from "../src/lib/agent.js";
import { makeGeminiCaller, DEFAULT_MODEL } from "../src/lib/gemini.js";
import { TOOLS } from "../src/lib/tools.js";
import { SYSTEM_INSTRUCTION } from "../src/lib/prompt.js";
import { DEMO_PROFILE } from "../src/lib/profile.js";

const yesToAll = process.argv.includes("--yes");
const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
if (!apiKey) {
  console.error("Set GEMINI_API_KEY in .env first (see .env.example).");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const askYes = async (q) => yesToAll || /^y/i.test(await rl.question(`${q} [y/N] `));

const portal = await startPortal({ stageSeconds: 15 });
const dom = await openPage(portal.url + "/");
const log = [];
const history = [];
const ctx = makeNodeCtx({
  dom,
  portalBase: portal.url,
  profile: DEMO_PROFILE,
  confirm: async ({ title, summary }) => {
    console.log(`\n⚠️  ${title}\n${summary}\n`);
    const yes = await askYes("Submit on the mock portal?");
    log.push({ t: new Date().toISOString(), type: "user_confirmation", title, answer: yes ? "submit" : "cancel" });
    return yes;
  },
});

function print(e) {
  if (e.type === "user") console.log(`\n👤 ${e.text}`);
  else if (e.type === "model" && e.text && e.function_calls.length) console.log(`🧠 ${e.text}`);
  else if (e.type === "tool_call") console.log(`🔧 ${e.name} ${JSON.stringify(e.args).slice(0, 300)}`);
  else if (e.type === "tool_result") console.log(e.ok ? `✅ ${e.name} (${e.ms} ms)` : `❌ ${e.name}: ${e.result.error}`);
  else if (e.type === "final") console.log(`💬 ${e.text}`);
  else if (e.type === "error" || e.type === "gave_up") console.log(`⚠️  ${e.message}`);
}

const callModel = makeGeminiCaller({ apiKey, model });
const run = (userMessage) => runAgent({ callModel, tools: TOOLS, ctx, history, log, userMessage, systemInstruction: SYSTEM_INSTRUCTION, onEvent: print });

try {
  await run("What is this page asking for? Show English labels on the form.");
  await run("Fill my e-Khata application from my saved details.");
  if (await askYes("\nYou are the applicant on this MOCK page. Tick the declaration?")) {
    userTicksDeclaration(dom);
    log.push({ t: new Date().toISOString(), type: "user_action", text: "The user read the declaration and ticked it on the page." });
    await run("I've read the declaration and ticked it. Please submit.");
    console.log("\n(waiting 20 seconds so the mock status moves on)");
    await new Promise((r) => setTimeout(r, 20_000));
    log.push({ t: new Date().toISOString(), type: "user_action", text: "About 20 seconds later." });
    await run("What's the status of my application now?");
  }
  await run("Check the status of EK-2026-004211 and explain it in English.");
} finally {
  rl.close();
  dom.window.close();
  await portal.close();
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const base = `live-${model.replace(/[^a-z0-9.-]/gi, "_")}-${stamp}`;
await mkdir(new URL("../logs/", import.meta.url), { recursive: true });
const data = { app: "e-Khata Sahayak", model, system_instruction: SYSTEM_INSTRUCTION, tools: toFunctionDeclarations(TOOLS), events: log, contents: history };
await writeFile(new URL(`../logs/${base}.json`, import.meta.url), JSON.stringify(data, null, 2) + "\n");
await writeFile(new URL(`../logs/${base}.md`, import.meta.url), logToMarkdown({ title: `Live run with ${model} on the mock portal`, model, events: log }));
console.log(`\nSaved logs/${base}.json and logs/${base}.md`);
