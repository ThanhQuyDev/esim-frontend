import { test, expect, type Page } from "@playwright/test";
import { dropAboutEqualToMainEntity, firstBodyImage } from "../lib/schema-graph/rules";
import { jsonLdText } from "../lib/schema-graph/product";
import { blogIndexCards, blogIndexSections, blogsForPage } from "../lib/blog-listing";
import { helpFeatured } from "../lib/help-listing";
import type { Blog, HelpCenterArticle } from "../lib/api";

/**
 * vande-0612 #042 — the schema corrections of row 16 and spec v1.4
 * (DAC-TA-SCHEMA-TRANG-TINH-v1.4.md): no generated WebSite on the home page,
 * rule S17 (`about` ≠ `mainEntity`), slogan/knowsAbout on /gioi-thieu only,
 * the press contact, three new pages, listings that name exactly the cards
 * shown, name/headline on the right nodes, accented breadcrumbs, NFC, and no
 * duplicated block after hydration.
 */

type Json = Record<string, any>;

const post = (id: string, extra: Partial<Blog> = {}) =>
  ({ id, slug: `/${id}`, title: id, language: "vi", isPublished: true, isPopular: false, ...extra }) as Blog;

test.describe("schema rules (#042)", () => {
  test("should drop about when it names the mainEntity node", () => {
    const same: Json = { about: { "@id": "x#service" }, mainEntity: { "@id": "x#service" } };
    dropAboutEqualToMainEntity(same);
    expect(same.about).toBeUndefined();
    const other: Json = { about: { "@id": "x#term" }, mainEntity: { "@id": "x#app" } };
    dropAboutEqualToMainEntity(other);
    expect(other.about).toEqual({ "@id": "x#term" });
    const press: Json = { about: { "@id": "#organization" } };
    dropAboutEqualToMainEntity(press);
    expect(press.about).toBeDefined();
  });

  test("should take the first body image of a help article", () => {
    expect(firstBodyImage('<p>a</p><img alt="x" src="https://cdn/a.png"><img src="https://cdn/b.png">')).toBe(
      "https://cdn/a.png"
    );
    expect(firstBodyImage("<img src='/images/x.png'>")).toBe("https://esim.vn/images/x.png");
    expect(firstBodyImage("<p>no picture</p>")).toBeNull();
    expect(firstBodyImage('<img src="data:image/png;base64,AAA">')).toBeNull();
  });

  test("should write JSON-LD text in NFC", () => {
    const nfd = "Đức Thọ".normalize("NFD");
    const text = jsonLdText({ name: nfd });
    expect(text).toBe(text.normalize("NFC"));
    expect(JSON.parse(text).name).toBe("Đức Thọ");
  });

  test("should keep only published posts of the page language", () => {
    const list = [post("a"), post("b", { language: "en" }), post("c", { isPublished: false })];
    expect(blogsForPage(list, "vi").map((b) => b.id)).toEqual(["a"]);
    expect(blogsForPage(list, "en").map((b) => b.id)).toEqual(["b"]);
  });

  test("should list the blog index cards in screen order", () => {
    const blogs = [post("1"), post("2", { isPopular: true }), post("3"), post("4", { isPopular: true })];
    const { featured, popular, recent } = blogIndexSections(blogs);
    expect(featured?.id).toBe("2");
    expect(popular.map((b) => b.id)).toEqual(["4"]);
    expect(recent.map((b) => b.id)).toEqual(["1", "3"]);
    expect(blogIndexCards(blogs).map((b) => b.id)).toEqual(["2", "4", "1", "3"]);
  });

  test("should feature at most six popular help articles", () => {
    const list = Array.from({ length: 8 }, (_, i) => ({ isPopular: i !== 0, slug: `/${i}` }) as HelpCenterArticle);
    expect(helpFeatured(list)).toHaveLength(6);
    expect(helpFeatured(list)[0].slug).toBe("/1");
  });
});

/** Every JSON-LD node of a loaded page, and the raw block texts. */
async function schema(page: Page, path: string) {
  await page.goto(path, { waitUntil: "networkidle" });
  const blocks = await page.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent ?? ""));
  const nodes: Json[] = blocks.flatMap((t) => {
    const d = JSON.parse(t);
    return d["@graph"] ?? [d];
  });
  return { blocks, nodes, byType: (type: string) => nodes.filter((n) => n["@type"] === type) };
}

