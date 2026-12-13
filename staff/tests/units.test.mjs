// Unit mapping against the stake spellings found on live (2026-12-13; spellings only, no personal data).
import { test } from "node:test";
import assert from "node:assert/strict";
import { unitOf, CHECK } from "../public/js/units.js";

const expected = {
  "Gaborone Botswana Stake": ["Botswana Gaborone Stake", "GABORONE", "Gaborone", "Gaborone  Botswana",
    "Gaborone Botswana", "Gaborone Botswana stake", "GABORONE BOTSWANA stake", "Gaborone stake",
    "Gaborone Stake Center", "Gaborone west", "Gaborone-Botswana", "Gaborone, Botswana",
    "GABORONE, BOTSWANA", "Gaborone, Botswana Stake", "Gaborone/Botswana", "Gaborone/Botswana stake",
    "Village ward Gaborone"],
  "Kanye Botswana District": ["Kanye", "kanye", "Kanye Botswana", "KANYE BOTSWANA DISTRICT",
    "Kanye distric", "kanye district", "Kanye District"],
  "Francistown Botswana District": ["Francistown", "FRANCISTOWN", "Francistown district", "Francistown District"],
  "Botswana/Namibia Mission": ["Botswana Namibia Mission", "Botswana Namibia mission", "Botswana/ Namibia Mission",
    "Botswana/Namibia", "Botswana/Namibia mission", "Botswana/Namibia stake"],
  [CHECK]: ["District", "Stake", "Southern", "Kgatleng", "Lobatse", "Maun", "Serowe", "Pretoria",
    "Pretoria South africa Mission", "Johannesburg south stake", "Klerksdorp District", "", null],
};

for (const [unit, spellings] of Object.entries(expected)) {
  test(`maps to ${unit}`, () => {
    for (const s of spellings) assert.equal(unitOf(s), unit, JSON.stringify(s));
  });
}
