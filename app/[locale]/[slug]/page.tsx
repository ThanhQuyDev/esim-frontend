import {
  DomesticCarrierPage,
  domesticCarrierMetadata,
} from "@/components/layout/sections/local-esim/domestic-carrier-page";
import { resolveDomesticCarrier } from "@/lib/domestic-url";
import { localCarrierSlug } from "@/components/layout/sections/local-esim/local-carrier-search";
import { sellable } from "@/lib/sellable";
import { notFound, permanentRedirect } from "next/navigation";
import {
  getDestinationBySlug,
  getLocalCarriers,
  getRegionBySlug,
  getWhyChooseUs,
  getDestinations,
  getRegions,
  getPlansByDestinationSlug,
  getPublicCoupons,
  getPlansByRegionSlug,
} from "@/lib/api";
import { localizedSlug } from "@/lib/slug";
import {
  findRegionGroupBySlug,
  groupRegions,
  type RegionGroup,
} from "@/lib/region-groups";
import { CountryDesign, RegionDesign } from "@/components/layout/sections/region-group/region-design";
import { faqCandidateUrls } from "@/lib/faq-urls";
import { RegionSuggestions } from "@/components/layout/sections/destination/region-suggestions";
import {
  LocalEsimForCountry,
  localEsimsOf,
} from "@/components/layout/sections/destination/local-esim-for-country";
import { buildRegionSuggestions } from "@/lib/region-suggestions";
import { buildHowItWorksDict } from "@/lib/how-it-works";
import { buildSeoTemplateVars } from "@/lib/seo-vars";
import {
  prepareWhyChooseUs,
  whyChooseUsCount,
  WHY_CHOOSE_US_POOL_SIZE,
} from "@/lib/why-choose-us";
import { getUsdVndRate } from "@/lib/exchange-rate";
import { getSeoMetadata } from "@/lib/seo";
import { getDictionary } from "@/lib/dictionaries";
import { getLocale } from "next-intl/server";
import { DestinationPlans } from "@/components/layout/sections/destination";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import {
  LazyDownloadAppSection,
  LazyEsimComparison,
  LazyFAQSection,
  LazyFeaturesSection,
  LazyFooterSection,
  LazyHowItWorksSection,
  LazyReferFriendBanner,
  LazyTestimonialsSection,
} from "@/components/layout/sections/destination/lazy-below-fold-sections";
import type { Locale } from "@/lib/i18n-config";
import type { Metadata } from "next";
import type { Destination, Region } from "@/lib/api";
import { PartnerBar } from "@/components/layout/sections/partner-bar";
import { EntityNotice } from "@/components/layout/sections/destination/entity-notice";
import { entityNoticeHtml, firstEntityNoticeHtml } from "@/lib/entity-notice";

function pickLocalizedName(
  entity: { name: string; title?: string | null; titleVi?: string | null },
  lang: Locale
): string {
  if (lang === "vi") {
    return entity.titleVi || entity.title || entity.name;
  }
  return entity.title || entity.titleVi || entity.name;
}

/**
 * Attempt to resolve a slug to a Destination or Region.
 * Tries Destination first, then Region. Returns null if neither matches.
 */
async function resolveEntity(
  slug: string,
  lang: string
): Promise<
  | { type: "destination"; data: Destination }
  | { type: "region"; data: Region }
  | null
> {
  const destination = await getDestinationBySlug(slug, lang);
  // A local destination is a domestic carrier's page, not a country's
  // (vande-1411 #025); its slug falls through to the carrier.
  if (destination && (destination as { esimType?: string }).esimType !== "local") {
    return { type: "destination", data: destination };
  }

  const region = await getRegionBySlug(slug, lang);
  if (region && (region as { esimType?: string }).esimType !== "local") {
    return { type: "region", data: region };
  }

  return null;
}

/**
 * Regions that share a name but cover a different number of countries are
 * listed once, under a group slug (`esim-chau-a`). Resolve that slug — and
 * also a variant's own slug, so a variant page can offer its siblings.
 *
 * Returns null when the backend is unreachable: the caller then behaves
 * exactly as before this grouping existed.
 */
