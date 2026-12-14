// Maps the free-text "stake" answer to the unit printed on the tag (list from the user, 2026-12-13).
// Matches on the stake field only (user's instruction).
// User, 2026-12-14: units from outside Botswana print as typed (e.g. "Pretoria South Africa Mission");
// answers that say only "District" / "Stake" print a box to write the unit in by hand.
export const UNITS = [
  { name: "Gaborone Botswana Stake", match: /gabor/i },
  { name: "Francistown Botswana District", match: /francis/i },
  { name: "Kanye Botswana District", match: /kanye/i },
  { name: "Botswana/Namibia Mission", match: /namibia/i },
];
export const BLANK = "Unit:"; // printed as a box with space to write the unit by hand
const NO_UNIT = /^(district|stake|mission|ward|branch|unit|n\/?a|none|-)?$/i;

// "KAGISO molefe" style fixes only when the whole answer is one case; keeps "South Africa" as typed.
function tidy(s) {
  const t = String(s ?? "").trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s'/-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
}

export function unitOf(stake) {
  const s = String(stake ?? "").trim();
  const official = UNITS.find((u) => u.match.test(s));
  if (official) return official.name;
  if (NO_UNIT.test(s)) return BLANK;
  return tidy(s);
}

// Sort position: official units in list order, then other units (as typed), then the write-in ones.
export function unitRank(name) {
  const i = UNITS.findIndex((u) => u.name === name);
  if (i !== -1) return i;
  return name === BLANK ? UNITS.length + 1 : UNITS.length;
}
