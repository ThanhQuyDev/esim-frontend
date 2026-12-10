import { test, expect } from "@playwright/test";

/**
 * vande-0612 #047: changing the sign-in email asks for a code mailed to the
 * CURRENT address first, then one to the new address. API mocked.
 */
const API_BASE = "http://localhost:3001";

test("the first code goes to the current email, the second to the new one", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("esim_auth_token", "e2e-token");
    localStorage.setItem("esim_auth_user", JSON.stringify({ id: 1, email: "owner@example.com" }));
  });
  const calls: { path: string; body: unknown }[] = [];
  let pending: { pendingEmail: string | null; stage: string | null } = { pendingEmail: null, stage: null };
  await page.route(`${API_BASE}/**`, (r) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route(`${API_BASE}/api/v1/wallets/me`, (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ balanceVnd: 0, tier: "silver", lifetimeSpendVnd: 0, daysLeft: 90 }) }),
  );
  await page.route(`${API_BASE}/api/v1/auth/me`, (r) =>
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: 1, email: "owner@example.com" }) }),
  );
  await page.route(`${API_BASE}/api/v1/auth/me/email/change**`, async (r) => {
    const req = r.request();
    const path = new URL(req.url()).pathname;
    if (req.method() === "GET") return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(pending) });
    const body = req.postDataJSON();
    calls.push({ path, body });
    if (path.endsWith("/email/change")) pending = { pendingEmail: body.email, stage: "current" };
    if (path.endsWith("/verify-current")) pending = { pendingEmail: pending.pendingEmail, stage: "new" };
    if (path.endsWith("/confirm")) {
      pending = { pendingEmail: null, stage: null };
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ email: body.email }) });
    }
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(pending) });
  });

  await page.goto("/ho-so?tab=settings", { waitUntil: "domcontentloaded" });
  await page.getByTestId("change-email-open").click({ timeout: 60_000 });
  await page.getByTestId("change-email-input").fill("new@example.com");
  await page.getByTestId("change-email-input").press("Enter");

  const step = page.getByTestId("change-email-step");
  await expect(step).toContainText("Bước 1/2");
  await expect(page.getByTestId("change-email")).toContainText("owner@example.com");
  await page.getByTestId("change-email-code").fill("111111");
  await page.getByTestId("change-email-submit-code").click();

  await expect(step).toContainText("Bước 2/2");
  await expect(page.getByTestId("change-email")).toContainText("new@example.com");
  await page.getByTestId("change-email-code").fill("222222");
  await page.getByTestId("change-email-submit-code").click();

  await expect.poll(() => calls.map((c) => c.path.replace("/api/v1/auth/me/email/change", "") || "/")).toEqual([
    "/",
    "/verify-current",
    "/confirm",
  ]);
  expect(calls[1].body).toEqual({ code: "111111" });
  expect(calls[2].body).toEqual({ email: "new@example.com", code: "222222" });
});
