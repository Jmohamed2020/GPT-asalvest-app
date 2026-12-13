import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { Table, Field } from "./common";
import { db, demo } from "../lib/data";
import {
  Herd,
  status,
  estimate,
  latest,
  cash,
  num,
  sum,
  days,
  percent,
  categories,
  buckets,
  merge,
  today,
} from "../lib/herd";
import type { View } from "./portal";
const titles = [
  "Member statement",
  "Profit & loss",
  "Cost analysis",
  "Herd & Takaful",
  "Cohort impact",
];
type Block = { title: string; headers: string[]; rows: (string | number)[][] };
function report(h: Herd, index: number, id: string): Block[] {
  const herd = h.animals,
    expenses = herd.flatMap((a) => estimate(h, a, false).costs),
    spent = sum(expenses.map((e) => e.amount)),
    sold = herd.filter((a) => a.sale);
  if (index === 0) {
    const m = h.owners.find((m) => m.id === id);
    if (!m) return [];
    const animals = herd.filter((a) => a.owner === id);
    return [
      {
        title:
          m.name +
          " · " +
          m.phone +
          " · " +
          m.coop +
          " · " +
          m.town +
          ", " +
          m.county,
        headers: [
          "Tag",
          "Breed",
          "Status",
          "Entry",
          "Advance",
          "Costs",
          "Net payout",
          "M-Pesa",
        ],
        rows: animals.map((a) => {
          const p = estimate(h, a);
          return [
            a.tag,
            a.breed,
            status(a),
            a.entry,
            a.advance,
            p.expense,
            a.death ? "Review" : cash(p.due),
            a.sale?.ref || "—",
          ];
        }),
      },
      {
        title: "Member totals · KSh",
        headers: ["Estimated cash due", "Settled cash", "Advances"],
        rows: [
          [
            sum(
              animals
                .filter((a) => status(a) === "Active")
                .map((a) => estimate(h, a).due),
            ),
            sum(animals.filter((a) => a.sale).map((a) => estimate(h, a).due)),
            sum(animals.map((a) => a.advance)),
          ],
        ],
      },
      ...animals.flatMap((a) => {
        const p = estimate(h, a);
        return [
          {
            title:
              a.tag +
              " · " +
              a.stay +
              " days · Takaful " +
              (a.insured ? "active" : "inactive"),
            headers: [
              "Entry date",
              "Entry kg",
              "Latest kg",
              "Sale / estimate",
              "Profit",
              "Member share",
              "ASALvest",
            ],
            rows: [
              [
                a.start,
                a.weight,
                latest(a),
                a.death ? "—" : p.price,
                a.death ? "—" : p.gross,
                a.death ? "—" : p.member,
                a.death ? "—" : p.company,
              ],
            ],
          },
          {
            title: "Weight progression",
            headers: ["Day", "Weight kg", "Verified"],
            rows: Object.entries(a.weights).map(([day, w]) => [
              day,
              w.kg,
              w.verified ? "Yes" : "No",
            ]),
          },
          {
            title:
              "Deductions · " +
              (a.sale ? "settled" : a.death ? "accrued" : "projected"),
            headers: ["Item", "Allocation", "KSh"],
            rows: p.costs.map((e) => [
              e.name,
              e.shared ? "Shared" : "Individual",
              e.amount,
            ]),
          },
          {
            title: "Care",
            headers: ["Schedule", "Verified"],
            rows: Object.entries(a.checks).map(([k, v]) => [
              k,
              v ? "Yes" : "No",
            ]),
          },
          {
            title: "Daily feed",
            headers: ["Day", "Done", "Notes"],
            rows: Object.entries(a.feed)
              .sort()
              .map(([day, f]) => [day, f.done ? "Yes" : "No", f.note]),
          },
        ];
      }),
    ];
  }
  const shares = sum(sold.map((a) => estimate(h, a).company)),
    fees = sum(sold.map((a) => a.sale!.fee)),
    gain = sum(herd.map((a) => latest(a) - a.weight)),
    headDays = sum(herd.map(days));
  const costs = {
    title: "Accrued feedlot expenses",
    headers: ["Source", "KSh", "Share"],
    rows: buckets.map((b) => {
      const n = sum(
        expenses.filter((e) => e.bucket === b).map((e) => e.amount),
      );
      return [b, n, percent(n, spent)];
    }),
  };
  if (index === 1)
    return [
      {
        title: "ASALvest · KSh",
        headers: [
          "30% share",
          "Recovered fees",
          "Revenue",
          "Operating expenses",
          "Net profit",
        ],
        rows: [
          [shares, fees, shares + fees, spent, sum([shares, fees, -spent])],
        ],
      },
      costs,
    ];
  if (index === 2)
    return [
      costs,
      {
        title: "Cost efficiency",
        headers: [
          "Total KSh",
          "Animal days",
          "KSh/head/day",
          "Gain kg",
          "KSh/kg gained",
        ],
        rows: [
          [
            spent,
            headDays,
            headDays ? num(spent / headDays) : "—",
            gain,
            gain > 0 ? num(spent / gain) : "—",
          ],
        ],
      },
    ];
  if (index === 3)
    return [
      {
        title: "Takaful by herd status",
        headers: ["Status", "Animals", "Active cover", "Inactive cover"],
        rows: ["Active", "Sold", "Died"].map((s) => {
          const list = herd.filter((a) => status(a) === s),
            covered = list.filter((a) => a.insured).length;
          return [s, list.length, covered, list.length - covered];
        }),
      },
      {
        title: "Animal register",
        headers: ["Tag", "Member", "Stay", "Status", "Takaful"],
        rows: herd.map((a) => [
          a.tag,
          h.owners.find((o) => o.id === a.owner)!.name,
          a.stay,
          status(a),
          a.insured ? "Active" : "Inactive",
        ]),
      },
    ];
  return [
    {
      title: "Member and livestock impact",
      headers: [
        "Category",
        "Owners",
        "Animals",
        "Sold",
        "Cash paid incl. advances",
      ],
      rows: categories.map((c) => {
        const owners = h.owners.filter((o) => o.category === c),
          animals = herd.filter((a) => owners.some((o) => o.id === a.owner));
        return [
          c,
          owners.length,
          animals.length,
          animals.filter((a) => a.sale).length,
          sum(
            animals.map((a) => a.advance + (a.sale ? estimate(h, a).due : 0)),
          ),
        ];
      }),
    },
  ];
}
function download(blocks: Block[], title: string) {
  const csv = [
    [title, today()],
    ...blocks.flatMap((b) => [[b.title], b.headers, ...b.rows, []]),
  ]
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            (typeof x === "string" && /^\s*[=+@-]/.test(x) ? "'" : "") +
            String(x).replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv" }),
  );
  link.download = title + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function Reports({ h }: View) {
  const [index, I] = useState(0),
    [id, S] = useState(h.owners[0]?.id);
  const blocks = report(h, index, id);
  return (
    <>
      <div className="filters no-print">
        <Field
          label="Report"
          options={titles}
          onChange={(s) => I(titles.indexOf(s))}
        />
        {!index && (
          <Field label="Member" value={id} options={h.owners} onChange={S} />
        )}
        <Button onClick={() => window.print()}>Print / PDF</Button>
        <Button
          variant="outline"
          onClick={() => download(blocks, titles[index])}
        >
          Export CSV
        </Button>
      </div>
      <section>
        <small>ASALvest · {today()}</small>
        <h2>{titles[index]}</h2>
        {!blocks.length && <p>Register a member first.</p>}
        {blocks.map((b, i) => (
          <div key={i}>
            <h3>{b.title}</h3>
            <Table {...b} />
          </div>
        ))}
      </section>
    </>
  );
}
const templates = [
  "Salaam {name}! Biweekly update for {tag}: {weight} kg, gain {gain} kg. Payout: {est_payout}.",
  "Salaam {name}! Monthly ASALvest update: {tag} weighs {weight} kg. Payout: {est_payout}.",
  "Salaam {name}! View {tag} at asalvest.co.ke/member with your phone and PIN {pin}.",
];
export function Messages({ h, save }: View) {
  const [state, S] = useState("Active"),
    [stay, D] = useState("All stays"),
    [text, T] = useState(templates[0]),
    [live, L] = useState(false),
    [busy, B] = useState(false),
    [notice, N] = useState(""),
    [skip, X] = useState<string[]>([]);
  useEffect(() => {
    if (!demo)
      fetch("/api/messages")
        .then((r) => r.json())
        .then((d) => L(d.live))
        .catch(() => N("Check messaging settings."));
  }, []);
  const rows = h.animals
    .filter(
      (a) =>
        (state === "All statuses" || status(a) === state) &&
        (stay === "All stays" || a.stay === +stay),
    )
    .map((a) => ({
      owner: h.owners.find((o) => o.id === a.owner)!,
      tag: a.tag,
      body: merge(h, a, text),
    }));
  const targets = rows.filter((r) => !skip.includes(r.tag));
  async function send() {
    if (
      !confirm(
        (live ? "Send live SMS to " : "Save local previews for ") +
          targets.length +
          " animals?",
      )
    )
      return;
    B(true);
    try {
      if (demo) {
        await save({
          ...h,
          logs: [
            ...targets.map((r) => ({
              tag: r.tag,
              body: r.body,
              time: new Date().toISOString(),
              status: "Sandbox Preview",
            })),
            ...h.logs,
          ],
        });
        N("Previews saved. No SMS sent.");
      } else {
        const token = (await db!.auth.getSession()).data.session?.access_token;
        for (const r of targets) {
          const res = await fetch("/api/messages", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              tag: r.tag,
              template: text,
              preview: r.body,
              phone: r.owner.phone,
              confirmed: live,
            }),
          });
          if (!res.ok) throw Error();
        }
        location.reload();
      }
    } catch {
      N("Interrupted. Check provider history before retrying.");
    } finally {
      B(false);
    }
  }
  return (
    <>
      <section>
        <h2>{live ? "Live SMS" : "SMS preview · no delivery"}</h2>
        <div className="filters">
          <Field
            label="Animal status"
            options={["Active", "Sold", "Died", "All statuses"]}
            onChange={S}
          />
          <Field
            label="Stay (days)"
            options={["All stays", "90", "120"]}
            onChange={D}
          />
          <Field
            label="Template"
            options={["Biweekly", "Monthly", "Member PIN"]}
            onChange={(s) =>
              T(templates[["Biweekly", "Monthly", "Member PIN"].indexOf(s)])
            }
          />
        </div>
        <label>
          {"Message · {name} {tag} {weight} {gain} {est_payout} {pin}"}
          <textarea
            rows={3}
            maxLength={1200}
            value={text}
            onChange={(e) => T(e.target.value)}
          />
        </label>
        <Table
          headers={["Include", "Owner", "Phone", "Tag", "Preview"]}
          rows={rows.map((r) => [
            <input
              key={r.tag}
              type="checkbox"
              aria-label={r.tag}
              checked={!skip.includes(r.tag)}
              onChange={(e) =>
                X(
                  e.target.checked
                    ? skip.filter((t) => t !== r.tag)
                    : [...skip, r.tag],
                )
              }
            />,
            r.owner.name,
            r.owner.phone,
            r.tag,
            <div key="body" className="min-w-56 whitespace-normal">
              {r.body}
            </div>,
          ])}
        />
        <Button
          disabled={busy || !targets.length || !text.trim()}
          onClick={send}
        >
          {live ? "Send SMS" : "Log previews"} · {targets.length}
        </Button>
        <p role="status">{notice}</p>
      </section>
      <section>
        <h2>SMS history</h2>
        <Table
          headers={["Date", "Tag", "Status", "Message"]}
          rows={h.logs.map((l) => [
            new Date(l.time).toLocaleString(),
            l.tag,
            l.status,
            l.body,
          ])}
        />
      </section>
    </>
  );
}
