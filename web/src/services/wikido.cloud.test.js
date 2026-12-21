import { describe, it, expect, vi, beforeEach } from "vitest";
import { listWikidoTopics, fetchCloudTopics, loadWikidoTopic, getWikidoTopic, loadWikidoChapter } from "./wikido.js";
import livingThings from "@/lib/wikido/topics/living-things.js";

// jsdom lacks ResizeObserver — the explorer's cover-placement composable
// guards on it, but the global must exist for the view to mount.
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });

// A generated studio topic (Storage image URLs, no recorded audio — the runtime
// TTS fallback covers it).
const cloudPack = {
  id: "the-water-cycle",
  title: "The Water Cycle",
  emoji: "💧",
  tagline: "How a drop travels the world",
  rootSceneId: "overview",
  status: "published",
  discoveryCount: 2,
  scenes: {
    overview: {
      id: "overview",
      title: "The Water Cycle",
      image: { src: "https://firebasestorage.googleapis.com/x/overview.jpg", alt: "A valley" },
      narration: "Follow one drop.",
      hotspots: [
        { id: "sun", label: "The Sun", blurb: "The engine", x: 20, y: 10, info: { title: "The Sun", body: ["The sun lifts water."], fact: "Sunlight powers it all." } },
        { id: "clouds", label: "Clouds", blurb: "Water in the sky", x: 70, y: 20, childSceneId: "cloud", info: { title: "Clouds", body: ["Droplets gather."], fact: "Clouds are heavy." } },
      ],
    },
    cloud: {
      id: "cloud",
      title: "Inside a Cloud",
      image: { src: "https://firebasestorage.googleapis.com/x/cloud.jpg", alt: "A cloud" },
      narration: "Up high.",
      hotspots: [
        { id: "droplets", label: "Droplets", blurb: "Tiny drops", x: 50, y: 50, info: { title: "Droplets", body: ["Each cloud is droplets."] } },
      ],
    },
  },
};
const draftPack = { ...structuredClone(cloudPack), id: "draft-topic", title: "Unpublished Experiment", status: "draft" };

vi.mock("@/lib/firebase", () => ({
  db: {},
  auth: { currentUser: null },
  isEmulator: true,
}));

// the explorer loads cloud topics for everyone and reads the caller's role only
// to decide whether drafts preview
const session = vi.hoisted(() => ({ user: { uid: "student" } }));
vi.mock("@/stores/auth", () => ({
  useAuthStore: () => ({ user: session.user, initialized: true, isSuperAdmin: false }),
}));

const docsMock = vi.hoisted(() => ({ all: [], filtered: [], scenes: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (d, ...path) => ({ path }),
  query: (...args) => args,
  where: (field, op, value) => ({ field, op, value }),
  doc: (d, c, id, sub, sceneId) => ({ c, id, sub, sceneId }),
  getDocs: vi.fn(async (q) => {
    // a split world's scene documents: wikidoTopics/{id}/scenes
    if (q?.path?.[2] === "scenes") {
      const scenes = docsMock.scenes[q.path[1]] || {};
      return { docs: Object.entries(scenes).map(([id, data]) => ({ id, data: () => data })) };
    }
    // the "published" query is recognised by its where clause
    const rows = Array.isArray(q) ? docsMock.filtered : docsMock.all;
    return { docs: rows.map((data) => ({ id: data.id, exists: true, data: () => data })) };
  }),
  getDoc: vi.fn(docsMock.byId = async (ref) => {
    const row = docsMock.all.find((d) => d.id === ref.id);
    return { id: ref.id, exists: () => Boolean(row), data: () => row };
  }),
}));

import { getDoc, getDocs } from "firebase/firestore";
import WikidoView from "@/views/WikidoView.vue";

const byId = (ref) => docsMock.byId(ref);

beforeEach(() => {
  docsMock.all = [cloudPack, draftPack];
  docsMock.filtered = [cloudPack];
  docsMock.scenes = {};
});

