// A scripted stand-in for Gemini. It replays a fixed demo conversation as
// Gemini-shaped replies (text and functionCall parts), choosing arguments from
// the tool results already in the history. Used by the tests and by
// scripts/replay-demo.mjs. It is NOT an LLM: logs made with it say so.

const fc = (name, args = {}, text) => {
  const parts = [];
  if (text) parts.push({ text });
  parts.push({ functionCall: { name, args } });
  return parts;
};

/** The most recent functionResponse in the history for a tool. */
export function lastResponse(history, name) {
  for (let i = history.length - 1; i >= 0; i--) {
    for (const p of history[i].parts || []) {
      if (p.functionResponse?.name === name) return p.functionResponse.response;
    }
  }
  return undefined;
}

export const ENGLISH_LABELS = [
  ["fld01", "Applicant's full name"],
  ["fld02", "Father's / husband's name"],
  ["fld03", "Mobile number"],
  ["fld04", "Email address"],
  ["fld05", "Property type"],
  ["fld06", "Zone"],
  ["fld07", "Ward number"],
  ["fld08", "Property ID (PID)"],
  ["fld09", "Full property address"],
  ["fld10", "Site area (sq ft)"],
  ["fld11", "Built-up area (sq ft)"],
  ["fld12", "How the property was acquired"],
  ["fld13", "Registered sale deed number"],
  ["fld14", "Sale deed registration date"],
  ["fld15", "Latest property tax receipt number"],
  ["fld16", "Electricity meter RR number"],
  ["decl01", "Declaration (you tick this)"],
];

const SUMMARY = "e-Khata application for Ananya Rao (father: Suresh Rao), mobile 9876543210. Independent house in Mahadevapura zone, ward 85, PID 085-12-0345, No. 12, 3rd Cross, Demo Layout, Whitefield. Site 1200 sq ft, built-up 1800 sq ft. Bought by registered sale deed WFD-1-04567-2024-25 dated 14 Aug 2024. Tax receipt PT-2025-778812, RR number MDP-4421-77.";

// One entry per model call. Each is (history) => parts.
export const DEMO_SCRIPT = [
  // Request 1: "Fill my e-Khata application from my saved details."
  () => fc("read_page", {}, "First I'll read the form on the portal tab."),
  () => fc("lookup_terms", { terms: ["ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ", "ಕ್ರಯಪತ್ರ", "ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ (ಪಿಐಡಿ)", "ಸ್ವಾಧೀನದ ವಿಧಾನ", "ಘೋಷಣೆ", "ವಲಯ"] },
    "It's a new e-Khata application with 16 fields and a declaration. Let me check the legal terms in the glossary."),
  () => fc("show_english_labels", { labels: ENGLISH_LABELS.map(([field_id, english]) => ({ field_id, english })) },
    "Now I'll put English labels next to the Kannada ones."),
  () => fc("get_owner_profile", {}, "Next, your saved property details."),
  () => fc("fill_fields", {
    values: [
      { field_id: "fld01", value: "Ananya Rao" },
      { field_id: "fld02", value: "Suresh Rao" },
      { field_id: "fld03", value: "9876543210" },
      { field_id: "fld04", value: "ananya.demo@example.com" },
      { field_id: "fld05", value: "P2" },
      { field_id: "fld06", value: "Mahadevapura" },
      { field_id: "fld07", value: "85" },
      { field_id: "fld08", value: "085-12-0345" },
      { field_id: "fld09", value: "No. 12, 3rd Cross, Demo Layout, Whitefield, Bengaluru 560066" },
      { field_id: "fld10", value: "1200" },
      { field_id: "fld11", value: "1800" },
      { field_id: "fld12", value: "A1" },
      { field_id: "fld13", value: "WFD-1-04567-2024-25" },
      { field_id: "fld14", value: "14 August 2024" },
      { field_id: "fld15", value: "PT-2025-778812" },
      { field_id: "fld16", value: "MDP-4421-77" },
    ],
  }, "Filling the form. Independent house is P2 (ಸ್ವತಂತ್ರ ಮನೆ) and bought by sale is A1 (ಕ್ರಯ)."),
  () => fc("fill_fields", { values: [{ field_id: "fld06", value: "Z4" }, { field_id: "fld14", value: "2024-08-14" }] },
    "Two fields failed: the zone needs the option value, and the date must be YYYY-MM-DD. Mahadevapura is Z4 (ಮಹದೇವಪುರ)."),
  () => fc("submit_application", { summary: SUMMARY }, "All fields are filled. I'll check whether it's ready to submit."),
  () => [{ text: "I've filled all 16 fields from your saved details and put English labels on the form. Two needed a second try (zone and deed date), and both are fixed now.\n\nOne step is yours: the declaration at the bottom (ಘೋಷಣೆ). It says: \"I declare that all the information above is true to the best of my knowledge. If false information is given, the application will be rejected.\" Please read it, tick the box yourself, and tell me when to submit." }],

  // Request 2: "I've read the declaration and ticked it. Please submit."
  () => fc("submit_application", { summary: SUMMARY }, "You've ticked the declaration, so I'll show you the summary to confirm."),
  (history) => {
    const r = lastResponse(history, "submit_application");
    const appNo = r?.result?.application_number;
    return fc("watch_status", { application_number: appNo, every_minutes: 0.5 }, `Submitted as ${appNo}. I'll start watching its status.`);
  },
  (history) => {
    const appNo = lastResponse(history, "submit_application")?.result?.application_number;
    return [{ text: `Done. Your application number is ${appNo}. Keep it safe; it's on the acknowledgement on the page.\n\nIt's at step 1 of 5, application received. I'm checking every 30 seconds and you'll get a notification each time the stage changes, until it's approved.` }];
  },

  // Request 3: "What's the status of my application now?"
  (history) => {
    const appNo = lastResponse(history, "submit_application")?.result?.application_number;
    return fc("check_status", { application_number: appNo });
  },
  (history) => {
    const s = lastResponse(history, "check_status")?.result;
    return fc("lookup_terms", { terms: [s.status_kn, "ಮೂಲ ದಾಖಲೆಗಳು"] }, "Let me check the Kannada status words.");
  },
  (history) => {
    const s = lastResponse(history, "check_status")?.result;
    return [{ text: `${s.application_number} is at step ${s.step} of ${s.total_steps}: ${s.stage_en.toLowerCase()} (${s.status_kn}).\n\nThe portal's remark says the papers are being checked. Next comes a site visit by the revenue officer, so keep the original sale deed, encumbrance certificate and tax receipt ready.` }];
  },
];

/**
 * Make a callModel that replays `script`, one entry per call.
 * Records every request so tests can check the full history was sent.
 */
export function makeScriptedModel(script = DEMO_SCRIPT) {
  let i = 0;
  const requests = [];
  async function callModel(req) {
    requests.push(JSON.parse(JSON.stringify(req)));
    if (i >= script.length) throw new Error("Scripted model ran out of replies");
    const parts = script[i++](req.contents);
    return { content: { role: "model", parts }, usage: { scripted: true }, finishReason: "STOP" };
  }
  callModel.requests = requests;
  return callModel;
}
