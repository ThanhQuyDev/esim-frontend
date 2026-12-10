import { inPageLanguage } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { authorPath, authorSubPath } from "@/lib/blog-author-path";
import type { MetadataRoute } from "next";
import type { Blog, Destination, HelpCenterArticle, LocalCarrier, Region } from "./api";
import { sellable } from "./sellable";
import {
  isKnownCategory,
  isKnownParent,
  toLocalizedCategorySlug,
  toLocalizedParentSlug,
} from "@/components/layout/sections/help-center/category-config";

/**
 * What goes in the sitemap (#091).
 *
 * There was a sitemap, but it listed fifteen static routes and nothing else —
 * every country page, region page, blog post, help article and domestic-eSIM
 * carrier page was missing, which is the entire catalogue and the whole reason
 * to publish one.
 *
 * Two rules the old file also broke:
 *   • cart, checkout and profile do not belong in a sitemap. They are
 *     transactional or sign-in-only, so pointing crawlers at them burns crawl
 *     budget on pages that cannot rank.
 *   • every URL should carry its language alternates, so Google reads the
 *     Vietnamese and English versions as one page in two languages.
 */

/**
 * The six blocks of the reference sitemap (common-issue #004, file mẫu
 * `sitemap-chuan`), in its order; each renders under its own comment header.
 */
export const SITEMAP_GROUPS = {
  static: "TRANG TĨNH / STATIC PAGES",
  country: "TRANG QUỐC GIA (1 nước)",
  region: "GÓI ĐA QUỐC GIA / KHU VỰC",
  domestic: "ESIM NỘI ĐỊA",
  blog: "BLOG",
  help: "TRUNG TÂM TRỢ GIÚP",
} as const;
export type SitemapGroup = keyof typeof SITEMAP_GROUPS;

export type SitemapEntry = MetadataRoute.Sitemap[number] & { group?: SitemapGroup };

export const SITEMAP_LOCALES = ["vi", "en"] as const;
export type SitemapLocale = (typeof SITEMAP_LOCALES)[number];

/** Public, crawlable static routes. */
export const STATIC_ROUTES = [
  "/",
  "/destinations",
  "/review",
  "/data-calculator",
  // Self-service eSIM lookup (#003): the form is worth indexing; a lookup link
  // carries a token and is never linked from the site itself.
  "/check-esim",
  "/what-is-esim",
  "/install-guide",
  "/coupon",
  "/blog",
  "/about-us",
  "/press-area",
  "/help-center",
  // Every help category, and the support request form (vande-0612 #041).
  "/help-center/categories",
  "/help-center/support",
  "/esim-supported-devices",
  // "/kyc-guide" is noindex: a noindex page in the sitemap contradicts itself
  // (vande-2011 #045, sitemap spec 13.2 #1).
  "/refer-a-friend",
  // Affiliate programme: pages people are meant to find by searching (#095).
  "/affiliate",
  "/distribution-partners",
  "/api-partners",
  "/affiliate/register",
  // "/terms-of-service" (/dieu-khoan-dich-vu) redirects to the legal terms
  // page, which the legal policies list already (vande-0612 #043).
  // The legal index (vande-2011 #043).
  "/legal",
] as const;

/**
 * Routes deliberately left out: a cart or a checkout has nothing to index, and
 * the profile area is behind a login, so a crawler only ever sees the sign-in
 * screen.
 */
export const EXCLUDED_ROUTES = ["/cart", "/checkout", "/payment", "/profile"] as const;

export interface SitemapSources {
  destinations?: Destination[] | null;
  regions?: Region[] | null;
  blogs?: Blog[] | null;
  helpArticles?: HelpCenterArticle[] | null;
  carriers?: LocalCarrier[] | null;
  /**
   * Refund, delivery, privacy and terms pages (#048). Their slug differs per
   * language (`/phap-ly/chinh-sach-hoan-tien`, `/en/legal/refund-policy`).
   */
  legalPolicies?:
    | { urlSlug: { vi: string; en: string }; content?: { vi?: { date?: string } } }[]
    | null;
  /**
   * Blog category, sub-category and author pages, each with its address per
   * language so the two carry hreflang (vande-0612 #041) — see {@link blogHubPages}.
   */
  blogHubs?: HubPage[] | null;
}

