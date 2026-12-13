"use client";
import { Brand, Form, Field, check } from "../components/common";
import { db, demo } from "../lib/data";
export default function Login() {
  if (demo)
    return (
      <main className="login">
        <section className="demo-home">
          <Brand />
          <div className="mt-10 mb-3 text-xs font-bold tracking-widest text-emerald-800">
            INTERACTIVE DEMO · GARISSA COUNTY
          </div>
          <h1>Explore the pilot</h1>
          <p>
            Follow six animals from registration to payout. Try either role and
            switch at any time.
          </p>
          <a href="/member">Member Read-Only View</a>
          <a href="/admin">ASALvest Admin Portal</a>
          <small>
            Sample data only. Changes stay in this browser. No messages or
            payments are sent.
          </small>
        </section>
      </main>
    );
  return (
    <main className="login">
      <section>
        <Brand />
        <h1>Admin sign-in</h1>
        <a href="/member" className="underline">
          Member Read-Only View →
        </a>
        <p>Sign in to your ASALvest account.</p>
        {db ? (
          <Form
            title="Sign in →"
            save={async (f) => {
              const client = db!;
              check(
                await client.auth.signInWithPassword({
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                }),
              );
              const { data } = await client
                .from("profiles")
                .select("role")
                .single();
              if (data?.role !== "asalvest_admin") {
                await client.auth.signOut();
                throw Error(
                  "Ask your administrator to assign your account a role.",
                );
              }
              location.replace("/admin");
            }}
          >
            <Field label="Email address" type="email" name="email" />
            <Field label="Password" type="password" name="password" />
          </Form>
        ) : (
          <p>Connect Supabase using the setup guide to enable sign-in.</p>
        )}
      </section>
    </main>
  );
}