async function resolveRegionGroup(
  slug: string,
  locale: Locale
): Promise<RegionGroup | null> {
  try {
    const regions = await getRegions({ limit: 500 });
    // Packs switched off or with no plan are not offered (vande-1411 #031).
    const group = findRegionGroupBySlug(regions.data.filter(sellable), slug, locale);
    // The list stops at 200 rows, so a parent's packs can be missing from it:
    // "Asia (Châu Á)" showed 25 scopes of its 28 (vande-1411 #030). Fetch the
    // whole group by its parent.
    let parentId = group?.key.startsWith("p") ? Number(group.key.slice(1)) : NaN;
    if (!Number.isFinite(parentId)) {
      const region = await getRegionBySlug(slug, locale);
      if (region?.isParent) parentId = Number(region.id);
      else if (region?.parentId) parentId = Number(region.parentId);
    }
    if (!Number.isFinite(parentId)) return group;
    const packs = await getRegions({
      limit: 200,
      filters: JSON.stringify({ parentIds: [parentId] }),
    });
    const parentSlug =
      regions.data.find((r) => Number(r.id) === parentId) ??
      packs.data.find((r) => r.parent)?.parent ??
      null;
    const parent =
      regions.data.find((r) => Number(r.id) === parentId) ??
      (parentSlug ? await getRegionBySlug(localizedSlug(parentSlug as Region, locale), locale) : null);
    // A parent with no plan of its own is no scope to pick; its packs that
    // sell are (vande-1411 #031).
    const whole = [...(parent ? [parent] : []), ...packs.data].filter(sellable);
    return (
      groupRegions(whole, locale).find(
        (g) => g.slug === slug || g.members.some((m) => localizedSlug(m, locale) === slug)
      ) ?? group
    );
  } catch {
    return null;
  }
}

/** The slug of a region's parent in this language (vande-1411 #028). */
async function parentRegionSlug(parentId: number, locale: Locale): Promise<string | null> {
  try {
    const regions = await getRegions({ limit: 500 });
    const parent = regions.data.find((r) => Number(r.id) === Number(parentId));
    return parent && !parent.parentId ? localizedSlug(parent, locale) || null : null;
  } catch {
    return null;
  }
}

/**
 * Each pack of a region group with its full record. The region list carries no
 * `destinations`, so a tab other than the one first opened lost its list of
 * covered countries (v3 #003). Groups are 2–4 packs and the lookups are cached
 * like the page's own, so this is a handful of fetches at build/revalidate time.
 */
async function withCountryLists(
  members: Region[],
  locale: Locale,
  known?: Region
): Promise<Region[]> {
  return Promise.all(
    members.map(async (member) => {
      // The detail record has the country list but not the list entry's
      // "from" price, which the coverage step shows (#067): keep both.
      const keep = (full: Region) => ({
        ...full,
        fromPrice: full.fromPrice ?? member.fromPrice,
        destinationCount: full.destinationCount ?? member.destinationCount,
        // Add-on or top-up pack, known only to the list entry (vande-2011 #019).
        packKind: full.packKind ?? member.packKind ?? null,
      });
      if (known && member.id === known.id) return keep(known);
      const full = await getRegionBySlug(
        localizedSlug(member, locale) || member.slug,
        locale
      );
      return full ? keep(full) : member;
    })
  );
}

/**
 * These pages are statically generated, so their SEO lookup has to be cached
 * (an uncached one made every destination page answer 500). A CMS edit reaches
 * them within this window.
 */
