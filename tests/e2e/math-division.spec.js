import { test, expect } from "@playwright/test";

// Division Playland (static vanilla-JS game under /games/math/).
// Covers the three ruler promises: any size fits the canvas, millimetres
// always exist and reveal with zoom, and division works with decimals.

const PAGE = "/games/math/division.html?from=/games";

async function startGame(page) {
  await page.goto(PAGE);
  // the Start button pulses forever, which reads as "unstable" to Playwright
  await page.click("#btnStart", { force: true });
  await page.locator(".scale").first().waitFor();
  await page.waitForTimeout(1000); // drop-in + fit animation
}

async function typeOnPad(page, keys) {
  for (const k of keys) {
    await page.locator("#pad .key", { hasText: k }).click();
  }
  await page.locator("#pad .key.ok").click();
}

async function setSize(page, digits) {
  await page.locator(".scale").first().click();
  await page.waitForTimeout(350); // jiggle
  await page.click("#tRuler");
  await expect(page.locator("#modal")).toBeVisible();
  await typeOnPad(page, digits);
  await page.waitForTimeout(1700); // resize tween + refit
}

const mmOpacity = page =>
  page.evaluate(() => {
    const p = document.querySelector(".scale .tick.mm");
    return p ? parseFloat(p.style.opacity || "0") : -1;
  });

test("small rulers fill the canvas; longer than 100 cm just gets longer", async ({ page }) => {
  await startGame(page);
  const vp = page.viewportSize();

  for (const size of ["1", "500", "2.5"]) {
    await setSize(page, [...size]);
    await expect(page.locator("#overlay .lenlabel").first()).toHaveText(
      new RegExp(`^${size.replace(".", "\\.")} cm$`)
    );
    const box = await page.locator(".scale .body").first().boundingBox();
    expect(box.width, `${size} cm ruler should fill a good part of the width`)
      .toBeGreaterThan(vp.width * 0.3);
    expect(box.x).toBeGreaterThanOrEqual(-2);
    if (size === "500") {
      expect(box.width, "500 cm is not squeezed into the screen").toBeGreaterThan(vp.width * 1.5);
      await page.click("#tFit"); // Fit still shows the whole thing
      await page.waitForTimeout(900);
      const all = await page.locator(".scale .body").first().boundingBox();
      expect(all.x + all.width).toBeLessThanOrEqual(vp.width + 2);
    } else expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 2);
  }
});

test("a 1 cm scale clearly shows its millimetres", async ({ page }) => {
  await startGame(page);
  await setSize(page, ["1"]);

  // mm tick path exists and is fully in focus at fit zoom
  expect(await mmOpacity(page)).toBeGreaterThanOrEqual(0.6);
  // every millimetre line is labelled with its decimal-centimetre value
  const mmNums = await page.locator("#overlay .mmnum").allTextContents();
  expect(mmNums).toEqual(["0.1", "0.2", "0.3", "0.4", "0.5", "0.6", "0.7", "0.8", "0.9"]);
  await expect(page.locator("#mmLegend")).toBeVisible();
});

test("millimetres are always there and reveal as the kid zooms", async ({ page }) => {
  await startGame(page);
  await setSize(page, ["5", "0", "0"]);

  // from a distance the mm lines are (almost) invisible
  const before = await mmOpacity(page);
  expect(before).toBeLessThanOrEqual(0.05);

  // zoom into the middle of the ruler with the wheel
  const vp = page.viewportSize();
  await page.mouse.move(vp.width / 2, vp.height / 2);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -400);
  await page.waitForTimeout(500);
  const mid = await mmOpacity(page);
  expect(mid).toBeGreaterThan(before + 0.1); // smoothly coming into focus

  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, -400);
  await page.waitForTimeout(500);
  expect(await mmOpacity(page)).toBeGreaterThanOrEqual(0.75); // crisp
  // numbers never flood the screen: the overlay is culled to the viewport
  const nums = await page.locator("#overlay .ticknum").count();
  expect(nums).toBeGreaterThan(0);
  expect(nums).toBeLessThanOrEqual(90);
});

