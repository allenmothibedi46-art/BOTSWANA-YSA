import { test } from "node:test";
import assert from "node:assert/strict";
import { parseScan, isPassToken } from "../public/js/scan-text.js";

const T = "0123456789abcdef0123456789abcdef";

test("pass QR, bare token and pass link give the token", () => {
  assert.deepEqual(parseScan(`YSA26:${T}`), { kind: "token", value: T });
  assert.deepEqual(parseScan(` ysa26:${T.toUpperCase()} `), { kind: "token", value: T });
  assert.deepEqual(parseScan(T), { kind: "token", value: T });
  assert.deepEqual(parseScan(`https://example.test/pass?t=${T}`), { kind: "token", value: T });
  assert.deepEqual(parseScan(`https://example.test/pass?x=1&t=${T}#top`), { kind: "token", value: T });
});

test("old success-page QR gives the full registration number (Q-008c)", () => {
  const old = "BOTSWANA YSA CONFERENCE 2026\nRegistration: YSA-2026-123456\nName: Test Person\nWard/Branch: X\nStake/District: Y\nPhone: 71000000";
  assert.deepEqual(parseScan(old), { kind: "number", value: "YSA-2026-123456" });
  assert.deepEqual(parseScan("ysa-2026-00000a"), { kind: "number", value: "YSA-2026-00000A" });
});

test("anything else is rejected", () => {
  for (const bad of ["", null, "hello", `YSA26:${T}0`, "YSA26:", "YSA-2026", `${T}0`, "https://example.test/?t=123"]) {
    assert.equal(parseScan(bad), null, String(bad));
  }
  assert.equal(isPassToken(T), true);
  assert.equal(isPassToken(T.toUpperCase()), false);
});
