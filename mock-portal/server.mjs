// A tiny MOCK e-Khata portal for demos and tests. No dependencies.
//
//   npm run portal            # http://localhost:8787
//   STAGE_SECONDS=20 npm run portal
//
// It is NOT a government website and talks to nothing real. Every
// application lives in memory and moves one stage forward every
// STAGE_SECONDS seconds after it is submitted, so the agent's status
// tracking has something to watch during a short demo.

import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");

export const STAGES = [
  {
    code: "RECEIVED",
    kn: "ಅರ್ಜಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ",
    remarks_kn: "ನಿಮ್ಮ ಅರ್ಜಿಯನ್ನು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಶೀಘ್ರದಲ್ಲೇ ದಾಖಲೆ ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗುವುದು.",
  },
  {
    code: "DOC_VERIFICATION",
    kn: "ದಾಖಲೆಗಳ ಪರಿಶೀಲನೆ ನಡೆಯುತ್ತಿದೆ",
    remarks_kn: "ಕ್ರಯಪತ್ರ ಮತ್ತು ಋಣಭಾರ ಪ್ರಮಾಣಪತ್ರವನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ.",
  },
  {
    code: "SITE_INSPECTION",
    kn: "ಕಂದಾಯ ಅಧಿಕಾರಿಯಿಂದ ಸ್ಥಳ ಪರಿಶೀಲನೆ",
    remarks_kn: "ಕಂದಾಯ ಅಧಿಕಾರಿ ಮುಂದಿನ ಮೂರು ಕೆಲಸದ ದಿನಗಳಲ್ಲಿ ಸ್ಥಳಕ್ಕೆ ಭೇಟಿ ನೀಡುತ್ತಾರೆ. ಮೂಲ ದಾಖಲೆಗಳನ್ನು ಸಿದ್ಧವಾಗಿಡಿ.",
  },
  {
    code: "ARO_APPROVAL",
    kn: "ಸಹಾಯಕ ಕಂದಾಯ ಅಧಿಕಾರಿಯ ಅನುಮೋದನೆಗೆ ಬಾಕಿ",
    remarks_kn: "ಸ್ಥಳ ಪರಿಶೀಲನೆ ಪೂರ್ಣಗೊಂಡಿದೆ. ಅಂತಿಮ ಅನುಮೋದನೆ ಬಾಕಿ ಇದೆ.",
  },
  {
    code: "APPROVED",
    kn: "ಅನುಮೋದಿಸಲಾಗಿದೆ – ಇ-ಖಾತಾ ನೀಡಲಾಗಿದೆ",
    remarks_kn: "ಅಭಿನಂದನೆಗಳು! ನಿಮ್ಮ ಇ-ಖಾತಾ ಸಿದ್ಧವಾಗಿದೆ. ಪೋರ್ಟಲ್‌ನಿಂದ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿಕೊಳ್ಳಿ.",
    final: true,
  },
];

export const APP_NO_RE = /^EK-\d{4}-\d{6}$/;

// Field ids the server insists on (mirrors the `required` attributes in index.html).
export const REQUIRED_FIELDS = [
  "fld01", "fld02", "fld03", "fld05", "fld06", "fld07", "fld08", "fld09",
  "fld10", "fld12", "fld13", "fld14", "fld15", "decl01",
];

// A pre-filled application so "check the status of EK-2026-004211" works
// in a demo without submitting anything first.
export const SEEDED_APP = "EK-2026-004211";

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

