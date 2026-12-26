import { test, expect } from "@playwright/test";

// Break & Share (static vanilla-JS game under /games/math/): division by
// partial quotients — see, break, share (with a light prediction), join.

const PAGE = "/games/math/share.html";
const FROM = "?from=/games";
// the phone is the main design: upright first, then on its side, then bigger screens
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
const chunk = (page, place) => page.locator(`.chunk[data-place="${place}"]`);
const totals = page => page.locator(".friend .total").allTextContents();

async function open(page, level, friends) {
  await page.goto(`${PAGE}${FROM}&level=${level}${friends ? `&friends=${friends}` : ""}`);
  await expect(body(page)).toHaveAttribute("data-phase", "see");
}
async function breakApart(page) {
  const count = await page.locator(".chunk").count();
  for (let i = 0; i < count; i++) await page.locator(".chunk:not(.broken)").first().click();
  await expect(body(page)).toHaveAttribute("data-phase", "share");
}
async function share(page, place) {
  await chunk(page, place).click();
  await expect(page.locator(".guess")).toHaveCount(3);
  await page.click('.guess[data-right="1"]');
  await expect(chunk(page, place)).toHaveCount(0, { timeout: 15_000 });
}
async function join(page) {
  await page.click("#btnJoin");
  await expect(body(page)).toHaveAttribute("data-phase", "done");
}
// no page scroll, no overlapping parts, nothing spilling out of the play area
async function expectFits(page) {
  const problems = await page.evaluate(() => {
    const out = [], d = document.documentElement;
    if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) out.push(`page scrolls: ${d.scrollWidth}x${d.scrollHeight}`);
    const rect = s => document.querySelector(s).getBoundingClientRect();
    const hit = (a, b) => a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const parts = ["#backBtn", "#logo", "#tools", "#levels", "#say", "#stage", "#friends", "#dock"];
    parts.forEach((p, i) => parts.slice(i + 1).forEach(q => { if (hit(rect(p), rect(q))) out.push(`${p} overlaps ${q}`); }));
    const stage = rect("#stage");
    const inside = [...document.querySelectorAll("#pile:not([hidden]) .chunk, #sums .sum, #joinBox:not([hidden]) > *")];
    inside.forEach((e, i) => {
      const r = e.getBoundingClientRect();
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < stage.top - 2 || r.bottom > stage.bottom + 3) out.push(`${e.className} leaves the stage`);
      inside.slice(i + 1).forEach(o => { if (hit(r, o.getBoundingClientRect())) out.push(`${e.className} overlaps ${o.className}`); });
    });
    // on a phone: big enough for a child's finger and eyes
    if (Math.min(innerWidth, innerHeight) < 500) {
      for (const c of document.querySelectorAll(".chunk")) {
        const r = c.getBoundingClientRect();
        if (r.width < 48 || r.height < 48) out.push(`${c.className} too small to touch`);
      }
      for (const b of document.querySelectorAll("#dock button")) {
        const r = b.getBoundingClientRect();
        if (r.height < 56) out.push("button under 56px");
        if (r.bottom > innerHeight - 4) out.push("button against the bottom edge");
      }
      if (parseFloat(getComputedStyle(document.querySelector("#say")).fontSize) < 18) out.push("instruction under 18px");
    }
    return out;
  });
  expect(problems).toEqual([]);
}
const unit = page => page.evaluate(() => parseFloat(document.body.style.getPropertyValue("--u")));
// press "new number" until the wanted one comes up
async function goTo(page, number) {
  await page.evaluate(n => {
    for (let i = 0; i < 50000 && document.body.dataset.number !== n; i++) document.querySelector("#btnSkip").click();
  }, number);
  await expect(body(page)).toHaveAttribute("data-number", number);
}

let errors;
test.beforeEach(({ page }) => {
  errors = [];
  page.on("pageerror", e => errors.push(String(e)));
});
test.afterEach(() => expect(errors).toEqual([]));

