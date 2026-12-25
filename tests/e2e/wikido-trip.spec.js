import { test, expect } from "@playwright/test";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
if (!getApps().length) initializeApp({ projectId: "homeschooling-b3e57" });

// The globe's story (a trip round the world) and the contents page's shelves,
// both for visitors who are not signed in.

const audio = (name) => `/wikido/pakistan-a-trust/audio/${name}.mp3`;
const image = (name) => ({ src: `/wikido/living-things/${name}.jpg`, alt: name });
const info = (title) => ({ title, body: [`About ${title}. It is a good place to see and learn about.`] });
const pin = (id, label, lat, lng, childSceneId, clip) => ({
  id, label, blurb: label, lat, lng, level: "country", countryId: id === "uk" ? "gb" : "pk", childSceneId, info: info(label), audio: audio(clip),
});
const scene = (id, title, picture, clip, hotspots = []) => ({
  id, title, narration: `This is ${title}, told at a gentle pace.`, image: image(picture), audio: audio(clip),
  hotspots: hotspots.length ? hotspots : [{ id: "a", label: `${title} spot`, blurb: "Look", x: 50, y: 50, info: info(`${title} spot`), audio: audio("a-trust-to-keep.trade") }],
});

// stored with Pakistan first: the trip must still start in Europe
function world(id, title) {
  return {
    id, title, tagline: "A small Earth", emoji: "🌍", view: "globe", status: "published", origin: "studio", rootSceneId: "globe",
    scenes: {
      globe: {
        id: "globe", title, narration: "This is our Earth. Spin it and see.", image: { src: "", alt: "globe" }, audio: audio("a-trust-to-keep"),
        hotspots: [
          pin("pakistan", "Pakistan", 30.4, 69.3, "pk", "honest-trade"),
          pin("uk", "United Kingdom", 54.4, -2.9, "uk", "a-trust-to-keep.history"),
        ],
      },
      uk: scene("uk", "Green Hills", "human-beings", "a-trust-to-keep.justice"),
      pk: scene("pk", "High Mountains", "human-body", "a-trust-to-keep.effort", [
        { id: "k2", label: "K2", blurb: "Tall", x: 40, y: 40, childSceneId: "k2", info: info("K2"), audio: audio("a-trust-to-keep.trade") },
      ]),
      k2: scene("k2", "The Big Peak", "types-of-plants", "a-trust-to-keep.history"),
    },
  };
}

async function seed(id, data) {
  await getFirestore().collection("wikidoTopics").doc(id).set(data);
}
const remove = (id) => getFirestore().collection("wikidoTopics").doc(id).delete();

test("a child watches a globe world as a trip, skips on, picks a place and leaves", async ({ page }) => {
  test.setTimeout(120_000);
  const id = `trip-${Date.now()}`;
  await seed(id, world(id, "Little Earth"));
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__audio = [];
    const Native = window.Audio;
    window.Audio = class extends Native { constructor(...a) { super(...a); window.__audio.push(this); } };
  });
  const clip = () => page.evaluate(() => window.__audio.find((x) => x.src.includes("/pakistan-a-trust/audio/"))?.src.split("/").pop());
  try {
    await page.goto(`/wikido/${id}`);
    await expect(page.locator(".wd-globe")).toBeVisible();
    const sw = page.locator(".wd-switch");
    await expect(sw.locator('[data-mode="read"]')).toHaveText("Explore");

    // the Earth opens the story with the hub's recording
    await sw.locator('[data-mode="story"]').click();
    await expect(page).toHaveURL(new RegExp(`/wikido/${id}\\?view=story$`));
    const story = page.getByRole("dialog", { name: "Story mode" });
    await expect(story).toBeVisible();
    await expect(page.locator(".st-earth")).toHaveClass(/on/);
    await expect(page.locator(".st-earth canvas")).toBeVisible();
    await expect.poll(clip).toBe("a-trust-to-keep.mp3");

    // next place: Europe first, its pin on the globe
    await page.getByRole("button", { name: "Next place" }).click();
    await expect(page.locator(".st-name h2")).toHaveText("United Kingdom");
    await expect(page.locator(".st-earth .wd-hot")).toHaveText(/United Kingdom/);
    await expect.poll(clip).toBe("a-trust-to-keep.history.mp3");

    // on into that place's picture: the address follows
    await page.getByRole("button", { name: "Skip" }).click();
    await expect(page.locator(".st-earth")).not.toHaveClass(/on/);
    await expect(page.locator(".st-name h2")).toHaveText("Green Hills");
    await expect(page.locator(".st-art img")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/wikido/${id}/uk\\?view=story$`));
    await expect(page.locator(".st-film button")).toHaveCount(1);

    // choose a place; Pakistan's strip holds the pictures under it
    await page.getByRole("navigation", { name: "Choose a place" }).getByRole("button", { name: "Pakistan" }).click();
    await expect(page.locator(".st-earth")).toHaveClass(/on/);
    await expect(page.locator(".st-film button")).toHaveCount(2);
    await expect.poll(clip).toBe("honest-trade.mp3");

    // a place chosen while paused plays on, and the camera ends on it
    await page.getByRole("button", { name: "Pause" }).click();
    await page.getByRole("navigation", { name: "Choose a place" }).getByRole("button", { name: "United Kingdom" }).click();
    await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
    await page.getByRole("button", { name: "Next place" }).click();
    await expect(page.locator(".st-name h2")).toHaveText("Pakistan");
    const fromCentre = () => page.evaluate(() => {
      const pin = document.querySelector(".st-earth .wd-hot").getBoundingClientRect();
      const box = document.querySelector(".st-planet").getBoundingClientRect();
      return Math.hypot(pin.x + pin.width / 2 - box.x - box.width / 2, pin.y + pin.height / 2 - box.y - box.height / 2);
    });
    await expect.poll(fromCentre, { timeout: 15_000 }).toBeLessThan(30);

    // Explore lands on the globe, facing the place reached
    await story.locator('[data-mode="read"]').click();
    await expect(story).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/wikido/${id}\\?at=30\\.4,69\\.3`));
    await expect(page.locator(".wd-globe .wd-hot", { hasText: "Pakistan" })).toBeVisible();

    // Back closes a story, however many places it has moved through
    await sw.locator('[data-mode="story"]').click();
    await expect(story).toBeVisible();
    await page.getByRole("button", { name: "Next place" }).click();
    await page.getByRole("button", { name: "Skip" }).click();
    await page.getByRole("button", { name: "Next place" }).click();
    await page.goBack();
    await expect(story).toHaveCount(0);
    await expect(page.locator(".wd-globe")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await remove(id);
  }
});

