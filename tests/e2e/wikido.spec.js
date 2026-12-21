import { test, expect } from "@playwright/test";

// Wikido (/wikido) — immersive picture encyclopedia. Wikido is open: any
// signed-in account plays immediately (no family, onboarding, or subscription
// needed), and a shared link shows the in-place sign-in gate. Covers the gate,
// the Games-menu entry, the topic shelf, hotspot exploration, and the
// drill-down breadcrumb trail (Living Things → Types of Animals). Cross-topic
// world-doors have no bundled content any more — the explorer's door behaviour
// is covered by the WikidoScene unit tests, the publish-gate repair by the
// studio spec.

function uniqueEmail(tag) {
  return `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

// The app gates family pages on an active learning package (router guard →
// getMySubscription), and billing docs are superadmin-only by security rules.
// E2E runs against the Firestore emulator, so activate every family there via
// the admin SDK — which bypasses rules and only ever touches emulator data.
async function activateEmulatorSubscriptions() {
  process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
  const { initializeApp, getApps } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const app = getApps().length ? getApps()[0] : initializeApp({ projectId: "homeschooling-b3e57" });
  const db = getFirestore(app);
  const now = Date.now();
  const families = await db.collection("families").get();
  const batch = db.batch();
  for (const family of families.docs) {
    batch.set(family.ref.collection("billing").doc("subscription"), {
      planId: "basic",
      status: "active",
      startsAt: new Date(now - 86_400_000),
      endsAt: new Date(now + 30 * 86_400_000),
      agreedPrice: 4500,
      currency: "PKR",
      paymentStatus: "paid",
      updatedAt: new Date(),
    });
  }
  await batch.commit();
}

// a chapter opens on its first book page; Explore opens the immersive picture over it
async function openPicture(page, title = "Living Things") {
  await page.locator(".wd-topic", { hasText: title }).click();
  await expect(page.locator(".wb-scroll .wb-title")).toHaveText(title);
  await page.getByRole("button", { name: "Explore the picture" }).click();
  await expect(page.locator(".wd-title")).toHaveText(title);
}

// out of the immersive picture, then out of the chapter
async function backToContents(page) {
  await page.locator(".wd-home").click();
  await expect(page.locator(".wd-scene")).toHaveCount(0);
  await page.locator(".wb-contents-btn").click();
  await expect(page.locator(".wd-shelf-title")).toBeVisible();
}

async function registerAndOnboard(page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(uniqueEmail("wikido"));
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Family name").fill("Wikido Test");
  await page.getByRole("button", { name: "Create family" }).click();
  // the guard may land the fresh (unsubscribed) family on /subscription first
  await page.waitForURL(/\/(dashboard|subscription)$/, { timeout: 15_000 });
  await activateEmulatorSubscriptions();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15_000 });
}

test("a shared /wikido link shows the quick sign-in gate in place (no login redirect)", async ({ page }) => {
  await page.goto("/wikido");
  // the visitor stays on /wikido — no bounce to /login
  await expect(page).toHaveURL(/\/wikido$/);
  const gate = page.locator(".wd-gate");
  await expect(gate).toBeVisible();
  await expect(gate.locator(".wd-gate-title")).toHaveText("Wikido");
  // both doors are right there: sign in, or create an account — plus Google
  await expect(gate.getByRole("button", { name: /Sign in & explore/ })).toBeVisible();
  await expect(gate.getByRole("button", { name: "Create an account" })).toBeVisible();
  await expect(gate.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("an existing account signs in through the gate and lands straight on the shelf", async ({ page }) => {
  const email = uniqueEmail("gate.in");
  // create the account first via the regular login page
  await page.goto("/login");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("test123456");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  // sign out so the shared-link flow can be exercised from scratch
  await page.locator("header.nav").getByRole("button", { name: "Sign out" }).click();
  await page.locator("header.nav").getByRole("link", { name: "Sign in" }).waitFor();

  await page.goto("/wikido");
  const gate = page.locator(".wd-gate");
  await expect(gate).toBeVisible();
  await gate.getByLabel("Email").fill(email);
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Sign in & explore/ }).click();
  // instant entry: the shelf is the very next screen, still on /wikido
  await expect(page.locator(".wd-shelf-title")).toHaveText("Wikido");
  await expect(page).toHaveURL(/\/wikido$/);
});

test("signing up through the gate is instantly playable — no family, onboarding, or subscription", async ({ page }) => {
  await page.goto("/wikido");
  const gate = page.locator(".wd-gate");
  await expect(gate).toBeVisible();
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Gate Wanderer");
  await gate.getByLabel("Email").fill(uniqueEmail("gate.up"));
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();

  // the shelf is the very next screen — never onboarding, never /subscription
  await expect(page).toHaveURL(/\/wikido$/);
  await expect(page.locator(".wd-shelf-title")).toHaveText("Wikido");

  // and the account is fully playable: open a world, step through a doorway
  await openPicture(page);
  await expect(page.locator(".wd-hot")).toHaveCount(6);
  await page.getByRole("button", { name: /Kinds of Living Things/ }).click();
  await page.locator(".wd-enter").click();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Kinds of Living Things");
});

test("a family without an active subscription still plays wikido", async ({ page }) => {
  await page.goto("/wikido");
  const gate = page.locator(".wd-gate");
  await expect(gate).toBeVisible();
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Unsubscribed Parent");
  await gate.getByLabel("Email").fill(uniqueEmail("gate.sub"));
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();
  await expect(page.locator(".wd-shelf-title")).toHaveText("Wikido");

  // give the account a family (onboarding) but never activate a subscription
  await page.goto("/onboarding");
  await page.getByLabel("Family name").fill("No Billing Family");
  await page.getByRole("button", { name: "Create family" }).click();
  await page.waitForURL(/\/(dashboard|subscription)$/, { timeout: 15_000 });
  // other pages would bounce to /subscription — wikido must not
  await page.goto("/wikido");
  await expect(page).toHaveURL(/\/wikido$/);
  await expect(page.locator(".wd-shelf-title")).toHaveText("Wikido");
  await openPicture(page);
  await expect(page.locator(".wd-hot")).toHaveCount(6);
});

test("shelf opens from the Games menu and hides the app nav (immersive)", async ({ page }) => {
  await registerAndOnboard(page);
  await page.locator("header.nav").getByRole("button", { name: "Games" }).click();
  await page.locator("header.nav").getByRole("link", { name: "Wikido" }).click();
  await expect(page).toHaveURL(/\/wikido$/);
  // immersive route: the app nav is gone, the Wikido shelf is up
  await expect(page.locator("header.nav")).toHaveCount(0);
  await expect(page.locator(".wd-shelf-title")).toHaveText("Wikido");
  // the bundled world is on the shelf exactly once (studio-published worlds
  // may share the shelf on a long-lived emulator — duplicates may not)
  await expect(page.locator(".wd-topic", { hasText: "Living Things" })).toHaveCount(1);
});

test("child explores the Living Things topic and drills into Types of Animals", async ({ page }) => {
  await registerAndOnboard(page);
  await page.goto("/wikido");
  await openPicture(page);

  // every hotspot of the overview scene is on screen
  await expect(page.locator(".wd-hot")).toHaveCount(6);

  // a leaf hotspot opens its info card (no "Step inside")
  await page.getByRole("button", { name: /Signs of Life/ }).click();
  const card = page.locator(".wd-info");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Fun fact!");
  await expect(card.locator(".wd-enter")).toHaveCount(0);
  await card.locator(".wd-close").click();
  await expect(card).toHaveCount(0);

  // the "Kinds of Living Things" hotspot steps into the groups of life
  await page.getByRole("button", { name: /Kinds of Living Things/ }).click();
  await page.locator(".wd-enter").click();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Kinds of Living Things");
  await expect(page.locator(".wd-hot")).toHaveCount(6);

  // a double-click on a doorway hotspot steps straight in (no info card stop)
  await page.getByRole("button", { name: /^Animals/ }).dblclick();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Types of Animals");
  await expect(page.locator(".wd-hot")).toHaveCount(7);

  // drilled to the bottom: "Mammals" is a leaf, so even a double-click stays
  await page.getByRole("button", { name: /^Mammals/ }).dblclick();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Types of Animals");
  // use the breadcrumb to come back up
  await page.locator(".wd-crumb", { hasText: "Living Things" }).first().click();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Living Things");
  // closing the picture returns to the page; the Contents button leaves the chapter
  await backToContents(page);
});

test("child explores Living Things down to the Human Body", async ({ page }) => {
  await registerAndOnboard(page);
  await page.goto("/wikido");
  await openPicture(page);

  // overview → Human Beings → the body, one doorway at a time (double-click
  // steps straight in)
  await page.getByRole("button", { name: /Human Beings/ }).dblclick();
  await expect(page.locator(".wd-crumb.current")).toHaveText("Human Beings");
  await expect(page.locator(".wd-hot")).toHaveCount(6);
  await page.getByRole("button", { name: /Your Amazing Body/ }).dblclick();
  await expect(page.locator(".wd-crumb.current")).toHaveText("The Human Body");
  await expect(page.locator(".wd-hot")).toHaveCount(8);

  // back to the contents
  await backToContents(page);
});

test("discovery progress survives a reload (and the reload stays in the world, on the open card)", async ({ page }) => {
  await registerAndOnboard(page);
  await page.goto("/wikido");
  await openPicture(page);
  await page.getByRole("button", { name: /Signs of Life/ }).click();
  await expect(page.locator(".wd-info")).toBeVisible();
  await expect(page).toHaveURL(/\/wikido\/living-things\?card=signs-of-life$/);

  // a reload lands in the same place — the world, with the same card open …
  await page.reload();
  await expect(page).toHaveURL(/\/wikido\/living-things\?card=signs-of-life$/);
  await expect(page.locator(".wd-info")).toBeVisible();
  // … and what was discovered is still counted
  await expect(page.locator(".wd-progress")).toContainText("1/");
  await expect(page.locator(".wd-hot.seen")).toHaveCount(1);

  // leave the world and come back to it from the shelf: still remembered
  await page.locator(".wd-close").click();
  await backToContents(page);
  await expect(page).toHaveURL(/\/wikido$/);
  await openPicture(page);
  await expect(page.locator(".wd-progress")).toContainText("1/");
  await expect(page.locator(".wd-hot.seen")).toHaveCount(1);
});

test("student music plays softly, survives scene changes, ducks for speech and remembers mute", async ({ page }) => {
  test.setTimeout(120_000);
  // Observe real browser media elements without mocking playback or decoding.
  await page.addInitScript(() => {
    window.__wikidoAudio = [];
    const NativeAudio = window.Audio;
    window.Audio = class extends NativeAudio {
      constructor(...args) { super(...args); window.__wikidoAudio.push(this); }
    };
  });
  await registerAndOnboard(page);
  await page.goto("/wikido");
  await openPicture(page);
  const music = () => page.evaluate(() => {
    const audio = window.__wikidoAudio.find((a) => a.src.includes("/wikido/music/"));
    return audio ? { src: audio.src, volume: audio.volume, paused: audio.paused, time: audio.currentTime } : null;
  });
  await expect.poll(async () => (await music())?.paused).toBe(false);
  await expect.poll(async () => (await music())?.time).toBeGreaterThan(0);
  await expect.poll(async () => (await music())?.volume).toBeCloseTo(0.12, 2);
  const first = (await music()).src;
  expect(first).toContain("/wikido/music/");
  await page.getByRole("button", { name: /Kinds of Living Things/ }).click();
  await page.locator(".wd-enter").click();
  await expect(page.locator(".wd-crumb.current")).toContainText("Kinds of Living Things");
  await expect.poll(async () => (await music())?.paused).toBe(false);

  await page.getByRole("button", { name: "Read to me" }).click();
  await expect.poll(async () => (await music())?.volume).toBeCloseTo(0.025, 2);
  await page.getByRole("button", { name: "Read to me" }).click();
  await expect.poll(async () => (await music())?.volume).toBeCloseTo(0.12, 2);

  // the page picks the mood; pinning one overrides it
  const inScene = page.locator(".wd-immersive .wd-music");
  await inScene.getByLabel("Music options", { exact: true }).click();
  await inScene.getByLabel("Music mood").selectOption("space");
  await expect.poll(async () => (await music())?.src).toContain("/wikido/music/space.mp3");
  await expect.poll(async () => (await music())?.paused).toBe(false);
  await inScene.getByLabel("Music mood").selectOption("auto");
  await expect.poll(async () => (await music())?.src).not.toContain("space.mp3");
  await page.screenshot({ path: "test-results/wikido-music-controls.png" });

  // Every recording must decode as real audio in the browser.
  const durations = await page.evaluate(async () => {
    const ids = ["wonder", "space", "ocean", "forest", "animals", "desert", "mountains", "ice", "power", "history", "serene", "city", "discovery", "machines", "courage"];
    return Promise.all(ids.map((id) => new Promise((resolve, reject) => {
      const audio = new Audio(`/wikido/music/${id}.mp3`);
      audio.preload = "metadata";
      audio.onloadedmetadata = () => { resolve(audio.duration); audio.removeAttribute("src"); audio.load(); };
      audio.onerror = () => reject(new Error(`${id} did not decode`));
    })));
  });
  for (const duration of durations) expect(duration).toBeGreaterThan(60);
  await page.getByRole("button", { name: "Mute background music" }).click();
  await expect.poll(async () => (await music())?.paused).toBe(true);
  // the book page keeps the music button; the contents page has none
  await backToContents(page);
  await expect(page.locator(".wd-music")).toHaveCount(0);
  await page.locator(".wd-topic", { hasText: "Living Things" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Explore the picture" }).click();
  await expect(page.getByRole("button", { name: "Play background music" })).toBeVisible();
  await expect.poll(async () => (await music())?.paused).toBe(true);
  await page.getByRole("button", { name: "Play background music" }).click();
  await expect.poll(async () => (await music())?.paused).toBe(false);
});

test("a shared link + quick gate works on a phone-sized viewport, and the world plays", async ({ page, browser }) => {
  const context = await browser.newContext({ viewport: { width: 640, height: 900 } });
  const small = await context.newPage();
  // the gate replaces the old "use a big screen" notice: phones explore directly
  await small.goto("/wikido");
  const gate = small.locator(".wd-gate");
  await expect(gate).toBeVisible();
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Phone Wanderer");
  await gate.getByLabel("Email").fill(uniqueEmail("wikido.small"));
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();
  await expect(small.locator(".wd-shelf-title")).toHaveText("Wikido");
  // the explorer works at phone size: every overview hotspot is present
  await openPicture(small);
  await expect(small.locator(".wd-hot")).toHaveCount(6);
  await context.close();
});

test("the book: lift flaps, find things, earn a sticker and see it in the contents after a reload", async ({ page }) => {
  await page.goto("/wikido");
  const gate = page.locator(".wd-gate");
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Book Reader");
  await gate.getByLabel("Email").fill(uniqueEmail("book"));
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();

  await page.locator(".wd-topic", { hasText: "Living Things" }).click();
  await expect(page).toHaveURL(/\/wikido\/living-things$/);
  await expect(page.locator("section.topic")).toHaveCount(6);

  // a flap opens and folds back
  const flap = page.locator(".flap").first();
  await flap.click();
  await expect(flap).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".pocket .fact-text").first()).toBeVisible();
  await flap.click();
  await expect(flap).toHaveAttribute("aria-expanded", "false");

  // find it: "Show me" walks through every spot, which earns the sticker
  const showMe = page.getByRole("button", { name: "Show me" });
  while (await showMe.count()) await showMe.click();
  await expect(page.locator(".game")).toContainText("You found them all!");
  await expect(page.locator(".prize")).toContainText("This sticker is yours!");

  // turning pages moves through the scenes, and Back returns
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/wikido\/living-things\/[\w-]+$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/wikido\/living-things$/);

  await page.reload();
  await expect(page.locator(".prize")).toContainText("This sticker is yours!");
  await page.locator(".wb-contents-btn").click();
  await expect(page.locator(".album .sticker")).toHaveCount(1);
  // a section tile opens that page
  await page.locator(".tile").first().click();
  await expect(page.locator(".wb-scroll .wb-title")).toBeVisible();
});

test("the book fits a phone: no sideways scroll, the bottom bar turns pages", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/wikido/living-things");
  const gate = page.locator(".wd-gate");
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Phone Reader");
  await gate.getByLabel("Email").fill(uniqueEmail("book.phone"));
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();
  await expect(page.locator(".wb-scroll .wb-title")).toHaveText("Living Things");
  const overflow = () => page.locator(".wb-scroll").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.locator(".flap").first().click();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.locator(".dock").getByRole("button", { name: "Next" }).click();
  await expect(page.locator(".wb-scroll .wb-title")).not.toHaveText("Living Things");
});
