// Fake people only (CLAUDE.md §5).
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePairs, cost, ageOn, genderKey } from "../public/js/pairing.js";

// Small seeded random so results repeat.
function seeded(seed) {
  return () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}
let n = 0;
const person = (gender, ward, stake, dob) => ({ id: `p${++n}`, gender, branch_ward: ward, stake, dob });

test("age on the first conference day", () => {
  assert.equal(ageOn("2000-12-17"), 26);
  assert.equal(ageOn("2000-12-18"), 25);
  assert.equal(ageOn("bad"), null);
});

test("gender keys", () => {
  assert.equal(genderKey("Female"), "F");
  assert.equal(genderKey(" male"), "M");
  assert.equal(genderKey(""), "?");
});

test("same ward costs more than same stake, which costs more than different units", () => {
  const a = person("Female", "Ward 1", "Gaborone Botswana Stake", "2000-01-01");
  const sameWard = person("Female", "ward 1", "gaborone stake", "2000-01-01");
  const sameStake = person("Female", "Ward 2", "Gaborone", "2000-01-01");
  const other = person("Female", "Kanye Branch", "Kanye Botswana District", "2000-01-01");
  assert.ok(cost(a, sameWard) > cost(a, sameStake));
  assert.ok(cost(a, sameStake) > cost(a, other));
  assert.equal(cost(a, other), 0);
});

test("never mixes genders; everyone appears once; at most one single per gender", () => {
  const people = [];
  for (let i = 0; i < 7; i++) people.push(person("Female", `W${i % 3}`, i % 2 ? "Gaborone" : "Kanye", `199${i}-05-01`));
  for (let i = 0; i < 4; i++) people.push(person("Male", `W${i}`, "Francistown", `200${i}-05-01`));
  const { rooms, unknownGender } = makePairs(people, seeded(7));
  assert.equal(unknownGender.length, 0);
  const ids = rooms.flat().map((p) => p.id).sort();
  assert.deepEqual(ids, people.map((p) => p.id).sort());
  for (const r of rooms) {
    assert.ok(r.length === 1 || r.length === 2);
    assert.equal(new Set(r.map((p) => p.gender)).size, 1);
  }
  assert.equal(rooms.filter((r) => r.length === 1 && r[0].gender === "Female").length, 1);
  assert.equal(rooms.filter((r) => r.length === 1 && r[0].gender === "Male").length, 0);
});

test("avoids pairing people from the same ward when there is a choice", () => {
  // Two wards, two people each: the best pairing crosses wards.
  const people = [
    person("Male", "A", "Gaborone", "2000-01-01"), person("Male", "A", "Gaborone", "2000-01-01"),
    person("Male", "B", "Kanye", "2000-01-01"), person("Male", "B", "Kanye", "2000-01-01"),
  ];
  for (let s = 1; s < 20; s++) {
    const { rooms } = makePairs(people, seeded(s));
    for (const [x, y] of rooms) assert.notEqual(x.branch_ward, y.branch_ward);
  }
});

test("people with no gender recorded are left for an organiser", () => {
  const { rooms, unknownGender } = makePairs([person("", "A", "x", "2000-01-01"), person("Female", "A", "x", "2000-01-01")], seeded(1));
  assert.equal(unknownGender.length, 1);
  assert.equal(rooms.length, 1);
});
