import { HeroSection } from "@/components/layout/sections/hero";
import { WhatIsEsim } from "@/components/layout/sections/what-is-esim";
import { DestinationsSection } from "@/components/layout/sections/destinations";
import { FeaturesSection } from "@/components/layout/sections/features";
import { SecurityFeatures } from "@/components/layout/sections/security-features";
import { HowItWorksSection } from "@/components/layout/sections/how-it-works";
import { DownloadAppSection } from "@/components/layout/sections/download-app";
import { TestimonialsSection } from "@/components/layout/sections/testimonials";
import { FAQSection } from "@/components/layout/sections/faq";
import { ReferFriendBanner } from "@/components/layout/sections/refer-friend";
import { FooterSection } from "@/components/layout/sections/footer";
import { getFooters, getHeroBanners, getFaqs, getWhyChooseUs } from "@/lib/api";
import {
  prepareWhyChooseUs,
  whyChooseUsCount,
  WHY_CHOOSE_US_POOL_SIZE,
} from "@/lib/why-choose-us";
import { getCmsSeoUrlForHome } from "@/lib/cms-seo-url";
import { getSeoMetadata } from "@/lib/seo";
import { getDictionary } from "@/lib/dictionaries";
import { getLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n-config";

export async function generateMetadata() {
  const locale = await getLocale();
  const dict = await getDictionary(locale as Locale);
  // The English home's row is "/en/home"; an admin who types "/en" (the
  // address in the browser) gets it too (vande-0612 #045). Not "/" for the
  // Vietnamese one: every page falls back to the "/" row.
  const homeUrl = getCmsSeoUrlForHome(locale as Locale);
  return getSeoMetadata(
    locale === "vi" ? homeUrl : [homeUrl, `/${locale}`],
    { title: dict.metadata.title, description: dict.metadata.description }
  );
}

export default async function Home() {
  const locale = (await getLocale()) as Locale;
  const dict = await getDictionary(locale);
  const homeSlug = getCmsSeoUrlForHome(locale);
  const [heroBanners, footerLinks, faqsRes, whyChooseUsRes] = await Promise.all([
    getHeroBanners({ lang: locale }),
    getFooters({ lang: locale }),
    getFaqs({ lang: locale, urls: [homeSlug] }),
    // The whole pool: the page draws its own handful below (#087).
    getWhyChooseUs({
      lang: locale,
      type: "trang_chu",
      limit: WHY_CHOOSE_US_POOL_SIZE,
    }),
  ]);

  // The homepage is not about one country, so only the copy that needs no
  // country name resolves — anything else keeps its placeholder visible, which
  // is the admin's cue that the reason belongs on a country page instead.
  // The browser draws the random handful (#042).
  const whyChooseUsItems = prepareWhyChooseUs(whyChooseUsRes.data);

  return (
    <main role="main">
      <HeroSection dict={dict.hero} heroBanners={heroBanners} lang={locale} />
      <WhatIsEsim dict={dict.whatIsEsim} lang={locale} />
      <DestinationsSection dict={dict.destinations} lang={locale} />
      <FeaturesSection
        dict={dict.whyChoose}
        lang={locale}
        features={whyChooseUsItems}
        count={whyChooseUsCount("trang_chu")}
      />
      <SecurityFeatures dict={dict.security} lang={locale} />
      <HowItWorksSection dict={dict.howItWorks} />
      <DownloadAppSection dict={dict.downloadApp} />
      <TestimonialsSection dict={dict.testimonials} />
      <FAQSection
        dict={dict.faq}
        lang={locale}
        initialFaqs={faqsRes.data}
        url={homeSlug}
      />
      <ReferFriendBanner dict={dict.referFriend} lang={locale} />
      <FooterSection
        dict={dict.footer}
        footerLinks={footerLinks}
        lang={locale}
      />
    </main>
  );
}
