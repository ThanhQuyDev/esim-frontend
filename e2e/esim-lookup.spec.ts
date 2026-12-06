import { test, expect, type Page } from "@playwright/test";

/**
 * #003 — public "Tra cứu eSIM" page: a customer checks data and expiry with the
 * ICCID alone, no sign-in, and can forward the link to whoever is travelling.
 *
 * The rule the tests exist to hold: the ICCID never reaches the URL. The form
 * swaps it for a signed token server-side, and it is the token that lands in the
 * address bar and in any forwarded link.
 */

const API_BASE = "http://localhost:3001";
const TOKEN = "eyJlIjo0MiwidCI6MX0.c2lnbmF0dXJl";
const ICCID = "8901234567890123456";

test.describe.configure({ mode: "serial", timeout: 120_000 });

function lookup(overrides: Record<string, unknown> = {}) {
  const expires = new Date();
  expires.setDate(expires.getDate() + 20);
  const activated = new Date();
  activated.setDate(activated.getDate() - 10);
  return {
    iccidMasked: "•••••••••••••••3456",
    planName: "Japan 5GB / 30 days",
    status: "ACTIVE",
    isUnlimited: false,
    totalMb: 5120,
    usedMb: 1024,
    remainingMb: 4096,
    durationDays: 30,
    activatedAt: activated.toISOString(),
    expiredAt: expires.toISOString(),
    lastUpdateTime: null,
    usageAvailable: true,
    callMinutes: null,
    smsCount: null,
    ...overrides,
  };
}

async function mockTokenEndpoint(page: Page, status: number, body: unknown) {
  await page.route(`${API_BASE}/api/v1/esims/lookup/token`, (route) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    }),
  );
}

async function mockLookupEndpoint(page: Page, status: number, body: unknown) {
  await page.route(`${API_BASE}/api/v1/esims/lookup**`, (route) => {
    // The token endpoint is a POST to a longer path; let it through to its own
    // handler.
    if (route.request().method() !== "GET") return route.fallback();
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

/**
 * Waits for hydration: on a dev server a click that comes earlier lands on a form
 * with no handler yet, and the browser submits it the plain way.
 */
async function openForm(page: Page) {
  await page.goto("/tra-cuu-esim", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-testid="lookup-submit"]');
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactProps"));
  });
}

test("shows the form and rejects a malformed ICCID without calling the API", async ({
  page,
}) => {
  let called = false;
  await page.route(`${API_BASE}/api/v1/esims/lookup/token`, (route) => {
    called = true;
    return route.fulfill({ status: 200, body: "{}" });
  });

  await openForm(page);
  await page.getByTestId("lookup-iccid-input").fill("12345");
  await page.getByTestId("lookup-submit").click();

  await expect(page.getByTestId("lookup-error")).toContainText("16–22");
  expect(called).toBe(false);
});

// vande-0612 #011 — MicroEsim ICCIDs have 16 digits.
test("a 16-digit MicroEsim ICCID is looked up", async ({ page }) => {
  let sent: unknown = null;
  await page.route(`${API_BASE}/api/v1/esims/lookup/token`, (route) => {
    sent = route.request().postDataJSON();
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "esimNotFound" }) });
  });

  await openForm(page);
  await page.getByTestId("lookup-iccid-input").fill("8986000012345678");
  await page.getByTestId("lookup-submit").click();

  await expect.poll(() => sent).toEqual({ iccid: "8986000012345678" });
  await expect(page.getByTestId("lookup-error")).not.toContainText("16–22");
});

test("an unknown ICCID says so instead of failing silently", async ({ page }) => {
  await mockTokenEndpoint(page, 404, { message: "esimNotFound" });

  await openForm(page);
  await page.getByTestId("lookup-iccid-input").fill(ICCID);
  await page.getByTestId("lookup-submit").click();

  await expect(page.getByTestId("lookup-error")).toContainText("Không tìm thấy");
});

