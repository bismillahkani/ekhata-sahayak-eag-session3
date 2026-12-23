# Demo video script (about 2½ minutes)

**Before recording**

1. `npm run portal` in a terminal (set `STAGE_SECONDS=20` for a faster status change).
2. Load the extension unpacked, add your Gemini key in Options, keep the fake demo profile.
3. Open http://localhost:8787 and click the extension icon to open the side panel.

**Recording**

1. **The problem (15 s).** Show the portal page. "This e-Khata application is all in Kannada. I can't read it. This is a mock portal with fake data, but the real one looks much like it."
2. **Translate (30 s).** Click *What is this page asking for? Show English labels.* Point at the panel: "Each step is shown: the call to Gemini with the full history, the tool call, and its result." Show `read_page`, `lookup_terms` (encumbrance certificate, sale deed) and the English labels appearing on the page.
3. **Fill (40 s).** Click *Fill my e-Khata application from my saved details.* Show `get_owner_profile`, then `fill_fields`. If a field fails (zone name instead of Z4, or the date format), point at the red error and the next call fixing it. Then the stop: "It won't tick the declaration. That's mine to do."
4. **Submit (30 s).** Tick the declaration yourself. Type *I've ticked it. Please submit.* The confirm card appears: "Nothing is submitted until I press Submit." Press it, show the application number on the page and in the panel, and the `watch_status` call.
5. **Tracking (25 s).** Wait for the Chrome notification ("step 2 of 5: Documents being verified"). Ask *What's the status of my application now?* to show `check_status`.
6. **Code and tests (15 s).** Show `src/lib/agent.js` (the loop) and `src/lib/tools.js` (8 tools with schemas and errors). Run `npm test`: 35 passing. Click **⬇ Log** to download the LLM log.

## YouTube details

**Title:** e-Khata Sahayak: an AI agent Chrome extension for a Kannada property portal (EAG V4 Session 3)

**Description:**
A Chrome extension agent that helps someone who doesn't read Kannada file and track an e-Khata (property record) application. It reads the Kannada form, labels it in English, fills it from saved details, asks before submitting, and watches the status with notifications until approval. Gemini is called in a loop with the full history; 8 custom tools with schemas and helpful errors. The demo uses a mock portal with fake data.
Code: <your GitHub repo link>
