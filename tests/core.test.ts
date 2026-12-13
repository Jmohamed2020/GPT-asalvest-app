import test from "node:test";
import assert from "node:assert/strict";
import { adg, allowed, settlement } from "../src/lib/math";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
test("profit and advance", () =>
  assert.deepEqual(settlement(900, 500, 100, 200), {
    gross: 300,
    member: 210,
    company: 90,
    due: 510,
  }));
for (const n of [500, 600])
  test("waiver at " + n, () =>
    assert.deepEqual(settlement(n, 500, 100, 500), {
      gross: n - 600,
      member: 0,
      company: 0,
      due: 0,
    }),
  );
test("growth", () => {
  assert.equal(adg(328, 300, 28), 1);
  assert.equal(adg(300, 300, 0), 0);
  assert.equal(adg(286, 300, 14), -1);
});
test("role gates", () => {
  for (const role of ["asalvest_admin", "cooperative_user", "unknown"]) {
    assert.equal(allowed(role, "admin"), role === "asalvest_admin");
    assert.equal(allowed(role, "coop"), false);
  }
});
test("Postgres isolation, settlement and payment locks", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated;create role anon;create schema auth;create table auth.users(id uuid primary key);grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql as $$select current_setting('app.uid')::uuid$$;`);
    for (const f of ["migrations/001_init", "seed"])
      await db.exec(readFileSync("supabase/" + f + ".sql", "utf8"));
    const uid = (n: number) => "00000000-0000-0000-0000-00000000000" + n;
    await db.exec(`insert into auth.users values('${uid(1)}'),('${uid(2)}'),('${uid(3)}');
insert into profiles select '${uid(1)}','cooperative_user',id from cooperatives where name like '%A';
insert into profiles select '${uid(2)}','cooperative_user',id from cooperatives where name like '%B';
insert into profiles values('${uid(3)}','asalvest_admin',null);set role authenticated;`);
    const login = (i: number) => db.exec(`set app.uid='${uid(i)}'`);
    const rows = async (s: string) =>
      (await db.query<Record<string, unknown>>("select * from " + s)).rows;
    await login(3);
    await db.exec(
      "insert into cycle_costs(cycle_id,cost_date,category,description,amount_ksh) select id,current_date,'Other','test',1000 from cycles",
    );
    await login(2);
    for (const t of ["animals", "members", "weight_logs", "cycle_costs"])
      assert.equal((await rows(t)).length, 0);
    await assert.rejects(
      db.exec("update profiles set role='asalvest_admin', cooperative_id=null"),
    );
    await login(1);
    assert.equal((await rows("animals")).length, 1);
    assert.equal((await rows("cycle_costs")).length, 0);
    const intake = (tag: string) =>
      db.exec(
        `select register_animal(jsonb_build_object('cooperative_id',cooperatives.id,'cycle_id',cycles.id,'tag_id','${tag}','entry_weight_kg',200,'entry_buy_price_ksh',140,'breed','Boran','sex_class','Bull','entry_date',current_date,'paid_at_entry',false,'advance_amount_ksh',0), '{"full_name":"New Member","phone_mpesa":"0700000001","national_or_member_id":"TEST","gender":"Female","is_youth_under_35":true}') from cooperatives cross join cycles`,
      );
    await assert.rejects(intake("G-001"));
    assert.equal((await rows("members")).length, 1);
    const sale =
      "insert into payouts(animal_id,sale_date,final_weight_kg,actual_sale_price_ksh) select id,current_date,350,53000 from animals";
    await assert.rejects(db.exec(sale));
    await login(3);
    await db.exec(sale);
    await db.exec("update payouts set is_paid=true,mpesa_ref='OK'");
    await assert.rejects(db.exec("update payouts set is_paid=false"));
    await login(1);
    assert.equal(
      Number((await rows("payouts"))[0].total_payout_due_ksh),
      49000,
    );
    await intake("G-002");
    assert.equal((await rows("members")).length, 2);
    await login(2);
    assert.equal((await rows("payouts")).length, 0);
    await db.exec("reset role; create role service_role;");
    await db.exec(readFileSync("supabase/migrations/002_feedlot.sql", "utf8"));
    await db.exec("set role authenticated");
    await login(1);
    assert.equal((await rows("animals")).length, 0);
    assert.equal((await rows("feedlot")).length, 0);
    await assert.rejects(db.exec("select member_attempt('123')"));
    await login(3);
    assert.equal((await rows("feedlot")).length, 1);
    const { pilot } = await import("../src/lib/demo");
    await db.query("update feedlot set revision=1, herd=$1", [
      JSON.stringify(pilot()),
    ]);
    await assert.rejects(
      db.exec(
        `update feedlot set revision=2, herd='{"animals":[],"owners":[]}'`,
      ),
    );
    await db.exec("reset role;set role service_role");
    for (let i = 0; i < 9; i++)
      assert.equal(
        (await db.query<{ ok: boolean }>("select member_attempt('123') as ok"))
          .rows[0].ok,
        i < 8,
      );
  } finally {
    await db.close();
  }
});

test("no live provider calls with missing credentials", async () => {
  for (const k of ["AFRICASTALKING_API_KEY", "WHATSAPP_TOKEN"])
    delete process.env[k];
  const { deliver } = await import("../src/lib/messaging");
  for (const channel of ["SMS", "WhatsApp"])
    assert.equal(
      await deliver(channel, "0700000000", "Example"),
      "Sandbox Preview",
    );
});
