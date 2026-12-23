// Functions that run INSIDE the portal tab.
//
// The extension runs them with chrome.scripting.executeScript({ func, args }),
// which serialises each function's source. So every function here must be
// completely self-contained: no imports, no helpers from this module, only its
// own arguments and the page's `document`. The tests run them the same way
// (as source text inside a jsdom page) to prove that.

/** Read the page: title, headings, Kannada notices and every form field. */
export function readPageOp() {
  const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
  const form = document.querySelector("form[data-ekhata-form]") || document.querySelector("form");
  const fields = [];
  if (form && !form.hidden) {
    for (const el of form.querySelectorAll("input, select, textarea")) {
      if (!el.id || el.type === "hidden" || el.type === "submit") continue;
      const labelEl = Array.from(document.querySelectorAll("label")).find((l) => l.htmlFor === el.id);
      const label = labelEl ? clean(Array.from(labelEl.childNodes).filter((n) => !(n.nodeType === 1 && n.classList.contains("ekhata-en"))).map((n) => n.textContent).join(" ")) : "";
      const legend = el.closest("fieldset")?.querySelector("legend");
      const field = {
        field_id: el.id,
        label_kn: label.replace(/\s*\*\s*$/, ""),
        section_kn: legend ? clean(legend.textContent) : undefined,
        kind: el.tagName === "SELECT" ? "select" : el.tagName === "TEXTAREA" ? "textarea" : el.type,
        required: el.required,
      };
      if (el.tagName === "SELECT") {
        field.options = Array.from(el.options).filter((o) => o.value !== "").map((o) => ({ value: o.value, label_kn: clean(o.textContent) }));
      }
      if (el.pattern) field.format = el.pattern;
      if (el.title) field.hint_kn = el.title;
      if (el.min !== "" && el.min !== undefined) field.min = el.min;
      if (el.max !== "" && el.max !== undefined) field.max = el.max;
      if (el.hasAttribute("data-declaration")) {
        field.is_declaration = true;
        field.note = "Declaration: only the applicant may tick this. Tools will not tick it.";
      }
      field.current_value = el.type === "checkbox" ? el.checked : el.value;
      fields.push(field);
    }
  }
  const ackNumber = document.getElementById("ack-number");
  return {
    url: location.href,
    title: clean(document.title),
    headings: Array.from(document.querySelectorAll("h1, h2, h3, legend")).filter((h) => !h.closest("[hidden]")).map((h) => clean(h.textContent)).filter(Boolean),
    notices_kn: Array.from(document.querySelectorAll("[data-notice]")).filter((n) => !n.closest("[hidden]")).map((n) => clean(n.textContent)),
    form_found: fields.length > 0,
    fields,
    submitted_application_number: ackNumber && clean(ackNumber.textContent) ? clean(ackNumber.textContent) : null,
    visible_text_kn: (() => {
      const copy = document.body.cloneNode(true);
      copy.querySelectorAll("[hidden], script, style, .ekhata-en").forEach((n) => n.remove());
      return clean(copy.textContent).slice(0, 1500);
    })(),
  };
}

/** Put an English label next to each Kannada label. */
export function showEnglishLabelsOp(labels) {
  if (!document.getElementById("ekhata-sahayak-style")) {
    const style = document.createElement("style");
    style.id = "ekhata-sahayak-style";
    style.textContent = ".ekhata-en{display:inline-block;margin-left:8px;padding:1px 8px;border-radius:999px;background:#dbeafe;color:#1e3a8a;font:600 12px/1.6 system-ui,sans-serif;vertical-align:middle}.ekhata-filled{outline:2px solid #22c55e;background:#f0fdf4}";
    document.head.appendChild(style);
  }
  const labelled = [];
  const unknown = [];
  for (const { field_id, english } of labels) {
    const label = Array.from(document.querySelectorAll("label")).find((l) => l.htmlFor === field_id);
    if (!label) { unknown.push(field_id); continue; }
    let badge = label.querySelector(".ekhata-en");
    if (!badge) {
      badge = document.createElement("span");
      badge.className = "ekhata-en";
      label.appendChild(badge);
    }
    badge.textContent = english;
    labelled.push(field_id);
  }
  return { labelled, unknown };
}

