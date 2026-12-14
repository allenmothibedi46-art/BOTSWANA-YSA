// What a scanned QR code means. Pure functions (no DOM), tested in staff/tests/scan-text.test.mjs.
//
// Accepted codes:
//   "YSA26:<32 hex>"         the pass page QR (pass token only, no personal data)
//   "<32 hex>"               a bare pass token
//   a pass link "…/pass?t=<32 hex>" (someone scans the link instead of the QR)
//   the old registration success-page QR (public/app.js): a text block with
//   "Registration: YSA-2026-123456". Only the number is used.

export const PASS_PREFIX = "YSA26:";
const TOKEN = /^[0-9a-f]{32}$/;
const REG_NUMBER = /\bYSA-\d{4}-[A-Z0-9]+\b/i;

export function isPassToken(s) {
  return TOKEN.test(String(s ?? ""));
}

// Returns { kind: "token" | "number", value } or null when the code is not ours.
export function parseScan(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  if (lower.startsWith(PASS_PREFIX.toLowerCase())) {
    const t = lower.slice(PASS_PREFIX.length).trim();
    return isPassToken(t) ? { kind: "token", value: t } : null;
  }
  if (isPassToken(lower)) return { kind: "token", value: lower };
  const link = /[?&]t=([0-9a-f]{32})(?:[&#]|$)/i.exec(text);
  if (link) return { kind: "token", value: link[1].toLowerCase() };
  const num = REG_NUMBER.exec(text);
  if (num) return { kind: "number", value: num[0].toUpperCase() };
  return null;
}
