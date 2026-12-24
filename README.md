# 🏠 e-Khata Sahayak (ಇ-ಖಾತಾ ಸಹಾಯಕ) – an agentic Chrome extension

EAG V4 · Session 3 assignment: turn a Chrome plugin into an **agent** that calls the LLM in a loop with the full history, shows every tool call and result, and uses at least 3 custom tools to do something an LLM can't do alone.

**The problem.** In Bengaluru, getting an e-Khata (the property's record in the city corporation's books) means filling an application on a portal that is mostly in Kannada. If you don't read Kannada, you can't tell what each field wants, what the notices say, or what the status page means, and you have to keep checking back until it's approved.

**What the agent does.** In a side panel next to the portal tab, you ask in English. The agent:

1. reads the Kannada page (fields, dropdowns, notices),
2. looks legal terms up in a fixed glossary and puts **English labels on the form itself**,
3. fills the form from your saved details, fixing its own mistakes from the page's validation errors,
4. **stops for you**: it never ticks the declaration and only submits after you press Submit in the panel,
5. checks the application status and **keeps watching it in the background**, with a Chrome notification every time the stage changes, until it's approved.

An LLM alone can't do any of that: it can't see or change the page, doesn't know your property details, can't call the portal's status API, and can't keep checking over hours.

> **Demo safety.** The demo runs on a **mock portal** in this repo (`mock-portal/`), with a red "MOCK PORTAL" banner, a made-up corporation name and entirely fake owner and property data. The extension's page tools only work on `http://localhost:8787`, so it never touches the real portal.

## The agent loop

```
 you ask in the side panel
          │
          ▼
 Gemini ◄── full history (every user message, model turn and tool result) + 8 tool declarations
          │
   function calls? ── no ──► final answer in the panel
          │ yes
          ▼
 validate the arguments against the tool's schema ── invalid ──► helpful error back to the model
          │ valid
          ▼
 run the tool (page / profile / portal API / you / background watch)
          │
          ▼
 show the call + result in the panel, append both to the history ──► call Gemini again
```

The loop is [`src/lib/agent.js`](src/lib/agent.js) (`runAgent`). It keeps Gemini's turns exactly as returned (so Gemini 3's thought signatures go back), feeds every tool result back as a `functionResponse`, turns every failure (unknown tool, bad arguments, tool error, crash) into a message the model can act on, retries an empty or malformed reply, and stops after 12 model calls per question.

## The 8 tools

Each tool has a clear name, a description, an argument schema (sent to Gemini and checked again by [`validate.js`](src/lib/validate.js)) and helpful error messages. Definitions: [`src/lib/tools.js`](src/lib/tools.js).

| Tool | What it does that the LLM can't | Example helpful error |
|---|---|---|
| `read_page` | Reads the live portal tab: Kannada labels, dropdown options, formats, notices, current values | "The active tab is not the e-Khata portal (it shows …). Ask the user to switch to that tab." |
| `lookup_terms` | Looks Kannada civic/legal terms up in a fixed glossary ([`glossary.js`](src/lib/glossary.js)) | "Not in the glossary. Translate it yourself and tell the user it is your own translation." |
| `show_english_labels` | Writes English labels next to the Kannada ones **on the page** | "None of these field ids exist on the page: name. Call read_page and use its field_id values." |
| `get_owner_profile` | Reads your saved owner/property details (Options page) | "No owner profile is saved. Ask the user to open the Options page…" |
| `fill_fields` | Types values into the form, checking each against the page's rules | "\"Mahadevapura\" is not an option. Use one of these option values: Z1 (ಪೂರ್ವ), … Z4 (ಮಹದೇವಪುರ) …" |
| `submit_application` | Checks required fields and the declaration, asks **you** with a summary, then presses the portal's Submit and reads the application number | "The declaration (decl01) is not ticked. Only the applicant may tick it. Tell the user in English what it says…" |
| `check_status` | Calls the portal's status API | "The portal has no application EK-2026-999999. Check the number with the user…" |
| `watch_status` | Sets a background `chrome.alarms` watch that notifies you on every stage change until approval | "Could not reach the portal at … Is the mock portal running? Start it with \"npm run portal\"." |

## Which tools the agent used for each example

From the real Gemini run in [`logs/live-gemini-3.5-flash-lite-2026-12-24T04-41-53-232Z.md`](logs/live-gemini-3.5-flash-lite-2026-12-24T04-41-53-232Z.md):

| Example request | Tools, in order |
|---|---|
| "What is this page asking for? Show English labels on the form." | `read_page` → `lookup_terms` → `show_english_labels` |
| "Fill my e-Khata application from my saved details." | `get_owner_profile` → `fill_fields` → `submit_application` (stops: declaration not ticked) |
| "I've read the declaration and ticked it. Please submit." | `submit_application` (the user confirms) → `watch_status` |
| "What's the status of my application now?" | `check_status` |
| "Check the status of EK-2026-004211 and explain it in English." | `check_status` |

