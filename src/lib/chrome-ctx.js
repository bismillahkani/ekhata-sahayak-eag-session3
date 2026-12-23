// Tool context for the extension (side panel). Page operations run in the
// active tab with chrome.scripting, and ONLY if that tab is the portal origin
// set on the Options page (default: the local mock portal).

import { ToolError } from "./tools.js";
import { WATCH_ALARM_PREFIX } from "./watch.js";

export const DEFAULT_PORTAL_BASE = "http://localhost:8787";
export const ALLOWED_PORTALS = ["http://localhost:8787", "http://127.0.0.1:8787"];

export function makeChromeCtx({ portalBase = DEFAULT_PORTAL_BASE, confirm }) {
  async function portalTab() {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const url = tab?.url || "";
    const origin = (() => { try { return new URL(url).origin; } catch { return ""; } })();
    if (!tab?.id || !ALLOWED_PORTALS.includes(origin)) {
      throw new ToolError(`The active tab is not the e-Khata portal${url ? ` (it shows ${url})` : ""}. This agent only works on ${portalBase}. Ask the user to switch to that tab and try again.`);
    }
    return tab;
  }

  return {
    portalBase,
    fetch: (...a) => fetch(...a),
    async runPageOp(fn, args = []) {
      const tab = await portalTab();
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: fn, args });
      if (res?.error) throw new Error(res.error.message || String(res.error));
      return res?.result;
    },
    async getProfile() {
      const { profile } = await chrome.storage.local.get("profile");
      return profile ?? null;
    },
    confirm,
    async startWatch({ application_number, every_minutes, current }) {
      const { watches = {} } = await chrome.storage.local.get("watches");
      watches[application_number] = {
        every_minutes,
        last_stage_code: current.stage_code,
        last_stage_en: current.stage_en,
        last_checked_at: new Date().toISOString(),
        done: false,
        updates: [{ stage_code: current.stage_code, stage_en: current.stage_en, status_kn: current.status_kn, step: current.step, total_steps: current.total_steps, at: new Date().toISOString() }],
      };
      await chrome.storage.local.set({ watches });
      const period = Math.max(0.5, every_minutes);
      await chrome.alarms.create(WATCH_ALARM_PREFIX + application_number, { delayInMinutes: period, periodInMinutes: period });
      return { next_check_in_minutes: period };
    },
  };
}
