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
import {
  blank,
  shift,
  today,
  items,
  breeds,
  register,
  Animal,
  merge,
} from "./herd";
export const demoKey = "asalvest.sandbox.v2";
export function pilot() {
  let h = blank();
  for (let i = 0; i < 4; i++) {
    const owner = {
      id: "GAR-00" + (i + 1),
      name: ["Abdi Hassan", "Amina Ali", "Hassan Noor", "Fatuma Abdi"][i],
      phone: "070000000" + i,
      pin: String(4126 + i),
      town: ["Garissa", "Dadaab", "Balambala", "Sankuri"][i],
      county: "Garissa",
      category: ["Youth", "Women", "Livestock Keeper", "Livestock Trader"][i],
      coop: "Garissa Coop " + (i >= 2 ? "B" : "A"),
    };
    // Split the final two 120-day stays between a keeper and a trader.
    const batch: Animal[] = (i < 2 ? [0, 1] : [i - 2]).map((j) => {
      const n = Math.min(i, 2) * 2 + j,
        weight = [300, 320, 285, 310, 330, 350][n],
        age = [44, 44, 89, 89, 113, 113][n],
        start = shift(today(), -age);
      return {
        owner: owner.id,
        tag: "G-00" + (n + 1),
        weight,
        entry: weight * 140,
        advance: j ? weight * 35 : 0,
        breed: breeds[Math.min(i, 2)],
        stay: i >= 2 ? 120 : 90,
        start,
        insured: n !== 4,
        feed: Object.fromEntries(
          Array.from({ length: age + 1 }, (_, d) => [
            shift(start, d),
            {
              done: true,
              note:
                d % 2 ? "Hay and mineral mix" : "Fodder and protein supplement",
            },
          ]),
        ),
        checks: {
          "Intake vaccination": true,
          "Scheduled booster": n !== 0,
          "Dipping / spray · month 1": true,
          "Dipping / spray · month 2": age >= 60,
          "Dipping / spray · month 3": age >= 90,
        },
        weights: Object.fromEntries(
          Array.from({ length: Math.floor(age / 14) }, (_, d) => [
            (d + 1) * 14,
            { kg: weight + (d + 1) * (12 + (n % 3)), verified: true },
          ]),
        ),
      };
    });
    h = register(h, owner, batch);
  }
  h.extras = [
    {
      name: "Transport from Garissa",
      date: shift(today(), -12),
      amount: 3000,
      bucket: "Outside Cash",
      shared: true,
      tags: h.animals.map((a) => a.tag),
    },
    {
      name: "Mineral feed top-up",
      date: today(),
      amount: 350,
      bucket: "Outside Cash",
      shared: false,
      tags: ["G-001"],
    },
  ];
  for (const i of [2, 3]) {
    const a = h.animals[i];
    a.sale = {
      price: i === 2 ? 89500 : 96000,
      ref: "DEMO-MP" + i,
      date: today(),
      items: items(h, a),
      fee: 1500,
    };
  }
  h.logs = h.animals.map((a) => ({
    tag: a.tag,
    time: new Date().toISOString(),
    body: merge(
      h,
      a,
      "Salaam {name}, {tag} weighs {weight} kg. Payout: {est_payout}.",
    ),
    status: "Sandbox Preview",
  }));
  return h;
}
export function localHerd(): import("./herd").Herd {
  const raw = localStorage.getItem(demoKey);
  if (raw) return JSON.parse(raw);
  const h = pilot();
  localStorage.setItem(demoKey, JSON.stringify(h));
  return h;
}
