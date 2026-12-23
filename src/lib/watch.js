// Background status watching. The service worker calls checkWatch() on each
// chrome.alarms tick; everything Chrome-specific is passed in, so it is testable.
//
// storage key "watches": { [applicationNumber]: { every_minutes, last_stage_code,
//   last_stage_en, last_checked_at, done, updates: [{stage_code, stage_en, status_kn, at}] } }

import { fetchStatus } from "./status.js";

export const WATCH_ALARM_PREFIX = "ekhata-watch:";

export async function checkWatch({ applicationNumber, portalBase, storage, fetchImpl = fetch, notify, clearAlarm, now = () => new Date() }) {
  const { watches = {} } = await storage.get("watches");
  const w = watches[applicationNumber];
  if (!w || w.done) {
    await clearAlarm(applicationNumber);
    return { skipped: true };
  }
  let s;
  try {
    s = await fetchStatus({ portalBase, applicationNumber, fetchImpl });
  } catch (e) {
    w.last_error = e.message;
    w.last_checked_at = now().toISOString();
    await storage.set({ watches: { ...watches, [applicationNumber]: w } });
    return { error: e.message };
  }
  const changed = s.stage_code !== w.last_stage_code;
  w.last_checked_at = now().toISOString();
  delete w.last_error;
  if (changed) {
    w.last_stage_code = s.stage_code;
    w.last_stage_en = s.stage_en;
    w.updates = [...(w.updates || []), { stage_code: s.stage_code, stage_en: s.stage_en, status_kn: s.status_kn, step: s.step, total_steps: s.total_steps, at: w.last_checked_at }];
    await notify({
      title: `e-Khata ${applicationNumber}: step ${s.step} of ${s.total_steps}`,
      message: `${s.stage_en} (${s.status_kn})`,
    });
  }
  if (s.final) {
    w.done = true;
    await clearAlarm(applicationNumber);
  }
  await storage.set({ watches: { ...watches, [applicationNumber]: w } });
  return { changed, status: s };
}
