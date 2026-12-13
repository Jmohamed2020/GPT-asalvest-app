import test from "node:test";
import assert from "node:assert/strict";
import { demoRequired, pilot } from "../src/lib/demo";
test("missing or placeholder settings choose demo, real formats choose Supabase", () => {
  const url = "https://abcdefghijklmnopqrst.supabase.co";
  const key = "sb_publishable_abcdefghijklmnopqrstuvwxyz";
  assert.ok(demoRequired());
  assert.ok(demoRequired(url, ""));
  assert.ok(demoRequired("", key));
  assert.ok(demoRequired("https://your-project.supabase.co", key));
  assert.ok(demoRequired(url, "your-anon-key"));
  assert.equal(demoRequired(url, key), false);
  assert.equal(
    demoRequired(url, "eyJhbGciOiJIUzI1NiJ9.payload.signature"),
    false,
  );
});
test("pilot sales and allocation match the six registered animals", () => {
  const s = pilot();
  assert.equal(s.animals.length, 6);
  assert.equal(s.animals.filter((a) => a.status === "Died").length, 1);
  assert.equal(s.payouts.length, 2);
  assert.equal(s.payouts[0].allocated_cost_ksh, 16000);
  assert.equal(s.payouts[0].total_payout_due_ksh, 51992);
  assert.equal(s.payouts[0].member_share_ksh, 23492);
  assert.equal(s.payouts[0].asalvest_share_ksh, 10068);
  assert.ok(s.message_logs.every((m) => m.status === "Sandbox Preview"));
});