test("decimal division: 100 ÷ 3 gives 33.33 cm pieces", async ({ page }) => {
  await startGame(page);

  await page.locator(".scale").first().click();
  await page.waitForTimeout(350);
  await page.click("#tCut");
  await typeOnPad(page, ["3"]);
  await page.click("#btnYes");
  await page.waitForTimeout(1800); // spawn + refit

  // three equal decimal pieces (no leftover piece: 0.01 cm is under 1 mm)
  const labels = await page.locator("#overlay .lenlabel").allTextContents();
  expect(labels.filter(t => t === "33.33 cm").length).toBe(3);
  expect(labels.some(t => t.includes("left over"))).toBe(false);

  // the math book tells the honest decimal story
  const card = page.locator("#cards .card").first();
  await expect(card).toContainText("33.33");
  await expect(card).toContainText("0.01");
});

test("decimal pieces keep dividing: 33.33 ÷ 2", async ({ page }) => {
  await startGame(page);
  await page.locator(".scale").first().click();
  await page.waitForTimeout(350);
  await page.click("#tCut");
  await typeOnPad(page, ["3"]);
  await page.click("#btnYes");
  await page.waitForTimeout(1800);

  // cut one 33.33 cm piece in half
  await page.locator(".scale").nth(1).click();
  await page.waitForTimeout(350);
  await page.click("#tCut");
  await typeOnPad(page, ["2"]);
  await page.click("#btnYes");
  await page.waitForTimeout(1800);

  const labels = await page.locator("#overlay .lenlabel").allTextContents();
  expect(labels.filter(t => t === "16.66 cm").length).toBe(2);
  // 33.33 − 2 × 16.66 = 0.01 → too tiny to see, so no leftover piece spawns
  expect(labels.some(t => t.includes("left over"))).toBe(false);
});

test("long-press split snaps to a visible mark and reports decimals", async ({ page }) => {
  await startGame(page);
  await setSize(page, ["1", "0"]); // 10 cm ruler

  const box = await page.locator(".scale .body").first().boundingBox();
  const x = box.x + box.width * 0.4, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(800); // long press fires at 650 ms
  await page.mouse.up();

  await expect(page.locator("#confirmBar")).toBeVisible();
  await expect(page.locator("#confirmText")).toHaveText(/Cut at \d+(\.\d+)? cm\?/);

  await page.click("#btnYes");
  await page.waitForTimeout(1600);
  // overlay labels follow creation order: root first, then the two new pieces
  const labels = await page.locator("#overlay .lenlabel").allTextContents();
  expect(labels[0]).toBe("10 cm"); // the root keeps its label
  const pieces = labels.slice(1).map(t => parseFloat(t)).filter(n => !isNaN(n));
  expect(pieces.length).toBe(2);
  expect(pieces.reduce((a, b) => a + b, 0)).toBeCloseTo(10, 1);
});

test("decimal size entry via the point key", async ({ page }) => {
  await startGame(page);
  await page.locator(".scale").first().click();
  await page.waitForTimeout(350);
  await page.click("#tRuler");
  await typeOnPad(page, ["7", ".", "5"]);
  await page.waitForTimeout(1700);
  await expect(page.locator("#overlay .lenlabel").first()).toHaveText("7.5 cm");
});

async function cutInto(page, digits) {
  await page.locator(".scale").first().click();
  await page.waitForTimeout(350);
  await page.click("#tCut");
  await typeOnPad(page, digits);
  await page.click("#btnYes");
  await page.waitForTimeout(1800);
}

async function stepThrough(page, card) {
  const total = +(await card.getAttribute("data-stages"));
  for (let i = 0; i < total; i++) {
    await card.locator(".next").click();
    await page.waitForTimeout(120);
  }
  return total;
}

