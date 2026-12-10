import { canonicalOnly, SITE_BASE_URL } from "@/lib/hreflang";
import { authorPath } from "@/lib/blog-author-path";
import { usableImage } from "@/lib/schema-graph/product";
import { BlogDetailContent } from "@/components/layout/sections/blog-page";
import { FooterSection } from "@/components/layout/sections/footer";
import { BlogCategoryNav } from "@/components/layout/sections/blog-page";
import { getDictionary } from "@/lib/dictionaries";
import { getBlogCategories, getBlogBySlug } from "@/lib/api";
import { blogCategoryAlternates, categoryListing } from "@/lib/blog-listing-server";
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
}: {
  params: { slug: string };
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
    const blogs = await categoryListing(categoryName, slug, locale);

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

        <div className="container mx-auto px-4 py-12 max-w-[1168px]">
          <h1 className="text-[1.625rem] sm:text-[2rem] mb-8">{categoryName}</h1>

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
