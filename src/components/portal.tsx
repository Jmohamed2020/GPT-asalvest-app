"use client";
import { useState, useEffect } from "react";
import { Tags, Leaf, Wallet, ChartColumn, MessagesSquare } from "lucide-react";
import { demo, db } from "../lib/data";
import { demoKey, localHerd } from "../lib/demo";
import { blank, Herd, status } from "../lib/herd";
import { Brand, check } from "./common";
import { Banner } from "./banner";
import { Intake, Operations, Sale } from "./operations";
import { Reports, Messages } from "./reports";
export type View = { h: Herd; save: (h: Herd) => Promise<void> };
const tabs = [
  "Registration",
  "Feedlot & care",
  "Sale & settlement",
  "Reports",
  "Bulk SMS",
];
const icons = [Tags, Leaf, Wallet, ChartColumn, MessagesSquare];
export default function Portal() {
  const [state, set] = useState<{ h: Herd; version: number }>(),
    [tab, T] = useState(0),
    [error, E] = useState("");
  useEffect(() => {
    async function init() {
      if (!db) {
        set({ h: localHerd(), version: 0 });
        return;
      }
      const profile = await db.from("profiles").select("role").single();
      if (profile.data?.role !== "asalvest_admin") {
        location.replace("/");
        return;
      }
      const result = await db.from("feedlot").select("*").single();
      check(result);
      set({ h: result.data!.herd || blank(), version: result.data!.revision });
    }
    init().catch((e) => E(e.message));
    const listener = db?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") location.replace("/");
    });
    const sync = (e: StorageEvent) => {
      if (demo && e.key === demoKey) location.reload();
    };
    window.addEventListener("storage", sync);
    return () => {
      listener?.data.subscription.unsubscribe();
      window.removeEventListener("storage", sync);
    };
  }, []);
  if (!state) return <main>{error || "Opening ASALvest…"}</main>;
  const { h, version } = state;
  async function save(next: Herd) {
    if (db) {
      const result = await db
        .from("feedlot")
        .update({ herd: next, revision: version + 1 })
        .eq("revision", version)
        .select("revision")
        .single();
      if (result.error)
        throw Error(
          "Could not save. Refresh and check for changes before retrying.",
        );
    } else localStorage.setItem(demoKey, JSON.stringify(next));
    set({ h: next, version: version + 1 });
  }
  const Page = [Intake, Operations, Sale, Reports, Messages][tab];
  return (
    <div className="shell">
      <aside>
        <Brand />
        <p>Administration</p>
        <nav>
          {tabs.map((label, i) => {
            const Icon = icons[i];
            return (
              <button key={label} aria-current={tab === i} onClick={() => T(i)}>
                <Icon size={18} />
                {label}
              </button>
            );
          })}
        </nav>
        <button
          onClick={async () => {
            await db?.auth.signOut();
            location.replace("/");
          }}
        >
          Sign out
        </button>
      </aside>
      <main>
        <Banner />
        <header>
          <div>
            <small>ASALvest / Operations</small>
            <h1>{tabs[tab]}</h1>
          </div>
          <span>
            {h.owners.length} members ·{" "}
            {h.animals.filter((a) => status(a) === "Active").length} active ·{" "}
            {h.animals.filter((a) => a.sale).length} sold
          </span>
        </header>
        <Page h={h} save={save} />
      </main>
    </div>
  );
}
