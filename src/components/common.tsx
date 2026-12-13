"use client";
import { useState, ReactNode } from "react";
import { Button } from "./ui/button";
import { Sprout } from "lucide-react";
export function Brand() {
  return (
    <strong className="flex items-center gap-2 text-2xl tracking-tight">
      <Sprout size={32} strokeWidth={2.5} />
      ASALvest
    </strong>
  );
}
export function Table({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-auto">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <p className="p-6 text-center">No records for this selection.</p>
      )}
    </div>
  );
}
export function Cards({ values }: { values: Record<string, ReactNode> }) {
  return (
    <div className="cards">
      {Object.entries(values).map(([k, v]) => (
        <article key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </article>
      ))}
    </div>
  );
}
export function Field({
  label,
  name,
  type = "text",
  options,
  value,
  optional = false,
  ...rest
}: {
  label: string;
  name?: string;
  type?: string;
  options?: (string | { id: string; name: string })[];
  value?: string | number;
  optional?: boolean;
  min?: number | string;
  max?: number | string;
  step?: number;
  pattern?: string;
  readOnly?: boolean;
  accept?: string;
  onChange?: (s: string) => void;
}) {
  const { onChange, ...props } = rest;
  return (
    <label>
      {label}
      {options ? (
        <select
          name={name}
          defaultValue={value}
          required={!optional}
          onChange={(e) => onChange?.(e.target.value)}
        >
          {options.map((o) =>
            typeof o === "string" ? (
              <option key={o}>{o}</option>
            ) : (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ),
          )}
        </select>
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={value}
          required={!optional}
          min={type === "number" ? 0 : undefined}
          step={type === "number" ? 0.01 : undefined}
          {...props}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </label>
  );
}
export function Form({
  children,
  save,
  title = "Save",
  after,
}: {
  children: ReactNode;
  save: (f: FormData) => Promise<void>;
  title?: string;
  after?: () => void;
}) {
  const [busy, set] = useState(false),
    [notice, say] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        set(true);
        say("");
        try {
          await save(new FormData(e.currentTarget));
          say("Saved");
          after?.();
        } catch (err) {
          say((err as Error).message);
        } finally {
          set(false);
        }
      }}
    >
      <div className="fields">{children}</div>
      <div className="flex flex-wrap gap-3 items-center mt-5">
        <Button disabled={busy}>{busy ? "Working…" : title}</Button>
        <span role="status">{notice}</span>
      </div>
    </form>
  );
}
export function check(result: { error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
}
