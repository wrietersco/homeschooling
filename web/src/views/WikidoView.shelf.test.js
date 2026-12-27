// The contents page: the build's index first, then the live data, quietly.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

vi.mock("@/lib/firebase", () => ({ db: {}, auth: { currentUser: null }, isEmulator: true }));

const session = vi.hoisted(() => ({ store: null }));
vi.mock("@/stores/auth", async () => {
  const { reactive } = await import("vue");
  session.store = reactive({ user: null, initialized: false, isSuperAdmin: false });
  return { useAuthStore: () => session.store };
});

// the live database; `gate` holds the list queries back until a test lets go
const fire = vi.hoisted(() => ({ worlds: [], scenes: {}, gate: null, fail: false }));
vi.mock("firebase/firestore", () => ({
  collection: (d, ...path) => ({ path }),
  query: (base, filter) => ({ filter }),
  where: (field, op, value) => ({ field, value }),
  doc: (d, c, id, sub, sceneId) => ({ id, sceneId }),
  getDocs: vi.fn(async (q) => {
    if (q.path?.[2] === "scenes") {
      return { docs: Object.entries(fire.scenes[q.path[1]] || {}).map(([id, data]) => ({ id, data: () => data })) };
    }
    await fire.gate;
    if (fire.fail) throw new Error("offline");
    const rows = fire.worlds.filter((w) => !q.filter || w.status === q.filter.value);
    return { docs: rows.map((data) => ({ id: data.id, data: () => data })) };
  }),
  getDoc: vi.fn(async (ref) => {
    const world = fire.worlds.find((w) => w.id === ref.id);
    if (world && world.status !== "published" && !session.store.isSuperAdmin) {
      throw Object.assign(new Error("denied"), { code: "permission-denied" });
    }
    const data = ref.sceneId ? fire.scenes[ref.id]?.[ref.sceneId] : world;
    return { exists: () => Boolean(data), data: () => data };
  }),
}));

import { getDocs } from "firebase/firestore";
import WikidoView from "./WikidoView.vue";
import { buildShelfIndex } from "@/lib/wikido/shelfIndex";
import { createFixtureSource } from "../../scripts/seo/firestore.mjs";

const image = (n) => ({ src: `https://firebasestorage.googleapis.com/x/${n}.jpg`, alt: n });
const info = { title: "A", body: ["About it."] };
const spot = (id, extra) => ({ id, label: id, blurb: id, x: 50, y: 50, info, ...extra });
const scene = (id, title, hotspots) => ({ id, title, narration: title, image: image(id), hotspots });
const world = (id, title, { status = "published", section = `${title} page`, order = 1 } = {}) => ({
  id, title, tagline: "t", status, order, rootSceneId: "root",
  scenes: { root: scene("root", title, [spot("a", { childSceneId: "kid" })]), kid: scene("kid", section, [spot("b")]) },
});

let indexWorlds = null; // what the build saw; null = no index file
async function serveIndex() {
  if (!indexWorlds) return { ok: true, json: async () => JSON.parse("<!doctype html>") };
  const index = await buildShelfIndex({
    source: createFixtureSource({ topics: indexWorlds.map((data) => ({ id: data.id, data: structuredClone(data) })) }),
  });
  return { ok: true, json: async () => structuredClone(index) };
}

let release;
const hold = () => { fire.gate = new Promise((r) => { release = r; }); };
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await flushPromises();
    await new Promise((r) => setTimeout(r, 10));
  }
};

const mounted = [];
async function open(path = "/wikido") {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/wikido/:topicId?/:sceneId?", component: WikidoView },
      { path: "/", component: { template: "<div />" } },
    ],
  });
  router.push(path);
  await router.isReady();
  const w = mount(WikidoView, { global: { plugins: [router] } });
  mounted.push(w);
  await settle();
  w.router = router;
  return w;
}
const titles = (w) => w.findAll(".wd-topic b").map((n) => n.text());
const tiles = (w) => w.findAll(".tile").map((n) => n.text());

beforeEach(() => {
  localStorage.clear();
  Object.assign(session.store, { user: null, initialized: false, isSuperAdmin: false });
  Object.assign(fire, { gate: null, fail: false, scenes: {}, worlds: [world("alpha", "Alpha")] });
  indexWorlds = [world("alpha", "Alpha")];
  vi.stubGlobal("fetch", vi.fn(serveIndex));
  getDocs.mockClear();
});
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()));

