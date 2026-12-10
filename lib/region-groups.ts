import type { Destination, Region } from "./api";
import type { Locale } from "./i18n-config";
import { localizedSlug } from "./slug";
import { normalizeSearchTerm } from "./text";
import { sellable } from "./sellable";

/**
 * Grouping of same-named regions that differ only by how many countries they
 * cover — e.g. "eSIM Châu Á" sold as a 13-country pack and as a 20-country
 * pack. The storefront lists ONE card per group (`/esim-chau-a`); the group
 * page then lets the customer pick a variant (`/esim-chau-a-13-quoc-gia`).
 */
export interface RegionGroup {
  /** Normalized grouping key (accent-free base title). */
  key: string;
  /** Base label as shown to the customer, e.g. "eSIM Châu Á". */
  label: string;
  /** Slug of the group landing page, e.g. "esim-chau-a". */
  slug: string;
  /** Variants, cheapest country-count first. */
  members: Region[];
  /** Cheapest `fromPrice` across the variants, when any is known. */
  fromPrice: number | null;
  /** Icon/avatar of the first variant that has one. */
  iconUrl: string | null;
}

/** Title a region card shows — same precedence the storefront already uses. */
export function regionDisplayTitle(
  region: Pick<Region, "name" | "title" | "titleVi">,
  lang: Locale,
): string {
  return (lang === "vi" ? region.titleVi : region.title) || region.name;
}

/**
 * A trailing country-count, in either language and with or without brackets:
 * "eSIM Châu Á 13 quốc gia", "Asia (20 countries)", "Châu Á - 13 nước".
 * Matched against the ALREADY normalized (accent-free, lowercased) title.
 */
const COUNT_SUFFIX =
  /[\s\-–—(]*\d+\s*(?:quoc gia|nuoc|countries|country)\s*\)?\s*$/;

/**
 * Key that decides which regions belong together: the displayed title with any
 * trailing country-count removed. Two regions named exactly "eSIM Châu Á" group
 * together, and so do "eSIM Châu Á 13 quốc gia" / "eSIM Châu Á 20 quốc gia" —
 * the CMS is free to use either naming convention.
 */
export function regionGroupKey(
  region: Pick<Region, "name" | "title" | "titleVi">,
  lang: Locale,
): string {
  const normalized = normalizeSearchTerm(regionDisplayTitle(region, lang));
  return normalized.replace(COUNT_SUFFIX, "").trim() || normalized;
}

/** Same as {@link regionGroupKey} but keeping the original casing/accents. */
function baseLabel(
  region: Pick<Region, "name" | "title" | "titleVi">,
  lang: Locale,
): string {
  const title = regionDisplayTitle(region, lang);
  // Strip the suffix from the display title by locating it on the normalized
  // twin: normalisation never changes length (accents are combining marks that
  // were folded away only after NFD), so fall back to the full title whenever
  // the two disagree instead of cutting in the wrong place.
  const normalized = normalizeSearchTerm(title);
  const stripped = normalized.replace(COUNT_SUFFIX, "").trim();
  if (!stripped || stripped === normalized) return title;

  const words = title.trim().split(/\s+/);
  const strippedWords = stripped.split(" ").length;
  return words.slice(0, strippedWords).join(" ") || title;
}

/**
 * Slug for the group landing page: the segments every variant's slug starts
 * with. `esim-chau-a-13-quoc-gia` + `esim-chau-a-20-quoc-gia` → `esim-chau-a`.
 *
 * Compared segment by segment (never character by character) so `esim-chau-au`
 * can never be shortened into a prefix of `esim-chau-a`. Falls back to the
 * first variant's own slug when the variants share no common prefix, which
 * keeps the card pointing at a page that actually exists.
 */
export function regionGroupSlug(slugs: string[]): string {
  if (slugs.length === 0) return "";
  if (slugs.length === 1) return slugs[0];

  const parts = slugs.map((s) => s.split("-"));
  const shared: string[] = [];
  for (let i = 0; i < parts[0].length; i++) {
    const segment = parts[0][i];
    if (parts.every((p) => p[i] === segment)) shared.push(segment);
    else break;
  }

  return shared.length > 0 ? shared.join("-") : slugs[0];
}

function memberCount(region: Region): number {
  return region.destinationCount ?? 0;
}

/**
 * Collapse regions into groups, preserving the order in which the groups first
 * appear. A region on its own comes back as a one-member group, so callers can
 * render every group the same way.
 *
 * The CMS decides the groups (vande #035): a region with a "Khu vực cha" is
 * listed on its parent's page. Only an API without that field (an older
 * backend) falls back to the old guess from same-named titles.
 */
