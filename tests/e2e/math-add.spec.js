import { test, expect } from "@playwright/test";

// Addition (static vanilla-JS game under /games/math/): join little rulers.
// Level 1 fills a ten first; level 2 snaps ten ones into a new ten-ruler.

const PAGE = "/games/math/add.html";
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
  await phase(page, level === 1 ? "join" : b % 10 ? "ones" : "tens");
}
async function joinAll(page, level) {
  if (level === 1) await page.click("#mover");
  else {
    if (await page.locator("#moveOnes").count()) await page.click("#moveOnes");
    await phase(page, "tens");
    await page.click("#moveTens");
  }
  await phase(page, "pick");
}
async function answer(page) {
  await right(page).click();
  await phase(page, "done");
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
      if (!r.width) continue;
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < s.top - 2 || r.bottom > s.bottom + 2) out.push(`${e.className || e.tagName} leaves the stage ${e.textContent} ${document.body.dataset.a}+${document.body.dataset.b} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] in [${Math.round(s.left)},${Math.round(s.top)},${Math.round(s.right)},${Math.round(s.bottom)}]`);
    }
    const blocks = [...stage.querySelectorAll(":scope > *, .info > *, .col, .track > *")];
    blocks.forEach((a, i) => blocks.slice(i + 1).forEach(b => {
      if (!a.contains(b) && !b.contains(a) && !a.matches(".ten,.end") && !b.matches(".ten,.end") && hit(rect(a), rect(b))) out.push(`${a.className} overlaps ${b.className}`);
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

test("level 1 from the intro: 8 + 5 fills the ten, then 3 more", async ({ page }) => {
  await page.goto(PAGE + FROM);
  await page.click('.lvlBig[data-level="1"]');
  await expect(page).toHaveURL(/\?from=\/games&level=1$/);
  await expect(page.locator(".eq")).toHaveText("8+5=?");
  await expect(page.locator(".scale span")).toHaveCount(21);
  await page.click("#mover");
  await expect(say(page)).toHaveText("8 and 2 make 10!");
  await phase(page, "pick");
  await expect(page.locator(".lane .ruler b")).toHaveText(["8", "2", "3"]);
  await expect(page.locator(".eq")).toHaveText("8+2+3=?");
  await expect(page.locator(".guess")).toHaveCount(3);
  await answer(page);
  await expect(page.locator(".eq")).toHaveText("8+5=10+3=13");
  await expect(say(page)).toHaveText("Yes! 8 + 5 = 13. You did it! 🎉");
  await page.goBack(); // Back returns to the intro
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
  await expect(page.locator("#backBtn")).toHaveAttribute("href", "/games/math/index.html?from=/games");
});

test("a wrong pick is shown against the real length, and they try again", async ({ page }) => {
  await open(page, 1, 8, 5);
  await joinAll(page, 1);
  for (let i = 0; i < 2; i++) {
    const button = wrong(page);
    const v = Number(await button.textContent());
    await button.click();
    await expect(say(page)).toHaveText(`${v} is too ${v < 13 ? "short" : "long"}. Look, and try again!`);
    // layout widths, not screen boxes: the ruler is still popping in
    const units = await page.evaluate(() => document.querySelector(".under .yours").offsetWidth / (document.querySelector(".lane").offsetWidth / 20));
    expect(units).toBeCloseTo(v, 0);
    await phase(page, "pick");
  }
  await expect(page.locator(".guess:disabled")).toHaveCount(2);
  await answer(page);
});

test("level 2: 47 + 35 snaps ten ones into a new ten, then 70 + 12", async ({ page }) => {
  await open(page, 2, 47, 35);
  await expect(page.locator(".col.tens .ruler")).toHaveCount(7);
  await expect(page.locator(".cube")).toHaveCount(12);
  await page.click("#moveOnes");
  await expect(say(page)).toHaveText("10 ones! They snap into a new ten.");
  await phase(page, "tens");
  await expect(page.locator(".newten .cube.ra")).toHaveCount(7);
  await expect(page.locator(".newten .cube.rb")).toHaveCount(3);
  await expect(page.locator(".frame .cube")).toHaveCount(2);
  await expect(page.locator(".hint")).toHaveText("Ones: 7 + 5 = 12");
  await page.click("#moveTens");
  await phase(page, "pick");
  await expect(page.locator(".hint")).toContainText("Tens: 40 + 30 = 70");
  const values = (await page.locator(".guess").allTextContents()).map(Number);
  expect(values).toContain(72); // the forgotten new ten
  await page.click('.guess:text-is("72")');
  await expect(page.locator(".compare")).toHaveAttribute("aria-label", "Your 72 is too few");
  await expect(say(page)).toHaveText("72 is too few. Look, and try again!");
  await page.waitForTimeout(400); // it has popped in
  await expectToScale(page, 82, 72);
  await answer(page);
  await expect(page.locator(".eq")).toHaveText("47+35=70+12=82");
});

for (const [a, b, tens, ones] of [[23, 14, 3, 7], [40, 30, 7, 0], [30, 25, 5, 5], [46, 34, 8, 0], [55, 44, 9, 9], [19, 80, 9, 9]]) {
  test(`level 2: ${a} + ${b} ends with ${tens} tens and ${ones} ones`, async ({ page }) => {
    await open(page, 2, a, b);
    await joinAll(page, 2);
    await expect(page.locator(".col.tens .ruler, .col.tens .newten")).toHaveCount(tens);
    await expect(page.locator(".frame .cube")).toHaveCount(ones);
    await expect(right(page)).toHaveText(String(a + b));
    await answer(page);
  });
}

for (const [a, b, shown] of [[3, 4, "3+4=7"], [6, 4, "6+4=10"], [12, 5, "12+5=17"], [1, 19, "1+19=10+10=20"]]) {
  test(`level 1: ${a} + ${b}`, async ({ page }) => {
    await open(page, 1, a, b);
    await joinAll(page, 1);
    await expect(page.locator(".lane .ruler")).toHaveCount(a < 10 && a + b > 10 ? 3 : 2);
    await answer(page);
    await expect(page.locator(".eq")).toHaveText(shown);
  });
}

for (const [a, b, offset] of [[18, 14, 8], [47, 45, -10], [16, 16, 10]]) {
  test(`comparison bars are true to scale: ${a + b + offset} against ${a + b}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, 2, a, b);
    await joinAll(page, 2);
    // whichever wrong answers were dealt, each is drawn in proportion
    for (let i = 0; i < 2; i++) {
      const button = wrong(page);
      const v = Number(await button.textContent());
      await button.click();
      await expectToScale(page, a + b, v);
      await expect(say(page)).toContainText(v < a + b ? "too few" : "too many");
    }
  });
}

for (const [width, height] of [[1280, 720], [1024, 768], [1920, 940]]) {
  test(`desktop ${width}x${height}: the name sits by home and the long sum breaks only before "="`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, 2, 47, 35);
    await expect(page.locator("#logo")).toBeVisible();
    await expect(page.locator("#logo")).toHaveText("Addition");
    await joinAll(page, 2);
    await answer(page);
    await expect(page.locator(".eq")).toHaveText("47+35=70+12=82");
    const starts = await page.evaluate(() => {
      const spans = [...document.querySelectorAll(".eq .grp > span")], out = [];
      spans.forEach((s, i) => { if (i && s.getBoundingClientRect().top > spans[i - 1].getBoundingClientRect().bottom - 2) out.push(s.textContent); });
      return out;
    });
    expect(starts.filter(t => t !== "=")).toEqual([]);
  });
}

test("the 0-20 track keeps every number where it fits", async ({ page }) => {
  for (const size of [{ width: 360, height: 640 }, { width: 667, height: 375 }, { width: 1366, height: 650 }, { width: 2560, height: 1300 }]) {
    await page.setViewportSize(size);
    await open(page, 1, 8, 5);
    await expect(page.locator(".scale span"), `${size.width}x${size.height}`).toHaveCount(21);
  }
});

test("bad numbers and levels in the link are ignored quietly", async ({ page }) => {
  for (const [query, level, a, b] of [["level=1&a=99&b=1", 1, "8", "5"], ["level=1&a=-3&b=2.5", 1, "8", "5"],
    ["level=1&a=4", 1, "8", "5"], ["level=2&a=5&b=3", 2, "47", "35"], ["level=2&a=60&b=40", 2, "47", "35"]]) {
    await page.goto(`${PAGE}?${query}`);
    await expect(body(page)).toHaveAttribute("data-level", String(level));
    await expect(body(page)).toHaveAttribute("data-a", a);
    await expect(body(page)).toHaveAttribute("data-b", b);
  }
  await page.goto(`${PAGE}?level=7`);
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

test("thousands of random rounds and answers are sound", async ({ page }) => {
  await open(page, 1);
  const problems = await page.evaluate(() => {
    const out = [], crossing = [0, 0], carried = [0, 0];
    for (let i = 0; i < 4000; i++) {
      for (const level of [1, 2]) {
        const [a, b] = GAME.levels[level].random();
        const sum = a + b;
        if (!GAME.levels[level].valid(a, b)) out.push(`level ${level} dealt ${a}+${b}`);
        if (level === 1 && (sum < 5 || sum > 20)) out.push(`sum ${sum}`);
        if (level === 1) crossing[+(sum > 10)]++;
        else carried[+(a % 10 + b % 10 >= 10)]++;
      }
      const values = options(13, [], [12, 14, 11, 15]);
      if (values.length !== 3 || new Set(values).size !== 3 || !values.includes(13) || values.some(v => v <= 0)) out.push(`choices ${values}`);
    }
    for (let sum = 5; sum <= 20; sum++) {
      start1(sum - 1, 1);
      if (S.opts.some(v => v > 20)) out.push(`a choice longer than the track for ${sum}: ${S.opts}`);
    }
    if (crossing[1] < crossing[0] * 2) out.push("level 1 should mostly cross ten");
    if (carried[1] < carried[0] * 2) out.push("level 2 should mostly regroup");
    const spot = [0, 0, 0];
    for (let i = 0; i < 600; i++) spot[options(2, [], [1, 3, 4]).indexOf(2)]++;
    if (spot.some(n => n < 100)) out.push(`the right answer is not placed at random: ${spot}`);
    return out.slice(0, 5);
  });
  expect(problems).toEqual([]);
});

test("random rounds played right through add up", async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install();
  for (const level of [1, 2]) {
    await page.goto(`${PAGE}?level=${level}`);
    for (let i = 0; i < 8; i++) {
      await page.click("#btnSkip");
      const { a, b } = await page.evaluate(() => ({ a: +document.body.dataset.a, b: +document.body.dataset.b }));
      if (level === 1) await page.click("#mover");
      else {
        if (await page.locator("#moveOnes").count()) await page.click("#moveOnes");
        await page.clock.runFor(5000);
        await page.click("#moveTens");
      }
      await page.clock.runFor(5000);
      await phase(page, "pick");
      const values = (await page.locator(".guess").allTextContents()).map(Number);
      expect(new Set(values).size).toBe(3);
      expect(values.every(v => v > 0)).toBe(true);
      await expect(right(page)).toHaveText(String(a + b));
      const units = await page.evaluate(() => {
        const lane = document.querySelector(".lane");
        if (lane) return [...lane.querySelectorAll(".ruler")].reduce((s, r) => s + +r.style.getPropertyValue("--len"), 0);
        return document.querySelectorAll(".col.tens .ruler, .newten").length * 10 + document.querySelectorAll(".frame .cube").length;
      });
      expect(units).toBe(a + b);
      await right(page).click();
      await page.clock.runFor(1000);
      await phase(page, "done");
    }
  }
});

test("drag the ruler onto the track; dropping it elsewhere does nothing", async ({ page }) => {
  await open(page, 1, 8, 5);
  const drag = async (to) => {
    const from = await page.locator("#mover").boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
  };
  await drag({ x: 5, y: 5 });
  await phase(page, "join");
  const lane = await page.locator(".lane").boundingBox();
  await drag({ x: lane.x + lane.width * 0.6, y: lane.y + lane.height / 2 });
  await phase(page, "pick");
});

test("double taps, new number mid-move and turning the screen break nothing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 1, 8, 5);
  await page.locator("#mover").dblclick();
  await page.click("#btnSkip");
  await phase(page, "join");
  await page.waitForTimeout(3500); // the old round's timers have all gone off
  await phase(page, "join");
  await expect(page.locator(".lane .ruler")).toHaveCount(1);
  await expect(page.locator(".guess")).toHaveCount(0);

  await open(page, 2, 47, 35);
  await page.locator("#moveOnes").dblclick();
  await page.setViewportSize({ width: 844, height: 390 });
  await phase(page, "tens");
  await expectFits(page);
  await page.click("#moveTens");
  await page.click('.lvl[data-level="1"]');
  await page.waitForTimeout(1200);
  await phase(page, "join");
  await expect(page.locator(".guess")).toHaveCount(0);
});

test("playable by keyboard alone", async ({ page }) => {
  await open(page, 1, 8, 5);
  await page.locator("#mover").focus();
  await page.keyboard.press("Enter");
  await phase(page, "pick");
  await expect(page.locator(".guess").first()).toBeFocused();
  await right(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#btnNext")).toBeFocused();
});

test("only its own files and the Google font are fetched; reduced motion works", async ({ page }) => {
  const outside = [];
  page.on("request", r => {
    const u = new URL(r.url());
    if (u.protocol !== "data:" && !u.hostname.startsWith("localhost") && !/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) outside.push(r.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, 2, 47, 35);
  await joinAll(page, 2);
  await answer(page);
  await expect(page.locator(".conf")).toHaveCount(0);
  expect(outside).toEqual([]);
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
      for (const [level, a, b] of [[1, 9, 9], [1, 1, 19], [2, 49, 49]]) {
        await open(page, level, a, b);
        await page.evaluate(() => document.fonts.ready);
        await expectFits(page);
        if (level === 2) {
          await page.click("#moveOnes");
          await phase(page, "tens");
          await expectFits(page);
          await page.click("#moveTens");
          await phase(page, "pick");
        } else await joinAll(page, level);
        await expectFits(page);
        await wrong(page).click();
        await expectFits(page);
        await answer(page);
        await expectFits(page);
      }
    });
  });
}
