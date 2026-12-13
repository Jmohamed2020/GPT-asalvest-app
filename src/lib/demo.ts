import { round, settlement } from "./math";

export function demoRequired(url = "", key = "") {
  const placeholder =
    /placeholder|your[-_ .]|example\.|<|>|replace[-_ ]?me|project[-_]?(ref|id)|xxxxxx|dummy|changeme/i;
  return (
    !/^https?:\/\/[^\s/]+/i.test(url.trim()) ||
    placeholder.test(url) ||
    placeholder.test(key) ||
    !/^(sb_publishable_[\w-]{16,}|eyJ[\w-]+\.[\w-]+\.[\w-]+)$/.test(key.trim())
  );
}
export const demoKey = "asalvest.pilot.v1";
type Row = Record<
  string,
  string | number | boolean | null | Record<string, number>
>;
type Store = Record<string, Row[]>;
const id = () => crypto.randomUUID();
const date = (d = 0) =>
  new Date(Date.now() + 10800000 + d * 86400000).toISOString().slice(0, 10);
function sell(s: Store, r: Row) {
  const a = s.animals.find((a) => a.id === r.animal_id);
  if (!a || a.status !== "Active" || String(r.sale_date) < String(a.entry_date))
    throw Error("Check animal status and sale date");
  const count = s.animals.filter((h) => h.cycle_id === a.cycle_id).length;
  const totals: Record<string, number> = {};
  let total = 0;
  for (const c of s.cycle_costs.filter((c) => c.cycle_id === a.cycle_id)) {
    const category = String(c.category);
    totals[category] = (totals[category] || 0) + Number(c.amount_ksh);
    total += Number(c.amount_ksh);
  }
  const allocation = round(total / count);
  for (const k in totals) totals[k] = round(totals[k] / count);
  const result = settlement(
    Number(r.actual_sale_price_ksh),
    Number(a.entry_value_ksh),
    allocation,
    Number(a.advance_amount_ksh),
  );
  a.status = "Sold";
  s.payouts.push({
    ...r,
    id: id(),
    cost_items: totals,
    allocated_cost_ksh: allocation,
    gross_profit_ksh: result.gross,
    member_share_ksh: result.member,
    asalvest_share_ksh: result.company,
    total_payout_due_ksh: result.due,
  });
}
export function pilot(): Store {
  const cycle_id = "pilot";
  const s: Store = {
    cooperatives: ["A", "B"].map((id) => ({
      id,
      name: "Garissa Coop " + id,
      county: "Garissa",
    })),
    cycles: [
      {
        id: cycle_id,
        name: "Cycle 1 — Garissa Pilot",
        start_date: date(-89),
        length_days: 90,
        planned_head_count: 50,
        target_adg_kg: 0.95,
        default_entry_price_ksh: 140,
        expected_sale_price_ksh: 238,
        member_share_pct: 0.7,
        asalvest_share_pct: 0.3,
        mortality_provision_pct: 0.02,
        status: "Open",
      },
    ],
    members: [],
    animals: [],
    weight_logs: [],
    health_insurance_logs: [],
    payouts: [],
    message_logs: [],
    recoveries: [
      {
        id: id(),
        cycle_id,
        description: "Feed purchasing margin",
        received: date(-5),
        amount: 4800,
      },
    ],
    cycle_costs: [
      "Feed & Fodder",
      "Veterinary & Medicine",
      "Takaful Insurance",
      "Logistics & Transport",
      "Labor",
    ].map((category, i) => ({
      id: id(),
      cycle_id,
      category,
      cost_date: date(-85 + i * 12),
      description: [
        "Hay and finishing ration",
        "Deworming and vaccines",
        "Herd coverage",
        "Garissa collection",
        "Feedlot team",
      ][i],
      amount_ksh: [72000, 5400, 4200, 6000, 8400][i],
      paid_by_mpesa_ref: "DEMO-C0" + i,
    })),
  };
  const names = [
    "Abdi Hassan",
    "Amina Ali",
    "Mohamed Noor",
    "Hawa Osman",
    "Yusuf Ahmed",
    "Fatuma Aden",
  ];
  names.forEach((full_name, i) => {
    const cooperative_id = i < 3 ? "A" : "B",
      member_id = "m" + i,
      animal_id = "a" + i,
      tag_id = "G-00" + (i + 1),
      phone_mpesa = "070000000" + i;
    const entry_weight_kg = [300, 275, 320, 285, 340, 310][i],
      advance_amount_ksh = [5000, 10000, 0, 8000, 15000, 0][i];
    s.members.push({
      id: member_id,
      cooperative_id,
      full_name,
      phone_mpesa,
      national_or_member_id: "GAR-10" + i,
      gender: i % 2 ? "Female" : "Male",
      is_youth_under_35: [1, 2, 5].includes(i),
    });
    s.animals.push({
      id: animal_id,
      member_id,
      cooperative_id,
      cycle_id,
      tag_id,
      breed: ["Somali Boran", "Orma Boran", "Surqo"][i % 3],
      sex_class: ["Bull", "Heifer", "Steer", "Cull Cow", "Steer", "Heifer"][i],
      entry_date: date(-89),
      entry_weight_kg,
      entry_buy_price_ksh: 140,
      entry_value_ksh: entry_weight_kg * 140,
      advance_amount_ksh,
      paid_at_entry: advance_amount_ksh > 0,
      status: i === 5 ? "Died" : "Active",
      notes: "Garissa pilot intake",
    });
    for (let j = 1; j <= [5, 6, 4, 6, 6, 2][i]; j++) {
      const cycle_day = j * 14,
        weight_kg =
          entry_weight_kg +
          Math.round(cycle_day * [0.96, 1.06, 0.88, 0.91, 1.12, 0.54][i]);
      s.weight_logs.push({
        id: id(),
        animal_id,
        cycle_day,
        weight_kg,
        weigh_date: date(cycle_day - 89),
      });
      if (j === 2)
        s.message_logs.push({
          id: id(),
          cycle_id,
          recipient_phone: phone_mpesa,
          recipient_name: full_name,
          tag_id,
          channel: i % 2 ? "SMS" : "WhatsApp",
          message_body: `Salaam ${full_name}! Day 28 update for ${tag_id}: ${weight_kg} kg (+${weight_kg - entry_weight_kg} kg since entry).`,
          status: "Sandbox Preview",
          sent_at: date(-61) + "T09:00:00Z",
        });
    }
    s.health_insurance_logs.push(
      {
        id: id(),
        animal_id,
        log_type: "Vaccine",
        title: "Foot-and-mouth vaccination",
        log_date: date(-87),
        details: "Routine intake visit",
        cost_ksh: 900,
      },
      {
        id: id(),
        animal_id,
        log_type: "Insurance",
        title: "Livestock Takaful",
        takaful_policy_no: "TK-GAR-00" + i,
        insured_value: entry_weight_kg * 140,
        claim_status: i === 5 ? "Claim Filed" : "Active",
        log_date: date(-88),
        cost_ksh: 700,
      },
    );
    if (i === 5)
      s.health_insurance_logs.push({
        id: id(),
        animal_id,
        log_type: "Mortality",
        log_date: date(-54),
        title: "Respiratory illness",
        details: "Veterinary report submitted",
        claim_status: "Claim Filed",
      });
  });
  for (const i of [1, 4]) {
    const final_weight_kg = i === 1 ? 370 : 440;
    sell(s, {
      animal_id: "a" + i,
      sale_date: date(),
      final_weight_kg,
      actual_sale_price_ksh: final_weight_kg * 238,
      mpesa_ref: "DEMO-MP0" + i,
      is_paid: true,
    });
    const payout = s.payouts.at(-1)!;
    s.message_logs.push({
      id: id(),
      cycle_id,
      recipient_phone: s.members[i].phone_mpesa,
      recipient_name: names[i],
      tag_id: s.animals[i].tag_id,
      channel: i === 1 ? "WhatsApp" : "SMS",
      message_body: `Salaam ${names[i]}! ${s.animals[i].tag_id} sold for KSh ${payout.actual_sale_price_ksh}. Your profit share is KSh ${payout.member_share_ksh}. M-Pesa payout KSh ${payout.total_payout_due_ksh} (${payout.mpesa_ref}).`,
      status: "Sandbox Preview",
      sent_at: new Date().toISOString(),
    });
  }
  return s;
}
function visible(s: Store, table: string, r: Row, admin: boolean) {
  if (admin || table === "cycles") return true;
  if (table === "cooperatives") return r.id === "A";
  if (table === "members" || table === "animals")
    return r.cooperative_id === "A";
  return s.animals.some(
    (a) => a.id === r.animal_id && a.cooperative_id === "A",
  );
}
function register(
  s: Store,
  body: { animal: Row; owner_details: Row | null },
  admin: boolean,
) {
  const a = body.animal,
    m = body.owner_details;
  if (!admin && a.cooperative_id !== "A") throw Error("Choose Garissa Coop A");
  if (!a.tag_id || s.animals.some((h) => h.tag_id === a.tag_id))
    throw Error("Enter a unique ear tag");
  if (m) {
    if (
      s.members.some(
        (h) =>
          h.cooperative_id === a.cooperative_id &&
          h.national_or_member_id === m.national_or_member_id,
      )
    )
      throw Error("Select the existing member");
    a.member_id = id();
    s.members.push({ ...m, id: a.member_id, cooperative_id: a.cooperative_id });
  }
  if (
    !s.members.some(
      (h) => h.id === a.member_id && h.cooperative_id === a.cooperative_id,
    )
  )
    throw Error("Check member");
  const entry_value_ksh = round(
    Number(a.entry_weight_kg) * Number(a.entry_buy_price_ksh),
  );
  if (Number(a.advance_amount_ksh) > entry_value_ksh)
    throw Error("Advance exceeds entry value");
  const row = { ...a, id: id(), entry_value_ksh, status: "Active" };
  s.animals.push(row);
  return row.id;
}
function saveRow(s: Store, table: string, row: Row, match?: Row) {
  for (const k of Object.keys(row))
    if (
      /(_kg|_ksh|_pct|^length_days|^planned_head_count|^insured_value|^claim_payout|^amount)$/.test(
        k,
      )
    )
      row[k] = Number(row[k]);
  if (
    ["cycles", "cooperatives"].includes(table) &&
    s[table].some((r) => r !== match && r.name === row.name)
  )
    throw Error("This name already exists");
  if (Number(row.mortality_provision_pct) > 1)
    throw Error("Use a percentage from 0 to 100");
  if (table === "weight_logs")
    match = s.weight_logs.find(
      (w) => w.animal_id === row.animal_id && w.cycle_day === row.cycle_day,
    );
  if (table === "payouts") {
    if (row.is_paid && !row.mpesa_ref) throw Error("Enter a payment reference");
    if (match?.is_paid) throw Error("Payment is locked");
    if (!match) {
      sell(s, row);
      return s.payouts.at(-1)!;
    }
  }
  if (table === "health_insurance_logs" && row.log_type === "Mortality") {
    const a = s.animals.find((a) => a.id === row.animal_id);
    if (!a || a.status !== "Active")
      throw Error("Only active animals can be marked as died");
    a.status = "Died";
  }
  if (match) return Object.assign(match, row);
  const result = { ...row, id: id() };
  s[table].push(result);
  return result;
}
// Browser-only PostgREST transport. Only the operations used by the portals are supported.
export const demoFetch: typeof fetch = async (input, init) => {
  try {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const table = url.pathname.split("/").at(-1)!;
    const admin = location.pathname.startsWith("/admin");
    const raw = localStorage.getItem(demoKey);
    const s: Store = raw ? JSON.parse(raw) : pilot();
    if (!raw) localStorage.setItem(demoKey, JSON.stringify(s));
    const matchId = url.searchParams.get("id")?.slice(3);
    const single = new Headers(init?.headers).get("accept")?.includes("object");
    const method = init?.method ?? "GET";
    if (method === "GET") {
      const offset = Number(url.searchParams.get("offset"));
      const rows = s[table]
        .filter(
          (r) => visible(s, table, r, admin) && (!matchId || r.id === matchId),
        )
        .slice(offset, offset + Number(url.searchParams.get("limit") || 500));
      return Response.json(single ? (rows[0] ?? null) : rows);
    }
    const body = JSON.parse(String(init?.body));
    let result;
    if (table === "register_animal") result = register(s, body, admin);
    else {
      if (!admin) throw Error("Administrator access required");
      const match = s[table].find((r) => r.id === matchId);
      if (method === "PATCH" && !match) throw Error("Record not found");
      const rows = (Array.isArray(body) ? body : [body]).map((r) =>
        saveRow(s, table, r, match),
      );
      result = single ? rows[0] : rows;
    }
    localStorage.setItem(demoKey, JSON.stringify(s));
    return Response.json(result);
  } catch (e) {
    return Response.json({ message: (e as Error).message }, { status: 400 });
  }
};
