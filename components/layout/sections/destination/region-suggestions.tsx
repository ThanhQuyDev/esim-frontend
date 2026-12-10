import { formatSalePrice } from "@/lib/price-locale";
import Link from "next/link";
import { ChevronRight, Globe } from "lucide-react";
import { localizedSlug } from "@/lib/slug";
import { variantCountLabel, type RegionListItem } from "@/lib/region-groups";
import type { Locale } from "@/lib/i18n-config";

export interface RegionSuggestionsDict {
  /** "{name}" → the country currently being viewed. */
  title: string;
  subtitle: string;
  /** Reused from the destination list: "Từ" / "From". */
  from: string;
  country: string;
  countries: string;
  /** No longer shown: the card ends in an arrow alone (vande-1411 #019). */
  viewPlans?: string;
}

interface RegionSuggestionsProps {
  /** Regions/global packs covering this country, already grouped and sorted. */
  items: RegionListItem[];
  /** Localized country name, for the heading. */
  countryName: string;
  dict: RegionSuggestionsDict;
  lang: Locale;
}

/**
 * "Buy a regional or global eSIM instead" suggestions on a country page (#043).
 *
 * A traveller looking at Japan may well be visiting Korea next; a regional pack
 * is one plan instead of two. The country's own regions come from the
 * destination payload, so nothing is suggested that doesn't actually cover it.
 *
 * Placed directly above the "how it works" steps, per the task.
 */
export function RegionSuggestions({
  items,
  countryName,
  dict,
  lang,
}: RegionSuggestionsProps) {
  if (items.length === 0) return null;

  return (
    <section
      data-section="RegionSuggestions"
      data-testid="region-suggestions"
      // Phones: the grey band above is the purchase block's own bottom edge (.rgm .m-app, vande-0612 #046 C29).
      className="px-4 pt-6 pb-10 sm:px-0 sm:py-10"
    >
      {/* Section titles 2.25rem, 1.75rem on phones, as in the design (vande-0612 #046 C27). */}
      <h2 className="mb-2 text-[1.75rem] sm:text-[2.25rem] font-medium leading-[1.2] tracking-[-0.02em] text-[#1a1a1a]">
        {dict.title.replace("{name}", countryName)}
      </h2>
      <p className="mb-5 text-[0.875rem] sm:text-base leading-[1.5] text-[#4d4e56]">{dict.subtitle}</p>

      {/* Cards as in the design (.cross-card): grey #f5f5f7 tiles, a white
          2.25rem round logo with a thin ring and a globe by default; stacked
          on phones (vande-0612 #046 C27). Three across from 900px, two
          below, as the design's grid; a darker tile on tap (vande-0612 #050). */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 min-[901px]:grid-cols-3">
        {items.map((item) => {
          const slug = localizedSlug(item, lang);
          const href = lang === "vi" ? `/${slug}` : `/${lang}/${slug}`;
          // The icon only; the photo is not a mark (vande-0612 #046 C29).
          const icon = item.iconUrl;
          const count = item.destinationCount ?? 0;

          return (
            <Link
              key={item.id}
              href={href}
              data-testid={`region-suggestion-${slug}`}
              className="group flex min-h-[4.75rem] items-center gap-4 rounded-[0.75rem] bg-[#f5f5f7] px-4 py-3.5 transition-colors hover:bg-[#ececee] active:bg-[#ececee] sm:min-h-[5.5rem] sm:p-4"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[#1a1a1a] shadow-[0_0_0_1px_#d1d1d6]">
                {icon ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    alt=""
                    loading="lazy"
                    decoding="async"
                    src={icon}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <Globe aria-hidden="true" className="h-[1.125rem] w-[1.125rem]" />
                )}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-[1.125rem] font-medium leading-[1.25] text-[#1a1a1a] [text-wrap:balance]">
                  {(lang === "vi" ? item.titleVi : item.title) || item.name}
                </span>
                <span className="mt-1 block text-base leading-[1.35] text-[#4d4e56]">
                  {count > 0 && (
                    <>
                      {count} {count === 1 ? dict.country : dict.countries}
                    </>
                  )}
                  {count > 0 && item.fromPrice ? " • " : ""}
                  {item.fromPrice ? (
                    <span className="whitespace-nowrap">
                      {dict.from}{" "}
                      {/* Dollars on the English site (doitac-1410 #073). */}
                      {formatSalePrice(Number(item.fromPrice), lang)}
                    </span>
                  ) : null}
                  {item.variantCount > 1 && (
                    <> • {variantCountLabel(item.variantCount, lang)}</>
                  )}
                </span>
              </span>

              {/* The arrow alone, as on the design's cards (vande-1411 #019);
                  none on phones, #6b6b7b on hover (vande-0612 #050). */}
              <ChevronRight
                aria-hidden="true"
                data-testid="region-suggestion-arrow"
                className="ml-auto hidden h-4 w-4 shrink-0 text-[#4d4e56] transition-colors group-hover:text-[#6b6b7b] sm:block"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
