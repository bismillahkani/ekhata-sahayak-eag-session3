// Side panel: the chat, the visible reasoning chain (every model turn, tool
// call and tool result), the submit confirmation, and the status watches.

import { runAgent, toFunctionDeclarations } from "./lib/agent.js";
import { makeGeminiCaller, DEFAULT_MODEL } from "./lib/gemini.js";
import { TOOLS } from "./lib/tools.js";
import { SYSTEM_INSTRUCTION } from "./lib/prompt.js";
import { makeChromeCtx, DEFAULT_PORTAL_BASE, ALLOWED_PORTALS } from "./lib/chrome-ctx.js";

const chain = document.getElementById("chain");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");

let history = [];        // Gemini contents: the FULL conversation, re-sent every call
let log = [];            // every event, for the downloadable LLM log
let sessionStarted = new Date().toISOString();
let modelName = DEFAULT_MODEL;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function card(cls, head, meta) {
  const c = el("div", `card ${cls}`);
  const h = el("div", "head");
  h.append(el("span", "", head));
  if (meta) h.append(el("span", "meta", meta));
  c.append(h);
  chain.append(c);
  chain.scrollTop = chain.scrollHeight;
  return c;
}

function pre(obj) {
  return el("pre", "", typeof obj === "string" ? obj : JSON.stringify(obj, null, 2));
}

function render(e) {
  if (e.type === "user") card("user", e.text);
  else if (e.type === "calling_model") card("sys", `Step ${e.step}: sending ${e.history_length} messages (full history) to Gemini…`);
  else if (e.type === "model") {
    if (e.text && e.function_calls.length) {
      const c = card("thinking", "🧠 Model says");
      c.append(el("div", "body", e.text));
    }
  } else if (e.type === "tool_call") {
    const c = card("call", `🔧 ${e.name}`, `step ${e.step}`);
    c.append(pre(e.args));
  } else if (e.type === "tool_result") {
    const c = card(e.ok ? "ok" : "fail", `${e.ok ? "✅" : "❌"} ${e.name} ${e.ok ? "result" : "error"}`, `${e.ms} ms`);
    if (!e.ok) c.append(el("div", "body", e.result.error));
    else {
      const d = el("details");
      d.append(el("summary", "", "Show result"));
      d.append(pre(e.result));
      c.append(d);
    }
  } else if (e.type === "final") {
    const c = card("final", "💬 Answer", `${e.step} model call(s)`);
    c.append(el("div", "body", e.text));
  } else if (e.type === "model_empty") card("fail", `Model sent an empty reply (${e.finishReason}); asking it again.`);
  else if (e.type === "error") card("fail", `Error: ${e.message}`);
  else if (e.type === "gave_up") card("fail", e.message);
}

// Shows the summary and waits for the user's own click. Nothing is submitted without it.
function confirmInPanel({ title, summary }) {
  return new Promise((resolve) => {
    const c = card("confirm", `⚠️ ${title}`);
    c.append(el("div", "body", summary));
    c.append(el("div", "body", "Check the form on the page too. Only you can decide to submit."));
    const yes = el("button", "yes", "Submit on the portal");
    const no = el("button", "no", "Cancel");
    const done = (v) => {
      yes.disabled = no.disabled = true;
      c.append(el("div", "body", v ? "You chose: Submit." : "You chose: Cancel."));
      log.push({ t: new Date().toISOString(), type: "user_confirmation", title, answer: v ? "submit" : "cancel" });
      resolve(v);
    };
    yes.onclick = () => done(true);
    no.onclick = () => done(false);
    c.append(yes, no);
    chain.scrollTop = chain.scrollHeight;
  });
}

async function ask(text) {
  if (!text.trim()) return;
  document.querySelector(".hint")?.remove();
  sendBtn.disabled = true;
  input.value = "";
  try {
    const s = await chrome.storage.local.get(["apiKey", "model", "maxSteps", "portalBase"]);
    modelName = s.model || DEFAULT_MODEL;
    const callModel = makeGeminiCaller({ apiKey: s.apiKey, model: modelName });
    const ctx = makeChromeCtx({ portalBase: s.portalBase || DEFAULT_PORTAL_BASE, confirm: confirmInPanel });
    await runAgent({
      callModel,
      tools: TOOLS,
      ctx,
      history,
      log,
      userMessage: text,
      systemInstruction: SYSTEM_INSTRUCTION,
      maxSteps: Number(s.maxSteps) || 12,
      onEvent: render,
    });
  } catch (e) {
    card("fail", e.message);
    if (/API key/.test(e.message)) {
      const b = el("button", "chip", "Open Options to add your key");
      b.onclick = () => chrome.runtime.openOptionsPage();
      chain.lastChild.append(b);
    }
  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
}

document.getElementById("ask").addEventListener("submit", (e) => {
  e.preventDefault();
  ask(input.value);
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    ask(input.value);
  }
});
document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));
document.getElementById("options").onclick = () => chrome.runtime.openOptionsPage();
document.getElementById("reset").onclick = () => {
  history = [];
  log = [];
  sessionStarted = new Date().toISOString();
  chain.textContent = "";
  card("sys", "New conversation.");
};

document.getElementById("download").onclick = () => {
  const data = {
    app: "e-Khata Sahayak",
    model: modelName,
    started_at: sessionStarted,
    saved_at: new Date().toISOString(),
    system_instruction: SYSTEM_INSTRUCTION,
    tools: toFunctionDeclarations(TOOLS),
    events: log,
    contents: history,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = el("a");
  a.href = url;
  a.download = `ekhata-llm-log-${sessionStarted.replace(/[:.]/g, "-")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

// Which tab will the tools act on?
async function showTab() {
  const box = document.getElementById("tabinfo");
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  let origin = "";
  try { origin = new URL(tab?.url || "").origin; } catch {}
  const ok = ALLOWED_PORTALS.includes(origin);
  box.textContent = ok ? `Working on: ${tab.title || tab.url}` : "The active tab isn't the portal. Open http://localhost:8787 to use the page tools.";
  box.classList.toggle("bad", !ok);
}
chrome.tabs.onActivated.addListener(showTab);
chrome.tabs.onUpdated.addListener((_id, info) => info.status === "complete" && showTab());
showTab();

// Status watches, updated by the service worker.
async function showWatches() {
  const { watches = {} } = await chrome.storage.local.get("watches");
  const box = document.getElementById("watches");
  box.textContent = "";
  for (const [app, w] of Object.entries(watches)) {
    const last = w.updates?.[w.updates.length - 1];
    const line = el("div", "watch", `🔔 ${app}: ${w.last_stage_en}${last ? ` (step ${last.step}/${last.total_steps})` : ""}${w.done ? " · finished" : ` · checking every ${w.every_minutes} min`}`);
    box.append(line);
  }
}
chrome.storage.onChanged.addListener((changes) => {
  if (!changes.watches) return;
  const before = changes.watches.oldValue || {};
  for (const [app, w] of Object.entries(changes.watches.newValue || {})) {
    const prev = before[app];
    if (prev && w.updates?.length > (prev.updates?.length || 0)) {
      const u = w.updates[w.updates.length - 1];
      const c = card("ok", `🔔 Status update for ${app}`, `step ${u.step}/${u.total_steps}`);
      c.append(el("div", "body", `${u.stage_en} (${u.status_kn})`));
      log.push({ t: new Date().toISOString(), type: "watch_update", application_number: app, ...u });
    }
  }
  showWatches();
});
showWatches();