test("468 ÷ 2: intro, break, share by tapping, join", async ({ page }) => {
  await page.goto(PAGE + FROM);
  await page.click('.lvlBig[data-level="1"]');
  await expect(page.locator("#big")).toHaveText("468");
  await expect(page.locator("#pile .blk.h")).toHaveCount(4);
  await expect(page.locator("#pile .blk.t")).toHaveCount(6);
  await expect(page.locator("#pile .blk.o")).toHaveCount(8);
  await expect(page).toHaveURL(/\?from=\/games&level=1$/);

  await breakApart(page);
  await expect(page.locator(".chunk .tag")).toHaveText(["400", "60", "8"]);
  await share(page, "t"); // any order
  await share(page, "h");
  await share(page, "o");
  await expect(page.locator("#sums .sum")).toHaveText(["60 ÷ 2 = 30", "400 ÷ 2 = 200", "8 ÷ 2 = 4"]);
  expect(await totals(page)).toEqual(["200 + 30 + 4", "200 + 30 + 4"]);
  await expect(page.locator(".basket .blk.half")).toHaveCount(0);
  await expect(page.locator(".basket").first().locator(".blk.h")).toHaveCount(2);

  await join(page);
  await expect(page.locator(".addline")).toHaveText("200+30+4=234");
  await expect(page.locator(".answer")).toHaveText("468 ÷ 2 = 234");
  await expect(page.locator("#btnNext")).toBeVisible();
  await page.goBack(); // Back returns to the intro
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

for (const size of SIZES) {
  test.describe(() => {
    test.use(screen(size));

    test(`567 ÷ 2 cracks and ends in 283.5, fitting ${size.width}x${size.height}`, async ({ page }) => {
      await open(page, 2);
      await expect(page.locator("#big")).toHaveText("567");
      await expectFits(page);
      await breakApart(page);
      await expect(page.locator(".chunk .tag")).toHaveText(["500", "60", "7"]);
      await expectFits(page);
      await chunk(page, "h").click();
      await expectFits(page);
      await page.click('.guess[data-right="1"]');
      await expect(page.locator(".halfValue")).toHaveText(["50", "50"]);
      await expect(page.locator("#say")).toHaveText("100 cracks into 50 and 50.");
      await expectFits(page);
      await expect(chunk(page, "h")).toHaveCount(0, { timeout: 15_000 });
      await expect(page.locator(".halfValue")).toHaveCount(0);
      await expect(page.locator("#sums .sum")).toHaveText(["500 ÷ 2 = 250"]);
      await share(page, "t");
      await chunk(page, "o").click();
      await page.click('.guess[data-right="1"]');
      await expect(page.locator(".halfValue")).toHaveText(["0.5", "0.5"]);
      await expect(page.locator("#say")).toHaveText("1 cracks into 0.5 and 0.5.");
      await expect(chunk(page, "o")).toHaveCount(0, { timeout: 15_000 });
      for (const basket of await page.locator(".basket").all()) {
        await expect(basket.locator(".blk.h.half")).toHaveCount(1); // 100 → 50 + 50
        await expect(basket.locator(".blk.t.half")).toHaveCount(0); // six tens share evenly
        await expect(basket.locator(".blk.o.half")).toHaveCount(1); // 1 → 0.5 + 0.5
      }
      expect(await totals(page)).toEqual(["250 + 30 + 3.5", "250 + 30 + 3.5"]);
      await expectFits(page);
      await join(page);
      await expect(page.locator(".addline")).toHaveText("250+30+3.5=283.5");
      await expect(page.locator(".answer")).toHaveText("567 ÷ 2 = 283.5");
      await expectFits(page);
    });
  });
}

// the busiest rounds there are: the most blocks in the pile and in the baskets
for (const size of SIZES) {
  test.describe(() => {
    test.use(screen(size));

    test(`worst-case numbers fit every phase at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(120_000);
      const units = {};
      for (const [level, number, friends] of [[2, "999", 2], [1, "888", 2], [1, "999", 3]]) {
        await open(page, level, friends);
        await goTo(page, number);
        await expect(body(page)).toHaveAttribute("data-friends", String(friends));
        (units[friends] ||= []).push(await unit(page));
        await expectFits(page);
        await breakApart(page);
        await expectFits(page);
        for (const place of ["o", "t", "h"]) { // hundreds last: the tallest the screen gets
          await chunk(page, place).click();
          await expectFits(page);
          await page.click('.guess[data-right="1"]');
          await expect(chunk(page, place)).toHaveCount(0, { timeout: 20_000 });
          await expectFits(page);
        }
        await join(page);
        await expectFits(page);
      }
      for (const sizes of Object.values(units)) expect(new Set(sizes).size, "blocks stay the same size from round to round").toBe(1);
    });
  });
}

test("a phone gives the blocks and baskets the room", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, 2);
  const box = sel => page.locator(sel).first().boundingBox();
  expect((await box("#pile .blk.o")).width, "single cube").toBeGreaterThanOrEqual(12);
  expect((await box("#pile .blk.h")).width, "hundred block").toBeGreaterThanOrEqual(70);
  expect((await box(".basket")).height, "basket").toBeGreaterThanOrEqual(225);
});

test("fills a 1920x940 screen with child-sized things", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 940 });
  await open(page, 2);
  const height = async sel => (await page.locator(sel).first().boundingBox()).height;
  const font = sel => page.locator(sel).evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  expect(await height("#pile .blk.o"), "single cube").toBeGreaterThanOrEqual(26);
  expect(await font("#say"), "instruction").toBeGreaterThanOrEqual(26);
  expect(await font("#big"), "big number").toBeGreaterThanOrEqual(90);
  const friends = await page.locator("#friends").boundingBox();
  expect(friends.width / 1920, "width used").toBeGreaterThanOrEqual(.75);
  const cube = await height("#pile .blk.o");
  await breakApart(page);
  await chunk(page, "o").click();
  expect(await height(".guess"), "guess button").toBeGreaterThanOrEqual(80);
  const top = (await page.locator("#backBtn").boundingBox()).y;
  const dock = await page.locator("#dock").boundingBox();
  expect((dock.y + dock.height - top) / 940, "height used").toBeGreaterThanOrEqual(.9);
  await page.click('.guess[data-right="1"]');
  await expect(chunk(page, "o")).toHaveCount(0, { timeout: 15_000 });
  expect(await height(".basket .blk.o"), "same size in the basket").toBeCloseTo(cube, 0);
});

test("turning or resizing the screen mid-round reflows cleanly", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 940 });
  await open(page, 2);
  await goTo(page, "999");
  await breakApart(page);
  await share(page, "t");
  for (const size of [{ width: 375, height: 812 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 1920, height: 940 }]) {
    await page.setViewportSize(size);
    // the game lays out again on the resize event, which comes with the next frame
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expectFits(page);
  }
  await share(page, "h");
  await share(page, "o");
  await join(page);
  await expect(page.locator(".answer")).toHaveText("999 ÷ 2 = 499.5");
});

test("dragging pulls a chunk off and shares it; a stray drop does nothing", async ({ page }) => {
  await open(page, 2);
  const drag = async (place, to) => {
    const b = await chunk(page, place).boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(to?.x ?? b.x + b.width / 2 + 40, to?.y ?? b.y + b.height / 2 + 20, { steps: 8 });
    await page.mouse.up();
  };
  await drag("h");
  await expect(chunk(page, "h")).toHaveClass(/broken/);
  await drag("t");
  await drag("o");
  await expect(body(page)).toHaveAttribute("data-phase", "share");
  await drag("h", { x: 30, y: 200 }); // not on the friends
  await expect(body(page)).toHaveAttribute("data-phase", "share");
  const f = await page.locator("#friends").boundingBox();
  await drag("h", { x: f.x + f.width / 2, y: f.y + f.height / 2 });
  await expect(body(page)).toHaveAttribute("data-phase", "predict");
});

test("a 3-friend round", async ({ page }) => {
  await open(page, 1, 3);
  await page.click("#btnSkip");
  await expect(body(page)).toHaveAttribute("data-friends", "3");
  await expect(page.locator(".friend")).toHaveCount(3);
  const n = Number(await body(page).getAttribute("data-number"));
  await page.setViewportSize({ width: 375, height: 812 });
  await breakApart(page);
  for (const place of await page.locator(".chunk").evaluateAll(els => els.map(e => e.dataset.place))) {
    await share(page, place);
  }
  await expectFits(page);
  await join(page);
  await expect(page.locator(".answer")).toHaveText(`${n} ÷ 3 = ${n / 3}`);
  await expectFits(page);
});

test("a cracked ten shows 5 and 5", async ({ page }) => {
  await open(page, 2);
  await page.evaluate(() => {   // next numbers until the tens digit is odd
    while (Math.floor(+document.body.dataset.number / 10) % 2 === 0) document.querySelector("#btnSkip").click();
  });
  await breakApart(page);
  await chunk(page, "t").click();
  await page.click('.guess[data-right="1"]');
  await expect(page.locator(".halfValue")).toHaveText(["5", "5"]);
  await expect(page.locator("#say")).toHaveText("10 cracks into 5 and 5.");
  await expect(chunk(page, "t")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".basket .blk.t.half")).toHaveCount(2);
});

/* ---------- a wrong guess is acted out ---------- */
const guess = (page, value) => page.locator(".guess", { hasText: new RegExp(`^${value}$`) });
const amounts = page => page.locator(".friend .total .amount");
const say = page => page.locator("#say");
const phase = (page, name) => expect(body(page)).toHaveAttribute("data-phase", name, { timeout: 30_000 });
const options = page => page.locator(".guess").allTextContents();

// a round on `number` with the chunk picked up and `value` among its guesses
async function offer(page, level, number, place, value, friends) {
  for (let i = 0; i < 30; i++) {
    await open(page, level, friends);
    await goTo(page, number);
    await breakApart(page);
    await chunk(page, place).click();
    if (await guess(page, value).count()) return;
  }
  throw new Error(`${value} was never offered`);
}
// everything is back: nothing hidden, nothing left lying about
async function expectTidy(page) {
  await expect(page.locator(".actbox, .flyer, .halves, .look, .friend.acting")).toHaveCount(0);
  const hidden = await page.locator("#pile .blk, .basket .blk").evaluateAll(els => els.filter(e => getComputedStyle(e).visibility === "hidden").length);
  expect(hidden, "hidden blocks").toBe(0);
}

const NAMES = ["Fox", "Panda", "Frog", "Rabbit", "Elephant"];
const WHO = ["fox", "panda", "frog", "rabbit", "elephant"];
const whoAt = page => page.locator(".friend").evaluateAll(els => els.map(e => e.dataset.who));
const namesAt = async page => (await whoAt(page)).map(w => NAMES[WHO.indexOf(w)]);
const moods = page => page.locator(".friend").evaluateAll(els => els.map(e => e.dataset.mood));
const allVoices = page => page.evaluate(() => (document.body.dataset.voices || "").split(" ").filter(Boolean));
// without the "hmm" said when a group is picked up (that has its own test)
const voicesPlayed = async page => (await allVoices(page)).filter(v => !v.includes("-think-"));
const numbers = async page => (await amounts(page).allTextContents()).map(Number);
const listed = a => a.join(" and ");
// each face shows the picture that goes with its mood
async function expectPictures(page) {
  const found = await page.locator(".friend").evaluateAll(els => els.map(e => [e.dataset.who, e.dataset.mood, e.querySelector(".face img").src]));
  found.forEach(([who, mood, src]) => expect(src).toContain(`share/${who}-${mood}.webp?v=`));
  await expect.poll(() => page.locator(".face img").evaluateAll(els => els.every(e => e.complete && e.naturalWidth > 0))).toBe(true);
}

const WRONG = [
  { name: "too small", number: "567", guess: "200", gets: [200, 200], line: () => "100 is still here! Can they get more?" },
  { name: "too big", number: "567", guess: "300", gets: [300, 200], line: short => `Uh-oh, ${short} has less. Is that fair?` },
  { name: "the whole chunk", number: "567", guess: "500", gets: [500, 0], line: short => `${short} has none! Let's share.` },
  { name: "more than the chunk", number: "135", guess: "200", gets: [100, 0], line: short => `There is only 100. ${short} has none!` },
];
for (const w of WRONG) {
  test(`a wrong guess that is ${w.name} is acted out, then asked again`, async ({ page }) => {
    await offer(page, 2, w.number, "h", w.guess);
    const value = await chunk(page, "h").locator(".tag").textContent();
    const before = await options(page);
    await guess(page, w.guess).click();
    await expect(say(page)).toHaveText(/still here|has (less|none)/, { timeout: 15_000 });
    const gets = await numbers(page);
    expect([...gets].sort()).toEqual([...w.gets].sort());
    const most = Math.max(...gets), uneven = gets.some(g => g < most);
    const sad = gets.findIndex(g => g < most), glad = gets.indexOf(most);
    const who = await whoAt(page), line = w.line((await namesAt(page))[sad]);
    await expect(say(page)).toHaveText(line);
    // blocks still in the pile: everyone is surprised
    expect(await moods(page)).toEqual(gets.map(g => !uneven ? "surprised" : g === most ? "happy" : "sad"));
    await expectPictures(page);
    await expect(page.locator(uneven ? ".basket.look" : ".chunk.look")).not.toHaveCount(0);
    await expect(page.locator(".guess:enabled")).toHaveCount(0);
    if (uneven) {                                   // a glad voice, then the sad one
      await expect.poll(() => voicesPlayed(page).then(v => v.length), { timeout: 8000 }).toBe(2);
      const [first, second] = await voicesPlayed(page);
      expect(first).toMatch(new RegExp(`^${who[glad]}-happy-[12]$`));
      expect(second).toMatch(new RegExp(`^${who[sad]}-${gets[sad] ? "less" : "none"}-[12]$`));
    }
    await page.waitForTimeout(1500);             // still there to read
    await expect(say(page)).toHaveText(line);

    await phase(page, "predict");
    await expect(say(page)).toHaveText(`Share ${value}. How much does each friend get?`);
    expect(await options(page), "same guesses, same order").toEqual(before);
    await expect(guess(page, w.guess)).toBeDisabled();
    await expect(guess(page, w.guess)).toHaveAccessibleName(`${w.guess}, already tried`);
    await expect(page.locator(".guess:enabled")).toHaveCount(2);
    await expect(page.locator(".basket .blk")).toHaveCount(0);
    expect(await totals(page)).toEqual(["", ""]);
    expect(await moods(page)).toEqual(["neutral", "neutral"]);
    if (!uneven) expect(await voicesPlayed(page)).toEqual([expect.stringMatching(/-left-[12]$/)]);
    await expectTidy(page);

    await page.click('.guess[data-right="1"]');  // right on the second try: everyone is glad
    await expect(chunk(page, "h")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator("#sums .sum")).toHaveCount(1);
    await phase(page, "share");
    expect(await moods(page)).toEqual(["happy", "happy"]);
    await expect.poll(() => voicesPlayed(page).then(v => v.at(-1)), { timeout: 8000 }).toMatch(/-fair-[12]$/);
    await expect.poll(() => moods(page), { timeout: 8000 }).toEqual(["neutral", "neutral"]);
  });
}

test("either friend can be the one who goes without", async ({ page }) => {
  test.setTimeout(120_000);
  const seen = new Set();
  for (let i = 0; i < 16 && seen.size < 2; i++) {
    await offer(page, 2, "567", "h", "500");
    await guess(page, "500").click();
    await expect(say(page)).toHaveText(/has none/, { timeout: 15_000 });
    const gets = await numbers(page);
    const sad = gets.indexOf(0);
    expect((await moods(page))[sad]).toBe("sad");
    await expect(say(page)).toContainText(`${(await namesAt(page))[sad]} has none`);
    seen.add(sad);
  }
  expect([...seen].sort()).toEqual([0, 1]);
});

for (const [value, shares] of [["900", [900, 0, 0]], ["400", [400, 400, 100]]]) {
  test(`three friends and a guess of ${value}: the right faces and names`, async ({ page }) => {
    await offer(page, 1, "999", "h", value, 3);
    await guess(page, value).click();
    await expect(say(page)).toHaveText(/(has|have) (less|none)/, { timeout: 20_000 });
    const gets = await numbers(page), most = Math.max(...gets);
    expect([...gets].sort()).toEqual([...shares].sort());
    expect(await moods(page)).toEqual(gets.map(g => g === most ? "happy" : "sad"));
    const short = (await namesAt(page)).filter((_, i) => gets[i] < most);
    await expect(say(page)).toContainText(`${listed(short)} ${short.length > 1 ? "have" : "has"} ${value === "900" ? "none" : "less"}`);
    await expect.poll(() => voicesPlayed(page).then(v => v.length), { timeout: 8000 }).toBe(2);
    await page.waitForTimeout(2500);
    expect(await voicesPlayed(page), "one glad and one sad voice only").toHaveLength(2);
  });
}

test("the whole round ends with everyone glad", async ({ page }) => {
  await open(page, 2);
  await breakApart(page);
  for (const place of ["h", "t", "o"]) await share(page, place);
  await join(page);
  expect(await moods(page)).toEqual(["happy", "happy"]);
  await expectPictures(page);
});

// counts sounds started and stopped early
const watchAudio = page => page.addInitScript(() => {
  window.__audio = { started: 0, stopped: 0, live: 0 };
  const proto = AudioBufferSourceNode.prototype, start = proto.start, stop = proto.stop;
  proto.start = function (...a) {
    window.__audio.started++; window.__audio.live++;
    this.addEventListener("ended", () => window.__audio.live--);
    return start.apply(this, a);
  };
  proto.stop = function (...a) { window.__audio.stopped++; return stop.apply(this, a); };
});

async function quiet(page) {
  await expect.poll(() => allVoices(page).then(v => v.some(n => n.includes("-think-"))), { timeout: 8000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__audio.live), { timeout: 8000 }).toBe(0);
  await page.evaluate(() => { window.__audio.started = window.__audio.stopped = 0; });
}

test("muted: faces change and the game goes on, without a word", async ({ page }) => {
  await watchAudio(page);
  await offer(page, 2, "567", "h", "500");
  await quiet(page);
  await page.click("#btnSound");
  await guess(page, "500").click();
  await expect(say(page)).toHaveText(/has none/, { timeout: 15_000 });
  expect(await moods(page)).toContain("sad");
  await page.waitForTimeout(1500);                // still the full reading time
  await expect(body(page)).toHaveAttribute("data-phase", "acting");
  await phase(page, "predict");
  expect(await voicesPlayed(page)).toEqual([]);
  expect(await page.evaluate(() => window.__audio.started)).toBe(0);
});

for (const [name, button] of [["new number", "#btnSkip"], ["level switch", '.lvl[data-level="1"]'], ["sound off", "#btnSound"]]) {
  test(`${name} stops a voice mid-line`, async ({ page }) => {
    await watchAudio(page);
    await offer(page, 2, "567", "h", "500");
    await quiet(page);
    await guess(page, "500").click();
    await expect.poll(() => page.evaluate(() => window.__audio.started), { timeout: 15_000 }).toBe(1);
    await page.click(button);
    expect(await page.evaluate(() => window.__audio.stopped)).toBe(1);
    await page.waitForTimeout(3000);
    expect(await page.evaluate(() => window.__audio.started), "nothing more is said").toBe(1);
  });
}

test("Back and a hidden page silence the voices", async ({ page }) => {
  await watchAudio(page);
  for (const [i, leave] of [
    () => page.evaluate(() => dispatchEvent(new PopStateEvent("popstate"))),
    () => page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    }),
  ].entries()) {
    await offer(page, 2, "567", "h", "500");
    await quiet(page);
    await guess(page, "500").click();
    await expect.poll(() => page.evaluate(() => window.__audio.started), { timeout: 15_000 }).toBe(1);
    await leave();
    expect(await page.evaluate(() => window.__audio.stopped), `way out ${i}`).toBe(1);
  }
});

test("missing pictures and sounds do not stop the game", async ({ page }) => {
  await page.route("**/games/math/share/**", route => route.fulfill({ status: 404, body: "" }));
  await offer(page, 2, "567", "h", "500");
  await guess(page, "500").click();
  await expect(say(page)).toHaveText(/has none/, { timeout: 15_000 });
  await expect(page.locator(".face")).toHaveText(["🦊", "🐼"]);   // the emoji stand in
  await phase(page, "predict");
  await page.click('.guess[data-right="1"]');
  await expect(chunk(page, "h")).toHaveCount(0, { timeout: 15_000 });
  expect(await allVoices(page)).toEqual([]);
});

test("two wrong guesses: dealt together one round at a time, then the child says it", async ({ page }) => {
  await offer(page, 2, "567", "h", "200");
  await guess(page, "200").click();
  await phase(page, "predict");
  await guess(page, "500").click();
  await expect(say(page)).toHaveText("Let's share it together.");
  await expect(amounts(page)).toHaveText(["100", "100"], { timeout: 15_000 });
  await expect(say(page)).toHaveText("100 for Fox, 100 for Panda");
  await expect(amounts(page)).toHaveText(["200", "200"], { timeout: 15_000 });
  await expect(page.locator(".halfValue")).toHaveText(["50", "50"], { timeout: 15_000 });
  await expect(amounts(page)).toHaveText(["250", "250"], { timeout: 15_000 });
  await phase(page, "tell");
  await expect(say(page)).toHaveText("How much did each friend get?");
  await expect(page.locator(".guess:enabled")).toHaveText(["250"]);
  await expect(page.locator("#sums .sum")).toHaveCount(0);
  await chunk(page, "t").click();                // not until this one is answered
  await expect(body(page)).toHaveAttribute("data-phase", "tell");
  await guess(page, "250").click();
  await expect(page.locator("#sums .sum")).toHaveText(["500 ÷ 2 = 250"]);
  expect(await totals(page)).toEqual(["250", "250"]);
  await expectTidy(page);
  await share(page, "t");
  await share(page, "o");
  await join(page);
  await expect(page.locator(".answer")).toHaveText("567 ÷ 2 = 283.5");
});

test("wrong guesses are remembered for each chunk", async ({ page }) => {
  await offer(page, 2, "567", "h", "500");
  const first = await options(page);
  await guess(page, "500").click();
  await phase(page, "predict");
  await chunk(page, "t").click();
  await expect(page.locator(".guess:disabled")).toHaveCount(0);
  const tens = await options(page);
  await chunk(page, "h").click();
  expect(await options(page)).toEqual(first);
  await expect(guess(page, "500")).toBeDisabled();
  await chunk(page, "t").click();
  expect(await options(page)).toEqual(tens);
});

test("three friends: both short ones are named, and they are dealt one each", async ({ page }) => {
  await offer(page, 1, "999", "h", "900", 3);
  await guess(page, "900").click();
  await expect(say(page)).toHaveText(/have none!$/, { timeout: 20_000 });
  expect((await numbers(page)).sort()).toEqual([0, 0, 900]);
  await phase(page, "predict");
  await page.click('.guess[data-right="0"]:enabled');
  await expect(say(page)).toHaveText((await namesAt(page)).map(n => `100 for ${n}`).join(", "), { timeout: 15_000 });
  await phase(page, "tell");
  await expect(amounts(page)).toHaveText(["300", "300", "300"]);
  await page.click(".guess:enabled");
  await expect(page.locator("#sums .sum")).toHaveText(["900 ÷ 3 = 300"]);
});

test("new number, level switch and resize in the middle leave nothing stuck", async ({ page }) => {
  test.setTimeout(180_000);
  const restart = [
    ["#btnSkip", false], ['.lvl[data-level="1"]', false],
    ["#btnSkip", true], ['.lvl[data-level="1"]', true],
  ];
  for (const [button, guided] of restart) {
    await offer(page, 2, "567", "h", "500");
    await guess(page, "500").click();
    if (guided) {
      await phase(page, "predict");
      await page.click('.guess[data-right="0"]:enabled');
      await expect(amounts(page)).toHaveText(["100", "100"], { timeout: 15_000 });
    } else {
      await expect(page.locator(".actbox .blk").first()).toBeVisible();
      for (const b of await page.locator(".guess").all()) await b.click({ force: true }); // impatient taps
      await chunk(page, "t").click();
      await page.setViewportSize({ width: 375, height: 812 });
      await expect(say(page)).toHaveText(/has none! Let's share\.$/, { timeout: 15_000 });
      expect(await spills(page), "after turning the screen").toEqual([]);
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    await page.click(button);
    await expect(body(page)).toHaveAttribute("data-phase", "see");
    await page.waitForTimeout(3500);             // nothing from the old round comes back
    await expect(body(page)).toHaveAttribute("data-phase", "see");
    await expect(page.locator(".guess, .basket .blk, .amount")).toHaveCount(0);
    await expectTidy(page);
    await breakApart(page);
  }
});

// acted blocks and amounts that stick out of their place
const spills = page => page.evaluate(() => {
  const out = [];
  document.querySelectorAll(".friend").forEach((f, i) => {
    const basket = f.querySelector(".basket").getBoundingClientRect();
    f.querySelectorAll(".actbox .blk").forEach(b => {
      const r = b.getBoundingClientRect();
      if (r.left < basket.left || r.right > basket.right || r.top < basket.top || r.bottom > basket.bottom) out.push(`block leaves basket ${i}`);
    });
    const a = f.querySelector(".amount"), t = f.querySelector(".total");
    if (a && a.getBoundingClientRect().width > f.getBoundingClientRect().width) out.push(`amount too wide ${i}`);
    if (a && a.getBoundingClientRect().height > t.getBoundingClientRect().height + 1) out.push(`amount too tall ${i}`);
  });
  const faces = [...document.querySelectorAll(".face")];
  const others = [...document.querySelectorAll("#say, .lvl, .chunk, #sums .sum, #dock button, .amount, .actbox .blk, .face")];
  faces.forEach((f, i) => {
    const r = f.getBoundingClientRect();
    if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1) out.push(`face ${i} off screen`);
    for (const o of others) {
      if (o === f) continue;
      const q = o.getBoundingClientRect();
      if (q.width && r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`face ${i} over ${o.className || o.id}`);
    }
  });
  const s = document.querySelector("#say");
  if (s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1) out.push("instruction overflows");
  return out;
});
const layout = page => page.evaluate(() => ["#say", "#stage", ".basket", "#dock"].map(q => {
  const r = document.querySelector(q).getBoundingClientRect();
  return [q, Math.round(r.top), Math.round(r.height)].join(" ");
}));

const ACT_SIZES = [[360, 640], [375, 812], [812, 375], [768, 1024], [1280, 720], [1920, 940]]
  .map(([width, height]) => ({ width, height }));
for (const size of ACT_SIZES) {
  test.describe(() => {
    test.use(screen(size));

    test(`all 900 to one friend stays inside at ${size.width}x${size.height}`, async ({ page }) => {
      test.setTimeout(240_000);
      for (const [level, friends] of [[2, 2], [1, 3], [2, 4], [2, 5]]) {
        await offer(page, level, "999", "h", "900", friends);
        await share(page, "o");                    // baskets already hold earlier parts
        await share(page, "t");
        await chunk(page, "h").click();
        const before = await layout(page);
        await guess(page, "900").click();
        await expect(say(page)).toContainText("none", { timeout: 20_000 });
        const gets = await numbers(page);
        expect([...gets].sort()).toEqual([...Array(friends - 1).fill(0), 900]);
        await expect(page.locator(".friend").nth(gets.indexOf(900)).locator(".actbox .blk")).toHaveCount(9);
        await page.waitForTimeout(700);               // bounce and droop settle
        expect(await spills(page)).toEqual([]);
        expect(await layout(page), "nothing moves").toEqual(before);
        await expectFits(page);
        await phase(page, "predict");
        expect(await totals(page)).toEqual(Array(friends).fill({ 2: "45 + 4.5", 3: "30 + 3", 4: "22.5 + 2.25", 5: "18 + 1.8" }[friends]));
      }
    });
  });
}

test("guesses are whole blocks, always with \"didn't share\", sometimes short and sometimes over", async ({ page }) => {
  for (const level of [1, 2]) {
    await open(page, level);
    const seen = await page.evaluate(() => {
      const out = [], tenths = { h: 1000, t: 100, o: 10 };
      for (let i = 0; i < 200; i++) {
        document.querySelector("#btnSkip").click();
        const friends = +document.body.dataset.friends;
        const chunks = [...document.querySelectorAll(".chunk")];
        chunks.forEach(c => c.click());
        for (const c of chunks) {
          c.click();
          out.push({ friends, u: tenths[c.dataset.place], value: Math.round(+c.querySelector(".tag").textContent * 10),
            guesses: [...document.querySelectorAll(".guess")].map(b => Math.round(+b.textContent * 10)) });
        }
      }
      return out;
    });
    let short = 0, over = 0;
    for (const { friends, u, value, guesses } of seen) {
      const answer = value / friends, wrong = guesses.filter(v => v !== answer);
      expect(new Set(guesses).size, `${guesses}`).toBe(3);
      expect(wrong).toHaveLength(2);
      expect(wrong).toContain(value);
      for (const v of wrong) {
        expect(v).toBeGreaterThan(0);
        expect(v % u, `${v} is whole blocks`).toBe(0);
      }
      const other = wrong.find(v => v !== value);
      const near = other < answer ? answer - other <= u : other - answer <= (answer + u >= value ? 2 * u : u);
      expect(near, `${other} is near ${answer}`).toBe(true);
      other < answer ? short++ : over++;
    }
    expect(short).toBeGreaterThan(20);
    expect(over).toBeGreaterThan(20);
  }
});

test("generated numbers obey each level's rules, for 2 to 5 friends", async ({ page }) => {
  test.setTimeout(180_000);
  for (const level of [1, 2]) {
    for (const friends of [2, 3, 4, 5]) {
      await open(page, level, friends);
      const rounds = await page.evaluate(() => {
        const out = [];
        const value = text => {                   // "2.5", "⅓", "122⅔" → 300ths
          const third = "⅓⅔".indexOf(text.slice(-1)) + 1;
          return Math.round((third ? +text.slice(0, -1) + third / 3 : +text) * 300);
        };
        for (let i = 0; i < 300; i++) {
          const d = document.body.dataset;
          const round = {
            n: +d.number, friends: +d.friends, shown: document.querySelector("#big").textContent,
            chunks: [...document.querySelectorAll(".chunk .tag")].map(t => +t.textContent),
            empty: [...document.querySelectorAll(".chunk")].some(c => !c.querySelector(".blk")),
            seats: [...document.querySelectorAll(".friend")].map(f => f.dataset.who),
            guesses: [],
          };
          if (i < 60) {
            const chunks = [...document.querySelectorAll(".chunk")];
            chunks.forEach(c => c.click());
            for (const c of chunks) {
              c.click();
              round.guesses.push({ place: c.dataset.place, value: value(c.querySelector(".tag").textContent),
                offered: [...document.querySelectorAll(".guess")].map(b => [value(b.textContent), b.dataset.right]) });
            }
          }
          out.push(round);
          document.querySelector("#btnSkip").click();
        }
        return out;
      });
      expect(rounds[0].seats, "a fresh game starts with the first friends in order").toEqual(WHO.slice(0, friends));
      expect(rounds[0].n).toBe({ 1: [468, 639, 848, 555], 2: [567, 367, 567, 678] }[level][friends - 2]);
      rounds.forEach((r, i) => {
        const digits = [...r.shown].map(Number);
        expect(r.friends).toBe(friends);
        expect(new Set(r.seats).size).toBe(friends);
        expect(r.n).toBeGreaterThanOrEqual(100);
        expect(r.n).toBeLessThanOrEqual(999);
        if (i) expect(r.n, "not the same number straight away").not.toBe(rounds[i - 1].n);
        expect(r.chunks.length, `${r.n} has something to join`).toBeGreaterThanOrEqual(2);
        expect(r.chunks, "no zero chunk").not.toContain(0);
        expect(r.chunks.reduce((a, b) => a + b)).toBe(r.n);
        expect(r.empty).toBe(false);
        if (level === 1) expect(digits.every(d => d % friends === 0), `${r.n} ÷ ${friends}`).toBe(true);
        else {
          expect(digits.some(d => d % friends), `${r.n} ÷ ${friends} must crack`).toBe(true);
          if (friends === 3) expect([digits[0] % 3, digits[1] % 3], `${r.n}: only a one is cut into thirds`).toEqual([0, 0]);
        }
        for (const g of r.guesses) {
          const answer = g.value / friends, block = { h: 30000, t: 3000, o: 300 }[g.place];
          expect(Number.isInteger(answer), "exact").toBe(true);
          expect(new Set(g.offered.map(o => o[0])).size, `${JSON.stringify(g)}`).toBe(3);
          expect(g.offered.filter(o => o[1] === "1").map(o => o[0])).toEqual([answer]);
          const wrong = g.offered.filter(o => o[1] === "0").map(o => o[0]);
          expect(wrong).toContain(g.value);
          wrong.forEach(v => { expect(v).toBeGreaterThan(0); expect(v % block, "whole blocks").toBe(0); });
        }
      });
      const different = new Set(rounds.map(r => r.n)).size;
      if (level === 1 && friends === 5) expect(different, "only 505, 550 and 555 exist").toBe(3);
      else expect(different, "numbers vary").toBeGreaterThan(level === 1 && friends === 4 ? 12 : 30);
      expect(new Set(rounds.flatMap(r => r.seats)).size, "all five friends get a turn").toBe(5);
    }
  }
});

test("sound toggle and level switch", async ({ page }) => {
  await open(page, 1);
  await page.click("#btnSound");
  await expect(page.locator("#btnSound")).toHaveText("🔇");
  await page.click('.lvl[data-level="2"]');
  await expect(page.locator("#big")).toHaveText("567");
  await expect(page).toHaveURL(/level=2$/);
});

test("the menu links to the game and keeps the return link", async ({ page }) => {
  await page.goto("/games/math/index.html?from=/games");
  await page.click("a.gameCard.share");
  await expect(page).toHaveURL(/share(\.html)?\?from=\/games$/);
  await expect(page.locator("#intro")).toBeVisible();
  expect(await page.getAttribute("#backBtn", "href")).toMatch(/math\/index\.html\?from=\/games$/);
  await page.click(".introBack");
  await expect(page.locator("#returnPill")).toHaveAttribute("href", "/games");
});

test.describe("touch screen with reduced motion", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 }, contextOptions: { reducedMotion: "reduce" } });

  test("finger taps and drags play a whole round without flying blocks", async ({ page, context }) => {
    await open(page, 2);
    const touch = await context.newCDPSession(page);
    const centre = async loc => { const b = await loc.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    const swipe = async (a, b) => {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [a] });
      for (let i = 1; i <= 8; i++) {
        await new Promise(r => setTimeout(r, 16));   // a real finger takes time
        await touch.send("Input.dispatchTouchEvent", { type: "touchMove",
          touchPoints: [{ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }] });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    for (const place of ["h", "t", "o"]) await chunk(page, place).tap();
    await expect(body(page)).toHaveAttribute("data-phase", "share");

    await swipe(await centre(chunk(page, "h")), await centre(page.locator("#friends")));
    await expect(body(page)).toHaveAttribute("data-phase", "predict");
    await page.locator('.guess[data-right="1"]').tap();
    await expect(chunk(page, "h")).toHaveCount(0);
    await expect(page.locator(".flyer:not(.cracker), .conf")).toHaveCount(0);
    for (const place of ["t", "o"]) {
      await chunk(page, place).tap();
      await page.locator('.guess[data-right="1"]').tap();
      await expect(chunk(page, place)).toHaveCount(0);
    }
    await page.locator("#btnJoin").tap();
    await expect(page.locator(".answer")).toHaveText("567 ÷ 2 = 283.5");
    await expect(page.locator(".conf")).toHaveCount(0);
  });
});

/* ---------- two to five friends ---------- */
// the intro has its own chooser; the game's lies behind it
const pal = (page, n, where = "#dock") => page.locator(`${where} .pal[data-friends="${n}"]`);
const pressed = (page, where = "#dock") => page.locator(`${where} .pal[aria-pressed="true"]`).textContent();

test("the chooser: intro and play, kept in the address, Back, and bad values", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(PAGE + FROM);
  expect(await pressed(page, "#introPals")).toBe("2");
  for (const n of [2, 3, 4, 5]) {
    const box = await pal(page, n, "#introPals").boundingBox();
    expect(Math.min(box.width, box.height), "finger sized").toBeGreaterThanOrEqual(44);
  }
  await pal(page, 4, "#introPals").click();
  expect(await pressed(page, "#introPals")).toBe("4");
  await page.click('.lvlBig[data-level="2"]');
  await expect(page).toHaveURL(/\?from=\/games&level=2&friends=4$/);
  await expect(page.locator(".friend")).toHaveCount(4);
  await expect(page.locator("#dock .pal")).toHaveCount(4);
  expect(await pressed(page)).toBe("4");
  expect((await pal(page, 3).boundingBox()).height).toBeGreaterThanOrEqual(44);
  const first = await body(page).getAttribute("data-number");

  await page.click("#btnSkip");                    // the next number keeps the choice
  await expect(body(page)).toHaveAttribute("data-friends", "4");
  await page.click('.lvl[data-level="1"]');        // and so does the other level
  await expect(body(page)).toHaveAttribute("data-friends", "4");
  await expect(page).toHaveURL(/level=1&friends=4$/);

  await pal(page, 3).click();                      // changing it starts a new round
  await expect(body(page)).toHaveAttribute("data-friends", "3");
  await expect(page.locator(".friend")).toHaveCount(3);
  await expect(page).toHaveURL(/level=1&friends=3$/);
  expect(await body(page).getAttribute("data-number")).not.toBe(first);
  await pal(page, 2).click();                      // two is the default: nothing to remember
  await expect(page).toHaveURL(/\?from=\/games&level=1$/);
  await pal(page, 5).click();
  await breakApart(page);
  await expect(page.locator("#dock .pal")).toHaveCount(0);   // settled for this number

  await page.goBack();
  await expect(page.locator("#intro")).not.toHaveClass(/hide/);
});

