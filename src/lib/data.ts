import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { adg, ratio, round } from "./math";
export const url = process.env.NEXT_PUBLIC_SUPABASE_URL!,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
import { demoRequired, demoFetch } from "./demo";
export const demo = demoRequired(url, key);
export const db = demo
  ? createClient("https://demo.invalid", "offline", {
      global: { fetch: demoFetch },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  : createClient(url.trim(), key.trim());
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Africa/Nairobi" });
export const days = (start: string, end: string) =>
  Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
export const number = (v: number) =>
  v.toLocaleString("en-KE", { maximumFractionDigits: 2 });
export const money = (v: number) => "KSh " + number(v);
export function sum<T>(list: T[], get: (row: T) => number) {
  return round(list.reduce((s, r) => s + get(r), 0));
}
export const categories = [
  "Feed & Fodder",
  "Veterinary & Medicine",
  "Water & Utilities",
  "Labor",
  "Takaful Insurance",
  "Logistics & Transport",
  "County Fees & Cess",
  "Agent Commission",
  "Other",
];
export const sexes = ["Bull", "Steer", "Heifer", "Cull Cow"];
type Base = { id: string };
type Group = Base & { name: string };
export type Cycle = Group & {
  start_date: string;
  length_days: number;
  planned_head_count: number;
  target_adg_kg: number;
  default_entry_price_ksh: number;
  expected_sale_price_ksh: number;
  mortality_provision_pct: number;
  status: string;
};
type Member = Base & {
  cooperative_id: string;
  full_name: string;
  phone_mpesa: string;
  national_or_member_id: string;
  gender: string;
  is_youth_under_35: boolean;
};
type Animal = Base & {
  tag_id: string;
  entry_date: string;
  cycle_id: string;
  cooperative_id: string;
  member_id: string;
  breed: string;
  sex_class: string;
  status: string;
  entry_weight_kg: number;
  entry_value_ksh: number;
  advance_amount_ksh: number;
  notes: string;
  photo_url: string;
};
type Detail = Base & { animal_id: string };
type Weight = Detail & {
  cycle_day: number;
  weigh_date: string;
  weight_kg: number;
};
type Health = Detail & {
  log_type: string;
  log_date: string;
  title: string;
  details: string;
  cost_ksh: number;
  takaful_policy_no: string;
  insured_value: number;
  claim_status: string;
  claim_payout: number;
};
type Sale = Detail & {
  sale_date: string;
  final_weight_kg: number;
  actual_sale_price_ksh: number;
  allocated_cost_ksh: number;
  cost_items: Record<string, number>;
  gross_profit_ksh: number;
  member_share_ksh: number;
  asalvest_share_ksh: number;
  total_payout_due_ksh: number;
  mpesa_ref: string;
  is_paid: boolean;
};
type Expense = Base & {
  cycle_id: string;
  cost_date: string;
  category: string;
  description: string;
  amount_ksh: number;
  paid_by_mpesa_ref: string;
  notes: string;
};
type Recovery = Base & {
  cycle_id: string;
  received: string;
  amount: number;
  description: string;
};
type Message = Base & {
  sent_at: string;
  recipient_name: string;
  tag_id: string;
  channel: string;
  status: string;
  message_body: string;
  cycle_id: string;
};
async function read<T>(
  client: SupabaseClient,
  table: string,
  enabled = true,
  columns = "*",
) {
  const all: T[] = [];
  if (enabled)
    for (;;) {
      const { data, error } = await client
        .from(table)
        .select(columns)
        .order("id")
        .range(all.length, all.length + 499);
      if (error) throw error;
      all.push(...(data as unknown as T[]));
      if (data.length < 500) break;
    }
  return all;
}
export async function load(client: SupabaseClient, admin: boolean) {
  const [
    cycles,
    groups,
    members,
    animals,
    weights,
    health,
    sales,
    costs,
    recoveries,
    messages,
  ] = await Promise.all([
    read<Cycle>(client, "cycles"),
    read<Group>(client, "cooperatives"),
    read<Member>(client, "members"),
    read<Animal>(
      client,
      "animals",
      true,
      "id,tag_id,entry_date,cycle_id,cooperative_id,member_id,breed,sex_class,status,entry_weight_kg,entry_value_ksh,advance_amount_ksh,notes",
    ),
    read<Weight>(client, "weight_logs"),
    read<Health>(client, "health_insurance_logs"),
    read<Sale>(client, "payouts"),
    read<Expense>(client, "cycle_costs", admin),
    read<Recovery>(client, "recoveries", admin),
    read<Message>(client, "message_logs", admin),
  ]);
  cycles.sort((a, b) => b.start_date.localeCompare(a.start_date));
  const herd = animals
    .map((a) => {
      const cycle = cycles.find((c) => c.id === a.cycle_id)!,
        member = members.find((m) => m.id === a.member_id)!,
        group = groups.find((g) => g.id === a.cooperative_id)!;
      const logs = weights
          .filter((w) => w.animal_id === a.id)
          .sort((x, y) => x.cycle_day - y.cycle_day),
        last = logs.at(-1),
        sale = sales.find((s) => s.animal_id === a.id);
      const latest =
        sale?.final_weight_kg ?? last?.weight_kg ?? a.entry_weight_kg;
      const elapsed = days(
        a.entry_date,
        sale?.sale_date ?? last?.weigh_date ?? a.entry_date,
      );
      const allocation = round(
        ratio(
          sum(
            costs.filter((c) => c.cycle_id === cycle.id),
            (c) => c.amount_ksh,
          ),
          animals.filter((r) => r.cycle_id === cycle.id).length,
        ),
      );
      return {
        ...a,
        cycle,
        member,
        group,
        sale,
        logs,
        health: health
          .filter((h) => h.animal_id === a.id)
          .sort((x, y) => x.log_date.localeCompare(y.log_date)),
        latest,
        gain: round(latest - a.entry_weight_kg),
        elapsed,
        rate: adg(latest, a.entry_weight_kg, elapsed),
        projected:
          a.status === "Died"
            ? 0
            : round(latest * cycle.expected_sale_price_ksh),
        allocation: sale?.allocated_cost_ksh ?? allocation,
      };
    })
    .sort((a, b) => a.tag_id.localeCompare(b.tag_id));
  return { cycles, groups, members, herd, costs, recoveries, messages };
}
export type Data = Awaited<ReturnType<typeof load>>;
export type Head = Data["herd"][number];
