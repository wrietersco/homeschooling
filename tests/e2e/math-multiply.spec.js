import { test, expect } from "@playwright/test";

// Multiplication (static vanilla-JS game under /games/math/): snap equal rulers
// together. One rule everywhere: 3 x 4 means 3 rulers of length 4.

const PAGE = "/games/math/multiply.html";
const FROM = "?from=/games";
const SIZES = [
  { width: 375, height: 812 },
  { width: 360, height: 640 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 667, height: 375 },
  { width: 812, height: 375 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1366, height: 650 },
  { width: 1920, height: 940 },
  { width: 2560, height: 1300 },
];
const isPhone = s => Math.min(s.width, s.height) < 500;
const screen = s => ({ viewport: s, hasTouch: isPhone(s), isMobile: isPhone(s) });

const body = page => page.locator("body");
const phase = (page, p) => expect(body(page)).toHaveAttribute("data-phase", p, { timeout: 15_000 });
const say = page => page.locator("#say");
const right = page => page.locator('.guess[data-right="1"]');
const wrong = page => page.locator('.guess[data-right="0"]:not(:disabled)').first();

async function open(page, level, a, b) {
  const numbers = a === undefined ? "" : `&a=${a}&b=${b}`;
  await page.goto(`${PAGE}${FROM}&level=${level}${numbers}`);
  await phase(page, level === 1 ? "snap" : "cut");
}
async function snapAll(page, count) {
  for (let i = 0; i < count; i++) {
    await phase(page, "snap");
    await page.click("#mover");
  }
  await phase(page, "pick");
}
async function pickRight(page, next) {
  await right(page).click();
  await phase(page, next);
}
// the drawn lengths are in proportion to the numbers: both bars start at nought on one scale
async function expectToScale(page, real, guess) {
  const bars = await page.evaluate(() => [...document.querySelectorAll(".compare .ruler")].map(r => ({ left: r.getBoundingClientRect().left, width: r.offsetWidth })));
  expect(Math.abs(bars[0].left - bars[1].left)).toBeLessThan(1);
  expect(bars[1].width / bars[0].width).toBeCloseTo(guess / real, 1);
}
// no page scroll, nothing off screen or on top of something else, big enough to touch
async function expectFits(page) {
  const problems = await page.evaluate(() => {
    const out = [], d = document.documentElement;
    if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) out.push(`page scrolls: ${d.scrollWidth}x${d.scrollHeight}`);
    const hit = (a, b) => a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const rect = e => e.getBoundingClientRect();
    const parts = ["#backBtn", "#logo", "#levels", "#tools", "#say", "#stage", "#dock"];
    parts.forEach((p, i) => parts.slice(i + 1).forEach(q => {
      if (hit(rect(document.querySelector(p)), rect(document.querySelector(q)))) out.push(`${p} overlaps ${q}`);
    }));
    const stage = document.querySelector("#stage"), s = rect(stage);
    for (const e of stage.querySelectorAll("*")) {
      const r = rect(e);
      if (!r.width || e.matches(".cutLine")) continue;
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < s.top - 2 || r.bottom > s.bottom + 2) out.push(`${e.className || e.tagName} leaves the stage`);
    }
    const blocks = [...stage.querySelectorAll(":scope > *, .info > *, .blockRow, .track > *, .slot1 > *")];
    blocks.forEach((a, i) => blocks.slice(i + 1).forEach(b => {
      if (!a.contains(b) && !b.contains(a) && !a.matches(".end") && !b.matches(".end") && hit(rect(a), rect(b))) out.push(`${a.className} overlaps ${b.className}`);
    }));
    for (const b of document.querySelectorAll("button, a#backBtn")) {
      const r = rect(b);
      if (b.closest("#intro") || !r.width) continue;
      if (r.width < 44 || r.height < 44) out.push(`${b.id || b.className} is ${Math.round(r.width)}x${Math.round(r.height)}`);
      if (r.bottom > innerHeight || r.right > innerWidth) out.push(`${b.id || b.className} off screen`);
    }
    const line = document.querySelector("#say");
    if (line.scrollHeight > line.clientHeight + 1) out.push("instruction spills out");
    return out;
  });
  expect(problems).toEqual([]);
}

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
});
test.afterEach(() => expect(errors).toEqual([]));

