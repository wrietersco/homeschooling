import { describe, it, expect } from "vitest";
import { continentOfSpot, tripGroups } from "./trip.js";
import { globeStory } from "./story.js";
import { bookChapters, groupShelf } from "./shelves.js";

const pin = (id, lat, lng, level, countryId, extra = {}) => ({
  id, label: id, lat, lng, level, ...(countryId ? { countryId } : {}), childSceneId: `in-${id}`,
  info: { title: id, body: [`About ${id}.`], fact: `${id} fact.` }, audio: `/${id}.mp3`, ...extra,
});

// stored in no useful order, like the live world
const hub = {
  id: "globe", title: "Earth", narration: "This is Earth.", audio: "/hub.mp3",
  hotspots: [
    pin("edinburgh", 56, -3.2, "city", "gb"),
    pin("india", 22.4, 79, "country", "in"),
    pin("pakistan", 30.4, 69.3, "country", "pk"),
    pin("lahore", 31.5, 74.3, "city", "pk"),
    pin("antarctica", -90, 0, "country"),
    pin("united-kingdom", 54.4, -2.9, "country", "gb"),
    pin("asia", 45, 90, "continent"),
    pin("africa", 4, 21, "continent"),
    pin("paris", 48.86, 2.35, "city"),
    pin("turkiye", 39, 35.2, "country", "tr"),
    pin("south-america", -14, -60, "continent", "", { enabled: false }),
    pin("empty", 10, 10, "country", "", { childSceneId: undefined }),
    pin("elsewhere", 10, 12, "country", "", { childTopicId: "other-world" }),
  ],
};

describe("the order of a trip round the world", () => {
  it("goes continent by continent, west to east, each city after its country", () => {
    expect(tripGroups(hub, "w").map((g) => [g.name, g.spots.map((s) => s.id)])).toEqual([
      ["Europe", ["united-kingdom", "edinburgh", "paris"]],
      ["Africa", ["africa"]],
      ["Asia", ["asia", "turkiye", "pakistan", "lahore", "india"]],
      ["Antarctica", ["antarctica"]],
    ]);
  });
  it("skips places that are off, have nothing inside, or lead to another world", () => {
    const ids = tripGroups(hub, "w").flatMap((g) => g.spots.map((s) => s.id));
    expect(ids).not.toContain("south-america");
    expect(ids).not.toContain("empty");
    expect(ids).not.toContain("elsewhere");
  });
  it("knows a continent from the country, the pin, or where it is", () => {
    expect(continentOfSpot({ countryId: "sa", lat: 0, lng: 0 })).toBe("asia");
    expect(continentOfSpot({ id: "africa", lat: 0, lng: 0 })).toBe("africa");
    expect(continentOfSpot({ id: "x", lat: 48.86, lng: 2.35 })).toBe("europe");
    expect(tripGroups(null)).toEqual([]);
  });
});

const scene = (id, extra = {}) => ({ id, title: id, narration: `${id}.`, image: { src: `/${id}.jpg`, alt: id }, hotspots: [], ...extra });
const door = (childSceneId) => ({ id: childSceneId, label: childSceneId, x: 1, y: 1, childSceneId, info: { title: childSceneId, body: ["In."] } });

describe("the globe's story", () => {
  const pack = {
    id: "w", title: "Earth", view: "globe", rootSceneId: "globe",
    scenes: {
      globe: { ...hub, hotspots: [pin("lahore", 31.5, 74.3, "city", "pk"), pin("pakistan", 30.4, 69.3, "country", "pk")] },
      "in-pakistan": scene("in-pakistan", { hotspots: [door("k2"), door("in-lahore")] }),
      k2: scene("k2"),
      "in-lahore": scene("in-lahore"),
    },
  };
  const { beats, places } = globeStory(pack);

  it("opens on the Earth, then tells each pin followed by the pictures under it", () => {
    expect(places.map((p) => [p.spot.id, p.continent])).toEqual([["pakistan", "Asia"], ["lahore", "Asia"]]);
    expect(beats.map((b) => [b.globe ? "earth" : b.sceneId, b.spot?.id || "", b.place])).toEqual([
      ["earth", "", -1],
      ["earth", "pakistan", 0],
      ["in-pakistan", "", 0], ["in-pakistan", "k2", 0], ["in-pakistan", "in-lahore", 0],
      ["k2", "", 0],
      // Lahore has its own stop, so it is not told inside Pakistan
      ["earth", "lahore", 1],
      ["in-lahore", "", 1],
    ]);
    expect(beats[0]).toMatchObject({ head: "Earth", body: "This is Earth.", audio: "/hub.mp3" });
    expect(beats[1]).toMatchObject({ body: "About pakistan. Fun fact! pakistan fact.", audio: "/pakistan.mp3" });
  });
});

describe("the contents shelves", () => {
  const w = (id, view = "pictures") => ({ id, view });
  const all = [w("animals"), w("astronomy"), w("europe"), w("living-things"), w("new-world"), w("new-globe", "globe"),
    w("planet-earth"), w("tools"), w("our-earth", "globe"), w("pakistan-a-trust"), w("pakistans-wonders", "globe")];

  it("puts Earth first, in its own order", () => {
    expect(groupShelf(all).map((s) => [s.id, s.worlds.map((x) => x.id)])).toEqual([
      ["earth", ["our-earth", "planet-earth", "europe", "pakistan-a-trust", "pakistans-wonders"]],
      ["living", ["living-things", "animals"]],
      ["space", ["astronomy", "tools"]],
      ["more", ["new-world", "new-globe"]],
    ]);
  });
  it("loses nothing", () => {
    expect(groupShelf(all).flatMap((s) => s.worlds)).toHaveLength(all.length);
    expect(groupShelf([])).toEqual([]);
  });
  it("numbers the picture worlds in the order they are shown", () => {
    expect(bookChapters(all).map((c) => c.id)).toEqual(
      ["planet-earth", "europe", "pakistan-a-trust", "living-things", "animals", "astronomy", "tools", "new-world"]);
  });
});
