import { test, expect } from "@playwright/test";

/** The phone menu (vande-0612 #046 M32). Reads the local backend's destinations. */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function openMenu(page: import("@playwright/test").Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.locator("button[aria-haspopup=dialog]").filter({ visible: true }).last().click();
  await expect(page.getByTestId("mobile-menu-search")).toBeVisible();
}

test("search turns white, names are the CMS titles, the X sits where the magnifier was", async ({ page }) => {
  await openMenu(page);
  const search = page.getByTestId("mobile-menu-search");
  await search.click();
  await expect(search).toHaveCSS("background-color", "rgb(255, 255, 255)");
  // "Việt Nam", never the admin name "Vietnam (Việt Nam)".
  const names = await page.getByTestId("mobile-menu-top-dest").allTextContents();
  expect(names.length).toBeGreaterThan(0);
  for (const n of names) expect(n).not.toMatch(/\(.*\)/);

  await search.fill("viet");
  const clear = page.getByTestId("mobile-menu-search-clear");
  await expect(clear).toBeVisible();
  const [c, s] = [await clear.boundingBox(), await search.boundingBox()];
  expect(Math.round(s!.x + s!.width - (c!.x + c!.width))).toBe(8);
});

test("an opened menu scrolls to its heading; the language row opens a ticked list", async ({ page }) => {
  await openMenu(page);
  const res = page.getByTestId("mobile-menu-resources");
  await res.click();
  await expect(res).toHaveAttribute("aria-expanded", "true");
  // Just under the sticky logo bar.
  await expect.poll(async () => Math.round((await res.boundingBox())!.y)).toBeLessThan(100);

  const lang = page.getByTestId("mobile-lang");
  await lang.locator("> button").click();
  await expect(lang.getByRole("option", { name: "Tiếng Việt" })).toHaveAttribute("aria-selected", "true");
  await expect(lang.getByRole("option", { name: "English" })).toBeVisible();
});
