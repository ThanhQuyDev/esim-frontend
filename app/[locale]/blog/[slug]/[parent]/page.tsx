import { FooterSection } from "@/components/layout/sections/footer";
import { BlogCategoryNav } from "@/components/layout/sections/blog-page";
import { getDictionary } from "@/lib/dictionaries";
import { getBlogCategories, getBlogParentsByCategory } from "@/lib/api";
import { blogCategoryAlternates, parentPage } from "@/lib/blog-listing-server";
import { BlogPagination, pageFromQuery } from "@/components/layout/sections/blog-page/blog-pagination";
import { blogParentFallbackTitle } from "@/lib/blog-listing";
import { getSeoMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n-config";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { BlogCard } from "@/components/layout/sections/blog-page/blog-card";
import { categorySlug } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { notFound } from "next/navigation";
import { NOT_FOUND_METADATA } from "@/components/layout/sections/blog-page/blog-detail-helpers";

function nameFromSlug(slug: string, list: string[]): string | null {
  return list.find((item) => categorySlug(item) === slug) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string; parent: string };
}): Promise<Metadata> {
  const locale = await getLocale();
  const [dict, categories, parentsMap] = await Promise.all([
    getDictionary(locale as Locale),
    getBlogCategories(locale as Locale),
    getBlogParentsByCategory(locale as Locale),
  ]);
  // A 404 names no canonical of its own (vande-0612 #039).
  const categoryName = nameFromSlug(decodeURIComponent(params.slug), categories);
  if (!categoryName || !nameFromSlug(decodeURIComponent(params.parent), parentsMap[categoryName] ?? [])) {
    return NOT_FOUND_METADATA;
  }
  const path = `/blog/${params.slug}/${params.parent}`;
  const seoUrl = locale === "vi" ? path : `/${locale}${path}`;
  // The SEO record when there is one; the schema's CollectionPage reads the
  // same title and description (vande-0612 #042).
  const metadata = await getSeoMetadata(seoUrl, {
    title: blogParentFallbackTitle(dict.metadata.title, params.slug, params.parent),
    description: dict.metadata.description,
  });
  // Its counterpart in the other language, when there is one (vande-0612 #043).
  return {
    ...metadata,
    alternates: await blogCategoryAlternates(locale, decodeURIComponent(params.slug), decodeURIComponent(params.parent)),
  };
}

export default async function BlogParentPage({
  params,
  searchParams,
}: {
  params: { slug: string; parent: string };
  searchParams?: { page?: string | string[] };
}) {
  const locale = (await getLocale()) as Locale;
  const slug = decodeURIComponent(params.slug);
  const parentSlug = decodeURIComponent(params.parent);

  const [dict, categories, parentsMap] = await Promise.all([
    getDictionary(locale),
    getBlogCategories(locale),
    getBlogParentsByCategory(locale),
  ]);

  // Only a real category and one of its own sub-categories (vande-0612 #039):
  // /blog/tag/x, /blog/abc/x or /blog/<category>/<anything> rendered an empty
  // listing with a 200, a self canonical and hreflang — pages Google could
  // index by the thousand.
  const categoryName = nameFromSlug(slug, categories);
  const parentName = categoryName
    ? nameFromSlug(parentSlug, parentsMap[categoryName] ?? [])
    : null;
  if (!categoryName || !parentName) notFound();

  // 12 posts a page (vande-0612 #046 C15).
  const page = pageFromQuery(searchParams?.page);
  const { blogs, totalPages } = await parentPage(categoryName, parentName, locale, page);
  if (page > totalPages) notFound();

  return (
    <main role="main">
      <BlogCategoryNav lang={locale} />

      <div className="bg-primary">
        <Breadcrumb
          items={[
            { label: "Blog", href: `/${locale}/blog/` },
            { label: categoryName, href: `/${locale}/blog/${slug}/` },
            { label: parentName },
          ]}
          lang={locale}
        />
      </div>

      {/* The same width as the blog home (vande-0612 #046 C15). */}
      <div className="mx-4 sm:mx-auto">
      <div className="container mx-auto py-12">
        <h1 className="text-[1.625rem] sm:text-[2rem] font-medium mb-3">{parentName}</h1>
        {/* A short intro under the H1, the page's first paragraph; the wording
            is a placeholder the team will edit (vande-0612 #046 C15). */}
        <p className="body-md !leading-[1.5] text-[#71717A] max-w-2xl mb-10">
          {locale === "vi"
            ? `Tổng hợp bài viết ${parentName.toLowerCase()} trên blog esim.vn: kinh nghiệm thực tế, mẹo dùng eSIM và hướng dẫn hữu ích cho chuyến đi của bạn.`
            : `Every ${parentName.toLowerCase()} article on the esim.vn blog: first-hand tips, eSIM advice and useful guides for your trip.`}
        </p>

        {blogs.length === 0 ? (
          <p className="text-secondary body-md">
            {locale === "vi" ? "Chưa có bài viết nào." : "No articles found."}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10 md:gap-y-12">
            {blogs.map((blog) => (
              <BlogCard key={blog.id} blog={blog} lang={locale} />
            ))}
          </div>
        )}
        <BlogPagination page={page} totalPages={totalPages} basePath={`${locale === "en" ? "/en" : ""}/blog/${slug}/${parentSlug}`} lang={locale} />
      </div>
      </div>

      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
