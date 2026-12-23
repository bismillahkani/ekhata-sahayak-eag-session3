// The agent's custom tools. Each has a clear name, a description and an
// argument schema (sent to Gemini), and a run() that does something the model
// cannot do on its own: read or change the live page, read the user's saved
// details, ask the user, call the portal's status API, or set a background watch.
//
// Tools never touch Chrome APIs directly. They use `ctx`, so the same tools run
// in the extension (src/lib/chrome-ctx.js) and in Node tests/scripts
// (scripts/lib/node-harness.js):
//
//   ctx.portalBase                     e.g. "http://localhost:8787"
//   ctx.runPageOp(fn, args)            run a page-ops.js function in the portal tab
//   ctx.getProfile()                   saved owner/property details, or null
//   ctx.confirm({ title, summary })    ask the user; resolves true/false
//   ctx.fetch                          fetch implementation
//   ctx.startWatch({ application_number, every_minutes })

import { readPageOp, showEnglishLabelsOp, fillFieldsOp, submitStateOp, clickSubmitOp } from "./page-ops.js";
import { lookupTerm } from "./glossary.js";
import { APP_NO_PATTERN, APP_NO_EXAMPLE, fetchStatus } from "./status.js";

/** An error the model should read and act on. Its message goes back verbatim. */
export class ToolError extends Error {}

const appNumberSchema = {
  type: "string",
  description: "The e-Khata application number from the acknowledgement.",
  pattern: APP_NO_PATTERN,
  example: APP_NO_EXAMPLE,
};

