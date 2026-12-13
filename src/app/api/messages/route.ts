import { createClient } from "@supabase/supabase-js";
import { demo, url, key } from "../../../lib/data";
import { Herd, merge } from "../../../lib/herd";
import { live, deliver } from "../../../lib/messaging";
export async function GET() {
  return Response.json({ live: !demo && live("SMS") });
}
export async function POST(req: Request) {
  const Authorization = req.headers.get("Authorization");
  if (demo || !Authorization) return new Response(null, { status: 403 });
  const client = createClient(url, key, {
    global: { headers: { Authorization } },
    auth: { persistSession: false },
  });
  const { data } = await client.from("feedlot").select("*").single();
  if (!data?.herd) return new Response(null, { status: 403 });
  const { tag, template, preview, confirmed, phone } = await req.json();
  const h: Herd = data.herd,
    a = h.animals.find((x) => x.tag === tag);
  if (
    !a ||
    typeof template !== "string" ||
    !template.trim() ||
    template.length > 1200 ||
    merge(h, a, template) !== preview ||
    confirmed !== live("SMS") ||
    h.owners.find((o) => o.id === a.owner)?.phone !== phone
  )
    return new Response(null, { status: 409 });
  const status = await deliver("SMS", phone, preview);
  h.logs.unshift({
    tag,
    time: new Date().toISOString(),
    body: preview,
    status,
  });
  const result = await client
    .from("feedlot")
    .update({ herd: h, revision: data.revision + 1 })
    .eq("revision", data.revision)
    .select("revision")
    .single();
  if (result.error) return new Response(null, { status: 409 });
  return Response.json({ status });
}
