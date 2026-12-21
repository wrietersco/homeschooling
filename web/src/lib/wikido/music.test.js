import { describe, expect, it } from "vitest";
import { wikidoTopicPacks } from "./index.js";
import { DEFAULT_MOOD, moodForScene, musicTrack } from "./music.js";

const scene = (id, title, extra = {}) => ({ id, title, hotspots: [], ...extra });
const pack = (scenes, extra = {}) => ({
  id: "w", title: "A World", rootSceneId: scenes[0].id,
  scenes: Object.fromEntries(scenes.map((s) => [s.id, s])), ...extra,
});
const moodOf = (title, extra) => moodForScene(pack([scene("root", "Start"), scene("page", title, extra)]), "page");

describe("Wikido mood music", () => {
  it.each([
    ["Our Solar System", "space"],
    ["Inside a Coral Reef", "ocean"],
    ["Inside the Grand Prayer Hall", "serene"],
    ["K2: The Savage Mountain", "mountains"],
    ["Antarctica: The World's Coldest Place", "ice"],
    ["Life in Ancient Rome", "history"],
    ["Bedouin Life: Desert Nomads", "desert"],
    ["Big Cats: Hunters of the Wild", "animals"],
    ["Your Amazing Brain", "discovery"],
    ["Inside a Robot Arm", "machines"],
    ["Shifting Plates", "power"],
    ["The Army", "courage"],
  ])("%s plays %s", (title, mood) => expect(moodOf(title)).toBe(mood));

  it("matches whole words only", () => {
    expect(moodOf("A catalogue of spices")).toBe(DEFAULT_MOOD);
  });

  it("follows a perspective picture's lens", () => {
    expect(moodOf("Asia — Food", { perspectiveOf: "root", lens: "food" })).toBe("city");
  });

  it("reads the story, then the parent page, when the title says nothing", () => {
    expect(moodOf("Look closer", { narration: "A whale glides over the reef." })).toBe("ocean");
    const tree = pack([
      scene("root", "Start", { hotspots: [{ id: "a", childSceneId: "parent" }] }),
      scene("parent", "Deep Space", { hotspots: [{ id: "b", childSceneId: "child" }] }),
      scene("child", "Look closer"),
    ]);
    expect(moodForScene(tree, "child")).toBe("space");
  });

  it("plays wonder over the globe and for unknown pages", () => {
    expect(moodForScene(pack([scene("globe", "Pakistan")], { view: "globe" }), "globe")).toBe(DEFAULT_MOOD);
    expect(moodForScene(null, "x")).toBe(DEFAULT_MOOD);
  });

  it("gives every bundled page a real track", () => {
    for (const bundled of wikidoTopicPacks) {
      for (const id of Object.keys(bundled.scenes)) expect(musicTrack(moodForScene(bundled, id))).not.toBeNull();
    }
  });
});
