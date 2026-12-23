import { test } from "node:test";
import assert from "node:assert/strict";
import { createPortal, SEEDED_APP, STAGES } from "../mock-portal/server.mjs";
import { startPortal } from "../scripts/lib/node-harness.js";

const full = { fld01: "A", fld02: "B", fld03: "9876543210", fld05: "P2", fld06: "Z4", fld07: "85", fld08: "085-12-0345", fld09: "addr", fld10: "1200", fld12: "A1", fld13: "D", fld14: "2024-08-14", fld15: "T", decl01: true };

test("submit needs every required field, including the ticked declaration", () => {
  const p = createPortal();
  const r = p.submit({ ...full, decl01: false });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.missing, ["decl01"]);
  const ok = p.submit(full);
  assert.match(ok.body.application_number, /^EK-\d{4}-\d{6}$/);
});

test("status moves one stage per interval and stops at approved", () => {
  let t = 1_000_000;
  const p = createPortal({ stageSeconds: 10, now: () => t });
  const appNo = p.submit(full).body.application_number;
  assert.equal(p.status(appNo).body.stage_code, "RECEIVED");
  t += 10_000;
  assert.equal(p.status(appNo).body.stage_code, "DOC_VERIFICATION");
  t += 1_000_000;
  const s = p.status(appNo).body;
  assert.equal(s.stage_code, "APPROVED");
  assert.equal(s.final, true);
  assert.equal(s.history.length, STAGES.length);
});

test("bad and unknown application numbers", () => {
  const p = createPortal();
  assert.equal(p.status("123").status, 400);
  assert.equal(p.status("EK-2026-999999").status, 404);
  assert.equal(p.status(SEEDED_APP).body.stage_code, "SITE_INSPECTION");
});

test("the HTTP server serves pages and the API", async () => {
  const portal = await startPortal();
  try {
    const html = await (await fetch(portal.url + "/")).text();
    assert.match(html, /ಇ-ಖಾತಾ ಅರ್ಜಿ/);
    assert.match(html, /MOCK PORTAL/);
    assert.equal((await fetch(portal.url + "/../server.mjs")).status, 404);
    const s = await (await fetch(`${portal.url}/api/status?app=${SEEDED_APP}`)).json();
    assert.equal(s.step, 3);
  } finally {
    await portal.close();
  }
});
