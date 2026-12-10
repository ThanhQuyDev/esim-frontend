import { getLocalCarriers } from "./api";
import {
  localCarrierSlug,
  type LocalCarrierSlugs,
} from "@/components/layout/sections/local-esim/local-carrier-search";

/**
 * The domestic eSIM carrier page lives at `/esim-itel` (`/en/esim-itel`), next
 * to the country and region pages, with no `/esim-noi-dia` in front
 * (vande-0411 #072). `app/[locale]/[slug]` serves it.
 */

/** `itel` → `esim-itel`. */
export function carrierPageSlug(carrier: string): string {
  return `esim-${carrier}`;
}

/**
 * Public path of a carrier's page in one language: the slug set on its local
 * destination when it has one (vande-0612 #018).
 */
export function carrierPagePath(lang: string, carrier: string, page?: LocalCarrierSlugs): string {
  const slug = localCarrierSlug(lang, carrier, page);
  return lang === "vi" ? `/${slug}` : `/${lang}/${slug}`;
}

/**
 * The carrier a page slug addresses: its local destination's slugs, in either
 * language, or the old `esim-<carrier>` (kept so links already out there
 * still arrive; the page then moves them to its own address).
 */
export async function resolveDomesticCarrier(slug: string): Promise<string | null> {
  const carriers = await getLocalCarriers();
  const own = carriers.find((c) =>
    [c.destination?.slug, c.destination?.slugVi].some((s) => s && s.trim() === slug),
  );
  if (own) return own.provider;
  if (!slug.startsWith("esim-")) return null;
  return carriers.find((c) => carrierPageSlug(c.provider) === slug)?.provider ?? null;
}

/** The URLs a carrier page answers to in the CMS (SEO, FAQ), its own first. */
export function carrierCmsKeys(lang: string, carrier: string, page?: LocalCarrierSlugs): string[] {
  const prefix = lang === "vi" ? "" : `/${lang}`;
  return [
    ...Array.from(new Set([carrierPagePath(lang, carrier, page), carrierPagePath(lang, carrier)])),
    // Records written before the move.
    `${prefix}/esim-noi-dia/${carrier}`,
    // The one record shared by every carrier, like /destination and /region.
    `${prefix}/esim-noi-dia`,
  ];
}