for (const [query, friends] of [["level=2", 2], ["level=2&friends=5", 5], ["level=2&friends=9", 2], ["level=2&friends=abc", 2], ["level=2&friends=1", 2]]) {
  test(`a link with ?${query} has ${friends} friends`, async ({ page }) => {
    await page.goto(`${PAGE}?${query}`);
    await expect(body(page)).toHaveAttribute("data-friends", String(friends));
    await expect(page.locator(".friend")).toHaveCount(friends);
  });
}

// how many whole blocks and pieces of each place a basket should hold at the end
function expected(number, friends) {
  const out = {};
  [..."hto"].forEach((place, i) => {
    const d = +number[i];
    out[place] = { whole: Math.floor(d / friends), cut: d % friends };
  });
  return out;
}

const EXACT = [
  [2, 2, "567", ["250", "30", "3.5"], "283.5"],
  [2, 3, "367", ["100", "20", "2⅓"], "122⅓"],
  [2, 3, "368", ["100", "20", "2⅔"], "122⅔"],
  [2, 4, "569", ["125", "15", "2.25"], "142.25"],
  [2, 4, "567", ["125", "15", "1.75"], "141.75"],
  [2, 5, "501", ["100", "0.2"], "100.2"],
  [2, 5, "789", ["140", "16", "1.8"], "157.8"],
  [1, 3, "639", ["200", "10", "3"], "213"],
  [1, 5, "555", ["100", "10", "1"], "111"],
];
for (const [level, friends, number, parts, answer] of EXACT) {
  test(`${number} ÷ ${friends} = ${answer}, with every piece in the baskets`, async ({ page }) => {
    test.setTimeout(90_000);
    await open(page, level, friends);
    await goTo(page, number);
    await breakApart(page);
    const places = await page.locator(".chunk").evaluateAll(els => els.map(e => e.dataset.place));
    for (const place of places) await share(page, place);
    expect(await totals(page)).toEqual(Array(friends).fill(parts.join(" + ")));
    const want = expected(number, friends);
    for (const basket of await page.locator(".basket").all()) {
      for (const place of [..."hto"]) {
        await expect(basket.locator(`.blk.${place}:not(.cut)`)).toHaveCount(want[place].whole);
        await expect(basket.locator(`.blk.${place}.cut.f${friends}`)).toHaveCount(want[place].cut);
      }
    }
    await join(page);
    await expect(page.locator(".addline")).toHaveText(`${parts.join("+")}=${answer}`);
    await expect(page.locator(".answer")).toHaveText(`${number} ÷ ${friends} = ${answer}`);
    expect(await moods(page)).toEqual(Array(friends).fill("happy"));
    await expectPictures(page);
  });
}

