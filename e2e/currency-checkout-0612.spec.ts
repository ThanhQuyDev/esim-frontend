import { test, expect, type Page } from "@playwright/test";

/**
 * vande-0612 #034 — the currency picked in the main menu. With dollars the
 * checkout offers only the card gateway (OnePay); with đồng, the QR as well.
 * Without a choice the currency follows the language. Runs as a guest with
 * the API stubbed, as checkout-payment-order.spec.ts does.
 */

const API_BASE = "http://localhost:3001";
const ITEMS = [
  { id: "plan-1", planId: 1, name: "Vietnam 3GB / 7 days", description: "3 GB", price: 6, quantity: 1, vndPrice: 179000, dataMb: 3072, durationDays: 7 },
];

async function openCheckout(page: Page, path: string, currency?: "VND" | "USD") {
  if (currency) {
    await page.context().addCookies([{ name: "esim_currency", value: currency, url: String(test.info().project.use.baseURL) }]);
  }
  await page.addInitScript((items) => localStorage.setItem("esim_checkout_items", JSON.stringify(items)), ITEMS);
  await page.route(`${API_BASE}/api/v1/**`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: "{}" }),
  );
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("payment-method-onepay")).toBeVisible({ timeout: 60_000 });
}

test.describe.configure({ mode: "serial", timeout: 120_000 });

test("dollars on the Vietnamese site: only the card gateway, ticked", async ({ page }) => {
  await openCheckout(page, "/vi/thanh-toan", "USD");
  await expect(page.locator('[data-testid^="payment-method-"]')).toHaveCount(1);
  await expect(page.getByTestId("payment-method-onepay").locator('input[type="radio"]')).toBeChecked();
  await expect(page.getByTestId("checkout-vnd-charge")).toContainText("Việt Nam đồng");
});

test("đồng on the English site: the QR is back and ticked", async ({ page }) => {
  await openCheckout(page, "/en/checkout", "VND");
  await expect(page.locator('[data-testid^="payment-method-"]')).toHaveCount(2);
  await expect(page.getByTestId("payment-method-bank_transfer").locator('input[type="radio"]')).toBeChecked();
  await expect(page.getByTestId("checkout-vnd-charge")).toHaveCount(0);
});

test("no choice: the English site is in dollars, card only", async ({ page }) => {
  await openCheckout(page, "/en/checkout");
  await expect(page.locator('[data-testid^="payment-method-"]')).toHaveCount(1);
});
