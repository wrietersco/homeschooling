// A child's speller profile, computed from their attempt log (phonicsAttempts).
// For parents only — a child never sees a stage or a label. Pure.
//
// The unit of evidence is one TRY at one word: the log records every settled
// build, so records for the same word close together are grouped, half-built
// rows are skipped, and the first full build is read as the child's own
// spelling (help given later doesn't change it). Nothing is claimed below the
// evidence thresholds.
import { assessAttempt } from "./phonicsAttempt";
import { HEART_WORDS } from "./phonicsData";
import { isTargetWord } from "./phonicsTargets";

export const WINDOW_DAYS = 28;
export const MIN_TRIES = 8; // before a stage or patterns are claimed
export const MIN_PATTERN_WORDS = 2; // different words showing the same slip
const MIN_SOUND_SEEN = 3;
const MIN_TREND_TRIES = 5; // on each side of the comparison
const SESSION_GAP_MS = 10 * 60_000;
const DAY_MS = 86_400_000;

export const STAGES = {
  "pre-phonetic": {
    label: "Pre-phonetic",
    meaning: "Letters don't yet match many of the sounds in a word. Saying words slowly and hearing their first sounds helps most now.",
  },
  "semi-phonetic": {
    label: "Semi-phonetic",
    meaning: "Hears some sounds, often the consonants, and leaves others out. Every word still needs all its sounds, especially the vowel.",
  },
  phonetic: {
    label: "Phonetic",
    meaning: "Puts a letter down for nearly every sound, spelling words the way they hear them. This is real progress; spelling patterns come next.",
  },
  transitional: {
    label: "Transitional",
    meaning: "Gets many words right and is learning the patterns that don't follow sound alone, like vowel pairs and magic e.",
  },
  conventional: {
    label: "Conventional",
    meaning: "Spells most of the words practised correctly. Harder words and longer patterns will stretch them.",
  },
};

const millis = (at) => at?.toMillis?.() ?? (at instanceof Date ? at.getTime() : Number(at));

const SOUND_NAMES = {
  a: "short a", e: "short e", i: "short i", o: "short o", u: "short u",
  A: "long a", E: "long e", I: "long i", O: "long o", U: "long oo",
  ar: "ar", or: "or", er: "er", ow: "ow", oi: "oi", air: "air", ear: "ear",
};
export const soundName = (code) => SOUND_NAMES[code] ?? code;

// Records → one try per word per sitting, oldest first.
export function groupTries(records) {
  const rows = records
    .map((r) => ({ ...r, time: millis(r.at) }))
    .filter((r) => r.target && isTargetWord(r.target) && r.built && Number.isFinite(r.time))
    .sort((a, b) => a.time - b.time);
  const tries = [];
  const open = new Map(); // target → the try still being worked on
  for (const r of rows) {
    let t = open.get(r.target);
    if (!t || r.time - t.end > SESSION_GAP_MS || t.solved) {
      t = { target: r.target, start: r.time, end: r.time, records: [], solved: false };
      tries.push(t);
      open.set(r.target, t);
    }
    t.records.push(r);
    t.end = r.time;
    t.solved ||= r.built === r.target;
  }
  return tries.map(({ target, start, records: list, solved }) => {
    // A shorter start of the word, followed by more building, is just unfinished.
    const full = list.find((r, i) => i === list.length - 1 || !(target.startsWith(r.built) && r.built !== target));
    const helped = Math.max(0, ...list.map((r) => r.rung || 0));
    const assessment = assessAttempt(full.built, target);
    return {
      target,
      at: start,
      built: full.built,
      assessment,
      solved,
      helped,
      independent: assessment.kind === "correct" && (full.rung || 0) === 0,
    };
  });
}

const magicEMissed = ({ built, target }) => /[aeiou][^aeiou]e$/.test(target) && !built.endsWith("e");

// The slips one try shows: [{ key, label, from?, to? }].
function slipsOf({ assessment: a }) {
  switch (a.kind) {
    case "missing-vowel":
      return [{ key: "drops-vowels", label: "Leaves vowels out" }];
    case "b-d":
      return [{ key: "b-d", label: "Mixes up b and d" }];
    case "order":
      return [{ key: "order", label: "Puts letters in a different order" }];
    case "sound-alike":
      return [{ key: "by-sound", label: "Spells words the way they sound" }];
    case "wrong-vowel": {
      if (magicEMissed(a)) return [{ key: "magic-e", label: "Leaves off the magic e" }];
      return a.boxes
        .filter((b) => b.vowel && b.status === "wrong")
        .map((b) => {
          // ran for rain, bot for boat: one letter where the sound needs more.
          if (b.letters.length > b.got.length && "AEIOU".includes(b.sound)) {
            const label = "Writes one vowel where the word needs a vowel pair";
            return { key: "long-for-short", label, from: b.letters, to: b.got };
          }
          const team = b.letters.length > 1 ? ` (${b.letters})` : "";
          return {
            key: `vowel:${b.sound}>${b.got}`,
            label: `${soundName(b.sound)}${team} written as ${b.got}`,
            from: b.letters,
            to: b.got,
          };
        });
    }
    case "missing-letter":
      return [{ key: "drops-sounds", label: "Leaves a sound out" }];
    case "extra-letter":
      return [{ key: "extra-letters", label: "Adds extra letters" }];
    default:
      return [];
  }
}

