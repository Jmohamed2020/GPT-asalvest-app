import { round, settlement, ratio } from "./math";
export const categories = [
  "Youth",
  "Women",
  "Livestock Trader",
  "Livestock Keeper",
];
export const breeds = [
  "Somali Boran",
  "Orma Boran",
  "Surqo",
  "Galla Goat",
  "Black Head Persian Sheep",
];
export const buckets = [
  "Outside Cash",
  "Internal / On-Farm",
  "Internal / Cash",
  "Reserve",
];
export const schedule = [
  "Purchased Protein Supplement",
  "Purchased Beef Minerals & Salt",
  "Farm-Grown Fodder (Energy & Fiber)",
  "Farm Labor, Water & Pen Maintenance",
  "Vaccines, Deworming & Tick Control",
  "Transportation (In & Out)",
  "Livestock Insurance (120 Days)",
  "County Cess & Movement Permits",
  "Miscellaneous & Contingency",
  "Buffer / Variance Margin",
];
export const today = () =>
  new Date(Date.now() + 10800000).toISOString().slice(0, 10);
export const shift = (date: string, d: number) =>
  new Date(Date.parse(date) + 86400000 * d).toISOString().slice(0, 10);
export const num = (v: number) =>
  v.toLocaleString("en-KE", { maximumFractionDigits: 2 });
export const cash = (v: number) => "KSh " + num(v);
export const sum = (numbers: number[]) =>
  round(numbers.reduce((a, b) => a + b, 0));
export const percent = (n: number, d: number) => num(ratio(n, d) * 100) + "%";
export type Owner = {
  name: string;
  phone: string;
  id: string;
  town: string;
  county: string;
  coop: string;
  category: string;
  pin: string;
};
export type Rate = {
  name: string;
  amount: number;
  bucket: string;
  shared: boolean;
};
export type Extra = Rate & { tags: string[]; date: string };
export type Animal = {
  tag: string;
  owner: string;
  breed: string;
  stay: number;
  start: string;
  weight: number;
  entry: number;
  advance: number;
  insured: boolean;
  feed: Record<string, { done: boolean; note: string }>;
  weights: Record<number, { kg: number; verified: boolean }>;
  checks: Record<string, boolean>;
  sale?: {
    price: number;
    ref: string;
    date: string;
    items: Rate[];
    fee: number;
  };
  death?: string;
};
export type Herd = {
  owners: Owner[];
  animals: Animal[];
  rates: Rate[];
  extras: Extra[];
  price: number;
  logs: { time: string; tag: string; body: string; status: string }[];
};
export function blank(): Herd {
  return {
    owners: [],
    animals: [],
    price: 238,
    extras: [],
    logs: [],
    rates: schedule.map((name, i) => ({
      name,
      shared: false,
      bucket: buckets[[0, 0, 1, 2, 0, 0, 0, 0, 0, 3][i]],
      amount: [72, 28, 75, 35, 15, 25, 14, 4, 12, 20][i],
    })),
  };
}
export const status = (a: Animal) =>
  a.sale ? "Sold" : a.death ? "Died" : "Active";
export const milestones = (a: Animal) => [
  14,
  28,
  42,
  56,
  70,
  84,
  ...(a.stay === 120 ? [98, 112, 120] : []),
];
export const tasks = (a: Pick<Animal, "stay">) => [
  "Intake vaccination",
  "Scheduled booster",
  ...Array.from(
    { length: a.stay / 30 },
    (_, i) => "Dipping / spray · month " + (i + 1),
  ),
];
export const latest = (a: Animal) =>
  milestones(a)
    .reverse()
    .map((d) => a.weights[d]?.kg)
    .find(Boolean) || a.weight;
