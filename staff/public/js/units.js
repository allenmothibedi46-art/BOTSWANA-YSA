// Maps the free-text "stake" answer to the official unit (list from the user, 2026-12-13).
// Matches on the stake field only (user's instruction). Anything unclear goes to CHECK so a person
// decides: we never guess a unit.
export const UNITS = [
  { name: "Gaborone Botswana Stake", match: /gabor/i },
  { name: "Francistown Botswana District", match: /francis/i },
  { name: "Kanye Botswana District", match: /kanye/i },
  { name: "Botswana/Namibia Mission", match: /namibia/i },
];
export const CHECK = "Check unit";

export function unitOf(stake) {
  const s = String(stake ?? "");
  return UNITS.find((u) => u.match.test(s))?.name ?? CHECK;
}

// Sort position: official units in list order, CHECK last.
export function unitRank(name) {
  const i = UNITS.findIndex((u) => u.name === name);
  return i === -1 ? UNITS.length : i;
}
