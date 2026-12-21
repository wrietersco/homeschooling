import { test, expect } from "@playwright/test";

// Story mode: a chapter told picture by picture, for visitors who are not
// signed in. The Pakistan chapter has a recording for every page and spot.

test("a signed-out visitor watches a chapter as a story, then reads on from where it reached", async ({ page }) => {
  const calls = [];
  const errors = [];
  page.on("request", (r) => { if (/synthesizeSpeech|getTtsVoiceCatalog/.test(r.url())) calls.push(r.url()); });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__audio = [];
    const Native = window.Audio;
    window.Audio = class extends Native { constructor(...a) { super(...a); window.__audio.push(this); } };
  });
  const storyClip = () => page.evaluate(() => {
    const a = window.__audio.find((x) => x.src.includes("/pakistan-a-trust/audio/"));
    return a ? { src: a.src.split("/").pop(), paused: a.paused, time: a.currentTime } : null;
  });

  await page.goto("/wikido/pakistan-a-trust");
  await expect(page.locator(".wd-gate")).toHaveCount(0);
  await page.locator('.wb-switch [data-mode="story"]').click();
  await expect(page).toHaveURL(/\/wikido\/pakistan-a-trust\?view=story$/);
  await expect(page.getByRole("dialog", { name: "Story mode" })).toBeVisible();
  await expect(page.locator(".st-name h2")).toHaveText("A Trust to Keep");
  await expect.poll(async () => (await storyClip())?.src).toBe("a-trust-to-keep.mp3");
  await expect.poll(async () => (await storyClip())?.time).toBeGreaterThan(0.3);
  await expect(page.locator(".st-cap .now")).toBeVisible();

  // tap to pause, tap to go on
  await page.keyboard.press("Space");
  await expect.poll(async () => (await storyClip())?.paused).toBe(true);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(async () => (await storyClip())?.paused).toBe(false);

  // skip reaches the first spot, with its name on the picture
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.locator(".st-chip.on")).toHaveText("Honest Trade");
  await expect.poll(async () => (await storyClip())?.src).toBe("a-trust-to-keep.trade.mp3");

  // a thumbnail jumps to another picture: the address follows
  await page.locator(".st-film button").nth(1).click();
  await expect(page).toHaveURL(/\/wikido\/pakistan-a-trust\/honest-trade\?view=story$/);

  // Read lands on the page the story reached
  await page.locator('.st .sw [data-mode="read"]').click();
  await expect(page.getByRole("dialog", { name: "Story mode" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/wikido\/pakistan-a-trust\/honest-trade$/);
  await expect(page.locator(".wb-scroll .wb-title")).toBeVisible();
  await expect.poll(async () => (await storyClip())?.paused ?? true).toBe(true);
  await expect(page.locator(".prize")).toContainText("A sticker is waiting");

  // Back closes a story
  await page.locator('.wb-switch [data-mode="story"]').click();
  await expect(page.getByRole("dialog", { name: "Story mode" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "Story mode" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/honest-trade$/);

  expect(calls).toEqual([]);
  expect(errors).toEqual([]);
});

test("a shared story link opens on that picture, and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/wikido/pakistan-a-trust/honest-trade?view=story");
  await expect(page.getByRole("dialog", { name: "Story mode" })).toBeVisible();
  await expect(page.locator(".st-art img")).toBeVisible();
  const overflow = await page.locator(".st").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // A cold link waits for a tap. (This tool's own page checks can count as one,
  // so it may already be playing: WikidoStory.test.js covers the blocked case.)
  const play = page.getByRole("button", { name: "Play", exact: true });
  const pause = page.getByRole("button", { name: "Pause" });
  await expect(play.or(pause)).toBeVisible();
  if (await play.count()) await play.click();
  await expect(pause).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/wikido\/pakistan-a-trust\/honest-trade$/);
});