test("level 1 from the intro: 3 rulers of 4, skip count, 3 × 4, turned round", async ({ page }) => {
  await page.goto(PAGE + FROM);
  await page.click(".lvlBig[data-level=\"1\"]");
  await expect(page).toHaveURL(/\?from=\/games&level=1$/);
  await expect(page.locator(".eq")).toHaveText("3rulers of4");
  await expect(page.locator(".stack .ruler")).toHaveCount(3);
  await page.click("#mover");
  await expect(page.locator(".chip")).toHaveText(["4"]);
  await phase(page, "snap");
  await page.click("#mover");
  await expect(page.locator(".chip")).toHaveText(["4", "8"]);
  await phase(page, "snap");
  await page.click("#mover");
  await phase(page, "pick");
  // the last count is what they are asked for, so it is not written yet
  await expect(page.locator(".chip")).toHaveText(["4", "8", "?"]);
  await expect(say(page)).toHaveText("4, 8, ? How long altogether?");
  await wrong(page).click();
  await expect(page.locator(".chip")).toHaveText(["4", "8", "?"]);
  await pickRight(page, "equation");
  await expect(page.locator(".chip")).toHaveText(["4", "8", "12"]);
  await expect(page.locator(".eq")).toHaveText(["4+4+4", "=3×4=12"]);
  await page.click("#btnTurn");
  await phase(page, "done");
  await expect(page.locator(".under .ruler")).toHaveCount(4);
  await expect(page.locator(".under .ruler b")).toHaveText(["3", "3", "3", "3"]);
  await expect(page.locator(".eq").last()).toHaveText("4×3=12");
  const [top, turned] = await page.evaluate(() => [".lane", ".under"].map(s =>
    [...document.querySelectorAll(s + " .ruler")].reduce((sum, r) => sum + r.offsetWidth, 0)));
  expect(Math.abs(top - turned)).toBeLessThanOrEqual(2); // the very same length
  await page.goBack();
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

test("level 1: a wrong pick is laid along the track, and they try again", async ({ page }) => {
  await open(page, 1, 4, 6);
  await snapAll(page, 4);
  for (let i = 0; i < 2; i++) {
    const button = wrong(page);
    const v = Number(await button.textContent());
    await button.click();
    await expect(say(page)).toHaveText(`${v} is too ${v < 24 ? "short" : "long"}. Look, and try again!`);
    const units = await page.evaluate(() => {
      const lane = document.querySelector(".lane");
      return document.querySelector(".under .yours").offsetWidth / (lane.offsetWidth / +document.querySelector(".scale").style.getPropertyValue("--len"));
    });
    expect(units).toBeCloseTo(v, 0);
    await phase(page, "pick");
  }
  await pickRight(page, "equation");
});

for (const size of [{ width: 360, height: 640 }, { width: 390, height: 844 }, { width: 667, height: 375 }, { width: 1280, height: 720 }]) {
  test(`the track stays put all round at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const tops = [];
    const note = async () => tops.push(await page.evaluate(() => Math.round(document.querySelector(".lane").getBoundingClientRect().top)));
    await open(page, 1, 5, 9);
    await page.evaluate(() => document.fonts.ready);
    for (let i = 0; i < 5; i++) {
      await phase(page, "snap");
      await page.waitForTimeout(50);
      await note();
      await page.click("#mover");
    }
    await phase(page, "pick");
    await note();
    await wrong(page).click();
    await note();
    await pickRight(page, "equation");
    await note();
    await page.click("#btnTurn");
    await phase(page, "done");
    await note();
    expect(Math.max(...tops) - Math.min(...tops), `${tops}`).toBeLessThanOrEqual(1);
  });
}

test("upright phone: big rulers; long desktop track: only fives or tens numbered", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 1, 3, 4);
  expect((await page.locator(".stack .ruler").first().boundingBox()).height).toBeGreaterThanOrEqual(30);
  await page.click("#mover");
  await page.waitForTimeout(600); // it has landed
  expect((await page.locator(".lane .ruler").boundingBox()).height).toBeGreaterThanOrEqual(90);
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, 1, 5, 10);
  await expect(page.locator("#logo")).toHaveText("Multiplication");
  await expect(page.locator("#logo")).toBeVisible();
  const labels = (await page.locator(".scale span").allTextContents()).map(Number);
  expect(labels.every(v => v % 5 === 0)).toBe(true);
});

for (const size of [{ width: 1366, height: 650 }, { width: 1920, height: 940 }, { width: 2560, height: 1300 }, { width: 390, height: 844 }]) {
  test(`a long track is numbered in fives or tens, readably, at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await open(page, 1, 5, 9);
    const labels = await page.locator(".scale span").evaluateAll(all => all.map(e => ({ v: +e.textContent, size: parseFloat(getComputedStyle(e).fontSize), left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right })));
    labels.forEach((l, i) => {
      expect(l.v % 5).toBe(0);
      expect(l.size).toBeGreaterThanOrEqual(12);
      if (i) expect(l.left - labels[i - 1].right).toBeGreaterThanOrEqual(4);
    });
  });
}

test("level 2: 7 × 8 is cut into 5 × 8 and 2 × 8", async ({ page }) => {
  await open(page, 2);
  await expect(page.locator(".rows .ruler")).toHaveCount(7);
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "5");
  await page.click("#btnCut");
  await phase(page, "part1");
  await expect(page.locator(".eq").first()).toHaveText("7×8=5 × 8+2 × 8");
  await wrong(page).click();
  await expect(page.locator(".compare")).toHaveAttribute("aria-label", /is too (small|big)/);
  await expect(say(page)).toContainText(/is too (small|big)\./);
  await page.waitForTimeout(400);
  await expectToScale(page, 40, Number((await say(page).textContent()).split(" ")[0]));
  await expect(right(page)).toHaveText("40");
  await pickRight(page, "part2");
  await expect(right(page)).toHaveText("16");
  await pickRight(page, "join");
  await expect(say(page)).toHaveText("Join them! 40 + 16 = ?");
  await wrong(page).click();
  await expect(page.locator(".compare")).toBeVisible();
  await pickRight(page, "done");
  await expect(page.locator(".eq").last()).toHaveText("=40+16=56");
});

