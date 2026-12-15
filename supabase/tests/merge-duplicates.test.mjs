// Tests supabase/scripts/merge_duplicates.sql on the LOCAL stack with fake data. Resets the local DB.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";

const status = JSON.parse(execSync("pnpm exec supabase status -o json", { encoding: "utf8" }));
const API = status.API_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(API)) throw new Error("Local stack only: " + API);
const SERVICE = status.SERVICE_ROLE_KEY;
const ANON = status.ANON_KEY;
const sql = (text) => execSync("docker exec -i supabase_db_BOTSWANA-YSA psql -U postgres -v ON_ERROR_STOP=1 -qtA",
  { input: text, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
const SCRIPT = fs.readFileSync(new URL("../scripts/merge_duplicates.sql", import.meta.url), "utf8");
const run = (expected) => sql(`BEGIN; SET LOCAL merge.expected_pairs = '${expected}';\n${SCRIPT}\nCOMMIT;`);

async function add(row) {
  const r = await fetch(`${API}/rest/v1/registrations`, { method: "POST", headers: { apikey: SERVICE,
    Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(row) });
  assert.equal(r.status, 201, await r.text());
}

before(async () => {
  execSync("pnpm exec supabase db reset", { stdio: "ignore" });
  await add({ full_name: "Test Ama Older", registration_number: "YSA-2026-000001", allergy: "Peanuts", branch_ward: "Old Ward",
    profile_photo_path: "a/old.jpg", payment_proof_path: "p/old.pdf", created_at: "2026-12-01T10:00:00Z" });
  await add({ full_name: "test  ama older", registration_number: "YSA-2026-000002", allergy: "", branch_ward: "New Ward",
    profile_photo_path: "a/new.jpg", payment_proof_path: "p/new.pdf", created_at: "2026-12-05T10:00:00Z" });
  await add({ full_name: "Test Bo Twice", registration_number: "YSA-2026-000003", diet: "Vegetarian", created_at: "2026-12-02T10:00:00Z" });
  await add({ full_name: "Test Bo Twice", registration_number: "YSA-2026-000004", created_at: "2026-12-03T10:00:00Z" });
  await add({ full_name: "Test Single Person", registration_number: "YSA-2026-000005" });
});

test("stops without changes when the pair count is not the expected one", () => {
  assert.throws(() => run(3), /stopped: found 2 duplicate groups \(expected 3\)/);
  assert.equal(sql("SELECT count(*) FROM public.registrations").trim(), "5");
});

test("merges: keeps the later record and photo, fills empty fields, backs up the earlier one", () => {
  run(2);
  const rows = JSON.parse(sql("SELECT json_agg(r ORDER BY registration_number) FROM public.registrations r"));
  assert.deepEqual(rows.map((r) => r.registration_number), ["YSA-2026-000002", "YSA-2026-000004", "YSA-2026-000005"]);
  const ama = rows[0];
  assert.equal(ama.profile_photo_path, "a/new.jpg", "latest photo");
  assert.equal(ama.branch_ward, "New Ward", "latest answer wins");
  assert.equal(ama.allergy, "Peanuts", "empty field filled from the earlier registration");
  assert.equal(ama.payment_proof_path, "p/new.pdf");
  assert.equal(rows[1].diet, "Vegetarian");
  const backup = JSON.parse(sql("SELECT json_agg(b ORDER BY registration_number) FROM private.removed_registrations b"));
  assert.deepEqual(backup.map((b) => b.registration_number), ["YSA-2026-000001", "YSA-2026-000003"]);
  assert.equal(backup[0].merged_into, ama.id);
  assert.equal(backup[0].data.payment_proof_path, "p/old.pdf", "earlier documents kept in the backup");
  assert.equal(backup[0].data.allergy, "Peanuts", "the whole earlier row is kept");
});

test("running it again finds nothing and changes nothing", () => {
  assert.throws(() => run(2), /found 0 duplicate groups/);
  assert.equal(sql("SELECT count(*) FROM public.registrations").trim(), "3");
});

test("backup table is not reachable through the website API", async () => {
  for (const key of [ANON]) {
    const r = await fetch(`${API}/rest/v1/removed_registrations?select=*`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    assert.ok(r.status >= 400, `status ${r.status}`);
  }
  assert.equal(sql("SELECT has_table_privilege('authenticated', 'private.removed_registrations', 'SELECT')").trim(), "f");
});
