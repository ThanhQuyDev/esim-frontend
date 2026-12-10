import { test, expect, type Page } from "@playwright/test";

/**
 * Frontend Playwright tests for the "eSIM nội địa" (domestic eSIM) feature.
 *
 * Exercises the real components against a fully mocked plans API — no backend,
 * Postgres, or OnePay involved:
 *   - GET /api/v1/plans/local-carriers        → carrier cards (grouped by provider)
 *   - GET /api/v1/plans/local/:carrier        → grouped plans for the detail page
 *
 * What they verify (the code changed in this task):
 *   1. Homepage "eSIM nội địa" tab renders carrier cards grouped dynamically.
 *   2. Detail page /esim-[carrier] renders high-speed + unlimited plans,
 *      shows the carrier phone-prefix + eKYC, and selecting a plan updates price
 *      from `vndPrice` (no FE price multiplication).
 */

const API_BASE = "http://localhost:3001";

interface MockLocalCarrier {
  provider: string;
  fromVndPrice: number;
  planCount: number;
}

function carriers(): MockLocalCarrier[] {
  return [
    { provider: "wintel", fromVndPrice: 49000, planCount: 6 },
    { provider: "itel", fromVndPrice: 47000, planCount: 4 },
    { provider: "vnsky", fromVndPrice: 48000, planCount: 3 },
  ];
}

/** Minimal Plan shape the detail page reads. */
function plan(overrides: Record<string, unknown>) {
  return {
    id: 0,
    provider: "wintel",
    providerPlanId: "x",
    name: "",
    durationDays: 30,
    dataMb: 3072,
    costPrice: 0,
    price: 2,
    retailPrice: 2.6,
    currency: "VND",
    sms: 1,
    call: 1,
    type: "fixed",
    topUp: false,
    isCheapest: false,
    isActive: true,
    createdAt: "",
    updatedAt: "",
    vndPrice: 69000,
    isLocalInventory: true,
    isKyc: true,
    speed: "4G",
    ...overrides,
  };
}

/** Grouped response — for a carrier, all plans land in `localEsim`. */
function groupedPlans() {
  return {
    dataPlans: [],
    slowUnlimited: [],
    fastUnlimited: [],
    dailyUnlimited: [],
    smsCallEsim: [],
    localEsim: [
      plan({ id: 101, name: "WIN69X 30 ngày", vndPrice: 69000, durationDays: 30, type: "fixed", speed: "4G", tags: ["Phổ biến"], hotSpot: true, hotSpotAllow: "7GB" }),
      plan({ id: 102, name: "5G99C 30 ngày", vndPrice: 99000, durationDays: 30, type: "fixed", speed: "5G", dataMb: 6144 }),
      plan({ id: 201, name: "WINUNL 30 ngày", vndPrice: 129000, durationDays: 30, type: "unlimited", dataMb: 0, tags: ["Best Seller"] }),
    ],
  };
}

/** No public voucher: the price under test is the plan's own (a live voucher made it race). */
async function noVouchers(page: Page) {
  await page.route(`${API_BASE}/api/v1/coupons**`, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], hasNextPage: false }) }),
  );
}