export const exitWeight = (a: Animal) => round(a.weight + 0.9 * a.stay);
export function days(a: Animal) {
  return Math.min(
    a.stay,
    Math.max(
      0,
      1 +
        Math.round(
          (Date.parse(a.sale?.date || a.death || today()) -
            Date.parse(a.start)) /
            86400000,
        ),
    ),
  );
}
// Assign leftover cents in registration order so the shares sum to the ledger.
export function portion(amount: number, count: number, position: number) {
  const cents = Math.round(amount * 100);
  return (Math.floor(cents / count) + (position < cents % count ? 1 : 0)) / 100;
}
export function items(h: Herd, a: Animal, full = false): Rate[] {
  if (a.sale) return a.sale.items;
  const duration = full && !a.death ? a.stay : days(a);
  // Shared daily rates count animals present on each chargeable day.
  const splits: { count: number; position: number }[] = [];
  if (h.rates.some((r) => r.shared)) {
    const windows = h.animals.map((b) => ({
      tag: b.tag,
      start: b.start,
      end: b.sale?.date || b.death || "9999-12-31",
      limit: shift(b.start, b.stay - 1),
    }));
    for (let i = 0; i < duration; i++) {
      const day = shift(a.start, i);
      const present = windows.filter(
        (b) => b.start <= day && day <= b.limit && day <= b.end,
      );
      splits.push({
        count: present.length,
        position: present.findIndex((b) => b.tag === a.tag),
      });
    }
  }
  return [
    ...h.rates.map((r) => ({
      ...r,
      amount: r.shared
        ? sum(splits.map((s) => portion(r.amount, s.count, s.position)))
        : round(r.amount * duration),
    })),
    ...h.extras
      .filter((e) => e.tags.includes(a.tag))
      .map((e) => ({
        ...e,
        amount: portion(e.amount, e.tags.length, e.tags.indexOf(a.tag)),
      })),
  ];
}
export function estimate(
  h: Herd,
  a: Animal,
  full = true,
  price = a.sale?.price ?? round(exitWeight(a) * h.price),
) {
  const costs = items(h, a, full),
    expense = sum(costs.map((c) => c.amount)),
    result = settlement(price, a.entry, expense, a.advance);
  return {
    ...result,
    expense,
    costs,
    price,
    total: round(result.due + a.advance),
  };
}
export const normalize = (s: string) =>
  s.replace(/[\s-]/g, "").replace(/^\+?254/, "0");
export const pin = () =>
  String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
export function register(h: Herd, m: Owner, batch: Animal[]) {
  const existing = h.owners.find((o) => o.id === m.id);
  if (
    !m.id ||
    !m.name ||
    !/^0[17]\d{8}$/.test(m.phone) ||
    h.owners.some((o) => o.id !== m.id && o.phone === m.phone) ||
    (existing && existing.phone !== m.phone)
  )
    throw Error("Check member ID and unique Kenyan phone number.");
  if (
    !batch.length ||
    batch.length > 20 ||
    new Set(batch.map((a) => a.breed)).size !== 1 ||
    new Set(batch.map((a) => a.stay)).size !== 1
  )
    throw Error("Use one breed and stay for 1–20 animals.");
  const tags = new Set(h.animals.map((a) => a.tag));
  for (const a of batch) {
    if (!a.tag || tags.has(a.tag))
      throw Error("Enter a unique tag for each animal.");
    if (
      a.owner !== m.id ||
      ![90, 120].includes(a.stay) ||
      !breeds.includes(a.breed) ||
      !(
        a.entry > 0 &&
        a.weight > 0 &&
        a.advance >= 0 &&
        a.advance <= a.entry / 2
      )
    )
      throw Error("Check weight, entry value and the 50% advance limit.");
    tags.add(a.tag);
  }
  return {
    ...h,
    owners: existing ? h.owners : [...h.owners, m],
    animals: [...h.animals, ...batch],
  };
}
export function memberData(h: Herd, phone: string, code: string) {
  const m = h.owners.find((o) => o.phone === normalize(phone));
  if (!m || !code.trim()) return null;
  const list = h.animals.filter((a) => a.owner === m.id);
  if (
    m.pin !== code.trim() &&
    !list.some((a) => a.tag === code.trim().toUpperCase())
  )
    return null;
  return {
    name: m.name,
    animals: list.map((a) => ({
      tag: a.tag,
      breed: a.breed,
      insured: a.insured,
      stay: a.stay,
      start: a.start,
      weight: a.weight,
      weights: a.weights,
      checks: a.checks,
      feed: a.feed,
      state: status(a),
      due: a.death ? null : estimate(h, a).due,
      ref: a.sale?.ref,
    })),
  };
}
export type MemberData = NonNullable<ReturnType<typeof memberData>>;
export function merge(h: Herd, a: Animal, text: string) {
  const owner = h.owners.find((o) => o.id === a.owner)!;
  const tags: Record<string, string> = {
    name: owner.name,
    tag: a.tag,
    weight: num(latest(a)),
    gain: num(latest(a) - a.weight),
    est_payout: a.death ? "pending review" : cash(estimate(h, a).due),
    pin: owner.pin,
  };
  return text.replace(/\{(\w+)\}/g, (s, k) =>
    Object.hasOwn(tags, k) ? tags[k] : s,
  );
}
