import { test, expect } from "@playwright/test";

/** About page timeline on phones (vande-0612 #046 C37). */
test("cards: no white corners above the picture, shadow not cut on the right", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/about-us", { waitUntil: "domcontentloaded" });
  const section = page.locator('[data-section="AboutTimeline"]');
  await section.scrollIntoViewIfNeeded();
  const card = section.locator(".swiper-slide .bg-primary").first();
  await expect(card).toBeVisible();
  const [cardR, picR] = await card.evaluate((c) => [
    getComputedStyle(c).borderTopLeftRadius,
    getComputedStyle(c.firstElementChild!).borderTopLeftRadius,
  ]);
  expect(picR).toBe(cardR);
  // Swiper no longer clips at the card's right edge, so its shadow shows.
  await expect(section.locator(".swiper").first()).toHaveCSS("overflow", "visible");
});
