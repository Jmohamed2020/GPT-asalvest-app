import { Head, number, today } from "./data";
export const templates = [
  "Entry welcome",
  "Progress update",
  "Sale & M-Pesa payout",
  "Custom notice",
];
export function merge(a: Head, index: number, body: string) {
  const { member: m, sale: s, tag_id: tag } = a,
    name = m.full_name;
  if (index === 0)
    return `Salaam ${name}! Your animal ${tag} entered ASALvest at ${a.entry_weight_kg} kg. Over the next ${a.cycle.length_days} days we will feed, treat & protect it, sending updates every 2 weeks. Your animal stays yours. Karibu ASALvest!`;
  if (index === 1)
    return `Salaam ${name}! ASALvest update for ${tag}: weight now ${a.latest} kg (${a.gain >= 0 ? "+" : ""}${a.gain} kg since entry). Projected sale value: KSh ${number(a.projected)}. Your animal, your wealth - ASALvest.`;
  if (index === 2)
    return s?.is_paid && s.sale_date === today()
      ? `Salaam ${name}! Great news - ${tag} sold today for KSh ${number(s.actual_sale_price_ksh)}. Your profit share is KSh ${number(s.member_share_ksh)}, total payout KSh ${number(s.total_payout_due_ksh)}, sent to your M-Pesa (${s.mpesa_ref}). Thank you for building with ASALvest!`
      : "";
  return body
    .replaceAll("{name}", name)
    .replaceAll("{cooperative}", a.group.name)
    .replaceAll("{tag}", tag)
    .replaceAll("{latest_weight}", String(a.latest));
}
