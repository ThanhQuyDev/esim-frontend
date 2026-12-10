import { test, expect } from "@playwright/test";

/**
 * vande-0612 #046 M34: the cart's tick boxes. A native box with accent-color
 * let iOS 18 Safari draw a white tick on the yellow; ours is drawn by CSS,
 * black on yellow in every browser (run with --project=webkit too).
 */
const API_BASE = "http://localhost:3001";
const LINE = {
  id: 1, userId: 1, planId: 7, quantity: 1, periodNum: 1, unitVndPrice: 215_000, unitOriginalVndPrice: 215_000,
  createdAt: "", updatedAt: "",
  plan: {
    id: 7, name: "Taiwan 15GB / 30days", slug: "tw-15", dataMb: 15360, durationDays: 30, vndPrice: 215_000,
    currency: "USD", discount: 0, type: "fixed", destination: { id: 1, name: "Taiwan", slug: "esim-dai-loan", countryCode: "TW" },
  },
};

test("tick boxes are yellow with a black tick", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("esim_auth_token", "test-jwt-token");
    localStorage.setItem("esim_auth_user", JSON.stringify({ id: 1, email: "test@esim.vn", firstName: "Test" }));
  });
  await page.route(`${API_BASE}/**`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"data":[]}' }));
  await page.route(`${API_BASE}/api/v1/carts**`, (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([LINE]) }),
  );
  await page.goto("/cart", { waitUntil: "domcontentloaded" });

  const item = page.getByTestId("cart-item-check").first();
  await expect(item).toBeVisible({ timeout: 60_000 });
  if (!(await item.isChecked())) await item.click();
  for (const box of [item, page.getByTestId("cart-select-all")]) {
    await expect(box).toBeChecked();
    await expect(box).toHaveCSS("appearance", "none");
    await expect(box).toHaveCSS("background-color", "rgb(255, 245, 0)");
    // The tick is the black (#1a1a1a) stroke of our own image.
    expect(await box.evaluate((e) => getComputedStyle(e).backgroundImage)).toContain("231a1a1a");
  }
  if (process.env.M34_SHOT) await page.screenshot({ path: process.env.M34_SHOT, clip: { x: 0, y: 0, width: 390, height: 500 } });
});
