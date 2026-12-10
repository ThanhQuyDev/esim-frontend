import { AUTHOR_SEGMENT, authorSubPath } from "@/lib/blog-author-path";
import { BLOG_LISTING_LIMIT, blogIndexCards, blogParentFallbackTitle, blogsForPage } from "@/lib/blog-listing";
import { categoryListing, parentListing } from "@/lib/blog-listing-server";
import { groupHelpArticles, HELP_CATEGORY_PREVIEW, helpCategoryKeys, helpFeatured } from "@/lib/help-listing";
import { cache } from "react";
import { routing } from "@/i18n/routing";
import {
  fetchHelpCenterArticles,
  fetchSeoConfigByUrl,
  getBlogAuthor,
  getBlogBySlug,
  getBlogCategories,
  getBlogParentsByCategory,
  getBlogs,
  getBlogsByAuthor,
  localizedAuthor,
  type Blog,
  type HelpCenterArticle,
} from "@/lib/api";
import { getDictionary } from "@/lib/dictionaries";
import { resolveBreadcrumbTrail } from "@/lib/breadcrumb-trail";
import { buildBreadcrumbSchema, homeCrumb } from "@/lib/breadcrumb-schema";
import type { Locale } from "@/lib/i18n-config";
import { loadPageFaqs } from "@/components/page-faq-schema";
import { categorySlug } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import {
  getCategoryLabel,
  getParentLabel,
  resolveCategoryKey,
  resolveParentKey,
  toLocalizedCategorySlug,
  toLocalizedParentSlug,
} from "@/components/layout/sections/help-center/category-config";
import { breadcrumbNode, faqNode, ORIGIN, usableImage } from "./product";
import STATIC from "./static-pages.json";
import { firstBodyImage } from "./rules";

/**
 * Blog, help centre and author pages as one @graph each (vande-2011 #046,
 * Drive row 54 "SCHEMA TRANG BLOG VA HO TRO"): CollectionPage + ItemList for
 * the listings, WebPage + BlogPosting / Article for an article, ProfilePage +
 * Person for an author — with the shared Organization and WebSite, the page's
 * breadcrumb and, on an article, its FAQ.
 */

type Json = Record<string, any>;
type Lang = "vi" | "en";
const SHARED = (STATIC as unknown as { shared: Record<Lang, Record<"Organization" | "WebSite", Json>> }).shared;

export type ContentPage =
  | { kind: "blogIndex" }
  | { kind: "blogCategory"; category: string; parent?: string }
  | { kind: "blogPost"; slug: string }
  | { kind: "author"; slug: string }
  | { kind: "helpIndex" }
  | { kind: "helpCategory"; category: string; parent?: string }
  | { kind: "helpArticle"; slug: string };

const ogImage = (lang: Lang) => `${ORIGIN}/og/esimvn-og-${lang}.png`;
const image = (url: string) => ({ "@type": "ImageObject", url, contentUrl: url });
const pageUrl = (lang: Lang, path: string) => `${ORIGIN}${lang === "vi" ? "" : "/en"}${path}`;
const plain = (slug: string) => slug.replace(/^\/+/, "");

function helpBase(lang: Lang): string {
  return lang === "vi" ? "/ho-tro" : "/help-center";
}

/**
 * The help articles of one language — the list the help pages themselves
 * fetch. Without the language the API returned both, and /ho-tro listed the
 * English TikTok article next to the Vietnamese one (vande-0612 #042).
 */
const helpArticles = cache(async (lang: Lang) =>
  (await fetchHelpCenterArticles(lang).catch(() => ({ data: [] as HelpCenterArticle[] }))).data ?? []
);

