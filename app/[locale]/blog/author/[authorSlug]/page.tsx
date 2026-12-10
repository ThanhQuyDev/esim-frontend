import { authorAlternates, authorPage } from "@/lib/blog-listing-server";
import { authorPath } from "@/lib/blog-author-path";
import { BlogPagination, pageFromQuery } from "@/components/layout/sections/blog-page/blog-pagination";
import { BlogCard, BlogCategoryNav } from "@/components/layout/sections/blog-page";
import { FooterSection } from "@/components/layout/sections/footer";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { getDictionary } from "@/lib/dictionaries";
import { getBlogAuthor, localizedAuthor } from "@/lib/api";
import { getLocale } from "next-intl/server";
import { getSeoMetadata } from "@/lib/seo";
import { notFound } from "next/navigation";
import type { Locale } from "@/lib/i18n-config";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: { authorSlug: string };
}): Promise<Metadata> {
  const [locale, author] = await Promise.all([
    getLocale(),
    getBlogAuthor(decodeURIComponent(params.authorSlug)),
  ]);
  if (!author) return {};
  const { name, description } = localizedAuthor(author, locale);
  const slug = decodeURIComponent(params.authorSlug);
  // The SEO row saved for the page, else the author's own name and bio
  // (vande-0612 #045: the CMS had no say here).
  const seoUrl = locale === "vi" ? `/blog/tac-gia/${slug}` : `/${locale}/blog/author/${slug}`;
  const metadata = await getSeoMetadata(seoUrl, {
    title: name,
    description: description ?? `Articles by ${name}`,
  });
  return {
    ...metadata,
    // The author's page in both languages (vande-0612 #043).
    alternates: authorAlternates(locale, slug),
  };
}

export default async function BlogAuthorPage({
  params,
  searchParams,
}: {
  params: { authorSlug: string };
  searchParams?: { page?: string | string[] };
}) {
  const locale = (await getLocale()) as Locale;
  const authorSlug = decodeURIComponent(params.authorSlug);
  const [dict, author] = await Promise.all([
    getDictionary(locale),
    getBlogAuthor(authorSlug),
  ]);
  if (!author) notFound();
  const { name, description } = localizedAuthor(author, locale);

  // 12 posts a page (vande-0612 #046 C15).
  const page = pageFromQuery(searchParams?.page);
  const { blogs, totalPages } = await authorPage(authorSlug, locale, page);
  if (page > totalPages) notFound();

  return (
    <main role="main">
      <BlogCategoryNav lang={locale} />
      <div className="bg-primary">
        <Breadcrumb
          items={[{ label: "Blog", href: `/${locale}/blog/` }, { label: name }]}
          lang={locale}
        />
      </div>
      {/* The same width as the blog home (vande-0612 #046 C15). */}
      <div className="mx-4 sm:mx-auto">
      <div className="container mx-auto py-12">
        <header className="mb-12 flex flex-col items-center gap-4 text-center">
          {author.avatar ? (
            <img
              src={author.avatar}
              alt={name}
              className="h-24 w-24 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-tertiary text-3xl">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <h1 className="text-[1.625rem] sm:text-[2rem] font-medium">{name}</h1>
          {description && <p className="body-md max-w-2xl text-secondary">{description}</p>}
        </header>
        {blogs.length === 0 ? (
          <p className="body-md text-secondary">
            {locale === "vi" ? "Chưa có bài viết nào." : "No articles found."}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-2 lg:grid-cols-3">
            {blogs.map((blog) => <BlogCard key={blog.id} blog={blog} lang={locale} />)}
          </div>
        )}
        <BlogPagination page={page} totalPages={totalPages} basePath={authorPath(locale, authorSlug)} lang={locale} />
      </div>
      </div>
      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