for (const [friends, number, place, sentence, value] of [
  [3, "367", "o", "1 cracks into 3 pieces of ⅓.", "⅓"],
  [4, "567", "h", "100 cracks into 4 pieces of 25.", "25"],
  [4, "567", "t", "10 cracks into 4 pieces of 2.5.", "2.5"],
  [4, "567", "o", "1 cracks into 4 pieces of 0.25.", "0.25"],
  [5, "678", "h", "100 cracks into 5 pieces of 20.", "20"],
  [5, "678", "o", "1 cracks into 5 pieces of 0.2.", "0.2"],
]) {
  test(`for ${friends}: "${sentence}"`, async ({ page }) => {
    await open(page, 2, friends);
    await goTo(page, number);
    await breakApart(page);
    await chunk(page, place).click();
    await page.click('.guess[data-right="1"]');
    await expect(page.locator(".halfValue")).toHaveText(Array(friends).fill(value), { timeout: 10_000 });
    await expect(say(page)).toHaveText(sentence);
    // the piece is the true fraction of the block outlined around it
    const share = await page.locator(".halves .blk").first().evaluate(e => {
      const a = e.getBoundingClientRect(), b = e.parentNode.getBoundingClientRect();
      return (a.width * a.height) / (b.width * b.height);
    });
    expect(share * friends).toBeGreaterThan(.9);
    expect(share * friends).toBeLessThan(1.1);
    await expect(chunk(page, place)).toHaveCount(0, { timeout: 20_000 });
    await expect(page.locator(".halves, .flyer")).toHaveCount(0);
  });
}