test("shared story links open cold, on the globe and on a picture inside it, on a phone", async ({ page }) => {
  const id = `trip-cold-${Date.now()}`;
  await seed(id, world(id, "Pocket Earth"));
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/wikido/${id}?view=story`);
    const story = page.getByRole("dialog", { name: "Story mode" });
    await expect(story).toBeVisible();
    await expect(page.locator(".st-earth")).toHaveClass(/on/);
    await expect(page.locator(".st-places button")).toHaveCount(2);
    const sideways = () => page.locator(".st").evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(await sideways()).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 320, height: 640 });
    expect(await sideways()).toBeLessThanOrEqual(0);
    await story.locator('[data-mode="read"]').click();
    await expect(story).toHaveCount(0);

    // nothing in the globe's top bar covers anything else, even on the smallest phone
    const overlaps = () => page.evaluate(() => {
      const boxes = [...document.querySelectorAll(".wd-top button, .wd-top .wd-crumb, .wd-top .wd-tools > *, .wd-switch nav")]
        .map((el) => ({ el, r: el.getBoundingClientRect() })).filter((b) => b.r.width);
      return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => !a.el.contains(b.el) && !b.el.contains(a.el)
        && a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1)
        .map((b) => `${a.el.textContent.trim()} x ${b.el.textContent.trim()}`));
    });
    await expect(page.locator(".wd-switch")).toBeVisible();
    expect(await overlaps()).toEqual([]);
    await page.setViewportSize({ width: 375, height: 812 });
    expect(await overlaps()).toEqual([]);

    await page.goto(`/wikido/${id}/k2?view=story`);
    await expect(story).toBeVisible();
    await expect(page.locator(".st-name h2")).toHaveText("The Big Peak");
    await expect(page.locator(".st-earth")).not.toHaveClass(/on/);
    await expect(page.locator(".st-art img")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(new RegExp(`/wikido/${id}/k2$`));
    await expect(page.locator(".wd-scene")).toBeVisible();
    await expect(page.locator('.wd-switch [data-mode="story"]')).toBeVisible();
  } finally {
    await remove(id);
  }
});

test("the contents groups worlds, with Earth and its places first and nothing lost", async ({ page }) => {
  const stray = `trip-stray-${Date.now()}`;
  await seed("our-earth", world("our-earth", "Our Amazing Earth"));
  await seed(stray, world(stray, "A Brand New World"));
  try {
    await page.goto("/wikido");
    await expect(page.locator(".shelf-head h2")).toHaveText(["Our Earth", "All Things Alive", "More to Discover"]);
    const earth = page.locator('[data-shelf="earth"]');
    await expect(earth.locator(".wd-topic").first()).toContainText("Our Amazing Earth");
    await expect(earth.locator(".continent h3")).toHaveText(["Europe", "Asia"]);
    await expect(earth.locator(".wd-topic", { hasText: "A Trust to Keep" })).toContainText("Chapter 1.");
    await expect(page.locator(".wd-topic", { hasText: "Living Things" })).toContainText("Chapter 2.");
    await expect(page.locator('[data-shelf="more"] .wd-topic', { hasText: "A Brand New World" })).toBeVisible();

    // pages turn in the order shown
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page).toHaveURL(/\/wikido\/pakistan-a-trust$/);
    await page.locator(".wb-contents-btn").click();

    // a place opens that place
    await earth.getByRole("button", { name: "Pakistan", exact: true }).click();
    await expect(page).toHaveURL(/\/wikido\/our-earth\/pk$/);
    await expect(page.locator(".wd-title")).toHaveText("High Mountains");
  } finally {
    await remove("our-earth");
    await remove(stray);
  }
});