async function mockLocalApi(page: Page, carrier = "wintel") {
  await noVouchers(page);
  await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(carriers()),
    });
  });
  await page.route(`${API_BASE}/api/v1/plans/local/${carrier}**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(groupedPlans()),
    });
  });
}

test.describe("Homepage — eSIM nội địa tab", () => {
  test("renders carrier cards grouped from provider", async ({ page }) => {
    await mockLocalApi(page);
    // A fixed rate, so the dollar price below does not drift with the market.
    await page.route("https://open.er-api.com/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ conversion_rates: { VND: 25500 } }),
      }),
    );

    // Homepage is a server component whose SSR landing fetch would throw when
    // the backend is down, so we mount the real DestinationsSection via the
    // client harness (?view=tab) and drive its tab from there.
    await page.goto("/en/esim-noi-dia/test?view=tab&lang=en");
    await page.getByTestId("country-list-tab-chip-local").click();

    // All three mocked carriers render as cards, cheapest-first.
    await expect(page.getByTestId("local-carrier-card-wintel")).toBeVisible();
    await expect(page.getByTestId("local-carrier-card-itel")).toBeVisible();
    await expect(page.getByTestId("local-carrier-card-vnsky")).toBeVisible();

    // Card shows the "from" price + infra — in dollars on the English site
    // (doitac-1410 #073); 49.000đ at the fallback rate of 25.500đ.
    await expect(page.getByTestId("local-carrier-card-wintel")).toContainText("$1.92");
    await expect(page.getByTestId("local-carrier-card-wintel")).not.toContainText("đ");

    // Card links to the detail route.
    await expect(page.getByTestId("local-carrier-card-wintel")).toHaveAttribute(
      "href",
      "/en/esim-wintel",
    );
  });

  test("matches the final design: wordmark logos, flag on the tab (#066, #071)", async ({ page }) => {
    await mockLocalApi(page);
    await page.goto("/esim-noi-dia/test?view=tab&lang=vi");
    const tab = page.getByTestId("country-list-tab-chip-local");
    await tab.click();

    await expect(tab.locator("svg")).toHaveCount(1);
    // "Nội địa" beside the flag, and v3 has no note line (vande-0411 #071).
    await expect(tab).toHaveText("Nội địa");
    await expect(page.getByTestId("local-tab-note")).toHaveCount(0);
    // The carrier's wordmark, not two-letter initials ("WI", "IT").
    await expect(page.getByTestId("local-carrier-card-wintel").locator("span").first()).toHaveText("Wintel");
    await expect(page.getByTestId("local-carrier-card-itel").locator("span").first()).toHaveText("itel");
    await expect(page.getByTestId("local-carrier-card-vnsky")).toContainText("Hạ tầng MobiFone");
  });
});

test.describe("Carrier page address (vande-0411 #072)", () => {
  for (const [from, to] of [
    ["/esim-noi-dia/itel", "/esim-itel"],
    ["/en/domestic-esim/itel", "/en/esim-itel"],
    ["/en/esim-noi-dia/ITEL", "/en/esim-itel"],
  ]) {
    test(`${from} moved permanently to ${to}`, async ({ request }) => {
      const res = await request.get(from, { maxRedirects: 0 });
      expect(res.status()).toBe(301);
      expect(new URL(res.headers().location, "http://x").pathname).toBe(to);
    });
  }

  test("the test harness keeps its address", async ({ request }) => {
    const res = await request.get("/esim-noi-dia/test", { maxRedirects: 0 });
    expect(res.status()).toBe(200);
  });
});

test.describe("Search — domestic eSIM suggestions", () => {
  /** Destination/region search endpoints return nothing, so only local hits show. */
  async function mockEmptySearch(page: Page) {
    for (const path of ["/api/v1/destinations", "/api/v1/regions"]) {
      await page.route(`${API_BASE}${path}**`, async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: [], total: 0, page: 1, limit: 20 }),
        });
      });
    }
  }

  test("typing 'việt nam' surfaces every domestic carrier", async ({ page }) => {
    await mockLocalApi(page);
    await mockEmptySearch(page);

    await page.goto("/esim-noi-dia/test?view=search&lang=vi");
    await page.getByTestId("search-input").fill("việt nam");

    await expect(page.getByTestId("search-local-carrier-wintel")).toBeVisible();
    await expect(page.getByTestId("search-local-carrier-itel")).toBeVisible();
    await expect(page.getByTestId("search-local-carrier-vnsky")).toBeVisible();

    // Card links to the Vietnamese detail route and shows the "from" price.
    await expect(page.getByTestId("search-local-carrier-wintel")).toHaveAttribute(
      "href",
      "/esim-wintel",
    );
    await expect(page.getByTestId("search-local-carrier-wintel")).toContainText("49.000₫");

    // The generic "no destinations found" empty state must not win.
    await expect(page.getByText("Không tìm thấy điểm đến")).toHaveCount(0);
  });

  test("accent-free 'esim noi dia' and a carrier name both match", async ({ page }) => {
    await mockLocalApi(page);
    await mockEmptySearch(page);

    await page.goto("/esim-noi-dia/test?view=search&lang=vi");

    await page.getByTestId("search-input").fill("esim noi dia");
    await expect(page.getByTestId("search-local-carrier-itel")).toBeVisible();

    // A brand query narrows to that carrier only.
    await page.getByTestId("search-input").fill("vnsky");
    await expect(page.getByTestId("search-local-carrier-vnsky")).toBeVisible();
    await expect(page.getByTestId("search-local-carrier-wintel")).toHaveCount(0);
  });

  test("an unrelated destination query shows no domestic carriers", async ({ page }) => {
    await mockLocalApi(page);
    await mockEmptySearch(page);

    await page.goto("/esim-noi-dia/test?view=search&lang=vi");
    await page.getByTestId("search-input").fill("nhật bản");

    await expect(page.getByText("Không tìm thấy điểm đến")).toBeVisible();
    await expect(page.getByTestId("search-local-carrier-wintel")).toHaveCount(0);
  });
});

test.describe("Detail — LocalEsimDetail (via client harness)", () => {
  // The real /esim-noi-dia/[carrier] page is a server component whose SSR
  // fetch Playwright cannot intercept, so we mount the real detail component
  // client-side via the test-only harness (/esim-noi-dia/test), which fetches
  // plans through the mocked network layer.
  test("renders plans, phone prefix, eKYC, and price from vndPrice", async ({ page }) => {
    await mockLocalApi(page, "wintel");

    // Vietnamese, so the price reads in đồng; the English page shows dollars
    // (vande-1411 #020, cross-blocks-1411.spec.ts).
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    // The page renders the design's desktop and mobile layouts; at this
    // viewport the desktop one (.ndd) is the visible one (#066).
    const d = page.locator(".ndd");

    // High-speed + unlimited plan cards render.
    await expect(d.getByTestId("local-plan-101")).toBeVisible();
    await expect(d.getByTestId("local-plan-102")).toBeVisible();
    await expect(d.getByTestId("local-plan-201")).toBeVisible();

    // Carrier phone-prefix pill (Wintel = 055) from carrier-meta.
    await expect(d.getByText("Đầu số 055")).toBeVisible();

    // First plan auto-selected → price header shows its vndPrice (69.000).
    await expect(d.locator("#priceNet")).toContainText("69.000");

    // Select the unlimited plan → price updates to its vndPrice (129.000), not multiplied.
    await d.getByTestId("local-plan-201").click();
    await expect(d.locator("#priceNet")).toContainText("129.000");
  });

  /**
   * `plan.hotSpotAllow` already carries its unit ("7GB"); the pill used to
   * append its own "GB" and render "7GBGB/day".
   */
  test("should render the hotspot allowance without duplicating its unit", async ({
    page,
  }) => {
    await mockLocalApi(page, "wintel");

    await page.goto("/en/esim-noi-dia/test?carrier=wintel&lang=en");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    await expect(page.locator(".ndd #specHotspot")).toHaveText("7 GB/day");
    await expect(page.getByText(/GBGB/)).toHaveCount(0);
  });

  /**
   * The round brand badge shows a single initial ("W"), as in the design —
   * `carrierInitial()` exists for exactly this and had been bypassed by an
   * inline two-character slice that rendered "WI".
   */
  test("should show a single-letter brand initial in the hero badge", async ({
    page,
  }) => {
    await mockLocalApi(page, "wintel");

    await page.goto("/en/esim-noi-dia/test?carrier=wintel&lang=en");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    await expect(page.locator(".ndd .pic-title-row .nd-logo")).toHaveText("W");
    await expect(page.getByText("WI", { exact: true })).toHaveCount(0);
  });

  test("unknown carrier still renders shell via carrier-meta fallback", async ({ page }) => {
    // local-carriers resolves; the carrier plans endpoint returns empty groups.
    await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(carriers()) });
    });
    await page.route(`${API_BASE}/api/v1/plans/local/ghost**`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          dataPlans: [], slowUnlimited: [], fastUnlimited: [],
          dailyUnlimited: [], smsCallEsim: [], localEsim: [],
        }),
      });
    });

    await page.goto("/en/esim-noi-dia/test?carrier=ghost&lang=en");
    // Falls back to an uppercase label, so the shell renders without crashing.
    await expect(page.getByText("eSIM GHOST").first()).toBeVisible();
  });
});

test.describe("Domestic stock — sold-out plans", () => {
  /**
   * Only local inventory is a finite pile of pre-loaded eSIMs, so only it can
   * run out (#040). A sold-out plan must stay visible but be unselectable —
   * hiding it loses the "we normally sell this" signal, leaving it selectable
   * fails at checkout.
   */
  function stockedGroups() {
    return {
      dataPlans: [],
      slowUnlimited: [],
      fastUnlimited: [],
      dailyUnlimited: [],
      smsCallEsim: [],
      localEsim: [
        plan({ id: 301, name: "Còn hàng", vndPrice: 69000, availableStock: 5 }),
        plan({ id: 302, name: "Hết hàng", vndPrice: 99000, availableStock: 0 }),
      ],
    };
  }

  test("greys out and disables a plan with no stock left", async ({ page }) => {
    await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(carriers()) });
    });
    await page.route(`${API_BASE}/api/v1/plans/local/wintel**`, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(stockedGroups()) });
    });

    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    const d = page.locator(".ndd");
    const soldOut = d.getByTestId("local-plan-302");
    await expect(soldOut).toBeVisible();
    await expect(soldOut).toHaveAttribute("data-sold-out", "true");
    await expect(soldOut).toBeDisabled();
    await expect(soldOut).toContainText("Tạm hết hàng");

    // The in-stock one stays fully usable.
    const inStock = d.getByTestId("local-plan-301");
    await expect(inStock).toBeEnabled();
    await expect(inStock).not.toHaveAttribute("data-sold-out", "true");
  });

  test("auto-selects an in-stock plan, never the sold-out one", async ({ page }) => {
    await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(carriers()) });
    });
    await page.route(`${API_BASE}/api/v1/plans/local/wintel**`, async (route) => {
      // Sold-out plan listed FIRST — the old code would have selected it.
      const groups = stockedGroups();
      groups.localEsim.reverse();
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(groups) });
    });

    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    // Price header shows the in-stock plan's price, not the sold-out one's.
    await expect(page.locator(".ndd #priceNet")).toContainText("69.000");
  });

  test("never marks an API provider's plan as sold out", async ({ page }) => {
    await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(carriers()) });
    });
    await page.route(`${API_BASE}/api/v1/plans/local/wintel**`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ...stockedGroups(),
          // No stock figure at all: an API provider mints eSIMs on demand.
          localEsim: [plan({ id: 401, name: "Airalo-style", vndPrice: 50000, isLocalInventory: false })],
        }),
      });
    });

    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    await expect(page.getByTestId("local-test-meta")).toBeVisible();

    await expect(page.locator(".ndd").getByTestId("local-plan-401")).toBeEnabled();
  });
});

function offer(overrides: Record<string, unknown>) {
  return {
    firstCycleDataMb: 7168,
    recurringDataMb: 7168,
    dataPeriod: "daily",
    bundleType: "daily",
    offNetMinutes: 30,
    onNetMinutes: 300,
    domesticMinutes: 0,
    offNetSms: 0,
    onNetSms: 0,
    zeroRatedSocial: false,
    cycleFeeVnd: 119000,
    cycleMonths: 1,
    supportPhone: "Đầu số 055",
    ...overrides,
  };
}

async function mockOffers(page: Page) {
  await noVouchers(page);
  await page.route(`${API_BASE}/api/v1/plans/local-carriers`, async (route) => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(carriers()) });
  });
  await page.route(`${API_BASE}/api/v1/plans/local/wintel**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        dataPlans: [], slowUnlimited: [], fastUnlimited: [], dailyUnlimited: [], smsCallEsim: [],
        localEsim: [
          // Same offer sold for 1 and for 12 months → one card, two cycles.
          plan({ id: 501, providerPlanId: "WIN119P", type: "daily", vndPrice: 219000, domesticOffer: offer({}) }),
          plan({ id: 502, providerPlanId: "12WIN119P", type: "daily", vndPrice: 1500000, durationDays: 360, domesticOffer: offer({ cycleFeeVnd: 1428000, cycleMonths: 12 }) }),
          // Less data from the second month on.
          plan({ id: 503, providerPlanId: "5G109C", type: "daily", speed: "5G", vndPrice: 209000, domesticOffer: offer({ recurringDataMb: 4096, offNetMinutes: 0, onNetMinutes: 0, domesticMinutes: 10, zeroRatedSocial: true }) }),
          // A monthly allowance (iTel MAY35S): no daily reset.
          plan({ id: 504, providerPlanId: "MAY35S", type: "fixed", vndPrice: 230000, domesticOffer: offer({ dataPeriod: "month", bundleType: "fixed", firstCycleDataMb: 10240, recurringDataMb: 10240, offNetMinutes: 0, onNetMinutes: 0, domesticMinutes: 10 }) }),
        ],
      }),
    });
  });
}

