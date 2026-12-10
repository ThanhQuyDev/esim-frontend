import { authorPath } from "@/lib/blog-author-path";
import { getFooters, pickLocalizedTitle, type Blog, type Plan } from "@/lib/api";
import type { Locale } from "@/lib/i18n-config";

/**
 * A post's date in the reader's language (vande-2011 #016): "20/11/2026" on a
 * Vietnamese page, "Nov 20, 2026" in English. Vietnamese pages printed the
 * English form, Vietnam time either way.
 */
export function formatDate(dateStr: string | null | undefined, lang: string = "vi"): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return "";
  return lang === "en"
    ? date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Ho_Chi_Minh",
      })
    : date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "Asia/Ho_Chi_Minh",
      });
}

/**
 * "" for Vietnamese, "/en" for English: Vietnamese pages carry no prefix, so
 * a link built as `/${lang}/blog/…/` went through two redirects (/vi, then the
 * trailing slash) — vande-0612 #041, sheet "Link qua redirect".
 */
export function langPrefix(lang: string): string {
  return lang === "vi" ? "" : `/${lang}`;
}

export function categorySlug(cat: string): string {
  return cat
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function blogDetailHref(blog: { slug: string; category?: string | null; parent?: string | null }, lang: string): string {
  const articleSlug = (blog.slug || "").replace(/^\//, "");
  return lang === 'vi' ? `/blog/${encodeURIComponent(articleSlug)}` : `/${lang}/blog/${encodeURIComponent(articleSlug)}`;
}

/**
 * Slug for an author name, normalized the way the backend stores it (#068).
 *
 * This used to only lowercase and hyphenate, so "Nguyễn Văn A" became
 * "nguyễn-văn-a" while the author record holds "nguyen-van-a" — every Vietnamese
 * byline led to a 404 when a reader clicked it.
 */
export function authorSlug(name: string): string {
  return categorySlug(name);
}

/**
 * Link to an author's page. Prefers the slug the author record actually carries
 * — an admin can set a custom one — and only derives it from the name as a
 * fallback. Returns null when there is no author to link to.
 */
export function authorHref(
  blog: {
    author?: string | null;
    authorSlug?: string | null;
    authorProfile?: { slug?: string | null } | null;
  },
  lang: string
): string | null {
  const slug =
    blog.authorSlug?.trim() ||
    blog.authorProfile?.slug?.trim() ||
    (blog.author ? authorSlug(blog.author) : "");
  if (!slug) return null;
  return authorPath(lang, encodeURIComponent(slug));
}

/**
 * "5 phút đọc" / "5 min read" (vande-2011 #016). A number of minutes, or a
 * text the CMS kept ("5 min read", "5 phút"): its number is read out and
 * written in the page's language.
 */
export function formatTimeRead(
  timeRead: number | string | null | undefined,
  lang: string = "vi"
): string {
  if (timeRead === null || timeRead === undefined || timeRead === "") return "";
  const minutes =
    typeof timeRead === "number" ? timeRead : Number(String(timeRead).match(/\d+/)?.[0]);
  if (!Number.isFinite(minutes)) return String(timeRead);
  return lang === "en" ? `${minutes} min read` : `${minutes} phút đọc`;
}

export function formatDataMb(mb: number): string {
  return mb >= 1024 ? `${Math.round(mb / 1024)} GB` : `${mb} MB`;
}

export function formatPrice(plan: Plan): string {
  return `${plan.vndPrice.toLocaleString('vi-VN')} đ`;
}

export interface SocialLink {
  href: string;
  alt: string;
  src: string;
}

function isFollowUsCategory(category: string | null | undefined): boolean {
  const t = (category ?? "").trim().toLowerCase();
  return (
    t === "follow us" ||
    t === "theo dõi" ||
    t === "theo doi" ||
    t.includes("follow") ||
    t.includes("theo dõi")
  );
}

/**
 * Fetch social links from the footer "Follow us" / "Theo dõi" category.
 * Mirrors the data the footer renders, so blog and footer stay in sync.
 * Only links that have an icon (iconUrl) are returned.
 */
export async function getSocialLinks(lang: Locale = "en"): Promise<SocialLink[]> {
  try {
    const footers = await getFooters({ lang });
    return footers
      .filter((f) => isFollowUsCategory(f.categories) && f.url?.trim() && f.iconUrl?.trim())
      .map((f) => ({
        href: f.url.trim(),
        alt: pickLocalizedTitle(f, lang).trim().toLowerCase() || "social",
        src: (f.iconUrl as string).trim(),
      }));
  } catch {
    return [];
  }
}

/**
 * A post is shown only under its own language (vande-0612 #038). A Vietnamese
 * post opened at /en/blog/<slug> — or an English one at /blog/<slug> — used to
 * render anyway, with the other language's category links in its breadcrumb,
 * so every post existed twice and half the links were wrong. A post with no
 * language recorded is left alone.
 */
export function inPageLanguage(blog: { language?: string | null }, locale: string): boolean {
  return !blog.language || blog.language === locale;
}

/**
 * What a blog address that is not a page says in its head (vande-0612 #039):
 * not indexable, and no canonical or hreflang naming itself.
 */
export const NOT_FOUND_METADATA = { robots: { index: false, follow: false } } as const;
