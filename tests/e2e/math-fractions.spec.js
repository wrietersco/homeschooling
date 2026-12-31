import { test, expect } from "@playwright/test";

// Fractions (static vanilla-JS game under /games/math/): cut a pizza into fair
// slices and name the fraction (level 1), compare and match shares (level 2).

const PAGE = "/games/math/fractions.html";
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
const PAIRS = [[2, 1], [3, 1], [4, 1], [2, 2], [3, 2], [2, 3], [4, 2], [2, 4]]; // friends × slices each
const DENS = [2, 3, 4, 6, 8];

const isPhone = s => Math.min(s.width, s.height) < 500;
const screen = s => ({ viewport: s, hasTouch: isPhone(s), isMobile: isPhone(s) });
const body = page => page.locator("body");
const say = page => page.locator("#say");
const phase = (page, name) => expect(body(page)).toHaveAttribute("data-phase", name, { timeout: 20_000 });
const given = page => page.locator(".friend").evaluateAll(els => els.map(e => +e.dataset.count));
const moods = page => page.locator("[data-mood]").evaluateAll(els => els.map(e => e.dataset.mood));

const share = async (page, query = "") => {
  await page.goto(`${PAGE}${FROM}&level=1${query}`);
  await phase(page, "cut");
};
const compare = async (page, query = "") => {
  await page.goto(`${PAGE}${FROM}&level=2${query}`);
  await expect(body(page)).toHaveAttribute("data-phase", /^(more|make)$/);
};
const cut = async (page, d) => {
  await page.click(`.cutBtn[data-d="${d}"]`);
  await phase(page, "give");
};
// the middle of the first slice still on the pizza, as a finger would hit it
const slicePoint = page => page.evaluate(() => {
  const s = document.querySelector("#pizza .slice:not(.gone)");
  const d = document.querySelectorAll("#pizza svg clipPath").length;   // one per cut slice
  const r = document.querySelector("#pizza svg").getBoundingClientRect();
  const a = (+s.dataset.i + 0.5) / d * 2 * Math.PI;
  return { x: r.x + r.width * (0.5 + 55 * Math.sin(a) / 202), y: r.y + r.height * (0.5 - 55 * Math.cos(a) / 202) };
});
async function serve(page, n, tap = false) {
  for (let i = 0; i < n; i++) {
    const p = await slicePoint(page);
    await (tap ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  }
}
// a whole correct share, up to the question
async function upToName(page, friends, each) {
  await cut(page, friends * each);
  await serve(page, friends * each);
  await phase(page, "name");
}
const right = page => page.locator('.guess[data-right="1"]');
async function expectAnswer(page, n, d) {
  await expect(right(page)).toHaveAttribute("data-n", String(n));
  await expect(right(page)).toHaveAttribute("data-d", String(d));
}

// no page scroll, nothing off screen or overlapping, everything big enough to touch
async function expectFits(page) {
  await page.waitForFunction(() => !document.getAnimations().some(a => a.playState === "running"
    && a.effect.getTiming().iterations !== Infinity && !a.effect.target?.classList.contains("conf")));
  const problems = await page.evaluate(() => {
    const out = [], d = document.documentElement;
    if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) out.push(`page scrolls: ${d.scrollWidth}x${d.scrollHeight}`);
    const shown = q => [...document.querySelectorAll(q)].filter(e => e.getBoundingClientRect().width);
    const name = e => e.id || e.getAttribute("class") || e.tagName;
    const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const parts = shown("#backBtn, #logo, #tools, .lvl, #say, .friend, #pizza, .station .face, .station .pizza, .station .label, #dock > *");
    parts.forEach((e, i) => {
      const r = e.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) out.push(`${name(e)} off screen`);
      parts.slice(i + 1).forEach(o => { if (hit(r, o.getBoundingClientRect())) out.push(`${name(e)} overlaps ${name(o)}`); });
    });
    shown("button:not(.pal), a#backBtn").filter(e => !e.closest("#intro")).forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) out.push(`${name(e)} too small to touch`);
      if (e.scrollWidth > e.clientWidth + 1 && e.tagName === "BUTTON" && !e.classList.contains("pizza")) out.push(`${name(e)} text spills`);
    });
    for (const q of ["#say", "#dock .meaning", "#dock .sum"]) for (const e of shown(q)) {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) out.push(`${q} overflows`);
    }
    return out;
  });
  expect(problems).toEqual([]);
}