test("level 2: the child chooses where to cut, by tap, drag or arrow keys", async ({ page }) => {
  await open(page, 2, 9, 6);
  const rows = await page.locator(".rows").boundingBox();
  const row = k => ({ x: rows.x + rows.width / 2, y: rows.y + (rows.height / 9) * k });
  await page.mouse.click(row(2).x, row(2).y);
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "2");
  await page.mouse.down();
  await page.mouse.move(row(7).x, row(7).y, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "7");
  await page.mouse.move(row(1).x, row(1).y); // the finger has been lifted
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "7");
  await page.locator("#cutter").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "6");
  await expect(page.locator("#cutter")).toBeFocused();
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowDown");
  await expect(page.locator("#cutter")).toHaveAttribute("aria-valuenow", "8");
  await page.click("#btnCut");
  await phase(page, "part1");
  await expect(right(page)).toHaveText("48");
  await pickRight(page, "part2");
  await expect(right(page)).toHaveText("6");
});

test("bad numbers in the link are ignored quietly", async ({ page }) => {
  for (const [query, a, b] of [["level=1&a=9&b=4", "3", "4"], ["level=1&a=3&b=99", "3", "4"], ["level=1&a=x", "3", "4"],
    ["level=2&a=5&b=8", "7", "8"], ["level=2&a=7&b=1e1", "7", "8"]]) {
    await page.goto(`${PAGE}?${query}`);
    await expect(body(page)).toHaveAttribute("data-a", a);
    await expect(body(page)).toHaveAttribute("data-b", b);
  }
});

test("thousands of random rounds are sound", async ({ page }) => {
  await open(page, 1);
  const problems = await page.evaluate(() => {
    const out = [], seen = [new Set(), new Set()];
    for (let i = 0; i < 6000; i++) {
      for (const level of [1, 2]) {
        const [a, b] = GAME.levels[level].random();
        if (!GAME.levels[level].valid(a, b)) out.push(`level ${level} dealt ${a}x${b}`);
        seen[level - 1].add(a + "x" + b);
      }
    }
    if (seen[0].size !== 4 * 9 || seen[1].size !== 4 * 7) out.push(`not every table comes up: ${seen.map(s => s.size)}`);
    return out.slice(0, 5);
  });
  expect(problems).toEqual([]);
});