for (const friends of [4, 5]) {
  test(`${friends} friends: two wrong guesses, then shared together`, async ({ page }) => {
    test.setTimeout(90_000);
    await offer(page, 2, "999", "h", "900", friends);
    await guess(page, "900").click();
    await expect(say(page)).toHaveText(`${friends - 1} friends have none!`, { timeout: 20_000 });
    await phase(page, "predict");
    await page.locator('.guess[data-right="0"]:enabled').click();
    await expect(say(page)).toHaveText("100 for each friend", { timeout: 15_000 });
    await phase(page, "tell");
    const answer = friends === 4 ? "225" : "180";
    await expect(amounts(page)).toHaveText(Array(friends).fill(answer));
    await page.click(".guess:enabled");
    await expect(page.locator("#sums .sum")).toHaveText([`900 ÷ ${friends} = ${answer}`]);
    await expectTidy(page);
  });
}

test("each moment has its face and voice, taking turns with the takes and the speakers", async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, 2, 5);
  await goTo(page, "999");
  await breakApart(page);
  const heard = [];
  const next = async kind => {
    await expect.poll(() => allVoices(page).then(v => v.length), { timeout: 15_000 }).toBeGreaterThan(heard.length);
    const all = await allVoices(page);
    expect(all[heard.length]).toMatch(new RegExp(`^(${WHO.join("|")})-${kind}-[12]$`));
    heard.push(all[heard.length]);
  };
  for (const [i, place] of ["h", "t", "o"].entries()) {
    await chunk(page, place).click();
    expect(await moods(page)).toEqual(Array(5).fill("thinking"));
    await next("think");
    await expectPictures(page);
    await chunk(page, place).click();              // picked again: the face, but no second "hmm"
    expect(await allVoices(page)).toHaveLength(heard.length);
    await page.click('.guess[data-right="1"]');
    await next("crack");
    expect(await moods(page)).toEqual(Array(5).fill("surprised"));
    await expectPictures(page);
    await next("fair");
    if (i < 2) expect(await moods(page)).toEqual(Array(5).fill("happy"));
  }
  await join(page);
  await next("done");
  expect(await moods(page)).toEqual(Array(5).fill("happy"));
  const speakers = heard.map(v => v.split("-")[0]);
  speakers.forEach((who, i) => { if (i) expect(who, "not the same friend twice running").not.toBe(speakers[i - 1]); });
  const takes = {};
  for (const line of heard) {
    const [who, kind, take] = line.split("-");
    expect(take, `${who}-${kind} twice running`).not.toBe(takes[`${who}-${kind}`]);
    takes[`${who}-${kind}`] = take;
  }
});

