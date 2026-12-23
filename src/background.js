// Service worker: opens the side panel from the toolbar button and runs the
// background status watches (chrome.alarms → portal status API → notification).

import { checkWatch, WATCH_ALARM_PREFIX } from "./lib/watch.js";
import { DEFAULT_PORTAL_BASE } from "./lib/chrome-ctx.js";
import { DEMO_PROFILE } from "./lib/profile.js";

const enablePanel = () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
chrome.runtime.onInstalled.addListener(async () => {
  enablePanel();
  // First install: start with the fake demo profile so the demo works out of the box.
  const { profile } = await chrome.storage.local.get("profile");
  if (!profile) await chrome.storage.local.set({ profile: DEMO_PROFILE });
});
chrome.runtime.onStartup.addListener(enablePanel);

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith(WATCH_ALARM_PREFIX)) return;
  const applicationNumber = alarm.name.slice(WATCH_ALARM_PREFIX.length);
  const { portalBase = DEFAULT_PORTAL_BASE } = await chrome.storage.local.get("portalBase");
  await checkWatch({
    applicationNumber,
    portalBase,
    storage: chrome.storage.local,
    notify: ({ title, message }) =>
      chrome.notifications.create(`ekhata-${applicationNumber}-${Date.now()}`, {
        type: "basic",
        iconUrl: chrome.runtime.getURL("icons/icon128.png"),
        title,
        message,
        priority: 2,
      }),
    clearAlarm: (app) => chrome.alarms.clear(WATCH_ALARM_PREFIX + app),
  });
});