export const TOOLS = [
  {
    name: "read_page",
    description: "Read the e-Khata portal page open in the user's tab: title, headings, Kannada notices and every form field (id, Kannada label, kind, required, dropdown options, format, current value). Call this first.",
    parameters: { type: "object", properties: {} },
    async run(_args, ctx) {
      return ctx.runPageOp(readPageOp, []);
    },
  },
  {
    name: "lookup_terms",
    description: "Look up Kannada civic and property terms (for example ಖಾತಾ, ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರ, ಕ್ರಯಪತ್ರ) in a fixed glossary. Returns the English term and a one-line explanation for each, or found: false.",
    parameters: {
      type: "object",
      properties: {
        terms: { type: "array", description: "Kannada words or phrases copied from the page.", minItems: 1, maxItems: 25, items: { type: "string", minLength: 1, maxLength: 80 } },
      },
      required: ["terms"],
    },
    async run({ terms }) {
      const results = terms.map((term) => {
        const hit = lookupTerm(term);
        if (!hit) return { term, found: false, hint: "Not in the glossary. Translate it yourself and tell the user it is your own translation." };
        return { term, found: true, match: hit.match, glossary_term: hit.kn, english: hit.en, explanation: hit.explain };
      });
      return { results };
    },
  },
  {
    name: "show_english_labels",
    description: "Show an English label next to each Kannada field label on the page, so the user can read the form. Use field ids from read_page.",
    parameters: {
      type: "object",
      properties: {
        labels: {
          type: "array",
          minItems: 1,
          maxItems: 40,
          items: {
            type: "object",
            properties: {
              field_id: { type: "string", minLength: 1, description: "A field_id from read_page." },
              english: { type: "string", minLength: 1, maxLength: 60, description: "Short English label, for example 'Applicant full name'." },
            },
            required: ["field_id", "english"],
          },
        },
      },
      required: ["labels"],
    },
    async run({ labels }, ctx) {
      const r = await ctx.runPageOp(showEnglishLabelsOp, [labels]);
      if (r.labelled.length === 0) {
        throw new ToolError(`None of these field ids exist on the page: ${r.unknown.join(", ")}. Call read_page and use its field_id values.`);
      }
      if (r.unknown.length) r.hint = `These ids are not on the page and were skipped: ${r.unknown.join(", ")}.`;
      return r;
    },
  },
  {
    name: "get_owner_profile",
    description: "Get the owner and property details the user saved in the extension (name, mobile, property type, zone, ward, PID, address, areas, deed details, tax receipt). Use them to fill the form.",
    parameters: { type: "object", properties: {} },
    async run(_args, ctx) {
      const profile = await ctx.getProfile();
      if (!profile || Object.keys(profile).length === 0) {
        throw new ToolError("No owner profile is saved. Ask the user to open the extension's Options page and save their property details, then try again.");
      }
      return { profile };
    },
  },
  {
    name: "fill_fields",
    description: "Type values into form fields on the page. Dropdowns need the option value (like Z4), dates need YYYY-MM-DD, numbers need digits. Each field is checked against the page's rules; failures come back with the reason. Never ticks the declaration and never submits.",
    parameters: {
      type: "object",
      properties: {
        values: {
          type: "array",
          minItems: 1,
          maxItems: 40,
          items: {
            type: "object",
            properties: {
              field_id: { type: "string", minLength: 1, description: "A field_id from read_page." },
              value: { type: "string", description: "The value as text. For dropdowns, the option value." },
            },
            required: ["field_id", "value"],
          },
        },
      },
      required: ["values"],
    },
    async run({ values }, ctx) {
      const r = await ctx.runPageOp(fillFieldsOp, [values]);
      if (r.error === "no_form") throw new ToolError("There is no open form on this page (it may already be submitted). Call read_page to see what is on the tab.");
      if (r.failed.length) r.next_step = "Fix the failed fields using each error and call fill_fields again with only those fields.";
      return r;
    },
  },
  {
    name: "submit_application",
    description: "Submit the filled form. First checks that every required field is filled and that the user has ticked the declaration; then shows the user your summary and submits only if they press Submit. Returns the application number.",
    parameters: {
      type: "object",
      properties: {
        summary: { type: "string", minLength: 10, maxLength: 1200, description: "Plain-English summary of what will be submitted, for the user to check." },
      },
      required: ["summary"],
    },
    async run({ summary }, ctx) {
      const state = await ctx.runPageOp(submitStateOp, []);
      if (state.already_submitted) return { submitted: true, already_submitted: true, application_number: state.application_number };
      if (!state.form_found) throw new ToolError("There is no application form on this page. Ask the user to open the new application page.");
      if (state.missing_required.length) {
        throw new ToolError(`These required fields are still empty: ${state.missing_required.map((m) => `${m.field_id} (${m.label_kn})`).join(", ")}. Fill them with fill_fields, or ask the user for the missing details.`);
      }
      if (state.declaration && !state.declaration.ticked) {
        throw new ToolError(`The declaration (${state.declaration.field_id}) is not ticked. Only the applicant may tick it. Tell the user in English what it says, ask them to tick it on the page themselves, and call submit_application again when they say it is done. Kannada text: ${state.declaration.text_kn}`);
      }
      const yes = await ctx.confirm({ title: "Submit this e-Khata application?", summary });
      if (!yes) return { submitted: false, reason: "The user chose not to submit. Ask what they want to change." };
      const r = await ctx.runPageOp(clickSubmitOp, [8000]);
      if (r.error === "portal_error") throw new ToolError(`The portal rejected the submission. Its message (Kannada): ${r.portal_message_kn}. Read the page again and fix the fields it names.`);
      if (r.error) throw new ToolError(`The submission did not finish (${r.error}). Call read_page to see what happened before trying again.`);
      return { submitted: true, application_number: r.application_number };
    },
  },
  {
    name: "check_status",
    description: "Get the current status of an e-Khata application from the portal: stage code, Kannada status and remarks, English stage name, step number and history.",
    parameters: {
      type: "object",
      properties: { application_number: appNumberSchema },
      required: ["application_number"],
    },
    async run({ application_number }, ctx) {
      try {
        return await fetchStatus({ portalBase: ctx.portalBase, applicationNumber: application_number, fetchImpl: ctx.fetch });
      } catch (e) {
        throw new ToolError(e.message);
      }
    },
  },
  {
    name: "watch_status",
    description: "Keep checking an application's status in the background and notify the user each time it changes, until it is approved or rejected.",
    parameters: {
      type: "object",
      properties: {
        application_number: appNumberSchema,
        every_minutes: { type: "number", minimum: 0.5, maximum: 1440, description: "How often to check, in minutes (default 1). The demo portal moves a stage every 40 seconds." },
      },
      required: ["application_number"],
    },
    async run({ application_number, every_minutes = 1 }, ctx) {
      let current;
      try {
        current = await fetchStatus({ portalBase: ctx.portalBase, applicationNumber: application_number, fetchImpl: ctx.fetch });
      } catch (e) {
        throw new ToolError(e.message);
      }
      if (current.final) return { watching: false, reason: `Already final: ${current.stage_en}. Nothing to watch.`, current_stage: current.stage_en };
      const w = await ctx.startWatch({ application_number, every_minutes, current });
      return { watching: true, every_minutes, current_stage: current.stage_en, step: current.step, total_steps: current.total_steps, ...w };
    },
  },
];

export const TOOLS_BY_NAME = Object.fromEntries(TOOLS.map((t) => [t.name, t]));
