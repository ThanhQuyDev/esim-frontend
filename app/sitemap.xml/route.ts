import { getPathname } from "@/i18n/navigation";
import {
  getBlogs,
  getDestinations,
  getLocalCarriers,
  getRegions,
  fetchHelpCenterArticles,
} from "@/lib/api";
import { createHash } from "crypto";
import {
  blogHubPages,
  buildSitemap,
  latestLastModified,
  renderSitemapXml,
  type SitemapSources,
} from "@/lib/sitemap-entries";
import { categorySlug } from "@/components/layout/sections/blog-page/blog-detail-helpers";
import { LEGAL_POLICIES } from "@/components/layout/sections/legal";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://esim.vn";

/** Regenerate daily; the catalogue does not change by the minute. */
export const revalidate = 86_400;

/** Enough to cover the catalogue; the APIs cap their own page sizes anyway. */
const CATALOGUE_LIMIT = 1000;
const CONTENT_LIMIT = 500;

/**
 * The sitemap has to be published even when an upstream call fails: an empty
 * section is a smaller problem than a 500 where the sitemap should be.
 */
async function safely<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch {
    return fallback;
  }
}

/**
 * /sitemap.xml, written by hand rather than through `app/sitemap.ts` so it can
 * match the reference file (common-issue #004): a comment header per group and
 * one `<url>` per language with `x-default`, which the metadata route cannot
 * produce. ETag / Last-Modified let a crawler skip an unchanged sitemap with a
 * 304 (vande-0612 #041).
 */
export async function GET(request: Request): Promise<Response> {
  const [destinations, regions, blogs, helpArticles, carriers] = await Promise.all([
    safely(() => getDestinations({ limit: CATALOGUE_LIMIT, sitemap: true }).then((r) => r.data), []),
    safely(() => getRegions({ limit: CATALOGUE_LIMIT, sitemap: true }).then((r) => r.data), []),
    safely(() => getBlogs({ limit: CONTENT_LIMIT }).then((r) => r.data), []),
    safely(() => fetchHelpCenterArticles().then((r) => r.data), []),
    safely(() => getLocalCarriers(), []),
  ]);

  const sources: SitemapSources = {
    destinations,
    regions,
    blogs,
    helpArticles,
    carriers,
    legalPolicies: LEGAL_POLICIES,
    blogHubs: blogHubPages(blogs, categorySlug),
  };

  const entries = buildSitemap(sources, {
    baseUrl,
    // next-intl owns the localized path for every route key, dynamic ones
    // included — so `/blog/x` becomes `/en/blog/x`.
    path: (locale, key, params) => {
      try {
        const href = params
          ? ({ pathname: key, params } as never)
          : (key as never);
        return getPathname({ locale, href });
      } catch {
        // An unknown key must not take the whole sitemap down.
        return null;
      }
    },
    lastModified: new Date(),
  });

  const xml = renderSitemapXml(entries);
  const etag = `"${createHash("sha1").update(xml).digest("hex")}"`;
  const latest = latestLastModified(entries);
  const headers: Record<string, string> = {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600, s-maxage=86400",
    ETag: etag,
    ...(latest ? { "Last-Modified": latest.toUTCString() } : {}),
  };
  const ifNoneMatch = request.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch.split(",").some((tag) => tag.trim() === etag)) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(xml, { headers });
}
