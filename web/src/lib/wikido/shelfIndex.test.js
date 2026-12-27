import { describe, it, expect, vi } from "vitest";
import { buildShelfIndex, fetchShelfIndex, readShelfIndex } from "./shelfIndex.js";
import { wikidoTopicPacks } from "./index.js";
import { createFixtureSource, cacheSource } from "../../../scripts/seo/firestore.mjs";

const image = (n) => ({ src: `https://firebasestorage.googleapis.com/x/${n}.jpg`, alt: n });
const info = { title: "A", body: ["About it."] };
const spot = (id, extra) => ({ id, label: id, blurb: id, x: 50, y: 50, info, ...extra });
const scene = (id, title, hotspots) => ({ id, title, narration: title, image: image(id), hotspots });

const picture = (id, status = "published") => ({
  id,
  data: {
    id, title: id, tagline: "t", status, rootSceneId: "root",
    scenes: {
      root: scene("root", id, [spot("a", { childSceneId: "kid" })]),
      kid: scene("kid", "Kid Page", [spot("b")]),
    },
  },
});

const globe = {
  id: "our-earth",
  data: {
    id: "our-earth", title: "Our Earth", tagline: "Spin", status: "published", view: "globe",
    sceneStore: "split", rootSceneId: "globe",
    shelf: { cover: image("cover"), sceneCount: 3, discoveryCount: 2 },
  },
};
const globeScenes = [
  {
    id: "globe",
    data: {
      id: "globe", title: "Our Earth", narration: "Earth", image: { src: "", alt: "Earth" },
      hotspots: [
        { id: "europe", label: "Europe", level: "continent", lat: 50, lng: 10, childSceneId: "europe" },
        { id: "lahore", label: "Lahore", level: "location", lat: 31.5, lng: 74, childSceneId: "lahore" },
        { id: "off", label: "Off", level: "location", lat: 30, lng: 70, childSceneId: "off", enabled: false },
      ],
    },
  },
  ...["europe", "lahore", "off"].map((id) => ({ id, data: scene(id, id, [spot("s")]) })),
];

const source = (topics, scenes = {}) => createFixtureSource({ topics, scenes });

describe("buildShelfIndex", () => {
  it("never includes a draft, even when the source hands one over", async () => {
    const index = await buildShelfIndex({ source: source([picture("open-world"), picture("secret-world", "draft")]) });
    expect(index.cloud.map((t) => t.id)).toEqual(["open-world"]);
    expect(Object.keys(index.inside)).toEqual(["open-world"]);
    expect(JSON.stringify(index)).not.toContain("secret-world");
  });

  it("holds cloud cards with their tiles, and the shipped worlds' tiles", async () => {
    const index = await buildShelfIndex({ source: source([picture("open-world")]), bundled: wikidoTopicPacks });
    // shipped cards are already in the app: only their insides are listed
    expect(index.cloud.map((t) => t.id)).toEqual(["open-world"]);
    expect(index.cloud[0]).toMatchObject({ source: "cloud", draft: false, sceneCount: 2, discoveryCount: 2 });
    expect(index.inside["open-world"].tiles).toEqual([{ id: "kid", title: "Kid Page", img: image("kid").src }]);
    expect(index.inside["living-things"].tiles.length).toBeGreaterThan(1);
    expect(index.inside["our-earth"]).toEqual({ places: [] });
    expect(readShelfIndex(JSON.parse(JSON.stringify(index)))).toBeTruthy();
  });

  it("groups a globe's places under continents and leaves switched-off ones out", async () => {
    const index = await buildShelfIndex({ source: source([globe], { "our-earth": globeScenes }), bundled: wikidoTopicPacks });
    expect(index.cloud[0]).toMatchObject({ id: "our-earth", view: "globe" });
    expect(index.inside["our-earth"].places.map((g) => [g.name, g.spots.map((s) => s.id)]))
      .toEqual([["Europe", ["europe"]], ["Asia", ["lahore"]]]);
    expect(index.inside["our-earth"].places[1].spots[0].img).toBe(image("lahore").src);
  });

  it("falls back to the shipped pack when a published edit is broken", async () => {
    const broken = picture("living-things");
    broken.data.scenes.root.hotspots = [];
    const index = await buildShelfIndex({ source: source([broken]), bundled: wikidoTopicPacks });
    expect(index.cloud).toEqual([]);
    expect(index.inside["living-things"].tiles.map((t) => t.title)).toContain("Human Beings");
  });

  it("shares one read of the worlds with the rest of the build", async () => {
    const inner = source([globe], { "our-earth": globeScenes });
    const topics = vi.spyOn(inner, "publishedTopics");
    const scenes = vi.spyOn(inner, "scenes");
    const cached = cacheSource(inner);
    await buildShelfIndex({ source: cached });
    await buildShelfIndex({ source: cached });
    expect(topics).toHaveBeenCalledTimes(1);
    expect(scenes).toHaveBeenCalledTimes(1);
  });
});

describe("fetchShelfIndex", () => {
  const good = { v: 1, cloud: [], inside: {} };
  const answer = (body, ok = true) => vi.fn(async () => ({ ok, json: async () => JSON.parse(body) }));

  it("returns a sound file", async () => {
    expect(await fetchShelfIndex({ fetchImpl: answer(JSON.stringify(good)) })).toEqual(good);
  });

  it.each([
    ["missing (the app page comes back instead)", answer("<!doctype html>")],
    ["not found", answer("{}", false)],
    ["from another version", answer(JSON.stringify({ ...good, v: 2 }))],
    ["malformed", answer(JSON.stringify({ v: 1, cloud: {}, inside: {} }))],
    ["carrying a draft", answer(JSON.stringify({ ...good, cloud: [{ id: "x", title: "X", draft: true }] }))],
    ["offline", vi.fn(async () => { throw new TypeError("offline"); })],
  ])("is null when the file is %s", async (_, fetchImpl) => {
    expect(await fetchShelfIndex({ fetchImpl })).toBeNull();
  });

  it("gives up on a slow file", async () => {
    expect(await fetchShelfIndex({ fetchImpl: () => new Promise(() => {}), timeout: 5 })).toBeNull();
  });
});
