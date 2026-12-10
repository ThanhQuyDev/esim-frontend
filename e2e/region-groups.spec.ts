import { test, expect, type Page } from "@playwright/test";

/**
 * Regions that share a name but cover a different number of countries
 * ("eSIM Châu Á" as a 13-country pack and as a 20-country pack) must appear as
 * ONE card in the storefront lists, linking to the group page `/esim-chau-a`.
 *
 * The homepage is a server component whose SSR fetch throws without a backend,
 * so the real DestinationsSection is mounted through the client harness
 * (`/esim-noi-dia/test?view=tab`) and driven against mocked APIs.
 */

const API_BASE = "http://localhost:3001";

function region(overrides: Record<string, unknown>) {
  return {
    id: 0,
    name: "",
    slug: "",
    slugVi: null,
    title: null,
    titleVi: null,
    avatarUrl: null,
    iconUrl: null,
    destinationCount: 0,
    fromPrice: null,
    isActive: true,
    createdAt: "",
    updatedAt: "",
    ...overrides,
  };
}

function dest(countryCode: string, title: string, titleVi: string) {
  return {
    countryCode,
    name: title,
    title,
    titleVi,
    slug: countryCode.toLowerCase(),
  };
}

/** Two same-named Asia packs + one unrelated Europe region. */
function regions() {
  return [
    region({
      id: 1,
      name: "Asia 13",
      titleVi: "eSIM Châu Á",
      title: "Asia eSIM",
      slug: "esim-chau-a-13-quoc-gia",
      slugVi: "esim-chau-a-13-quoc-gia",
      destinationCount: 13,
      fromPrice: 120000,
      destinations: [
        dest("JP", "Japan", "Nhật Bản"),
        dest("TH", "Thailand", "Thái Lan"),
      ],
    }),
    region({
      id: 2,
      name: "Asia 20",
      titleVi: "eSIM Châu Á",
      title: "Asia eSIM",
      slug: "esim-chau-a-20-quoc-gia",
      slugVi: "esim-chau-a-20-quoc-gia",
      destinationCount: 20,
      fromPrice: 99000,
      destinations: [
        dest("JP", "Japan", "Nhật Bản"),
        dest("TH", "Thailand", "Thái Lan"),
        dest("IN", "India", "Ấn Độ"),
      ],
    }),
    region({
      id: 3,
      name: "Europe",
      titleVi: "eSIM Châu Âu",
      title: "Europe eSIM",
      slug: "esim-chau-au",
      slugVi: "esim-chau-au",
      destinationCount: 30,
      fromPrice: 150000,
    }),
  ];
}

