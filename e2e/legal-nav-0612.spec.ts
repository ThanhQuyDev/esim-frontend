import { test, expect } from "@playwright/test";

/** Legal pages (vande-0612 #046 C35): on phones the policy list folds into one row, as on Saily. */
test("phones: one folded row with the current page; it opens to the list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/phap-ly/dieu-khoan-dieu-kien", { waitUntil: "domcontentloaded" });
  const nav = page.getByTestId("legal-nav-mobile");
  await expect(nav.locator("summary")).toContainText("Điều khoản");
  const links = nav.getByRole("link");
  await expect(links.first()).toBeHidden();

  await nav.locator("summary").click();
  await expect(links).toHaveCount(4);
  // The arrow points up while open.
  expect(await nav.locator("summary svg").evaluate((e) => getComputedStyle(e).transform)).not.toBe("none");
  await expect(nav.locator('[aria-current="page"]')).toContainText("Điều khoản");
  await links.filter({ hasText: /giao hàng/i }).click();
  await expect(page).toHaveURL(/chinh-sach-giao-hang/);
  await expect(page.getByTestId("legal-nav-mobile").locator("summary")).toContainText(/giao hàng/i);
});

test("desktop keeps the side list open", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/phap-ly/dieu-khoan-dieu-kien", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("legal-nav-mobile")).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Chính sách pháp lý" }).getByRole("link")).toHaveCount(4);
});
