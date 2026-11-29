// The Sound Splash voice buddy with the Live session stubbed: the session
// callable and the Gemini Live websocket are answered by the test, so the real
// page, SDK and tool handling run and nothing is billed.
import { test, expect } from "@playwright/test";
import { activateEmulatorSubscriptions } from "../helpers/emulatorSubscription.js";

const FIRESTORE = "http://127.0.0.1:8080/v1/projects/homeschooling-b3e57/databases/(default)/documents";
const OWNER = { Authorization: "Bearer owner" }; // emulator-only admin access

test.describe.configure({ timeout: 120_000 });
test.use({
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
});

// A signed-in parent with one child ("Zed"), the buddy switched on or off.
async function openPlayground(page, { buddy }) {
  const familyName = `Buddy ${Date.now()} ${Math.floor(Math.random() * 1e6)}`;
  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("Buddy Parent");
  await page.getByLabel("Email").fill(`buddy.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`);
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Family name").fill(familyName);
  await page.getByRole("button", { name: "Create family" }).click();
  await page.waitForURL(/\/dashboard$/, { timeout: 15_000 }).catch(() => {});
  await activateEmulatorSubscriptions(page.request);
  const found = await (await page.request.post(`${FIRESTORE}:runQuery`, {
    headers: OWNER,
    data: { structuredQuery: {
      from: [{ collectionId: "families" }],
      where: { fieldFilter: { field: { fieldPath: "name" }, op: "EQUAL", value: { stringValue: familyName } } },
    } },
  })).json();
  const familyId = found[0].document.name.split("/").pop();
  const put = async (path, fields) =>
    expect((await page.request.patch(`${FIRESTORE}/families/${familyId}/${path}`, { headers: OWNER, data: { fields } })).ok()).toBe(true);
  await put("children/zed", { name: { stringValue: "Zed" }, createdAt: { timestampValue: new Date().toISOString() } });
  if (buddy) await put("meta/phonicsBuddy_zed", { enabled: { booleanValue: true } });
  await page.route("**/us-central1/synthesizeSpeech", (route) =>
    route.fulfill({ json: { result: { configured: true, url: null } } }));
  await page.goto("/phonics");
  await expect(page.locator(".pp-title")).toHaveText(/Sound Splash/, { timeout: 60_000 });
  await page.waitForTimeout(400);
  return page.locator(".pp-canvas");
}

// Stands in for Gemini Live. `sent` collects what the page tells the model.
async function stubLive(page) {
  const live = { sent: [], started: [], socket: null };
  await page.route("**/us-central1/startExploreSession", (route) => {
    live.started.push(route.request().postDataJSON().data);
    route.fulfill({ json: { result: {
      configured: true, token: "auth_tokens/stub", model: "gemini-3.8-live", sessionId: "s1",
      childName: "Zed", maxMinutes: 10, celebration: "none", config: { responseModalities: ["AUDIO"] },
    } } });
  });
  await page.route("**/us-central1/endExploreSession", (route) => route.fulfill({ json: { result: { ok: true } } }));
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    live.socket = ws;
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw));
      if (message.setup) ws.send(JSON.stringify({ setupComplete: {} }));
      else if (!message.realtimeInput?.audio && !message.realtimeInput?.mediaChunks) live.sent.push(message);
    });
  });
  let calls = 0;
  // The model calls a tool; resolves with what the page answers.
  live.tool = async (name, args = {}) => {
    const id = `call-${++calls}`;
    live.socket.send(JSON.stringify({ toolCall: { functionCalls: [{ id, name, args }] } }));
    let response;
    await expect
      .poll(() => {
        response = live.sent
          .flatMap((m) => m.toolResponse?.functionResponses ?? [])
          .find((r) => r.id === id)?.response?.result;
        return Boolean(response);
      }, { timeout: 25_000 })
      .toBe(true);
    return response;
  };
  live.notes = () => live.sent.map((m) => m.realtimeInput?.text).filter(Boolean);
  return live;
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
    const block = page.locator(".pp-block").filter({ has: page.locator(".pp-block-letter", { hasText: new RegExp(`^${letter}$`) }) });
    await block.scrollIntoViewIfNeeded();
    const from = await block.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 10 });
    await page.mouse.up();
    await expect(page.locator(".pp-row .pp-tile")).toHaveCount(i + 1);
  }
}

