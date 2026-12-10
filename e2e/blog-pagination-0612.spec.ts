import { test, expect } from "@playwright/test";
import { pageFromQuery } from "../components/layout/sections/blog-page/blog-pagination";

/** vande-0612 #046 C15 — blog category, author and search pages, 12 posts a page. */
test.describe("blog pagination", () => {
  test("reads ?page= and falls back to 1", () => {
    expect(pageFromQuery(undefined)).toBe(1);
    expect(pageFromQuery("2")).toBe(2);
    expect(pageFromQuery(["3", "4"])).toBe(3);
    for (const bad of ["0", "-1", "1.5", "abc", ""]) expect(pageFromQuery(bad)).toBe(1);
  });

  test("a category page shows at most 12 posts and links its pages", async ({ page }) => {
    await page.goto("/blog/du-lich");
    const cards = page.locator("main article");
    expect(await cards.count()).toBeLessThanOrEqual(12);
    const nav = page.getByTestId("blog-pagination");
    if (await nav.count()) {
      await expect(nav.locator('[aria-current="page"]')).toHaveText("1");
      await nav.getByRole("link", { name: "Trang 2" }).click();
      await expect(page).toHaveURL(/\/blog\/du-lich\?page=2$/);
      await expect(page.getByTestId("blog-pagination").locator('[aria-current="page"]')).toHaveText("2");
    }
  });

  test("a page past the last one is a 404", async ({ page }) => {
    const res = await page.goto("/blog/du-lich?page=999");
    expect(res?.status()).toBe(404);
  });
});