test("a valid ICCID is swapped for a token — and never lands in the URL", async ({
  page,
}) => {
  await mockTokenEndpoint(page, 200, { token: TOKEN });
  await mockLookupEndpoint(page, 200, lookup());

  await openForm(page);
  await page.getByTestId("lookup-iccid-input").fill(ICCID);
  await page.getByTestId("lookup-submit").click();

  await expect(page.getByTestId("lookup-result")).toBeVisible();
  expect(page.url()).toContain("token=");
  expect(page.url()).not.toContain(ICCID);
  // Only the last four digits are shown, even to whoever the link is forwarded to.
  await expect(page.getByTestId("lookup-result")).toContainText("3456");
  await expect(page.getByTestId("lookup-result")).not.toContainText(ICCID);
});

test("a link with a token renders usage straight away", async ({ page }) => {
  await mockLookupEndpoint(page, 200, lookup());

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  await expect(page.getByTestId("lookup-result")).toBeVisible();
  await expect(page.getByTestId("lookup-status")).toHaveText("Đang dùng");
  await expect(page.getByTestId("lookup-result")).toContainText("Japan 5GB / 30 days");
  await expect(page.getByTestId("lookup-result")).toContainText("4.0 GB còn lại");
});

test("a provider without a usage API says so rather than drawing an empty bar", async ({
  page,
}) => {
  await mockLookupEndpoint(page, 200, lookup({ usageAvailable: false }));

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  await expect(page.getByTestId("lookup-usage-unavailable")).toBeVisible();
});

test("a refunded eSIM says so and shows no usage (vande-0411 #082)", async ({ page }) => {
  await mockLookupEndpoint(page, 200, lookup({ refunded: true, status: "REFUNDED" }));

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  await expect(page.getByTestId("lookup-status")).toHaveText("Đã hoàn tiền");
  await expect(page.getByTestId("lookup-refunded")).toBeVisible();
  await expect(page.getByTestId("lookup-result")).not.toContainText("GB còn lại");
});

test("shows every detail of the eSIM (vande-0411 #082)", async ({ page }) => {
  await mockLookupEndpoint(
    page,
    200,
    lookup({
      iccid: "8900000182754673782",
      orderNumber: "ORD-1",
      destinationVi: "Anh",
      operatorName: "EE,3",
      networkSpeed: "5G,4G",
      apn: "globaldata",
    }),
  );

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  const details = page.getByTestId("lookup-details");
  for (const text of ["8900000182754673782", "ORD-1", "Anh", "EE,3", "5G,4G", "globaldata"]) {
    await expect(details).toContainText(text);
  }
});

test("a stale token falls back to the form with an explanation", async ({ page }) => {
  await mockLookupEndpoint(page, 404, { message: "esimNotFound" });

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  await expect(page.getByTestId("lookup-error")).toContainText("không còn hợp lệ");
  await expect(page.getByTestId("lookup-iccid-input")).toBeVisible();
});

test("minutes and SMS allowances are shown when the plan has them", async ({ page }) => {
  await mockLookupEndpoint(page, 200, lookup({ callMinutes: 30, smsCount: 100 }));

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  // One line in the format the customer asked for (vande #037).
  await expect(page.getByTestId("lookup-voice-sms-line")).toContainText("30 phút gọi");
  await expect(page.getByTestId("lookup-voice-sms-line")).toContainText("100 SMS");
});

test("minutes and SMS left are drawn as bars, with a refresh button and the delay note (#015)", async ({ page }) => {
  let calls = 0;
  await page.route(`${API_BASE}/api/v1/esims/lookup**`, (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    calls += 1;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        lookup({ callMinutes: 30, callMinutesRemaining: 20, smsCount: 100, smsRemaining: 75 }),
      ),
    });
  });

  await page.goto(`/tra-cuu-esim?token=${TOKEN}`, { waitUntil: "domcontentloaded" });

  const voiceSms = page.getByTestId("lookup-voice-sms");
  await expect(voiceSms).toContainText("Phút gọi");
  await expect(voiceSms).toContainText("Tin nhắn SMS");
  await expect(page.getByTestId("lookup-delay-note")).toContainText("độ trễ 1 - 2 giờ");

  const before = calls;
  await page.getByTestId("lookup-refresh").click();
  await expect.poll(() => calls).toBeGreaterThan(before);
});