function findPatterns(tries) {
  const found = new Map();
  for (const t of tries) {
    for (const slip of slipsOf(t)) {
      const p = found.get(slip.key) ?? { key: slip.key, label: slip.label, swaps: [], count: 0, examples: [], last: 0 };
      p.count += 1;
      if (slip.from && !p.swaps.some((s) => s.from === slip.from && s.to === slip.to)) {
        p.swaps.push({ from: slip.from, to: slip.to });
      }
      p.last = Math.max(p.last, t.at);
      if (!p.examples.some((x) => x.target === t.target && x.built === t.built)) {
        p.examples.push({ built: t.built, target: t.target });
      }
      found.set(slip.key, p);
    }
  }
  return [...found.values()]
    .filter((p) => new Set(p.examples.map((x) => x.target)).size >= MIN_PATTERN_WORDS)
    .sort((a, b) => b.count - a.count || b.last - a.last || a.key.localeCompare(b.key));
}

function share(list, test) {
  return list.length ? list.filter(test).length / list.length : 0;
}
const coverage = (tries) => {
  const boxes = tries.reduce((n, t) => n + t.assessment.boxes.length, 0);
  return boxes ? tries.reduce((n, t) => n + t.assessment.rightSounds, 0) / boxes : 0;
};

function stageOf(tries) {
  if (share(tries, (t) => t.assessment.kind === "correct") >= 0.8) return "conventional";
  if (coverage(tries) < 0.34) return "pre-phonetic";
  if (share(tries, (t) => t.assessment.boxes.some((b) => b.status === "missing")) >= 0.4) return "semi-phonetic";
  return share(tries, (t) => t.assessment.kind === "correct") >= 0.4 ? "transitional" : "phonetic";
}

// Heart words: mastered after the last two tries were right without help.
function heartWords(tries) {
  const byWord = new Map();
  for (const t of tries) {
    if (HEART_WORDS.has(t.target)) byWord.set(t.target, [...(byWord.get(t.target) ?? []), t]);
  }
  const mastered = [];
  const tricky = [];
  for (const [word, list] of byWord) {
    const recent = list.slice(-2);
    if (recent.length === 2 && recent.every((t) => t.independent)) mastered.push(word);
    else if (!list[list.length - 1].independent) tricky.push(word);
  }
  return { mastered: mastered.sort(), tricky: tricky.sort() };
}

function soundStrength(tries) {
  const seen = new Map();
  for (const t of tries) {
    // Heart words are learnt whole; they don't show which sounds are secure.
    if (t.assessment.heart) continue;
    for (const b of t.assessment.boxes) {
      const s = seen.get(b.sound) ?? { sound: b.sound, name: soundName(b.sound), seen: 0, right: 0 };
      s.seen += 1;
      s.right += b.status === "right" ? 1 : 0;
      seen.set(b.sound, s);
    }
  }
  const enough = [...seen.values()].filter((s) => s.seen >= MIN_SOUND_SEEN);
  const rate = (s) => s.right / s.seen;
  return {
    secure: enough.filter((s) => rate(s) >= 0.8).sort((a, b) => b.seen - a.seen || a.sound.localeCompare(b.sound)),
    shaky: enough.filter((s) => rate(s) <= 0.5).sort((a, b) => rate(a) - rate(b) || b.seen - a.seen),
  };
}

// Weekly sound accuracy over the window (oldest first), and the last week
// against the weeks before it.
function trendOf(tries, now) {
  const weeks = [3, 2, 1, 0].map((ago) => {
    const list = tries.filter((t) => Math.min(3, Math.floor((now - t.at) / (7 * DAY_MS))) === ago);
    return { weeksAgo: ago, tries: list.length, sounds: list.length ? coverage(list) : null };
  });
  const latest = tries.filter((t) => now - t.at < 7 * DAY_MS);
  const before = tries.filter((t) => now - t.at >= 7 * DAY_MS);
  if (latest.length < MIN_TREND_TRIES || before.length < MIN_TREND_TRIES) return { direction: "unknown", weeks };
  const change = coverage(latest) - coverage(before);
  const direction = change >= 0.08 ? "improving" : change <= -0.08 ? "slipping" : "steady";
  return { direction, weeks, now: coverage(latest), before: coverage(before) };
}

// The profile of ONE child's records over the last four weeks.
export function buildProfile(records, { now = Date.now() } = {}) {
  const tries = groupTries(records).filter((t) => now - t.at < WINDOW_DAYS * DAY_MS && t.at <= now + DAY_MS);
  const enough = tries.length >= MIN_TRIES;
  const stage = enough ? stageOf(tries) : null;
  return {
    enough,
    tries,
    triesCount: tries.length,
    correctCount: tries.filter((t) => t.assessment.kind === "correct").length,
    needed: Math.max(0, MIN_TRIES - tries.length),
    stage: stage ? { id: stage, ...STAGES[stage] } : null,
    patterns: enough ? findPatterns(tries) : [],
    heart: heartWords(tries),
    sounds: enough ? soundStrength(tries) : { secure: [], shaky: [] },
    trend: trendOf(tries, now),
  };
}
