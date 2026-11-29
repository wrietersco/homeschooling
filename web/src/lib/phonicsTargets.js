// What "Spell a word" asks for: the starter sets, the picture shown for a word
// (the word itself is never written), and the rules for a parent's own list.
import { HEART_WORDS, WORDS } from "./phonicsData";

export const MAX_LIST_WORDS = 30;

// Default targets, easiest first.
export const STARTER_SETS = [
  { id: "cvc", name: "Short words", words: ["cat", "dog", "bed", "pig", "sun", "cup", "hat", "bus", "fox", "pin"] },
  { id: "digraphs", name: "Two letters, one sound", words: ["ship", "fish", "duck", "frog", "moon", "ring", "chin", "tree", "boat", "hand"] },
  { id: "magic-e", name: "Magic e", words: ["cake", "bike", "home", "kite", "bone", "nose", "five", "rose"] },
  { id: "heart", name: "Heart words", words: ["said", "was", "you", "friend", "some", "come", "love", "water"] },
];

const PICTURES = {
  bib: "🍼", cot: "🛌", cut: "✂️", dig: "⛏️", dot: "⚫", dug: "🕳️", fin: "🦈", sad: "😞",
  seed: "🌰", step: "🪜", son: "👦", sum: "➕", bake: "🧁",
  bad: "👎", bin: "🗑️", caught: "🤲", shed: "🛖", that: "👉",
  ant: "🐜", arm: "💪", baby: "👶", bag: "👜", ball: "⚽", bat: "🦇", bath: "🛁", bear: "🐻",
  bed: "🛏️", bee: "🐝", bell: "🔔", bike: "🚲", bird: "🐦", boat: "⛵", bone: "🦴", book: "📖", boot: "👢",
  box: "📦", boy: "👦", bread: "🍞", brush: "🖌️", bug: "🐛", bus: "🚌", cake: "🍰", can: "🥫", cap: "🧢",
  car: "🚗", cat: "🐱", chair: "🪑", chick: "🐤", chin: "🧔", clock: "🕒", cloud: "☁️", coat: "🧥",
  come: "👋", corn: "🌽", cow: "🐮", crab: "🦀", crown: "👑", cry: "😢", cup: "🥤", dad: "👨", dog: "🐶",
  doll: "🪆", door: "🚪", dress: "👗", drum: "🥁", duck: "🦆", egg: "🥚", eight: "8️⃣", eye: "👁️",
  fan: "🪭", fish: "🐟", five: "5️⃣", flag: "🚩", flower: "🌸", fly: "🪰", foot: "🦶", four: "4️⃣",
  fox: "🦊", friend: "🧑‍🤝‍🧑", frog: "🐸", gift: "🎁", girl: "👧", glass: "🥛", goat: "🐐",
  grape: "🍇", grass: "🌱", hand: "✋", hat: "🎩", heart: "❤️", hen: "🐔", hill: "⛰️",
  home: "🏠", horse: "🐴", house: "🏡", ice: "🧊", jam: "🍯", jet: "✈️", key: "🔑", king: "🤴",
  kite: "🪁", lamb: "🐑", lamp: "💡", leaf: "🍃", leg: "🦵", light: "🔦", lock: "🔒", log: "🪵",
  love: "🥰", mail: "✉️", man: "👨", map: "🗺️", milk: "🍼", mom: "👩", moon: "🌙", mouse: "🐭",
  mug: "☕", net: "🥅", night: "🌃", nose: "👃", nut: "🥜", one: "1️⃣", owl: "🦉", pan: "🍳", pen: "🖊️",
  phone: "📱", pie: "🥧", pig: "🐷", pin: "📌", pool: "🏊", pot: "🍲", queen: "👸", rain: "🌧️",
  rat: "🐀", ring: "💍", road: "🛣️", rock: "🪨", rose: "🌹", said: "💬", school: "🏫",
  sea: "🌊", seal: "🦭", sheep: "🐑", shell: "🐚", ship: "🚢", shirt: "👕", shoe: "👟", shop: "🏪",
  six: "6️⃣", sky: "🌤️", snail: "🐌", snake: "🐍", snow: "❄️", sock: "🧦", some: "🍪", spoon: "🥄",
  star: "⭐", stop: "🛑", sun: "☀️", ten: "🔟", tent: "⛺", three: "3️⃣", toe: "🦶", top: "🔝",
  train: "🚆", tree: "🌳", truck: "🚚", two: "2️⃣", was: "⏪", water: "💧", web: "🕸️", whale: "🐳",
  wheel: "🛞", window: "🪟", yarn: "🧶", you: "🫵", zoo: "🦁",
};

export const pictureFor = (word) => (Object.hasOwn(PICTURES, word) ? PICTURES[word] : "");

export const isTargetWord = (word) => word.length > 1 && (WORDS.has(word) || HEART_WORDS.has(word));

const cleanWord = (raw) => String(raw || "").trim().toLowerCase();

// Why a parent's entry can't be added ("" when it can).
export function targetProblem(raw, list = []) {
  const word = cleanWord(raw);
  if (!word) return "Type a word.";
  if (!isTargetWord(word)) return `"${word}" isn't in Sound Splash's word list yet.`;
  if (list.some((t) => t.word === word)) return `"${word}" is already on the list.`;
  if (list.length >= MAX_LIST_WORDS) return `A list holds up to ${MAX_LIST_WORDS} words.`;
  return "";
}

// A stored or edited list → clean targets: [{ word, picture }].
export function normalizeTargets(raw) {
  const out = [];
  for (const entry of Array.isArray(raw) ? raw : []) {
    const word = cleanWord(typeof entry === "string" ? entry : entry?.word);
    if (targetProblem(word, out)) continue;
    const picture = String(entry?.picture || "").trim().slice(0, 16) || pictureFor(word);
    out.push({ word, picture });
  }
  return out;
}

export const starterTargets = (setId) =>
  normalizeTargets((STARTER_SETS.find((s) => s.id === setId) ?? STARTER_SETS[0]).words);
