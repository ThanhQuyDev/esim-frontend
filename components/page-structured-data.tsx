import { headers } from 'next/headers';
import { resolveCmsSeoLookupPath } from '@/lib/cms-seo-url';
import {
  fetchSeoConfigByUrl,
  getBlogAuthor,
  getBlogBySlug,
  getBlogsByAuthor,
  getDestinationBySlug,
  getLocalPlansByCarrier,
  getRegionBySlug,
  getPlansByDestinationSlug,
  getPlansByRegionSlug
} from '@/lib/api';
import {
  buildItemPageSchema,
  buildWebSiteSchema
} from '@/lib/site-schema';
import { buildArticleSchema } from '@/lib/article-schema';
import { authorSlugFromPath, buildAuthorPageSchema } from '@/lib/author-schema';
import { buildSeoTemplateVars } from '@/lib/seo-vars';
import { resolveDomesticCarrier } from '@/lib/domestic-url';
import { getCarrierMeta } from '@/components/layout/sections/local-esim/carrier-meta';
import { buildProductSchema, hasProductSchema } from '@/lib/product-schema';
import { getUsdVndRate } from '@/lib/exchange-rate';
import { StructuredData } from '@/components/structured-data';
import { resolveGraphPage } from '@/lib/schema-graph/page-kind';
import { productPageGraph } from '@/lib/schema-graph/product-page';
import { staticPageGraph } from '@/lib/schema-graph/static-page';
import { contentPageGraph } from '@/lib/schema-graph/content-pages';
import { jsonLdText } from '@/lib/schema-graph/product';

/**
 * Normalize a path for exact comparison: strip query/hash, collapse duplicate
 * slashes, and drop a trailing slash (except root).
 */
function normalizePath(path: string): string {
  let p = path.split('?')[0].split('#')[0].replace(/\/+/g, '/');
  if (p.length > 1 && p.endsWith('/')) p = p.replace(/\/+$/, '');
  return p || '/';
}

/**
 * Resolve a slug to determine whether it is a destination or a region.
 * Returns `"destination"`, `"region"`, or `null`.
 */
interface ResolvedEntity {
  type: 'destination' | 'region' | 'domestic';
  /** Set on a domestic carrier page (vande-0411 #072). */
  carrier?: string;
  name: string;
  description: string | null;
  image: string | null;
}

async function resolveEntity(
  slug: string,
  lang: string,
): Promise<ResolvedEntity | null> {
  const destination = await getDestinationBySlug(slug, lang);
  if (destination) {
    return {
      type: 'destination',
      name:
        (lang === 'vi' ? destination.titleVi : destination.title) ||
        destination.name,
      description:
        (lang === 'vi' ? destination.descriptionVi : destination.description) ??
        null,
      image: destination.avatarUrl ?? destination.flagUrl ?? null,
    };
  }

  const region = await getRegionBySlug(slug, lang);
  if (region) {
    return {
      type: 'region',
      name: (lang === 'vi' ? region.titleVi : region.title) || region.name,
      description:
        (lang === 'vi' ? region.descriptionVi : region.description) ?? null,
      image: region.avatarUrl ?? region.iconUrl ?? null,
    };
  }

  const carrier = await resolveDomesticCarrier(slug);
  if (carrier) {
    return {
      type: 'domestic',
      carrier,
      name: getCarrierMeta(carrier).label,
      description: null,
      image: null,
    };
  }

  return null;
}

/** The plans of the resolved entity — both the SEO variables and the Product
 *  schema are built from this one (cached) call. */
async function entityPlans(entity: ResolvedEntity, slug: string, lang: string) {
  if (entity.type === 'domestic') {
    return getLocalPlansByCarrier(entity.carrier ?? '', lang);
  }
  return entity.type === 'destination'
    ? getPlansByDestinationSlug(slug, lang)
    : getPlansByRegionSlug(slug, lang);
}

/**
 * Server component that fetches and renders the structured data (JSON-LD)
 * configured for the *current* page only.
 *
 * Lookup strategy:
 * 1. Homepage: CMS stores `/home` (vi) or `/en/home` (en) but the browser
 *    shows `/` or `/en` → map accordingly.
 * 2. Exact path: try the current normalized path as-is.
 * 3. Slug-page fallback: for destination/region detail pages that have no
 *    dedicated SEO config, fall back to `/destination` or `/region` (with
 *    locale prefix for non-vi) based on the resolved entity type.
 */
