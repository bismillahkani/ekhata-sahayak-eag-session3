import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startPortal, openPage, makeNodeCtx, userTicksDeclaration } from "../scripts/lib/node-harness.js";
import { executeToolCall } from "../src/lib/agent.js";
import { TOOLS } from "../src/lib/tools.js";
import { DEMO_PROFILE } from "../src/lib/profile.js";
import { lookupTerm } from "../src/lib/glossary.js";
import { checkWatch } from "../src/lib/watch.js";

let portal;
let t = 1_700_000_000_000;
before(async () => { portal = await startPortal({ stageSeconds: 30, now: () => t }); });
after(async () => { await portal.close(); });

const call = (name, args, ctx) => executeToolCall({ name, args }, TOOLS, ctx);

test("there are at least 3 tools, each with a name, description and object schema", () => {
  assert.ok(TOOLS.length >= 3);
  for (const tool of TOOLS) {
    assert.match(tool.name, /^[a-z_]+$/);
    assert.ok(tool.description.length > 30);
    assert.equal(tool.parameters.type, "object");
  }
});

test("glossary: exact and partial matches, and misses", () => {
  assert.equal(lookupTerm("ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ").en, "Encumbrance Certificate (EC)");
  assert.equal(lookupTerm("ಆಸ್ತಿ ಗುರುತಿನ ಸಂಖ್ಯೆ (ಪಿಐಡಿ)").match, "partial");
  assert.equal(lookupTerm("ಹಲೋ"), null);
});

test("lookup_terms says when a term is missing", async () => {
  const r = await call("lookup_terms", { terms: ["ಖಾತಾ", "ಹಲೋ"] }, {});
  assert.equal(r.results[0].english, "Khata");
  assert.equal(r.results[1].found, false);
  assert.match(r.results[1].hint, /your own translation/);
});

test("get_owner_profile errors helpfully when nothing is saved", async () => {
  const r = await call("get_owner_profile", {}, makeNodeCtx({ dom: null, portalBase: portal.url }));
  assert.match(r.error, /Options page/);
});

test("show_english_labels with only unknown ids is an error that points to read_page", async () => {
  const dom = await openPage(portal.url + "/");
  const r = await call("show_english_labels", { labels: [{ field_id: "name", english: "Name" }] }, makeNodeCtx({ dom, portalBase: portal.url }));
  assert.match(r.error, /None of these field ids exist.*read_page/);
  dom.window.close();
});

test("submit_application: blocks on empty fields, then on the declaration, then asks the user", async () => {
  const dom = await openPage(portal.url + "/");
  const asked = [];
  let answer = false;
  const ctx = makeNodeCtx({ dom, portalBase: portal.url, profile: DEMO_PROFILE, confirm: async (q) => { asked.push(q); return answer; } });

  let r = await call("submit_application", { summary: "My e-Khata application" }, ctx);
  assert.match(r.error, /required fields are still empty: fld01/);

  await call("fill_fields", { values: [
    ["fld01", "A"], ["fld02", "B"], ["fld03", "9876543210"], ["fld05", "P2"], ["fld06", "Z4"], ["fld07", "85"], ["fld08", "085-12-0345"],
    ["fld09", "addr"], ["fld10", "1200"], ["fld12", "A1"], ["fld13", "D-1"], ["fld14", "2024-08-14"], ["fld15", "T-1"],
  ].map(([field_id, value]) => ({ field_id, value })) }, ctx);
  r = await call("submit_application", { summary: "My e-Khata application" }, ctx);
  assert.match(r.error, /declaration \(decl01\) is not ticked. Only the applicant may tick it/);
  assert.equal(asked.length, 0, "the user is not asked until the form is ready");

  userTicksDeclaration(dom);
  r = await call("submit_application", { summary: "My e-Khata application" }, ctx);
  assert.deepEqual(r, { submitted: false, reason: "The user chose not to submit. Ask what they want to change." });
  assert.equal(asked[0].summary, "My e-Khata application");
  assert.equal(dom.window.document.getElementById("ack").hidden, true, "nothing was submitted");

  answer = true;
  r = await call("submit_application", { summary: "My e-Khata application" }, ctx);
  assert.equal(r.submitted, true);
  assert.match(r.application_number, /^EK-/);
  dom.window.close();
});

test("check_status and watch_status talk to the portal API", async () => {
  const ctx = makeNodeCtx({ dom: null, portalBase: portal.url });
  let r = await call("check_status", { application_number: "EK-2026-004211" }, ctx);
  assert.equal(r.stage_code, "SITE_INSPECTION");
  assert.equal(r.stage_en, "Site inspection by the revenue officer");
  r = await call("check_status", { application_number: "EK-2026-999999" }, ctx);
  assert.match(r.error, /no application EK-2026-999999/);
  r = await call("check_status", { application_number: "4211" }, ctx);
  assert.match(r.error, /Invalid arguments.*for example "EK-2026-004211"/);
  r = await call("watch_status", { application_number: "EK-2026-004211", every_minutes: 0.5 }, ctx);
  assert.equal(r.watching, true);
  assert.equal(ctx.watches["EK-2026-004211"].last_stage_code, "SITE_INSPECTION");
  const down = makeNodeCtx({ dom: null, portalBase: "http://127.0.0.1:9" });
  r = await call("check_status", { application_number: "EK-2026-004211" }, down);
  assert.match(r.error, /Could not reach the portal.*npm run portal/);
});

test("page tools need the portal page", async () => {
  const ctx = { ...makeNodeCtx({ dom: null, portalBase: portal.url }), runPageOp: async () => { throw new (await import("../src/lib/tools.js")).ToolError("The active tab is not the e-Khata portal"); } };
  const r = await call("read_page", {}, ctx);
  assert.match(r.error, /not the e-Khata portal/);
});

test("background watch notifies on each change and stops when approved", async () => {
  const store = { watches: { "EK-2026-004211": { every_minutes: 0.5, last_stage_code: "SITE_INSPECTION", updates: [] } } };
  const storage = { get: async () => structuredClone(store), set: async (v) => Object.assign(store, structuredClone(v)) };
  const notes = [];
  const cleared = [];
  const args = { applicationNumber: "EK-2026-004211", portalBase: portal.url, storage, notify: async (n) => notes.push(n), clearAlarm: async (a) => cleared.push(a) };

  let r = await checkWatch(args);
  assert.equal(r.changed, false);
  t += 30_000; // next stage
  r = await checkWatch(args);
  assert.equal(r.changed, true);
  assert.match(notes[0].message, /Waiting for final approval/);
  t += 30_000;
  r = await checkWatch(args);
  assert.equal(r.status.final, true);
  assert.deepEqual(cleared, ["EK-2026-004211"]);
  assert.equal(store.watches["EK-2026-004211"].done, true);
  assert.equal(notes.length, 2);
});