/** A listing page that exists in one or both languages. */
export interface HubPage {
  paths: Partial<Record<SitemapLocale, string>>;
  lastModified?: string | null;
  /** Blog hubs only: what the page lists, and how many articles per language. */
  kind?: "category" | "author";
  counts?: Partial<Record<SitemapLocale, number>>;
  /** The name to show, per language (category name, author name). */
  names?: Partial<Record<SitemapLocale, string>>;
}

export interface BuildSitemapOptions {
  baseUrl: string;
  /**
   * Localized public path for a route key, per locale — the same keys
   * next-intl knows (`/blog/[slug]`, `/[slug]`, …), with the
   * params filled in. Returning null drops the entry.
   */
  path: (
    locale: SitemapLocale,
    key: string,
    params?: Record<string, string>
  ) => string | null;
  lastModified?: Date;
}

/** `vi` is the default locale and carries no prefix; others are prefixed. */
export function localePrefix(locale: SitemapLocale): string {
  return locale === "vi" ? "" : `/${locale}`;
}

function absolute(baseUrl: string, path: string): string {
  // One slash between segments: an empty dynamic segment used to publish
  // `/blog//slug` and `/ho-tro//slug` (86 URLs, vande-2011 #045).
  const normalized = (path.startsWith("/") ? path : `/${path}`).replace(/\/{2,}/g, "/");
  return `${baseUrl.replace(/\/$/, "")}${normalized === "/" ? "" : normalized}` || baseUrl;
}

/**
 * One sitemap row: the Vietnamese URL, with both languages as alternates.
 *
 * `pathFor` returns the FINAL path for a locale, locale prefix included.
 * next-intl's `getPathname` already prefixes (`/en/blog/x`); the old sitemap
 * added a second one and published `/en/en/...` to Google (#091).
 */
export function entryFor(
  baseUrl: string,
  pathFor: (locale: SitemapLocale) => string | null | undefined,
  lastModified?: Date | string | null
): SitemapEntry | null {
  const languages: Record<string, string> = {};
  let canonical: string | null = null;

  for (const locale of SITEMAP_LOCALES) {
    const path = pathFor(locale);
    if (!path) continue;
    const url = absolute(baseUrl, path);
    languages[locale] = url;
    if (locale === "vi") canonical = url;
  }

  // No Vietnamese variant (English-only content): the English URL is canonical.
  if (!canonical) {
    const first = Object.values(languages)[0];
    if (!first) return null;
    canonical = first;
  }

  const parsedDate = lastModified ? new Date(lastModified) : undefined;
  return {
    url: canonical,
    ...(parsedDate && !Number.isNaN(parsedDate.getTime())
      ? { lastModified: parsedDate }
      : {}),
    alternates: { languages },
  };
}

/** Slug an entity uses in a given locale (`slugVi` on Vietnamese pages). */
export function entitySlug(
  entity: { slug?: string | null; slugVi?: string | null },
  locale: SitemapLocale
): string | null {
  const value = locale === "vi" ? entity.slugVi || entity.slug : entity.slug;
  return value?.trim() || null;
}

/** Article/blog slug, which is the same string in both languages. */
function plainSlug(entity: { slug?: string | null }): string | null {
  return entity.slug?.trim() || null;
}

