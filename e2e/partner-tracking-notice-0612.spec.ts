import { test, expect } from "@playwright/test";

/**
 * vande-0612 #016 — the "you came through a partner's link" notice is hidden
 * for now; the click is still confirmed so the partner is still paid.
 */
test("a partner's link no longer shows the cookie notice, and still confirms the click", async ({
  page,
  context,
  baseURL,
}) => {
  let confirmed = 0;
  await page.route("**/api/partner-attribution/confirm", (route) => {
    confirmed += 1;
    return route.fulfill({ status: 204, body: "" });
  });
  const host = new URL(baseURL ?? "http://localhost:3000").hostname;
  await context.addCookies([{ name: "esim_pc_pending", value: "1", domain: host, path: "/" }]);

  await page.goto("/dang-ky-doi-tac");
  // Dev mode runs effects twice; a production build confirms once.
  await expect.poll(() => confirmed).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("partner-tracking-notice")).toHaveCount(0);
});
