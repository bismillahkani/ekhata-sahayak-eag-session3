// Turn an agent log (events) into a readable Markdown transcript.

const short = (v, n = 600) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n) + " …" : s;
};

export function logToMarkdown({ title, model, note, events }) {
  const out = [`# ${title}`, "", `- Model: \`${model}\``];
  if (note) out.push(`- ${note}`);
  out.push("");
  const toolsPerTurn = [];
  let turn = null;
  for (const e of events) {
    if (e.type === "user") {
      turn = { text: e.text, tools: [] };
      toolsPerTurn.push(turn);
      out.push(`## 👤 User: ${e.text}`, "");
    } else if (e.type === "calling_model") out.push(`_Step ${e.step}: sent ${e.history_length} messages (full history) to the model._`, "");
    else if (e.type === "model" && e.text && e.function_calls?.length) out.push(`🧠 **Model:** ${e.text}`, "");
    else if (e.type === "tool_call") {
      turn?.tools.push(e.name);
      out.push(`🔧 **${e.name}**`, "```json", short(e.args, 1500), "```", "");
    } else if (e.type === "tool_result") {
      out.push(e.ok ? `✅ **${e.name} result** (${e.ms} ms)` : `❌ **${e.name} error**`, "```json", short(e.result, 1200), "```", "");
    } else if (e.type === "user_confirmation") out.push(`🖐️ **User pressed:** ${e.answer}`, "");
    else if (e.type === "user_action") out.push(`🖐️ **User action:** ${e.text}`, "");
    else if (e.type === "final") out.push(`💬 **Answer:** ${e.text}`, "");
    else if (e.type === "error" || e.type === "gave_up" || e.type === "model_empty") out.push(`⚠️ ${e.type}: ${e.message || e.finishReason}`, "");
  }
  out.push("## Tools used per request", "", "| Request | Tools, in order |", "|---|---|");
  for (const t of toolsPerTurn) out.push(`| ${t.text} | ${t.tools.join(" → ") || "none"} |`);
  return out.join("\n") + "\n";
}
