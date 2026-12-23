// Known status codes of the (mock) portal, with fixed English names. The
// status tools add these next to the portal's Kannada text so notifications
// don't depend on the model.

export const APP_NO_PATTERN = "^EK-\\d{4}-\\d{6}$";
export const APP_NO_RE = new RegExp(APP_NO_PATTERN);
export const APP_NO_EXAMPLE = "EK-2026-004211";

export const STAGE_EN = {
  RECEIVED: "Application received",
  DOC_VERIFICATION: "Documents being verified",
  SITE_INSPECTION: "Site inspection by the revenue officer",
  ARO_APPROVAL: "Waiting for final approval by the Assistant Revenue Officer",
  APPROVED: "Approved: e-Khata issued",
  REJECTED: "Rejected",
};

export function stageEnglish(code) {
  return STAGE_EN[code] || `Unknown stage (${code})`;
}

/** Fetch one application's status from the portal. Throws readable errors. */
export async function fetchStatus({ portalBase, applicationNumber, fetchImpl = fetch }) {
  let res;
  try {
    res = await fetchImpl(`${portalBase}/api/status?app=${encodeURIComponent(applicationNumber)}`);
  } catch (e) {
    const err = new Error(`Could not reach the portal at ${portalBase} (${e.message}). Is the mock portal running? Start it with "npm run portal".`);
    err.code = "UNREACHABLE";
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 404) {
    const err = new Error(`The portal has no application ${applicationNumber}. Check the number with the user; it is on the acknowledgement and looks like ${APP_NO_EXAMPLE}.`);
    err.code = "NOT_FOUND";
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`The portal refused the request (HTTP ${res.status}, message in Kannada: ${data.error_kn || "none"}).`);
    err.code = "PORTAL_ERROR";
    throw err;
  }
  return { ...data, stage_en: stageEnglish(data.stage_code) };
}