export async function PageStructuredData({ locale }: { locale: string }) {
  const headersList = await headers();
  const pathname = headersList.get('x-pathname');

  if (!pathname) return null;

  const normalizedPath = normalizePath(pathname);
  const localePrefix = locale !== 'vi' ? `/${locale}` : '';

  const lookupPath = resolveCmsSeoLookupPath(normalizedPath, locale as 'vi' | 'en');

  const seo = await fetchSeoConfigByUrl(lookupPath);

  // Detect single-segment paths that could be destination/region detail pages,
  // e.g. `/japan` (vi) or `/en/japan` (en).
  const pathWithoutLocale = localePrefix
    ? normalizedPath.slice(localePrefix.length) || '/'
    : normalizedPath;
  const segments = pathWithoutLocale.split('/').filter(Boolean);
  const slug = segments.length === 1 ? segments[0] : null;
  const entity = slug ? await resolveEntity(slug, locale) : null;
  const plans = entity && slug ? await entityPlans(entity, slug, locale) : null;
  const vars = entity
    ? buildSeoTemplateVars({
        name: entity.name,
        plans,
        lang: locale,
        rate: await getUsdVndRate()
      })
    : {};

  // ── The CMS-authored block, if this page has one ──────────────────
  let cmsBlock: string | null = null;

  if (seo?.structuredData && normalizePath(seo.url) === normalizePath(lookupPath)) {
    cmsBlock = seo.structuredData;
  } else if (entity) {
    // Slug-page fallback: a destination/region page with no record of its own
    // inherits the shared `/destination` or `/region` schema.
    const fallbackSeo = await fetchSeoConfigByUrl(
      `${localePrefix}/${entity.type === 'domestic' ? 'esim-noi-dia' : entity.type}`,
    );
    cmsBlock = fallbackSeo?.structuredData ?? null;
  }

  // ── A country or region page: one @graph (vande-2011 #046) ─────────
  // Organization, ItemPage, Product with an Offer per plan, breadcrumb and
  // FAQ in one block, as in Drive row 54. A CMS block pasted for the page
  // before is left out when it declares the same things again (two Products,
  // a second FAQ, ratings the spec forbids).
  const graphPage = await resolveGraphPage(locale, normalizedPath);
  const graph = !graphPage
    ? null
    : graphPage.kind === 'static'
      ? await staticPageGraph(graphPage.key, locale, normalizedPath).catch(() => null)
      : graphPage.kind === 'content'
        ? await contentPageGraph(graphPage.page, locale, normalizedPath).catch(() => null)
        : await productPageGraph(graphPage, locale, normalizedPath).catch(() => null);
  if (graph && cmsBlock && /"@type"\s*:\s*"(Product|ItemPage|FAQPage|BreadcrumbList|AggregateRating|Review)"/.test(cmsBlock)) {
    cmsBlock = null;
  }

  // ── Site-level markup that was missing entirely (#076) ──────────────
  // Homepage: who the site is and what it sells. Product pages: that the page is
  // about one item. Blog posts: the article and who wrote it.
  const isHomepage = normalizedPath === (localePrefix || '/');

  // No generated `Service` any more: the SEO team writes its own in the CMS
  // (vande-2011 #046).
  const siteSchemas: Record<string, unknown>[] = isHomepage
    ? [buildWebSiteSchema(locale)]
    : [];

  if (entity && !graph) {
    siteSchemas.push(
      buildItemPageSchema({
        path: normalizedPath,
        name: entity.name,
        description: entity.description,
        lang: locale
      })
    );
  }

  // A `/blog/<slug>` path is a post only when there is a post under that slug —
  // the same route also serves category listings, which are not articles.
  const blogSlug = blogSlugFromPath(pathWithoutLocale);
  const blog = blogSlug && !graph ? await getBlogBySlug(blogSlug, locale) : null;
  if (blog) {
    siteSchemas.push(
      buildArticleSchema({ blog, path: normalizedPath, lang: locale })
    );
  }

  // An author page: who the author is, and what they wrote (#050, test round 4).
  const authorSlug = graph ? null : authorSlugFromPath(pathWithoutLocale);
  if (authorSlug) {
    const author = await getBlogAuthor(authorSlug).catch(() => null);
    if (author) {
      const blogs = await getBlogsByAuthor(authorSlug, { lang: locale, limit: 20 })
        .then((res) => res.data.filter((b) => b.isPublished))
        .catch(() => []);
      siteSchemas.push(
        buildAuthorPageSchema({ author, blogs, path: normalizedPath, lang: locale })
      );
    }
  }

  // ── Product + Offer, generated from the plans actually on sale (#051) ──
  // Skipped when the CMS block already declares a Product: two Products on one
  // page make Google pick between them arbitrarily.
  const productSchema =
    entity && !graph && !hasProductSchema(cmsBlock)
      ? buildProductSchema({
          name:
            locale === 'vi' ? `eSIM ${entity.name}` : `${entity.name} eSIM`,
          url: normalizedPath,
          description: entity.description,
          image: entity.image,
          plans,
          lang: locale
        })
      : null;

  if (!cmsBlock && !productSchema && !graph && siteSchemas.length === 0) return null;

  return (
    <>
      {/* Variables are handed to StructuredData rather than applied here, so
          they reach JSON-LD only — a pasted gtag snippet must be left
          byte-for-byte, template literals included. */}
      {graph && (
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }}
        />
      )}
      {cmsBlock && <StructuredData data={cmsBlock} vars={vars} />}
      {productSchema && (
        <script
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
        />
      )}
      {siteSchemas.map((schema, index) => (
        <script
          key={index}
          type='application/ld+json'
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
    </>
  );
}

/**
 * The slug of a blog post path, or null when the path is not a post URL.
 *
 * `/blog/<slug>` only; the nested `/blog/<category>/<parent>` listings and the
 * blog index are not articles.
 */
function blogSlugFromPath(pathWithoutLocale: string): string | null {
  const segments = pathWithoutLocale.split('/').filter(Boolean);
  if (segments.length !== 2 || segments[0] !== 'blog') return null;
  const slug = decodeURIComponent(segments[1]);
  // `/blog/search` and the author pages are routes, not posts.
  if (slug === 'search' || slug === 'author' || slug === 'tac-gia') return null;
  return slug;
}
