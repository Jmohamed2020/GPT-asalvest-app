import { createClient } from "@supabase/supabase-js";
import { demo, url, key, load } from "../../../lib/data";
import { deliver, live } from "../../../lib/messaging";
import { merge } from "../../../lib/templates";
export async function GET() {
  if (demo) return Response.json({ SMS: false, WhatsApp: false });
  return Response.json({ SMS: live("SMS"), WhatsApp: live("WhatsApp") });
}
export async function POST(request: Request) {
  if (demo) return new Response(null, { status: 403 });
  const Authorization = request.headers.get("Authorization");
  if (!Authorization) return new Response(null, { status: 401 });
  const client = createClient(url, key, {
    global: { headers: { Authorization } },
    auth: { persistSession: false },
  });
  const { data } = await client.from("profiles").select("role").single();
  if (data?.role !== "asalvest_admin")
    return new Response(null, { status: 403 });
  const { channel, items, index, body, confirmed } = await request.json();
  if (
    !["SMS", "WhatsApp"].includes(channel) ||
    ![0, 1, 2, 3].includes(index) ||
    typeof body !== "string" ||
    body.length > 1500 ||
    !Array.isArray(items) ||
    items.length > 5 ||
    confirmed !== live(channel)
  )
    return new Response(null, { status: 400 });
  const { herd } = await load(client, true);
  const targets = herd.filter((a) =>
    items.some(
      (i) =>
        i.id === a.id &&
        a.member.phone_mpesa === i.phone &&
        merge(a, index, body) === i.message &&
        i.message.trim(),
    ),
  );
  if (targets.length !== items.length)
    return new Response(null, { status: 409 });
  const statuses = await Promise.all(
    targets.map(async (a) => {
      const message_body = merge(a, index, body),
        recipient_phone = a.member.phone_mpesa;
      const status = await deliver(channel, recipient_phone, message_body);
      const { error } = await client.from("message_logs").insert({
        channel,
        status,
        message_body,
        recipient_phone,
        recipient_name: a.member.full_name,
        cycle_id: a.cycle_id,
        tag_id: a.tag_id,
      });
      if (error) throw error;
      return status;
    }),
  );
  return Response.json(statuses);
}