test("math book: 67 ÷ 2 is solved one kid-controlled step at a time, with arrows", async ({ page }) => {
  await startGame(page);
  await setSize(page, ["6", "7"]);
  await cutInto(page, ["2"]);

  const card = page.locator("#cards .card").first();
  await expect(card.locator(".frac .num")).toHaveText("67");
  await expect(card.locator(".frac .den")).toHaveText("2");
  await page.waitForTimeout(800);
  // nothing is solved until the kid presses Next
  await expect(card.locator(".nl.on")).toHaveCount(1);
  await expect(card.locator(".ans.q0")).toBeVisible();
  await expect(card.locator("[data-id=q0]")).toHaveCSS("opacity", "0");

  await card.locator(".next").click();                       // look at the first digit
  await card.locator(".next").click();                       // 2 × 3 = 6, with arrows
  await expect(card.locator("svg.arrows .arr")).toHaveCount(2);
  await expect(card.locator(".nl.cur")).toContainText("2 × 3 = 6");
  await card.locator('[data-a="back"]').click();             // the kid can go back
  await expect(card.locator("[data-id=q0]")).toHaveCSS("opacity", "0");
  await card.locator(".next").click();

  while (!(await card.locator(".nl.cur").textContent()).includes("Answer")) await card.locator(".next").click();
  const words = (await card.locator(".words").textContent()).replace(/\s+/g, " ");
  expect(words).toContain("7 − 6 = 1");
  expect(words).toContain("decimal point");
  expect(words).toContain("Add a 0");
  expect(words).toContain("10 − 10 = 0");
  expect(words).toContain("67 ÷ 2 = 33.5");
  await expect(card.locator(".wk .quotient")).toHaveText(".335");   // digits + the point (placed by CSS)
  await page.waitForTimeout(600);
  await page.screenshot({ path: "test-results/long-division-67-by-2.png" });
  await card.locator('[data-a="restart"]').click();
  await expect(card.locator(".nl.on")).toHaveCount(1);
});

test("the math book can be hidden and shown again with clear buttons", async ({ page }) => {
  await startGame(page);
  await expect(page.locator("#book")).toBeVisible();
  await expect(page.locator("#bookClose")).toContainText("Hide");
  await page.click("#bookClose");
  await expect(page.locator("body")).toHaveClass(/bookOff/);
  await expect(page.locator("#book")).toHaveCSS("opacity", "0");
  await expect(page.locator("#bookBtn")).toContainText("Math Book");
  await page.click("#bookBtn");
  await expect(page.locator("body")).not.toHaveClass(/bookOff/);
  await expect(page.locator("#book")).toHaveCSS("opacity", "1");
});

test("decimal number of parts: 11 cm into 5.5 parts = 5 × 2 cm + a 1 cm part", async ({ page }) => {
  await startGame(page);
  await setSize(page, ["1", "1"]);
  await page.locator(".scale").first().click();
  await page.waitForTimeout(350);
  await page.click("#tCut");
  await typeOnPad(page, ["5", ".", "5"]);
  await expect(page.locator("#confirmText")).toHaveText("Cut into 5.5 parts?");
  await page.click("#btnYes");
  await page.waitForTimeout(1800);
  const labels = await page.locator("#overlay .lenlabel").allTextContents();
  expect(labels.filter(t => t === "2 cm").length).toBe(5);
  expect(labels).toContain("1 cm part");
  const card = page.locator("#cards .card").first();
  await expect(card.locator(".frac .den")).toHaveText("5.5");
  await expect(card.locator(".divisor")).toContainText("55");     // 110 ÷ 55
  await stepThrough(page, card);
  await expect(card.locator(".nl.cur")).toContainText("11 ÷ 5.5 = 2");
});

test("zoom buttons zoom in, out and all the way in", async ({ page }) => {
  await startGame(page);
  const k = () => page.evaluate(() => +document.querySelector("#world").getAttribute("transform").match(/scale\(([^)]+)\)/)[1]);
  const k0 = await k();
  await page.click("#zIn"); await page.waitForTimeout(450);
  expect(await k()).toBeGreaterThan(k0 * 1.8);
  await page.click("#zOut"); await page.waitForTimeout(450);
  expect(await k()).toBeCloseTo(k0, 1);
  await page.click("#zMax"); await page.waitForTimeout(450);
  expect(await k()).toBeGreaterThan(300);
  await expect(page.locator("#zIn")).toBeDisabled();
  await expect(page.locator("#mmLegend")).toBeVisible();
});