test.describe("Domestic template perks and cycles (#066)", () => {
  test("shows minutes by network and the second-cycle data", async ({ page }) => {
    await mockOffers(page);
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const d = page.locator(".ndd");

    const win = d.getByTestId("local-plan-501");
    await expect(win).toContainText("7 GB/ngày");
    await expect(win).toContainText("30 phút ngoại mạng");
    await expect(win).toContainText("300 phút nội mạng");
    // v65+: the first cycle is said once, under the cycle chips (vande-2011 #032, spec D3.1).
    await expect(d.locator("#cycHint")).toContainText("Giá eSIM đã gồm cước 30 ngày đầu");

    const vnsky = d.getByTestId("local-plan-503");
    await expect(vnsky).toContainText("10 phút trong nước");
    await expect(vnsky).toContainText("Miễn phí data mạng xã hội");
    await expect(vnsky).toContainText("Từ chu kỳ thứ 2: 4 GB/ngày");
    await expect(vnsky.locator(".ndp-g")).toHaveText("5G");

    // Three cards: the 12-month variant lives in the cycle chips.
    await expect(d.locator(".ndp")).toHaveCount(3);
    await expect(d.locator("#specFee")).toHaveText("119.000₫/30 ngày");
  });

  test("the cycle picker switches to the 12-month plan and its price", async ({ page }) => {
    await mockOffers(page);
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const d = page.locator(".ndd");

    await expect(d.locator("#priceNet")).toContainText("219.000");
    // v70: four chips in place of the drop-down (vande-2011 #032, spec D5.2).
    await d.locator('#cycChips [data-m="360"]').click();

    await expect(d.locator('#cycChips [data-m="360"]')).toHaveAttribute("aria-checked", "true");
    await expect(d.locator("#priceNet")).toContainText("1.500.000");
    await expect(d.locator("#cycHint")).toContainText("360 ngày");
    await expect(d.locator("#specFee")).toHaveText("1.428.000₫/360 ngày");
  });
});