export function groupRegions(regions: Region[], lang: Locale): RegionGroup[] {
  const byKey = new Map<string, RegionGroup>();
  const byParent = regions.some((r) => r.parentId !== undefined);
  const byId = new Map(regions.map((r) => [r.id, r]));

  for (const region of regions) {
    const key = byParent
      ? `p${region.parentId ?? region.id}`
      : regionGroupKey(region, lang);
    // The parent names the group; its packs may come first in the list. A
    // parent left out of this page of results still names it, from the pack
    // (vande-1411 #028).
    const head = byParent
      ? (byId.get(region.parentId ?? region.id) ??
        (region.parent ? ({ ...region, ...region.parent } as Region) : region))
      : region;
    const existing = byKey.get(key);
    if (existing) {
      existing.members.push(region);
    } else {
      byKey.set(key, {
        key,
        label: baseLabel(head, lang),
        slug: "",
        members: [region],
        fromPrice: null,
        iconUrl: null,
      });
    }
  }

  return Array.from(byKey.values()).map((group) => {
    group.members.sort((a, b) => memberCount(a) - memberCount(b));
    const slugs = group.members.map((m) => localizedSlug(m, lang)).filter(Boolean);
    group.slug = regionGroupSlug(slugs);
    // A group with a parent lives at the parent's own slug, "/esim-chau-a" —
    // not at what its packs' slugs happen to share ("asia-5-mi", vande-1411
    // #028). A pack's own slug sends there with a 301.
    if (byParent) {
      const parent =
        byId.get(Number(group.key.slice(1))) ??
        group.members.find((m) => m.parent)?.parent ??
        null;
      const parentSlug = parent ? localizedSlug(parent as Region, lang) : "";
      if (parentSlug) group.slug = parentSlug;
      else if (slugs.length > 1 && group.slug.split("-").length < 2) group.slug = slugs[0];
    }
    const prices = group.members
      .map((m) => Number(m.fromPrice))
      .filter((p) => Number.isFinite(p) && p > 0);
    group.fromPrice = prices.length > 0 ? Math.min(...prices) : null;
    // A group with a parent shows the parent's icon: a pack's own icon is for
    // that pack alone (vande-1411 #029). Only the icon: avatarUrl is the page's
    // photo, which showed as a tiny landscape in the round mark; without an
    // icon the card falls back to the design's globe (vande-0612 #046 C29).
    const parentRow = byParent ? byId.get(Number(group.key.slice(1))) : undefined;
    const parentInfo = parentRow ?? group.members.find((m) => m.parent)?.parent ?? null;
    if (byParent && parentInfo) {
      group.iconUrl = parentInfo.iconUrl || null;
    } else {
      const withIcon = group.members.find((m) => m.iconUrl);
      group.iconUrl = withIcon?.iconUrl ?? null;
    }
    return group;
  });
}

/**
 * A region-shaped card item, so list UIs can render a group and a plain region
 * through the same markup. `variantCount > 1` means the card stands for a
 * group and links to the group landing page instead of a single region.
 */
export interface RegionListItem extends Region {
  variantCount: number;
}

/**
 * Collapse a region list for display: same-named regions become one card
 * pointing at the group slug, everything else passes through untouched.
 */
/**
 * How many options a group offers (vande-1411 #030): a parent and every one
 * of its active packs — "Asia (Châu Á)" with 27 packs is 28 — counted by the
 * API, so packs past the page of results this list holds still count.
 */
function optionCount(group: RegionGroup): number {
  const head = group.members.find((m) => m.childCount && m.childCount > 0);
  const parentInfo = group.members.find((m) => m.parent?.childCount)?.parent;
  const known = head?.childCount ?? parentInfo?.childCount ?? 0;
  if (known <= 0) return group.members.length;
  // Only packs that sell count, and the parent only when it sells plans of its
  // own (vande-1411 #031).
  const parentSells = head
    ? sellable(head)
    : !!parentInfo && parentInfo.isActive !== false && parentInfo.hasPlans !== false;
  return Math.max(group.members.length, known + (parentSells ? 1 : 0));
}

