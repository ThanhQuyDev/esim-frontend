import type { MetadataRoute } from "next";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://esim.vn";

/**
 * robots.txt, word for word as the file on Drive (vande-0612 #041):
 *
 *   User-agent: *
 *   Allow: /api/v1/destinations
 *   Allow: /api/v1/regions
 *   Disallow: /api/
 *
 *   Sitemap: https://esim.vn/sitemap.xml
 *
 * The cart, checkout and profile pages are no longer blocked here: they say
 * noindex themselves, which a crawler can only read if it may fetch them.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/api/v1/destinations", "/api/v1/regions"],
        disallow: "/api/",
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