test.describe("schema on the pages (#042)", () => {
  test.setTimeout(120_000);

  test("should leave the home page without a generated WebSite block", async ({ page }) => {
    const { blocks } = await schema(page, "/");
    // Only the FAQ is generated; the rest is the SEO team's CMS block.
    expect(blocks.filter((b) => /^\{"@context":"https:\/\/schema\.org","@type":"WebSite"/.test(b))).toHaveLength(0);
  });

  test("should not point a product page's about at its own product", async ({ page }) => {
    const { nodes } = await schema(page, "/esim-trung-quoc");
    const webpage = nodes.find((n) => String(n["@id"]).endsWith("#webpage"));
    expect(webpage?.about).toBeUndefined();
  });

  test("should keep slogan and knowsAbout on /gioi-thieu only", async ({ page }) => {
    for (const path of ["/gioi-thieu", "/en/about-us"]) {
      const { byType } = await schema(page, path);
      expect(byType("Organization")[0].slogan).toBeTruthy();
      expect(byType("AboutPage")[0].about).toBeUndefined();
    }
    for (const path of ["/affiliate", "/blog", "/ho-tro", "/diem-den"]) {
      const { blocks } = await schema(page, path);
      expect(blocks.join("")).not.toMatch(/"slogan"|knowsAbout/);
    }
  });

  test("should give /khu-vuc-bao-chi a media relations contact", async ({ page }) => {
    const { byType } = await schema(page, "/khu-vuc-bao-chi");
    const contacts = byType("Organization")[0].contactPoint as Json[];
    expect(contacts.find((c) => c.contactType === "media relations")).toEqual({
      "@type": "ContactPoint",
      contactType: "media relations",
      email: "ceo@esim.com.vn",
      availableLanguage: ["vi", "en"],
    });
  });

  test("should mark up /phap-ly and /huong-dan-cai-dat-esim as specified", async ({ page }) => {
    const legal = await schema(page, "/phap-ly");
    expect(legal.byType("CollectionPage")).toHaveLength(1);
    expect(legal.byType("ItemList")[0].numberOfItems).toBe(4);
    const guide = await schema(page, "/huong-dan-cai-dat-esim");
    expect(guide.byType("HowTo")).toHaveLength(2);
    expect(guide.byType("FAQPage")).toHaveLength(1);
    const crumbs = guide.byType("BreadcrumbList")[0].itemListElement as Json[];
    expect(crumbs[crumbs.length - 1].name).toBe("Hướng dẫn cài đặt eSIM");
  });

  test("should list every destination card of /diem-den in screen order", async ({ page }) => {
    const { byType } = await schema(page, "/diem-den");
    const list = byType("ItemList")[0];
    // The grid loads page by page as it scrolls.
    let count = -1;
    for (let i = 0; i < 60; i++) {
      const n = await page.locator('[data-testid^="destination-card-"]').count();
      if (n === count && i > 3) break;
      count = n;
      await page.mouse.wheel(0, 20000);
      await page.waitForTimeout(500);
    }
    const hrefs = await page.$$eval('[data-testid^="destination-card-"] a', (as) => as.map((a) => a.getAttribute("href")));
    expect(list.numberOfItems).toBe(hrefs.length);
    expect((list.itemListElement as Json[]).map((i) => i.url.replace("https://esim.vn", ""))).toEqual(hrefs);
  });

  test("should name only the shown cards of the page language on listings", async ({ page }) => {
    for (const path of ["/blog", "/en/blog", "/blog/du-lich", "/ho-tro", "/en/help-center"]) {
      const { byType } = await schema(page, path);
      const links = new Set(
        await page.$$eval("a[href]", (as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname))
      );
      for (const list of byType("ItemList")) {
        const urls = (list.itemListElement as Json[]).map((i) => i.url.replace("https://esim.vn", ""));
        expect(list.numberOfItems, path).toBe(urls.length);
        for (const url of urls) {
          expect(links.has(url), `${path} ${url}`).toBe(true);
          expect(url.startsWith("/en"), `${path} ${url}`).toBe(path.startsWith("/en"));
        }
      }
      const collection = byType("CollectionPage")[0];
      expect(collection.name).toBe(await page.title());
      expect(collection.description).toBe(
        await page.locator('meta[name="description"]').getAttribute("content")
      );
    }
  });

  test("should put name on WebPage and headline on BlogPosting", async ({ page }) => {
    const { byType, blocks } = await schema(page, "/blog/esim-trung-quoc-la-gi");
    const webpage = byType("WebPage")[0];
    const article = byType("BlogPosting")[0];
    expect(webpage.name).toBeTruthy();
    expect(webpage.headline).toBeUndefined();
    expect(article.headline).toBeTruthy();
    expect(article.name).toBeUndefined();
    expect(blocks.join("")).toBe(blocks.join("").normalize("NFC"));
  });

  test("should name authors and help categories as the pages show them", async ({ page }) => {
    const author = await schema(page, "/blog/tac-gia/lai-ha");
    const trail = author.byType("BreadcrumbList")[0].itemListElement as Json[];
    expect(trail[trail.length - 1].name).toBe("Lại Hà");
    const help = await schema(page, "/ho-tro/goi-cuoc-thanh-toan/thanh-toan");
    const names = (help.byType("BreadcrumbList")[0].itemListElement as Json[]).map((c) => c.name);
    expect(names.join(" ")).not.toMatch(/_/);
  });
});

test.describe("hydration in another time zone (#042)", () => {
  test.use({ timezoneId: "America/Los_Angeles" });

  test("should keep one JSON-LD block on a post after it loads", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const path of ["/blog/esim-trung-quoc-la-gi", "/en/blog/how-to-use-tiktok-in-china-without-being-blocked"]) {
      await page.goto(path, { waitUntil: "networkidle" });
      await page.waitForTimeout(1000);
      expect(await page.locator('script[type="application/ld+json"]').count(), path).toBe(1);
    }
    expect(errors.filter((e) => /hydrat|did not match/i.test(e))).toEqual([]);
  });
});