test.describe("Domestic plan details as they really are (vande-0612 #046 C30)", () => {
  test("the card's i icons show a black bubble on hover", async ({ page }) => {
    await mockOffers(page);
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const tip = page.locator(".ndd").getByTestId("local-plan-503").locator(".tip").first();
    await expect(tip).toHaveAttribute("data-tip", /10 phút gọi/);
    const bubble = page.locator(".ndd .nd-tip");
    await expect(bubble).not.toHaveClass(/\bon\b/);
    await tip.hover();
    await expect(bubble).toHaveClass(/\bon\b/);
    await expect(bubble).toContainText("10 phút gọi áp dụng cho tất cả cuộc gọi");
    await expect(bubble).toHaveCSS("background-color", "rgb(26, 26, 26)");
    // Above the icon.
    const [b, t] = [await bubble.boundingBox(), await tip.boundingBox()];
    expect(b!.y + b!.height).toBeLessThanOrEqual(t!.y);
    // Moving away hides it; a tap pins it without picking the plan.
    await page.mouse.move(5, 5);
    await expect(bubble).not.toHaveClass(/\bon\b/);
    await tip.click();
    await expect(bubble).toHaveClass(/\bon\b/);
    await expect(page.locator(".ndd").getByTestId("local-plan-503")).toHaveAttribute("aria-checked", "false");
  });

  test("calls and other perks list the plan's real allowances", async ({ page }) => {
    await mockOffers(page);
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const d = page.locator(".ndd");

    await expect(d.getByTestId("spec-calls")).toContainText("30 phút ngoại mạng");
    await expect(d.getByTestId("spec-calls")).toContainText("300 phút nội mạng");
    await expect(d.getByTestId("spec-perks")).toHaveCount(0);

    await d.getByTestId("local-plan-503").click();
    await expect(d.getByTestId("spec-calls")).toContainText("10 phút trong nước");
    await expect(d.getByTestId("spec-perks")).toContainText("Miễn phí data mạng xã hội");
  });

  test("delivery: the reset hour only for a daily allowance, no install-time start", async ({ page }) => {
    await mockOffers(page);
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const d = page.locator(".ndd");
    await d.getByRole("tab", { name: "Giao hàng & Kích hoạt" }).click();

    await expect(d.getByTestId("daily-reset")).toContainText("00:00 mỗi ngày");
    await expect(d.getByTestId("daily-reset")).toContainText("giờ Việt Nam (UTC+7)");
    await expect(d.getByTestId("plan-validity-start")).toHaveCount(0);

    await d.getByTestId("local-plan-504").click();
    await expect(d.getByTestId("daily-reset")).toHaveCount(0);
  });
});