describe("wikido cloud topics", () => {
  it("fetchCloudTopics returns published studio topics with shelf summaries", async () => {
    const topics = await fetchCloudTopics({ includeDrafts: false });
    expect(topics).toHaveLength(1);
    expect(topics[0].id).toBe("the-water-cycle");
    expect(topics[0].source).toBe("cloud");
    expect(topics[0].draft).toBe(false);
    expect(topics[0].sceneCount).toBe(2);
    expect(topics[0].discoveryCount).toBe(3);
    expect(topics[0].cover.src).toContain("firebasestorage");
  });

  it("superadmins also receive drafts, marked as previews", async () => {
    const topics = await fetchCloudTopics({ includeDrafts: true });
    expect(topics.map((t) => t.status !== undefined)).toBeTruthy();
    expect(topics.find((t) => t.id === "draft-topic")?.draft).toBe(true);
  });

  it("loadWikidoTopic resolves cloud packs and caches them", async () => {
    const pack = await loadWikidoTopic("the-water-cycle");
    expect(pack.title).toBe("The Water Cycle");
    // second load comes from cache without a fetch
    const again = await loadWikidoTopic("the-water-cycle");
    expect(again).toBe(pack);
    expect(loadWikidoTopic("unknown-topic")).resolves.toBeNull();
  });

  it("bundled packs still load synchronously", async () => {
    const pack = await loadWikidoTopic("living-things");
    expect(pack.id).toBe("living-things");
    expect(pack.scenes[pack.rootSceneId].hotspots.length).toBeGreaterThan(3);
  });

  it("invalid cloud packs are refused (a broken studio save never reaches a child)", async () => {
    docsMock.all = [{ ...cloudPack, id: "broken", scenes: { ...cloudPack.scenes, overview: { ...cloudPack.scenes.overview, hotspots: [] } } }];
    const topic = await loadWikidoTopic("broken");
    expect(topic).toBeNull();
    expect((await fetchCloudTopics({ includeDrafts: true }))).toHaveLength(0);
  });

  it("the contents merge bundled topics with published studio topics", async () => {
    const w = await mountView();
    await new Promise((r) => setTimeout(r, 0));
    const titles = w.findAll(".wd-topic b").map((n) => n.text());
    expect(titles).toContain("Living Things");
    expect(titles).toContain("The Water Cycle");
    // drafts never reach the child-facing shelf
    expect(titles).not.toContain(draftPack.title);
  });

  it("opening a cloud topic loads its pack and enters the root scene", async () => {
    const w = await mountView();
    await new Promise((r) => setTimeout(r, 0));
    const card = w.findAll(".wd-topic").find((c) => c.text().includes("The Water Cycle"));
    await card.trigger("click");
    await new Promise((r) => setTimeout(r, 30)); // route push → pack load → scene
    expect(w.find(".wb-title").text()).toBe("The Water Cycle");
    expect(w.findAll("section.topic")).toHaveLength(2);
    expect(w.find(".wd-scene").exists()).toBe(false); // the page, not the immersive picture
  });

  it("a visitor who is not signed in reads published worlds like anyone else", async () => {
    session.user = null;
    try {
      const w = await mountView();
      await w.router.push("/wikido/the-water-cycle");
      await settle();
      expect(w.find(".wd-gate").exists()).toBe(false);
      expect(w.find(".wb-title").text()).toBe("The Water Cycle");
      await w.find(".explore").trigger("click");
      await settle();
      expect(w.findAll(".wd-hot")).toHaveLength(2);
      await w.router.push("/wikido");
      await settle();
      const titles = w.findAll(".wd-topic b").map((n) => n.text());
      expect(titles).toContain("The Water Cycle");
      expect(titles).not.toContain(draftPack.title);
    } finally {
      session.user = { uid: "student" };
    }
  });

  it("Explore opens the immersive picture over the page, and closing returns to it", async () => {
    const w = await mountView();
    await w.router.push("/wikido/the-water-cycle");
    await settle();
    await w.find(".explore").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.query.view).toBe("explore");
    expect(w.findAll(".wd-hot")).toHaveLength(2);
    await w.find('[aria-label="Back to the page"]').trigger("click");
    await settle();
    expect(w.router.currentRoute.value.query.view).toBeUndefined();
    expect(w.find(".wd-scene").exists()).toBe(false);
    expect(w.find(".wb-title").exists()).toBe(true);
  });

  it("a link carrying a card opens the immersive picture; closing the card stays there", async () => {
    const w = await mountView();
    await w.router.push("/wikido/the-water-cycle?card=sun");
    await settle();
    expect(w.find(".wd-info").text()).toContain("The sun lifts water.");
    await w.find(".wd-close").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.query).toEqual({ view: "explore" });
  });

  it("the arrows turn from page to page", async () => {
    const w = await mountView();
    await w.router.push("/wikido/the-water-cycle");
    await settle();
    await w.find(".side.next").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.path).toBe("/wikido/the-water-cycle/cloud");
    expect(w.find(".wb-title").text()).toBe("Inside a Cloud");
    await w.find(".side.prev").trigger("click");
    await settle();
    expect(w.router.currentRoute.value.path).toBe("/wikido/the-water-cycle");
  });

  it("the shelf filters out drafts even if a query ever returns them", async () => {
    docsMock.filtered = [cloudPack, draftPack]; // pretend a stale draft slipped in
    const w = await mountView();
    await new Promise((r) => setTimeout(r, 0));
    const titles = w.findAll(".wd-topic b").map((n) => n.text());
    expect(titles).toContain("The Water Cycle");
    expect(titles).not.toContain(draftPack.title);
  });
});

