import { test, expect } from "@playwright/test";
import {
  blogHubPages,
  buildSitemap,
  helpHubPages,
  legalDate,
  renderSitemapXml,
} from "../lib/sitemap-entries";
import { LEGAL_POLICIES } from "../components/layout/sections/legal/policies";

/**
 * vande-0612 #041 — the sheets of "Viec-can-sua-danh-cho-sitemap.xlsx":
 * pages missing from the sitemap, legal pages without lastmod, and the
 * cleanup (no stylesheet, no changefreq/priority, ETag + 304).
 */

/** Stand-in for next-intl, with the Vietnamese help-centre and author paths. */
function path(locale: "vi" | "en", key: string, params?: Record<string, string>) {
  const viKey = key
    .replace(/^\/help-center\/support$/, "/ho-tro/yeu-cau-ho-tro")
    .replace(/^\/help-center\/categories$/, "/ho-tro/danh-muc")
    .replace(/^\/help-center/, "/ho-tro")
    .replace(/^\/legal/, "/phap-ly");
  const template = locale === "vi" ? viKey : key;
  const filled = params
    ? template.replace(/\[(\w+)\]/g, (_, name: string) => params[name] ?? "")
    : template;
  if (locale === "en") return filled === "/" ? "/en" : `/en${filled}`;
  return filled;
}

const BASE = "https://esim.vn";
const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-");

const blogs = [
  { slug: "a", language: "vi", category: "Du lịch", parent: "Sự kiện", authorSlug: "duc-tho", updatedAt: "2026-11-01" },
  { slug: "b", language: "vi", category: "Kết nối di động", parent: "Ứng dụng", authorSlug: "lai-ha", updatedAt: "2026-11-02" },
  { slug: "c", language: "en", category: "Travel", parent: "Events", authorSlug: "duc-tho", updatedAt: "2026-11-05" },
  { slug: "d", language: "en", category: "Mobile Connectivity", parent: "eSIMs", authorSlug: "duc-tho", updatedAt: "2026-11-03" },
] as never[];

const helpArticles = [
  { slug: "x", language: "vi", category: "bat-dau", parent: "tuong-thich-thiet-bi", updatedAt: "2026-10-01" },
  { slug: "y", language: "en", category: "getting-started", parent: "device-compatibility", updatedAt: "2026-10-02" },
  { slug: "z", language: "en", category: "faq", parent: "esim-basics", updatedAt: "2026-10-03" },
] as never[];