test("every answer offered is right once, positive and distinct", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const check = async answer => {
    const values = (await page.locator(".guess").allTextContents()).map(Number);
    expect(new Set(values).size).toBe(3);
    expect(values.every(v => v > 0)).toBe(true);
    await expect(right(page)).toHaveText(String(answer));
    await right(page).click();
    await page.clock.runFor(3000);
  };
  const numbers = () => page.evaluate(() => [+document.body.dataset.a, +document.body.dataset.b]);
  await page.goto(`${PAGE}?level=1`);
  for (let i = 0; i < 6; i++) {
    await page.click("#btnSkip");
    const [n, L] = await numbers();
    for (let k = 0; k < n; k++) {
      await page.click("#mover");
      await page.clock.runFor(1000);
    }
    await check(n * L);
    await page.click("#btnTurn");
    await page.clock.runFor(5000);
    await phase(page, "done");
  }
  await page.click(".lvl[data-level=\"2\"]");
  for (let i = 0; i < 6; i++) {
    await page.click("#btnSkip");
    const [n, L] = await numbers();
    await page.click("#btnCut");
    await page.clock.runFor(3000);
    await check(5 * L);
    await check((n - 5) * L);
    await check(n * L);
    await phase(page, "done");
  }
});

test("drag a ruler onto the track", async ({ page }) => {
  await open(page, 1, 3, 4);
  const from = await page.locator("#mover").boundingBox(), to = await page.locator(".lane").boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + 40, to.y + to.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".lane .ruler")).toHaveCount(1);
});

test("double taps, new number mid-move and turning the screen break nothing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 1, 5, 4);
  await page.locator("#mover").dblclick();
  await phase(page, "snap");
  await expect(page.locator(".lane .ruler")).toHaveCount(1);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(".lane .ruler")).toHaveCount(1);
  await expectFits(page);

  await open(page, 2, 7, 8);
  await page.click("#btnCut");
  await page.click("#btnSkip"); // while it is still breaking
  await page.waitForTimeout(2500);
  await phase(page, "cut");
  await expect(page.locator(".guess")).toHaveCount(0);
  await expect(page.locator("#cutter")).toHaveCount(1);

  await open(page, 1, 3, 4);
  await snapAll(page, 3);
  await pickRight(page, "equation");
  await page.click("#btnTurn");
  await page.click(".lvl[data-level=\"2\"]");
  await page.waitForTimeout(2000);
  await phase(page, "cut");
  await expect(page.locator(".conf")).toHaveCount(0);
});

test("playable by keyboard alone", async ({ page }) => {
  await open(page, 1, 2, 3);
  await page.locator("#mover").focus();
  await page.keyboard.press("Enter");
  await phase(page, "snap");
  await expect(page.locator("#mover")).toBeFocused();
  await page.keyboard.press("Enter");
  await phase(page, "pick");
  await right(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#btnTurn")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#btnNext")).toBeFocused();
});

for (const size of SIZES) {
  test.describe(() => {
    test.use(screen(size));

    test(`every step fits ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(PAGE);
      await expect(page.locator(".lvlBig").first()).toBeInViewport({ ratio: 1 });
      await expect(page.locator(".lvlBig").last()).toBeInViewport({ ratio: 1 });
      for (const [n, L] of [[5, 10], [5, 2]]) { // the longest track, and the shortest rulers
        await open(page, 1, n, L);
        await page.evaluate(() => document.fonts.ready);
        await expectFits(page);
        await snapAll(page, n);
        await expectFits(page);
        await wrong(page).click();
        await expectFits(page);
        await pickRight(page, "equation");
        await expectFits(page);
        await page.click("#btnTurn");
        await phase(page, "done");
        await expectFits(page);
      }
      await open(page, 2, 9, 9); // the biggest rectangle
      await expectFits(page);
      await page.click("#btnCut");
      await phase(page, "part1");
      await wrong(page).click();
      await expectFits(page);
      await pickRight(page, "part2");
      await pickRight(page, "join");
      await wrong(page).click();
      await expectFits(page);
      await pickRight(page, "done");
      await expectFits(page);
    });
  });
}
