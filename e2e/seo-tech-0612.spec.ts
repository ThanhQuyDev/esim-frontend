import { test, expect, type APIRequestContext } from "@playwright/test";

/**
 * vande-0612 #043 — technical SEO from row 44: hreflang on blog categories
 * and authors, complete Open Graph (articles too), security headers, noindex
 * on private pages, redirected duplicates out of the sitemaps, one <main> per
 * page, and every "Tất cả điểm đến" card in the server's HTML.
 * Read from the raw HTML, as a crawler that runs no script sees it.
 */

test.setTimeout(120_000);

async function html(request: APIRequestContext, path: string) {
  const res = await request.get(path, { maxRedirects: 0 });
  return { res, text: await res.text() };
}

const meta = (text: string, property: string) =>
  text.match(new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)"`))?.[1];

test.describe("technical SEO (#043)", () => {
  test("should pair blog categories and authors across languages", async ({ request }) => {
    const pairs: [string, string][] = [
      ["/blog/du-lich", "https://esim.vn/en/blog/travel"],
      ["/en/blog/travel", "https://esim.vn/blog/du-lich"],
      ["/blog/tac-gia/lai-ha", "https://esim.vn/en/blog/author/lai-ha"],
      ["/en/blog/author/duc-tho", "https://esim.vn/blog/tac-gia/duc-tho"],
    ];
    for (const [path, other] of pairs) {
      const { text } = await html(request, path);
      expect(text, path).toContain(`href="${other}"`);
      expect(text, path).toMatch(/hrefLang="x-default"/);
    }
  });

  test("should give every page og:type, site_name, locale, url and image alt", async ({ request }) => {
    for (const path of ["/", "/phap-ly/chinh-sach-hoan-tien", "/blog/tac-gia/lai-ha", "/en/blog/travel", "/esim-trung-quoc"]) {
      const { text } = await html(request, path);
      for (const tag of ["og:type", "og:site_name", "og:locale", "og:url", "og:image:alt"]) {
        expect(meta(text, tag), `${path} ${tag}`).toBeTruthy();
      }
    }
  });

  test("should share a blog post as an article with its own picture", async ({ request }) => {
    const { text } = await html(request, "/blog/esim-trung-quoc-la-gi");
    expect(meta(text, "og:type")).toBe("article");
    for (const tag of ["article:published_time", "article:modified_time", "article:author", "article:section"]) {
      expect(meta(text, tag), tag).toBeTruthy();
    }
    expect(meta(text, "article:author")).toBe("https://esim.vn/blog/tac-gia/duc-tho");
    expect(meta(text, "og:image")).not.toMatch(/esimvn-og-/);
    expect(meta(text, "twitter:image")).toBe(meta(text, "og:image"));
    expect(meta(text, "og:url")).toBe("https://esim.vn/blog/esim-trung-quoc-la-gi");
  });

  test("should send the security headers on every page", async ({ request }) => {
    const { res } = await html(request, "/");
    const h = res.headers();
    expect(h["strict-transport-security"]).toContain("max-age=");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("SAMEORIGIN");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'self'");
    expect(h["x-robots-tag"]).toBeUndefined();
  });

  test("should keep cart, checkout, profile and payment out of search results", async ({ request }) => {
    for (const path of ["/gio-hang", "/thanh-toan", "/ho-so", "/thanh-toan/ket-qua", "/en/cart", "/en/checkout", "/en/profile", "/en/payment/result"]) {
      const { res } = await html(request, path);
      expect(res.headers()["x-robots-tag"], path).toContain("noindex");
    }
  });

  test("should send the old terms page to the legal one and drop it from the sitemaps", async ({ request }) => {
    for (const [from, to] of [
      ["/dieu-khoan-dich-vu", "/phap-ly/dieu-khoan-dieu-kien"],
      ["/en/terms-of-service", "/en/legal/terms-of-service"],
    ]) {
      const { res } = await html(request, from);
      expect(res.status(), from).toBe(301);
      expect(res.headers().location, from).toContain(to);
    }
    const xml = (await html(request, "/sitemap.xml")).text;
    expect(xml).not.toMatch(/dieu-khoan-dich-vu|\/en\/terms-of-service</);
    for (const path of ["/sitemap", "/en/sitemap"]) {
      expect((await html(request, path)).text, path).not.toMatch(/dieu-khoan-dich-vu|\/en\/terms-of-service"/);
    }
  });

  test("should have exactly one <main> on help and product pages", async ({ request }) => {
    for (const path of ["/ho-tro", "/en/help-center", "/esim-trung-quoc", "/esim-chau-a"]) {
      const { text } = await html(request, path);
      expect((text.match(/<main[\s>]/g) ?? []).length, path).toBe(1);
    }
  });

  test("should put every destination card into the server HTML of /diem-den", async ({ request }) => {
    for (const path of ["/diem-den", "/en/destinations"]) {
      const { text } = await html(request, path);
      const cards = (text.match(/data-testid="destination-card-/g) ?? []).length;
      const ld = text.match(/"numberOfItems":(\d+),"itemListOrder"/);
      expect(cards, path).toBeGreaterThan(100);
      expect(cards, path).toBe(Number(ld?.[1]));
    }
  });
});
