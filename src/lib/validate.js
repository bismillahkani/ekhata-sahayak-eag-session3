// Our own argument checker for tool calls.
//
// Gemini gets each tool's schema, but a schema only *guides* the model: it can
// still send a missing field, a wrong type or a badly formatted value. Every
// tool call is checked here before the tool runs, and the errors are written
// so the model can fix its next call (exact path, what was expected, an example).

/**
 * @param {object} schema  a small JSON-schema subset (type, properties, required,
 *   items, enum, minItems, maxItems, minLength, maxLength, minimum, maximum,
 *   pattern, example)
 * @param {unknown} value
 * @param {string} [path]
 * @returns {string[]} readable errors; [] means valid
 */
export function validateArgs(schema, value, path = "args") {
  const errors = [];
  const t = schema.type;

  if (t === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return [`${path}: expected an object, got ${describe(value)}`];
    }
    const props = schema.properties || {};
    for (const key of schema.required || []) {
      if (value[key] === undefined || value[key] === null) errors.push(`${path}.${key} is required but missing`);
    }
    for (const key of Object.keys(value)) {
      if (!(key in props)) {
        const allowed = Object.keys(props);
        errors.push(`${path}.${key} is not a known argument${allowed.length ? ` (allowed: ${allowed.join(", ")})` : " (this tool takes no arguments)"}`);
      } else if (value[key] !== undefined && value[key] !== null) {
        errors.push(...validateArgs(props[key], value[key], `${path}.${key}`));
      }
    }
    return errors;
  }

  if (t === "array") {
    if (!Array.isArray(value)) return [`${path}: expected a list, got ${describe(value)}`];
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path}: needs at least ${schema.minItems} item(s), got ${value.length}`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path}: allows at most ${schema.maxItems} items, got ${value.length}`);
    value.forEach((item, i) => errors.push(...validateArgs(schema.items || {}, item, `${path}[${i}]`)));
    return errors;
  }

  if (t === "string") {
    if (typeof value !== "string") return [`${path}: expected text, got ${describe(value)}`];
    if (schema.minLength !== undefined && value.trim().length < schema.minLength) errors.push(`${path}: must be at least ${schema.minLength} character(s)`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path}: must be at most ${schema.maxLength} characters (got ${value.length})`);
    if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: "${value}" is not allowed; use one of ${schema.enum.join(", ")}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      errors.push(`${path}: "${value}" is not in the expected format${schema.example ? `, for example "${schema.example}"` : ""} (pattern ${schema.pattern})`);
    }
    return errors;
  }

  if (t === "number" || t === "integer") {
    if (typeof value !== "number" || Number.isNaN(value)) return [`${path}: expected a number, got ${describe(value)}`];
    if (t === "integer" && !Number.isInteger(value)) errors.push(`${path}: expected a whole number, got ${value}`);
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: must be at least ${schema.minimum}, got ${value}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: must be at most ${schema.maximum}, got ${value}`);
    return errors;
  }

  if (t === "boolean") {
    return typeof value === "boolean" ? [] : [`${path}: expected true or false, got ${describe(value)}`];
  }

  return errors; // no type given: anything goes
}

function describe(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "a list";
  if (typeof v === "string") return `text "${v.length > 40 ? v.slice(0, 40) + "…" : v}"`;
  return typeof v === "object" ? "an object" : `${typeof v} ${JSON.stringify(v)}`;
}

// Gemini's function declarations accept an OpenAPI-style subset of JSON
// schema. Keep only the keys we know it accepts and fold the rest (pattern,
// example) into the description so the model still sees them.
const GEMINI_KEYS = new Set(["type", "description", "properties", "required", "items", "enum", "minItems", "maxItems", "minimum", "maximum"]);

export function toGeminiSchema(schema) {
  if (!schema || typeof schema !== "object") return schema;
  const out = {};
  for (const [k, v] of Object.entries(schema)) {
    if (!GEMINI_KEYS.has(k)) continue;
    if (k === "properties") out.properties = Object.fromEntries(Object.entries(v).map(([p, s]) => [p, toGeminiSchema(s)]));
    else if (k === "items") out.items = toGeminiSchema(v);
    else out[k] = v;
  }
  const extras = [];
  if (schema.pattern) extras.push(`Format: ${schema.pattern}`);
  if (schema.example !== undefined) extras.push(`Example: ${JSON.stringify(schema.example)}`);
  if (extras.length) out.description = [schema.description, ...extras].filter(Boolean).join(" ");
  return out;
}
