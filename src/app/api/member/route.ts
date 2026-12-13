import { createClient } from "@supabase/supabase-js";
import { demo, url } from "../../../lib/data";
import { memberData, normalize } from "../../../lib/herd";
export async function POST(req: Request) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (demo || !secret) return new Response(null, { status: 503 });
  const body = await req.json().catch(() => null);
  const phone = normalize(String(body?.phone || ""));
  if (!/^0[17]\d{8}$/.test(phone) || typeof body?.code !== "string")
    return new Response(null, { status: 401 });
  const client = createClient(url, secret, { auth: { persistSession: false } });
  const { data: ok, error } = await client.rpc("member_attempt", { p: phone });
  if (!ok) return new Response(null, { status: error ? 503 : 429 });
  const { data } = await client.from("feedlot").select("herd").single();
  const result = data?.herd && memberData(data.herd, phone, body.code);
  return result
    ? Response.json(result, { headers: { "Cache-Control": "no-store" } })
    : new Response(null, { status: 401 });
}
