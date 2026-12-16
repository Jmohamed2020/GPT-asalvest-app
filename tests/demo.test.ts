import test from "node:test";
import assert from "node:assert/strict";
import { pilot, demoRequired } from "../src/lib/demo";
import {
  blank,
  categories,
  estimate,
  exitWeight,
  items,
  memberData,
  register,
  merge,
  sum,
  days,
} from "../src/lib/herd";
test("zero config, fresh and blank", () => {
  assert.ok(demoRequired());
  assert.ok(demoRequired("https://your-project.supabase.co", "placeholder"));
  assert.equal(blank().animals.length, 0);
  assert.equal(pilot().owners.length, 4);
});
test("rates and allocation", () => {
  const h = pilot();
  h.extras = [];
  const a = h.animals[0],
    b = h.animals[4];
  assert.equal(sum(h.rates.map((r) => r.amount)), 300);
  assert.equal(estimate(h, a).expense, 27000);
  assert.equal(estimate(h, b).expense, 36000);
  assert.equal(exitWeight(a), 381);
  assert.equal(days(a), 45);
  const locked = estimate(h, h.animals[2]);
  h.rates[0].shared = true;
  assert.equal(items(h, a)[0].amount, (45 * 72) / 6);
  assert.deepEqual(estimate(h, h.animals[2]), locked);
  const before = estimate(h, a).due;
  h.extras.push({
    name: "Feed",
    bucket: "Outside Cash",
    shared: false,
    tags: [a.tag],
    amount: 1000,
    date: a.start,
  });
  assert.equal(estimate(h, a).due, before - 700);
});
test("member scope, credentials and messages", () => {
  const h = pilot();
  const m = memberData(h, "+254700000000", "g-001")!;
  assert.equal(m.animals.length, 2);
  assert.deepEqual(m, memberData(h, "0700000000", "4126"));
  assert.equal(memberData(h, "0700000000", "G-003"), null);
  assert.ok(!JSON.stringify(m).includes("4126"));
  assert.ok(
    !merge(
      h,
      h.animals[0],
      "{name} {tag} {weight} {gain} {est_payout} {pin}",
    ).includes("{"),
  );
});
test("batch constraints", () => {
  const h = pilot(),
    m = h.owners[0],
    a = { ...h.animals[0], tag: "NEW" };
  assert.throws(() => register(h, m, [a, a]));
  assert.throws(() => register(h, m, [{ ...a, advance: a.entry * 0.51 }]));
  assert.throws(() => register(h, m, [a, { ...a, tag: "X", breed: "Surqo" }]));
  assert.throws(() => register(h, m, [a, { ...a, tag: "X", stay: 120 }]));
  assert.equal(register(h, m, [a]).animals.length, 7);
});
test("one-off shared costs reconcile to the cent", async () => {
  const { portion } = await import("../src/lib/herd");
  assert.deepEqual(
    [0, 1, 2].map((i) => portion(100, 3, i)),
    [33.34, 33.33, 33.33],
  );
});
test("Garissa samples cover every category and include settled payouts", () => {
  const h = pilot();
  assert.deepEqual(new Set(h.owners.map(o => o.category)), new Set(categories));
  for (const o of h.owners) {
    assert.ok(memberData(h, o.phone, o.pin)?.animals.length);
  }
  assert.ok(h.logs.every(l => l.status === "Sandbox Preview"));
  const sold = h.animals.find(a => a.sale)!;
  const result = estimate(h, sold);
  assert.ok(result.member > 0);
  assert.equal(result.member, result.gross * 7 / 10);
  assert.equal(result.company, result.gross * 3 / 10);
});
