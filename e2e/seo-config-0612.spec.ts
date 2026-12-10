import { test, expect } from "@playwright/test";

/**
 * vande-0612 #045 — pages that ignored the CMS SEO config, found by saving a
 * marked row for every sitemap URL in a local database and reading each page.
 * This spec keeps what can be checked without writing to the database: the
 * help categories that answered 404 from the sitemap, and the fallbacks of
 * the pages that now read the CMS (author, legal).
 */

test.setTimeout(120_000);

const title = (html: string) => html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";

test.describe("SEO config coverage (#045)", () => {
  test("should open the help categories whose id is their English slug", async ({ request }) => {
    for (const path of ["/en/help-center/faq", "/en/help-center/troubleshooting", "/ho-tro/cau-hoi-thuong-gap", "/ho-tro/khac-phuc-su-co"]) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
    }
    expect((await request.get("/en/help-center/no-such-category-2026")).status()).toBe(404);
  });

  test("should still title author and legal pages when no SEO row is saved", async ({ request }) => {
    for (const [path, expected] of [
      ["/blog/tac-gia/duc-tho", /Đức Thọ/],
      ["/en/blog/author/duc-tho", /Duc Tho/],
      ["/phap-ly", /esim\.vn/],
      ["/en/legal/privacy-policy", /esim\.vn/],
    ] as const) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      expect(title(await res.text()), path).toMatch(expected);
    }
  });
});