test.describe("Thời điểm bắt đầu tính gói (vande-0411 #026)", () => {
  // Every plan in the mocked groups, on the supplier's value.
  const withStart = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(withStart)
      : value && typeof value === "object"
        ? {
            ...Object.fromEntries(
              Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, withStart(v)]),
            ),
            ...("vndPrice" in (value as object) ? { validityStart: "installation" } : {}),
          }
        : value;

  async function openDelivery(page: Page, plans: unknown) {
    await mockLocalApi(page);
    await page.route(`${API_BASE}/api/v1/plans/local/wintel**`, (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(plans),
      }),
    );
    await page.goto("/esim-noi-dia/test?view=detail&carrier=wintel&lang=vi");
    await page.getByRole("tab", { name: "Giao hàng & Kích hoạt" }).first().click();
  }

  test("a domestic eSIM leaves it out even when the supplier says (vande-0612 #046 C30)", async ({ page }) => {
    await openDelivery(page, withStart(groupedPlans()));

    await expect(page.getByTestId("plan-validity-start")).toHaveCount(0);
  });

  test("leaves the row out until the supplier has said", async ({ page }) => {
    await openDelivery(page, groupedPlans());

    await expect(page.getByTestId("plan-validity-start")).toHaveCount(0);
  });
});

test.describe("Device check selects on the domestic page (vande-0612 #046 C27)", () => {
  test("framed like the design, and the pointer moves the highlight", async ({ page }) => {
    await mockLocalApi(page, "wintel");
    await page.goto("/esim-noi-dia/test?carrier=wintel&lang=vi");
    const d = page.locator(".ndd");
    await d.locator("#dcT2").click();
    const brand = d.locator("#dcBrandBtn");
    await expect(brand).toBeVisible();
    // The frame the domestic stylesheet used to lack.
    await expect(brand).toHaveCSS("border-top-width", "1px");
    await expect(brand).toHaveCSS("border-top-color", "rgb(209, 209, 214)");
    await expect(d.locator("#dcModelBtn")).toHaveCSS("background-color", "rgb(245, 245, 247)");

    await brand.click();
    const list = d.locator("#dcBrandList");
    await expect(list).toHaveCSS("position", "absolute");
    const second = list.locator('[role="option"]').nth(1);
    await second.hover();
    await expect(second).toHaveClass(/is-act/);
    await expect(second).toHaveCSS("background-color", "rgb(245, 245, 247)");
  });
});
