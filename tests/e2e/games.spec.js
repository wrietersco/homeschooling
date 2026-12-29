import { test, expect } from "@playwright/test";

// /games is open to anyone; the games that need a family still ask for sign-in.
const WIDTHS = { desktop: { width: 1366, height: 900 }, phone: { width: 390, height: 844 } };
// Set GAMES_SHOTS to a folder to keep screenshots.
const SHOTS = process.env.GAMES_SHOTS;

function watch(page) {
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`error: ${e.message}`));
  // callables: the emulator's port locally, cloudfunctions.net live
  page.on("request", (r) => { if (/:5001\/|cloudfunctions\.net/.test(r.url())) problems.push(`callable: ${r.url()}`); });
  return problems;
}

for (const [size, viewport] of Object.entries(WIDTHS)) {
  test(`signed out, /games opens cleanly at ${size} width`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const problems = watch(page);
    await page.goto("/games");
    await expect(page.locator(".card h2")).toHaveText(["Wikido", "Math Games", "Explore", "Phonics"]);
    await expect(page).toHaveURL(/\/games$/);
    await expect(page.locator(".card .lock")).toHaveText(["Sign in", "Sign in"]);
    await page.waitForTimeout(1200); // the cards pop in; late requests arrive
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    if (size === "phone") await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator("header.nav").getByRole("link", { name: "Games", exact: true })).toBeVisible();
    if (size === "phone") await page.getByRole("button", { name: "Close menu" }).click();
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${size}-games.png`, fullPage: true });
    expect(problems).toEqual([]);
  });
}

for (const [name, path, ready] of [
  ["Wikido", "/wikido", ".wd-shelf-title"],
  ["Math Games", "/games/math/index.html?from=/games", "a.gameCard.division"],
  ["Division Playland", "/games/math/division.html?from=/games", "#backBtn"],
  ["Break & Share", "/games/math/share.html?from=/games", "#backBtn"],
]) {
  test(`${name} opens signed out`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    expect(new URL(page.url()).pathname).not.toContain("/login");
    expect(problems.filter((p) => !p.startsWith("console:"))).toEqual([]);
  });
}

for (const path of ["/explore", "/phonics"]) {
  test(`${path} still asks a visitor to sign in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?redirect=(%2F|/)${path.slice(1)}$`));
  });
}

test("the homepage and the example family lead straight to the public page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Games", exact: true }).first().click();
  await expect(page).toHaveURL(/:\d+\/games$/);
  await expect(page.locator(".card h2").first()).toHaveText("Wikido");

  await page.goto("/demo/dashboard");
  await expect(page.getByText("This is an example family")).toBeVisible();
  await page.goto("/demo/games");
  await expect(page).toHaveURL(/:\d+\/games$/);
  await expect(page.getByText("This is an example family")).toHaveCount(0);
});
