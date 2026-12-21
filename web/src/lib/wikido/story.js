// Story mode: a chapter of the book told picture by picture. Pure helpers —
// what is said, in what order, and where the camera looks.
import { bookPages, sentences } from "./book.js";

// A "beat" is one thing said: a page's narration, then each of its spots.
// The story tells everything, the fact included.
export function storyBeats(pack) {
  return bookPages(pack).flatMap((sceneId, n) => {
    const scene = pack.scenes[sceneId];
    return [
      { sceneId, n, k: 0, spot: null, head: scene.title, body: scene.narration || "", audio: scene.audio || "" },
      ...(scene.hotspots || []).map((spot, i) => ({
        sceneId,
        n,
        k: i + 1,
        spot,
        head: spot.info?.title || spot.label,
        body: [...(spot.info?.body || []), spot.info?.fact ? `Fun fact! ${spot.info.fact}` : ""].filter(Boolean).join(" "),
        audio: spot.audio || "",
      })),
    ];
  });
}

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
