import type { Destination, Region } from "./api";
import type { Locale } from "./i18n-config";
import { placeName } from "./esim-name";
import { toRegionListItems } from "./region-groups";
import { sellable } from "./sellable";
import { localizedSlug } from "./slug";

/**
 * The cards of "Tất cả điểm đến" on its "all" tab, in screen order —
 * countries, cities, regions (vande-0612 #042). The grid and the page's
 * ItemList are built from this one list, so the schema always names exactly
 * the cards shown (DAC-TA-SCHEMA-TRANG-TINH v1.4, 5.15).
 *
 * `destinations` and `regions` arrive sorted by name, as the page asks the API.
 */
export function destinationCards(
  destinations: Destination[] | null | undefined,
  regions: Region[] | null | undefined,
  lang: Locale
) {
  const listed = (destinations ?? []).filter(sellable);
  return {
    countries: listed.filter((d) => d.parentId == null),
    // A city under a country is listed apart (vande-0612 #022).
    cities: listed.filter((d) => d.parentId != null),
    regions: toRegionListItems(
      (regions ?? []).filter((r) => r.isActive !== false && sellable(r)),
      lang
    ),
  };
}

export type DestinationCards = ReturnType<typeof destinationCards>;

type CardItem = {
  slug: string;
  slugVi?: string | null;
  code?: string | null;
  title?: string | null;
  titleVi?: string | null;
  name?: string | null;
};

/** The card's link: /esim-nhat-ban, /en/japan-esim. */
export function destinationCardHref(item: CardItem, lang: Locale): string {
  const slug = localizedSlug(item, lang) || item.code?.toLowerCase() || "";
  return `${lang === "vi" ? "" : `/${lang}`}/${slug}`;
}

/** The name on the card: the place alone, "Việt Nam" (vande-1411 #021). */
export function destinationCardName(item: CardItem, lang: Locale): string {
  return placeName(((lang === "vi" ? item.titleVi : item.title) || item.name || "").trim());
}