test("only the friends at the table are fetched", async ({ page }) => {
  const asked = [];
  page.on("request", r => { const m = r.url().match(/\/share\/([a-z]+)-[a-z0-9-]+\.(webp|mp3)/); if (m) asked.push(m[1]); });
  await open(page, 1);
  await expect.poll(() => asked.length).toBeGreaterThan(30);
  await page.waitForTimeout(500);
  expect([...new Set(asked)].sort()).toEqual(["fox", "panda"]);
  await pal(page, 5).click();
  await expect.poll(() => new Set(asked).size).toBe(5);
});

test("the intro has the chooser and both levels in view on short screens", async ({ page }) => {
  for (const [width, height] of [[320, 568], [360, 640], [844, 390], [667, 375]]) {
    await page.setViewportSize({ width, height });
    await page.goto(PAGE + FROM);
    const clipped = await page.evaluate(() => {
      const intro = document.querySelector("#intro");
      const out = intro.scrollHeight > intro.clientHeight ? ["intro scrolls"] : [];
      intro.querySelectorAll(".pal, .lvlBig, .introBack").forEach(e => {
        const r = e.getBoundingClientRect();
        if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) out.push(e.className);
      });
      return out;
    });
    expect(clipped, `${width}x${height}`).toEqual([]);
    expect(await page.locator("#intro .lvlBig").first().evaluate(e => parseFloat(getComputedStyle(e).fontSize))).toBeLessThanOrEqual(24);
  }
});

