import { test, expect } from "@playwright/test";
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createTopic } from "../../functions/lib/wikidoStore.js";
import { splitTopic, dropFrozen } from "../../functions/lib/wikidoMigrate.js";

// The child view of worlds stored one document per scene: the shelf card comes
// from the world's summary, the scenes load when it opens, and a world that was
// migrated from a single document looks the same to a child.

process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
if (!getApps().length) initializeApp({ projectId: "homeschooling-b3e57" });

const ART = "https://example.com/split-art.svg";
const spot = (id, label, extra = {}) => ({ id, label, blurb: label, x: 50, y: 50, info: { title: label, body: [`About ${label}.`] }, ...extra });
const scene = (id, title, hotspots) => ({ id, title, narration: title, image: { src: ART, alt: title }, hotspots });
const world = (id, title) => ({
  id, title, tagline: "One document per scene", emoji: "🧩", status: "published", rootSceneId: "root",
  scenes: {
    root: scene("root", title, [spot("door", "Go deeper", { childSceneId: "deep" })]),
    deep: scene("deep", "The Deep Place", [spot("pearl", "Pearl")]),
  },
});

async function open(page, id) {
  await page.route(ART, (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#366"/></svg>' }));
  await page.goto("/wikido");
  const gate = page.locator(".wd-gate");
  await gate.getByRole("button", { name: "Create an account" }).click();
  await gate.getByLabel("Your name").fill("Scene Explorer");
  await gate.getByLabel("Email").fill(`${id}.${Math.floor(Math.random() * 1e6)}@example.com`);
  await gate.getByLabel("Password").fill("test123456");
  await gate.getByRole("button", { name: /Create account & explore/ }).click();
}

async function explore(page, title) {
  await page.locator(".wd-topic", { hasText: title }).click();
  await expect(page.locator(".wb-scroll .wb-title")).toHaveText(title);
  await page.getByRole("button", { name: "Explore the picture" }).click();
  await expect(page.locator(".wd-layer img.ready")).toBeVisible();
  await page.getByRole("button", { name: /Go deeper/ }).click();
  await page.locator(".wd-enter").click();
  await expect(page.locator(".wd-crumb.current")).toHaveText("The Deep Place");
  await expect(page.getByRole("button", { name: /Pearl/ })).toBeVisible();
}

for (const [name, make] of [
  ["a world created split", (db, id, title) => createTopic(db, id, world(id, title))],
  ["a migrated world", async (db, id, title) => {
    await db.collection("wikidoTopics").doc(id).set(world(id, title));
    await splitTopic(db, id);
    await dropFrozen(db, id);
  }],
]) {
  test(`child view: ${name} shows on the shelf and can be explored`, async ({ page }) => {
    const db = getFirestore();
    const id = `split-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    const title = `Scenes ${id.slice(-6)}`;
    await make(db, id, title);
    expect((await db.collection("wikidoTopics").doc(id).get()).data().scenes).toBeUndefined();
    try {
      await open(page, id);
      await explore(page, title);
      // a shared link opens the deep scene straight from the scene documents
      await page.goto(`/wikido/${id}/deep`);
      await expect(page.locator(".wb-scroll .wb-title")).toHaveText("The Deep Place");
    } finally {
      await db.recursiveDelete(db.collection("wikidoTopics").doc(id));
    }
  });
}