async function mockApi(page: Page) {
  await page.route(`${API_BASE}/api/v1/regions**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: regions(),
        total: 3,
        page: 1,
        limit: 100,
        hasNextPage: false,
      }),
    });
  });
  await page.route(`${API_BASE}/api/v1/destinations**`, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [],
        total: 0,
        page: 1,
        limit: 12,
        hasNextPage: false,
      }),
    });
  });
}

/**
 * Plans for whichever region slug is requested, recording each slug so a test
 * can tell which pack's plans were loaded.
 */
async function mockRegionPlans(page: Page, requested: string[], daily: Record<string, unknown>[] = []) {
  await page.route(`${API_BASE}/api/v1/plans/by-region/**`, async (route) => {
    const slug = decodeURIComponent(
      new URL(route.request().url()).pathname.split("/").pop() ?? "",
    );
    requested.push(slug);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        dataPlans: [
          {
            id: slug.length,
            provider: "esimaccess",
            providerPlanId: slug,
            name: `${slug} 3GB / 30day`,
            durationDays: 30,
            dataMb: 3072,
            costPrice: 0,
            price: 2,
            retailPrice: 2.6,
            currency: "USD",
            sms: 0,
            call: 0,
            type: "fixed",
            topUp: false,
            isCheapest: false,
            isActive: true,
            createdAt: "",
            updatedAt: "",
            vndPrice: 150000,
            isNonHkIp: false,
          },
        ],
        slowUnlimited: daily,
        fastUnlimited: [],
        dailyUnlimited: [],
        smsCallEsim: [],
        localEsim: [],
      }),
    });
  });
}

test.describe("Region group page — packs as the coverage step (#004, #067)", () => {
  // The final design (#067): packs are the radios of step 1 "Chọn phạm vi phủ
  // sóng", widest coverage first; plans swap in place under the same URL.
  const harness = (slug = "esim-chau-a") =>
    `/esim-noi-dia/test?view=region-tabs&slug=${slug}&lang=vi`;
  const pack = (page: Page, n: number) =>
    page.locator(".rgd .rng-o").filter({ hasText: `${n} nước` });

  test("switches between packs in place without changing the URL", async ({
    page,
  }) => {
    const requested: string[] = [];
    await mockApi(page);
    await mockRegionPlans(page, requested);

    await page.goto(harness());

    const p20 = pack(page, 20);
    const p13 = pack(page, 13);
    await expect(page.locator(".rgd .rng-o")).toHaveCount(2);
    await expect(page.locator(".rgd .rng-o").first()).toContainText("20 nước");
    await expect(p20).toContainText("99.000");

    // The widest pack opens first, with its own plans.
    await expect(p20).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".rgd #vBadge")).toHaveText("20 quốc gia");
    await expect.poll(() => requested).toContain("esim-chau-a-20-quoc-gia");

    const urlBefore = page.url();
    await p13.click();

    await expect(p13).toHaveAttribute("aria-checked", "true");
    await expect(p20).toHaveAttribute("aria-checked", "false");
    await expect(page.locator(".rgd #vBadge")).toHaveText("13 quốc gia");
    await expect.poll(() => requested).toContain("esim-chau-a-13-quoc-gia");
    // Radios, not links: nothing navigated.
    expect(page.url()).toBe(urlBefore);
  });

  test("arrow keys move between the packs", async ({ page }) => {
    await mockApi(page);
    await mockRegionPlans(page, []);

    await page.goto(harness());

    const p20 = pack(page, 20);
    const p13 = pack(page, 13);
    await p20.focus();
    await page.keyboard.press("ArrowRight");

    await expect(p13).toHaveAttribute("aria-checked", "true");
    await expect(p13).toBeFocused();
  });

  test("the country picker lists every pack's countries and opens the pack that covers them (#067)", async ({
    page,
  }) => {
    const requested: string[] = [];
    await mockApi(page);
    await mockRegionPlans(page, requested);

    await page.goto(harness("esim-chau-a-13-quoc-gia"));
    const p20 = pack(page, 20);
    const p13 = pack(page, 13);
    await expect(p13).toHaveAttribute("aria-checked", "true");

    await page.locator(".rgd #dpInput").click();
    const options = page.locator(".rgd .dp-o");
    // Union of both packs: JP, TH (both) + IN (20-country pack only).
    await expect(options).toHaveCount(3);
    await expect(options.filter({ hasText: "Ấn Độ" })).toContainText("Có ở gói 20 nước");

    await options.filter({ hasText: "Ấn Độ" }).click();
    await expect(p20).toHaveAttribute("aria-checked", "true");
    // Only the packs covering the picked countries stay on the row (#074).
    await expect(p13).toHaveCount(0);
    await expect(page.locator(".rgd #covAll")).toContainText("+1 phạm vi");
    await expect(page.locator(".rgd #dpTags .dp-tag")).toHaveText("Ấn Độ");
    await expect(page.locator(".rgd #destRes")).toContainText("Gói 20 nước phủ đủ Ấn Độ");
    await expect.poll(() => requested).toContain("esim-chau-a-20-quoc-gia");

    // Back on the smaller pack, the missing country is flagged with a way out.
    // The multi-select list stays open after a pick: close it first.
    await page.mouse.click(5, 5);
    await page.locator(".rgd #covAll").click();
    const missing = page.locator(".rgd #covList .cv-row", { hasText: "13 nước" });
    await expect(missing).toContainText("Thiếu Ấn Độ");
    await missing.click();
    await expect(p13).toHaveAttribute("data-miss", "true");
    await expect(page.locator(".rgd #destRes")).toContainText("Gói 13 nước chưa có Ấn Độ");
    await page.locator(".rgd #destRes .res-go").click();
    await expect(p20).toHaveAttribute("aria-checked", "true");
  });

  test("all-scopes popup: separators line up and Xóa hết clears every country (vande-0612 #046 C29)", async ({ page }) => {
    await mockApi(page);
    await mockRegionPlans(page, []);
    await page.goto(harness("esim-chau-a-13-quoc-gia"));

    await page.locator(".rgd #dpInput").click();
    const options = page.locator(".rgd .dp-o");
    await options.filter({ hasText: "Nhật Bản" }).click();
    await options.filter({ hasText: "Thái Lan" }).click();
    await options.filter({ hasText: "Ấn Độ" }).click();
    await page.mouse.click(5, 5);
    await expect(page.locator(".rgd #dpTags .dp-tag")).toHaveCount(3);

    await page.locator(".rgd #covAll").click();
    const seps = page.locator("#covOv #covList [data-testid=cv-sep]");
    await expect(seps.first()).toBeVisible();
    const xs = await seps.evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
    expect(new Set(xs).size).toBe(1);

    await page.locator("#covOv #cvClr").click();
    await expect(page.locator("#covOv #cvTags .dp-tag")).toHaveCount(0);
    await expect(page.locator(".rgd #dpTags .dp-tag")).toHaveCount(0);
  });

  test("a variant's own page opens on that pack", async ({ page }) => {
    const requested: string[] = [];
    await mockApi(page);
    await mockRegionPlans(page, requested);

    await page.goto(harness("esim-chau-a-13-quoc-gia"));

    await expect(pack(page, 13)).toHaveAttribute("aria-checked", "true");
    await expect.poll(() => requested).toContain("esim-chau-a-13-quoc-gia");
  });

  test("the trip days come first and pick the plan (#089)", async ({ page }) => {
    await mockApi(page);
    await mockRegionPlans(page, []);

    await page.goto(harness());
    // Only a 30-day plan is sold: the default 7-day trip opens on 30.
    await expect(page.locator(".rgd #tripIn")).toHaveValue("30");
    const chip = page.locator(".rgd #plans .chip[aria-checked=\"true\"]").first();
    await expect(chip).toContainText("3 GB");
    await expect(chip).toContainText("30 ngày");
    await expect(page.locator(".rgd #priceNet")).toContainText("150.000");
  });

  test("a day pass for several days costs what checkout charges (doitac-3010 #001)", async ({ page }) => {
    // eSIM Access 1 GB/day: 1 day retails at 50.000 đ on a cost of 30.000 đ;
    // the tier adds 20.000 đ once. 7 days = 7 × 30.000 + 20.000 = 230.000 đ,
    // not 7 × 50.000 = 350.000 đ (the margin counted every day).
    const dayPass = {
      id: 901, provider: "esimaccess", providerPlanId: "daily-1gb", name: "Asia 1GB/Day",
      durationDays: 1, dataMb: 1024, fupSpeed: "128kbps", costPrice: 1.2, price: 2, retailPrice: 2.6,
      currency: "USD", sms: 0, call: 0, type: "daily", topUp: false, isCheapest: false, isActive: true,
      createdAt: "", updatedAt: "", vndPrice: 50000, vndCostPrice: 30000, isAbleMultidate: true, isNonHkIp: false,
    };
    await page.route(`${API_BASE}/api/v1/plans/multiday-pricing**`, (route) =>
      route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify([{ minVnd: 0, maxVnd: 100000000, percentage: 0, fixedAmountVnd: 20000 }]) }),
    );
    await mockApi(page);
    await mockRegionPlans(page, [], [dayPass]);

    await page.goto(harness());
    await page.locator(".rgd #plans .chip").filter({ hasText: "1 GB" }).first().click();
    await page.locator(".rgd #tripIn").fill("7");
    await page.locator(".rgd #tripIn").blur();
    await expect(page.locator(".rgd #tripIn")).toHaveValue("7");
    await expect(page.locator(".rgd #priceNet")).toContainText("230.000");
  });

  test("a day pass is priced on the real cost, not the rounded one (vande-0411 #001)", async ({ page }) => {
    // 7 × 30.400 + 20.000 = 232.800 → 233.000 đ; on the shown 30.000 đ it was 230.000 đ.
    const dayPass = {
      id: 901, provider: "esimaccess", providerPlanId: "daily-1gb", name: "Asia 1GB/Day",
      durationDays: 1, dataMb: 1024, fupSpeed: "128kbps", costPrice: 1.2, price: 2, retailPrice: 2.6,
      currency: "USD", sms: 0, call: 0, type: "daily", topUp: false, isCheapest: false, isActive: true,
      createdAt: "", updatedAt: "", vndPrice: 50000, vndCostPrice: 30000, vndCostExact: 30400,
      isAbleMultidate: true, isNonHkIp: false,
    };
    await page.route(`${API_BASE}/api/v1/plans/multiday-pricing**`, (route) =>
      route.fulfill({ status: 200, contentType: "application/json",
        body: JSON.stringify([{ minVnd: 0, maxVnd: 100000000, percentage: 0, fixedAmountVnd: 20000 }]) }),
    );
    await mockApi(page);
    await mockRegionPlans(page, [], [dayPass]);

    await page.goto(harness());
    await page.locator(".rgd #plans .chip").filter({ hasText: "1 GB" }).first().click();
    await page.locator(".rgd #tripIn").fill("7");
    await page.locator(".rgd #tripIn").blur();
    await expect(page.locator(".rgd #tripIn")).toHaveValue("7");
    await expect(page.locator(".rgd #priceNet")).toContainText("233.000");
  });
});

test.describe("Region grouping — same name, different country count", () => {
  test("lists one card for the group and links to the group slug", async ({
    page,
  }) => {
    await mockApi(page);

    await page.goto("/esim-noi-dia/test?view=tab&lang=vi");
    await page.getByTestId("country-list-tab-chip-region").click();

    // The two Asia packs collapse into a single card at the group slug.
    const group = page.getByTestId("region-card-esim-chau-a");
    await expect(group).toBeVisible();
    // The button names the place alone, without "eSIM" (vande-1411 #021).
    await expect(group).toContainText("Châu Á");
    await expect(group).not.toContainText("eSIM");

    // …and the individual variants are no longer listed.
    await expect(
      page.getByTestId("region-card-esim-chau-a-13-quoc-gia"),
    ).toHaveCount(0);
    await expect(
      page.getByTestId("region-card-esim-chau-a-20-quoc-gia"),
    ).toHaveCount(0);

    // A region with no same-named sibling is untouched.
    await expect(page.getByTestId("region-card-esim-chau-au")).toBeVisible();
  });

  test("group card shows how many packs it stands for, at the cheapest price", async ({
    page,
  }) => {
    await mockApi(page);

    await page.goto("/esim-noi-dia/test?view=tab&lang=vi");
    await page.getByTestId("country-list-tab-chip-region").click();

    const group = page.getByTestId("region-card-esim-chau-a");
    // "2 lựa chọn" replaces the country count, which would be ambiguous here.
    await expect(group).toContainText("2 lựa chọn");
    // Cheapest across the two packs (99.000), not the first one (120.000).
    await expect(group).toContainText("99.000");

    // The ungrouped region keeps showing its country count.
    await expect(page.getByTestId("region-card-esim-chau-au")).toContainText(
      "30 điểm đến",
    );
  });

  test("group card href points at the shared slug prefix", async ({ page }) => {
    await mockApi(page);

    await page.goto("/esim-noi-dia/test?view=tab&lang=vi");
    await page.getByTestId("country-list-tab-chip-region").click();

    await expect(page.getByTestId("esim-chau-a")).toHaveAttribute(
      "href",
      "/esim-chau-a",
    );
  });
});