const SEO_REVALIDATE_SECONDS = 60;

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const dict = await getDictionary(locale);
  const entity = await resolveEntity(params.slug, locale);

  if (!entity) {
    const carrier = await resolveDomesticCarrier(params.slug);
    if (carrier) {
      return domesticCarrierMetadata(carrier, locale, SEO_REVALIDATE_SECONDS);
    }
    // Group landing page (`/esim-chau-a`): no record of its own, so build the
    // metadata from the group label and the generic region SEO config.
    const group = await resolveRegionGroup(params.slug, locale);
    if (group && group.slug === params.slug) {
      return getSeoMetadata(
        [
          localizedPath(params.slug, locale),
          locale === "vi" ? "/region" : "/en/region",
        ],
        {
          title: dict.destinationPage.title.replace("{destination}", group.label),
          description: dict.destinationPage.subtitle.replace(
            "{destination}",
            group.label
          ),
        },
        { name: group.label },
        { revalidate: SEO_REVALIDATE_SECONDS }
      );
    }
    return { title: dict.destinationPage?.notFound ?? "Not Found" };
  }

  const localizedName = pickLocalizedName(entity.data, locale);
  const fallbackTitle = dict.destinationPage.title.replace(
    "{destination}",
    localizedName
  );
  const fallbackDescription = dict.destinationPage.subtitle.replace(
    "{destination}",
    localizedName
  );

  // The exact SEO config must be looked up with the locale-aware public path.
  // Without `/en`, English destination/region pages queried the Vietnamese
  // `/${slug}` record first, so title/description/keywords were Vietnamese
  // while structured data (which uses the request pathname) stayed English.
  const exactSeoSlug = localizedPath(params.slug, locale);
  const genericSlug = entity.type === "destination"
    ? (locale === "vi" ? "/destination" : "/en/destination")
    : (locale === "vi" ? "/region" : "/en/region");
  const seoSlugs = [exactSeoSlug, genericSlug];

  // Price / lineup variables, so a CMS record can read "eSIM ${name} từ
  // ${fromPrice}" and stay correct as prices move (#047). The plans call is the
  // same cached one the page body makes.
  const seoVars = buildSeoTemplateVars({
    name: localizedName,
    plans:
      entity.type === "destination"
        ? await getPlansByDestinationSlug(params.slug, locale)
        : await getPlansByRegionSlug(params.slug, locale),
    lang: locale,
    // English copy quotes USD, converted at the live rate (#050).
    rate: await getUsdVndRate(),
  });

  const canonicalPath = localizedPath(
    localizedSlug(entity.data, locale),
    locale
  );

  const metadata = await getSeoMetadata(
    seoSlugs,
    { title: fallbackTitle, description: fallbackDescription },
    seoVars,
    {
      locale,
      url: canonicalPath,
      revalidate: SEO_REVALIDATE_SECONDS,
      // The official photo once one is uploaded; never the default picture
      // the page shows without one (vande-0411 #070).
      image: entity.data.avatarUrl,
    }
  );

  // SEO: canonical points at this locale's canonical slug; hreflang lists the
  // slug variant for each locale (vi → slugVi || slug, en → slug).
  const viSlug = localizedSlug(entity.data, "vi");
  const enSlug = localizedSlug(entity.data, "en");
  metadata.alternates = {
    canonical: canonicalPath,
    languages: {
      vi: localizedPath(viSlug, "vi"),
      en: localizedPath(enSlug, "en"),
      // The Vietnamese page for anyone else (vande-2011 #045: missing on 530
      // destination and region pages).
      "x-default": localizedPath(viSlug, "vi"),
    },
  };

  return metadata;
}

/**
 * Build the public path for an entity's canonical slug in a given locale.
 * vi (default locale) has no prefix; en is prefixed with `/en`.
 */
function localizedPath(slug: string, locale: Locale): string {
  return locale === "vi" ? `/${slug}` : `/${locale}/${slug}`;
}

/**
 * Build static params at build time for all destinations and regions
 * across all locales. This enables SSG for every entity page.
 * Each locale uses its own canonical slug (vi → slugVi || slug, en → slug).
 */
export async function generateStaticParams() {
  const params: { locale: string; slug: string }[] = [];

  try {
    const [destRes, regionRes, carriers] = await Promise.all([
      getDestinations({ limit: 500 }),
      getRegions({ limit: 500 }),
      getLocalCarriers(),
    ]);

    for (const locale of ["en", "vi"] as const) {
      for (const dest of destRes.data) {
        const slug = localizedSlug(dest, locale);
        if (slug) {
          params.push({ locale, slug });
        }
      }
      for (const region of regionRes.data) {
        const slug = localizedSlug(region, locale);
        if (slug) {
          params.push({ locale, slug });
        }
      }
      for (const carrier of carriers) {
        // The slug set on its local destination (vande-0612 #018).
        const slug = localCarrierSlug(locale, carrier.provider, carrier.destination);
        if (!params.some((p) => p.locale === locale && p.slug === slug)) {
          params.push({ locale, slug });
        }
      }
      // Landing pages for same-named region groups (`esim-chau-a`). Only
      // multi-variant groups get one; single regions already have their own.
      for (const group of groupRegions(regionRes.data, locale)) {
        if (
          group.members.length > 1 &&
          group.slug &&
          !params.some((p) => p.locale === locale && p.slug === group.slug)
        ) {
          params.push({ locale, slug: group.slug });
        }
      }
    }
  } catch {
    // Fallback: empty params means ISR at runtime
  }

  return params;
}