test.describe("sitemap — pages the sheet found missing (vande-0612 #041)", () => {
  const xml = renderSitemapXml(
    buildSitemap(
      {
        blogs: blogs as never,
        helpArticles: helpArticles as never,
        blogHubs: blogHubPages(blogs as never, slugify),
        legalPolicies: LEGAL_POLICIES,
      },
      { baseUrl: BASE, path },
    ),
  );
  const block = (loc: string) => xml.split("<url>").find((u) => u.includes(`<loc>${BASE}${loc}</loc>`));

  test("should list blog categories, sub-categories and authors with hreflang to their twin", () => {
    for (const loc of [
      "/blog/du-lich/su-kien",
      "/blog/ket-noi-di-dong/ung-dung",
      "/en/blog/travel",
      "/en/blog/mobile-connectivity",
      "/en/blog/travel/events",
      "/en/blog/mobile-connectivity/esims",
      "/en/blog/author/duc-tho",
      "/blog/tac-gia/duc-tho",
    ]) {
      expect(block(loc), loc).toBeTruthy();
    }
    expect(block("/en/blog/travel/events")).toContain(`hreflang="vi" href="${BASE}/blog/du-lich/su-kien"`);
    expect(block("/blog/du-lich")).toContain(`hreflang="en" href="${BASE}/en/blog/travel"`);
    expect(block("/en/blog/author/duc-tho")).toContain(`hreflang="vi" href="${BASE}/blog/tac-gia/duc-tho"`);
    // Lai Hà writes only in Vietnamese: no English author page.
    expect(xml).not.toContain(`${BASE}/en/blog/author/lai-ha`);
    // Newest article in the hub.
    expect(block("/blog/du-lich")).toContain("<lastmod>2026-11-05</lastmod>");
  });

  test("should list help categories and sections in each language, paired", () => {
    for (const loc of [
      "/ho-tro/bat-dau",
      "/ho-tro/bat-dau/tuong-thich-thiet-bi",
      "/en/help-center/getting-started",
      "/en/help-center/getting-started/device-compatibility",
      "/en/help-center/faq",
      "/en/help-center/faq/esim-basics",
      "/ho-tro/danh-muc",
      "/en/help-center/categories",
      "/ho-tro/yeu-cau-ho-tro",
      "/en/help-center/support",
    ]) {
      expect(block(loc), loc).toBeTruthy();
    }
    expect(block("/ho-tro/bat-dau/tuong-thich-thiet-bi")).toContain(
      `hreflang="en" href="${BASE}/en/help-center/getting-started/device-compatibility"`,
    );
    // FAQ has only an English article here: no Vietnamese twin invented.
    expect(block("/en/help-center/faq")).not.toContain('hreflang="vi"');
  });

  test("should list a help article only in its own language", () => {
    expect(block("/ho-tro/x")).toBeTruthy();
    expect(xml).not.toContain(`<loc>${BASE}/en/help-center/x</loc>`);
    expect(block("/en/help-center/y")).toBeTruthy();
    expect(xml).not.toContain(`<loc>${BASE}/ho-tro/y</loc>`);
  });

  test("should date the legal pages by the date they show", () => {
    expect(block("/phap-ly/chinh-sach-hoan-tien")).toContain("<lastmod>2024-03-30</lastmod>");
    expect(block("/en/legal/refund-policy")).toContain("<lastmod>2024-03-30</lastmod>");
    expect(block("/phap-ly/chinh-sach-bao-mat")).toContain("<lastmod>2023-11-17</lastmod>");
    expect(block("/phap-ly/dieu-khoan-dieu-kien")).toContain("<lastmod>2026-09-16</lastmod>");
    expect(legalDate("00:15 30/03/2024")).toBe("2024-03-30T00:15:00+07:00");
    expect(legalDate("nothing")).toBeNull();
  });

  test("should pair help hubs even when the API sends no language", () => {
    const hubs = helpHubPages([{ category: "bat_dau", parent: "thanh_toan" }] as never, path);
    expect(hubs.map((h) => h.paths)).toContainEqual({
      vi: "/ho-tro/bat-dau/thanh-toan",
      en: "/en/help-center/getting-started/payments",
    });
  });
});

test.describe("sitemap.xml — headers (vande-0612 #041)", () => {
  test("should send ETag and Last-Modified and answer 304 to a matching If-None-Match", async ({ request }) => {
    const first = await request.get("/sitemap.xml");
    expect(first.status()).toBe(200);
    const etag = first.headers()["etag"];
    expect(etag).toMatch(/^"[0-9a-f]{40}"$/);
    expect(first.headers()["last-modified"]).toBeTruthy();
    expect(await first.text()).not.toContain("xml-stylesheet");

    const again = await request.get("/sitemap.xml", { headers: { "If-None-Match": etag } });
    expect(again.status()).toBe(304);
  });

  test("should no longer serve the stylesheet", async ({ request }) => {
    expect((await request.get("/sitemap.xsl")).status()).toBe(404);
  });
});

test.describe("/sitemap page — the new desktop and phone designs (vande-0612 #041)", () => {
  const PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";

  for (const path of ["/sitemap", "/en/sitemap"]) {
    test(`should serve ${path} to phones with the phone layout`, async ({ request }) => {
      const desktop = await request.get(path);
      const phone = await request.get(path, { headers: { "User-Agent": PHONE } });
      expect(desktop.status()).toBe(200);
      expect(phone.status()).toBe(200);
      expect(phone.headers()["vary"]).toContain("User-Agent");
      const [d, m] = [await desktop.text(), await phone.text()];
      expect(m).not.toBe(d);
      for (const html of [d, m]) {
        // Search keeps nothing in the address, and reads nothing from it.
        expect(html).not.toContain("searchParams");
        expect(html).not.toContain("replaceState");
        // The language switch goes to the other language's page, not a design file.
        expect(html).not.toMatch(/href="sitemap-(desktop|mobile)-/);
        expect(html).toContain(path === "/sitemap" ? '/en/sitemap"' : '/sitemap"');
        expect(html).not.toContain("{{");
      }
    });
  }
});
