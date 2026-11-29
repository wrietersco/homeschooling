// Real-UI spot check of the persona simulation: drag the blocks on /phonics and
// record what the page asks synthesizeSpeech to say, the celebration banner and
// the heart-word hearts. The callable is stubbed, so nothing is billed. Not part
// of test:e2e:
//   npx firebase emulators:exec --only auth,firestore,functions \
//     "npx playwright test -c tests/sim/playwright.config.js"
import { test, expect } from "@playwright/test";
import { activateEmulatorSubscriptions } from "../helpers/emulatorSubscription.js";

// [target, blocks dragged, final word spoken (null = no voice), celebrated, tiles wearing a heart]
const CASES = [
  ["cat", "ct", null, false, 0],
  ["bed", "bad", "bad", true, 0],
  ["said", "said", "said", true, 2],
  ["queen", "queen", "queen", true, 0],
  ["queen", "qeen", null, false, 0],
  ["jump", "jmp", null, false, 0],
  ["teacher", "teacher", "teacher", true, 0],
];
// Every word these builds pass through. Nothing else may reach a voice.
const REAL_WORDS = new Set(["bad", "said", "queen", "tea", "teach", "teacher"]);
const CLIP_PATH = "public/phonics-words/Leda/queen.test.wav";

test("what the page really speaks, celebrates and marks", async ({ page }) => {
  test.setTimeout(240_000);
  const sent = [];
  await page.route("**/us-central1/synthesizeSpeech", (route) => {
    sent.push(route.request().postDataJSON().data);
    route.fulfill({ json: { result: { configured: true, url: null } } });
  });
  // A published clip for one word: it must be used instead of the voice call.
  const clipRequests = [];
  await page.route("**/o/public%2Fphonics-words%2F**", (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname.split("/o/")[1]);
    if (path.endsWith("manifest.json")) {
      return route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: { version: 1, voice: "Leda", clips: { queen: CLIP_PATH } },
      });
    }
    clipRequests.push(path);
    return route.fulfill({ contentType: "audio/wav", body: silentWav(0.2) });
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("Sim Parent");
  await page.getByLabel("Email").fill(`phonics.sim.${Date.now()}@example.com`);
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Family name").fill("Phonics Sim");
  await page.getByRole("button", { name: "Create family" }).click();
  // Locally the form can stay on /onboarding after the family is created, so
  // wait for the redirect but don't depend on it — a fresh load picks it up.
  await page.waitForURL(/\/dashboard$/, { timeout: 15_000 }).catch(() => {});
  await activateEmulatorSubscriptions(page.request);
  await page.goto("/phonics");
  await expect(page.locator(".pp-title")).toHaveText(/Sound Splash/, { timeout: 60_000 }); // cold emulator + dev server
  await page.waitForTimeout(400);

  const block = (letter) =>
    page.locator(".pp-block").filter({ has: page.locator(".pp-block-letter", { hasText: new RegExp(`^${letter}$`) }) });
  const banner = page.locator(".pp-banner");
  const score = async () => Number((await page.locator(".pp-score").innerText()).replace(/\D+/g, ""));

  for (const [target, built, word, celebrated, hearts] of CASES) {
    await page.locator(".pp-clear").click();
    await expect(banner).toHaveCount(0, { timeout: 5_000 });
    sent.length = 0;
    clipRequests.length = 0;
    const before = await score();
    const box = await page.locator(".pp-canvas").boundingBox();
    let x = box.x + 150;
    const y = box.y + box.height * 0.45;
    const early = [];
    const row = page.locator(".pp-row");
    for (const [i, letter] of [...built].entries()) {
      if (i) {
        const tile = await row.locator(".pp-tile").last().boundingBox();
        x = tile.x + tile.width + 8;
      }
      const b = block(letter);
      await b.scrollIntoViewIfNeeded();
      const from = await b.boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 10 });
      await page.mouse.up();
      await expect(row.locator(".pp-tile")).toHaveCount(i + 1);
      if (i < built.length - 1) {
        await page.waitForTimeout(900); // a child finding the next block
        if (await banner.count()) early.push(await banner.innerText());
      }
    }
    // The tiles read exactly what was dragged.
    await expect(row.locator(".pp-tile-text")).toHaveText([...built]);
    await expect(row.locator(".pp-heart")).toHaveCount(hearts);
    if (celebrated) {
      await expect(banner.locator(".pp-banner-word")).toHaveText(word, { timeout: 4_000 });
    }
    if (word === "queen") await expect.poll(() => clipRequests, { timeout: 20_000 }).toContain(CLIP_PATH);
    else if (word) await expect.poll(() => sent.at(-1)?.text, { timeout: 20_000 }).toBe(word);
    await page.screenshot({ path: `test-results/phonics-sim/${target}-${built}.png` });
    // Longer than the settle wait and any sound still queued.
    await page.waitForTimeout(celebrated ? 300 : 4_000);
    if (!celebrated) await expect(banner).toHaveCount(0);

    const spoken = sent.map((d) => d.text);
    console.log(`${target} <- ${built}: voice [${spoken.join(", ")}] clips [${clipRequests.join(", ")}] score +${(await score()) - before}`);
    expect.soft(early, `${built} celebrated before it was finished`).toEqual([]);
    expect.soft((await score()) - before, `${built} score`).toBe(celebrated ? 1 : 0);
    expect.soft(spoken.filter((t) => !REAL_WORDS.has(t)), `${built}: non-words sent to a voice`).toEqual([]);
    expect.soft(sent.filter((d) => d.contentKind !== "phonicsWord"), `${built} content kind`).toEqual([]);
    if (!word) expect.soft(spoken, `${built} voice calls`).toEqual([]);
  }

  // A row's golden speaker celebrates again without scoring twice.
  const total = await score();
  await expect(banner).toHaveCount(0, { timeout: 5_000 });
  await page.locator(".pp-blend").click({ force: true }); // it bobs forever
  await expect(banner.locator(".pp-banner-word")).toHaveText("teacher");
  expect(await score()).toBe(total);
});

function silentWav(seconds) {
  const data = Math.round(seconds * 24000) * 2;
  const wav = Buffer.alloc(44 + data);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + data, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(data, 40);
  return wav;
}
