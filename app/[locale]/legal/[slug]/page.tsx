import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { getSeoMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { FooterSection } from "@/components/layout/sections/footer";
import {
  LegalPage,
  LEGAL_POLICIES,
  findPolicyBySlug,
} from "@/components/layout/sections/legal";
import { getDictionary } from "@/lib/dictionaries";
import type { Locale } from "@/lib/i18n-config";

export function generateStaticParams() {
  return LEGAL_POLICIES.flatMap((policy) =>
    (["vi", "en"] as const).map((locale) => ({
      locale,
      slug: policy.urlSlug[locale],
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const policy = findPolicyBySlug(decodeURIComponent(params.slug), locale);
  if (!policy) return {};

  const content = policy.content[locale];
  // The SEO row saved for the page, else the policy's own title
  // (vande-0612 #045). Built ahead of time, so the row is re-read every minute.
  const seoUrl = locale === "vi" ? `/phap-ly/${policy.urlSlug.vi}` : `/${locale}/legal/${policy.urlSlug[locale]}`;
  return getSeoMetadata(
    seoUrl,
    { title: `${content.title} — esim.vn`, description: content.title },
    undefined,
    { revalidate: 60 }
  );
}

export default async function LegalPolicyPage({
  params,
}: {
  params: { slug: string };
}) {
  const locale = (await getLocale()) as Locale;
  const slug = decodeURIComponent(params.slug);
  const policy = findPolicyBySlug(slug, locale);

  if (!policy) notFound();

  const dict = await getDictionary(locale);

  return (
    <main role="main">
      <Breadcrumb
        items={[
          {
            label: dict.breadcrumb.legal,
            href: locale === "en" ? "/en/legal" : "/phap-ly",
          },
          { label: policy.navLabel[locale] },
        ]}
        lang={locale}
      />
      <LegalPage policy={policy} locale={locale} />
      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