// Mount the real view with the router + speech + progress pieces it touches.
async function mountView() {
  const { mount } = await import("@vue/test-utils");
  const { createRouter, createMemoryHistory } = await import("vue-router");
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }, { path: "/wikido/:topicId?/:sceneId?", component: WikidoView }],
  });
  await router.push("/wikido");
  await router.isReady();
  const wrapper = mount(WikidoView, { global: { plugins: [router] } });
  wrapper.router = router;
  return wrapper;
}
const settle = () => new Promise((r) => setTimeout(r, 40));

void getWikidoTopic;
void listWikidoTopics;
void livingThings;


describe("bundled topic overrides", () => {
  it("loads a saved bundled override instead of the shipped pack", async () => {
    const edited = structuredClone(livingThings);
    edited.title = "Edited Living Things";
    edited.status = "published";
    docsMock.all = [edited];
    docsMock.filtered = [edited];
    expect((await loadWikidoTopic("living-things")).title).toBe("Edited Living Things");
    expect((await fetchCloudTopics())[0].title).toBe("Edited Living Things");
    // Removing the override restores the bundled version despite prior caching.
    docsMock.all = [];
    expect((await loadWikidoTopic("living-things")).title).toBe(livingThings.title);
  });
});


describe("split worlds (one document per scene)", () => {
  const { scenes, ...meta } = cloudPack;
  const split = {
    ...meta, id: "split-world", title: "Split World", sceneStore: "split",
    shelf: { sceneCount: 2, discoveryCount: 3, cover: { src: "https://x/c.jpg", alt: "c" } },
    // an old copy kept for tabs opened before the move: never read by this app
    scenes: { overview: { ...scenes.overview, title: "STALE" } },
  };
  beforeEach(() => {
    docsMock.all = [split];
    docsMock.filtered = [split];
    docsMock.scenes = { "split-world": scenes };
    getDocs.mockClear();
  });

  it("the shelf shows the stored summary and reads no scenes", async () => {
    const [topic] = await fetchCloudTopics();
    expect(topic).toMatchObject({ id: "split-world", sceneCount: 2, discoveryCount: 3, source: "cloud" });
    expect(topic.cover.src).toBe("https://x/c.jpg");
    expect(getDocs).toHaveBeenCalledTimes(1);
  });

  it("a contents chapter reads the root and its sections, never the whole world", async () => {
    docsMock.all = [split];
    getDoc.mockImplementation(async (ref) => {
      const data = ref.sceneId ? scenes[ref.sceneId] : split;
      return { exists: () => Boolean(data), data: () => data };
    });
    const chapter = await loadWikidoChapter("split-world");
    expect(chapter.root.title).toBe("The Water Cycle");
    expect(chapter.scene("cloud").title).toBe("Inside a Cloud");
    expect(getDocs).not.toHaveBeenCalled();
    getDoc.mockImplementation(byId);
  });

  it("opening the world loads its scene documents, not the old copy", async () => {
    await fetchCloudTopics();
    const pack = await loadWikidoTopic("split-world");
    expect(Object.keys(pack.scenes).sort()).toEqual(["cloud", "overview"]);
    expect(pack.scenes.overview.title).toBe("The Water Cycle");
  });
});

it("keeps the original bundle available when a draft override is denied to a student", async () => {
  getDoc.mockRejectedValueOnce(new Error("permission-denied"));
  expect((await loadWikidoTopic("living-things")).title).toBe(livingThings.title);
});