export function createPortal({ stageSeconds = 40, now = () => Date.now() } = {}) {
  const apps = new Map();
  let counter = 4500;
  const stageMs = stageSeconds * 1000;

  apps.set(SEEDED_APP, { submittedAt: now() - stageMs * 2.5, fields: { fld01: "Demo Applicant" } });

  function statusOf(appNo) {
    const app = apps.get(appNo);
    if (!app) return null;
    const elapsed = Math.max(0, now() - app.submittedAt);
    const index = Math.min(Math.floor(elapsed / stageMs), STAGES.length - 1);
    const stage = STAGES[index];
    return {
      application_number: appNo,
      stage_code: stage.code,
      status_kn: stage.kn,
      remarks_kn: stage.remarks_kn,
      step: index + 1,
      total_steps: STAGES.length,
      final: !!stage.final,
      updated_at: new Date(app.submittedAt + index * stageMs).toISOString(),
      history: STAGES.slice(0, index + 1).map((s, i) => ({
        stage_code: s.code,
        status_kn: s.kn,
        at: new Date(app.submittedAt + i * stageMs).toISOString(),
      })),
    };
  }

  function submit(fields) {
    const missing = REQUIRED_FIELDS.filter((id) => {
      const v = fields?.[id];
      return v === undefined || v === null || v === "" || v === false;
    });
    if (missing.length) {
      return { status: 400, body: { error_kn: "ಕಡ್ಡಾಯ ಮಾಹಿತಿ ಕಾಣೆಯಾಗಿದೆ", missing } };
    }
    counter += 1;
    const appNo = `EK-${new Date(now()).getUTCFullYear()}-${String(counter).padStart(6, "0")}`;
    apps.set(appNo, { submittedAt: now(), fields });
    return {
      status: 200,
      body: { application_number: appNo, message_kn: "ನಿಮ್ಮ ಅರ್ಜಿ ಯಶಸ್ವಿಯಾಗಿ ಸಲ್ಲಿಕೆಯಾಗಿದೆ." },
    };
  }

  function status(appNo) {
    if (!APP_NO_RE.test(appNo || "")) {
      return { status: 400, body: { error_kn: "ಅಮಾನ್ಯ ಅರ್ಜಿ ಸಂಖ್ಯೆ", code: "BAD_FORMAT" } };
    }
    const s = statusOf(appNo);
    if (!s) return { status: 404, body: { error_kn: "ಅರ್ಜಿ ಕಂಡುಬಂದಿಲ್ಲ", code: "NOT_FOUND" } };
    return { status: 200, body: s };
  }

  return { submit, status, apps };
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

export function createPortalServer(opts = {}) {
  const portal = createPortal(opts);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (req.method === "POST" && url.pathname === "/api/submit") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 100_000) return sendJson(res, 413, { error_kn: "ಮಾಹಿತಿ ತುಂಬಾ ದೊಡ್ಡದು" });
        }
        let body;
        try { body = JSON.parse(raw || "{}"); } catch { return sendJson(res, 400, { error_kn: "ಅಮಾನ್ಯ ವಿನಂತಿ" }); }
        const r = portal.submit(body.fields);
        return sendJson(res, r.status, r.body);
      }
      if (req.method === "GET" && url.pathname === "/api/status") {
        const r = portal.status(url.searchParams.get("app"));
        return sendJson(res, r.status, r.body);
      }
      if (req.method === "GET") {
        const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
        if (!/^[a-z0-9-]+\.(html|css|js)$/.test(name)) return sendJson(res, 404, { error_kn: "ಪುಟ ಕಂಡುಬಂದಿಲ್ಲ" });
        const file = await readFile(path.join(PUBLIC_DIR, name)).catch(() => null);
        if (!file) return sendJson(res, 404, { error_kn: "ಪುಟ ಕಂಡುಬಂದಿಲ್ಲ" });
        res.writeHead(200, { "Content-Type": TYPES[path.extname(name)], "Cache-Control": "no-store" });
        return res.end(file);
      }
      sendJson(res, 405, { error_kn: "ಅನುಮತಿ ಇಲ್ಲ" });
    } catch (e) {
      sendJson(res, 500, { error_kn: "ಸರ್ವರ್ ದೋಷ", detail: String(e.message) });
    }
  });

  return { server, portal };
}

// Run directly: node mock-portal/server.mjs
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = Number(process.env.PORT || 8787);
  const stageSeconds = Number(process.env.STAGE_SECONDS || 40);
  const { server } = createPortalServer({ stageSeconds });
  server.listen(port, "127.0.0.1", () => {
    console.log(`Mock e-Khata portal (fake data, not a government site): http://localhost:${port}/`);
    console.log(`Status moves one stage every ${stageSeconds}s. Seeded demo application: ${SEEDED_APP}`);
  });
}