/** Which content page a path is, if any (cached per request). */
export const resolveContentPage = cache(async function resolveContentPage(
  locale: string,
  path: string
): Promise<ContentPage | null> {
  const lang: Lang = locale === "en" ? "en" : "vi";
  const prefix = locale === routing.defaultLocale ? "" : `/${locale}`;
  const rest = (prefix && path.startsWith(prefix) ? path.slice(prefix.length) : path) || "/";
  const seg = rest.split("/").filter(Boolean).map((s) => decodeURIComponent(s));

  if (seg[0] === "blog") {
    if (seg.length === 1) return { kind: "blogIndex" };
    // /blog/tac-gia/<slug> in Vietnamese, /en/blog/author/<slug> (vande-0612 #039).
    if (seg[1] === AUTHOR_SEGMENT[lang] && seg[2]) return { kind: "author", slug: seg[2] };
    if (seg[1] === "search" || seg[1] === "author" || seg[1] === "tac-gia") return null;
    const categories = await getBlogCategories(locale).catch(() => [] as string[]);
    const category = categories.find((c) => categorySlug(c) === seg[1]);
    if (category) {
      if (seg.length === 2) return { kind: "blogCategory", category };
      const parents = await getBlogParentsByCategory(locale).catch(() => ({}) as Record<string, string[]>);
      const parent = (parents[category] ?? []).find((p) => categorySlug(p) === seg[2]);
      return parent ? { kind: "blogCategory", category, parent } : null;
    }
    if (seg.length === 2 && (await getBlogBySlug(seg[1], locale).catch(() => null))) {
      return { kind: "blogPost", slug: seg[1] };
    }
    return null;
  }

  if (seg[0] === helpBase(lang).slice(1)) {
    if (seg.length === 1) return { kind: "helpIndex" };
    const articles = await helpArticles(lang);
    if (seg.length === 2 && articles.some((a) => plain(a.slug) === seg[1])) {
      return { kind: "helpArticle", slug: seg[1] };
    }
    const keys = Array.from(new Set(articles.map((a) => resolveCategoryKey(a.category))));
    const category = keys.find((k) => toLocalizedCategorySlug(k, lang) === seg[1]);
    if (!category) return null;
    if (seg.length === 2) return { kind: "helpCategory", category };
    const parents = Array.from(
      new Set(articles.filter((a) => resolveCategoryKey(a.category) === category).map((a) => resolveParentKey(a.parent)))
    );
    const parent = parents.find((p) => p && toLocalizedParentSlug(p, lang) === seg[2]);
    return parent ? { kind: "helpCategory", category, parent } : null;
  }
  return null;
});

async function trailNode(url: string, locale: string, path: string): Promise<Json | null> {
  const dict = await getDictionary(locale as Locale);
  const trail = await resolveBreadcrumbTrail(path, locale, dict);
  const crumbs = buildBreadcrumbSchema([homeCrumb(locale), ...trail], path) as {
    itemListElement?: { name: string; item: string }[];
  } | null;
  return crumbs?.itemListElement?.length
    ? breadcrumbNode(url, crumbs.itemListElement.map((c) => ({ name: c.name, item: c.item })))
    : null;
}

/**
 * The page's <title> and meta description: its SEO record, else the site
 * default the page's metadata falls back to. CollectionPage carries both
 * (vande-0612 #042: "name = title web; description = description của web").
 */
async function seoText(path: string, locale: string, page: ContentPage): Promise<{ title: string; description: string }> {
  const seo = await fetchSeoConfigByUrl(path).catch(() => null);
  const dict = await getDictionary(locale as Locale);
  const parts = path.split("/").filter(Boolean);
  const fallbackTitle =
    page.kind === "blogCategory" && page.parent
      ? blogParentFallbackTitle(dict.metadata.title, parts[parts.length - 2], parts[parts.length - 1])
      : dict.metadata.title;
  return {
    title: seo?.metaTitle || fallbackTitle,
    description: seo?.metaDescription || dict.metadata.description,
  };
}

function itemList(id: string, name: string, items: { name: string; url: string }[]): Json {
  return {
    "@type": "ItemList",
    "@id": id,
    name,
    numberOfItems: items.length,
    itemListOrder: "https://schema.org/ItemListUnordered",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: it.url })),
  };
}

function collectionPage(url: string, lang: Lang, name: string, description: string | undefined, mainId: string, extra: Json = {}): Json {
  return {
    "@type": "CollectionPage",
    "@id": `${url}#webpage`,
    url,
    name,
    ...(description ? { description } : {}),
    inLanguage: lang,
    isPartOf: { "@id": SHARED[lang].WebSite["@id"] },
    breadcrumb: { "@id": `${url}#breadcrumb` },
    primaryImageOfPage: image(ogImage(lang)),
    mainEntity: { "@id": mainId },
    ...extra,
  };
}

