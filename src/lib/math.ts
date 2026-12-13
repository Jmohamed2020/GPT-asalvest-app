export const round = (n: number) =>
  Math.round((n + Number.EPSILON) * 100) / 100;
export const ratio = (a: number, b: number) => (b > 0 ? a / b : 0);
export function settlement(
  sale: number,
  entry: number,
  cost: number,
  advance: number,
) {
  const gross = round(sale - entry - cost),
    member = Math.round((Math.max(0, Math.round(gross * 100)) * 7) / 10) / 100;
  return {
    gross,
    member,
    company: round(Math.max(0, gross) - member),
    due: round(entry - advance + member),
  };
}
export function adg(latest: number, entry: number, days: number) {
  return ratio(latest - entry, days);
}
export function allowed(role: string, portal: string) {
  return role === "asalvest_admin"
    ? portal === "admin"
    : role === "cooperative_user" && portal === "coop";
}
