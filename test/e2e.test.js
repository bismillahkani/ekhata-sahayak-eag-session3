// The whole demo, end to end, on the mock portal: scripted model → real agent
// loop → real tools → real page in jsdom → real mock portal server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { startPortal, openPage, makeNodeCtx, userTicksDeclaration } from "../scripts/lib/node-harness.js";
import { runAgent } from "../src/lib/agent.js";
import { TOOLS } from "../src/lib/tools.js";
import { SYSTEM_INSTRUCTION } from "../src/lib/prompt.js";
import { DEMO_PROFILE } from "../src/lib/profile.js";
import { makeScriptedModel } from "../scripts/lib/scripted-model.js";

test("fill → user ticks declaration → confirm → submit → watch → status", async () => {
  let t = Date.UTC(2026, 11, 23, 12);
  const portal = await startPortal({ stageSeconds: 40, now: () => t });
  const dom = await openPage(portal.url + "/");
  const confirms = [];
  const ctx = makeNodeCtx({ dom, portalBase: portal.url, profile: DEMO_PROFILE, confirm: async (q) => { confirms.push(q); return true; } });
  const callModel = makeScriptedModel();
  const history = [];
  const log = [];
  const run = (userMessage) => runAgent({ callModel, tools: TOOLS, ctx, history, log, userMessage, systemInstruction: SYSTEM_INSTRUCTION });

  try {
    const r1 = await run("Fill my e-Khata application from my saved details.");
    assert.equal(r1.ok, true);
    const doc = dom.window.document;
    assert.equal(doc.getElementById("fld06").value, "Z4");
    assert.equal(doc.getElementById("fld14").value, "2024-08-14");
    assert.equal(doc.querySelector('label[for="fld10"] .ekhata-en').textContent, "Site area (sq ft)");
    assert.equal(doc.getElementById("decl01").checked, false, "the agent never ticks the declaration");
    assert.equal(confirms.length, 0, "not ready, so the user was not asked");
    const errors = log.filter((e) => e.type === "tool_result" && !e.ok).map((e) => e.name);
    assert.deepEqual(errors, ["submit_application"]); // the declaration stop
    const fill1 = log.filter((e) => e.type === "tool_result" && e.name === "fill_fields")[0].result;
    assert.deepEqual(fill1.failed.map((f) => f.field_id), ["fld06", "fld14"]);

    userTicksDeclaration(dom);
    const r2 = await run("I've read the declaration and ticked it. Please submit.");
    assert.equal(r2.ok, true);
    assert.equal(confirms.length, 1);
    const appNo = doc.getElementById("ack-number").textContent;
    assert.match(appNo, /^EK-2026-\d{6}$/);
    assert.match(r2.text, new RegExp(appNo));
    assert.ok(ctx.watches[appNo]);

    t += 50_000;
    const r3 = await run("What's the status of my application now?");
    assert.match(r3.text, /step 2 of 5: documents being verified/);

    // Every call re-sent the full, growing history.
    const lengths = callModel.requests.map((r) => r.contents.length);
    for (let i = 1; i < lengths.length; i++) assert.ok(lengths[i] > lengths[i - 1]);
    assert.equal(callModel.requests.at(-1).contents[0].parts[0].text, "Fill my e-Khata application from my saved details.");

    const used = log.filter((e) => e.type === "tool_call").map((e) => e.name);
    for (const name of ["read_page", "lookup_terms", "show_english_labels", "get_owner_profile", "fill_fields", "submit_application", "watch_status", "check_status"]) {
      assert.ok(used.includes(name), `${name} was used`);
    }
  } finally {
    dom.window.close();
    await portal.close();
  }
});
