import { test, expect } from "@playwright/test";

/** Supported devices page (vande-0612 #046 C36). */
for (const width of [1440, 390]) {
  test(`${width}px: the blue runs past the check card; the FAQ title is 1.75rem`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/esim-supported-devices", { waitUntil: "domcontentloaded" });
    const card = page.locator(".tbh .card");
    await expect(card).toBeVisible();
    const [cardBottom, bandBottom] = await page.evaluate(() => {
      const top = document.querySelector(".tbh .top")!;
      const c = document.querySelector(".tbh .card")!.getBoundingClientRect().bottom;
      const b = top.getBoundingClientRect().bottom - parseFloat(getComputedStyle(top, "::before").bottom);
      return [c, b];
    });
    expect(bandBottom).toBeGreaterThan(cardBottom + 40);
    await expect(page.locator("#faqh")).toHaveCSS("font-size", "28px");
  });
}
