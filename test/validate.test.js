import { test } from "node:test";
import assert from "node:assert/strict";
import { validateArgs, toGeminiSchema } from "../src/lib/validate.js";
import { TOOLS_BY_NAME } from "../src/lib/tools.js";

const fill = TOOLS_BY_NAME.fill_fields.parameters;
const status = TOOLS_BY_NAME.check_status.parameters;

test("valid arguments pass", () => {
  assert.deepEqual(validateArgs(fill, { values: [{ field_id: "fld01", value: "A" }] }), []);
  assert.deepEqual(validateArgs(status, { application_number: "EK-2026-004211" }), []);
});

test("missing, extra and wrongly typed arguments are named with their path", () => {
  const errs = validateArgs(fill, { values: [{ field_id: "fld01" }, { field_id: 3, value: "x", colour: "red" }], extra: 1 });
  assert.ok(errs.includes("args.values[0].value is required but missing"));
  assert.ok(errs.some((e) => e.startsWith("args.values[1].field_id: expected text")));
  assert.ok(errs.some((e) => e.includes("args.values[1].colour is not a known argument")));
  assert.ok(errs.some((e) => e.includes("args.extra is not a known argument")));
});

test("pattern errors show an example", () => {
  const [err] = validateArgs(status, { application_number: "4211" });
  assert.match(err, /not in the expected format, for example "EK-2026-004211"/);
});

test("ranges and list sizes", () => {
  const w = TOOLS_BY_NAME.watch_status.parameters;
  assert.match(validateArgs(w, { application_number: "EK-2026-004211", every_minutes: 0.1 })[0], /at least 0.5/);
  assert.match(validateArgs(fill, { values: [] })[0], /at least 1 item/);
  assert.match(validateArgs({ type: "object", properties: {} }, { a: 1 })[0], /takes no arguments/);
});

test("Gemini schema keeps known keys and folds pattern/example into the description", () => {
  const g = toGeminiSchema(status);
  assert.equal(g.properties.application_number.pattern, undefined);
  assert.equal(g.properties.application_number.example, undefined);
  assert.match(g.properties.application_number.description, /Format: .*Example: "EK-2026-004211"/);
  assert.equal(toGeminiSchema(fill).properties.values.items.properties.field_id.minLength, undefined);
});
