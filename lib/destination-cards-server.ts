import { cache } from "react";
import { getDestinations, getRegions } from "./api";
import { destinationCards } from "./destination-cards";
import type { Locale } from "./i18n-config";

/**
 * Every card of "Tất cả điểm đến" on its "all" tab, fetched on the server:
 * the page renders them into its HTML (vande-0612 #043 — the grid used to be
 * built in the browser, so the first HTML had about 37 links) and its ItemList
 * names the very same list (#042). Cached per request.
 */
export const allDestinationCards = cache(async (lang: Locale) => {
  const [destinations, regions] = await Promise.all([
    getDestinations({ limit: 1000, orderBy: "name", order: "ASC" })
      .then((r) => r.data)
      .catch(() => null),
    getRegions({ limit: 100, orderBy: "name", order: "ASC", filters: JSON.stringify({ isActive: true }) })
      .then((r) => r.data)
      .catch(() => null),
  ]);
  if (!destinations || !regions) return null;
  const cards = destinationCards(destinations, regions, lang);
  // Only what a card shows: the page hands these to the browser, and whole
  // records tripled its size.
  return {
    countries: cards.countries.map(slim),
    cities: cards.cities.map(slim),
    regions: cards.regions.map(slim),
  } as unknown as typeof cards;
});

const CARD_FIELDS = [
  "id", "countryCode", "code", "slug", "slugVi", "title", "titleVi", "name",
  "flagUrl", "iconUrl", "fromPrice", "variantCount", "destinationCount", "parentId",
] as const;

function slim(item: object): Record<string, unknown> {
  const source = item as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of CARD_FIELDS) if (source[key] != null) out[key] = source[key];
  return out;
}
