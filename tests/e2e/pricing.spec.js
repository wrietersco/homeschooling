// /pricing, the one page packages are shown on: a visitor, then a new family.
// Run: firebase emulators:exec --only auth,firestore,functions "playwright test pricing.spec"
import { expect, test } from "@playwright/test";
import { submitNewFamily, COLD_START_MS } from "./helpers/onboarding.js";

test("a visitor sees every price without signing in, at phone and desktop width", async ({ page }) => {
  test.setTimeout(120_000);
  for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/subscription#faq-h");
    await expect(page).toHaveURL(/\/pricing#faq-h$/);
    await expect(page.locator("[data-plan]")).toHaveCount(3, { timeout: COLD_START_MS });
    await expect(page.locator('[data-plan="basic"] .price')).toContainText("PKR");
    await expect(page.locator('[data-plan="basic"]').getByRole("link", { name: "Sign in to request" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Your package" })).toHaveCount(0);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `scrolls sideways at ${viewport.width}`).toBeLessThanOrEqual(1);
  }
});

test("a new family lands on pricing and requests a package", async ({ page }) => {
  await page.goto("/login?redirect=/pricing&mode=register");
  await page.getByLabel("Email").fill(`pricing.${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Family name").fill("Pricing Family");
  await submitNewFamily(page);
  await expect(page.getByRole("heading", { name: "Your package" })).toBeVisible();
  // a family page sends an inactive family back here, without looping
  await page.goto("/planner");
  await expect(page).toHaveURL(/\/pricing$/, { timeout: COLD_START_MS });
  await page.locator('[data-plan="basic"]').getByRole("button", { name: "Request this package" }).click();
  await expect(page.getByText("Awaiting superadmin review")).toBeVisible({ timeout: COLD_START_MS });
});
