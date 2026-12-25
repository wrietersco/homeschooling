// How the contents page is laid out: a few named shelves. A world no shelf
// knows still shows, on the last one. Pure.

export const SHELVES = [
  {
    id: "earth",
    title: "Our Earth",
    hint: "Spin the globe and visit places",
    ids: ["our-earth", "planet-earth", "europe", "pakistan-a-trust", "pakistans-wonders"],
  },
  { id: "living", title: "All Things Alive", hint: "Plants, animals and how they grow", ids: ["living-things", "animals", "life-cycles"] },
  { id: "space", title: "Space, Tools and People", hint: "Look up, build things, meet helpers", ids: ["astronomy", "tools", "army"] },
];
export const MORE_SHELF = { id: "more", title: "More to Discover", hint: "Newer worlds" };

// shown small: on its way out, since Our Amazing Earth covers the same place
export const SMALL_WORLDS = new Set(["pakistans-wonders"]);

/** The shelf summaries grouped as [{ id, title, hint, worlds }], empty shelves left out. */
export function groupShelf(worlds = []) {
  const byId = new Map(worlds.map((w) => [w.id, w]));
  const known = new Set(SHELVES.flatMap((s) => s.ids));
  return [
    ...SHELVES.map(({ ids, ...shelf }) => ({ ...shelf, worlds: ids.map((id) => byId.get(id)).filter(Boolean) })),
    { ...MORE_SHELF, worlds: worlds.filter((w) => !known.has(w.id)) },
  ].filter((shelf) => shelf.worlds.length);
}

/** The picture worlds in the order the book numbers and turns through them. */
export const bookChapters = (worlds) => groupShelf(worlds).flatMap((s) => s.worlds).filter((w) => w.view !== "globe");
