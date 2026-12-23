// Minimal Gemini REST client with function calling.
// The API key comes from chrome.storage (Options page) at call time. It is
// never bundled with the extension or committed to the repo.

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/**
 * Make a callModel({contents, tools, systemInstruction}) for agent.js.
 * Returns { content, usage, finishReason }.
 */
export function makeGeminiCaller({ apiKey, model = DEFAULT_MODEL, fetchImpl = fetch, temperature = 0.2 }) {
  if (!apiKey) throw new Error("No Gemini API key set. Open the extension's Options page and add one.");

  return async function callModel({ contents, tools, systemInstruction }) {
    const url = `${BASE}/${encodeURIComponent(model || DEFAULT_MODEL)}:generateContent`;
    const body = {
      contents,
      generationConfig: { temperature },
    };
    if (tools?.length) {
      body.tools = [{ functionDeclarations: tools }];
      body.toolConfig = { functionCallingConfig: { mode: "AUTO" } };
    }
    if (systemInstruction) body.systemInstruction = { parts: [{ text: systemInstruction }] };

    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Gemini API error ${res.status}: ${detail.slice(0, 400)}`);
    }
    const data = await res.json();
    const cand = data?.candidates?.[0];
    if (!cand) {
      const why = data?.promptFeedback?.blockReason;
      throw new Error(`Gemini returned no answer${why ? ` (blocked: ${why})` : ""}.`);
    }
    return {
      content: { role: "model", parts: Array.isArray(cand.content?.parts) ? cand.content.parts : [] },
      usage: data.usageMetadata,
      finishReason: cand.finishReason,
    };
  };
}