/* no scrolling, clipping or overlap, with the fullest baskets each choice can have */
const FRIEND_SIZES = [[320, 568], [360, 640], [375, 667], [390, 844], [844, 390], [768, 1024], [1024, 768], [1366, 768], [1920, 940]]
  .map(([width, height]) => ({ width, height }));
// nothing sticking out of its basket, its friend or the screen
async function expectInside(page) {
  const problems = await page.evaluate(() => {
    const out = [], beyond = (r, box) => r.width && (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1);
    const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    document.querySelectorAll(".friend").forEach((f, i) => {
      const column = f.getBoundingClientRect(), basket = f.querySelector(".basket").getBoundingClientRect();
      f.querySelectorAll(".basket .blk").forEach(b => { if (beyond(b.getBoundingClientRect(), basket)) out.push(`block out of basket ${i}`); });
      const total = f.querySelector(".total");
      if (total.scrollWidth > total.clientWidth + 1 || total.getBoundingClientRect().width > column.width + 1) out.push(`total too wide ${i}`);
      if (beyond(basket, screen) || beyond(total.getBoundingClientRect(), screen)) out.push(`friend ${i} off screen`);
    });
    document.querySelectorAll(".halfCard, .pal, .face, #dock button").forEach(e => {
      if (e.closest("#intro")) return;
      if (beyond(e.getBoundingClientRect(), screen)) out.push(`${e.className} off screen`);
    });
    return [...new Set(out)];
  });
  expect(problems).toEqual([]);
}