describe("the contents with a shelf index", () => {
  it("draws worlds and tiles before the live data or the account has answered", async () => {
    hold();
    const w = await open();
    expect(titles(w)).toContain("Alpha");
    expect(tiles(w)).toContain("Alpha page");
    release();
  });

  it("opens a world straight from the index, and turns to it with the arrow", async () => {
    hold();
    const w = await open();
    await w.findAll(".tile").find((t) => t.text() === "Alpha page").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.path).toBe("/wikido/alpha/kid");
    expect(w.find(".wb-title").text()).toBe("Alpha page");
    await w.router.push("/wikido");
    await settle();
    await w.find(".side.next").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.path).toMatch(/^\/wikido\/[a-z-]+$/);
    release();
  });

  it("changes nothing on screen when nothing changed", async () => {
    hold();
    const w = await open();
    const before = w.findAll(".book").map((b) => b.element);
    const html = w.find(".wb-contents").html();
    release();
    await settle();
    expect(w.findAll(".book").map((b) => b.element)).toEqual(before);
    expect(w.find(".wb-contents").html()).toBe(html);
  });

  it("picks up a newly published, an edited and an unpublished world", async () => {
    indexWorlds = [world("alpha", "Alpha"), world("gone", "Gone", { order: 2 })];
    fire.worlds = [world("alpha", "Alpha Renamed", { section: "Fresh page" }), world("beta", "Beta", { order: 3 })];
    hold();
    const w = await open();
    expect(titles(w)).toEqual(expect.arrayContaining(["Alpha", "Gone"]));
    release();
    await settle();
    expect(titles(w)).toEqual(expect.arrayContaining(["Alpha Renamed", "Beta"]));
    expect(titles(w)).not.toContain("Gone");
    expect(tiles(w)).toEqual(expect.arrayContaining(["Fresh page", "Beta page"]));
  });

  it("keeps what the index drew when the live data cannot be read", async () => {
    // an id of its own: packs read by earlier tests stay in the service's memory
    indexWorlds = [world("delta", "Delta")];
    fire.worlds = [];
    fire.fail = true;
    const w = await open();
    expect(titles(w)).toContain("Delta");
    expect(tiles(w)).toContain("Delta page");
  });
});

describe("the contents without a shelf index", () => {
  it("loads from the live data as before", async () => {
    indexWorlds = null;
    const w = await open();
    expect(titles(w)).toEqual(expect.arrayContaining(["Living Things", "Alpha"]));
    expect(tiles(w)).toEqual(expect.arrayContaining(["Human Beings", "Alpha page"]));
  });

  it("still shows the shipped worlds when the database is down too", async () => {
    indexWorlds = null;
    fire.fail = true;
    const w = await open();
    expect(titles(w)).toContain("Living Things");
    expect(tiles(w)).toContain("Human Beings");
  });
});

describe("superadmin drafts", () => {
  beforeEach(() => {
    fire.worlds = [world("alpha", "Alpha"), world("secret", "Secret Draft", { status: "draft", order: 2 })];
  });
  const asked = () => getDocs.mock.calls.map(([q]) => q.filter?.value);

  it("are never asked for by anyone else", async () => {
    const w = await open();
    session.store.initialized = true;
    await settle();
    expect(titles(w)).not.toContain("Secret Draft");
    expect(asked()).toEqual(["published"]);
  });

  it("are added after the published worlds, kept out of storage, and dropped with the role", async () => {
    const w = await open();
    expect(titles(w)).not.toContain("Secret Draft");
    Object.assign(session.store, { user: { uid: "boss" }, initialized: true, isSuperAdmin: true });
    await settle();
    expect(titles(w).join()).toContain("Secret Draft");
    expect(tiles(w)).toContain("Secret Draft page");
    expect(asked()).toEqual(["published", "draft"]);
    const stored = [localStorage, sessionStorage].map((s) => JSON.stringify({ ...s })).join();
    expect(stored).not.toContain("Secret");

    session.store.isSuperAdmin = false;
    await settle();
    expect(titles(w).join()).not.toContain("Secret Draft");
    expect(tiles(w)).not.toContain("Secret Draft page");
  });
});
