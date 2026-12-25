// A small recorded-shape snapshot for the generator tests, in the form
// snapshot() returns: decoded world documents plus split scene documents.
export const BUCKET = "demo-project.firebasestorage.app";
export const storage = (name) => `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/wikido%2F${name}?alt=media&token=t-${name}`;

const words = (n, seed = "word") => Array.from({ length: n }, (_, i) => `${seed}${i}`).join(" ");

export const spot = (id, extra = {}) => ({
  id,
  label: `Label ${id}`,
  blurb: "Tap me",
  x: 40,
  y: 40,
  info: { title: `Card ${id}`, body: [`All about ${id}. ${words(40, id)}.`], fact: `Did you know that ${id} is nice?` },
  audio: storage(`${id}.mp3`),
  ...extra,
});

export const scene = (id, hotspots, extra = {}) => ({
  id,
  title: `Title of ${id}`,
  narration: `Narration of ${id}. ${words(30, "n")}.`,
  image: { src: storage(`${id}.jpg`), alt: `Picture of ${id}` },
  audio: storage(`${id}.mp3`),
  artPrompt: "SECRET PROMPT",
  hotspots,
  ...extra,
});

export const worldDoc = (id, scenes, extra = {}) => ({
  id,
  updateTime: "2026-11-02T10:00:00Z",
  data: {
    id,
    title: `World ${id}`,
    tagline: `Tagline of ${id}`,
    emoji: "x",
    status: "published",
    createdBy: "uid-secret",
    createdAt: "2026-10-01T09:00:00Z",
    rootSceneId: "start",
    scenes,
    ...extra,
  },
});

export function fixture() {
  return {
    topics: [
      worldDoc("plants", {
        start: scene("start", [spot("door", { childSceneId: "leaf" }), spot("small", { childSceneId: "tiny" })]),
        leaf: scene("leaf", [spot("green"), spot("vein")]),
        tiny: scene("tiny", [spot("dot", { info: { title: "Dot", body: ["Small."] } })], { narration: "Short." }),
        orphan: scene("orphan", [spot("lost")]),
      }),
      // a split world: its scenes are separate documents
      worldDoc("seas", undefined, { sceneStore: "split" }),
    ],
    scenes: {
      seas: [
        { id: "start", updateTime: "2026-12-01T00:00:00Z", data: scene("start", [spot("wave", { childSceneId: "reef" })]) },
        { id: "reef", updateTime: "2026-12-05T00:00:00Z", data: scene("reef", [spot("coral"), spot("fish")]) },
      ],
    },
  };
}

export const GUIDES = [{
  slug: "green-things",
  title: "Green Things",
  heading: "Green things",
  description: "A short guide to green things.",
  intro: ["Look at leaves together.", "Then look at the sea."],
  sections: [{ heading: "Start", items: ["plants/leaf#green", "plants/leaf", "seas/reef#coral", "plants/leaf#gone"] }],
  faq: [["What is green?", "plants/leaf#green", "body", [0, 1]], ["Missing?", "nowhere/at-all", "body"]],
}];