/** Fill fields with checks. Never ticks a declaration and never submits. */
export function fillFieldsOp(values) {
  const form = document.querySelector("form[data-ekhata-form]") || document.querySelector("form");
  if (!form || form.hidden) return { error: "no_form" };
  const filled = [];
  const failed = [];
  for (const { field_id, value } of values) {
    const el = Array.from(form.querySelectorAll("input, select, textarea")).find((x) => x.id === field_id);
    const fail = (error) => failed.push({ field_id, error });
    if (!el) { fail(`No field with id "${field_id}" on this page. Use a field_id from read_page.`); continue; }
    if (el.hasAttribute("data-declaration")) { fail("This is the declaration. Only the applicant may tick it, so ask the user to read it and tick it themselves."); continue; }
    if (el.type === "checkbox") { fail("Checkboxes are not filled by this tool. Ask the user to tick it themselves."); continue; }
    const v = String(value).trim();
    if (el.tagName === "SELECT") {
      const options = Array.from(el.options).filter((o) => o.value !== "");
      if (!options.some((o) => o.value === v)) {
        fail(`"${v}" is not an option. Use one of these option values: ${options.map((o) => `${o.value} (${o.textContent.trim()})`).join(", ")}.`);
        continue;
      }
    } else if (el.type === "number") {
      const n = Number(v);
      if (v === "" || Number.isNaN(n)) { fail(`"${v}" is not a number. Send digits only, for example 1200.`); continue; }
      if (el.min !== "" && n < Number(el.min)) { fail(`${n} is below the minimum of ${el.min}.`); continue; }
      if (el.max !== "" && n > Number(el.max)) { fail(`${n} is above the maximum of ${el.max}.`); continue; }
    } else if (el.type === "date") {
      const ok = /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v + "T00:00:00Z").getTime()) && new Date(v + "T00:00:00Z").toISOString().startsWith(v);
      if (!ok) { fail(`"${v}" is not a valid date. Use YYYY-MM-DD, for example 2024-08-14.`); continue; }
    } else if (el.type === "email" && v !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      fail(`"${v}" is not a valid email address.`); continue;
    }
    if (el.pattern && v !== "" && !new RegExp(`^(?:${el.pattern})$`).test(v)) {
      fail(`"${v}" does not match the required format ${el.pattern}${el.title ? ` (page hint: ${el.title})` : ""}.`); continue;
    }
    if (el.maxLength > 0 && v.length > el.maxLength) { fail(`Too long: at most ${el.maxLength} characters.`); continue; }
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.classList.add("ekhata-filled");
    filled.push({ field_id, value: v });
  }
  return { filled, failed };
}

/** What stands between the form and a submission. */
export function submitStateOp() {
  const ack = document.getElementById("ack-number");
  if (ack && ack.textContent.trim()) return { already_submitted: true, application_number: ack.textContent.trim() };
  const form = document.querySelector("form[data-ekhata-form]") || document.querySelector("form");
  if (!form || form.hidden) return { form_found: false };
  const missing = [];
  let declaration = null;
  for (const el of form.querySelectorAll("input, select, textarea")) {
    if (!el.id) continue;
    const label = Array.from(document.querySelectorAll("label")).find((l) => l.htmlFor === el.id);
    const labelText = label ? Array.from(label.childNodes).filter((n) => !(n.nodeType === 1 && n.classList.contains("ekhata-en"))).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim() : el.id;
    if (el.hasAttribute("data-declaration")) {
      declaration = { field_id: el.id, ticked: el.checked, text_kn: labelText };
      continue;
    }
    if (el.required && String(el.value).trim() === "") missing.push({ field_id: el.id, label_kn: labelText });
  }
  return { form_found: true, missing_required: missing, declaration };
}

/** Press the page's own submit button and wait for the acknowledgement. */
export async function clickSubmitOp(timeoutMs) {
  const button = document.getElementById("submit-btn") || document.querySelector("form button[type=submit]");
  if (!button) return { error: "no_submit_button" };
  button.click();
  const deadline = Date.now() + (timeoutMs || 8000);
  while (Date.now() < deadline) {
    const ack = document.getElementById("ack-number");
    if (ack && ack.textContent.trim()) return { application_number: ack.textContent.trim() };
    const err = document.getElementById("form-error");
    if (err && !err.hidden && err.textContent.trim()) return { error: "portal_error", portal_message_kn: err.textContent.trim() };
    await new Promise((r) => setTimeout(r, 150));
  }
  return { error: "timeout" };
}
