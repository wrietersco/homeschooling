import { describe, it, expect, beforeEach } from "vitest";
import {
  bookPages, chapterTheme, chapterTiles, cropStyle, pickFinds, readStickers, saveSticker, sentences, stickersOf, tidyFact,
} from "./book.js";
import { validateTopicPack } from "./schema.js";
import { parseWikidoLocation, buildWikidoLocation } from "./urlState.js";
import { normalizeForSave } from "../../../../functions/lib/wikidoPack.js";
import { mergeChanges } from "../../../../functions/lib/wikidoMerge.js";
import { normalizePackForLoad } from "../../../../functions/lib/wikidoPrune.js";

const spot = (id, extra = {}) => ({ id, label: id, blurb: id, x: 50, y: 50, info: { title: id, body: [`About ${id}.`] }, ...extra });
const scene = (id, hotspots, extra = {}) => ({ id, title: id, narration: `${id}.`, image: { src: `${id}.jpg`, alt: id }, hotspots, ...extra });
const pack = () => ({
  id: "w", title: "W", tagline: "t", rootSceneId: "root",
  scenes: {
    root: scene("root", [spot("a", { childSceneId: "one" }), spot("b", { childSceneId: "two" }), spot("c", { childSceneId: "x", childTopicId: "other" })]),
    one: scene("one", [spot("d", { childSceneId: "deep" })]),
    two: scene("two", [spot("e")]),
    deep: scene("deep", [spot("f")]),
  },
});

describe("the book's order", () => {
  it("reads the root, then each branch to its end, skipping other worlds", () => {
    expect(bookPages(pack())).toEqual(["root", "one", "deep", "two"]);
  });
  it("lists the root's sections that have a picture", () => {
    const p = pack();
    p.scenes.two.image.src = "";
    expect(chapterTiles(p.scenes.root, (id) => p.scenes[id])).toEqual([{ id: "one", title: "one", img: "one.jpg" }]);
  });
  it("gives every world an accent", () => {
    expect(chapterTheme("animals")["--a"]).toBe("#a8471a");
    expect(chapterTheme("a-new-world")["--a"]).toMatch(/^#/);
  });
});

describe("words", () => {
  it("drops the opening 'Did you know', turning the question into a statement", () => {
    expect(tidyFact("Did you know that cheetahs cannot roar? They purr!")).toBe("Cheetahs cannot roar. They purr!");
    expect(tidyFact("Did you know? Is that not odd?")).toBe("Is that not odd?");
    expect(tidyFact("Fun fact: bees dance.")).toBe("Bees dance.");
    expect(tidyFact(undefined)).toBe("");
  });
  it("splits sentences", () => {
    expect(sentences("One. Two! Three?")).toEqual(["One.", "Two!", "Three?"]);
  });
});

describe("pictures", () => {
  it("asks only for spots the picture's description names, apart from each other", () => {
    const s = {
      image: { alt: "A lion and a tiger by a river" },
      hotspots: [
        { label: "Amazing friends", x: 10, y: 10 }, { label: "Lion", x: 40, y: 40 },
        { label: "Tiger", x: 80, y: 40 }, { label: "River", x: 20, y: 80 }, { label: "Cub", x: 41, y: 41 },
      ],
    };
    expect(pickFinds(s).map((i) => s.hotspots[i].label)).toEqual(["Lion", "Tiger", "River"]);
  });
  it("keeps a close-up inside the picture", () => {
    expect(cropStyle(0, 0, 1, 2)).toEqual({ width: "200%", left: "0%", top: "0%" });
    expect(cropStyle(100, 100, 1, 2).left).toBe("-100%");
  });
});

describe("stickers", () => {
  beforeEach(() => localStorage.clear());
  it("are kept once, per world", () => {
    const s = scene("one", []);
    expect(saveSticker("w", s, spot("a"))).toBe(true);
    expect(saveSticker("w", s, spot("a"))).toBe(false);
    expect(stickersOf("w")).toEqual([{ key: "w/one", title: "one", img: "one.jpg", x: 50, y: 50 }]);
    expect(stickersOf("x")).toEqual([]);
  });
  it("survive unreadable storage", () => {
    localStorage.setItem("wikido.stickers.v1", "{nope");
    expect(readStickers()).toEqual({});
  });
});

describe("?view=explore", () => {
  it("is written only when nothing else already opens the picture", () => {
    expect(buildWikidoLocation({ topicId: "w", explore: true }).query).toEqual({ view: "explore" });
    expect(buildWikidoLocation({ topicId: "w", card: "a", explore: true }).query).toEqual({ card: "a" });
    expect(buildWikidoLocation({ topicId: "w", lens: "food", explore: true }).query).toEqual({ lens: "food" });
    expect(parseWikidoLocation({ params: { topicId: "w" }, query: { view: "explore" } }).explore).toBe(true);
    expect(parseWikidoLocation({ params: { topicId: "w" }, query: {} }).explore).toBeUndefined();
  });
});

describe("factAudio, the recording of a fact on its own", () => {
  const voiced = () => {
    const p = pack();
    p.scenes.two.hotspots[0] = spot("e", { factAudio: "https://x/fact.mp3", bodyAudio: "https://x/body.mp3", info: { title: "e", body: ["b."], fact: "f." } });
    return p;
  };
  it("is valid as a path and refused when empty", () => {
    expect(validateTopicPack(voiced())).toEqual([]);
    const bad = voiced();
    bad.scenes.two.hotspots[0].factAudio = "";
    expect(validateTopicPack(bad).join()).toMatch(/factAudio/);
  });
  it("survives a Studio save and the child loader", () => {
    const saved = normalizeForSave(voiced(), "w").pack;
    expect(saved.scenes.two.hotspots[0].factAudio).toBe("https://x/fact.mp3");
    expect(saved.scenes.two.hotspots[0].bodyAudio).toBe("https://x/body.mp3");
    expect(normalizePackForLoad(voiced()).scenes.two.hotspots[0].factAudio).toBe("https://x/fact.mp3");
  });
  it("recorded while the Studio was open is kept by the merge, and behaves like audio when the text changes", () => {
    const base = pack();
    const stored = voiced();
    stored.scenes.two.hotspots[0].info = base.scenes.two.hotspots[0].info;
    const next = structuredClone(base.scenes.two);
    next.hotspots[0].info.fact = "A new fact.";
    const { pack: merged, conflicts } = mergeChanges(stored, { scenes: { two: { base: base.scenes.two, next } } });
    expect(conflicts).toEqual([]);
    expect(merged.scenes.two.hotspots[0]).toMatchObject({ factAudio: "https://x/fact.mp3", bodyAudio: "https://x/body.mp3", info: { fact: "A new fact." } });
  });
});

describe("contents tiles", () => {
  it("shows a scene once even when two spots open it", () => {
    const root = { hotspots: [{ childSceneId: "star" }, { childSceneId: "moon" }, { childSceneId: "star" }, { childSceneId: "far", childTopicId: "other" }] };
    const scene = (id) => ({ id, title: id, image: { src: `/${id}.jpg` } });
    expect(chapterTiles(root, scene).map((t) => t.id)).toEqual(["star", "moon"]);
  });
});
