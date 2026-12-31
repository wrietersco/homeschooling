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
  ["Addition", "/games/math/add.html?from=/games", "#backBtn"],
  ["Multiplication", "/games/math/multiply.html?from=/games", "#backBtn"],
  ["Division Playland", "/games/math/division.html?from=/games", "#backBtn"],
  ["Break & Share", "/games/math/share.html?from=/games", "#backBtn"],
  ["Fractions", "/games/math/fractions.html?from=/games", "#backBtn"],
]) {
  test(`${name} opens signed out`, async ({ page }) => {
    const problems = watch(page);
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    expect(new URL(page.url()).pathname).not.toContain("/login");
    expect(problems.filter((p) => !p.startsWith("console:"))).toEqual([]);
  });
}

const HUB = "/games/math/index.html?from=/games";
const CARDS = [
  ["add", "Addition"],
  ["multiply", "Multiplication"],
  ["division", "Division Playland"],
  ["share", "Break & Share"],
  ["fractions", "Fractions"],
];
for (const [size, viewport] of Object.entries(WIDTHS)) {
  test.describe(() => {
    test.use({ viewport, hasTouch: size === "phone", isMobile: size === "phone" });

    test(`the hub has five games to play, in order, at ${size} width`, async ({ page }) => {
      const problems = watch(page);
      await page.goto(HUB);
      await expect(page.locator("a.gameCard .gname")).toHaveText(CARDS.map(([, name]) => name));
      await expect(page.locator("a.gameCard .play")).toHaveCount(5);
      await expect(page.getByText("Coming soon")).toHaveCount(0);
      // the pizza slice is drawn here: the emoji one carries pepperoni
      await expect(page.locator("a.gameCard.fractions .icon svg")).toBeVisible();
      expect(await page.content()).not.toContain("🍕");
      const colours = await page.locator("a.gameCard .icon").evaluateAll((icons) => icons.map((e) => getComputedStyle(e).backgroundImage));
      expect(new Set(colours).size).toBe(5);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await page.waitForTimeout(900); // the cards pop in
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${size}-hub.png`, fullPage: true });
      expect(problems.filter((p) => !p.startsWith("console:"))).toEqual([]);
    });

    for (const [id, name] of CARDS) {
      test(`${name}: its card opens it signed out, and home and Back return, at ${size} width`, async ({ page }) => {
        const problems = watch(page);
        const hub = /\/games\/math\/index\.html\?from=\/games$/;
        const game = new RegExp(`/games/math/${id === "division" ? "division" : id}\\.html\\?from=/games`);
        // the home button is the game's own; its intro lies over it, with "All Games" instead
        const home = async () => {
          const intro = page.locator(".introBack");
          await (await intro.isVisible() ? intro : page.locator("#backBtn")).click();
        };
        await page.goto(HUB);
        await page.locator(`a.gameCard.${id}`).click();
        await expect(page).toHaveURL(game);
        await expect(page.locator("#backBtn")).toHaveAttribute("href", /index\.html\?from=\/games$/);
        await home();
        await expect(page).toHaveURL(hub);
        await expect(page.locator("#returnPill")).toHaveAttribute("href", "/games");
        await page.locator(`a.gameCard.${id}`).click();
        await expect(page).toHaveURL(game);
        await page.goBack();
        await expect(page).toHaveURL(hub);
        expect(problems.filter((p) => !p.startsWith("console:"))).toEqual([]);
      });
    }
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
