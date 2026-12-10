/**
 * Where an author's page lives (vande-0612 #039): /blog/tac-gia/<slug> in
 * Vietnamese, /en/blog/author/<slug> in English. The Vietnamese page used to
 * sit at /blog/author/<slug>; the middleware sends that address on (301).
 */
export const AUTHOR_SEGMENT = { vi: "tac-gia", en: "author" } as const;

function segment(lang: string): string {
  return lang === "vi" ? AUTHOR_SEGMENT.vi : AUTHOR_SEGMENT.en;
}

/** `/blog/tac-gia/<slug>` or `/blog/author/<slug>`, without the locale prefix. */
export function authorSubPath(lang: string, slug: string): string {
  return `/blog/${segment(lang)}/${slug}`;
}

/** The public path, with `/en` for English. */
export function authorPath(lang: string, slug: string): string {
  return `${lang === "vi" ? "" : `/${lang}`}${authorSubPath(lang, slug)}`;
}

/** True for a path (no locale prefix) that is an author page in `lang`. */
export function isAuthorSubPath(path: string, lang = "vi"): boolean {
  return path.startsWith(`/blog/${segment(lang)}/`);
}
