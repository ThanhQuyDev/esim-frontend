import { useMemo } from "react";
import type { Locale } from "@/lib/i18n-config";
import type { LocalCarrier } from "@/lib/api";
import { useLocalCarriers } from "@/lib/hooks";
import { normalizeSearchTerm } from "@/lib/text";
import { getCarrierMeta } from "./carrier-meta";

export { normalizeSearchTerm } from "@/lib/text";

/**
 * Queries that should surface the whole domestic-eSIM carrier list, because
 * the customer is clearly looking for a Vietnamese SIM rather than a country
 * destination page ("viet nam", "esim viet nam", "esim noi dia", "vn", ...).
 *
 * Matching is prefix-based in both directions, so partial typing ("viet",
 * "esim viet") still hits. Terms of <=2 characters must match exactly, so that
 * "vn" means Vietnam while "vnsky" keeps matching only the VNSKY carrier.
 */
const VIETNAM_QUERY_TERMS = [
  "vn",
  "viet nam",
  "vietnam",
  "esim vn",
  "esim viet nam",
  "esim vietnam",
  "sim viet nam",
  "noi dia",
  "esim noi dia",
  "sim noi dia",
  "trong nuoc",
  "domestic",
  "domestic esim",
  "esim domestic",
  "local esim",
];

/** True when the query reads as "I want a Vietnamese / domestic eSIM". */
export function isDomesticEsimQuery(query: string): boolean {
  const q = normalizeSearchTerm(query);
  if (q.length < 2) return false;
  return VIETNAM_QUERY_TERMS.some((term) =>
    term.length <= 2 ? q === term : term.startsWith(q) || q.startsWith(term)
  );
}

/**
 * Domestic carriers to show for a search query.
 *
 * - A Vietnam / "noi dia" query returns every carrier (that is the product the
 *   customer asked for).
 * - Otherwise the query is matched against the carrier slug and its brand
 *   label, so typing "wintel" / "vnsky" / "itel" finds that carrier directly.
 *
 * Returns `[]` for queries shorter than 2 characters so the suggestion list
 * does not flood on the first keystroke.
 */
export function matchLocalCarriers(
  query: string,
  carriers: LocalCarrier[]
): LocalCarrier[] {
  const q = normalizeSearchTerm(query);
  if (q.length < 2 || carriers.length === 0) return [];

  const direct = carriers.filter((carrier) => {
    const provider = normalizeSearchTerm(carrier.provider);
    const label = normalizeSearchTerm(getCarrierMeta(carrier.provider).label);
    if (provider.startsWith(q) || label.startsWith(q)) return true;
    // Its local destination's names too, "Vietnamobile" (vande-1411 #026).
    const page = carrier.destination;
    return [page?.name, page?.title, page?.titleVi].some((name) =>
      name ? normalizeSearchTerm(name).replace(/^esim\s*/, "").startsWith(q) : false
    );
  });
  // Still typing "việt nam" / "nội địa": every carrier, as before. Past it,
  // a carrier named in full wins — "vietnamobile" starts with "vietnam" but
  // asks for one carrier (vande-1411 #026).
  const typingVietnam = VIETNAM_QUERY_TERMS.some((term) =>
    term.length <= 2 ? q === term : term.startsWith(q)
  );
  if (typingVietnam) return carriers;
  if (direct.length > 0) return direct;
  return isDomesticEsimQuery(q) ? carriers : [];
}

/**
 * Domestic carriers matching a live search box. Returns `[]` when the query is
 * not a domestic-eSIM search, so a caller can simply check `.length` before
 * rendering its "eSIM nội địa" section (and before deciding it has no results
 * at all).
 */
export function useMatchedLocalCarriers(query: string) {
  const { data: carriers = [], isLoading } = useLocalCarriers();
  const matches = useMemo(
    () => matchLocalCarriers(query, carriers),
    [query, carriers]
  );
  return { matches, isLoading };
}

/** The address fields of a carrier's local destination. */
export type LocalCarrierSlugs = { slug?: string | null; slugVi?: string | null } | null | undefined;

/**
 * A carrier page's slug in one language: the one set on its local destination
 * ("esim-vietnamobile" in Vietnamese, "vnm-esim" in English), the other
 * language's when only one is set, and `esim-<carrier>` without a destination
 * (vande-0612 #018 — it was always `esim-<carrier>`, so the page never lived
 * where the admin put it).
 */
export function localCarrierSlug(lang: string, provider: string, page?: LocalCarrierSlugs): string {
  const clean = (s?: string | null) => (s ?? "").trim().replace(/^\/+|\/+$/g, "");
  const own = lang === "vi" ? clean(page?.slugVi) || clean(page?.slug) : clean(page?.slug) || clean(page?.slugVi);
  return own || `esim-${provider}`;
}

/** Localized href of a carrier detail page: `/esim-itel`, `/en/esim-itel`. */
export function localCarrierHref(lang: Locale, provider: string, page?: LocalCarrierSlugs): string {
  const slug = localCarrierSlug(lang, provider, page);
  return lang === "vi" ? `/${slug}` : `/${lang}/${slug}`;
}

/** Card title, e.g. "eSIM Wintel" (vi) / "Wintel eSIM" (en). */
export function localCarrierTitle(lang: Locale, provider: string): string {
  const { label } = getCarrierMeta(provider);
  return lang === "vi" ? `eSIM ${label}` : `${label} eSIM`;
}
