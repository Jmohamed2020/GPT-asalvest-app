import { useState } from "react";
import type { View } from "./portal";
import { Field, Form, Cards, Table } from "./common";
import {
  Animal,
  Herd,
  breeds,
  categories,
  buckets,
  estimate,
  exitWeight,
  latest,
  cash,
  num,
  days,
  today,
  normalize,
  pin,
  register,
  status,
  percent,
  sum,
  milestones,
  tasks,
  Rate,
} from "../lib/herd";
const text = (f: FormData, k: string) => String(f.get(k) || "").trim();
function choose(h: Herd, active = false) {
  return h.animals
    .filter((a) => !active || status(a) === "Active")
    .map((a) => ({
      id: a.tag,
      name:
        a.tag +
        " · " +
        h.owners.find((o) => o.id === a.owner)?.name +
        " · " +
        status(a),
    }));
}
function Row({ n, stay }: { n: number; stay: number }) {
  const [w, W] = useState(0),
    [price, P] = useState(0),
    [advance, A] = useState(false),
    [rate, R] = useState(50);
  return (
    <div className="col-span-full intake">
      <h3>Animal {n + 1}</h3>
      <div className="fields">
        <Field label="Tag #" name={"tag" + n} />
        <Field
          label="Entry weight (kg)"
          name={"weight" + n}
          type="number"
          min={0.01}
          onChange={(v) => W(+v)}
        />
        <Field
          label="Entry price value (KSh)"
          name={"price" + n}
          type="number"
          min={0.01}
          onChange={(v) => P(+v)}
        />
        <Field
          label="Takaful insurance"
          name={"insurance" + n}
          options={["Active", "Inactive"]}
        />
        <Field
          label="Advance payout?"
          options={["No", "Yes"]}
          onChange={(v) => A(v === "Yes")}
        />
        {advance && (
          <Field
            label="Advance %"
            type="number"
            min={0.01}
            max={50}
            value={rate}
            onChange={(v) => R(+v)}
          />
        )}
      </div>
      <input
        type="hidden"
        name={"advance" + n}
        value={
          advance
            ? Math.floor(
                (Math.round(price * 100) * Math.round(rate * 100)) / 10000,
              ) / 100
            : 0
        }
      />
      <p>
        {w ? cash(price / w) : "—"} / kg · Estimated exit{" "}
        {w ? num(w + 0.9 * stay) : "—"} kg · Advance{" "}
        {cash(
          advance
            ? Math.floor(
                (Math.round(price * 100) * Math.round(rate * 100)) / 10000,
              ) / 100
            : 0,
        )}
      </p>
    </div>
  );
}
export function Intake({ h, save }: View) {
  const [count, N] = useState(1),
    [stay, D] = useState(90),
    [owner, O] = useState(""),
    [notice, M] = useState("");
  return (
    <>
      <section>
        <h2>Owner & cooperative</h2>
        {notice && <p role="status">{notice}</p>}
        <Form
          key={h.animals.length}
          title="Register batch"
          save={async (f) => {
            const m = h.owners.find((m) => m.id === owner) ?? {
              name: text(f, "name"),
              id: text(f, "id"),
              phone: normalize(text(f, "phone")),
              town: text(f, "town"),
              county: text(f, "county"),
              coop: text(f, "coop"),
              category: text(f, "category"),
              pin: pin(),
            };
            const batch = Array.from({ length: count }, (_, i) => ({
              tag: text(f, "tag" + i).toUpperCase(),
              owner: m.id,
              breed: text(f, "breed"),
              stay,
              start: text(f, "start"),
              weight: Number(f.get("weight" + i)),
              entry: Number(f.get("price" + i)),
              advance: Number(f.get("advance" + i)),
              insured: text(f, "insurance" + i) === "Active",
              feed: {},
              weights: {},
              checks: Object.fromEntries(
                tasks({ stay }).map((k) => [k, false]),
              ),
            }));
            await save(register(h, m, batch));
            M(
              m.name +
                " · " +
                count +
                " registered · SMS PIN " +
                (h.owners.find((o) => o.id === m.id)?.pin ?? m.pin),
            );
            N(1);
            D(90);
            O("");
          }}
        >
          <label>
            Member
            <select value={owner} onChange={(e) => O(e.target.value)}>
              <option value="">New owner</option>
              {h.owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} · {o.id}
                </option>
              ))}
            </select>
          </label>
          {!owner && (
            <>
              <Field name="name" label="Owner name" />
              <Field name="id" label="National / member ID" />
              <Field name="phone" label="M-Pesa phone" type="tel" />
              <Field name="town" label="Town" />
              <Field name="county" label="County" value="Garissa" />
              <Field name="coop" label="Cooperative membership name" />
              <Field name="category" label="Category" options={categories} />
            </>
          )}
          <h2 className="col-span-full">Batch details</h2>
          <Field
            name="start"
            label="Entry date"
            type="date"
            max={today()}
            value={today()}
          />
          <Field
            label="# of animals member is bringing"
            options={Array.from({ length: 20 }, (_, i) => String(i + 1))}
            onChange={(v) => N(+v)}
          />
          <Field name="breed" label="Breed for all animals" options={breeds} />
          <Field
            label="Feedlot stay (days)"
            options={["90", "120"]}
            onChange={(v) => D(+v)}
          />
          {Array.from({ length: count }, (_, n) => (
            <Row key={n} n={n} stay={stay} />
          ))}
        </Form>
      </section>
      <section>
        <h2>Registered members</h2>
        <Table
          headers={["Owner", "Phone", "Cooperative", "Tags", "SMS PIN"]}
          rows={h.owners.map((m) => [
            m.name,
            m.phone,
            m.coop,
            h.animals
              .filter((a) => a.owner === m.id)
              .map((a) => a.tag)
              .join(", "),
            m.pin,
          ])}
        />
      </section>
    </>
  );
}
function Pill({ shared, set }: { shared: boolean; set: (s: boolean) => void }) {
  return (
    <button
      type="button"
      className={"badge " + (shared ? "Sold" : "")}
      aria-pressed={shared}
      onClick={() => set(!shared)}
    >
      {shared ? "Shared" : "Individual"} ⇄
    </button>
  );
}
function Schedule({ h, save, animal }: View & { animal?: Animal }) {
  const [rates, R] = useState(h.rates),
    [price, P] = useState(h.price);
  const total = sum(rates.map((r) => r.amount));
  function change(i: number, patch: Partial<Rate>) {
    R(rates.map((r, j) => (i === j ? { ...r, ...patch } : r)));
  }
  return (
    <details>
      <summary>
        Daily schedule & exit price · {cash(total)} / day before sharing
      </summary>
      <Form title="Apply rates" save={() => save({ ...h, rates, price })}>
        <Field
          label="Expected sale price · KSh/kg"
          type="number"
          min={0.01}
          value={price}
          onChange={(v) => P(+v)}
        />
        <div className="col-span-full">
          <Table
            headers={["Daily item", "Source", "KSh/day", "Allocation"]}
            rows={rates.map((r, i) => [
              r.name,
              r.bucket,
              <input
                key={i}
                aria-label={r.name}
                type="number"
                required
                min="0"
                step=".01"
                className="w-24"
                defaultValue={r.amount}
                onChange={(e) => change(i, { amount: +e.target.value })}
              />,
              <Pill
                key={i}
                shared={r.shared}
                set={(shared) => change(i, { shared })}
              />,
            ])}
          />
          {animal && status(animal) === "Active" && (
            <p role="status">
              <strong>
                {animal.tag} · Estimated payout with these rates{" "}
                {cash(estimate({ ...h, price, rates }, animal).due)}
              </strong>
            </p>
          )}
          <p>
            Before sharing · 90 days {cash(total * 90)} · 120 days{" "}
            {cash(total * 120)}. Applying rates recalculates open stays from
            entry.
          </p>
        </div>
      </Form>
    </details>
  );
}
function Care({ h, save, a }: { a: Animal } & View) {
  const [date, D] = useState(today());
  return (
    <section>
      <h2>Daily care · {a.tag}</h2>
      <Form
        title="Save care & weights"
        save={async (f) => {
          const weights: Animal["weights"] = {};
          for (const d of milestones(a)) {
            const kg = Number(f.get("kg" + d)),
              verified = f.has("ok" + d);
            if (verified && !kg)
              throw Error("Enter the weight before verifying day " + d);
            if (kg) weights[d] = { kg, verified };
          }
          const updated = {
            ...a,
            insured: text(f, "insurance") === "Active",
            feed: {
              ...a.feed,
              [date]: { done: text(f, "fed") === "Yes", note: text(f, "note") },
            },
            weights,
            checks: Object.fromEntries(tasks(a).map((k) => [k, f.has(k)])),
          };
          await save({
            ...h,
            animals: h.animals.map((b) => (b === a ? updated : b)),
          });
        }}
      >
        <Field
          label="Day"
          type="date"
          min={a.start}
          max={today()}
          value={date}
          onChange={D}
        />
        <Field
          key={date + "feed"}
          label="Daily feed done?"
          name="fed"
          options={["No", "Yes"]}
          value={a.feed[date]?.done ? "Yes" : "No"}
        />
        <Field
          key={date}
          optional
          name="note"
          label="Daily notes"
          value={a.feed[date]?.note || ""}
        />
        <Field
          label="Takaful"
          name="insurance"
          options={["Active", "Inactive"]}
          value={a.insured ? "Active" : "Inactive"}
        />
        <h3 className="col-span-full">Vaccines & monthly dipping</h3>
        {tasks(a).map((t) => (
          <label key={t} className="flex items-center">
            <input type="checkbox" name={t} defaultChecked={a.checks[t]} />
            {t}
          </label>
        ))}
        <h3 className="col-span-full">Biweekly weights</h3>
        {milestones(a).map((d) => (
          <div key={d} className="flex items-end gap-2">
            <Field
              label={"Day " + d + " · kg"}
              name={"kg" + d}
              optional
              type="number"
              min={0.01}
              value={a.weights[d]?.kg}
            />
            <label>
              Verified
              <input
                type="checkbox"
                name={"ok" + d}
                defaultChecked={a.weights[d]?.verified}
              />
            </label>
          </div>
        ))}
      </Form>
      <details>
        <summary>Recorded feed days</summary>
        <Table
          headers={["Date", "Fed", "Notes"]}
          rows={Object.entries(a.feed)
            .sort()
            .reverse()
            .map(([k, v]) => [k, v.done ? "Yes" : "No", v.note])}
        />
      </details>
      <details>
        <summary>Record mortality</summary>
        <Form
          title="Mark as died"
          save={async () => {
            if (!confirm("Close this animal as died?"))
              throw Error("Cancelled");
            await save({
              ...h,
              animals: h.animals.map((b) =>
                a === b ? { ...a, death: today() } : b,
              ),
            });
          }}
        >
          <p>Removes this animal from future allocations and sales.</p>
        </Form>
      </details>
    </section>
  );
}
export function Operations(v: View) {
  const { h, save } = v,
    [id, I] = useState(""),
    [shared, S] = useState(false);
  const a =
    h.animals.find((a) => a.tag === id) ||
    h.animals.find((a) => status(a) === "Active") ||
    h.animals[0];
  return (
    <>
      <section>
        <Schedule {...v} animal={a} />
      </section>
      {a ? (
        <>
          <Field
            label="Animal"
            options={choose(h)}
            value={a.tag}
            onChange={I}
          />
          <Estimate h={h} a={a} />
          {status(a) === "Active" && (
            <>
              <section>
                <h2>Extra expense</h2>
                <Form
                  key={a.tag + h.extras.length}
                  title="Add expense"
                  save={async (f) => {
                    const tags = shared
                      ? h.animals
                          .filter((b) => status(b) === "Active")
                          .map((b) => b.tag)
                      : [a.tag];
                    const extra = {
                      name: text(f, "name"),
                      date: today(),
                      amount: Number(f.get("amount")),
                      bucket: text(f, "bucket"),
                      shared,
                      tags,
                    };
                    await save({ ...h, extras: [...h.extras, extra] });
                  }}
                >
                  <Field
                    label="Feed, vaccines, transport or other"
                    name="name"
                  />
                  <Field
                    name="amount"
                    type="number"
                    min={0.01}
                    label="Amount · KSh"
                  />
                  <Field name="bucket" label="Source" options={buckets} />
                  <div>
                    <Pill shared={shared} set={S} />{" "}
                    {shared ? "All active animals" : a.tag}
                  </div>
                </Form>
              </section>
              <Care key={a.tag} {...v} a={a} />
            </>
          )}
        </>
      ) : (
        <section>Register a batch to start tracking animals.</section>
      )}
    </>
  );
}
function Estimate({ h, a }: { h: Herd; a: Animal }) {
  const p = estimate(h, a),
    now = estimate(h, a, false);
  return (
    <section>
      <h2>
        {a.tag} · {a.breed} · {status(a)}
      </h2>
      <p>
        {days(a)} / {a.stay} days · Latest {latest(a)} kg · Estimated exit{" "}
        {exitWeight(a)} kg
      </p>
      <Cards
        values={{
          "Accrued costs": cash(now.expense),
          ...(a.death
            ? {}
            : {
                [a.sale ? "Final costs" : "Full-stay costs"]: cash(p.expense),
                [a.sale ? "Profit" : "Projected profit"]: cash(p.gross),
                [a.sale ? "Settled payout" : "Estimated payout"]: cash(p.due),
              }),
        }}
      />
      <details>
        <summary>Itemized costs</summary>
        <Table
          headers={["Item", "Basis", "Accrued", "Full stay"]}
          rows={p.costs.map((r, i) => [
            r.name,
            r.shared ? "Shared" : "Individual",
            cash(now.costs[i].amount),
            cash(r.amount),
          ])}
        />
      </details>
    </section>
  );
}
export function Sale({ h, save }: View) {
  const list = choose(h, true),
    [id, I] = useState(""),
    [price, P] = useState(0);
  const a =
    h.animals.find((a) => a.tag === id && status(a) === "Active") ||
    h.animals.find((a) => status(a) === "Active");
  if (!a) return <section>No active animals to settle.</section>;
  const p = estimate(h, a, false, price),
    basis = a.entry + p.expense;
  return (
    <section>
      <Field
        key={a.tag}
        label="Active animal"
        options={list}
        value={a.tag}
        onChange={(s) => {
          I(s);
          P(0);
        }}
      />
      <h2>Settlement · {a.tag}</h2>
      <Form
        key={a.tag + "form"}
        title="Confirm settlement"
        save={async (f) => {
          const ref = text(f, "ref");
          if (!ref || h.animals.some((b) => b.sale?.ref === ref))
            throw Error("Use a unique M-Pesa reference.");
          if (!confirm("Lock this sale and payout? No funds will be sent."))
            throw Error("Cancelled");
          await save({
            ...h,
            animals: h.animals.map((b) =>
              a === b
                ? {
                    ...a,
                    sale: {
                      price,
                      ref,
                      items: p.costs,
                      date: today(),
                      fee: Number(f.get("fee")),
                    },
                  }
                : b,
            ),
          });
          P(0);
          I("");
        }}
      >
        <Field
          name="price"
          type="number"
          min={0.01}
          label="Actual sell price · KSh"
          onChange={(s) => P(+s)}
        />
        <Field name="ref" label="M-Pesa reference" />
        <Field
          name="fee"
          label="Service fees recovered · KSh"
          type="number"
          value={0}
        />
        <div className="col-span-full">
          <p>
            Entry {cash(a.entry)} · Advance {cash(a.advance)} · {days(a)} days
            accrued
          </p>
          <Cards
            values={{
              "Feedlot expenses": cash(p.expense),
              Profit: cash(p.gross),
              "Profit %": percent(p.gross, basis),
              "Member · 70%": cash(p.member),
              "ASALvest · 30%": cash(p.company),
              "Net cash due": cash(p.due),
            }}
          />
          <h2>What if sold at entry?</h2>
          <Cards
            values={{
              "Market at entry": cash(a.entry),
              "After finishing incl. advance": cash(p.total),
              "Member gain":
                cash(p.member) + " · " + percent(p.member, a.entry),
            }}
          />
          <Table
            headers={["Expense", "Source", "Amount"]}
            rows={p.costs.map((r) => [r.name, r.bucket, cash(r.amount)])}
          />
        </div>
      </Form>
    </section>
  );
}
