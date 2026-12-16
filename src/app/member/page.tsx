"use client";
import { useEffect, useState } from "react";
import { demo } from "../../lib/data";
import { localHerd } from "../../lib/demo";
import { memberData, MemberData, cash, today } from "../../lib/herd";
import { Brand, Field, Form, Table } from "../../components/common";
import { Button } from "../../components/ui/button";
import { Banner } from "../../components/banner";
export default function Member() {
  const [view, set] = useState<MemberData | null>(null);
  useEffect(() => {
    async function openDemo() {
      const herd = localHerd();
      const first = herd.owners[0];
      if (first) set(memberData(herd, first.phone, first.pin));
    }
    if (demo) void openDemo();
    const clear = () => set(null);
    window.addEventListener("storage", clear);
    return () => window.removeEventListener("storage", clear);
  }, []);
  return (
    <main className="max-w-5xl mx-auto">
      <Banner member />
      <Brand />
      <h1>{view ? view.name : "My animals"}</h1>
      {!view ? (
        <section>
          <h2>Member sign-in</h2>
          {demo && (
            <p>
              For the Garissa sample, try 0700000000 with G-001 or PIN 4126. Use
              a registered phone and tag if you started blank.
            </p>
          )}
          <Form
            title="View my animals"
            save={async (f) => {
              const phone = String(f.get("phone")),
                code = String(f.get("code"));
              let result;
              if (demo) result = memberData(localHerd(), phone, code);
              else {
                const res = await fetch("/api/member", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ phone, code }),
                });
                if (res.status === 429) throw Error("Try again in 10 minutes.");
                if (res.status === 503)
                  throw Error("Member login is unavailable. Contact ASALvest.");
                if (res.ok) result = await res.json();
              }
              if (!result) throw Error("Check your phone and tag or PIN.");
              set(result);
            }}
          >
            <Field name="phone" label="M-Pesa phone" type="tel" />
            <Field name="code" label="Ear tag or 4-digit PIN" type="password" />
          </Form>
        </section>
      ) : (
        <>
          <Button onClick={() => set(null)}>Sign out</Button>
          {view.animals.map((a) => (
            <section key={a.tag}>
              <h2>
                {a.tag} · {a.breed}{" "}
                <span className={"badge " + a.state}>{a.state}</span>
              </h2>
              <p>
                {a.stay} days · Takaful {a.insured ? "active" : "inactive"} ·
                Feed today{" "}
                {a.feed[today()]?.done
                  ? "✓ Done"
                  : a.state === "Active"
                    ? "Pending"
                    : "—"}
              </p>
              <strong>
                {a.state === "Sold" ? "Settled" : "Estimated"} payout ·{" "}
                {a.due === null ? "Under review" : cash(a.due)} {a.ref}
              </strong>
              <Table
                headers={["Stage", "Weight (kg)", "Verified"]}
                rows={[
                  [a.start, a.weight, "Entry"],
                  ...Object.entries(a.weights).map(([day, r]) => [
                    "Day " + day,
                    r.kg,
                    r.verified ? "✓" : "Pending",
                  ]),
                ]}
              />
              {Object.entries(a.checks).map(([task, done]) => (
                <div key={task}>
                  {done ? "✓" : "○"} {task}
                </div>
              ))}
              <details>
                <summary>Daily feed records</summary>
                <Table
                  headers={["Day", "Fed", "Notes"]}
                  rows={Object.entries(a.feed)
                    .sort()
                    .reverse()
                    .map(([d, f]) => [d, f.done ? "Yes" : "No", f.note])}
                />
              </details>
            </section>
          ))}
        </>
      )}
    </main>
  );
}
