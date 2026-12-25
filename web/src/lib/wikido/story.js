// Story mode: a chapter of the book told picture by picture. Pure helpers —
// what is said, in what order, and where the camera looks.
import { bookPages, sentences } from "./book.js";
import { tripGroups } from "./trip.js";

// A "beat" is one thing said: a page's narration, then each of its spots.
// The story tells everything, the fact included.
const spotWords = (spot) => ({
  head: spot.info?.title || spot.label,
  body: [...(spot.info?.body || []), spot.info?.fact ? `Fun fact! ${spot.info.fact}` : ""].filter(Boolean).join(" "),
  audio: spot.audio || "",
});

function pictureBeats(pack, sceneId, n) {
  const scene = pack.scenes[sceneId];
  return [
    { sceneId, n, k: 0, spot: null, head: scene.title, body: scene.narration || "", audio: scene.audio || "" },
    ...(scene.hotspots || []).map((spot, i) => ({ sceneId, n, k: i + 1, spot, ...spotWords(spot) })),
  ];
}

export function storyBeats(pack) {
  return bookPages(pack).flatMap((sceneId, n) => pictureBeats(pack, sceneId, n));
}

/**
 * A globe world's story is a trip round the world: the Earth, then for each
 * place its pin (told on the globe: `globe: true`) and the pictures inside it.
 * → { beats, places: [{ spot, continent, image }] }; `place` indexes `places`.
 */
export function globeStory(pack) {
  const rootId = pack.rootSceneId;
  const hub = pack.scenes[rootId];
  const stops = tripGroups(hub, pack.id).flatMap((g) => g.spots.map((spot) => ({ spot, continent: g.name })))
    .filter(({ spot }) => pack.scenes[spot.childSceneId]);
  // every place keeps its own pictures for its own stop
  const seen = new Set([rootId, ...stops.map((s) => s.spot.childSceneId)]);
  const beats = [{ sceneId: rootId, n: 0, k: 0, place: -1, globe: true, spot: null, head: pack.title || hub.title, body: hub.narration || "", audio: hub.audio || "" }];
  const places = [];
  let n = 0;
  stops.forEach(({ spot, continent }, place) => {
    beats.push({ sceneId: rootId, n: ++n, k: 0, place, globe: true, spot, ...spotWords(spot) });
    seen.delete(spot.childSceneId);
    for (const sceneId of bookPages(pack, spot.childSceneId, seen)) {
      if (!pack.scenes[sceneId].image?.src) continue;
      n += 1;
      beats.push(...pictureBeats(pack, sceneId, n).map((b) => ({ ...b, place })));
    }
    places.push({ spot, continent, image: pack.scenes[spot.childSceneId].image?.src || "" });
  });
  return { beats, places };
}

// how close the story's camera comes to a place, and the zoom that leaves its
// pin showing when the child lands back on the globe
export const FLIGHT_ZOOM = { continent: 1.3, country: 3, city: 7, location: 10 };
export const LANDING_ZOOM = { continent: 1, country: 1.75, city: 2.7, location: 4 };

// a long sentence is shown a phrase at a time, so it never buries the picture
const LONG = 70;
function phrasesOf(sentence) {
  if (sentence.length <= LONG) return [sentence];
  return (sentence.match(/[^,:;]+[,:;]?/g) || [sentence])
    .reduce((out, piece) => {
      const last = out.at(-1);
      if (last !== undefined && (last + piece).length <= LONG) out[out.length - 1] = last + piece;
      else out.push(piece);
      return out;
    }, [])
    .map((p) => p.trim())
    .filter(Boolean);
}

/** The captions of a beat: its heading, then the text a phrase at a time. */
export const captionParts = (beat) => [beat.head, ...sentences(beat.body).flatMap(phrasesOf)].filter(Boolean);

/** Where a recording is at `fraction` of its length: which caption, which word. */
export function captionAt(parts, fraction) {
  const total = parts.join(" ").length || 1;
  let run = 0;
  let k = parts.findIndex((p) => (run += p.length + 1) / total > fraction);
  if (k < 0) k = parts.length - 1;
  const words = (parts[k] || "").split(/\s+/);
  const before = run - ((parts[k] || "").length + 1);
  const word = fraction >= 1 ? words.length : Math.floor((Math.max(0, fraction * total - before) / (parts[k]?.length || 1)) * words.length);
  return { k, word };
}

/** Reading time when there is no recording to follow (seconds). */
export const readingSeconds = (text) => Math.max(1.2, String(text || "").length / 14);

/** CSS transform that covers a W×H screen with a w×h picture, keeping (x%, y%) in view. */
export function camera({ x = 50, y = 50, zoom = 1, W, H, w = 1600, h = 900 }) {
  const s = Math.max(W / w, H / h) * zoom;
  const clamp = (v, min) => Math.min(0, Math.max(min, v));
  const left = clamp(W / 2 - (x / 100) * w * s, W - w * s);
  const top = clamp(H * 0.42 - (y / 100) * h * s, H - h * s);
  return `translate(${left}px,${top}px) scale(${s})`;
}

// ── the recording player ─────────────────────────────────────────────────────
// One audio element for the story. Phones only let an element play once it has
// been started by a tap, so the Story button primes it.
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
let element = null;
export function storyAudio() {
  element ||= new Audio();
  return element;
}
export function primeStoryAudio() {
  try {
    const a = storyAudio();
    a.src = SILENT;
    a.play()?.catch?.(() => {});
  } catch {
    /* no audio support: the captions still run */
  }
}
