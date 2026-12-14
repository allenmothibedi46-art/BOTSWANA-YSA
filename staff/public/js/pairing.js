// Room pairing (Q-018, D-026). User, 2026-12-14: random, but people who are more likely NOT to know
// each other and to get along; women with women, men with men; one person may be alone.
// How that is read here [agent proposal, user to confirm]:
//   "not know each other" = different ward/branch, and preferably a different stake/district;
//   "get along"           = close in age.
// Pure functions (no DOM, no database), so they are unit-tested.
import { unitOf, BLANK } from "./units.js";

const norm = (s) => String(s ?? "").toLowerCase().replace(/\b(ward|branch)\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// Age in years on the first day of the conference (dob is stored as YYYY-MM-DD).
export function ageOn(dob, day = "2026-12-17") {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dob ?? ""));
  if (!m) return null;
  const [y, mo, d] = day.split("-").map(Number);
  let age = y - Number(m[1]);
  if (mo < Number(m[2]) || (mo === Number(m[2]) && d < Number(m[3]))) age -= 1;
  return age;
}

export const genderKey = (g) => (/^f/i.test(String(g ?? "").trim()) ? "F" : /^m/i.test(String(g ?? "").trim()) ? "M" : "?");

// Lower is better. Weights: same ward 10, same stake/district 4, each year of age gap over 3 costs 2.
export function cost(a, b) {
  let c = 0;
  const wa = norm(a.branch_ward), wb = norm(b.branch_ward);
  if (wa && wa === wb) c += 10;
  const ua = unitOf(a.stake), ub = unitOf(b.stake);
  if (ua !== BLANK && ua === ub) c += 4;
  const aa = ageOn(a.dob), ab = ageOn(b.dob);
  if (aa !== null && ab !== null) c += 2 * Math.max(0, Math.abs(aa - ab) - 3);
  return c;
}

function shuffle(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pairs one gender group. Returns arrays of 1 or 2 people (at most one single, when the count is odd).
function pairGroup(people, rand) {
  const left = shuffle(people, rand);
  const rooms = [];
  // Greedy: the next person in random order takes their best match (ties broken by the shuffle).
  while (left.length > 1) {
    const p = left.shift();
    let best = 0;
    for (let i = 1; i < left.length; i++) if (cost(p, left[i]) < cost(p, left[best])) best = i;
    rooms.push([p, left.splice(best, 1)[0]]);
  }
  // Improve: swap partners between two pairs when that lowers the total.
  for (let pass = 0, changed = true; changed && pass < 20; pass++) {
    changed = false;
    for (let i = 0; i < rooms.length; i++) {
      for (let j = i + 1; j < rooms.length; j++) {
        const [a, b] = rooms[i], [c, d] = rooms[j];
        const now = cost(a, b) + cost(c, d);
        if (cost(a, c) + cost(b, d) < now) { rooms[i] = [a, c]; rooms[j] = [b, d]; changed = true; }
        else if (cost(a, d) + cost(b, c) < now) { rooms[i] = [a, d]; rooms[j] = [c, b]; changed = true; }
      }
    }
  }
  if (left.length) rooms.push([left[0]]);
  return rooms;
}

// people: [{ id, gender, branch_ward, stake, dob }]. Returns { rooms: [[person, person?]], unknownGender: [] }.
// People whose gender is not Female/Male are not paired: an organiser places them by hand.
export function makePairs(people, rand = Math.random) {
  const by = { F: [], M: [], "?": [] };
  for (const p of people) by[genderKey(p.gender)].push(p);
  return { rooms: [...pairGroup(by.F, rand), ...pairGroup(by.M, rand)], unknownGender: by["?"] };
}
