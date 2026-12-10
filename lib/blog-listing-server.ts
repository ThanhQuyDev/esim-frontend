import { cache } from "react";
import { getBlogsByCategory, getBlogsByCategoryAndParent } from "./api";
import { BLOG_LISTING_LIMIT, blogsForPage } from "./blog-listing";

/**
 * A blog category's cards, for the page and its ItemList alike (vande-0612
 * #042). Cached per request so both read the very same list.
 */
export const categoryListing = cache(async (categoryName: string, slug: string, locale: string) => {
  const res = await getBlogsByCategory(categoryName, { lang: locale, limit: BLOG_LISTING_LIMIT }).catch(() => null);
  let blogs = blogsForPage(res?.data, locale);
  if (blogs.length === 0) {
    const retry = await getBlogsByCategory(slug, { lang: locale, limit: BLOG_LISTING_LIMIT }).catch(() => null);
    blogs = blogsForPage(retry?.data, locale);
  }
  return blogs;
});

/** A blog sub-category's cards. */
export const parentListing = cache(async (categoryName: string, parentName: string, locale: string) => {
  const res = await getBlogsByCategoryAndParent(categoryName, parentName, {
    lang: locale,
    limit: BLOG_LISTING_LIMIT,
  }).catch(() => null);
  return blogsForPage(res?.data, locale);
});
