import { canonicalOnly, SITE_BASE_URL } from "@/lib/hreflang";
import { authorPath } from "@/lib/blog-author-path";
import { usableImage } from "@/lib/schema-graph/product";
import { BlogDetailContent } from "@/components/layout/sections/blog-page";
import { FooterSection } from "@/components/layout/sections/footer";
import { BlogCategoryNav } from "@/components/layout/sections/blog-page";
import { getDictionary } from "@/lib/dictionaries";
import { getBlogCategories, getBlogBySlug } from "@/lib/api";
import { blogCategoryAlternates, categoryPage } from "@/lib/blog-listing-server";
import { BlogPagination, pageFromQuery } from "@/components/layout/sections/blog-page/blog-pagination";
import { getSeoMetadata } from "@/lib/seo";
import { categorySlug, inPageLanguage, NOT_FOUND_METADATA } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n-config";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { BlogCard } from "@/components/layout/sections/blog-page/blog-card";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const locale = await getLocale();
  const slug = decodeURIComponent(params.slug);
  const dict = await getDictionary(locale as Locale);
  const seoUrl = locale === "vi" ? `/blog/${slug}` : `/${locale}/blog/${slug}`;
  const fallback = {
    title: dict.metadata.title,
    description: dict.metadata.description,
  };
  // Neither a category listing (vande-2011 #045) nor a post (vande-0612 #038)
  // has a counterpart at the same address in the other language: a post is
  // written in one language only, and /en/blog/<vi-slug> is a 404.
  const categories = await getBlogCategories(locale as Locale).catch(() => []);
  if (categories.some((c) => categorySlug(c) === slug)) {
    // A category listing names its counterpart: /blog/du-lich ⇄ /en/blog/travel
    // (vande-0612 #043).
    const metadata = await getSeoMetadata(seoUrl, fallback);
    return { ...metadata, alternates: await blogCategoryAlternates(locale, slug) };
  }
  // A 404 names no canonical of its own (vande-0612 #039): no such post,
  // or a post of the other language.
  const blog = await getBlogBySlug(slug, locale);
  if (!blog || !inPageLanguage(blog, locale)) return NOT_FOUND_METADATA;
  // A post shares as an article, with its own cover, dates, author and
  // section — the same values as its BlogPosting (vande-0612 #043).
  const author = blog.authorSlug || blog.authorProfile?.slug || null;
  const metadata = await getSeoMetadata(seoUrl, fallback, undefined, {
    article: {
      publishedTime: blog.publishedAt,
      modifiedTime: blog.updatedAt,
      author: author ? `${SITE_BASE_URL}${authorPath(locale, author)}` : null,
      section: blog.category,
      image: usableImage(blog.coverImage) ? blog.coverImage : null,
    },
  });
  return { ...metadata, alternates: canonicalOnly(seoUrl) };
}

export default async function BlogSlugPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams?: { page?: string | string[] };
}) {
  const locale = (await getLocale()) as Locale;
  const slug = decodeURIComponent(params.slug);

  const [dict, categories] = await Promise.all([
    getDictionary(locale),
    getBlogCategories(locale),
  ]);

  // Check if slug matches a category
  const categoryName = categories.find((c) => categorySlug(c) === slug);

  if (categoryName) {
    // Render category listing
    // 12 posts a page (vande-0612 #046 C15).
    const page = pageFromQuery(searchParams?.page);
    const { blogs, totalPages } = await categoryPage(categoryName, slug, locale, page);
    if (page > totalPages) notFound();

    return (
      <main role="main">
        <BlogCategoryNav lang={locale} />

        <div className="bg-primary">
          <Breadcrumb
            items={[
              { label: "Blog", href: `/${locale}/blog/` },
              { label: categoryName },
            ]}
            lang={locale}
          />
        </div>

        {/* The same width as the blog home (vande-0612 #046 C15). */}
        <div className="mx-4 sm:mx-auto">
        <div className="container mx-auto py-12">
          <h1 className="text-[1.625rem] sm:text-[2rem] font-medium mb-3">{categoryName}</h1>
          {/* A short intro under the H1, the page's first paragraph; the wording
              is a placeholder the team will edit (vande-0612 #046 C15). */}
          <p className="body-md !leading-[1.5] text-[#71717A] max-w-2xl mb-10">
            {locale === "vi"
              ? `Tổng hợp bài viết ${categoryName.toLowerCase()} trên blog esim.vn: kinh nghiệm thực tế, mẹo dùng eSIM và hướng dẫn hữu ích cho chuyến đi của bạn.`
              : `Every ${categoryName.toLowerCase()} article on the esim.vn blog: first-hand tips, eSIM advice and useful guides for your trip.`}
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
          <BlogPagination page={page} totalPages={totalPages} basePath={`${locale === "en" ? "/en" : ""}/blog/${slug}`} lang={locale} />
        </div>
        </div>

        <FooterSection dict={dict.footer} lang={locale} />
      </main>
    );
  }

  // Not a category — try as article
  const blog = await getBlogBySlug(slug, locale);
  if (!blog || !inPageLanguage(blog, locale)) notFound();

  return (
    <main role="main">
      <BlogDetailContent lang={locale} slug={slug} initialBlog={blog} />
      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