export function buildSitemap(
  sources: SitemapSources,
  { baseUrl, path, lastModified }: BuildSitemapOptions
): MetadataRoute.Sitemap {
  const entries: SitemapEntry[] = [];
  const seen = new Set<string>();

  // No changefreq / priority: Google ignores both (vande-0612 #041).
  const push = (entry: SitemapEntry | null, group: SitemapGroup) => {
    if (!entry || seen.has(entry.url)) return;
    seen.add(entry.url);
    entries.push({ ...entry, group });
  };

  for (const route of STATIC_ROUTES) {
    push(
      entryFor(baseUrl, (locale) => path(locale, route), lastModified),
      "static"
    );
  }

  // Country and region pages live at the site root: /esim-nhat-ban, /en/japan.
  for (const destination of sources.destinations ?? []) {
    // Only what sells now: the lists show nothing else (vande-1411 #031).
    if (!sellable(destination)) continue;
    push(
      entryFor(
        baseUrl,
        (locale) => {
          const slug = entitySlug(destination, locale);
          return slug ? `${localePrefix(locale)}/${slug}` : null;
        },
        destination?.updatedAt
      ),
      "country"
    );
  }

  for (const region of sources.regions ?? []) {
    if (!sellable(region)) continue;
    // A pack under a parent redirects to the parent's page (vande-1411 #028):
    // only the page it lands on belongs in the sitemap.
    if (region?.parentId) continue;
    push(
      entryFor(
        baseUrl,
        (locale) => {
          const slug = entitySlug(region, locale);
          return slug ? `${localePrefix(locale)}/${slug}` : null;
        },
        region?.updatedAt
      ),
      "region"
    );
  }

  for (const blog of sources.blogs ?? []) {
    if (blog?.isPublished === false) continue;
    const slug = plainSlug(blog);
    if (!slug) continue;
    push(
      entryFor(
        baseUrl,
        // Only under the post's own language: /en/blog/<vi-slug> is a 404
        // (vande-0612 #038), so it is neither listed nor an alternate.
        (locale) =>
          inPageLanguage(blog ?? {}, locale) ? path(locale, "/blog/[slug]", { slug }) : null,
        blog?.updatedAt
      ),
      "blog"
    );
  }

  for (const article of sources.helpArticles ?? []) {
    const slug = plainSlug(article);
    if (!slug) continue;
    push(
      entryFor(
        baseUrl,
        // An article is written in one language (vande-0612 #041).
        (locale) =>
          !article?.language || article.language === locale
            ? path(locale, "/help-center/[slug]", { slug })
            : null,
        article?.updatedAt
      ),
      "help"
    );
  }

  for (const hub of sources.blogHubs ?? []) {
    push(
      entryFor(baseUrl, (locale) => hub?.paths?.[locale] ?? null, hub?.lastModified),
      "blog"
    );
  }

  // Help categories and their sections, in each language (vande-0612 #041).
  for (const hub of helpHubPages(sources.helpArticles, path)) {
    push(
      entryFor(baseUrl, (locale) => hub.paths[locale] ?? null, hub.lastModified),
      "help"
    );
  }

  // The legal pages were published but never listed (#048).
  for (const policy of sources.legalPolicies ?? []) {
    push(
      entryFor(
        baseUrl,
        (locale) => {
          const slug = policy?.urlSlug?.[locale]?.trim();
          return slug ? path(locale, "/legal/[slug]", { slug }) : null;
        },
        // The date the page shows, as its dateModified does (vande-0612 #041).
        legalDate(policy?.content?.vi?.date)
      ),
      "static"
    );
  }

  for (const carrier of sources.carriers ?? []) {
    const provider = carrier?.provider?.trim();
    if (!provider) continue;
    push(
      entryFor(baseUrl, (locale) =>
        path(locale, "/[slug]", { slug: `esim-${provider}` })
      ),
      "domestic"
    );
  }

  return entries;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * `2026-09-11`: the reference file dates pages, it does not time them. The day
 * is Vietnam's: a page changed at 00:15 on 30/03 (+07:00) is dated the 30th,
 * not the 29th as UTC would have it (vande-0612 #041).
 */
function dateOnly(value: string | Date | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
}

/**
 * The sitemap as XML (common-issue #004, vande-0612 #041):
 *   • no stylesheet: browsers are dropping XSLT, and without it they show the
 *     XML as an indented tree, one tag per line;
 *   • grouped under the six comment headers, in the reference's order;
 *   • every language version is its own `<url>`, each carrying the full set of
 *     alternates plus `x-default` (the Vietnamese page);
 *   • `lastmod` as a date; no `changefreq` / `priority`, which Google ignores.
 */
export function renderSitemapXml(entries: SitemapEntry[]): string {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ];

  for (const group of Object.keys(SITEMAP_GROUPS) as SitemapGroup[]) {
    const inGroup = entries.filter((entry) => (entry.group ?? "static") === group);
    if (inGroup.length === 0) continue;
    lines.push(`  <!-- ============ ${SITEMAP_GROUPS[group]} ============ -->`);

    for (const entry of inGroup) {
      const languages = (entry.alternates?.languages ?? {}) as Record<string, string>;
      const xDefault = languages.vi ?? entry.url;
      const locs = Object.values(languages).length ? Object.values(languages) : [entry.url];
      const lastmod = dateOnly(entry.lastModified as string | Date | undefined);

      for (const loc of locs) {
        lines.push("  <url>", `    <loc>${escapeXml(loc)}</loc>`);
        for (const [lang, href] of Object.entries(languages)) {
          lines.push(
            `    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(href)}"/>`
          );
        }
        lines.push(
          `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(xDefault)}"/>`
        );
        if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
        lines.push("  </url>");
      }
    }
  }

  lines.push("</urlset>", "");
  return lines.join("\n");
}

/** Fewest published articles a blog category or author page needs (spec 13.6). */
export const BLOG_HUB_MIN_POSTS = 5;

/**
 * Category, sub-category and author pages of the Vietnamese blog that have at
 * least {@link BLOG_HUB_MIN_POSTS} articles, newest article date as lastmod
 * (vande-2011 #045). A thin hub page hurts more than it helps.
 */
export function blogHubs(
  blogs: Blog[] | null | undefined,
  slugify: (name: string) => string
): { path: string; lastModified: string | null; count: number }[] {
  const hubs = new Map<string, { count: number; latest: string | null }>();
  const add = (path: string, date: string | null) => {
    const hub = hubs.get(path) ?? { count: 0, latest: null };
    hub.count += 1;
    if (date && (!hub.latest || date > hub.latest)) hub.latest = date;
    hubs.set(path, hub);
  };
  for (const blog of blogs ?? []) {
    if (blog?.isPublished === false || !blog?.slug) continue;
    if ((blog.language ?? "vi") !== "vi") continue;
    const date = (blog.updatedAt ?? blog.publishedAt ?? null) as string | null;
    const cat = blog.category ? slugify(blog.category) : "";
    if (cat) {
      add(`/blog/${cat}`, date);
      const parent = blog.parent ? slugify(blog.parent) : "";
      if (parent) add(`/blog/${cat}/${parent}`, date);
    }
    const author = blog.authorSlug?.trim();
    // Vietnamese posts only, so the Vietnamese address (vande-0612 #039).
    if (author) add(authorSubPath("vi", author), date);
  }
  return Array.from(hubs.entries())
    .filter(([, hub]) => hub.count >= BLOG_HUB_MIN_POSTS)
    .map(([path, hub]) => ({ path, lastModified: hub.latest, count: hub.count }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** The newest `lastmod` in the sitemap, for its Last-Modified header. */
export function latestLastModified(entries: SitemapEntry[]): Date | null {
  let latest: Date | null = null;
  for (const entry of entries) {
    const date = entry.lastModified ? new Date(entry.lastModified) : null;
    if (date && !Number.isNaN(date.getTime()) && (!latest || date > latest)) latest = date;
  }
  return latest;
}

/**
 * "00:15 30/03/2024" — the date a legal page shows under its title — as
 * 2024-03-30T00:15:00+07:00, the page's dateModified (vande-0612 #041).
 */
export function legalDate(shown: string | null | undefined): string | null {
  const match = shown?.match(/(?:(\d{1,2}):(\d{2})\s+)?(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return null;
  const [, hh = "0", mm = "0", d, m, y] = match;
  const pad = (v: string) => v.padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}T${pad(hh)}:${pad(mm)}:00+07:00`;
}

/**
 * The English blog's category names for the Vietnamese ones, by URL slug, so
 * the two listing pages point at each other (vande-0612 #041). A pair is used
 * only when both languages have articles in it.
 */
export const BLOG_CATEGORY_EN: Record<string, string> = {
  "du-lich": "travel",
  "ket-noi-di-dong": "mobile-connectivity",
  "cam-nang-du-lich": "travel-guide",
  "su-kien": "events",
  esim: "esims",
  "ket-noi-internet": "internet-connection",
  "ung-dung": "apps",
};
const BLOG_CATEGORY_VI = Object.fromEntries(
  Object.entries(BLOG_CATEGORY_EN).map(([vi, en]) => [en, vi])
);

/**
 * Every blog category, sub-category and author page that has an article, with
 * its address in each language that has one (vande-0612 #041: the sheet
 * "Trang bị thiếu trong sitemap" listed `/blog/du-lich/su-kien`,
 * `/en/blog/travel`, `/en/blog/author/duc-tho`… as indexable but missing).
 * Newest article date as lastmod.
 */
export function blogHubPages(
  blogs: Blog[] | null | undefined,
  slugify: (name: string) => string
): HubPage[] {
  const hubs = new Map<string, HubPage>();
  const add = (
    key: string,
    locale: SitemapLocale,
    path: string,
    date: string | null,
    name: string
  ) => {
    const hub: HubPage = hubs.get(key) ?? {
      paths: {},
      lastModified: null,
      kind: key.startsWith("a:") ? "author" : "category",
      counts: {},
      names: {},
    };
    hub.paths[locale] = path;
    hub.counts![locale] = (hub.counts![locale] ?? 0) + 1;
    hub.names![locale] ??= name;
    if (date && (!hub.lastModified || date > hub.lastModified)) hub.lastModified = date;
    hubs.set(key, hub);
  };
  for (const blog of blogs ?? []) {
    if (blog?.isPublished === false || !blog?.slug) continue;
    const locale: SitemapLocale = blog.language === "en" ? "en" : "vi";
    const prefix = localePrefix(locale);
    const date = (blog.updatedAt ?? blog.publishedAt ?? null) as string | null;
    const cat = blog.category ? slugify(blog.category) : "";
    // Keyed by the Vietnamese slug, so the two languages land on one entry.
    const viOf = (slug: string) => (locale === "en" ? (BLOG_CATEGORY_VI[slug] ?? `en:${slug}`) : slug);
    if (cat) {
      add(`c:${viOf(cat)}`, locale, `${prefix}/blog/${cat}`, date, blog.category!);
      const parent = blog.parent ? slugify(blog.parent) : "";
      if (parent) {
        add(`c:${viOf(cat)}/${viOf(parent)}`, locale, `${prefix}/blog/${cat}/${parent}`, date, blog.parent!);
      }
    }
    const author = blog.authorSlug?.trim();
    if (author) {
      const name = blog.authorProfile?.name || blog.author || author;
      add(`a:${author}`, locale, authorPath(locale, author), date, name);
    }
  }
  return Array.from(hubs.values());
}

/**
 * Help categories and their sections that have an article, in each language
 * (vande-0612 #041): /ho-tro/bat-dau ↔ /en/help-center/getting-started,
 * /ho-tro/bat-dau/tuong-thich-thiet-bi ↔ …/getting-started/device-compatibility.
 */
export function helpHubPages(
  articles: HelpCenterArticle[] | null | undefined,
  path: BuildSitemapOptions["path"]
): HubPage[] {
  const hubs = new Map<string, HubPage>();
  const add = (
    key: string,
    locales: SitemapLocale[],
    build: (locale: SitemapLocale) => string | null,
    date: string | null
  ) => {
    const hub = hubs.get(key) ?? { paths: {}, lastModified: null };
    for (const locale of locales) {
      const url = build(locale);
      if (url) hub.paths[locale] = url;
    }
    if (date && (!hub.lastModified || date > hub.lastModified)) hub.lastModified = date;
    hubs.set(key, hub);
  };
  for (const article of articles ?? []) {
    if (!isKnownCategory(article?.category)) continue;
    const locales: SitemapLocale[] =
      article.language === "vi" || article.language === "en" ? [article.language] : ["vi", "en"];
    const date = article.updatedAt ?? null;
    const category = (locale: SitemapLocale) => toLocalizedCategorySlug(article.category, locale);
    add(
      `c:${category("en")}`,
      locales,
      (locale) => path(locale, "/help-center/[slug]", { slug: category(locale) }),
      date
    );
    if (isKnownParent(article.parent)) {
      const parent = (locale: SitemapLocale) => toLocalizedParentSlug(article.parent, locale);
      add(
        `p:${category("en")}/${parent("en")}`,
        locales,
        (locale) =>
          path(locale, "/help-center/[slug]/[parent]", {
            slug: category(locale),
            parent: parent(locale),
          }),
        date
      );
    }
  }
  return Array.from(hubs.values());
}
