// Real-UI spot check of the persona simulation: drag the blocks on /phonics and
// record the text the page sends to synthesizeSpeech plus the celebration
// banner. The callable is stubbed, so nothing is billed. Not part of test:e2e:
//   npx firebase emulators:exec --only auth,firestore,functions \
//     "npx playwright test -c tests/sim/playwright.config.js"
import { test, expect } from "@playwright/test";

// [target, blocks dragged, expected final TTS text, expected celebration]
const CASES = [
  ["bed", "bad", "bad", true],
  ["said", "said", "sayd", false],
  ["queen", "queen", "kwooen", false],
  ["queen", "qeen", "queen", true],
  ["jump", "jmp", "jmp", false],
  ["teacher", "teacher", "teacher", true],
];

// New families start with a "pending" subscription, which the router gates.
// Emulator only: the throwaway family is activated through the local REST API.
async function activateEmulatorSubscriptions(request) {
  const docs = "http://127.0.0.1:8080/v1/projects/homeschooling-b3e57/databases/(default)/documents";
  const headers = { Authorization: "Bearer owner" };
  const found = await (await request.post(`${docs}:runQuery`, {
    headers,
    data: { structuredQuery: { from: [{ collectionId: "billing", allDescendants: true }] } },
  })).json();
  const names = found.map((r) => r.document?.name).filter(Boolean);
  expect(names.length, "a subscription doc to activate").toBeGreaterThan(0);
  for (const name of names) {
    const res = await request.patch(`http://127.0.0.1:8080/v1/${name}`, {
      headers,
      data: { fields: {
        planId: { stringValue: "trial" },
        status: { stringValue: "active" },
        startsAt: { timestampValue: new Date(Date.now() - 86_400_000).toISOString() },
        endsAt: { timestampValue: new Date(Date.now() + 86_400_000).toISOString() },
      } },
    });
    expect(res.ok()).toBe(true);
  }
}

test("what the page really speaks and celebrates", async ({ page }) => {
  test.setTimeout(240_000);
  const sent = [];
  await page.route("**/us-central1/synthesizeSpeech", (route) => {
    sent.push(route.request().postDataJSON().data.text);
    route.fulfill({ json: { result: { configured: true, url: null } } });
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

  for (const [target, built, text, celebrated] of CASES) {
    await page.locator(".pp-clear").click();
    sent.length = 0;
    const box = await page.locator(".pp-canvas").boundingBox();
    const heard = [];
    let x = box.x + 150;
    const y = box.y + box.height * 0.45;
    let banner = "";
    for (const [i, letter] of [...built].entries()) {
      const before = sent.length;
      const row = page.locator(".pp-row");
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
      if (!i) continue; // a lone block speaks nothing
      // Let this snap's clips finish, as a child who listens would.
      await expect.poll(() => sent.length, { timeout: 20_000 }).toBeGreaterThan(before);
      await page.waitForTimeout(150);
      banner = (await page.locator(".pp-banner").count()) ? (await page.locator(".pp-banner").innerText()).trim() : "";
      heard.push(`${sent.at(-1)}${banner ? "*" : ""}`);
      if (i === built.length - 1) {
        await page.screenshot({ path: `test-results/phonics-sim/${target}-${built}.png` });
      }
      await expect(page.locator(".pp-banner")).toHaveCount(0, { timeout: 5_000 });
    }
    const score = await page.locator(".pp-score").innerText();
    console.log(`${target} <- ${built}: spoke [${heard.join(", ")}] score=${score.replace(/\D+/g, "")}`);
    expect.soft(sent.at(-1), `${built} text`).toBe(text);
    expect.soft(heard.at(-1).endsWith("*"), `${built} celebrated`).toBe(celebrated);
  }
});