let errors, outside;
test.beforeEach(({ page }) => {
  errors = [];
  outside = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/favicon|404/.test(m.text())) errors.push(m.text()); });
  page.on("request", r => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1", "fonts.googleapis.com", "fonts.gstatic.com"].includes(u.hostname) && u.protocol.startsWith("http")) outside.push(r.url());
  });
});
test.afterEach(() => {
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});

/* ---------- level 1 ---------- */
test("first pizza: intro, cut in 4, give one each, name 1/4, next, Back", async ({ page }) => {
  await page.goto(PAGE + FROM);
  await page.click('.lvlBig[data-level="1"]');
  await expect(page).toHaveURL(/\?from=\/games&level=1$/);
  await expect(say(page)).toHaveText("4 friends want 1 slice each. How many slices will you cut?");
  await expect(page.locator(".friend")).toHaveCount(4);
  await upToName(page, 4, 1);
  expect(await given(page)).toEqual([1, 1, 1, 1]);
  await expectAnswer(page, 1, 4);
  await expect(page.locator(".guess")).toHaveCount(3);
  await right(page).click();
  await phase(page, "done");
  await expect(say(page)).toHaveText("Yes! 1 of the 4 equal slices is in this part.");
  await expect(page.locator(".meaning .top")).toHaveText("1");
  await expect(page.locator(".meaning .bot")).toHaveText("4");
  await expect(page.locator(".wBot")).toHaveText("equal slices in all");
  await expect(page.locator(".tally")).toHaveCount(1);
  await page.click("#btnNext");
  await phase(page, "cut");
  await expect(body(page)).toHaveAttribute("data-ask", "gone");
  await page.goBack();
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

for (const [friends, each] of PAIRS) {
  test(`${friends} friends, ${each} each: share, gone and left are all named truthfully`, async ({ page }) => {
    const slices = friends * each;
    const eat = friends - 1;
    const wanted = { one: each, gone: eat * each, left: slices - eat * each };
    for (const ask of ["one", "gone", "left"]) {
      await share(page, `&friends=${friends}&slices=${slices}&ask=${ask}&eat=${eat}`);
      await upToName(page, friends, each);
      await expectAnswer(page, wanted[ask], slices);
      await right(page).click();
      await phase(page, "done");
      await expect(page.locator(".tally")).toHaveCount(wanted[ask]);
    }
  });
}

test("too few slices leaves a friend without, then the child tries again", async ({ page }) => {
  await share(page);
  await cut(page, 3);
  await serve(page, 3);
  await phase(page, "acting");
  await expect(say(page)).toHaveText(/^\w+ has no slice! Cut more slices\.$/);
  expect((await moods(page)).filter(m => m === "sad")).toHaveLength(1);
  await phase(page, "cut");
  await expect(page.locator('.cutBtn[data-d="3"]')).toBeDisabled();
  await expect(page.locator(".slice, .friend.look")).toHaveCount(0);
  expect(await given(page)).toEqual([0, 0, 0, 0]);
  await upToName(page, 4, 1);
});

test("too many slices leaves some over", async ({ page }) => {
  await share(page);
  await cut(page, 6);
  await serve(page, 4);
  await phase(page, "acting");
  await expect(say(page)).toHaveText("2 slices are left over! Cut fewer slices.");
  await expect(page.locator("#pizza .slice:not(.gone)")).toHaveCount(2);
  await expect(page.locator("#pizza")).toHaveClass(/look/);
  await phase(page, "cut");
});

test("everyone gets some but not enough", async ({ page }) => {
  await share(page, "&friends=3&slices=6");
  await cut(page, 3);
  await serve(page, 3);
  await expect(say(page)).toHaveText("Not everyone has 2 slices. Cut more slices.");
  await phase(page, "cut");
});

test("a wrong fraction is only greyed out, and its hint is about the right number", async ({ page }) => {
  await share(page, "&friends=4&slices=4&ask=gone&eat=3");
  await upToName(page, 4, 1);
  const wrong = page.locator('.guess[data-right="0"]');
  for (let i = 0; i < 2; i++) {
    const b = wrong.nth(i);
    const d = await b.getAttribute("data-d");
    await b.click();
    await expect(b).toBeDisabled();
    await expect(say(page)).toContainText(d === "4" ? "The top number" : "The bottom number");
    await phase(page, "name");
  }
  await right(page).click();
  await phase(page, "done");
});

/* ---------- maths, over many random rounds ---------- */
test("random rounds and their choices are always exact", async ({ page }) => {
  await share(page);
  const problems = await page.evaluate(dens => {
    const out = [];
    const same = (a, b) => a.n * b.d === b.n * a.d;
    let last = null;
    for (let i = 0; i < 3000; i++) {
      const r = randomShare(last);
      last = r;
      const each = r.slices / r.friends;
      if (!dens.includes(r.slices) || !Number.isInteger(each) || r.friends < 2 || r.friends > 4 || r.eat < 1 || r.eat >= r.friends) out.push(JSON.stringify(r));
      for (const n of [each, r.eat * each, r.slices - r.eat * each]) {
        const opts = choices({ n, d: r.slices });
        const hits = opts.filter(o => same(o, { n, d: r.slices }));
        if (opts.length !== 3 || hits.length !== 1 || hits[0].n !== n || opts.some(o => o.n < 1 || o.d < 1)
          || new Set(opts.map(o => `${o.n}/${o.d}`)).size !== 3) out.push(`${n}/${r.slices}: ${JSON.stringify(opts)}`);
      }
    }
    const proper = f => dens.includes(f.d) && f.n > 0 && f.n < f.d;
    let equal = 0, trap = 0;
    for (let i = 0; i < 4000; i++) {
      const r = randomCompare(i % 2 ? "same" : "more", null);
      if (r.kind === "more") {
        if (!proper(r.a) || !proper(r.b) || (r.a.n === r.b.n && r.a.d === r.b.d)) out.push(JSON.stringify(r));
        const sign = Math.sign(r.a.n * r.b.d - r.b.n * r.a.d);
        if (sign === 0) equal++;
        if (r.a.n === 1 && r.b.n === 1) trap++;
      } else if (!proper(r.a) || !dens.includes(r.b) || r.b === r.a.d || (r.a.n * r.b) % r.a.d) out.push(JSON.stringify(r));
    }
    if (equal < 100 || trap < 300) out.push(`too few equal (${equal}) or unit (${trap}) rounds`);
    return out.slice(0, 5);
  }, DENS);
  expect(problems).toEqual([]);
});

/* ---------- level 2 ---------- */
test("which is more: the trap, a wrong pick, the slide-over proof", async ({ page }) => {
  await compare(page, "&kind=more&a=1-8&b=1-4");
  await expect(say(page)).toHaveText("Who has more pizza? Tap it!");
  await page.click("#pizza-a");
  await expect(page.locator(".ghost")).toHaveCount(1);
  await expect(say(page)).toHaveText("Look! The one that sticks out is more. Tap it!");
  await expect(page.locator("#pizza-b > svg .slice")).toHaveCount(1);
  await expect(page.locator("#pizza-a .ghost")).toHaveCount(0);   // the smaller one slides onto the bigger
  await expect(page.locator("#pizza-b .ghost")).toHaveCount(1);
  await page.click("#pizza-b");
  await phase(page, "done");
  await expect(say(page)).toHaveText("Yes! Fewer cuts make bigger slices.");
  await expect(page.locator(".sum .op")).toHaveText("<");
  await expect(page.locator(".ghost")).toHaveCount(1);
});

for (const [a, b, choice, op] of [["1-3", "1-4", "#pizza-a", ">"], ["3-4", "5-8", "#pizza-a", ">"], ["1-2", "3-6", "#btnSame", "="], ["2-3", "3-4", "#pizza-b", "<"]]) {
  test(`which is more: ${a} against ${b}`, async ({ page }) => {
    await compare(page, `&kind=more&a=${a}&b=${b}`);
    await page.click(choice);
    await phase(page, "done");
    await expect(page.locator(".sum .op")).toHaveText(op);
    await page.click("#btnNext");
    await expect(body(page)).toHaveAttribute("data-kind", "same");  // the two kinds take turns
  });
}

const add = async (page, n) => { for (let i = 0; i < n; i++) await page.click("#btnAdd"); };
const bSlices = page => page.locator("#pizza-b > svg .slice");

test("make the same: matching is not enough, the child has to say so", async ({ page }) => {
  await compare(page, "&kind=same&a=1-2&b=8");
  await expect(say(page)).toHaveText("Give Panda as much pizza as Fox. Then tap “Same now!”");
  await expect(page.locator("#btnLess")).toBeDisabled();
  await add(page, 4);
  await page.waitForTimeout(1200);
  await phase(page, "make");                            // nothing ends by itself
  await expect(page.locator(".ghost, #btnNext")).toHaveCount(0);
  await page.click("#btnCheck");
  await phase(page, "done");
  await expect(say(page)).toHaveText("Same amount of pizza, in smaller slices!");
  await expect(page.locator(".sum .op")).toHaveText("=");
  await expect(page.locator(".sum .fr").first()).toHaveAccessibleName("1 out of 2");
  await expect(page.locator(".sum .fr").last()).toHaveAccessibleName("4 out of 8");
});

test("too few, too many and take back: shown kindly, then carry on", async ({ page }) => {
  await compare(page, "&kind=same&a=1-2&b=8");
  await page.click("#btnCheck");                        // with no slices at all
  await expect(say(page)).toHaveText("Panda has no pizza yet. Add some!");
  await expect(page.locator(".ghost")).toHaveCount(0);
  await phase(page, "make");

  for (const [to, words, under] of [[2, "Panda has less. Add some more.", "a"], [3, "Panda has a bit less. Add one more.", "a"],
    [5, "Panda has a bit more. Take one back.", "b"], [8, "Panda has more. Take some back.", "b"]]) {
    const have = await bSlices(page).count();
    for (let i = have; i < to; i++) await page.click("#btnAdd");
    await expect(page.locator(".ghost")).toHaveCount(0);  // a change clears the last check
    await page.click("#btnCheck");
    await expect(say(page)).toHaveText(words);
    await phase(page, "make");
    // the smaller share slides onto the bigger one, so the extra sticks out
    await expect(page.locator(`#pizza-${under === "a" ? "a" : "b"} .ghost`)).toHaveCount(1);
    await expect(page.locator("#btnNext")).toHaveCount(0);
  }
  await expect(page.locator("#btnAdd")).toBeDisabled();   // the pizza is full
  for (let i = 0; i < 4; i++) await page.click("#btnLess");
  await expect(bSlices(page)).toHaveCount(4);
  await page.click("#btnCheck");
  await phase(page, "done");
});

test("slices can be added and taken back on the pizza itself", async ({ page }) => {
  await compare(page, "&kind=same&a=1-2&b=4");
  const at = async (turn) => {
    const r = await page.locator("#pizza-b > svg").boundingBox();
    await page.mouse.click(r.x + r.width * (0.5 + 0.28 * Math.sin(turn * 2 * Math.PI)), r.y + r.height * (0.5 - 0.28 * Math.cos(turn * 2 * Math.PI)));
  };
  await at(0.6);                       // an empty place
  await expect(bSlices(page)).toHaveCount(1);
  await at(0.6);
  await expect(bSlices(page)).toHaveCount(2);
  await at(0.12);                      // a slice
  await expect(bSlices(page)).toHaveCount(1);
});

test("double taps during a check, and a new pizza while it slides", async ({ page }) => {
  await compare(page, "&kind=same&a=1-2&b=4");
  await add(page, 1);
  await page.locator("#btnCheck").dblclick();
  await phase(page, "proving");
  await expect(page.locator("#btnCheck")).toBeDisabled();
  await page.click("#btnAdd", { force: true });          // ignored while it slides
  await expect(page.locator(".ghost")).toHaveCount(1);
  await phase(page, "make");
  await expect(bSlices(page)).toHaveCount(1);

  await add(page, 1);
  await page.locator("#btnCheck").evaluate(b => { b.click(); b.click(); });
  await phase(page, "done");
  await expect(page.locator(".sum, #btnNext")).toHaveCount(2);

  await compare(page, "&kind=same&a=1-2&b=4");
  await add(page, 2);
  await page.click("#btnCheck");
  await page.click("#btnSkip");                          // while the share is on its way
  await page.waitForTimeout(1500);
  await phase(page, "make");                             // the next pizza, untouched
  await expect(bSlices(page)).toHaveCount(0);
  await expect(page.locator(".ghost, #btnNext, .conf")).toHaveCount(0);
});

test("make the same works for every pair there is", async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await compare(page);
  const all = await page.evaluate(() => SAMES.map(s => ({ n: s.a.n, d: s.a.d, b: s.b })));
  expect(all.length).toBeGreaterThan(10);
  for (const s of all) {
    const want = s.n * s.b / s.d;
    await compare(page, `&kind=same&a=${s.n}-${s.d}&b=${s.b}`);
    await add(page, want);
    await page.click("#btnCheck");
    await phase(page, "done");
    await expect(page.locator(".sum .fr").last()).toHaveAccessibleName(`${want} out of ${s.b}`);
  }
});

/* ---------- the friends' plates ---------- */
// how big what lies on each plate is: all its slices together
const plates = page => page.locator(".plate").evaluateAll(els => els.map(e => {
  const r = [...e.querySelectorAll(".slice .edge")].map(s => s.getBoundingClientRect());
  const span = (lo, hi) => Math.max(...r.map(b => b[hi])) - Math.min(...r.map(b => b[lo]));
  return { view: e.querySelector("svg")?.getAttribute("viewBox") ?? null, size: e.getBoundingClientRect().width,
    slice: r.length ? Math.max(span("left", "right"), span("top", "bottom")) : 0 };
}));
for (const [friends, each] of PAIRS) {
  test(`plates for ${friends} friends with ${each} each: big slices, one zoom`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await share(page, `&friends=${friends}&slices=${friends * each}`);
    await upToName(page, friends, each);
    const seen = await plates(page);
    expect(new Set(seen.map(p => p.view)).size).toBe(1);
    for (const p of seen) {
      expect(p.slice / p.size, "the share fills most of the plate").toBeGreaterThan(0.6);
      expect(p.slice / p.size).toBeLessThanOrEqual(1);
    }
  });
}

