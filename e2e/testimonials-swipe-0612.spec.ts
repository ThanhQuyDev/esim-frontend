import { test, expect, type Page } from "@playwright/test";

/** The reviews block on phones (vande-0612 #046 M33): wider card, finger swipe. */
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

async function swipe(page: Page, dx: number) {
  const track = page.getByTestId("testimonials-track");
  const box = (await track.boundingBox())!;
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width / 2;
  await track.evaluate(
    (el, { x0, y, dx }) => {
      const t = (x: number) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [t(x0)], changedTouches: [t(x0)] }));
      el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [t(x0 + dx)] }));
    },
    { x0, y, dx },
  );
}

test("the card sits 16px from the screen edge and a swipe turns the slide", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const section = page.getByTestId("section-Testimonials");
  await expect(async () => {
    await page.mouse.wheel(0, 1500);
    await expect(section).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 60_000 });
  await section.scrollIntoViewIfNeeded();

  const track = page.getByTestId("testimonials-track");
  const box = (await track.boundingBox())!;
  expect(Math.round(box.x)).toBe(16);
  expect(Math.round(390 - box.x - box.width)).toBe(16);

  const counter = section.getByText(/^1 \/ \d+$/);
  await expect(counter).toBeVisible();
  await swipe(page, -120);
  await expect(section.getByText(/^2 \/ \d+$/)).toBeVisible();
  await swipe(page, 120);
  await expect(section.getByText(/^1 \/ \d+$/)).toBeVisible();
  // A short move is not a swipe.
  await swipe(page, -15);
  await expect(section.getByText(/^1 \/ \d+$/)).toBeVisible();
});
