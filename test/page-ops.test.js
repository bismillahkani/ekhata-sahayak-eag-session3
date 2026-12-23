// Page operations run as source text inside the real mock portal page (jsdom),
// the way chrome.scripting.executeScript runs them.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startPortal, openPage, runInPage, userTicksDeclaration } from "../scripts/lib/node-harness.js";
import { readPageOp, showEnglishLabelsOp, fillFieldsOp, submitStateOp, clickSubmitOp } from "../src/lib/page-ops.js";

let portal;
before(async () => { portal = await startPortal(); });
after(async () => { await portal.close(); });

test("read_page returns Kannada labels, options, formats and the declaration", async () => {
  const dom = await openPage(portal.url + "/");
  const r = runInPage(dom, readPageOp);
  assert.equal(r.form_found, true);
  assert.equal(r.fields.length, 17);
  const zone = r.fields.find((f) => f.field_id === "fld06");
  assert.equal(zone.label_kn, "ವಲಯ");
  assert.equal(zone.kind, "select");
  assert.deepEqual(zone.options.find((o) => o.value === "Z4"), { value: "Z4", label_kn: "ಮಹದೇವಪುರ" });
  assert.equal(r.fields.find((f) => f.field_id === "fld08").format, "[0-9]{3}-[0-9]{2}-[0-9]{4}");
  const decl = r.fields.find((f) => f.field_id === "decl01");
  assert.equal(decl.is_declaration, true);
  assert.ok(r.notices_kn[0].includes("ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ"));
  assert.ok(!r.headings.includes("ನಿಮ್ಮ ಅರ್ಜಿ ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಕೆಯಾಗಿದೆ"), "hidden acknowledgement is not reported");
  assert.ok(!r.visible_text_kn.includes("ಯಶಸ್ವಿಯಾಗಿ"));
  assert.equal(r.submitted_application_number, null);
  dom.window.close();
});

test("English labels appear next to the Kannada ones, and don't leak back into read_page", async () => {
  const dom = await openPage(portal.url + "/");
  const r = runInPage(dom, showEnglishLabelsOp, [[{ field_id: "fld01", english: "Applicant name" }, { field_id: "nope", english: "x" }]]);
  assert.deepEqual(r, { labelled: ["fld01"], unknown: ["nope"] });
  const label = dom.window.document.querySelector('label[for="fld01"]');
  assert.equal(label.querySelector(".ekhata-en").textContent, "Applicant name");
  runInPage(dom, showEnglishLabelsOp, [[{ field_id: "fld01", english: "Full name" }]]);
  assert.equal(label.querySelectorAll(".ekhata-en").length, 1);
  assert.equal(runInPage(dom, readPageOp).fields[0].label_kn, "ಅರ್ಜಿದಾರರ ಪೂರ್ಣ ಹೆಸರು");
  dom.window.close();
});

test("fill_fields checks each value against the page's rules", async () => {
  const dom = await openPage(portal.url + "/");
  const r = runInPage(dom, fillFieldsOp, [[
    { field_id: "fld01", value: "Ananya Rao" },
    { field_id: "fld06", value: "Mahadevapura" },
    { field_id: "fld03", value: "12345" },
    { field_id: "fld14", value: "14 August 2024" },
    { field_id: "fld07", value: "999" },
    { field_id: "fld99", value: "x" },
    { field_id: "decl01", value: "true" },
    { field_id: "fld08", value: "085-12-0345" },
  ]]);
  assert.deepEqual(r.filled.map((f) => f.field_id), ["fld01", "fld08"]);
  const err = Object.fromEntries(r.failed.map((f) => [f.field_id, f.error]));
  assert.match(err.fld06, /not an option.*Z4 \(ಮಹದೇವಪುರ\)/);
  assert.match(err.fld03, /required format/);
  assert.match(err.fld14, /YYYY-MM-DD/);
  assert.match(err.fld07, /above the maximum of 250/);
  assert.match(err.fld99, /No field with id/);
  assert.match(err.decl01, /Only the applicant may tick it/);
  assert.equal(dom.window.document.getElementById("decl01").checked, false);
  assert.equal(dom.window.document.getElementById("fld01").value, "Ananya Rao");
  dom.window.close();
});

test("submit state lists empty required fields and the declaration; click submits via the page's own script", async () => {
  const dom = await openPage(portal.url + "/");
  const s = runInPage(dom, submitStateOp);
  assert.equal(s.missing_required.length, 13);
  assert.equal(s.declaration.ticked, false);
  runInPage(dom, fillFieldsOp, [[
    ["fld01", "A"], ["fld02", "B"], ["fld03", "9876543210"], ["fld05", "P2"], ["fld06", "Z4"], ["fld07", "85"], ["fld08", "085-12-0345"],
    ["fld09", "addr"], ["fld10", "1200"], ["fld12", "A1"], ["fld13", "D-1"], ["fld14", "2024-08-14"], ["fld15", "T-1"],
  ].map(([field_id, value]) => ({ field_id, value }))]);
  userTicksDeclaration(dom);
  const s2 = runInPage(dom, submitStateOp);
  assert.deepEqual(s2.missing_required, []);
  assert.equal(s2.declaration.ticked, true);
  const res = await runInPage(dom, clickSubmitOp, [5000]);
  assert.match(res.application_number, /^EK-\d{4}-\d{6}$/);
  assert.equal(runInPage(dom, submitStateOp).already_submitted, true);
  dom.window.close();
});