## LLM logs

- [`logs/sample-scripted-run.md`](logs/sample-scripted-run.md) / [`.json`](logs/sample-scripted-run.json): the whole demo through the **real** loop, tools, page and mock portal, but with a **scripted** model (`scripts/lib/scripted-model.js`) instead of Gemini. It shows the exact shape of a run: each step's full-history size, every call, every result, the user's confirmation.
- [`logs/live-gemini-3.5-flash-lite-2026-12-24T04-41-53-232Z.md`](logs/live-gemini-3.5-flash-lite-2026-12-24T04-41-53-232Z.md) / [`.json`](logs/live-gemini-3.5-flash-lite-2026-12-24T04-41-53-232Z.json): a **real Gemini** run of the whole demo, made with `npm run live` (needs your key in `.env`). In these terminal runs the script plays the applicant: it ticks the mock declaration and confirms the submit.
- [`logs/live-gemini-3.5-flash-lite-2026-12-24T04-39-17-655Z.md`](logs/live-gemini-3.5-flash-lite-2026-12-24T04-39-17-655Z.md) / [`.json`](logs/live-gemini-3.5-flash-lite-2026-12-24T04-39-17-655Z.json): another **real Gemini** run. Gemini returned a 503 during the fill request, so the next `submit_application` failed with the list of empty fields, and the agent used that error to call `fill_fields` and submit again.
- In the extension, **⬇ Log** in the side panel downloads the full log of the current chat (system prompt, tool declarations, every event and the complete `contents` history sent to Gemini).

## Run it

**1. Start the mock portal** (Node 20+, no dependencies):

```bash
npm run portal            # http://localhost:8787  (STAGE_SECONDS=40 by default)
```

The status moves one stage every 40 seconds after you submit. `EK-2026-004211` is a pre-made application you can check without submitting.

**2. Load the extension:** `chrome://extensions` → Developer mode → **Load unpacked** → this folder.

**3. Add your Gemini key:** the ⚙ button in the panel (or the extension's Options). The key stays in `chrome.storage.local` and is only sent to Google's Gemini API. The Options page also holds the owner/property details, pre-filled with fake demo data.

**4. Use it:** open http://localhost:8787, click the extension's toolbar icon to open the side panel, and try the three suggestion buttons.

## Tests

```bash
npm install
npm test        # 35 tests
```

- `agent.test.js`: the loop, full history on every call, thought signatures kept, errors fed back, recovery, several calls per turn, empty replies, the step limit.
- `validate.test.js`: argument checks and the Gemini schema conversion.
- `gemini.test.js`: request shape (key in a header, tools, system prompt) and API errors, with a fake `fetch`.
- `page-ops.test.js`: the page functions run **as source text inside the mock portal page** (jsdom), the way `chrome.scripting.executeScript` runs them.
- `tools.test.js`: every tool and its errors, the submit safety checks, the background watch.
- `portal.test.js`: the mock portal's submit and status API.
- `e2e.test.js`: the whole demo end to end on the real mock portal server.

Other scripts: `npm run replay` rewrites the scripted log, `npm run live` makes real LLM logs, `npm run zip` builds the extension zip.

## Files

| Path | What |
|---|---|
| `manifest.json` | MV3 manifest: side panel, service worker, options |
| `src/sidepanel.*` | Chat, the visible reasoning chain, the submit confirmation, watch updates, log download |
| `src/background.js` | Opens the panel; runs status watches (`chrome.alarms` → status API → notification) |
| `src/options.*` | Gemini key, model, step limit, owner/property details |
| `src/lib/agent.js` | The agent loop |
| `src/lib/tools.js` | The 8 tools |
| `src/lib/page-ops.js` | Self-contained functions that run in the portal tab |
| `src/lib/chrome-ctx.js` | Tool context in Chrome (only acts on the portal tab) |
| `src/lib/gemini.js` | Gemini REST client with function calling |
| `src/lib/validate.js` | Argument checks + schema conversion for Gemini |
| `src/lib/glossary.js`, `status.js`, `watch.js`, `prompt.js`, `profile.js` | Glossary, status names and fetch, background watch, system prompt, demo profile |
| `mock-portal/` | The mock Kannada portal (server + pages) |
| `scripts/` | Replay, live run, zip, and the Node harness used by tests |
| `docs/DEMO_SCRIPT.md` | Demo video script and YouTube text |

## Limits

- Built and tested against the mock portal. A real portal has a different layout, sign-in and document uploads; the page functions would need adapting, and on a real portal the applicant must review and submit themselves.
- The agent never ticks a declaration or submits without your click; that's deliberate.
- Model default: `gemini-3.5-flash-lite` (change it in Options).

MIT licence.
