/**
 * "Nhà mạng hỗ trợ" of a Vietnamese carrier's plan (vande-0612 #019): the
 * import file's Carrier + Network + "– Hạ tầng" + Infrastructure, written as
 * the file writes them — "iTEL 4G/5G – Hạ tầng VinaPhone", "Viettel 5G – Hạ
 * tầng Viettel". It was the carrier's name alone, or in capitals.
 *
 * Null without a carrier name, so a caller keeps its own fallback.
 */
export function carrierNetworkLine(
  plan: { operatorName?: string | null; speed?: string | null; infrastructure?: string | null } | null | undefined,
  lang: string,
): string | null {
  const carrier = (plan?.operatorName ?? "").trim();
  if (!carrier) return null;
  const head = [carrier, (plan?.speed ?? "").trim()].filter(Boolean).join(" ");
  const infra = (plan?.infrastructure ?? "").trim();
  if (!infra) return head;
  return lang === "vi" ? `${head} – Hạ tầng ${infra}` : `${head} – ${infra} network`;
}
