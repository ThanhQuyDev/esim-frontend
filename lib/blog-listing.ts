import type { Blog } from "./api";

/**
 * The posts a blog listing shows, shared by the pages and their ItemList
 * schema so the two always name the same cards in the same order
 * (vande-0612 #042).
 */

/** A blog sub-category's <title> when it has no SEO record. */
export function blogParentFallbackTitle(siteTitle: string, slug: string, parentSlug: string): string {
  return `${siteTitle} - ${decodeURIComponent(slug)} - ${decodeURIComponent(parentSlug)}`;
}

/** How many posts a listing asks for: page 1, the only page rendered. */
export const BLOG_LISTING_LIMIT = 20;

/**
 * Published posts written in the page's language. The API returns every
 * language whatever `lang` says, and a post exists at one address only
 * (/blog/<vi-slug> or /en/blog/<en-slug>), so a card for the other language
 * pointed at a 404.
 */
export function blogsForPage(list: Blog[] | null | undefined, locale: string): Blog[] {
  return (list ?? []).filter(
    (b) => b?.slug && b.isPublished !== false && (!b.language || b.language === locale)
  );
}

/** The filter that asks the API for the posts ticked "Nổi bật" only. */
export const FLAGGED_BLOGS_FILTER = JSON.stringify({ isPopular: true });

/**
 * /blog's posts: the latest page plus every post ticked "Nổi bật". The
 * ticked ones can be older than the latest 20, and then /blog found none,
 * featured the newest post instead and left "Bài viết phổ biến" out
 * (vande-0612 #046 C14).
 */
export function withFlaggedPosts(latest: Blog[], flagged: Blog[]): Blog[] {
  const seen = new Set(latest.map((b) => b.id));
  return [...latest, ...flagged.filter((b) => b.isPopular && !seen.has(b.id))];
}

/** /blog: the featured post, up to 3 popular ones, up to 6 recent ones. */
export function blogIndexSections(blogs: Blog[]) {
  const popularAll = blogs.filter((b) => b.isPopular);
  // Featured = most recent isPopular blog
  const featured = popularAll[0] ?? blogs[0] ?? null;
  // Popular articles = remaining isPopular blogs (exclude featured)
  const popular = popularAll.filter((b) => b.id !== featured?.id).slice(0, 3);
  // Recent = all other blogs not in featured or popular
  const used = new Set([featured?.id, ...popular.map((b) => b.id)].filter(Boolean));
  const recent = blogs.filter((b) => !used.has(b.id)).slice(0, 6);
  return { featured, popular, recent };
}

/** Every card /blog shows above the category tabs, in screen order. */
export function blogIndexCards(blogs: Blog[]): Blog[] {
  const { featured, popular, recent } = blogIndexSections(blogs);
  return [...(featured ? [featured] : []), ...popular, ...recent];
}