test("unfair plates look unequal", async ({ page }) => {
  await share(page, "&friends=3&slices=6");
  await cut(page, 4);
  const to = async i => { const p = await slicePoint(page); await drag(page, p, await centre(page.locator(".friend").nth(i))); };
  await to(0); await to(0); await to(1);
  await expect.poll(() => given(page)).toEqual([2, 1, 0]);
  const seen = await plates(page);
  expect(seen[0].view).toBe(seen[1].view);
  expect(seen[0].slice).toBeGreaterThan(seen[1].slice * 1.2);
});

/* ---------- links, drag, touch, keys ---------- */
test("deep links open play, keep from, and ignore bad values", async ({ page }) => {
  await share(page, "&friends=3&slices=6&ask=left&eat=2");
  await expect(page.locator("#intro")).toHaveClass(/hide/);
  await expect(body(page)).toHaveAttribute("data-slices", "6");
  await expect(page.locator("#backBtn")).toHaveAttribute("href", "/games/math/index.html?from=/games");
  for (const bad of ["&friends=5&slices=5", "&friends=3&slices=4", "&friends=x&slices=8", "&slices=99"]) {
    await share(page, bad);
    await expect(body(page)).toHaveAttribute("data-friends", "4");
    await expect(body(page)).toHaveAttribute("data-slices", "4");
  }
  await share(page, "&friends=2&slices=4&ask=nonsense&eat=9");
  await expect(body(page)).toHaveAttribute("data-ask", "one");
  await expect(body(page)).toHaveAttribute("data-eat", "1");
  for (const bad of ["&a=1-5&b=1-4", "&a=4-4&b=1-4", "&kind=same&a=1-2&b=3", "&a=half"]) {
    await compare(page, bad);
    await expect(body(page)).toHaveAttribute("data-a", "1-3");
  }
  await page.goto(PAGE + "?level=7");
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 15, from.y + 15, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}
const centre = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

test("slices can be dragged to a chosen friend; a stray or greedy drop does nothing", async ({ page }) => {
  await share(page);
  await cut(page, 4);
  await drag(page, await slicePoint(page), { x: 4, y: 300 });
  expect(await given(page)).toEqual([0, 0, 0, 0]);
  await expect(page.locator("#pizza .slice:not(.gone)")).toHaveCount(4);
  await drag(page, await slicePoint(page), await centre(page.locator(".friend").nth(2)));
  await expect.poll(() => given(page)).toEqual([0, 0, 1, 0]);
  await drag(page, await slicePoint(page), await centre(page.locator(".friend").nth(2)));
  await expect(say(page)).toContainText("has enough");
  expect(await given(page)).toEqual([0, 0, 1, 0]);
  await serve(page, 3);
  await phase(page, "name");
  await expect(page.locator(".flyer")).toHaveCount(0);
});

test("the spare slice can be dragged onto the second pizza", async ({ page }) => {
  await compare(page, "&kind=same&a=1-2&b=4");
  await drag(page, await centre(page.locator("#btnAdd")), await centre(page.locator("#say")));
  await expect(page.locator("#pizza-b .slice")).toHaveCount(0);
  await drag(page, await centre(page.locator("#btnAdd")), await centre(page.locator("#pizza-b")));
  await expect(page.locator("#pizza-b > svg .slice")).toHaveCount(1);
  await expect(page.locator(".flyer")).toHaveCount(0);
});

test.describe("touch screen with reduced motion", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 }, contextOptions: { reducedMotion: "reduce" } });

  test("finger taps and a finger drag play a round", async ({ page }) => {
    await share(page);
    await page.tap('.cutBtn[data-d="4"]');
    await phase(page, "give");
    const touch = await page.context().newCDPSession(page);
    const a = await slicePoint(page), b = await centre(page.locator(".friend").nth(3));
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
    for (let i = 1; i <= 8; i++) {
      await page.waitForTimeout(16);
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }] });
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => given(page)).toEqual([0, 0, 0, 1]);
    await serve(page, 3, true);
    await phase(page, "name");
    await right(page).tap();
    await phase(page, "done");
    await expect(page.locator(".conf")).toHaveCount(0);
  });
});

