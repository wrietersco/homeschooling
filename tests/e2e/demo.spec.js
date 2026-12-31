// The public example family at /demo, signed out: every page at desktop and phone
// width, with no console error, no Cloud Function request and no Firestore write.
// Run: firebase emulators:exec --only auth,firestore "playwright test demo.spec"
import { test, expect } from "@playwright/test";
import { seedDemoFamily, ACTIVITIES } from "./helpers/demoFixture.js";

test.describe.configure({ mode: "serial" });
test.beforeAll(seedDemoFamily);

// Set DEMO_SHOTS to a folder to keep screenshots of the main pages.
const SHOTS = process.env.DEMO_SHOTS;

const WIDTHS = { desktop: { width: 1366, height: 900 }, phone: { width: 390, height: 844 } };

// What must never happen while the demo is open.
function watch(page) {
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("request", (r) => {
    const url = r.url();
    if (/:5001\/|cloudfunctions\.net|\.run\.app/.test(url)) problems.push(`callable: ${url}`);
    if (/Firestore\/Write\/|:commit|:batchWrite/.test(url)) problems.push(`write: ${url.slice(0, 120)}`);
    if (/generativelanguage|api\.openai\.com/.test(url)) problems.push(`model API: ${url.slice(0, 80)}`);
  });
  return problems;
}

const PAGES = [
  ["dashboard", /Al-Ikhlas together|Zayd/],
  ["profile", /The Siraj Family/],
  ["guardians", /Mariam Siraj/],
  ["children", /Zayd/],
  ["skills", /Careful listening/],
  ["curriculum", /Walking with the Prophet/],
  ["syllabus", /Al-Ikhlas/],
  ["planner", /Al-Ikhlas together/],
  ["session", /Al-Ikhlas together/],
  ...ACTIVITIES.map((a) => [`activity/${a.id}`, a.title]),
  ["guide", /when you start your own family/i],
  ["explore", /when you start your own family/i],
  ["phonics", /when you start your own family/i],
  ["platform/users", /when you start your own family/i],
  ["onboarding", /when you start your own family/i],
];

// buttons that would change something, spend money or contact someone
const FORBIDDEN = /^(\+ )?(add|edit|delete|remove|generate|regenerate|schedule|auto-schedule|invite|save|clear|build|create|share|change voice|ask|send)\b/i;

for (const [size, viewport] of Object.entries(WIDTHS)) {
  test(`signed out, every demo page is clean at ${size} width`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(viewport);
    const problems = watch(page);
    for (const [path, text] of PAGES) {
      await test.step(path, async () => {
        await page.goto(`/demo/${path}`);
        await expect(page).toHaveURL(new RegExp(`/demo/${path}$`));
        await expect(page.getByText("This is an example family")).toBeInViewport();
        await expect(page.locator("main, #app").getByText(text).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
        await page.waitForTimeout(700); // let listeners and late requests arrive
        const names = await page.locator("button:visible, a.btn:visible").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim()));
        expect(names.filter((n) => FORBIDDEN.test(n)), path).toEqual([]);
        await expect(page.getByText(/insufficient permissions|permission denied|something went wrong/i)).toHaveCount(0);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(1);
        const shot = { dashboard: "dashboard", planner: "planner", "activity/demo-quran-1": "activity" }[path];
        if (SHOTS && shot) await page.screenshot({ path: `${SHOTS}/${size}-${shot}.png` });
        expect(problems, path).toEqual([]);
      });
    }
  });
}

test("deep links, refresh, back and the way out work", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo\/dashboard$/);
  // let each page load before leaving it: a full load cut off half way logs a
  // network error from the page being left
  const shown = (text) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
  await shown("Al-Ikhlas together");
  await page.waitForTimeout(700);
  await page.goto("/demo/activity/demo-story-1");
  await shown("The year of the elephant");
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.getByText("The year of the elephant").first()).toBeVisible();
  // move on inside the app, then use the browser's Back button
  await page.locator("header.nav").getByRole("link", { name: "Planner", exact: true }).click();
  await expect(page.getByText("Al-Ikhlas together").filter({ visible: true }).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/demo\/activity\/demo-story-1$/);
  await expect(page.getByRole("link", { name: "Start your own" })).toHaveAttribute("href", "/login?mode=register");
  expect(problems).toEqual([]);
  await page.getByRole("link", { name: "Start your own" }).click();
  await expect(page.getByRole("button", { name: "Create account" })).toBeVisible();
});

test("playing an activity in the demo is kept in memory only", async ({ page }) => {
  const problems = watch(page);
  await page.goto("/demo/activity/demo-quran-1");
  await page.getByRole("button", { name: "Recite ayah" }).click();
  await page.locator(".aw-ar").first().click();
  await page.goto("/demo/session");
  await expect(page.getByText("Al-Ikhlas together").first()).toBeVisible();
  await page.getByRole("button", { name: /Zayd/ }).first().click();
  const done = page.getByRole("button", { name: /done/i }).first();
  if (await done.isEnabled()) await done.click();
  await page.waitForTimeout(1500);
  expect(problems).toEqual([]);
});

test("pricing, under its old or new address, leaves the demo", async ({ page }) => {
  for (const path of ["pricing", "subscription"]) {
    await page.goto(`/demo/${path}`);
    await expect(page).toHaveURL(/:\d+\/pricing$/);
    await expect(page.getByRole("heading", { name: "Packages and prices" })).toBeVisible();
    await expect(page.getByText("This is an example family")).toHaveCount(0);
  }
});

test("the homepage offers the example to a signed-out visitor", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See a live example" }).click();
  await expect(page).toHaveURL(/\/demo\/dashboard$/);
  await expect(page.getByText("This is an example family")).toBeVisible();
});

test("a signed-in user sees the demo and keeps their own session", async ({ page }) => {
  const email = `demo.${Date.now()}@example.com`;
  await page.goto("/login?mode=register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);

  const problems = watch(page);
  await page.goto("/demo/profile");
  await expect(page.getByText("The Siraj Family").first()).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  await page.waitForTimeout(700);
  expect(problems).toEqual([]);

  await page.goto("/");
  await expect(page.locator("header.nav").getByRole("link", { name: "Sign in" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "See a live example" })).toHaveCount(0);
});
