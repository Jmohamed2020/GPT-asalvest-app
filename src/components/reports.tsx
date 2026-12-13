import { demo } from "../lib/data";
import { useState, useEffect } from "react";
import { View, avg, mortality } from "./portal";
import { Button } from "./ui/button";
import { Table, Field } from "./common";
import {
  db,
  sum,
  Head,
  days,
  today,
  number,
  money,
  categories,
} from "../lib/data";
import { ratio } from "../lib/math";
import { merge, templates } from "../lib/templates";
type Row = (string | number | undefined | null)[];
type Block = { title: string; headers: string[]; rows: Row[] };
const names = [
  "Member statement",
  "Profit & loss",
  "Operating costs & gain",
  "Cooperative comparison",
  "Gender & youth inclusion",
  "Cash flow & unpaid settlements",
];
function csv(blocks: Block[], title: string) {
  const rows = [
    [title],
    ...blocks.flatMap((b) => [[b.title], b.headers, ...b.rows, []]),
  ];
  const file = rows
    .map((row) =>
      row
        .map((cell) => {
          let s = String(cell ?? "");
          if (typeof cell === "string" && /^\s*[=+@-]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF" + file], { type: "text/csv;charset=utf-8" }),
  );
  link.download = title + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function statement(a: Head): Block[] {
  const s = a.sale,
    m = a.member;
  return [
    {
      title: m.full_name + " · " + a.tag_id,
      headers: [
        "Member ID",
        "Phone",
        "Cooperative",
        "Cycle",
        "Breed",
        "Sex",
        "Status",
      ],
      rows: [
        [
          m.national_or_member_id,
          m.phone_mpesa,
          a.group.name,
          a.cycle.name,
          a.breed,
          a.sex_class,
          a.status,
        ],
      ],
    },
    {
      title: "Weight history",
      headers: ["Stage", "Date", "kg"],
      rows: [
        ["Entry", a.entry_date, a.entry_weight_kg],
        ...a.logs.map((w) => ["Day " + w.cycle_day, w.weigh_date, w.weight_kg]),
        ...(s ? [["Sale", s.sale_date, s.final_weight_kg]] : []),
      ],
    },
    {
      title: "Veterinary & Takaful",
      headers: [
        "Date",
        "Type",
        "Record",
        "Notes",
        "Policy",
        "Insured KSh",
        "Status",
        "Claim KSh",
      ],
      rows: a.health.map((h) => [
        h.log_date,
        h.log_type,
        h.title,
        h.details,
        h.takaful_policy_no,
        h.insured_value,
        h.claim_status,
        h.claim_payout,
      ]),
    },
    {
      title:
        "Settlement · " +
        (s?.is_paid ? "Paid" : s ? "Unpaid" : "No sale recorded"),
      headers: ["Item", "Amount or reference"],
      rows: [
        ["Entry value", money(a.entry_value_ksh)],
        ["Advance paid", money(a.advance_amount_ksh)],
        ...(s
          ? [
              ...Object.entries(s.cost_items).map(([k, v]) => [
                "Deduction · " + k,
                money(v),
              ]),
              ["Total deductions", money(s.allocated_cost_ksh)],
              ["Sale price", money(s.actual_sale_price_ksh)],
              ["Gross profit", money(s.gross_profit_ksh)],
              ["Member share · 70%", money(s.member_share_ksh)],
              ["ASALvest share · 30%", money(s.asalvest_share_ksh)],
              ["Member payout", money(s.total_payout_due_ksh)],
              ["M-Pesa reference", s.mpesa_ref],
            ]
          : []),
      ],
    },
  ];
}
function analytics(v: View, index: number, from: string, to: string): Block[] {
  const a = v.animals,
    within = (date: string) =>
      index !== 1 || ((!from || date >= from) && (!to || date <= to));
  const expenses = v.costs.filter((c) => within(c.cost_date)),
    total = sum(expenses, (c) => c.amount_ksh);
  const share = sum(a, (h) =>
      h.sale && within(h.sale.sale_date) ? h.sale.asalvest_share_ksh : 0,
    ),
    recovery = sum(
      v.recoveries.filter((r) => within(r.received)),
      (r) => r.amount,
    ),
    revenue = share + recovery,
    net = revenue - total;
  const breakdown = {
    title: "Direct operating expenses",
    headers: ["Category", "KSh", "Share %"],
    rows: categories.map((k) => {
      const n = sum(
        expenses.filter((c) => c.category === k),
        (c) => c.amount_ksh,
      );
      return [k, n, number(ratio(100 * n, total))];
    }),
  };
  const summary = (rows: Row[]) => ({
    title: "Summary",
    headers: ["Measure", "Value"],
    rows,
  });
  const paid = (list: Head[]) =>
    sum(list, (h) => (h.sale?.is_paid ? h.sale.total_payout_due_ksh : 0));
  if (index === 1)
    return [
      summary([
        ["ASALvest share", money(share)],
        ["Service & input margins", money(recovery)],
        ["Revenue", money(revenue)],
        ["Expenses", money(total)],
        ["Net operating profit", money(net)],
        ["Net margin", revenue ? number((net / revenue) * 100) + "%" : "—"],
      ]),
      breakdown,
    ];
  const gain = sum(a, (h) => h.gain),
    headDays = sum(a, (h) =>
      Math.max(
        1,
        Math.min(
          h.cycle.length_days,
          days(
            h.entry_date,
            h.sale?.sale_date ??
              h.health.find((l) => l.log_type === "Mortality")?.log_date ??
              today(),
          ) + 1,
        ),
      ),
    );
  if (index === 2)
    return [
      summary([
        ["Total costs", money(total)],
        ["Animal days", headDays],
        ["Daily cost per head", headDays ? money(total / headDays) : "—"],
        ["Total weight gained · kg", gain],
        [
          "Feed & vet per kg gained",
          gain > 0
            ? money(
                sum(
                  expenses.filter((c) =>
                    categories.slice(0, 2).includes(c.category),
                  ),
                  (c) => c.amount_ksh,
                ) / gain,
              )
            : "—",
        ],
      ]),
      breakdown,
    ];
  if (index === 3)
    return [
      {
        title: "Results by cooperative",
        headers: [
          "Cooperative",
          "Head count",
          "kg/day",
          "Mortality %",
          "Paid KSh",
        ],
        rows: v.groups.map((g) => {
          const list = a.filter((h) => h.cooperative_id === g.id);
          return [
            g.name,
            list.length,
            number(avg(list)),
            number(mortality(list)),
            paid(list),
          ];
        }),
      },
    ];
  if (index === 4)
    return [
      {
        title: "Unique owners · youth can also appear in gender totals",
        headers: ["Group", "Members", "Members paid", "Paid KSh"],
        rows: ["Female", "Male", "Youth under 35"].map((label) => {
          const list = a.filter((h) =>
            label.startsWith("Youth")
              ? h.member.is_youth_under_35
              : h.member.gender === label,
          );
          return [
            label,
            new Set(list.map((h) => h.member_id)).size,
            new Set(list.filter((h) => h.sale?.is_paid).map((h) => h.member_id))
              .size,
            paid(list),
          ];
        }),
      },
    ];
  const active = a.filter((h) => h.status === "Active"),
    unpaid = a.filter((h) => h.sale && !h.sale.is_paid);
  return [
    summary([
      [
        "Outstanding payouts",
        money(sum(unpaid, (h) => h.sale!.total_payout_due_ksh)),
      ],
      ["Entry advances", money(sum(a, (h) => h.advance_amount_ksh))],
      [
        "Open cycle capital · advances + costs",
        money(
          sum(
            a.filter((h) => h.cycle.status === "Open"),
            (h) => h.advance_amount_ksh,
          ) +
            sum(
              expenses.filter((c) =>
                v.cycles.some(
                  (y) => y.id === c.cycle_id && y.status === "Open",
                ),
              ),
              (c) => c.amount_ksh,
            ),
        ),
      ],
      ["Projected incoming sales", money(sum(active, (h) => h.projected))],
    ]),
    {
      title: "Unpaid since sale",
      headers: ["Tag", "Owner", "Sale date", "Days overdue", "KSh due"],
      rows: unpaid.map((h) => [
        h.tag_id,
        h.member.full_name,
        h.sale!.sale_date,
        days(h.sale!.sale_date, today()),
        h.sale!.total_payout_due_ksh,
      ]),
    },
  ];
}
export function Reports(v: View & { selected: string }) {
  const [index, I] = useState(0),
    [id, S] = useState(v.selected || v.animals[0]?.id),
    [from, F] = useState(""),
    [to, T] = useState("");
  const a = v.animals.find((h) => h.id === id);
  useEffect(() => {
    if (!v.selected) return;
    const timer = setTimeout(() => window.print(), 120);
    return () => clearTimeout(timer);
  }, [v.selected]);
  const blocks = index ? analytics(v, index, from, to) : a ? statement(a) : [];
  const title =
    names[index] +
    " · " +
    (v.cycles.find((c) => c.id === v.cycle)?.name || "All cycles") +
    (index === 1 ? " · " + (from || "Start") + " to " + (to || today()) : "");
  const chart = blocks[1]?.rows ?? [];
  return (
    <>
      <div className="filters no-print">
        {v.admin && (
          <Field
            label="Report"
            options={names}
            onChange={(s) => I(names.indexOf(s))}
          />
        )}
        {index === 0 && (
          <Field
            label="Member & tag"
            options={v.animals.map((h) => ({
              id: h.id,
              name: h.member.full_name + " · " + h.tag_id,
            }))}
            value={id}
            onChange={S}
          />
        )}
        {index === 1 && (
          <>
            <Field type="date" label="From" value={from} onChange={F} />
            <Field type="date" label="Through" value={to} onChange={T} />
          </>
        )}
        <Button onClick={() => window.print()}>Print / Save PDF</Button>
        <Button variant="outline" onClick={() => csv(blocks, title)}>
          Export CSV
        </Button>
      </div>
      <section>
        <small>ASALvest · {today()}</small>
        <h2>{title}</h2>
        {!blocks.length && <p>No animals registered.</p>}
        {blocks.map((b, i) => (
          <div key={b.title}>
            <h3>{b.title}</h3>
            {!index &&
              i === 1 &&
              chart.map((r) => (
                <div
                  className="flex items-center gap-2 text-xs my-2"
                  key={String(r[0])}
                >
                  <span className="w-16">{r[0]}</span>
                  <div className="flex-1">
                    <div
                      className="bg-emerald-600 h-2 rounded"
                      style={{
                        width:
                          (100 * Number(r[2])) /
                            Math.max(...chart.map((t) => Number(t[2]))) +
                          "%",
                      }}
                    />
                  </div>
                  {r[2]} kg
                </div>
              ))}
            <Table headers={b.headers} rows={b.rows} />
          </div>
        ))}
      </section>
    </>
  );
}
export function Hub(v: View) {
  const [channel, C] = useState("SMS"),
    [index, I] = useState(0),
    [body, B] = useState(""),
    [status, S] = useState("All statuses"),
    [skip, X] = useState<string[]>([]),
    [mode, M] = useState<Record<string, boolean>>({}),
    [busy, set] = useState(false),
    [notice, N] = useState("");
  useEffect(() => {
    if (demo) return;
    fetch("/api/messages")
      .then((r) => r.json())
      .then(M)
      .catch(() => N("Unable to check provider settings."));
  }, []);
  const live = demo ? false : mode[channel];
  const items = v.animals
    .filter((h) => status === "All statuses" || h.status === status)
    .map((a) => ({
      id: a.id,
      tag: a.tag_id,
      name: a.member.full_name,
      phone: a.member.phone_mpesa,
      message: merge(a, index, body),
    }))
    .filter((i) => i.message.trim());
  const selected = items.filter((i) => !skip.includes(i.id));
  async function send() {
    if (
      !confirm(
        (live ? "Send live messages to " : "Save previews for ") +
          selected.length +
          " animals?",
      )
    )
      return;
    set(true);
    N("");
    try {
      if (demo) {
        const { error } = await db
          .from("message_logs")
          .insert(
            selected.map((i) => ({
              sent_at: new Date().toISOString(),
              cycle_id: v.animals.find((h) => h.id === i.id)!.cycle_id,
              channel,
              tag_id: i.tag,
              recipient_name: i.name,
              recipient_phone: i.phone,
              message_body: i.message,
              status: "Sandbox Preview",
            })),
          );
        if (error) throw error;
        await v.refresh();
        N("Saved " + selected.length + " previews. No messages sent.");
        return;
      }
      const token = (await db!.auth.getSession()).data.session?.access_token;
      let failed = 0;
      for (let i = 0; i < selected.length; i += 5) {
        const response = await fetch("/api/messages", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            channel,
            index,
            body,
            items: selected.slice(i, i + 5),
            confirmed: live,
          }),
        });
        if (!response.ok) throw Error();
        failed += ((await response.json()) as string[]).filter(
          (s) => s === "Failed",
        ).length;
      }
      N("Processed " + selected.length + " · Failed " + failed);
      await v.refresh();
    } catch {
      N("Interrupted. Refresh and check the message log before retrying.");
    } finally {
      set(false);
    }
  }
  return (
    <>
      <section>
        <div className="filters">
          <Field label="Channel" options={["SMS", "WhatsApp"]} onChange={C} />
          <Field
            label="Message"
            options={templates}
            onChange={(s) => I(templates.indexOf(s))}
          />
          <Field
            label="Recipients"
            options={["All statuses", "Active", "Sold", "Died"]}
            onChange={S}
          />
        </div>
        {index === 2 && <p>Only paid sales from today appear.</p>}
        {index === 3 && (
          <label>
            {"Use {name}, {tag}, {cooperative} and {latest_weight}"}
            <textarea
              maxLength={1500}
              value={body}
              onChange={(e) => B(e.target.value)}
            />
          </label>
        )}
        <h2>
          {live
            ? "Live delivery"
            : live === false
              ? "Sandbox preview · no delivery"
              : "Checking connection…"}
        </h2>
        <Table
          headers={["Include", "Tag", "Member", "Phone", "Preview"]}
          rows={items.map((i) => [
            <input
              key={i.id}
              type="checkbox"
              aria-label={i.tag}
              checked={!skip.includes(i.id)}
              onChange={(e) =>
                X(
                  e.target.checked
                    ? skip.filter((s) => s !== i.id)
                    : [...skip, i.id],
                )
              }
            />,
            i.tag,
            i.name,
            i.phone,
            <div key="text" className="min-w-60 whitespace-normal">
              {i.message}
            </div>,
          ])}
        />
        <Button
          disabled={busy || !selected.length || live === undefined}
          onClick={send}
        >
          {busy
            ? "Working…"
            : (live ? "Send " : "Log previews · ") + selected.length}
        </Button>
        <p role="status">{notice}</p>
      </section>
      <section>
        <h2>Message log</h2>
        <Table
          headers={["Date", "Recipient", "Tag", "Channel", "Status", "Message"]}
          rows={[...v.messages]
            .sort((a, b) => b.sent_at.localeCompare(a.sent_at))
            .map((m) => [
              new Date(m.sent_at).toLocaleString(),
              m.recipient_name,
              m.tag_id,
              m.channel,
              m.status,
              m.message_body,
            ])}
        />
      </section>
    </>
  );
}
