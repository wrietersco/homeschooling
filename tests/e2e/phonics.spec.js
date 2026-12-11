import { test, expect, devices } from "@playwright/test";
import { activateEmulatorSubscriptions } from "../helpers/emulatorSubscription.js";

// Phonics Playground (/phonics) — free-play sound building. Covers the auth
// guard, the full-screen game shell, cross-panel filtering, drag-to-canvas,
// snap-to-join with joined-sound playback, and word celebration.

// Signing up a family and a cold dev server alone can take most of the default.
test.describe.configure({ timeout: 120_000 });

function uniqueEmail(tag) {
  return `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

async function registerAndOnboard(page, familyName = "Phonics Test") {
  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("Phonics Parent");
  await page.getByLabel("Email").fill(uniqueEmail("phonics"));
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Family name").fill(familyName);
  await page.getByRole("button", { name: "Create family" }).click();
  // Locally the form can stay on /onboarding after the family is created.
  await page.waitForURL(/\/dashboard$/, { timeout: 15_000 }).catch(() => {});
  await activateEmulatorSubscriptions(page.request);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
}

// Drag a panel element to a canvas position with real pointer events (the
// playground uses Pointer Events, not HTML5 DnD).
async function dragTo(page, from, toX, toY) {
  await from.scrollIntoViewIfNeeded();
  const b = await from.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(toX, toY, { steps: 10 });
  await page.mouse.up();
}

async function openPlayground(page) {
  await registerAndOnboard(page);
  await page.goto("/phonics");
  await expect(page.locator(".pp-title")).toHaveText(/Sound Splash/, { timeout: 60_000 });
  // The canvas is a full-height endless plane now (no bottom drawer) — wait a
  // beat so layout settles before measuring geometry.
  await page.waitForTimeout(400);
  return page.locator(".pp-canvas");
}

// Locate a block/row by its display letters, ignoring Material icon
// ligature text (e.g. "volume_up") that also lives inside these elements.
const blockByLetter = (page, letter) =>
  page.locator(".pp-block").filter({ has: page.locator(".pp-block-letter", { hasText: new RegExp(`^${letter}$`) }) });
const rowByLetters = (page, letters) =>
  page.locator(".pp-row").filter({ has: page.locator(".pp-tile-text", { hasText: new RegExp(`^${letters}$`) }) });

test("phonics route requires auth — redirects to login when signed out", async ({ page }) => {
  await page.goto("/phonics");
  await expect(page).toHaveURL(/\/login/);
});

test("playground opens full-screen from the nav with the A–Z panel", async ({ page }) => {
  await registerAndOnboard(page);
  // Phonics lives behind the GAMES dropdown in the nav.
  await page.locator("header.nav").getByRole("button", { name: "Games" }).click();
  await page.locator("header.nav").getByRole("link", { name: "Phonics" }).click();
  await expect(page).toHaveURL(/\/phonics$/, { timeout: 60_000 }); // a cold dev server compiles the view first
  await expect(page.locator(".pp-title")).toContainText("Sound Splash");
  await expect(page.locator(".pp-panel-right")).toBeVisible();
  // Two-column A–Z grid
  await expect(page.locator(".pp-blocks")).toHaveCSS("grid-template-columns", /.+ .+/);
  await expect(page.locator(".pp-block")).toHaveCount(26);
  // The sounds drawer is gone for good — a spacebar key sits at the bottom.
  await expect(page.locator(".pp-panel-bottom")).toHaveCount(0);
  await expect(page.locator(".pp-spacebar")).toBeVisible();
  // Empty canvas invites the child in
  await expect(page.locator(".pp-hint-bubble")).toContainText("Drag");
});

test("dragging blocks onto the canvas snaps them into a word", async ({ page }) => {
  const canvas = await openPlayground(page);
  const box = await canvas.boundingBox();
  const tile = 65; // ~clamp(54, 9vmin of 720, 84)
  const cy = box.y + box.height * 0.45;

  await dragTo(page, page.locator(".pp-block", { hasText: /^c$/ }), box.x + 220, cy);
  await expect(page.locator(".pp-row")).toHaveCount(1);
  await expect(page.locator(".pp-tile")).toHaveCount(1);
  // The first letter anchors the word: its position must never move as the
  // word grows.
  const originX = (await page.locator(".pp-row").boundingBox()).x;

  // Drop "a" beside "c" — the two rows snap into one joined row.
  await dragTo(page, page.locator(".pp-block", { hasText: /^a$/ }), box.x + 220 + tile * 0.9, cy);
  await expect(page.locator(".pp-row")).toHaveCount(1);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(2);
  await expect(page.locator(".pp-blend")).toBeVisible(); // blend bubble appears on joined rows
  expect((await page.locator(".pp-row").boundingBox()).x).toBeCloseTo(originX, 0);

  // "t" completes cat → dictionary word celebration banner.
  await dragTo(page, page.locator(".pp-block", { hasText: /^t$/ }), box.x + 220 + tile * 1.8, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(3);
  expect((await page.locator(".pp-row").boundingBox()).x).toBeCloseTo(originX, 0);
  await expect(page.locator(".pp-banner")).toContainText("cat", { timeout: 15_000 });
  await expect(page.locator(".pp-score")).toContainText("1");

  // Dropping on the LEFT of the row prepends: existing letters stay put and
  // the origin grows leftward.
  await dragTo(page, page.locator(".pp-block", { hasText: /^m$/ }), box.x + 150, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(4);
  expect((await page.locator(".pp-row").boundingBox()).x).toBeLessThan(originX);
  const rowLetters = await page.locator(".pp-row .pp-tile-text").allTextContents();
  expect(rowLetters.join("")).toBe("mcat");
});

test("tiles can be extracted from a joined row and trashed", async ({ page }) => {
  const canvas = await openPlayground(page);
  const box = await canvas.boundingBox();
  const cy = box.y + box.height * 0.5;

  await dragTo(page, blockByLetter(page, "m"), box.x + 220, cy);
  await dragTo(page, blockByLetter(page, "a"), box.x + 220 + 58, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(2);

  // Drag the "a" tile (second in the row) far away — it is lifted out into
  // its own row while the origin row keeps "m".
  const aTile = page.locator(".pp-row .pp-tile").nth(1);
  const tb = await aTile.boundingBox();
  await page.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 400, box.y + box.height - 60, { steps: 8 });
  await page.mouse.up();
  await expect(rowByLetters(page, "m").locator(".pp-tile")).toHaveCount(1);
  await expect(page.locator(".pp-row")).toHaveCount(2); // "m" row + lone "a" row

  // Feed the "a" to the trash monster.
  await dragTo(page, rowByLetters(page, "a"), box.x + box.width - 40, box.y + 90);
  await expect(page.locator(".pp-row")).toHaveCount(1);
});

test("clear button empties the canvas", async ({ page }) => {
  const canvas = await openPlayground(page);
  const box = await canvas.boundingBox();
  await dragTo(page, page.locator(".pp-block", { hasText: /^d$/ }), box.x + 200, box.y + 200);
  await expect(page.locator(".pp-row")).toHaveCount(1);
  await page.locator(".pp-clear").click();
  await expect(page.locator(".pp-row")).toHaveCount(0);
  await expect(page.locator(".pp-hint-bubble")).toBeVisible();
});

test("spacebar inserts one space block; blocks attach to it; the big speaker reads the phrase", async ({ page }) => {
  const canvas = await openPlayground(page);
  const synthRequests = [];
  await page.route("**/us-central1/synthesizeSpeech", (route) => {
    try { synthRequests.push(JSON.parse(route.request().postData()).data); } catch { /* not JSON */ }
    route.fulfill({ json: { result: { configured: true, url: null } } });
  });

  // Build "cat" (the last touched row becomes the spacebar's target).
  const box = await canvas.boundingBox();
  const cy = box.y + box.height * 0.4;
  await dragTo(page, blockByLetter(page, "c"), box.x + 220, cy);
  await dragTo(page, blockByLetter(page, "a"), box.x + 220 + 58, cy);
  await dragTo(page, blockByLetter(page, "t"), box.x + 220 + 116, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(3);

  // Pressing Space (physical key or the on-screen key) appends exactly ONE
  // empty space block — it never stacks.
  await page.keyboard.press("Space");
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(4);
  await expect(page.locator(".pp-row .pp-tile").nth(3)).toHaveClass(/is-space/);
  await page.locator(".pp-spacebar").click({ force: true });
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(4);

  // A block dropped at the row's end attaches AFTER the space → a phrase.
  const row = page.locator(".pp-row");
  for (const letter of ["s", "a", "t"]) {
    const rb = await row.boundingBox();
    await dragTo(page, blockByLetter(page, letter), rb.x + rb.width - 8, rb.y + rb.height / 2);
    await expect(page.locator(".pp-row .pp-tile")).toHaveCount(4 + ["s", "a", "t"].indexOf(letter) + 1);
  }
  await expect(page.locator(".pp-row .pp-tile.is-space")).toHaveCount(1);

  // The big golden speaker reads the whole canvas — phrase included.
  await page.locator(".pp-speak-all").click({ force: true });
  // …one word at a time, in order. Answer for the voice so each word finishes.
  await expect
    .poll(() => synthRequests.slice(-2).map((d) => d?.text), { timeout: 15_000 })
    .toEqual(["cat", "sat"]);
});

test("row speaker is on every row; a non-word is read exactly as built, not celebrated", async ({ page }) => {
  const canvas = await openPlayground(page);
  const synthRequests = [];
  await page.route("**/us-central1/synthesizeSpeech", (route) => {
    try { synthRequests.push(JSON.parse(route.request().postData()).data); } catch { /* not JSON */ }
    route.continue();
  });

  const box = await canvas.boundingBox();
  const cy = box.y + box.height * 0.4;
  await dragTo(page, blockByLetter(page, "x"), box.x + 220, cy);
  // Even a lone block has its golden phrase speaker.
  await expect(page.locator(".pp-blend")).toHaveCount(1);

  await dragTo(page, blockByLetter(page, "q"), box.x + 220 + 58, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(2);
  await page.locator(".pp-blend").click({ force: true });
  // x + q is no word: the recorded sounds light up the tiles, then the voice
  // reads exactly the spelling built (never a corrected word).
  await expect(page.locator(".pp-tile.speaking")).not.toHaveCount(0);
  await expect.poll(() => synthRequests.length, { timeout: 15_000 }).toBeGreaterThan(0);
  const shown = (await page.locator(".pp-row .pp-tile-text").allInnerTexts()).join("").toLowerCase();
  expect(shown.length).toBeGreaterThan(1);
  expect(synthRequests.every((d) => d?.text === shown && d?.contentKind === "phonicsWord")).toBe(true);
  await expect(page.locator(".pp-banner")).toHaveCount(0);
});

test("Space inside the voice settings panel does not add a space block", async ({ page }) => {
  const canvas = await openPlayground(page);
  const box = await canvas.boundingBox();
  await dragTo(page, blockByLetter(page, "c"), box.x + 220, box.y + box.height * 0.4);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(1);
  await page.getByLabel("Word voice settings").click({ force: true });
  await expect(page.locator(".pp-settings")).toBeVisible();
  await page.locator(".pp-settings button").first().focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".pp-row .pp-tile.is-space")).toHaveCount(0);
});

test("the canvas is an endless plane — drag empty sky to pan, recenter returns", async ({ page }) => {
  const canvas = await openPlayground(page);
  const box = await canvas.boundingBox();
  await dragTo(page, blockByLetter(page, "d"), box.x + 200, box.y + 200);
  const row = page.locator(".pp-row");
  await expect(row).toHaveCount(1);

  // Pan by dragging a stretch of empty sky (start well clear of the block).
  await page.mouse.move(box.x + box.width - 70, box.y + 70);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 270, box.y - 110, { steps: 8 });
  await page.mouse.up();
  const panned = await row.boundingBox();
  expect(panned.x).toBeLessThan(box.x + 200 - 30); // the block rode along, left + up
  expect(panned.y).toBeLessThan(box.y + 200 - 30);

  // The compass button re-centres the viewport on the blocks.
  await page.locator(".pp-recenter").click();
  // Measure the tiles (the row's box also spans its floating speaker button).
  const home = await row.locator(".pp-tile").first().boundingBox();
  expect(home.x).toBeCloseTo(box.x + (box.width - home.width) / 2, 0);
  expect(home.y).toBeCloseTo(box.y + (box.height - home.height) / 2, 0);

  // Blocks dropped after panning land in the new viewport (world coords follow
  // the pan), so building far from the origin keeps working.
  await dragTo(page, blockByLetter(page, "o"), box.x + 120, box.y + box.height - 90);
  await expect(page.locator(".pp-row")).toHaveCount(2);
});

test("word voice modal offers and marks Gemini voices", async ({ page }) => {
  await openPlayground(page);
  const openSettings = async () => {
    await page.locator("header.pp-topbar").getByRole("button", { name: "Word voice settings" }).click();
    await expect(page.locator(".pp-settings")).toBeVisible();
  };
  await openSettings();
  const settings = page.locator(".pp-settings");
  // The auto teacher voice goes through the Gemini TTS pipeline — badged as such.
  await expect(settings.locator(".pp-voice-option").first()).toContainText("teacher voice");
  await expect(settings.locator(".pp-badge.gemini").first()).toContainText("Gemini");
  // Let the shared voice catalog settle before judging the lists. A slow or
  // hung emulator call is tolerated — every assertion below handles both the
  // loaded and the still-loading states.
  await expect(settings.locator(".pp-voices-loading")).toHaveCount(0, { timeout: 8000 }).catch(() => {});
  // Installed speechSynthesis voices are labelled as device voices (headless
  // Chromium may expose none, in which case the empty notice shows instead).
  if ((await settings.locator(".pp-voices-empty:not(.pp-voices-loading)").count()) === 0) {
    expect(await settings.locator(".pp-badge.device").count()).toBeGreaterThan(0);
  }
  // When the shared TTS catalog is configured, its Gemini voices are offered
  // and a pick sticks across a reload (persisted like any other choice).
  const geminiPicks = settings.locator(".pp-voice-option.gemini-voice");
  if ((await geminiPicks.count()) > 0) {
    await geminiPicks.first().click();
    await expect(geminiPicks.first()).toHaveClass(/active/);
    await page.reload();
    await openSettings();
    const reloaded = page.locator(".pp-settings");
    await expect(reloaded.locator(".pp-voices-loading")).toHaveCount(0);
    await expect(reloaded.locator(".pp-voice-option.gemini-voice").first()).toHaveClass(/active/);
  }
});

test("the golden speaker speaks the word in the selected Gemini voice", async ({ page }) => {
  const canvas = await openPlayground(page);

  // Capture every synthesizeSpeech request the page sends.
  const synthRequests = [];
  await page.route("**/us-central1/synthesizeSpeech", (route) => {
    try { synthRequests.push(JSON.parse(route.request().postData()).data); } catch { /* not JSON */ }
    route.continue();
  });

  // Pick a specific Gemini voice (skip when the catalog isn't configured here).
  await page.locator("header.pp-topbar").getByRole("button", { name: "Word voice settings" }).click();
  await expect(page.locator(".pp-settings")).toBeVisible();
  await expect(page.locator(".pp-voices-loading")).toHaveCount(0, { timeout: 8000 }).catch(() => {});
  const geminiPicks = page.locator(".pp-voice-option.gemini-voice");
  test.skip((await geminiPicks.count()) === 0, "TTS voice catalog not configured in this environment");
  const picked = (await geminiPicks.first().locator(".pp-voice-name").innerText()).trim();
  await geminiPicks.first().click({ force: true }); // options sit in the scrollable list
  await expect(geminiPicks.first()).toHaveClass(/active/);
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".pp-settings")).toBeHidden();

  // Build "dog" (≠ the settings sample "cat") and press the golden speaker.
  const box = await canvas.boundingBox();
  const cy = box.y + box.height * 0.45;
  await dragTo(page, blockByLetter(page, "d"), box.x + 220, cy);
  await dragTo(page, blockByLetter(page, "o"), box.x + 220 + 58, cy);
  await dragTo(page, blockByLetter(page, "g"), box.x + 220 + 116, cy);
  await expect(page.locator(".pp-row .pp-tile")).toHaveCount(3);
  await page.locator(".pp-blend").click({ force: true }); // the bubble wobbles — never "stable"

  // The word synthesis request must carry the picked Gemini voice. This is
  // exactly the regression the bug report was about: the blend path silently
  // using the default voice instead of the user's choice.
  await expect
    .poll(
      () => synthRequests.filter((d) => d?.text === "dog" && d?.voiceName === picked && d?.provider === "gemini").length,
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0);
});

// ── Lessons, the help ladder and the attempt log ────────────────────────────
const FIRESTORE = "http://127.0.0.1:8080/v1/projects/homeschooling-b3e57/databases/(default)/documents";
const OWNER = { Authorization: "Bearer owner" }; // emulator-only admin access

// A signed-in parent on the playground with one child ("Zed").
async function openWithChild(page) {
  const familyName = `Lesson ${Date.now()} ${Math.floor(Math.random() * 1e6)}`;
  await registerAndOnboard(page, familyName);
  const found = await (await page.request.post(`${FIRESTORE}:runQuery`, {
    headers: OWNER,
    data: { structuredQuery: {
      from: [{ collectionId: "families" }],
      where: { fieldFilter: { field: { fieldPath: "name" }, op: "EQUAL", value: { stringValue: familyName } } },
    } },
  })).json();
  const familyId = found[0].document.name.split("/").pop();
  const child = await page.request.patch(`${FIRESTORE}/families/${familyId}/children/zed`, {
    headers: OWNER,
    data: { fields: { name: { stringValue: "Zed" }, createdAt: { timestampValue: new Date().toISOString() } } },
  });
  expect(child.ok()).toBe(true);
  // Answer for the voice at once, so spoken steps finish without billing.
  await page.route("**/us-central1/synthesizeSpeech", (route) =>
    route.fulfill({ json: { result: { configured: true, url: null } } }));
  await page.goto("/phonics");
  await expect(page.locator(".pp-title")).toHaveText(/Sound Splash/, { timeout: 60_000 });
  await page.waitForTimeout(400);
  return { familyId, canvas: page.locator(".pp-canvas") };
}

async function buildRow(page, canvas, letters) {
  const box = await canvas.boundingBox();
  let x = box.x + box.width * 0.4;
  const y = box.y + box.height * 0.42;
  for (const [i, letter] of [...letters].entries()) {
    if (i) {
      const tile = await page.locator(".pp-row .pp-tile").last().boundingBox();
      x = tile.x + tile.width + 8;
    }
    await dragTo(page, blockByLetter(page, letter), x, y);
    await expect(page.locator(".pp-row .pp-tile")).toHaveCount(i + 1);
  }
}

test("lesson mode: the ladder climbs 1, 2, 3, 5, and solving is logged", async ({ page }) => {
  const { familyId, canvas } = await openWithChild(page);
  await page.getByRole("button", { name: "Spell a word" }).click();
  await page.getByRole("button", { name: "Short words" }).click();
  const target = page.locator(".pp-target");
  await expect(target).toContainText("🐱");
  await expect(target).not.toContainText("cat");

  await buildRow(page, canvas, "ct");
  const card = page.locator(".ph-card");
  const help = page.getByRole("button", { name: "Help me" });
  // The first clue offers itself after a pause…
  await expect(card).toHaveAttribute("data-rung", "1", { timeout: 15_000 });
  await expect(card).toContainText("Does it sound like the word?");
  // …the rest come one tap at a time, and only the last spells the word.
  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-rung", "2");
  await expect(card.locator(".ph-box")).toHaveText(["c", "", "t"]);
  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-hint", "3.missing-vowel");
  await expect(card).toContainText("vowel friend");
  await expect(card).not.toContainText("cat");
  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-rung", "5");
  await expect(card.locator(".ph-ghost-tile")).toHaveText(["c", "a", "t"]);

  await page.locator(".pp-clear").click();
  await buildRow(page, canvas, "cat");
  await expect(target).toContainText("You spelled it!", { timeout: 15_000 });
  await expect(page.locator(".pp-banner")).toContainText("cat");
  await expect(help).toHaveCount(0);
  await target.getByRole("button", { name: "Next word" }).click();
  await expect(target).toContainText("🐶");
  await expect(page.locator(".pp-row")).toHaveCount(0);

  // Leaving the page sends the batch.
  await page.getByTitle("Back to dashboard").click();
  await expect
    .poll(async () => {
      const res = await (await page.request.get(`${FIRESTORE}/families/${familyId}/phonicsAttempts`, { headers: OWNER })).json();
      return (res.documents || [])
        .map(({ fields: f }) => `${f.childId.stringValue} ${f.target.stringValue} ${f.built.stringValue} ${f.classification.stringValue} ${f.rung.integerValue} ${f.solved.booleanValue}`)
        .filter((line) => line.includes(" cat "));
    }, { timeout: 15_000 })
    .toEqual(expect.arrayContaining([
      "zed cat ct missing-vowel 0 false",
      "zed cat cat correct 5 true",
    ]));
});

test("lesson mode: a parent edits the child's list and plays it", async ({ page }) => {
  const { familyId } = await openWithChild(page);
  await page.getByRole("button", { name: "Spell a word" }).click();
  await page.getByRole("button", { name: "Edit Zed's list (parents)" }).click();
  await page.getByLabel("New word").fill("zorp");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("word list");
  await page.getByLabel("New word").fill("frog");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.locator(".pls-words")).toContainText("frog");

  // Saved to Firestore: it is still there after a reload.
  await expect
    .poll(async () => {
      const res = await page.request.get(`${FIRESTORE}/families/${familyId}/children/zed/phonics/spellList`, { headers: OWNER });
      return res.ok() ? (await res.json()).fields.words.arrayValue.values?.length : 0;
    })
    .toBe(1);
  await page.reload();
  await page.getByRole("button", { name: "Spell a word" }).click();
  await page.getByRole("button", { name: /^Zed's list/ }).click();
  await expect(page.locator(".pp-target")).toContainText("🐸");
  await expect(page.locator(".pp-target")).toContainText("1 of 1");
});

test("free play: help only on request, only for non-words, with picture choices", async ({ page }) => {
  const { canvas } = await openWithChild(page);
  const help = page.getByRole("button", { name: "Help me" });
  const card = page.locator(".ph-card");
  await buildRow(page, canvas, "ct");
  await page.waitForTimeout(5_000);
  await expect(card).toHaveCount(0); // never uninvited

  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-hint", "1.replay");
  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-rung", "4");
  expect(await card.locator(".ph-pick").count()).toBeLessThanOrEqual(3);
  await card.getByRole("button", { name: /Choose picture \d: cat/ }).click();
  await expect(card).toHaveCount(0);
  await help.click({ force: true });
  await expect(card).toHaveAttribute("data-rung", "2");
  await expect(card.locator(".ph-box")).toHaveCount(3);

  // A real word is never judged: no help button.
  await page.locator(".pp-clear").click();
  await buildRow(page, canvas, "bad");
  await expect(help).toHaveCount(0);
});

test.describe("mobile landscape gate", () => {
  // Emulate a touch phone held upright (Pixel 7). The browser-type property is
  // dropped — inside a describe group it would force a new worker.
  const phone = { ...devices["Pixel 7"] };
  delete phone.defaultBrowserType;
  test.use(phone);

  test("portrait phones see the rotate prompt; landscape unlocks the game", async ({ page }) => {
    await registerAndOnboard(page);
    await page.goto("/phonics");
    await expect(page.locator(".pp-rotate-card")).toContainText("sideways");
    // Rotating to landscape dismisses the gate and reveals the game.
    await page.setViewportSize({ width: 900, height: 400 });
    await expect(page.locator(".pp-rotate")).toBeHidden();
    await expect(page.locator(".pp-title")).toContainText("Sound Splash");
  });
});