const talk = (page) => page.getByRole("button", { name: "Talk to your buddy" });

test("no buddy unless a parent switched it on", async ({ page }) => {
  const canvas = await openPlayground(page, { buddy: false });
  await buildRow(page, canvas, "dg");
  await expect(talk(page)).toHaveCount(0);
});

test("the buddy sets the spoken word, reads the board and gives one clue at a time", async ({ page }) => {
  const live = await stubLive(page);
  const canvas = await openPlayground(page, { buddy: true });
  await talk(page).click();
  await expect(page.getByRole("button", { name: "Say goodbye to your buddy" })).toBeVisible({ timeout: 20_000 });
  expect(live.started).toEqual([expect.objectContaining({ childId: "zed", mode: "phonics" })]);
  await expect.poll(() => live.notes()[0]).toContain("arrived in Sound Splash");

  expect(await live.tool("set_target_word", { word: "zorp" })).toMatchObject({ started: false });
  await expect(page.locator(".pp-target")).toHaveCount(0);
  // A word with look-alikes waits for the child to tap its picture.
  expect(await live.tool("set_target_word", { word: "sad" })).toMatchObject({ choosing: true });
  await expect(page.locator(".pp-target")).toHaveCount(0);
  await expect(page.locator(".ph-pick")).toHaveCount(3);
  await page.getByRole("button", { name: "Choose picture 2: said" }).click();
  await expect(page.locator(".pp-target")).toContainText("💬");
  await expect.poll(() => live.notes().join(" ")).toContain("tapped their word");
  expect(await live.tool("set_target_word", { word: "Dog!" })).toMatchObject({ started: true });
  const target = page.locator(".pp-target");
  await expect(target).toContainText("🐶");
  await expect(target).not.toContainText("dog");

  await buildRow(page, canvas, "dg");
  await expect.poll(() => live.notes().join(" "), { timeout: 20_000 }).toContain('their blocks read "d');
  await expect.poll(() => live.notes().join(" "), { timeout: 20_000 }).toContain("2 of 3 sounds are right");
  await expect(page.locator(".ph-card")).toHaveCount(0); // the buddy offers help, not the game

  const board = await live.tool("get_board");
  expect(board.rows).toEqual([expect.objectContaining({ letters: "dg", result: "missing-vowel", soundsRight: 2 })]);

  expect(await live.tool("give_hint")).toMatchObject({ given: true, answerShown: false });
  await expect(page.locator(".ph-card")).toHaveAttribute("data-rung", "1");
  expect(await live.tool("give_hint")).toMatchObject({ given: false });
  await expect(page.locator(".ph-card")).toHaveAttribute("data-rung", "1");
  expect(await live.tool("celebrate")).toMatchObject({ celebrated: false });

  await page.getByRole("button", { name: "Say goodbye to your buddy" }).click();
  await expect(talk(page)).toBeVisible();
  await expect(target).toBeVisible(); // the lesson stays without the buddy
});

test("a buddy that can't join leaves the game as it was", async ({ page }) => {
  await page.route("**/us-central1/startExploreSession", (route) => route.fulfill({
    status: 429,
    json: { error: { status: "RESOURCE_EXHAUSTED", message: "Today's conversation allowance is used." } },
  }));
  const canvas = await openPlayground(page, { buddy: true });
  await talk(page).click();
  await expect(page.locator(".pb-notice")).toContainText("can't join right now", { timeout: 20_000 });
  await expect(page.locator(".pb-notice")).not.toContainText("allowance");
  await expect(talk(page)).toBeVisible();
  await buildRow(page, canvas, "cat");
  await expect(page.locator(".pp-banner")).toContainText("cat", { timeout: 15_000 });
});