for (const size of FRIEND_SIZES) {
  for (const [level, number, friends] of [[2, "998", 3], [2, "999", 4], [2, "777", 4], [2, "999", 5], [1, "888", 4]]) {
    test.describe(() => {
      test.use({ ...screen(size), contextOptions: { reducedMotion: "reduce" } });

      test(`${number} for ${friends} fits every phase at ${size.width}x${size.height}`, async ({ page }) => {
        test.setTimeout(150_000);
        const check = async () => { await expectFits(page); await expectInside(page); };
        await open(page, level, friends);
        await goTo(page, number);
        await check();
        await breakApart(page);
        await check();
        for (const [i, place] of ["o", "t", "h"].entries()) {
          await chunk(page, place).click();
          await check();
          if (!i) {                                  // once: everything to one friend
            const value = await chunk(page, place).locator(".tag").textContent();
            await guess(page, value).click();
            await expect(say(page)).toHaveText(/none/, { timeout: 20_000 });
            await check();
            await phase(page, "predict");
          }
          await page.click('.guess[data-right="1"]');
          if (+number["hto".indexOf(place)] % friends) {   // something is left over to cut
            await expect(page.locator(".halfCard")).toHaveCount(friends, { timeout: 10_000 });
            await expectInside(page);
          }
          await expect(chunk(page, place)).toHaveCount(0, { timeout: 30_000 });
          await check();
        }
        await join(page);
        await check();
      });
    });
  }
}
