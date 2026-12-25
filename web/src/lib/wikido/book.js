// The Wikido book: pure helpers for showing a picture world as an encyclopedia
// (chapter = world, page = scene). No Vue, no Firebase.
import { lensEntries } from "../../../../functions/lib/wikidoPerspectives.js";

// accent per chapter: [deep (text safe), bright, tint]
const PALETTE = [
  ["#1c6b3e", "#48c474", "#dcf2d4"], ["#a8471a", "#ff8a3d", "#ffe4c9"], ["#50621f", "#9bb53c", "#ebf0c9"],
  ["#3d2f99", "#8f7cf5", "#e6e0fb"], ["#0a6670", "#2cbcc4", "#d3f0ee"], ["#9c2763", "#f0669f", "#fbdce9"],
  ["#175a9e", "#3fa0ea", "#d8ecfb"], ["#9a2f2a", "#ef6a54", "#fbdfd6"],
];
const KNOWN = { "living-things": 0, animals: 1, army: 2, astronomy: 3, europe: 4, "life-cycles": 5, "planet-earth": 6, tools: 7 };
export function chapterTheme(topicId) {
  const i = KNOWN[topicId] ?? [...String(topicId || "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0) % PALETTE.length;
  const [a, b, t] = PALETTE[i];
  return { "--a": a, "--b": b, "--t": t };
}

// Scene ids in reading order: the root, then depth-first along this world's own
// doorways (including doorways that only a perspective picture has). Perspective
// pictures are ways of looking, not pages. `from` and `seen` let a caller read
// one branch at a time.
export function bookPages(pack, from = pack?.rootSceneId, seen = new Set()) {
  const scenes = pack?.scenes || {};
  const out = [];
  (function walk(id) {
    const scene = scenes[id];
    if (!scene || seen.has(id) || scene.perspectiveOf) return;
    seen.add(id);
    out.push(id);
    const views = [scene, ...lensEntries(scene, scenes).map((e) => scenes[e.sceneId]).filter(Boolean)];
    for (const view of views) {
      for (const h of view.hotspots || []) if (h.childSceneId && !h.childTopicId) walk(h.childSceneId);
    }
  })(from);
  return out;
}

// Contents tiles: the root's own doorways, one level down. A scene that two
// doorways open is shown once.
export function chapterTiles(root, childById) {
  const ids = (root?.hotspots || []).filter((h) => h.childSceneId && !h.childTopicId).map((h) => h.childSceneId);
  return [...new Set(ids)]
    .map((id) => childById(id))
    .filter((s) => s?.image?.src)
    .map((s) => ({ id: s.id, title: s.title, img: s.image.src }));
}

/* "Did you know ... roar? They purr!" is a statement once the opening words are gone */
export function tidyFact(fact) {
  if (!fact) return "";
  const f = /^\s*did you know(?![\s,]*\?)/i.test(fact) ? fact.replace(/\?(?=\s|$)/, ".") : fact;
  return f
    .replace(/^\s*(did you know(\s+that)?[\s,:?!]*|fun fact[\s,:!]*)/i, "")
    .replace(/^./, (m) => m.toUpperCase());
}

export const sentences = (text) =>
  String(text || "").match(/[^.!?]+(?:[.!?]+["'”’)]*|$)\s*/g)?.map((x) => x.trim()).filter(Boolean) || [];

// ── find it ──────────────────────────────────────────────────────────────────
// Only ask for things the artwork really shows: prefer spots whose label names
// something in the picture's own description.
const VAGUE = /\b(amazing|our|variety|wonders?|life|world|story|journey|power|friends|secrets?|kinds|types|how|why|what|future|past|today|flying|high)\b/i;
const FILLER = new Set("the a an and or of in on at to for with our your its their this that big small mighty amazing animal life world living thing".split(" "));
const words = (t) => (String(t || "").toLowerCase().match(/[a-z]+/g) || [])
  .map((w) => w.replace(/ies$/, "y").replace(/([^s])s$/, "$1"))
  .filter((w) => w.length > 2 && !FILLER.has(w));

/** Indexes of up to three hotspots to look for. */
export function pickFinds(scene) {
  const spots = scene?.hotspots || [];
  const shown = new Set(words(`${scene?.image?.alt || ""} ${scene?.artPrompt || ""}`));
  const list = spots.map((h, i) => {
    const w = words(h.label);
    const seen = w.some((x) => shown.has(x));
    return { h, i, seen, score: (seen ? 0 : 20) + (VAGUE.test(h.label) ? 5 : 0) + w.length };
  }).filter((e) => Number.isFinite(e.h.x) && Number.isFinite(e.h.y))
    .sort((a, b) => a.score - b.score || a.i - b.i);
  const out = [];
  for (const { h, i, seen } of list) {
    if (out.length === 3 || (!seen && out.length >= 2)) break;
    if (out.every((j) => Math.hypot(h.x - spots[j].x, ((h.y - spots[j].y) * 9) / 16) > 12)) out.push(i);
  }
  return out;
}

// ── close-up crops ───────────────────────────────────────────────────────────
/** Style for a 16:9 picture inside a box of `ratio` (w/h), centred on a spot. */
export function cropStyle(x, y, ratio, zoom) {
  const clamp = (v, min) => Math.min(0, Math.max(min, v));
  const w = zoom * 100;
  const h = (w * ratio * 9) / 16;
  return {
    width: `${w}%`,
    left: `${clamp(50 - (x / 100) * w, 100 - w)}%`,
    top: `${clamp(50 - (y / 100) * h, 100 - h)}%`,
  };
}
export const SHAPES = [["lens", 1, 2.9], ["snap", 4 / 3, 2.5], ["band", 12 / 5, 1.75], ["arch", 4 / 5, 3.4]];

// ── stickers (device-local, like discovery progress) ─────────────────────────
const STICKERS = "wikido.stickers.v1";
export function readStickers() {
  try {
    const raw = JSON.parse(localStorage.getItem(STICKERS) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}
/** Everything the contents needs to draw it later is kept with the sticker. */
export function saveSticker(topicId, scene, spot) {
  const all = readStickers();
  const key = `${topicId}/${scene.id}`;
  if (all[key]) return false;
  all[key] = { title: scene.title, img: scene.image?.src || "", x: spot?.x ?? null, y: spot?.y ?? null };
  try { localStorage.setItem(STICKERS, JSON.stringify(all)); } catch { /* private mode: kept for this visit only */ }
  return true;
}
export const stickersOf = (topicId, all = readStickers()) =>
  Object.entries(all).filter(([k]) => k.startsWith(`${topicId}/`)).map(([key, s]) => ({ key, ...s }));
export const tiltOf = (key) => ([...String(key)].reduce((n, c) => n + c.charCodeAt(0) * 7, 0) % 17) - 8;

export function confetti(host, x, y, n = 28) {
  if (!host || typeof host.animate !== "function") return;
  const colours = ["#ffc94a", "#ff6f59", "#48c474", "#3fa0ea", "#f0669f", "#8f7cf5"];
  for (let i = 0; i < n; i++) {
    const d = document.createElement("i");
    d.className = "confetti";
    d.style.cssText = `left:${x}px;top:${y}px;background:${colours[i % 6]}`;
    host.append(d);
    const a = Math.random() * Math.PI * 2;
    const r = 70 + Math.random() * 130;
    d.animate([
      { transform: "none", opacity: 1 },
      { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r - 60}px) rotate(${r * 3}deg)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r + 90}px) rotate(${r * 5}deg)`, opacity: 0 },
    ], { duration: 1100, easing: "cubic-bezier(.2,.7,.4,1)", fill: "forwards" });
    setTimeout(() => d.remove(), 1200);
  }
}
