// Runs the extension's agent and tools outside Chrome, for tests and the
// terminal scripts: the mock portal runs as a real local server and the portal
// page is loaded in jsdom with its own scripts. Page operations run as source
// text inside that page, exactly as chrome.scripting.executeScript would.

import { JSDOM } from "jsdom";
import { createPortalServer } from "../../mock-portal/server.mjs";

export async function startPortal(opts = {}) {
  const { server, portal } = createPortalServer(opts);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, portal, close: () => new Promise((r) => server.close(r)) };
}

export async function openPage(url) {
  const dom = await JSDOM.fromURL(url, {
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    beforeParse(window) {
      // The portal's own scripts use fetch with relative URLs.
      window.fetch = (input, init) => fetch(new URL(String(input), window.location.href), init);
    },
  });
  if (dom.window.document.readyState !== "complete") {
    await new Promise((r) => dom.window.addEventListener("load", r));
  }
  return dom;
}

/**
 * Run a self-contained page-ops function inside the jsdom page. The result is
 * copied out as JSON, like executeScript's serialised results.
 */
export function runInPage(dom, fn, args = []) {
  const copy = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const r = dom.window.eval(`(${fn.toString()})(...${JSON.stringify(args)})`);
  return r && typeof r.then === "function" ? Promise.resolve(r).then(copy) : copy(r);
}

export function makeNodeCtx({ dom, portalBase, profile = null, confirm = async () => true, watches = {} }) {
  return {
    portalBase,
    fetch: (...a) => fetch(...a),
    async runPageOp(fn, args = []) {
      return runInPage(dom, fn, args);
    },
    async getProfile() {
      return profile;
    },
    confirm,
    async startWatch({ application_number, every_minutes, current }) {
      watches[application_number] = { every_minutes, last_stage_code: current.stage_code };
      return { next_check_in_minutes: Math.max(0.5, every_minutes) };
    },
    watches,
  };
}

/** The applicant ticks the declaration themselves (simulated user action on the mock page). */
export function userTicksDeclaration(dom) {
  const box = dom.window.document.querySelector("[data-declaration]");
  box.checked = true;
  box.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
}
