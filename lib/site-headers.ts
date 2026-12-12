/**
 * The catalogue API answers our own sites only (13/12/2026). A browser says
 * where it is by itself; this server has to say so. Nothing is added in the
 * browser, where a custom header would cost a CORS preflight per request.
 */
export function siteHeaders(purpose: "1" | "sitemap" = "1"): Record<string, string> {
  return typeof window === "undefined" ? { "x-esim-web": purpose } : {};
}
