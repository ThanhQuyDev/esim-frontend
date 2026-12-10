import { HelpCenterContent } from "@/components/layout/sections/help-center";
import { FooterSection } from "@/components/layout/sections/footer";
import { getCmsSeoUrlForPage } from "@/lib/cms-seo-url";
import { getDictionary } from "@/lib/dictionaries";
import { fetchHelpCenterArticles } from "@/lib/api";
import { getSeoMetadata } from "@/lib/seo";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n-config";

export async function generateMetadata() {
  const locale = (await getLocale()) as Locale;
  const dict = await getDictionary(locale);
  return getSeoMetadata(getCmsSeoUrlForPage("/help-center", locale), {
    title: dict.metadata.title,
    description: dict.metadata.description,
  });
}

export default async function HelpCenterPage() {
  const locale = (await getLocale()) as Locale;
  const [dict, helpCenterRes] = await Promise.all([
    getDictionary(locale),
    fetchHelpCenterArticles(locale),
  ]);

  return (
    // The page's one <main>, as on every other page (vande-0612 #043).
    <main role="main">
      <HelpCenterContent lang={locale} initialArticles={helpCenterRes.data} />
      <FooterSection dict={dict.footer} lang={locale} />
    </main>
  );
}
