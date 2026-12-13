"use client";
import { Brand, Form, Field, check } from "../components/common";
import { db } from "../lib/data";
export default function Login() {
  return (
    <main className="login">
      <section>
        <Brand />
        <h1>Welcome back</h1>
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
              if (!data) {
                await client.auth.signOut();
                throw Error(
                  "Ask your administrator to assign your account a role.",
                );
              }
              location.assign(
                data.role === "asalvest_admin" ? "/admin" : "/coop",
              );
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
