import { BlogPageContent } from "@/components/layout/sections/blog-page";
import { FooterSection } from "@/components/layout/sections/footer";
import { getBlogCategories } from "@/lib/api";
import { blogIndexListing } from "@/lib/blog-listing-server";
import { getCmsSeoUrlForPage } from "@/lib/cms-seo-url";
import { getDictionary } from "@/lib/dictionaries";
import { getSeoMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n-config";

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const dict = await getDictionary(locale);
  return getSeoMetadata(getCmsSeoUrlForPage("/blog", locale), {
    title: dict.metadata.title,
    description: dict.metadata.description,
  });
}

export default async function BlogPage() {
  const locale = (await getLocale()) as Locale;
  const [dict, blogs, categories] = await Promise.all([
    getDictionary(locale),
    blogIndexListing(locale),
    getBlogCategories(locale),
  ]);


  return (
    <main role="main">
      <BlogPageContent
        lang={locale}
        initialBlogs={blogs}
        initialCategories={categories}
      />
      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
