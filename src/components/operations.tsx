import { useState, ReactNode } from "react";
import { View, Status } from "./portal";
import { Form, Field, Table, check, Cards } from "./common";
import { Button } from "./ui/button";
import {
  Head,
  categories,
  sexes,
  db,
  money,
  today,
  sum,
  number,
} from "../lib/data";
import { ratio, settlement, round } from "../lib/math";
const yes = ["No", "Yes"];
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const values = (f: FormData) =>
  Object.fromEntries(
    Array.from(f).filter(([, v]) => typeof v === "string" && v !== ""),
  );
const amount = (
  name: string,
  label: string,
  value?: number,
  onChange?: (n: number) => void,
  min = 0.01,
) => (
  <Field
    label={label}
    name={name}
    value={value}
    type="number"
    min={min}
    onChange={(s) => onChange?.(+s)}
  />
);
function Drawer({
  close,
  children,
  title,
}: {
  close: () => void;
  children: ReactNode;
  title: string;
}) {
  return (
    <div className="shade">
      <div className="drawer" role="dialog" aria-label={title}>
        <div className="flex items-center justify-between">
          <h2>{title}</h2>
          <Button variant="outline" onClick={close}>
            Close
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Settings(v: View) {
  const [id, set] = useState(v.cycles[0]?.id || ""),
    [price, P] = useState(0),
    [dress, D] = useState(50),
    [shrink, S] = useState(0);
  const c = v.cycles.find((r) => r.id === id);
  return (
    <>
      <select
        aria-label="Edit cycle"
        value={id}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">+ New cycle</option>
        {v.cycles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
      <section>
        <Form
          key={id}
          title="Save cycle"
          save={async (f) => {
            const row = {
              ...values(f),
              mortality_provision_pct: Number(f.get("provision")) / 100,
            };
            Reflect.deleteProperty(row, "provision");
            const table = db!.from("cycles");
            const result = await (
              id ? table.update(row).eq("id", id) : table.insert(row)
            )
              .select("id")
              .single();
            check(result);
            await v.refresh();
            set(result.data!.id);
          }}
        >
          <Field name="name" label="Cycle name" value={c?.name} />
          <Field
            type="date"
            label="Start date"
            name="start_date"
            value={c?.start_date ?? today()}
          />
          <Field
            type="number"
            step={1}
            min={1}
            label="Length in days"
            name="length_days"
            value={c?.length_days ?? 90}
          />
          <Field
            type="number"
            step={1}
            min={1}
            label="Planned head count"
            name="planned_head_count"
            value={c?.planned_head_count ?? 50}
          />
          {amount(
            "target_adg_kg",
            "Target gain · kg/day",
            c?.target_adg_kg ?? 0.95,
          )}
          {amount(
            "default_entry_price_ksh",
            "Entry · KSh/kg",
            c?.default_entry_price_ksh ?? 140,
          )}
          {amount(
            "expected_sale_price_ksh",
            "Expected sale · KSh/kg",
            c?.expected_sale_price_ksh ?? 238,
          )}
          {amount(
            "provision",
            "Mortality provision %",
            round((c?.mortality_provision_pct ?? 0.02) * 100),
            undefined,
            0,
          )}
          <Field label="Member share %" value={70} readOnly />
          <Field label="ASALvest share %" value={30} readOnly />
          <Field
            label="Status"
            name="status"
            options={["Open", "Closed"]}
            value={c?.status}
          />
        </Form>
      </section>
      <section>
        <h2>Convert carcass price to live price</h2>
        <div className="fields">
          {amount("carcass", "Carcass KSh/kg", price, P)}
          {amount("dress", "Dressing %", dress, D)}
          {amount("shrink", "Transit shrinkage %", shrink, S, 0)}
        </div>
        <p>
          {dress > 100 || shrink > 100
            ? "Use percentages from 0 to 100"
            : money(((price * dress) / 100) * (1 - shrink / 100)) +
              " per live kg"}
        </p>
      </section>
      <section>
        <h2>Add cooperative</h2>
        <Form
          save={async (f) => {
            check(await db!.from("cooperatives").insert(values(f)));
            await v.refresh();
          }}
        >
          <Field name="name" label="Name" />
          <Field name="county" label="County" />
          <Field name="contact_person" label="Contact" />
          <Field name="phone" label="Phone" />
        </Form>
      </section>
    </>
  );
}
export function Intake(v: View) {
  const open = v.cycles.filter((c) => c.status === "Open");
  const [group, G] = useState(v.groups[0]?.id),
    [cycle, C] = useState(open[0]?.id),
    [member, M] = useState(""),
    [advance, A] = useState(false),
    [weight, W] = useState(0),
    [price, P] = useState(open[0]?.default_entry_price_ksh),
    [done, set] = useState("");
  if (done)
    return (
      <section>
        <h2>{done} registered</h2>
        <Button
          onClick={() => {
            set("");
            W(0);
            A(false);
          }}
        >
          Register another
        </Button>
      </section>
    );
  if (!group || !cycle)
    return (
      <section>
        Ask the administrator to add a cooperative and open a cycle.
      </section>
    );
  return (
    <section>
      <Form
        title="Register animal"
        save={async (f) => {
          const tag_id = text(f, "tag").toUpperCase();
          const file = f.get("photo") as File;
          if (file.size > 1000000)
            throw Error("Choose a photo smaller than 1 MB.");
          const photo_url = file.size
            ? await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = reject;
                reader.readAsDataURL(file);
              })
            : null;
          check(
            await db!.rpc("register_animal", {
              owner_details: member
                ? null
                : {
                    cooperative_id: group,
                    full_name: text(f, "name"),
                    phone_mpesa: text(f, "phone"),
                    national_or_member_id: text(f, "mid"),
                    gender: text(f, "gender"),
                    is_youth_under_35: text(f, "youth") === "Yes",
                  },
              animal: {
                tag_id,
                cycle_id: cycle,
                cooperative_id: group,
                member_id: member || null,
                breed: text(f, "breed"),
                sex_class: text(f, "sex"),
                entry_date: text(f, "date"),
                entry_weight_kg: weight,
                entry_buy_price_ksh: price,
                paid_at_entry: advance,
                advance_amount_ksh: advance ? Number(f.get("advance")) : 0,
                photo_url,
                notes: text(f, "notes"),
              },
            }),
          );
          await v.refresh();
          set(tag_id);
        }}
      >
        <Field
          label="Cooperative"
          options={v.groups}
          value={group}
          onChange={(g) => {
            G(g);
            M("");
          }}
        />
        <Field
          label="Cycle"
          options={open}
          value={cycle}
          onChange={(id) => {
            C(id);
            P(open.find((c) => c.id === id)!.default_entry_price_ksh);
          }}
        />
        <label>
          Member
          <select value={member} onChange={(e) => M(e.target.value)}>
            <option value="">+ New member</option>
            {v.members
              .filter((m) => m.cooperative_id === group)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.full_name} · {m.national_or_member_id}
                </option>
              ))}
          </select>
        </label>
        {!member && (
          <>
            <Field name="name" label="Full name" />
            <Field
              name="phone"
              label="M-Pesa phone · 07… or 01…"
              pattern="(0|[+]?254)[17][0-9]{8}"
            />
            <Field name="mid" label="Member or national ID" />
            <Field name="gender" label="Gender" options={["Female", "Male"]} />
            <Field name="youth" label="Under 35?" options={yes} />
          </>
        )}
        <h2 className="col-span-full">Animal details</h2>
        <Field name="tag" label="Ear tag ID" />
        <Field
          name="breed"
          label="Breed"
          options={[
            "Somali Boran",
            "Orma Boran",
            "Surqo",
            "Galla Goat",
            "Black Head Persian Sheep",
          ]}
        />
        <Field name="sex" label="Sex class" options={sexes} />
        <Field
          type="date"
          name="date"
          label="Entry date"
          value={today()}
          max={today()}
        />
        {amount("weight", "Entry weight · kg", undefined, W)}
        <div key={cycle}>
          {amount("price", "Entry price · KSh/kg", price, P)}
        </div>
        <Field
          readOnly
          key={weight + "-" + price}
          label="Entry value"
          value={money(weight * price)}
        />
        <Field
          label="Paid at entry?"
          options={yes}
          onChange={(s) => A(s === "Yes")}
        />
        {advance && (
          <Field
            label="Advance · KSh"
            name="advance"
            type="number"
            min={0.01}
            max={round(weight * price)}
          />
        )}
        <Field
          optional
          name="photo"
          label="Photo · up to 1 MB"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />
        <Field optional name="notes" label="Notes" />
      </Form>
    </section>
  );
}
export function Register(v: View) {
  const [q, Q] = useState(""),
    [status, S] = useState("All statuses"),
    [sex, X] = useState("All classes"),
    [id, I] = useState("");
  const a = v.animals.find((h) => h.id === id);
  return (
    <section>
      <div className="filters">
        <input
          placeholder="Search tag or owner"
          onChange={(e) => Q(e.target.value.toLowerCase())}
        />
        <Field
          label="Status"
          options={["All statuses", "Active", "Sold", "Died"]}
          onChange={S}
        />
        <Field label="Sex" options={["All classes", ...sexes]} onChange={X} />
      </div>
      <Table
        headers={[
          "Tag",
          "Owner",
          "Cooperative",
          "Status",
          "Latest kg",
          "Gain kg",
          ...(v.admin ? ["kg/day", "Projected sale"] : []),
          "Statement",
        ]}
        rows={v.animals
          .filter(
            (h) =>
              (h.tag_id + " " + h.member.full_name).toLowerCase().includes(q) &&
              (status.startsWith("All") || status === h.status) &&
              (sex.startsWith("All") || sex === h.sex_class),
          )
          .map((h) => [
            v.admin ? (
              <Button key="tag" variant="link" onClick={() => I(h.id)}>
                {h.tag_id}
              </Button>
            ) : (
              h.tag_id
            ),
            h.member.full_name,
            h.group.name,
            <Status key="status" a={h} />,
            h.latest,
            h.gain,
            ...(v.admin ? [number(h.rate), money(h.projected)] : []),
            <Button
              key="print"
              variant="outline"
              onClick={() => v.statement(h.id)}
            >
              Print statement
            </Button>,
          ])}
      />
      {a && (
        <Drawer
          title={a.tag_id + " · " + a.member.full_name}
          close={() => I("")}
        >
          <Case a={a} refresh={v.refresh} />
        </Drawer>
      )}
    </section>
  );
}
function Case({ a, refresh }: { a: Head; refresh: View["refresh"] }) {
  const [type, T] = useState("Vaccine"),
    [photo, P] = useState("");
  return (
    <>
      <p>
        {a.breed} · {a.sex_class} · {a.entry_weight_kg} kg on {a.entry_date} ·{" "}
        {a.notes}
      </p>
      <Button
        variant="outline"
        onClick={async () => {
          const { data } = await db!
            .from("animals")
            .select("photo_url")
            .eq("id", a.id)
            .single();
          P(data?.photo_url || "No photo");
        }}
      >
        View photo
      </Button>
      {photo.startsWith("data:") ? (
        <div
          className="h-52 bg-contain bg-center bg-no-repeat"
          style={{ backgroundImage: "url(" + photo + ")" }}
        />
      ) : (
        photo
      )}
      <h2>Biweekly weights · kg</h2>
      <Form
        title="Save weights"
        save={async (f) => {
          const rows = [14, 28, 42, 56, 70, 84]
            .filter((d) => f.get(String(d)))
            .map((d) => ({
              animal_id: a.id,
              cycle_day: d,
              weight_kg: Number(f.get(String(d))),
              weigh_date: new Date(Date.parse(a.entry_date) + 86400000 * d)
                .toISOString()
                .slice(0, 10),
            }));
          if (rows.length)
            check(
              await db!
                .from("weight_logs")
                .upsert(rows, { onConflict: "animal_id,cycle_day" }),
            );
          await refresh();
        }}
      >
        {[14, 28, 42, 56, 70, 84].map((d) => (
          <Field
            key={d}
            optional
            label={"Day " + d}
            name={String(d)}
            type="number"
            min={0.01}
            value={a.logs.find((w) => w.cycle_day === d)?.weight_kg}
          />
        ))}
      </Form>
      <h2>Health & Takaful</h2>
      {a.health.map((h) => (
        <p key={h.id}>
          {h.log_date} · {h.log_type} · {h.title} {h.details}{" "}
          {h.takaful_policy_no} {h.claim_status} {money(h.cost_ksh || 0)}
        </p>
      ))}
      <Form
        key={a.health.length}
        title="Add record"
        save={async (f) => {
          if (type === "Mortality" && !confirm("Mark this animal as died?"))
            throw Error("Cancelled");
          check(
            await db!
              .from("health_insurance_logs")
              .insert({ ...values(f), animal_id: a.id }),
          );
          T("Vaccine");
          await refresh();
        }}
      >
        <Field
          label="Type"
          name="log_type"
          options={["Vaccine", "Treatment", "Insurance", "Mortality"]}
          onChange={T}
        />
        <Field
          label="Date"
          name="log_date"
          type="date"
          min={a.entry_date}
          max={today()}
          value={today()}
        />
        <Field name="title" label="Vaccine, treatment, incident or cause" />
        <Field name="details" label="Notes" optional />
        {amount("cost_ksh", "Cost · also enter in ledger", 0, undefined, 0)}
        {["Insurance", "Mortality"].includes(type) && (
          <>
            <Field
              name="takaful_policy_no"
              label="Certificate number"
              optional
            />
            <Field
              name="claim_status"
              label="Claim"
              options={["Active", "Claim Filed", "Settled"]}
            />
            {amount("insured_value", "Insured KSh", 0, undefined, 0)}
            {amount("claim_payout", "Claim payout KSh", 0, undefined, 0)}
          </>
        )}
      </Form>
    </>
  );
}
export function Ledger(v: View) {
  const [cat, set] = useState("All categories"),
    [q, Q] = useState("");
  const total = sum(v.costs, (c) => c.amount_ksh);
  return (
    <>
      <Cards
        values={{
          "Total cycle costs": money(total),
          "Cost per registered animal": money(ratio(total, v.animals.length)),
        }}
      />
      <section>
        <h2>Record expense</h2>
        <Form
          key={v.costs.length}
          save={async (f) => {
            check(await db!.from("cycle_costs").insert(values(f)));
            await v.refresh();
          }}
        >
          <Field
            label="Cycle"
            name="cycle_id"
            options={v.cycles}
            value={v.cycle}
          />
          <Field type="date" name="cost_date" label="Date" value={today()} />
          <Field name="category" label="Category" options={categories} />
          <Field name="description" label="Description" />
          {amount("amount_ksh", "Amount · KSh")}
          <Field
            name="paid_by_mpesa_ref"
            label="Paid by / M-Pesa reference"
            optional
          />
          <Field name="notes" label="Notes" optional />
        </Form>
      </section>
      <section>
        <div className="filters">
          <Field
            label="Category"
            options={["All categories", ...categories]}
            onChange={set}
          />
          <input
            placeholder="Description or reference"
            onChange={(e) => Q(e.target.value.toLowerCase())}
          />
        </div>
        <Table
          headers={[
            "Date",
            "Cycle",
            "Category",
            "Description",
            "Amount",
            "Reference",
            "Notes",
          ]}
          rows={v.costs
            .filter(
              (c) =>
                (cat === "All categories" || cat === c.category) &&
                (c.description + " " + c.paid_by_mpesa_ref)
                  .toLowerCase()
                  .includes(q),
            )
            .sort((a, b) => b.cost_date.localeCompare(a.cost_date))
            .map((c) => [
              c.cost_date,
              v.cycles.find((r) => r.id === c.cycle_id)?.name,
              c.category,
              c.description,
              money(c.amount_ksh),
              c.paid_by_mpesa_ref,
              c.notes,
            ])}
        />
      </section>
      <section>
        <h2>Service or input margin recovery</h2>
        <Form
          key={v.recoveries.length}
          save={async (f) => {
            check(await db!.from("recoveries").insert(values(f)));
            await v.refresh();
          }}
        >
          <Field
            label="Cycle"
            name="cycle_id"
            options={v.cycles}
            value={v.cycle}
          />
          <Field name="received" type="date" label="Received" value={today()} />
          <Field name="description" label="Description" />
          {amount("amount", "KSh recovered")}
        </Form>
        <Table
          headers={["Date", "Description", "Amount"]}
          rows={v.recoveries.map((r) => [
            r.received,
            r.description,
            money(r.amount),
          ])}
        />
      </section>
    </>
  );
}
export function Payments(v: View) {
  const [id, set] = useState(""),
    [sale, P] = useState(0),
    [paid, Y] = useState(false);
  const a = v.animals.find((h) => h.id === id),
    s = a?.sale;
  const result =
    a &&
    settlement(sale, a.entry_value_ksh, a.allocation, a.advance_amount_ksh);
  return (
    <section>
      <Table
        headers={[
          "Tag",
          "Member",
          "Phone",
          "Cooperative",
          "Entry",
          "Advance",
          "Costs",
          "Payout",
          "Reference",
          "Status",
        ]}
        rows={v.animals
          .filter((h) => h.status !== "Died")
          .map((h) => [
            h.tag_id,
            h.member.full_name,
            h.member.phone_mpesa,
            h.group.name,
            money(h.entry_value_ksh),
            money(h.advance_amount_ksh),
            money(h.allocation),
            h.sale ? money(h.sale.total_payout_due_ksh) : "—",
            h.sale?.mpesa_ref,
            h.sale?.is_paid ? (
              "Paid"
            ) : (
              <Button
                key="pay"
                onClick={() => {
                  set(h.id);
                  P(h.sale?.actual_sale_price_ksh || 0);
                  Y(false);
                }}
              >
                {h.sale ? "Unpaid" : "Sell"}
              </Button>
            ),
          ])}
      />
      {a && result && (
        <Drawer
          title={a.tag_id + " · " + a.member.full_name}
          close={() => set("")}
        >
          <p>
            Record completed M-Pesa transfers here. This form does not transfer
            money.
          </p>
          <Form
            title={s ? "Update settlement" : "Confirm sale"}
            save={async (f) => {
              const payment = { is_paid: paid, mpesa_ref: text(f, "ref") };
              if (!s && !confirm("Lock this sale and its cost allocation?"))
                throw Error("Cancelled");
              const table = db!.from("payouts");
              check(
                await (s
                  ? table.update(payment).eq("id", s.id)
                  : table.insert({
                      ...payment,
                      animal_id: id,
                      sale_date: text(f, "date"),
                      actual_sale_price_ksh: sale,
                      final_weight_kg: Number(f.get("weight")),
                    })),
              );
              await v.refresh();
              set("");
            }}
          >
            {!s && (
              <>
                <Field
                  name="date"
                  label="Sale date"
                  type="date"
                  value={today()}
                  min={a.entry_date}
                  max={today()}
                />
                {amount("weight", "Final weight · kg", a.latest)}
                {amount("price", "Total sale price · KSh", undefined, P)}
              </>
            )}
            <Field
              label="Paid?"
              options={yes}
              onChange={(s) => Y(s === "Yes")}
            />
            <Field
              name="ref"
              label="M-Pesa reference"
              optional={!paid}
              value={s?.mpesa_ref ?? ""}
            />
          </Form>
          <Cards
            values={{
              "Gross profit": money(result.gross),
              "Member · 70%": money(result.member),
              "ASALvest · 30%": money(result.company),
              "Cash due": money(result.due),
            }}
          />
        </Drawer>
      )}
    </section>
  );
}
