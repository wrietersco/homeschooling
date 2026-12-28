import { describe, expect, it } from "vitest";
import { wikidoTopicPacks } from "./index.js";
import { DEFAULT_MOOD, moodForScene, musicTrack, wikidoMusicGroups, wikidoMusicTracks } from "./music.js";

const scene = (id, title, extra = {}) => ({ id, title, hotspots: [], ...extra });
const pack = (scenes, extra = {}) => ({
  id: "w", title: "A World", rootSceneId: scenes[0].id,
  scenes: Object.fromEntries(scenes.map((s) => [s.id, s])), ...extra,
});
const moodOf = (title, extra) => moodForScene(pack([scene("root", "Start"), scene("page", title, extra)]), "page");

describe("Wikido mood music", () => {
  it.each([
    ["Our Solar System", "planets"],
    ["Inside a Coral Reef", "ocean"],
    ["Inside the Grand Prayer Hall", "serene"],
    ["K2: The Savage Mountain", "mountains"],
    ["Antarctica: The World's Coldest Place", "ice"],
    ["Life in Ancient Rome", "history"],
    ["Bedouin Life: Desert Nomads", "desert"],
    ["Big Cats: Hunters of the Wild", "animals"],
    ["Your Amazing Brain", "body"],
    ["Inside a Laboratory", "discovery"],
    ["Inside a Robot Arm", "machines"],
    ["Shifting Plates", "power"],
    ["The Army", "courage"],
    ["Beyond Our Solar System", "space"],
    ["Stellar Nursery", "nebula"],
    ["Inside the Sun", "sun"],
    ["The Sun Kitchen", "discovery"],
    ["When Galaxies Meet", "collision"],
    ["Aurora Magic!", "night"],
    ["Cloud Factory", "rain"],
    ["Africa: The Grand Continent", "savanna"],
    ["Into the Rainforest", "rainforest"],
    ["Creatures of the Deep", "deepsea"],
    ["Istanbul: City on Two Continents", "turkish"],
    ["Inside the Blue Mosque in Istanbul", "serene"],
    ["Edinburgh: A Castle on a Volcano!", "britain"],
    ["A Trip to Japan", "eastasia"],
    ["A Morning in a Punjab Village", "village"],
    ["A Balti Mountain Village", "mountains"],
    ["Paris, The City of Light", "square"],
    ["Inside an Insect", "insects"],
    ["Birds: Masters of the Sky!", "birds"],
    ["The Human Body", "body"],
    ["Inside a Bone: Tiny Builders", "body"],
    ["Inside a Sleeping Seed", "seed"],
    ["The Ancient Pyramids", "builders"],
    ["Festival of Lights", "festival"],
  ])("%s plays %s", (title, mood) => expect(moodOf(title)).toBe(mood));

  it("is not fooled by look-alike words", () => {
    expect(moodOf("A star athlete")).not.toMatch(/^(nebula|collision|sun|night)$/);
    expect(moodOf("The core of an apple")).not.toBe("sun");
    expect(moodOf("The sea lion")).toBe("ocean");
    expect(moodOf("A car crash test")).toBe(DEFAULT_MOOD);
    expect(moodOf("The asteroid belt")).toBe("space");
  });

  it("keeps a narrow mood out of story text", () => {
    expect(moodOf("Look closer", { narration: "Rain falls while the Sun shines on a flower." })).not.toMatch(/^(rain|sun|seed)$/);
  });

  it("lets a place colour its culture pictures but not its wildlife", () => {
    const lens = (name) => moodOf(`Scotland — ${name}`, { perspectiveOf: "root", lens: name });
    expect(lens("culture")).toBe("britain");
    expect(lens("wildlife")).toBe("animals");
    expect(lens("festivals")).toBe("festival");
  });

  it("offers every track once in the grouped menu", () => {
    expect(wikidoMusicGroups.flatMap((g) => g.tracks)).toEqual(wikidoMusicTracks);
  });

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