export function toRegionListItems(
  regions: Region[],
  lang: Locale,
): RegionListItem[] {
  return groupRegions(regions, lang).map((group) => {
    const [first] = group.members;
    const options = optionCount(group);
    if (group.members.length === 1) {
      // A lone pack whose parent is not in this list still shows as, and links
      // to, its parent (vande-1411 #028).
      if (first.parentId && group.slug && group.slug !== localizedSlug(first, lang)) {
        return {
          ...first,
          name: group.label,
          title: group.label,
          titleVi: group.label,
          slug: group.slug,
          slugVi: group.slug,
          variantCount: options,
        };
      }
      return { ...first, variantCount: options };
    }

    const icon = group.iconUrl ?? undefined;
    return {
      ...first,
      name: group.label,
      title: group.label,
      titleVi: group.label,
      slug: group.slug,
      slugVi: group.slug,
      avatarUrl: icon,
      iconUrl: icon,
      fromPrice: group.fromPrice,
      // Widest pack, so the card promises at least what the customer can get.
      destinationCount: Math.max(
        ...group.members.map((m) => m.destinationCount ?? 0),
      ),
      variantCount: options,
    };
  });
}

/**
 * The regions the admin picked for the home page on a phone, as cards in the
 * order picked (vande-1411 #021). A picked parent comes with its packs, so its
 * card still says how many options it has and the lowest price.
 */
export function rankedRegionItems(regions: Region[], lang: Locale): RegionListItem[] {
  const groups = groupRegions(regions, lang);
  const items = toRegionListItems(regions, lang);
  const rankOf = (i: number) =>
    Math.min(
      ...groups[i].members.map((m) => Number(m.mobileHomeRank) || Number.POSITIVE_INFINITY),
    );
  return items
    .map((item, i) => ({ item, rank: rankOf(i) }))
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}

/** "13 quốc gia" / "13 countries" — the label that tells the packs apart. */
export function countryCountLabel(count: number, lang: Locale): string {
  if (lang === "vi") return `${count} quốc gia`;
  return `${count} ${count === 1 ? "country" : "countries"}`;
}

/** A region in the Destination shape the shared plan components expect. */
export function regionAsDestination(region: Region): Destination {
  return {
    id: region.id,
    name: region.name,
    slug: region.slug,
    countryCode: "",
    avatarUrl: region.avatarUrl,
    title: region.title,
    titleVi: region.titleVi,
    description: region.description,
    descriptionVi: region.descriptionVi,
    isPopular: false,
    isActive: region.isActive,
    createdAt: region.createdAt,
    updatedAt: region.updatedAt,
  };
}

/** Subtitle fragment for a grouped card: "3 lựa chọn" / "3 options". */
export function variantCountLabel(count: number, lang: Locale): string {
  if (lang === "vi") return `${count} lựa chọn`;
  return `${count} option${count === 1 ? "" : "s"}`;
}

/**
 * Find the group a slug addresses. Matches the group landing slug
 * (`esim-chau-a`) as well as any variant slug, so a variant page can show its
 * siblings. Returns `null` when the slug belongs to no multi-variant group.
 */
export function findRegionGroupBySlug(
  regions: Region[],
  slug: string,
  lang: Locale,
): RegionGroup | null {
  const groups = groupRegions(regions, lang).filter(
    (g) => g.members.length > 1,
  );

  return (
    groups.find(
      (g) =>
        g.slug === slug ||
        g.members.some((m) => localizedSlug(m, lang) === slug),
    ) ?? null
  );
}

/** One country a region group covers, and which of its packs include it. */
export interface GroupCountry {
  countryCode: string;
  name: string;
  /** Ids of the packs (regions) that cover this country, fewest countries first. */
  memberIds: number[];
}

/**
 * Every country any pack of a group covers (#067, test round 4): "eSIM Châu Á"
 * sold as a 15- and a 20-country pack lists the union of both, so a customer
 * picks where they are going first and the page tells them which pack has it.
 * Sorted by name in the page's language.
 */
export function groupCountries(
  members: Pick<Region, "id" | "destinations">[],
  lang: Locale,
): GroupCountry[] {
  const byCode = new Map<string, GroupCountry>();
  for (const member of members) {
    for (const destination of member.destinations ?? []) {
      const code = (destination.countryCode || "").toUpperCase();
      if (!code) continue;
      const entry =
        byCode.get(code) ??
        ({
          countryCode: code,
          name:
            (lang === "vi"
              ? destination.titleVi || destination.title
              : destination.title || destination.titleVi) || destination.name,
          memberIds: [],
        } as GroupCountry);
      if (!entry.memberIds.includes(member.id)) entry.memberIds.push(member.id);
      byCode.set(code, entry);
    }
  }
  return Array.from(byCode.values()).sort((a, b) =>
    a.name.localeCompare(b.name, lang === "vi" ? "vi" : "en"),
  );
}