export default async function UnifiedSlugPage({
  params,
}: {
  params: { slug: string };
}) {
  const locale = (await getLocale()) as Locale;
  const [dict, entity] = await Promise.all([
    getDictionary(locale),
    resolveEntity(params.slug, locale),
  ]);

  if (!entity) {
    // A country or region of that name would win (vande-0411 #072).
    const carrier = await resolveDomesticCarrier(params.slug);
    if (carrier) {
      return <DomesticCarrierPage carrier={carrier} locale={locale} slug={params.slug} />;
    }
    const group = await resolveRegionGroup(params.slug, locale);
    if (group && group.slug === params.slug) {
      const groupFaqSlugs = faqCandidateUrls({
        pathname: localizedPath(params.slug, locale),
        locale,
        entityType: "region",
      });
      const groupMembers = await withCountryLists(group.members, locale);
      return (
        <div>
          {/* The design brings its own <main>: a second one around it was invalid (vande-0612 #043). */}
          {/* Every pack of the group on one page, as in the final design
              (#067): the coverage step swaps the plans in place, so the URL
              stays `/esim-chau-a` (#004). The design draws its own breadcrumb
              and the page's h1. */}
          {/* The admin's note on the region (doitac-1410 #078) goes in the
              design's own note bar, under the breadcrumb and in place of its
              sample copy (vande #051), as on the country pages. */}
          <RegionDesign
            members={groupMembers}
            label={group.label}
            lang={locale}
            noticeHtml={firstEntityNoticeHtml(group.members, locale)}
            initialCoupons={await getPublicCoupons()}
          />
          <div className="max-w-[1168px] mx-auto px-4 sm:px-0">
            <LazyEsimComparison dict={dict.whatIsEsimPage.comparison} />
            {/* "Họ nói về chúng tôi" centred, as on the reference picture (vande #031). */}
            <PartnerBar dict={dict.partnerBar} centered />
          </div>
          {/* Full width, so its grey background reaches both edges (vande #031). */}
          <LazyTestimonialsSection dict={dict.testimonials} />
          <div className="max-w-[1168px] mx-auto px-4 sm:px-0">
            <LazyDownloadAppSection dict={dict.downloadApp} />
            <LazyFAQSection
              dict={dict.faq}
              lang={locale}
              url={groupFaqSlugs[0]}
              urls={groupFaqSlugs}
              templateVars={{ name: group.label }}
            />
            <LazyReferFriendBanner dict={dict.referFriend} lang={locale} />
            <LazyFooterSection dict={dict.footer} lang={locale} />
          </div>
        </div>
      );
    }
    notFound();
  }

  // SEO: enforce the locale's canonical slug. If the visitor reached this page
  // via the other locale's slug (e.g. VI user on `/esim-thailand`), 308-redirect
  // to the canonical slug for this locale to avoid duplicate content.
  const canonicalSlug = localizedSlug(entity.data, locale);
  if (canonicalSlug && canonicalSlug !== params.slug) {
    permanentRedirect(localizedPath(canonicalSlug, locale));
  }

  // A pack under a parent region is sold on the parent's page: its own link
  // moves there for good (vande-1411 #028). A parent has no parent, so this
  // never loops; a standalone region and a parent stay where they are.
  if (entity.type === "region" && entity.data.parentId) {
    const parentSlug = await parentRegionSlug(entity.data.parentId, locale);
    if (parentSlug && parentSlug !== params.slug) {
      permanentRedirect(localizedPath(parentSlug, locale));
    }
  }

  const localizedName = pickLocalizedName(entity.data, locale);

  if (entity.type === "destination") {
    // Same candidates, in the same priority, as the FAQPage schema in <head>:
    // the page's own FAQs under any of its slugs, then the blanket ones (#019).
    const faqSlugs = faqCandidateUrls({
      pathname: localizedPath(params.slug, locale),
      locale,
      entityType: "destination",
      entitySlugs: [entity.data.slugVi, entity.data.slug],
    });
    const destination = entity.data;
    // The whole pool, so the draw below has something to draw from: the
    // default limit of 6 meant a seventh reason was never shown (#087).
    const whyChooseUsRes = await getWhyChooseUs({
      lang: locale,
      type: "quoc_gia",
      limit: WHY_CHOOSE_US_POOL_SIZE,
    });
    // Copy can read "eSIM ${name} chỉ từ ${fromPrice}"; the page shows a
    // random handful of the reasons written for country pages (#087), drawn in
    // the browser because this page is prerendered (#042).
    const whyChooseUsItems = prepareWhyChooseUs(
      whyChooseUsRes.data,
      buildSeoTemplateVars({
        name: localizedName,
        plans: await getPlansByDestinationSlug(params.slug, locale),
        lang: locale,
        rate: await getUsdVndRate(),
      })
    );
    // Regional / global packs that cover this country (#043). A failure here
    // must not take the country page down, so it degrades to no suggestions.
    const regionSuggestions = await getRegions({ limit: 500 })
      .then((res) => buildRegionSuggestions(destination, res.data, locale))
      .catch(() => []);
    // The usage steps describe THIS country's plan lineup (#044).
    const howItWorks = buildHowItWorksDict(dict.howItWorks, {
      name: localizedName,
      plans: await getPlansByDestinationSlug(params.slug, locale),
      lang: locale,
    });

    // The country design (vande #032) — the region page's design with the
    // country as its one pack. Vietnam too since vande-2011 #032: its v51
    // design draws our own Viettel stock as the "eSIM du lịch chính hãng"
    // block (spec A4).
    const useCountryDesign = true;

    return (
      <div>
        {/* The design brings its own <main>: a second one around it was invalid (vande-0612 #043). */}
        {!useCountryDesign && (
          <Breadcrumb
            items={[
              {
                label: dict.breadcrumb.destinations,
                href: (locale === "vi" ? '/diem-den' : `/${locale}/destinations`),
              },
              { label: localizedName },
            ]}
            lang={locale}
          />
        )}
        {/* The admin's note on the destination, at the top (doitac-1410 #078) */}
        {/* On the country design the note sits in the design's own note bar. */}
        {!useCountryDesign && <EntityNotice html={entityNoticeHtml(destination, locale)} className="mb-3" />}
        {useCountryDesign ? (
          <CountryDesign
            destination={destination}
            label={localizedName}
            lang={locale}
            initialPlans={await getPlansByDestinationSlug(params.slug, locale)}
            noticeHtml={entityNoticeHtml(destination, locale)}
            initialCoupons={await getPublicCoupons()}
          />
        ) : (
          <DestinationPlans
            destination={destination}
            slug={params.slug}
            dict={dict.destinationPage}
            lang={locale}
          />
        )}
        <div className="max-w-[1168px] mx-auto">
          {/* Regional / global alternatives — above the usage steps, per #043 */}
          <RegionSuggestions
            items={regionSuggestions}
            countryName={localizedName}
            dict={{
              ...dict.regionSuggestions,
              from: dict.allDestinations.from,
              country: dict.allDestinations.country,
              countries: dict.allDestinations.countries,
            }}
            lang={locale}
          />
          {/* Under "Đi nhiều nước?": the domestic eSIMs of this country (vande-1411 #026). */}
          <LocalEsimForCountry
            carriers={localEsimsOf(await getLocalCarriers(), destination)}
            countryName={localizedName}
            fromLabel={dict.allDestinations.from}
            lang={locale}
          />
          <LazyHowItWorksSection dict={howItWorks} />
          <LazyFeaturesSection
            dict={dict.whyChoose}
            lang={locale}
            features={whyChooseUsItems}
            count={whyChooseUsCount("quoc_gia")}
          />
          <LazyEsimComparison dict={dict.whatIsEsimPage.comparison} />
          {/* "Họ nói về chúng tôi" centred, as on the reference picture (vande #032). */}
          <PartnerBar dict={dict.partnerBar} centered />
        </div>
        {/* Full width, so its grey background reaches both edges (vande #032). */}
        <LazyTestimonialsSection dict={dict.testimonials} />
        <div className="max-w-[1168px] mx-auto">
          <LazyDownloadAppSection dict={dict.downloadApp} />
          <LazyFAQSection
            dict={dict.faq}
            lang={locale}
            url={faqSlugs[0]}
            urls={faqSlugs}
            templateVars={{ name: localizedName }}
          />
          <LazyReferFriendBanner dict={dict.referFriend} lang={locale} />
          <LazyFooterSection dict={dict.footer} lang={locale} />
        </div>
      </div>
    );
  }

  // Region
  const faqSlugs = faqCandidateUrls({
    pathname: localizedPath(params.slug, locale),
    locale,
    entityType: "region",
    entitySlugs: [entity.data.slugVi, entity.data.slug],
  });
  const region = entity.data;
  const whyChooseUsRes = await getWhyChooseUs({
    lang: locale,
    type: "khu_vuc",
    limit: WHY_CHOOSE_US_POOL_SIZE,
  });
  const whyChooseUsItems = prepareWhyChooseUs(
    whyChooseUsRes.data,
    buildSeoTemplateVars({
      name: localizedName,
      plans: await getPlansByRegionSlug(params.slug, locale),
      lang: locale,
      rate: await getUsdVndRate(),
    })
  );
  // The usage steps describe THIS region's plan lineup (#044).
  const howItWorks = buildHowItWorksDict(dict.howItWorks, {
    name: localizedName,
    plans: await getPlansByRegionSlug(params.slug, locale),
    lang: locale,
  });

  // Same-named regions with a different country count are siblings: offer them
  // here too, so landing straight on `/esim-chau-a-13-quoc-gia` still shows the
  // other packs.
  const variantGroup = await resolveRegionGroup(params.slug, locale);

  const regionMembers = variantGroup
    ? await withCountryLists(variantGroup.members, locale, region)
    : [region];
  return (
    <div>
      {/* The design brings its own <main>: a second one around it was invalid (vande-0612 #043). */}
      {/* The final region design (#067). Same-named packs are the coverage
          step, switched in place (#004); the pack being viewed uses the full
          record fetched above rather than its list entry. */}
      {/* The admin's note on the region (doitac-1410 #078) goes in the
          design's own note bar, under the breadcrumb and in place of its sample
          copy (vande #051), as on the country pages. */}
      <RegionDesign
        members={regionMembers}
        label={variantGroup?.label ?? localizedName}
        lang={locale}
        initialSlug={params.slug}
        noticeHtml={entityNoticeHtml(region, locale)}
        initialCoupons={await getPublicCoupons()}
      />
      <div className="max-w-[1168px] mx-auto px-4 sm:px-0">
        <LazyHowItWorksSection dict={howItWorks} />
        <LazyFeaturesSection
          dict={dict.whyChoose}
          lang={locale}
          features={whyChooseUsItems}
          count={whyChooseUsCount("khu_vuc")}
        />
        <LazyEsimComparison dict={dict.whatIsEsimPage.comparison} />
        {/* "Họ nói về chúng tôi" centred, as on the reference picture (vande #031). */}
        <PartnerBar dict={dict.partnerBar} centered />
      </div>
      {/* Full width, so its grey background reaches both edges (vande #031). */}
      <LazyTestimonialsSection dict={dict.testimonials} />
      <div className="max-w-[1168px] mx-auto px-4 sm:px-0">
        <LazyDownloadAppSection dict={dict.downloadApp} />
        <LazyFAQSection
          dict={dict.faq}
          lang={locale}
          url={faqSlugs[0]}
          urls={faqSlugs}
          templateVars={{ name: localizedName }}
        />
        <LazyReferFriendBanner dict={dict.referFriend} lang={locale} />
        <LazyFooterSection dict={dict.footer} lang={locale} />
      </div>
    </div>
  );
}
