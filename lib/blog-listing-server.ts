import { cache } from "react";
import type { Blog } from "./api";
import { BLOG_PAGE_SIZE } from "@/components/layout/sections/blog-page/blog-pagination";
import {
  getBlogs,
  getBlogsByAuthor,
  getBlogCategories,
  getBlogParentsByCategory,
  getBlogsByCategory,
  getBlogsByCategoryAndParent,
} from "./api";
import { authorPath } from "./blog-author-path";
import { canonicalOnly, SITE_BASE_URL } from "./hreflang";
import { BLOG_CATEGORY_EN } from "./sitemap-entries";
import { categorySlug } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { BLOG_LISTING_LIMIT, FLAGGED_BLOGS_FILTER, blogsForPage, withFlaggedPosts } from "./blog-listing";

/** /blog's posts, for the page and its ItemList alike: the latest ones plus
 *  every post ticked "Nổi bật" (vande-0612 #046 C14). */
export const blogIndexListing = cache(async (locale: string) => {
  const [latest, flagged] = await Promise.all([
    getBlogs({ lang: locale, limit: BLOG_LISTING_LIMIT }).catch(() => null),
    getBlogs({ lang: locale, limit: BLOG_LISTING_LIMIT, filters: FLAGGED_BLOGS_FILTER }).catch(() => null),
  ]);
  return blogsForPage(withFlaggedPosts(latest?.data ?? [], flagged?.data ?? []), locale);
});

/** One page of a listing and how many pages there are (vande-0612 #046 C15). */
export type ListingPage = { blogs: Blog[]; totalPages: number };

const pageOf = (res: { data?: Blog[]; totalCount?: number } | null, locale: string): ListingPage => ({
  blogs: blogsForPage(res?.data, locale),
  totalPages: Math.max(1, Math.ceil((res?.totalCount ?? res?.data?.length ?? 0) / BLOG_PAGE_SIZE)),
});

/**
 * A page of a blog category's cards, 12 at a time, for the page and its
 * ItemList alike (vande-0612 #042, #046 C15). Cached per request so both read
 * the very same list.
 */
export const categoryPage = cache(async (categoryName: string, slug: string, locale: string, page = 1): Promise<ListingPage> => {
  const opts = { lang: locale, limit: BLOG_PAGE_SIZE, page };
  const res = await getBlogsByCategory(categoryName, opts).catch(() => null);
  if (res?.data?.length) return pageOf(res, locale);
  return pageOf(await getBlogsByCategory(slug, opts).catch(() => null), locale);
});

/** The first page of a blog category's cards. */
export const categoryListing = async (categoryName: string, slug: string, locale: string) =>
  (await categoryPage(categoryName, slug, locale, 1)).blogs;

/** A page of a blog sub-category's cards. */
export const parentPage = cache(async (categoryName: string, parentName: string, locale: string, page = 1): Promise<ListingPage> =>
  pageOf(
    await getBlogsByCategoryAndParent(categoryName, parentName, { lang: locale, limit: BLOG_PAGE_SIZE, page }).catch(() => null),
    locale,
  ),
);

/** The first page of a blog sub-category's cards. */
export const parentListing = async (categoryName: string, parentName: string, locale: string) =>
  (await parentPage(categoryName, parentName, locale, 1)).blogs;

/** A page of an author's posts. */
export const authorPage = cache(async (authorSlug: string, locale: string, page = 1): Promise<ListingPage> =>
  pageOf(await getBlogsByAuthor(authorSlug, { lang: locale, limit: BLOG_PAGE_SIZE, page }).catch(() => null), locale),
);

const otherLang = (locale: string) => (locale === "en" ? "vi" : "en");

/** A blog category slug in the other language: du-lich ⇄ travel. */
function translatedCategorySlug(slug: string, to: string): string | null {
  if (to === "en") return BLOG_CATEGORY_EN[slug] ?? null;
  return Object.entries(BLOG_CATEGORY_EN).find(([, en]) => en === slug)?.[0] ?? null;
}

const pathFor = (lang: string, rest: string) => `${SITE_BASE_URL}${lang === "en" ? "/en" : ""}${rest}`;

/**
 * hreflang for a blog category or sub-category listing (vande-0612 #043):
 * /blog/du-lich ⇄ /en/blog/travel, when the other language has that
 * category too. Otherwise the page names only itself.
 */
export async function blogCategoryAlternates(locale: string, slug: string, parentSlug?: string) {
  const own = `/blog/${slug}${parentSlug ? `/${parentSlug}` : ""}`;
  const alone = canonicalOnly(locale === "en" ? `/en${own}` : own);
  const other = otherLang(locale);
  const otherSlug = translatedCategorySlug(slug, other);
  const otherParent = parentSlug ? translatedCategorySlug(parentSlug, other) : undefined;
  if (!otherSlug || (parentSlug && !otherParent)) return alone;
  const categories = await getBlogCategories(other).catch(() => [] as string[]);
  const category = categories.find((c) => categorySlug(c) === otherSlug);
  if (!category) return alone;
  if (otherParent) {
    const parents = await getBlogParentsByCategory(other).catch(() => ({}) as Record<string, string[]>);
    if (!(parents[category] ?? []).some((p) => categorySlug(p) === otherParent)) return alone;
  }
  const theirs = `/blog/${otherSlug}${otherParent ? `/${otherParent}` : ""}`;
  const languages: Record<string, string> = {
    [locale]: pathFor(locale, own),
    [other]: pathFor(other, theirs),
  };
  languages["x-default"] = languages.vi;
  return { canonical: languages[locale], languages };
}

/** hreflang for an author page: /blog/tac-gia/<slug> ⇄ /en/blog/author/<slug>. */
export function authorAlternates(locale: string, slug: string) {
  const languages: Record<string, string> = {
    vi: `${SITE_BASE_URL}${authorPath("vi", slug)}`,
    en: `${SITE_BASE_URL}${authorPath("en", slug)}`,
  };
  languages["x-default"] = languages.vi;
  return { canonical: languages[locale === "en" ? "en" : "vi"], languages };
}
