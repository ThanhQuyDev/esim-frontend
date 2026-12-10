"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { RocketIcon, CreditCardIcon, Pickaxe, MessageCircleQuestionIcon } from "lucide-react";
import type { HelpCenterArticle } from "@/lib/api";
import { localizedHref } from "@/lib/route-mapping";
import { helpCenterArticleSlug } from "@/lib/help-center-search";
import { HelpCenterSearchBox } from "./help-center-search-box";
import { ScrollToTop } from "./scroll-to-top";
import { helpCategoryKeys, helpFeatured } from "@/lib/help-listing";
import {
  getCategoryLabel,
  getParentLabel,
  resolveCategoryKey,
  toLocalizedCategorySlug,
  toLocalizedParentSlug,
} from "./category-config";

// Map API category keys to icons
const CATEGORY_ICONS: Record<string, React.ElementType> = {
  getting_started: RocketIcon,
  plans_and_payments: CreditCardIcon,
  troubleshooting: Pickaxe,
  faq: MessageCircleQuestionIcon,
};

interface HelpCenterContentProps {
  lang: string;
  initialArticles?: HelpCenterArticle[];
}

export function HelpCenterContent({ lang, initialArticles }: HelpCenterContentProps) {
  const [articles] = useState<HelpCenterArticle[]>(initialArticles ?? []);
  const [loading] = useState(!initialArticles);

  // Derive unique categories from API data
  const categoryKeys = useMemo(() => helpCategoryKeys(articles), [articles]);

  // Popular/featured articles — the same pick as the page's ItemList (#042).
  const popularArticles = useMemo(() => helpFeatured(articles), [articles]);

  return (
    <div>
      {/* HERO with Search */}
      {/* The page header is see-through at the top of this page, so the blue
          runs up behind the logo and menu; the padding below it keeps the
          title and search centred in the blue that shows (vande-0612 #046 C21). */}
      <div className="w-full min-h-[22rem] sm:min-h-[26rem] -mt-16 bg-[url('/images/help-center-background.svg')] bg-cover bg-center flex items-center justify-center">
        <div className="max-w-7xl mx-auto w-full px-4 z-30 pt-[calc(4rem+2rem)] pb-10 sm:pt-[calc(4rem+2.5rem)] sm:pb-12">
          <div className="mb-6 text-center">
            <h1 className="text-[2rem] sm:text-[2.5rem] leading-[1.25] font-medium text-[#1a1a1a] text-balance">
              {lang === "vi" ? "Chúng tôi có thể giúp gì cho bạn?" : "How can we help you?"}
            </h1>
          </div>

          <div className="max-w-2xl mx-auto">
            <h2 className="sr-only">{lang === "vi" ? "Tìm kiếm" : "Search"}</h2>
            {/* Results now drop down as the customer types (#074) */}
            <HelpCenterSearchBox lang={lang} variant="hero" />
          </div>
        </div>
      </div>

      {/* CATEGORIES */}
      <div className="bg-primary py-8">
        <div className="container sm:px-0 px-4 text-center">
          <h2 className="inline-flex items-baseline mt-6 text-[1.5rem] sm:text-[1.75rem] font-medium text-[#1a1a1a]">
            {lang === "vi" ? "Chọn danh mục chính" : "Choose main category"}
          </h2>

          <ul className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 list-none p-0">
            {categoryKeys.map((catKey) => {
              const canonicalKey = resolveCategoryKey(catKey);
              const Icon = CATEGORY_ICONS[canonicalKey] ?? RocketIcon;
              return (
                <li key={catKey}>
                  <Link
                    href={`${localizedHref(lang, "help-center")}/${toLocalizedCategorySlug(catKey, lang)}`}
                    className="flex flex-col items-center justify-center bg-gray-100 border border-[#E5E7EB] rounded-md p-6 h-full transition-colors no-underline hover:border-[#1a1a1a] group"
                  >
                    <div className="w-[80px] h-[80px] bg-blue-200 rounded-full flex items-center justify-center mb-3">
                      <Icon className="w-[40px] h-[40px] text-primary" strokeWidth={1.5} />
                    </div>
                    <h3 className="text-[1.25rem] font-medium text-[#1a1a1a]">
                      {getCategoryLabel(catKey, lang)}
                    </h3>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* POPULAR ARTICLES */}
      <div className="py-8">
        <div className="container px-4 sm:px-0">
          <h2 className="text-[1.375rem] font-medium text-[#1a1a1a] mb-6">
            {lang === "vi" ? "Bài viết nổi bật" : "Popular articles"}
          </h2>

          {loading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : popularArticles.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              {lang === "vi" ? "Chưa có bài viết nổi bật." : "No popular articles yet."}
            </div>
          ) : (
            <div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
              {popularArticles.map((article) => (
                <Link
                  key={article.id}
                  href={`${localizedHref(lang, "help-center")}/${helpCenterArticleSlug(article)}`}
                  className="block bg-gray-100 border border-[#E5E7EB] rounded-md p-5 hover:border-[#1a1a1a] transition-colors no-underline"
                >
                  <p className="text-[0.875rem] text-gray-600 mb-2">
                    {getCategoryLabel(article.category, lang)} › {getParentLabel(article.parent, lang)}
                  </p>
                  <h3 className="text-[1.125rem] font-normal leading-[1.5] text-[#1a1a1a]">
                    {article.title}
                  </h3>
                </Link>
              ))}
            </div>
          )}

          <div className="mt-6 text-center">
            <Link
              // The full list of featured articles, not the category index (vande-0612 #046 C24).
              href={`${localizedHref(lang, "help-center/categories")}?featured=1`}
              data-testid="help-featured-see-more"
              className="text-gray-700 hover:text-gray-900 hover:underline underline-offset-2 text-base"
            >
              {lang === "vi" ? "Xem thêm" : "See more"}
            </Link>
          </div>
        </div>
      </div>

      {/* Scroll to top */}
      <ScrollToTop />
    </div>
  );
}
