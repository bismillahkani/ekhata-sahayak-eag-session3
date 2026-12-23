import { DEMO_PROFILE } from "./lib/profile.js";

const $ = (id) => document.getElementById(id);
const status = (text, err = false) => {
  $("status").textContent = text;
  $("status").className = err ? "err" : "";
  if (!err) setTimeout(() => ($("status").textContent = ""), 1500);
};

chrome.storage.local.get(["apiKey", "model", "maxSteps", "profile"]).then((s) => {
  if (s.apiKey) $("apiKey").value = s.apiKey;
  if (s.model) $("model").value = s.model;
  if (s.maxSteps) $("maxSteps").value = s.maxSteps;
  $("profile").value = JSON.stringify(s.profile ?? DEMO_PROFILE, null, 2);
});

$("save").addEventListener("click", async () => {
  let profile;
  try {
    profile = JSON.parse($("profile").value);
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) throw new Error("must be a JSON object");
  } catch (e) {
    return status(`Details are not valid JSON: ${e.message}`, true);
  }
  const data = { apiKey: $("apiKey").value.trim(), model: $("model").value.trim(), profile };
  const steps = parseInt($("maxSteps").value, 10);
  if (steps) data.maxSteps = Math.max(3, Math.min(30, steps));
  await chrome.storage.local.set(data);
  status("Saved");
});

$("demo").addEventListener("click", () => {
  $("profile").value = JSON.stringify(DEMO_PROFILE, null, 2);
  status("Demo data loaded. Press Save to keep it.");
});
