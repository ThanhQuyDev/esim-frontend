import { Suspense } from "react";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { DetailContent } from "@/components/layout/sections/help-center/detail-content";
import { FooterSection } from "@/components/layout/sections/footer";
import { getDictionary } from "@/lib/dictionaries";
import {
  fetchHelpCenterArticles,
  fetchHelpCenterBySlug,
  fetchPopularHelpCenterArticles,
} from "@/lib/api";
import { getSeoMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import {
  fromUrlSlug,
  isKnownCategory,
  resolveCategoryKey,
  resolveParentKey,
} from "@/components/layout/sections/help-center/category-config";
import type { Locale } from "@/lib/i18n-config";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}) {
  const locale = await getLocale();
  const dict = await getDictionary(locale as Locale);
  const slug = decodeURIComponent(params.slug);
  // An address that is neither a category nor an article is a 404 (vande-0612 #041).
  if (!(await helpSlugExists(slug, locale))) return NOT_FOUND_METADATA;
  const seoUrl = locale === "vi" ? `/ho-tro/${slug}` : `/en/help-center/${slug}`;
  return getSeoMetadata(seoUrl, {
    title: dict.metadata.title,
    description: dict.metadata.description,
  });
}

/** A help category, or an article, answers at this slug. */
async function helpSlugExists(slug: string, locale: string): Promise<boolean> {
  const possibleCatKey = resolveCategoryKey(fromUrlSlug(slug));
  if (isKnownCategory(slug)) {
    const res = await fetchHelpCenterArticles(locale).catch(() => null);
    if (
      res?.data.some(
        (a) => resolveCategoryKey(a.category) === possibleCatKey || a.category === possibleCatKey
      )
    ) {
      return true;
    }
  }
  return Boolean(
    (await fetchHelpCenterBySlug(slug, locale)) ?? (await fetchHelpCenterBySlug(`/${slug}`, locale))
  );
}

export default async function HelpCenterSlugPage({
  params,
}: {
  params: { slug: string };
}) {
  const locale = (await getLocale()) as Locale;
  const slug = decodeURIComponent(params.slug);

  // Try to resolve as a category first
  const possibleCatKey = resolveCategoryKey(fromUrlSlug(slug));

  const [dict, helpCenterRes] = await Promise.all([
    getDictionary(locale),
    fetchHelpCenterArticles(locale),
  ]);

  // Last crumb of the trail: the readable slug, or the article title when the
  // slug turns out to name an article (#051).
  const crumbLabel = fromUrlSlug(slug);

  // Check if the resolved key is a valid category
  // A known category whose id is spelt like its English slug ("faq",
  // "troubleshooting") counts too: they answered 404 (vande-0612 #045).
  const isCategory =
    isKnownCategory(slug) &&
    helpCenterRes.data.some(
      (a) =>
        resolveCategoryKey(a.category) === possibleCatKey ||
        a.category === possibleCatKey
    );

  if (isCategory) {
    const category = possibleCatKey;

    return (
      <>
        <Suspense fallback={<div className="min-h-screen" />}>
          <DetailContent
            lang={locale}
            category={category}
            parent={undefined}
            titleSlug={undefined}
            initialArticles={helpCenterRes.data}
          />
        </Suspense>
        <FooterSection dict={dict.footer} lang={locale} />
      </>
    );
  }

  // Try as article by slug
  const article =
    (await fetchHelpCenterBySlug(slug, locale)) ??
    (await fetchHelpCenterBySlug(`/${slug}`, locale));

  if (article) {
    const catKey = resolveCategoryKey(article.category);
    const parentKey = resolveParentKey(article.parent);
    const [popularRes] = await Promise.all([
      fetchPopularHelpCenterArticles(locale, 6),
    ]);

    return (
      <>
        <Suspense fallback={<div className="min-h-screen" />}>
          <DetailContent
            lang={locale}
            category={catKey}
            parent={parentKey}
            titleSlug={slug}
            initialArticles={helpCenterRes.data}
            initialArticle={article}
            popularArticles={popularRes.data}
          />
        </Suspense>
        <FooterSection dict={dict.footer} lang={locale} />
      </>
    );
  }

  // Neither a category nor an article: /ho-tro/support was such an address,
  // an empty page answering 200 (vande-0612 #041).
  notFound();
}
