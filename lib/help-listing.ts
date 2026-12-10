import type { HelpCenterArticle } from "./api";
import {
  resolveCategoryKey,
  resolveParentKey,
} from "@/components/layout/sections/help-center/category-config";

/**
 * What the help-centre listings show, shared by the pages and their ItemList
 * schema so both name the same cards in the same order (vande-0612 #042).
 * `articles` is the list the page fetched for its own language.
 */

/** /ho-tro "Bài viết nổi bật": the popular ones, at most 6. */
export function helpFeatured(articles: HelpCenterArticle[]): HelpCenterArticle[] {
  return articles.filter((a) => a.isPopular).slice(0, 6);
}

/** /ho-tro: the category cards, in the order the API's articles name them. */
/** Fixed order of the main categories on every help page (vande-0612 #046 C21). */
export const HELP_CATEGORY_ORDER = ["getting_started", "plans_and_payments", "troubleshooting", "faq"];

export function helpCategoryKeys(articles: HelpCenterArticle[]): string[] {
  const keys = Array.from(new Set(articles.map((a) => a.category)));
  const rank = (k: string) => {
    const i = HELP_CATEGORY_ORDER.indexOf(resolveCategoryKey(k) || k);
    return i === -1 ? HELP_CATEGORY_ORDER.length : i;
  };
  // Stable sort: unknown categories keep their API order, after the four.
  return keys.map((k, i) => [k, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([k]) => k);
}

export type HelpGroups = Record<string, Record<string, HelpCenterArticle[]>>;

/**
 * Articles grouped category → sub-category, both by canonical key
 * (`getting_started`, not `bat_dau`), each group sorted by `order`.
 */
export function groupHelpArticles(articles: HelpCenterArticle[]): HelpGroups {
  const result: HelpGroups = {};
  for (const article of articles) {
    const catKey = resolveCategoryKey(article.category) || article.category;
    const parentKey = resolveParentKey(article.parent) || article.parent;
    if (!result[catKey]) result[catKey] = {};
    if (!result[catKey][parentKey]) result[catKey][parentKey] = [];
    result[catKey][parentKey].push(article);
  }
  for (const cat of Object.values(result)) {
    for (const parentKey of Object.keys(cat)) {
      cat[parentKey].sort((a, b) => a.order - b.order);
    }
  }
  // Same fixed category order as the help home (vande-0612 #046 C21/C22).
  const ordered: HelpGroups = {};
  for (const key of helpCategoryKeys(Object.keys(result).map((category) => ({ category }) as HelpCenterArticle))) {
    ordered[key] = result[key];
  }
  return ordered;
}

/** A category page shows each sub-category with its first 6 articles. */
export const HELP_CATEGORY_PREVIEW = 6;