test("keyboard alone plays a round", async ({ page }) => {
  await share(page);
  await page.locator('.cutBtn[data-d="4"]').press("Enter");
  await phase(page, "give");
  await page.locator("#pizza .slice").first().focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Enter");
  await phase(page, "name");
  await right(page).press("Enter");
  await phase(page, "done");
});

test("double taps, taps mid-cut and a new pizza mid-animation leave nothing behind", async ({ page }) => {
  await share(page);
  await page.locator('.cutBtn[data-d="4"]').dblclick();
  await phase(page, "give");
  await page.locator("#pizza .slice").first().evaluate(s => { for (let i = 0; i < 5; i++) s.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
  await expect.poll(() => given(page)).toEqual([1, 0, 0, 0]);
  await serve(page, 1);
  await page.click("#btnSkip");                       // while the slice is still flying
  await phase(page, "cut");
  await page.waitForTimeout(800);
  await phase(page, "cut");
  expect(await given(page)).toEqual(expect.arrayContaining([0]));
  await expect(page.locator(".flyer, .slice")).toHaveCount(0);
  await page.locator(".cutBtn:enabled").first().click();
  await page.click("#btnSkip");                       // while the knife is still cutting
  await phase(page, "cut");
  await page.waitForTimeout(1500);
  await expect(page.locator(".slice, .knife")).toHaveCount(0);

  await compare(page, "&kind=more&a=1-3&b=1-4");
  await page.click("#pizza-a");
  await page.click("#pizza-b", { force: true });      // during the proof: ignored
  await page.click("#btnSkip");
  await page.waitForTimeout(1500);
  await phase(page, "make");
  await expect(page.locator(".ghost, #btnNext")).toHaveCount(0);
});

test("turning the screen while a slice flies keeps the round going", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await share(page, "&friends=4&slices=8");
  await cut(page, 8);
  await serve(page, 3);
  await page.setViewportSize({ width: 812, height: 375 });
  await serve(page, 5);
  await phase(page, "name");
  await expectFits(page);
  expect(await given(page)).toEqual([2, 2, 2, 2]);
});

test("sound button and level buttons", async ({ page }) => {
  await share(page);
  await page.click("#btnSound");
  await expect(page.locator("#btnSound")).toHaveAttribute("aria-pressed", "false");
  await page.click('.lvl[data-level="2"]');
  await expect(body(page)).toHaveAttribute("data-phase", "more");
  await expect(page).toHaveURL(/\?from=\/games&level=2$/);
});

/* ---------- it fits, at every size ---------- */
for (const size of SIZES) {
  test.describe(() => {
    test.use(screen(size));

    test(`8 slices and 4 friends fit ${size.width}x${size.height}`, async ({ page }) => {
      await page.goto(PAGE + FROM);
      await expect(page.locator(".lvlBig").last()).toBeInViewport({ ratio: 1 });
      await share(page, "&friends=4&slices=8&ask=gone&eat=3");
      await expectFits(page);
      await cut(page, 3);
      await serve(page, 3);
      await phase(page, "acting");
      await expectFits(page);
      await phase(page, "cut");
      await cut(page, 8);
      await expectFits(page);
      await serve(page, 8);
      await phase(page, "name");
      await expectFits(page);
      await right(page).click();
      await phase(page, "done");
      await expectFits(page);
    });

    test(`both kinds of level 2 fit ${size.width}x${size.height}`, async ({ page }) => {
      await compare(page, "&kind=more&a=7-8&b=5-6");
      await expectFits(page);
      await page.click("#btnSame");
      await expect(say(page)).toContainText("sticks out");
      await expectFits(page);
      await page.click("#pizza-a");
      await phase(page, "done");
      await expectFits(page);
      await compare(page, "&kind=same&a=3-4&b=8");
      await expectFits(page);
      await page.click("#btnCheck");
      await expect(say(page)).toContainText("no pizza yet");
      await add(page, 8);
      await page.click("#btnCheck");
      await expect(say(page)).toContainText("Take some back");
      await expectFits(page);
      await page.click("#btnLess");
      await page.click("#btnLess");
      await page.click("#btnCheck");
      await phase(page, "done");
      await expectFits(page);
    });
  });
}

test("the intro's pizza slice is drawn, with no pepperoni emoji", async ({ page }) => {
  await page.goto("/games/math/fractions.html");
  await expect(page.locator("#intro .isub svg")).toBeVisible();
  await expect(page.locator("#intro .isub")).toHaveText("Fractions");
  expect(await page.content()).not.toContain("🍕");
});