const published = (list: Blog[] | null | undefined) =>
  (list ?? []).filter((b) => b?.isPublished !== false && b?.slug);
const postItems = (lang: Lang, list: Blog[]) =>
  list.map((b) => ({ name: b.title, url: pageUrl(lang, `/blog/${plain(b.slug)}`) }));

export async function contentPageGraph(page: ContentPage, locale: string, path: string): Promise<Json | null> {
  const lang: Lang = locale === "en" ? "en" : "vi";
  const vi = lang === "vi";
  const url = `${ORIGIN}${path === "/" ? "" : path}`;
  const nodes: Json[] = [];
  const seo = await seoText(path, locale, page);
  // An article's trail runs through its category and sub-category: five
  // levels, as in the samples (Trang chủ › Blog › Du lịch › Cẩm nang › bài).
  let articleTrail: { name: string; item: string }[] | null = null;
  const home = { name: vi ? "Trang chủ" : "Home", item: vi ? `${ORIGIN}/` : `${ORIGIN}/en` };

  switch (page.kind) {
    case "blogIndex": {
      // The cards the page shows, from the same list in the same order — no
      // fixed seven (vande-0612 #042).
      const shown = blogIndexCards(
        blogsForPage((await getBlogs({ limit: BLOG_LISTING_LIMIT, lang: locale }).catch(() => null))?.data, locale)
      );
      nodes.push(
        collectionPage(url, lang, seo.title, seo.description, `${url}#latest`, {
          about: { "@id": `${url}#blog` },
        }),
        {
          "@type": "Blog",
          "@id": `${url}#blog`,
          name: vi ? "Blog eSIM esim.vn" : "esim.vn eSIM Blog",
          url,
          description: vi
            ? "Blog eSIM của esim.vn: kinh nghiệm dùng eSIM, kết nối di động và cẩm nang du lịch các nước."
            : "The esim.vn eSIM blog: using eSIMs, staying connected abroad and travel guides by country.",
          inLanguage: lang,
          publisher: { "@id": SHARED[lang].Organization["@id"] },
        },
        itemList(`${url}#latest`, vi ? "Bài viết trên trang Blog" : "Articles on the blog page", postItems(lang, shown))
      );
      break;
    }
    case "blogCategory": {
      // The page's own list: its language only, the posts it shows.
      const posts = page.parent
        ? await parentListing(page.category, page.parent, locale)
        : await categoryListing(page.category, categorySlug(page.category), locale);
      const label = page.parent ?? page.category;
      nodes.push(
        collectionPage(url, lang, seo.title, seo.description, `${url}#posts`),
        itemList(`${url}#posts`, vi ? `Bài viết: ${label}` : `Articles: ${label}`, postItems(lang, posts))
      );
      break;
    }
    case "blogPost": {
      const post = await getBlogBySlug(page.slug, locale);
      if (!post) return null;
      const title = seo.title;
      const description = seo.description;
      // The post's own summary, not the page's meta description (#042).
      const summary = post.excerpt?.trim() || undefined;
      const cover = usableImage(post.coverImage) ? post.coverImage! : ogImage(lang);
      const authorSlug = post.authorSlug || post.authorProfile?.slug || null;
      {
        const blogRoot = { name: "Blog", item: pageUrl(lang, "/blog") };
        const steps = [home, blogRoot];
        if (post.category) {
          const cat = categorySlug(post.category);
          steps.push({ name: post.category, item: pageUrl(lang, `/blog/${cat}`) });
          if (post.parent) steps.push({ name: post.parent, item: pageUrl(lang, `/blog/${cat}/${categorySlug(post.parent)}`) });
        }
        articleTrail = [...steps, { name: post.title, item: url }];
      }
      const personId = authorSlug ? `${pageUrl(lang, authorSubPath(lang, authorSlug))}#person` : null;
      nodes.push({
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        // WebPage has a name, BlogPosting a headline — not the other way
        // round (vande-0612 #042).
        name: title,
        ...(description ? { description } : {}),
        inLanguage: lang,
        isPartOf: { "@id": SHARED[lang].WebSite["@id"] },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        primaryImageOfPage: image(cover),
        mainEntity: { "@id": `${url}#article` },
      });
      if (personId && authorSlug) {
        nodes.push({
          "@type": "Person",
          "@id": personId,
          name: (vi ? post.authorProfile?.name : post.authorProfile?.nameEn || post.authorProfile?.name) || post.author || authorSlug,
          url: pageUrl(lang, authorSubPath(lang, authorSlug)),
          worksFor: { "@id": SHARED[lang].Organization["@id"] },
        });
      }
      nodes.push({
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        ...(summary ? { description: summary } : {}),
        url,
        inLanguage: post.language === "en" ? "en" : "vi",
        mainEntityOfPage: { "@id": `${url}#webpage` },
        image: image(cover),
        ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
        ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
        author: personId ? { "@id": personId } : { "@id": SHARED[lang].Organization["@id"] },
        publisher: { "@id": SHARED[lang].Organization["@id"] },
        isPartOf: { "@id": `${url}#webpage` },
        ...(post.category ? { articleSection: post.category } : {}),
      });
      break;
    }
    case "author": {
      const author = await getBlogAuthor(page.slug).catch(() => null);
      if (!author) return null;
      // Name and description as the page's own metadata states them, so the
      // ProfilePage reads like the <title> (vande-0612 #042).
      const shown = localizedAuthor(author, locale);
      const name = shown.name || page.slug;
      const posts = published(
        (await getBlogsByAuthor(page.slug, { lang: locale, limit: 50 }).catch(() => ({ data: [] as Blog[] }))).data
      );
      const personId = `${url}#person`;
      const avatar = usableImage(author.avatar) ? author.avatar! : null;
      const description = shown.description || undefined;
      nodes.push(
        {
          "@type": "ProfilePage",
          "@id": `${url}#webpage`,
          url,
          name,
          description: description ?? `Articles by ${name}`,
          inLanguage: lang,
          isPartOf: { "@id": SHARED[lang].WebSite["@id"] },
          breadcrumb: { "@id": `${url}#breadcrumb` },
          primaryImageOfPage: image(avatar ?? ogImage(lang)),
          mainEntity: { "@id": personId },
          ...(posts.length
            ? {
                hasPart: posts.map((b) => ({
                  "@type": "BlogPosting",
                  "@id": `${pageUrl(lang, `/blog/${plain(b.slug)}`)}#article`,
                  url: pageUrl(lang, `/blog/${plain(b.slug)}`),
                  headline: b.title,
                  author: { "@id": personId },
                })),
              }
            : {}),
        },
        {
          "@type": "Person",
          "@id": personId,
          name,
          ...(author.nameEn && author.nameEn !== name ? { alternateName: author.nameEn } : {}),
          url,
          mainEntityOfPage: { "@id": `${url}#webpage` },
          ...(description ? { description } : {}),
          ...(avatar ? { image: image(avatar) } : {}),
          worksFor: { "@id": SHARED[lang].Organization["@id"] },
        }
      );
      break;
    }
    case "helpIndex": {
      // The cards the page shows: same list, same picks (vande-0612 #042).
      const articles = await helpArticles(lang);
      const categories = helpCategoryKeys(articles).map((k) => resolveCategoryKey(k)).filter(Boolean);
      const featured = helpFeatured(articles);
      nodes.push(
        collectionPage(url, lang, seo.title, seo.description, `${url}#categories`),
        itemList(
          `${url}#categories`,
          vi ? "Danh mục trợ giúp" : "Help categories",
          categories.map((k) => ({ name: getCategoryLabel(k, lang), url: pageUrl(lang, `${helpBase(lang)}/${toLocalizedCategorySlug(k, lang)}`) }))
        )
      );
      if (featured.length) {
        nodes.push(
          itemList(
            `${url}#featured`,
            vi ? "Bài viết nổi bật" : "Featured articles",
            featured.map((a) => ({ name: a.title, url: pageUrl(lang, `${helpBase(lang)}/${plain(a.slug)}`) }))
          )
        );
      }
      break;
    }
    case "helpCategory": {
      // What the page lists, in its order: each sub-category heading followed
      // by its first articles; on a sub-category, its articles (#042).
      const groups = groupHelpArticles(await helpArticles(lang))[page.category] ?? {};
      const label = page.parent ? getParentLabel(page.parent, lang) : getCategoryLabel(page.category, lang);
      const articleItem = (a: HelpCenterArticle) => ({ name: a.title, url: pageUrl(lang, `${helpBase(lang)}/${plain(a.slug)}`) });
      const catSlug = toLocalizedCategorySlug(page.category, lang);
      const items: { name: string; url: string }[] = page.parent
        ? (groups[page.parent] ?? []).map(articleItem)
        : Object.entries(groups).flatMap(([p, arts]) => [
            { name: getParentLabel(p, lang), url: pageUrl(lang, `${helpBase(lang)}/${catSlug}/${toLocalizedParentSlug(p, lang)}`) },
            ...arts.slice(0, HELP_CATEGORY_PREVIEW).map(articleItem),
          ]);
      nodes.push(
        collectionPage(url, lang, seo.title, seo.description, `${url}#items`),
        itemList(`${url}#items`, vi ? `Nội dung trong ${label}` : `In ${label}`, items)
      );
      break;
    }
    case "helpArticle": {
      const article = (await helpArticles(lang)).find((a) => plain(a.slug) === page.slug);
      if (!article) return null;
      const title = seo.title;
      // The first picture in the article, which the page shows; the site's
      // default card only when there is none (vande-0612 #042).
      const picture = firstBodyImage(article.content) ?? ogImage(lang);
      {
        const cat = resolveCategoryKey(article.category);
        const par = article.parent ? resolveParentKey(article.parent) : "";
        const steps = [home, { name: vi ? "Trung tâm trợ giúp" : "Help Center", item: pageUrl(lang, helpBase(lang)) }];
        if (cat) {
          const catSlug = toLocalizedCategorySlug(cat, lang);
          steps.push({ name: getCategoryLabel(cat, lang), item: pageUrl(lang, `${helpBase(lang)}/${catSlug}`) });
          if (par) steps.push({ name: getParentLabel(par, lang), item: pageUrl(lang, `${helpBase(lang)}/${catSlug}/${toLocalizedParentSlug(par, lang)}`) });
        }
        articleTrail = [...steps, { name: article.title, item: url }];
      }
      const section = [getCategoryLabel(resolveCategoryKey(article.category), lang), article.parent ? getParentLabel(resolveParentKey(article.parent), lang) : ""]
        .filter(Boolean)
        .join(" › ");
      nodes.push(
        {
          "@type": "WebPage",
          "@id": `${url}#webpage`,
          url,
          name: title,
          ...(seo.description ? { description: seo.description } : {}),
          inLanguage: lang,
          isPartOf: { "@id": SHARED[lang].WebSite["@id"] },
          breadcrumb: { "@id": `${url}#breadcrumb` },
          primaryImageOfPage: image(picture),
          mainEntity: { "@id": `${url}#article` },
        },
        {
          "@type": "Article",
          "@id": `${url}#article`,
          headline: article.title,
          ...(seo.description ? { description: seo.description } : {}),
          inLanguage: (article as { language?: string }).language === "en" ? "en" : "vi",
          mainEntityOfPage: { "@id": `${url}#webpage` },
          dateModified: String(article.updatedAt).slice(0, 10),
          author: { "@id": SHARED[lang].Organization["@id"] },
          publisher: { "@id": SHARED[lang].Organization["@id"] },
          image: image(picture),
          ...(section ? { articleSection: section } : {}),
        }
      );
      break;
    }
  }

  const breadcrumb = articleTrail ? breadcrumbNode(url, articleTrail) : await trailNode(url, locale, path);
  if (breadcrumb) nodes.push(breadcrumb);
  if (page.kind === "blogPost" || page.kind === "helpArticle") {
    const faq = faqNode(await loadPageFaqs(locale, path), lang, url);
    if (faq) {
      nodes.push(faq);
      nodes[0].hasPart = [{ "@id": `${url}#faq` }];
    }
  }
  return { "@context": "https://schema.org", "@graph": [SHARED[lang].Organization, SHARED[lang].WebSite, ...nodes] };
}
