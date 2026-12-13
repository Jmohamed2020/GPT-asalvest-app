"use client";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  SlidersHorizontal,
  Tags,
  Wallet,
  HandCoins,
  MessagesSquare,
  ChartColumn,
  LogOut,
  UserPlus,
  RefreshCw,
} from "lucide-react";
import { Data, load, db, money, sum, number, Head } from "../lib/data";
import { demo } from "../lib/data";
import { demoKey } from "../lib/demo";
import { allowed, ratio } from "../lib/math";
import { Brand, Cards, Table, check } from "./common";
import { Button } from "./ui/button";
import { Register, Settings, Intake, Ledger, Payments } from "./operations";
import { Reports, Hub } from "./reports";
export type View = Data & {
  admin: boolean;
  animals: Head[];
  cycle: string;
  group: string;
  refresh: () => Promise<void>;
  statement: (id: string) => void;
};
export const avg = (a: Head[]) =>
  ratio(
    sum(
      a.filter((h) => h.elapsed > 0),
      (h) => h.rate,
    ),
    a.filter((h) => h.elapsed > 0).length,
  );
export const mortality = (a: Head[]) =>
  ratio(a.filter((h) => h.status === "Died").length * 100, a.length);
export function Status({ a }: { a: Head }) {
  return <span className={"badge " + a.status}>{a.status}</span>;
}
function Overview(v: View) {
  const { animals: a, admin } = v,
    active = a.filter((h) => h.status === "Active"),
    sold = a.filter((h) => h.sale),
    dead = a.length - active.length - sold.length;
  const entry = sum(a, (h) => h.entry_value_ksh),
    projected = sum(active, (h) => h.projected);
  const factor = (id: string) =>
    v.group
      ? ratio(
          a.filter((h) => h.cycle_id === id).length,
          v.herd.filter((h) => h.cycle_id === id).length,
        )
      : 1;
  const costs = sum(v.costs, (c) => c.amount_ksh * factor(c.cycle_id));
  const rate = mortality(a),
    gain = sum(a, (h) => h.gain),
    feed = sum(
      v.costs.filter((c) =>
        ["Feed & Fodder", "Veterinary & Medicine"].includes(c.category),
      ),
      (c) => c.amount_ksh * factor(c.cycle_id),
    );
  return (
    <>
      <Cards
        values={{
          "Animals registered": a.length,
          "Active on feed": active.length,
          Sold: sold.length,
          ...(admin
            ? {
                Died: dead,
                "Mortality rate": (
                  <span className={rate > 2 ? "badge Died" : ""}>
                    {number(rate)}% {rate > 2 ? "• Above 2%" : ""}
                  </span>
                ),
              }
            : { "Total entry value": money(entry) }),
        }}
      />
      {admin && (
        <>
          <h2>Herd performance</h2>
          <Cards
            values={{
              "Daily gain · kg/day":
                number(avg(a)) +
                " / " +
                number(
                  ratio(
                    sum(a, (h) => h.cycle.target_adg_kg),
                    a.length,
                  ),
                ) +
                " target",
              "Cost per kg gained": gain > 0 ? money(feed / gain) : "—",
              "Total entry value": money(entry),
              "Cycle costs": money(costs),
              "Cost per head": money(ratio(costs, a.length)),
              "Projected active sales": money(projected),
              "Projected cycle profit": money(
                projected +
                  sum(sold, (h) => h.sale!.actual_sale_price_ksh) -
                  entry -
                  costs,
              ),
              "Realized sale profit": money(
                sum(sold, (h) => h.sale!.gross_profit_ksh),
              ),
            }}
          />
        </>
      )}
      <section>
        <h2>Latest arrivals</h2>
        <Table
          headers={[
            "Ear tag",
            "Member",
            "Cooperative",
            "Entry date",
            "Weight",
            "Status",
          ]}
          rows={[...a]
            .sort((x, y) => y.entry_date.localeCompare(x.entry_date))
            .slice(0, 6)
            .map((h) => [
              h.tag_id,
              h.member.full_name,
              h.group.name,
              h.entry_date,
              h.latest + " kg",
              <Status key={h.id} a={h} />,
            ])}
        />
      </section>
    </>
  );
}
const tabs = [
  "Overview",
  "Cycle settings",
  "Animal register",
  "Cycle costs",
  "Member payouts",
  "Messages",
  "Reports",
  "Register animal",
];
const icons = [
  LayoutDashboard,
  SlidersHorizontal,
  Tags,
  Wallet,
  HandCoins,
  MessagesSquare,
  ChartColumn,
  UserPlus,
];
export default function Portal({ portal }: { portal: string }) {
  const admin = portal === "admin";
  const [data, set] = useState<Data>(),
    [error, fail] = useState(""),
    [tab, go] = useState(0),
    [cycle, C] = useState(""),
    [group, G] = useState(""),
    [selected, S] = useState("");
  async function refresh() {
    if (demo) {
      set(await load(db, admin));
      return;
    }
    if (!db) {
      location.replace("/");
      return;
    }
    const {
      data: { user },
    } = await db.auth.getUser();
    if (!user) {
      location.replace("/");
      return;
    }
    const result = await db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    if (!allowed(result.data?.role, portal)) {
      location.replace("/");
      return;
    }
    set(await load(db, admin));
  }
  useEffect(() => {
    const reload = () => refresh().catch((e) => fail(e.message));
    reload();
    const listener = db?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") location.replace("/");
    });
    return () => listener?.data.subscription.unsubscribe();
    // Mount once for this portal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal]);
  if (error || !data)
    return (
      <main className="login">
        <section>
          {error || "Opening your workspace…"}
          {error && <Button onClick={() => location.reload()}>Retry</Button>}
        </section>
      </main>
    );
  const match = (r: { cycle_id: string }) => !cycle || r.cycle_id === cycle;
  const v: View = {
    ...data,
    admin,
    animals: data.herd.filter(
      (r) => match(r) && (!group || r.cooperative_id === group),
    ),
    costs: data.costs.filter(match),
    recoveries: data.recoveries.filter(match),
    messages: data.messages.filter(match),
    cycle,
    group,
    refresh,
    statement: (id) => {
      S(id);
      go(6);
    },
  };
  const pages = [
    <Overview key="o" {...v} />,
    <Settings key="s" {...v} />,
    <Register key="a" {...v} />,
    <Ledger key="l" {...v} />,
    <Payments key="p" {...v} />,
    <Hub key="h" {...v} />,
    <Reports key="r" {...v} selected={selected} />,
    <Intake key="i" {...v} />,
  ];
  return (
    <div className="shell">
      <aside>
        <Brand />
        <p>{admin ? "Administration" : data.groups[0]?.name}</p>
        <nav>
          {(admin ? [0, 1, 2, 3, 4, 5, 6, 7] : [0, 7, 2, 6]).map((i) => {
            const Icon = icons[i];
            return (
              <button
                key={i}
                aria-current={tab === i}
                onClick={() => {
                  go(i);
                  C("");
                  G("");
                  S("");
                }}
              >
                <Icon size={18} />
                {i === 6 && !admin ? "Statements" : tabs[i]}
              </button>
            );
          })}
        </nav>
        <button
          onClick={async () => {
            if (!demo) check(await db!.auth.signOut());
            location.replace("/");
          }}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </aside>
      <main>
        {demo && (
          <div className="demo-bar no-print">
            <strong>Demo · sample data</strong>
            <a href={admin ? "/coop" : "/admin"}>
              Switch to {admin ? "Garissa Coop A" : "ASALvest Admin"} →
            </a>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Discard all demo edits and restore the six pilot animals?",
                  )
                ) {
                  localStorage.removeItem(demoKey);
                  location.reload();
                }
              }}
            >
              Reset demo
            </button>
          </div>
        )}
        <header>
          <div>
            <small>ASALvest / {admin ? "Operations" : "Cooperative"}</small>
            <h1>{!admin && tab === 6 ? "Member statements" : tabs[tab]}</h1>
          </div>
          <Button
            variant="outline"
            aria-label="Refresh data"
            onClick={() => refresh().catch((e) => fail(e.message))}
          >
            <RefreshCw size={17} />
          </Button>
        </header>
        {![1, 7].includes(tab) && (
          <div className="filters no-print">
            <select
              aria-label="Cycle"
              value={cycle}
              onChange={(e) => {
                C(e.target.value);
                S("");
              }}
            >
              <option value="">All cycles</option>
              {data.cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {admin && ![3, 6].includes(tab) && (
              <select
                aria-label="Cooperative"
                value={group}
                onChange={(e) => G(e.target.value)}
              >
                <option value="">All cooperatives</option>
                {data.groups.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <div key={tab + cycle + group}>{pages[tab]}</div>
      </main>
    </div>
  );
}
