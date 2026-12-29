// Turns content/demo-family into database documents, a voiceover manifest and
// SOURCES.md, and checks them. Pure apart from reading the two JSON files.
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { contentKindForType, isContentEmpty, looksLikeComputationProblem } from "../agents/activityContent.js";
import * as content from "../../content/demo-family/index.mjs";

export { content };
export const FAMILY_ID = "demo-family";
export const CHILD_ID = "demo-child";
export const CURRICULUM_ID = "demo-curriculum";
export const CONTENT_DIR = new URL("../../content/demo-family/", import.meta.url);

const readJson = (name, fallback) => {
  const url = new URL(name, CONTENT_DIR);
  return existsSync(url) ? JSON.parse(readFileSync(url, "utf8")) : fallback;
};
export const loadQuran = () => readJson("quran.json", { verses: {} });
// Texts whose synthetic voice taught the wrong sound: they stay without a
// recording (no speaker button) until a person records them.
export const loadSilent = () => readJson("silent.json", []);
export const loadAudio = () => {
  const audio = readJson("audio.json", {});
  for (const { id } of loadSilent()) delete audio[id];
  return audio;
};

// ── Qur'an ───────────────────────────────────────────────────────────────────
const pad3 = (n) => String(n).padStart(3, "0");
export const verseAudioUrl = (s, a) => `https://everyayah.com/data/Alafasy_128kbps/${pad3(s)}${pad3(a)}.mp3`;
export const wordAudioUrl = (s, a, w) => `https://audio.qurancdn.com/wbw/${pad3(s)}_${pad3(a)}_${pad3(w)}.mp3`;

// The source puts the Bismillah in front of verse 1 of every surah but
// Al-Fatihah and At-Tawbah. The word recordings of that verse do not include it,
// so those four words borrow the recordings of 1:1 and the count restarts.
export function buildVerse(key, source) {
  const [surah, ayah] = key.split(":").map(Number);
  const tokens = source.arabic.split(/\s+/).filter(Boolean);
  const translit = String(source.transliteration || "").split(/\s+/).filter(Boolean);
  const lead = ayah === 1 && surah !== 1 && surah !== 9 ? 4 : 0;
  const glosses = [...(lead ? content.BISMILLAH_WORDS : []), ...(content.WORDS[key] || [])];
  return {
    surah,
    ayah,
    arabic: source.arabic,
    transliteration: source.transliteration || "",
    translation: `${content.MEANING_LABEL}: ${content.MEANINGS[key]}`,
    audioUrl: verseAudioUrl(surah, ayah),
    words: tokens.map((arabic, i) => ({
      arabic,
      transliteration: !lead && translit.length === tokens.length ? translit[i] : "",
      en: glosses[i] || "",
      audioUrl: i < lead ? wordAudioUrl(1, 1, i + 1) : wordAudioUrl(surah, ayah, i - lead + 1),
    })),
  };
}

export const RECITER = "Mishary Alafasy";

// An Arabic tile taken from the Qur'an: the text comes from the source and the
// sound from the reciter, never from a synthetic voice.
export function quranTile({ quranWord, ...item }, quran) {
  const [surah, ayah, word] = quranWord.split(":").map(Number);
  const source = quran.verses[`${surah}:${ayah}`];
  if (!source) throw new Error(`Verse ${surah}:${ayah} is missing from quran.json (run --fetch-quran)`);
  const w = buildVerse(`${surah}:${ayah}`, source).words[word - 1];
  return { ...item, text: w.arabic, transliteration: w.transliteration, recitation: w.audioUrl };
}

function contentWithQuran(c, quran) {
  if (c.kind === "qaida_exercise") {
    return { ...c, exercises: c.exercises.map((ex) => ({ ...ex, items: ex.items.map((it) => (it.quranWord ? quranTile(it, quran) : { ...it })) })) };
  }
  if (c.kind !== "quran_reading") return structuredClone(c);
  return {
    ...c,
    quran: {
      ...c.quran,
      textSource: "alquran.cloud",
      verses: c.quran.verses.map((key) => {
        if (!quran.verses[key]) throw new Error(`Verse ${key} is missing from quran.json (run --fetch-quran)`);
        return buildVerse(key, quran.verses[key]);
      }),
    },
  };
}

// ── Voiceovers ───────────────────────────────────────────────────────────────
export const MAX_KEY_BYTES = 1400; // Firestore field names stop at 1500 bytes
export const NARRATOR = "Sulafat"; // Google describes it as warm; used for all English
export const ARABIC_VOICE = "Iapetus"; // described as clear; used for all Arabic teaching words
export const TTS_MODEL = "gemini-3.8-flash-tts";
export const CHECK_MODEL = "gemini-3.8-flash"; // listens back to the Arabic clips

// Must match web/src/lib/ttsOverrides.js and ActivityContent.vue.
export const overrideKey = (text, lang = "en") => `${lang}|${String(text || "").normalize("NFC").trim()}`;
export const splitSentences = (t) => (t.match(/[^.!?؟۔]+[.!?؟۔]*/g) || [t]).map((s) => s.trim()).filter(Boolean);

// What the voice should say for a text on screen.
export function spokenText(text) {
  return String(text)
    .replace(/\s*ﷺ/g, ", peace and blessings be upon him,")
    .replace(/,([.,!?:;’'”])/g, "$1")
    .replace(/^\s*(\d+)\n\s*([+-])\s*(\d+)\n—+\s*$/, (_, a, op, b) => `${a} ${op} ${b} = ?`)
    .replace(/(\d) \+ (\d)/g, "$1 plus $2")
    .replace(/(\d) - (\d)/g, "$1 minus $2")
    .replace(/(\d) ÷ (\d)/g, "$1 divided by $2")
    .replace(/= \?/g, "equals what?")
    .replace(/^• /gm, "")
    .replace(/[“”]/g, "")
    .replace(/\n+/g, "\n")
    .trim();
}

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
  "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const inWords = (n) => (n < 20 ? ONES[n] : n === 100 ? "one hundred" : TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ""));

// A maths question the way a parent would read it out: words, no signs.
export function spokenSum(question) {
  const column = /^\s*(\d+)\n\s*([+-])\s*(\d+)\n—+\s*$/.exec(question);
  const text = column ? `${column[1]} ${column[2]} ${column[3]} = ?` : question;
  return spokenText(text
    .replace(/\s*= \?/g, ".")
    .replace(/ \+ /g, " add ")
    .replace(/ - /g, " take away ")
    .replace(/ ÷ /g, " shared by ")
    .replace(/\d+/g, (n) => inWords(Number(n))))
    .replace(/(^|[.?!] )([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
}

export function buildManifest(activities) {
  const clips = new Map();
  const record = (text, kind, voice = NARRATOR, lang = "en", speak = spokenText(text)) => {
    const id = createHash("sha1").update(`${voice}|${speak}`).digest("hex").slice(0, 16);
    if (!clips.has(id)) clips.set(id, { id, lang, kind, voice, speak, targets: [] });
    return clips.get(id);
  };
  const join = (parts) => {
    if (parts.length === 1) return parts[0];
    const id = createHash("sha1").update(parts.map((p) => p.id).join("+")).digest("hex").slice(0, 16);
    if (!clips.has(id)) clips.set(id, { id, lang: "en", kind: parts[0].kind, voice: parts[0].voice, composeFrom: parts.flatMap((p) => p.composeFrom || [p.id]), targets: [] });
    return clips.get(id);
  };
  const skipped = [];
  for (const a of activities) {
    const show = (clip, text) => {
      const key = overrideKey(text);
      if (Buffer.byteLength(key) > MAX_KEY_BYTES) { skipped.push(`${a.id}: ${key.slice(0, 60)}…`); return clip; }
      if (!clip.targets.some((t) => t.activityId === a.id && t.key === key)) clip.targets.push({ activityId: a.id, field: "audioOverrides", key });
      return clip;
    };
    const say = (text, kind) => show(record(text, kind), text);
    for (const field of ["parentInstructions", "exampleWalkthrough"]) {
      record(a[field], "instructional").targets.push({ activityId: a.id, field: "narration", key: field });
    }
    const c = a.content;
    // Short texts with their own speaker button, shown only when a clip exists.
    const also = (...texts) => texts.filter(Boolean).forEach((t) => say(t, "instructional"));
    also(c.instructions, c.dialogue?.scenario, c.worksheet?.goal);
    also(...(c.story?.comprehension || []));
    also(...(c.worksheet?.steps || []).map((s) => s.detail), ...(c.worksheet?.checks || []));
    also(...(c.exercises || []).map((e) => e.instruction));
    also(...(c.quran?.verses || []).map((v) => v.translation)); // our English meanings, never the verse
    for (const p of c.problems || []) {
      if (p.hint) show(record(p.hint, "instructional", NARRATOR, "en", spokenSum(p.hint)), p.hint);
    }
    if (c.kind === "story") {
      const paragraphs = c.story.paragraphs.map((p) => {
        // Sentences are recorded once; paragraph and story are stitched from them.
        const parts = splitSentences(p).map((s) => say(s, "story"));
        return show(join(parts), p);
      });
      show(join(paragraphs), c.story.paragraphs.join(" "));
      c.story.vocab.forEach((v) => say(v.word, "vocab"));
    } else if (c.kind === "tips") {
      const { story, discussionQuestions, tips, watchFor, encourage } = c.tips;
      const parts = story.paragraphs.map((p) => say(p, "story"));
      parts.push(record(story.moral, "story"));
      show(join(parts), [...story.paragraphs, story.moral].join(" "));
      [...discussionQuestions, ...tips, ...watchFor, ...encourage].forEach((t) => say(t, "tips"));
    } else if (c.kind === "problems") {
      c.problems.forEach((p) => show(record(p.question, "instructional", NARRATOR, "en", spokenSum(p.question)), p.question));
    } else if (c.kind === "steps") {
      c.worksheet.steps.forEach((s) => say(s.instruction, "instructional"));
    } else if (c.kind === "dialogue") {
      c.dialogue.turns.forEach((t) => say(t.text, "dialogue"));
    } else if (c.kind === "qaida_exercise") {
      for (const ex of c.exercises) for (const it of ex.items) {
        if (!it.say) continue; // Qur'an words keep the reciter
        const clip = record(it.say, "qaida", ARABIC_VOICE, "ar");
        const key = overrideKey(it.text, ex.lang);
        if (!clip.targets.some((t) => t.activityId === a.id && t.key === key)) clip.targets.push({ activityId: a.id, field: "audioOverrides", key });
      }
    }
  }
  return { clips: [...clips.values()], skipped };
}

// Gemini TTS through the Batch API, USD per million tokens.
// https://ai.google.dev/gemini-api/docs/pricing (read 29 December 2026)
export const PRICING_URL = "https://ai.google.dev/gemini-api/docs/pricing";
export const BATCH_PRICES = {
  "gemini-3.8-flash-tts": { until2026: { input: 0.25, output: 4.5 }, from2027: { input: 0.5, output: 9 } },
  "gemini-3.8-flash-lite-tts": { until2026: { input: 0.25, output: 3 }, from2027: { input: 0.5, output: 6 } },
};

// About 15 characters a second of speech (short Arabic items take at least a
// second), 25 audio tokens a second.
function ttsCost(clips) {
  const recorded = clips.filter((c) => c.speak);
  const characters = recorded.reduce((n, c) => n + c.speak.length, 0);
  const inputTokens = Math.ceil(characters / 4) + recorded.length * 40; // style note per clip
  const audioSeconds = Math.round(recorded.reduce((n, c) => n + Math.max(c.lang === "ar" ? 1.5 : 1, c.speak.length / 15), 0));
  const outputTokens = audioSeconds * 25;
  const usd = {};
  for (const [model, periods] of Object.entries(BATCH_PRICES)) {
    usd[model] = Object.fromEntries(Object.entries(periods).map(([k, r]) => [k, +((inputTokens * r.input + outputTokens * r.output) / 1e6).toFixed(4)]));
  }
  return { clips: recorded.length, stitched: clips.length - recorded.length, characters, audioSeconds, inputTokens, outputTokens, usd };
}

// Listening back to the Arabic clips: 32 audio tokens a second in, a short line
// out (with room for the model's thinking), at Batch API prices.
export const CHECK_PRICES = { until2026: { input: 0.375, output: 1.875 }, from2027: { input: 0.75, output: 3.75 } };
function checkCost({ clips, audioSeconds }) {
  const inputTokens = audioSeconds * 32 + clips * 60;
  const outputTokens = clips * 300;
  return Object.fromEntries(Object.entries(CHECK_PRICES).map(([k, r]) => [k, +((inputTokens * r.input + outputTokens * r.output) / 1e6).toFixed(4)]));
}

export function estimateCost(clips) {
  const all = ttsCost(clips);
  const english = ttsCost(clips.filter((c) => c.lang !== "ar"));
  const arabic = ttsCost(clips.filter((c) => c.lang === "ar"));
  const arabicCheck = checkCost(arabic);
  const total = Object.fromEntries(Object.keys(CHECK_PRICES).map((k) => [k, +(all.usd[TTS_MODEL][k] + arabicCheck[k]).toFixed(3)]));
  return { ...all, english, arabic, arabicCheck, total };
}

// ── Checking what came back ──────────────────────────────────────────────────
function loudness(pcm, from, to) {
  let sum = 0, n = 0;
  for (let i = from; i + 1 < to; i += 2) { sum += pcm.readInt16LE(i) ** 2; n++; }
  return n ? Math.sqrt(sum / n) : 0;
}

// "" when a recording (16-bit mono) sounds right for its text, else what is wrong.
export function checkClip(pcm, sampleRate, clip) {
  if (!pcm?.length || loudness(pcm, 0, pcm.length) < 100) return "empty or silent";
  const seconds = pcm.length / 2 / sampleRate;
  const [min, max] = clip.lang === "ar"
    ? [0.25, 3 + clip.speak.length / 5]
    : [clip.speak.length / 26, clip.speak.length / 6 + 3];
  if (seconds < min) return `too short (${seconds.toFixed(1)}s), probably cut off`;
  if (seconds > max) return `too long (${seconds.toFixed(1)}s)`;
  const tail = loudness(pcm, pcm.length - Math.floor(sampleRate * 0.04) * 2, pcm.length);
  if (tail > 1500) return "ends loudly, may be cut off";
  return "";
}

const tidyArabic = (s) => String(s).normalize("NFC").replace(/[\u0640\u0652.،!؟"'«»\s]/g, "");
const bare = (s) => tidyArabic(s).replace(/[\u064B-\u0651\u0670]/g, "");

// How a transcription differs from the vowelled text that was sent.
export function compareArabic(wanted, heard) {
  if (tidyArabic(wanted) === tidyArabic(heard)) return "";
  return bare(wanted) === bare(heard) ? "vowels differ or are missing" : "different words";
}

// What the database gets: no voice scripts or check sums.
function published(c) {
  const out = structuredClone(c);
  for (const ex of out.exercises || []) ex.items = ex.items.map(({ say, recitation, ...item }) => item);
  for (const p of out.problems || []) delete p.check;
  return out;
}

export function recitations(activities) {
  return activities.flatMap((a) => (a.content.exercises || []).flatMap((ex) => ex.items.filter((it) => it.recitation)
    .map((it) => ({ activityId: a.id, key: overrideKey(it.text, ex.lang), url: it.recitation }))));
}

// ── Documents ────────────────────────────────────────────────────────────────
const at = (date, minutes = 0) => new Date(Date.parse(`${date}T09:00:00Z`) + minutes * 60000);
const START = "2026-01-01";

export function buildDocuments({ quran = loadQuran(), audio = loadAudio() } = {}) {
  const root = `families/${FAMILY_ID}`;
  const docs = [];
  const put = (path, data) => docs.push({ path: path ? `${root}/${path}` : root, data });
  const activities = content.ACTIVITIES.map((a, i) => {
    const day = content.BLOCKS.find((b) => b.activityId === a.id)?.date;
    return { ...a, complexityRank: content.WEEK.indexOf(day) + 1, content: contentWithQuran(a.content, quran), order: i };
  });
  const manifest = buildManifest(activities);

  put("", { ...content.FAMILY, createdAt: at(START), updatedAt: at(START) });
  put("profile/family", { ...content.PROFILE, updatedAt: at(START), updatedBy: "demo" });
  put("meta/app", { seeded: true, demo: true, timezone: "Europe/London", createdAt: at(START) });
  content.GUARDIANS.forEach(({ id, ...g }, i) => put(`guardians/${id}`, { ...g, createdAt: at(START, i) }));
  content.CHILDREN.forEach(({ id, ...c }, i) => put(`children/${id}`, { ...c, createdAt: at(START, i) }));
  content.SKILLS.forEach(({ id, ...s }, i) => {
    put(`skills/${id}`, { ...s, source: "manual", createdAt: at(START, i) });
    put(`children/${CHILD_ID}/skills/${id}`, { name: s.name, category: s.category, bound: true, addedAt: at(START, i) });
  });

  put(`curriculum/${CURRICULUM_ID}`, {
    ...content.CURRICULUM_DOC,
    guidingLightSnapshot: content.PROFILE.guidingLight,
    subjectCount: content.SUBJECT_DOCS.length,
    createdAt: at(START),
    createdBy: "demo",
  });
  content.SUBJECT_DOCS.forEach(({ id, ...s }, i) => {
    put(`curriculum/${CURRICULUM_ID}/subjects/${id}`, { ...s, createdAt: at(START, i) });
    put(`subjectPlans/${id}`, {
      subjectId: id,
      subjectName: s.name,
      planVersion: 1,
      coverage: s.contentOutline,
      activities: content.BLOCKS.map((b) => activities.find((a) => a.id === b.activityId))
        .filter((a) => a?.subjectId === id)
        .map((a) => ({ activityId: a.id, title: a.title, rank: a.complexityRank, objective: a.content.instructions, buildsOn: "", keyContent: "" })),
      generatedAt: at(START),
    });
  });

  for (const { id, sources, order, ...a } of activities) {
    const overrides = {};
    const narration = {};
    for (const clip of manifest.clips) {
      const saved = audio[clip.id];
      if (!saved) continue;
      for (const t of clip.targets) {
        if (t.activityId !== id) continue;
        (t.field === "narration" ? narration : overrides)[t.key] = saved;
      }
    }
    for (const r of recitations(activities)) {
      if (r.activityId === id) overrides[r.key] = { url: r.url, provider: "recitation", model: "", voiceName: RECITER };
    }
    put(`activities/${id}`, {
      ...a,
      content: published(a.content),
      audioOverrides: overrides,
      ...(Object.keys(narration).length ? { narration } : {}),
      contentGeneratedAt: at(START),
      createdAt: at(START, order),
      createdBy: "demo",
    });
  }

  for (const date of content.WEEK.slice(0, 5)) put(`calendarDays/${date}`, { date, createdAt: at(date) });
  content.BLOCKS.forEach(({ date, id, activityId, scheduledTime, status }, i) => {
    const a = activities.find((x) => x.id === activityId) || {};
    put(`calendarDays/${date}/blocks/${id}`, {
      activityId,
      activityTitle: a.title || "",
      subject: a.subject || "",
      subjectId: a.subjectId || "",
      type: a.type || "",
      complexityRank: a.complexityRank || 1,
      coopMode: false,
      targetChildren: [CHILD_ID],
      durationMinutes: a.durationMinutes || 0,
      scheduledTime,
      notes: "",
      status,
      createdBy: "demo",
      createdAt: at(date, i),
    });
  });

  content.SCORES.forEach(({ id, date, ...s }) => put(`scores/${id}`, {
    ...s, childId: CHILD_ID, coopMode: false, drivingChildId: null, sharedSuccess: false, scoredBy: "demo", scoredAt: at(date, 180),
  }));
  content.OBSERVATIONS.forEach(({ id, date, ...o }) => put(`observations/${id}`, { ...o, childId: CHILD_ID, authorUid: "demo", createdAt: at(date, 240) }));

  return { docs, activities, manifest };
}

// ── Checks ───────────────────────────────────────────────────────────────────
const ALLOWED_PREFIX = /^families\/demo-family($|\/(profile|meta|guardians|children|skills|curriculum|subjectPlans|activities|calendarDays|scores|observations)\/)/;
const REF = /^(quran:\d+:\d+(-\d+)?|(bukhari|muslim):\d+|sirah:ibn-hisham|alquran:quran-uthmani|audio:(everyayah|qurancdn)|web:(sciencelearn|nhs-handwashing)|wiktionary|own)$/;

function walk(value, visit, key = "") {
  visit(value, key);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    for (const [k, v] of Object.entries(value)) walk(v, visit, k);
  }
}

// The sum behind a maths question must be written in it and give its answer.
export const WEEK_MIX = {
  "demo-quran": 5, "demo-maths": 4, "demo-english": 4, "demo-arabic": 3,
  "demo-seerah": 3, "demo-science": 2, "demo-sahabah": 2, "demo-story": 1,
};

// The sum behind a maths question must be written in it and give its answer.
export function checkAnswer({ question, answer, check }) {
  // Counting on round a clock face, "clock:11>1".
  const clock = /^clock:(\d+)>(\d+)$/.exec(check || "");
  if (clock) {
    const [, from, to] = clock;
    const hours = (+to - +from + 12) % 12;
    if (Number(String(answer).match(/\d+/)?.[0]) !== hours) return `answer should be ${hours}`;
    return new RegExp(`\\b${from}\\b.*\\b${to}\\b`).test(question) ? "" : "the question does not show its hours";
  }
  const sum = /^(\d+)([+\-/])(\d+)$/.exec(check || "");
  if (!sum) return "no sum to check";
  const [, a, op, b] = sum;
  const value = op === "+" ? +a + +b : op === "-" ? +a - +b : +a / +b;
  if (Number(String(answer).match(/\d+/)?.[0]) !== value) return `answer should be ${value}`;
  const sign = op === "/" ? "÷" : op === "+" ? "\\+" : "-";
  if (!new RegExp(`(^|\\D)${a}\\s*${sign}\\s*${b}(\\D|$)`).test(question)) return "the question does not show its sum";
  return "";
}

export function validate({ docs, activities, manifest }) {
  const errors = [];
  const fail = (msg) => errors.push(msg);
  const ids = new Set();
  for (const { path, data } of docs) {
    if (!ALLOWED_PREFIX.test(path)) fail(`path outside the demo family: ${path}`);
    if (ids.has(path)) fail(`duplicate document: ${path}`);
    ids.add(path);
    walk(data, (v, k) => {
      if (v === undefined) fail(`${path}: undefined value at ${k}`);
      if (/^(email|phone|uid|ownerUid|members|image|imageUrl|imageSubject|imagePrompt|billing|subscription)$/i.test(k)) fail(`${path}: field "${k}" is not allowed`);
      if (typeof v === "string") {
        // Verses, meanings and audio addresses are checked separately.
        if (/[\w.+-]+@[\w-]+\.\w+/.test(v) || (!v.startsWith("http") && /\+?\d[\d ]{8,}\d/.test(v))) fail(`${path}: looks like contact details: ${v.slice(0, 60)}`);
        if (/\b(Muhammad|[Tt]he Prophet|our Prophet)\b(?! ﷺ)/.test(v)) fail(`${path}: "${k}" names the Prophet without ﷺ: ${v.slice(0, 80)}`);
      }
    });
  }

  const byId = new Map(activities.map((a) => [a.id, a]));
  for (const a of activities) {
    for (const f of ["id", "title", "type", "subjectId", "subject", "durationMinutes", "parentInstructions", "exampleWalkthrough", "content"]) {
      if (!a[f]) fail(`${a.id}: missing ${f}`);
    }
    for (const part of ["Get ready:", "Say:", "Ask:", "bored or stuck:"]) if (!a.parentInstructions.includes(part)) fail(`${a.id}: parent instructions lack "${part}"`);
    if (a.content.kind !== contentKindForType(a.type)) fail(`${a.id}: content kind ${a.content.kind} does not fit type ${a.type}`);
    if (isContentEmpty(a.content)) fail(`${a.id}: empty content`);
    walk(a.content, (v, k) => { if (v === "" && k !== "detail" && k !== "transliteration") fail(`${a.id}: empty "${k}"`); });
    if (!content.SUBJECT_DOCS.some((s) => s.id === a.subjectId)) fail(`${a.id}: unknown subject`);
    if (!a.sources?.length) fail(`${a.id}: no sources`);
    for (const s of a.sources || []) for (const r of s.refs) if (!REF.test(r)) fail(`${a.id}: bad reference ${r}`);
    for (const p of a.content.problems || []) {
      if (!looksLikeComputationProblem(p.question)) fail(`${a.id}: not a calculation: ${p.question}`);
      const wrong = checkAnswer(p);
      if (wrong) fail(`${a.id}: ${wrong}: ${p.question}`);
    }
    for (const ex of a.content.exercises || []) for (const it of ex.items) {
      if (!it.recitation && !/[\u064B-\u0651]/.test(it.say || "")) fail(`${a.id}: Arabic "${it.text}" is sent without vowels`);
    }
    for (const p of a.content.story?.paragraphs || []) {
      if (splitSentences(p).some((s) => !/^[A-Z]/.test(s))) fail(`${a.id}: a sentence splits badly in: ${p.slice(0, 60)}`);
    }
    const passage = (a.content.story?.paragraphs || []).join(" ").toLowerCase();
    for (const v of a.content.story?.vocab || []) {
      if (!passage.includes(v.word.toLowerCase())) fail(`${a.id}: the word "${v.word}" is not in its story`);
    }
    for (const v of a.content.quran?.verses || []) {
      const expected = (content.WORDS[`${v.surah}:${v.ayah}`]?.length || 0) + (v.ayah === 1 && v.surah !== 1 ? 4 : 0);
      if (v.words.length !== expected) fail(`${a.id}: ${v.surah}:${v.ayah} has ${v.words.length} words but ${expected} meanings`);
      if (!content.MEANINGS[`${v.surah}:${v.ayah}`]) fail(`${a.id}: no meaning for ${v.surah}:${v.ayah}`);
    }
  }

  const used = new Set();
  for (const b of content.BLOCKS) {
    if (!byId.has(b.activityId)) fail(`block ${b.id}: unknown activity ${b.activityId}`);
    if (!content.WEEK.includes(b.date)) fail(`block ${b.id}: date outside the template week`);
    used.add(b.activityId);
  }
  for (const id of byId.keys()) if (!used.has(id)) fail(`${id}: not on the calendar`);
  for (const date of content.WEEK.slice(0, 5)) {
    const day = content.BLOCKS.filter((b) => b.date === date);
    const expected = date === content.WEEK[4] ? 4 : 5;
    if (day.length !== expected) fail(`${date}: expected ${expected} blocks, found ${day.length}`);
    let end = "";
    for (const b of day) {
      const [h, m] = b.scheduledTime.split(":").map(Number);
      const start = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
      if (start < end) fail(`${date}: ${b.id} overlaps the block before it`);
      const total = h * 60 + m + (byId.get(b.activityId)?.durationMinutes || 0);
      end = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
    }
  }
  for (const r of [...content.SCORES, ...content.OBSERVATIONS]) if (!byId.has(r.activityId)) fail(`${r.id}: unknown activity`);
  for (const s of content.SUBJECT_DOCS) if (s.weekPlan.length !== 12 || s.weekPlan.some((w, i) => w.week !== i + 1)) fail(`${s.id}: the plan is not twelve weeks`);
  const mix = {};
  for (const a of activities) mix[a.subjectId] = (mix[a.subjectId] || 0) + 1;
  for (const [id, n] of Object.entries(WEEK_MIX)) if (mix[id] !== n) fail(`${id}: ${mix[id] || 0} activities this week, expected ${n}`);
  if (content.SUBJECT_DOCS.length !== 8) fail("there should be eight subjects");
  for (const s of content.SUBJECT_DOCS) if (!s.macroGoals?.length || !s.competencies?.length) fail(`${s.id}: goals or competencies missing`);
  for (const c of manifest.clips) {
    // The Prophet symbol (U+FDFA) is read out in English, so none should be left.
    if (c.lang === "en" && /[\u0600-\u06FF\uFDFA]/.test(c.speak || "")) fail(`clip ${c.id}: Arabic text in an English clip`);
    if (c.lang === "ar" && /[A-Za-z]/.test(c.speak || "")) fail(`clip ${c.id}: English text in an Arabic clip`);
    for (const part of c.composeFrom || []) if (!manifest.clips.some((x) => x.id === part && x.speak)) fail(`clip ${c.id}: cannot be stitched`);
  }
  return errors;
}

// ── SOURCES.md ───────────────────────────────────────────────────────────────
function refLink(ref) {
  const [kind, a, b] = ref.split(":");
  if (kind === "quran") return `[Qur'an ${a}:${b}](https://quran.com/${a}/${b})`;
  if (kind === "bukhari") return `[Sahih al-Bukhari ${a}](https://sunnah.com/bukhari:${a})`;
  if (kind === "muslim") return `[Sahih Muslim ${a}](https://sunnah.com/muslim:${a})`;
  if (kind === "sirah") return "[Ibn Hisham, The Life of the Prophet (sirah report)](https://islam.wiki/books/sirat-ibn-hisham)";
  if (kind === "alquran") return "[AlQuran.Cloud, quran-uthmani](https://api.alquran.cloud/v1/quran/quran-uthmani)";
  if (kind === "audio") return a === "everyayah" ? "[EveryAyah, Alafasy](https://everyayah.com)" : "[Quran.com word audio](https://quran.com)";
  if (kind === "web") return a === "sciencelearn"
    ? "[Science Learning Hub: characteristics of living things](https://www.sciencelearn.org.nz/resources/14-characteristics-of-living-things)"
    : "[NHS: how to wash your hands](https://www.nhs.uk/live-well/best-way-to-wash-your-hands/)";
  if (kind === "wiktionary") return "[Wiktionary](https://en.wiktionary.org)";
  return "written by us";
}

export function sourcesMarkdown() {
  const out = [
    "# Sources for the public example family",
    "",
    "Made by `node functions/scripts/publish-demo-family.mjs --write`. Edit the `sources` beside each activity, not this file.",
    "",
    "## For a human scholar to check",
    "",
    ...SCHOLAR_POINTS.map((p, i) => `${i + 1}. ${p}`),
    "",
    "## How references were checked",
    "",
    "- Qur'an Arabic is copied by program from AlQuran.Cloud (`quran-uthmani`) and compared again with `--check-online`.",
    "- Hadith numbers follow sunnah.com. The wording was read from the open dataset [fawazahmed0/hadith-api](https://github.com/fawazahmed0/hadith-api), because sunnah.com refuses automated requests; please open the links to confirm.",
    "- Sirah reports are labelled as such. They were not checked against a page of a printed edition, and many of the childhood reports have weak chains.",
    "- English under the verses is our own plain meaning, so no translation licence is used.",
    "",
    "## By activity",
  ];
  for (const a of content.ACTIVITIES) {
    out.push("", `### ${a.title} (\`${a.id}\`)`, "");
    for (const s of a.sources) out.push(`- ${s.claim} — ${s.refs.map(refLink).join("; ")}`);
  }
  out.push("", "## The twelve-week plan");
  for (const s of content.SUBJECT_DOCS) {
    out.push("", `### ${s.name}`, "");
    for (const w of s.weekPlan) {
      const refs = w.reference.split(",").map((r) => r.trim()).filter(Boolean).map((r) => (r === "sirah" ? "sirah:ibn-hisham" : r));
      const revision = w.week === 12 && /review|looking back|all together|all the surahs|finishing/i.test(`${w.title} ${w.detail}`);
      const none = revision ? "revision week" : "no outside reference needed";
      out.push(`- Week ${w.week}, ${w.title} — ${refs.length ? refs.map(refLink).join("; ") : none}`);
    }
  }
  const audio = loadAudio();
  const silent = loadSilent();
  const usedIn = (text) => content.ACTIVITIES.filter((a) => JSON.stringify(a).includes(`"${text}"`)).map((a) => a.title).join("; ");
  out.push("", "## Silent tiles: a person should record these", "");
  for (const s of silent) out.push(`- ${s.text} — the synthetic voice was ${s.why} (${usedIn(s.text)})`);
  out.push("", "## Arabic voice clips a person should listen to", "",
    "Every one is synthetic. Passing the machine transcription does not show it is pronounced correctly.", "");
  for (const c of buildDocuments().manifest.clips.filter((c) => c.lang === "ar" && audio[c.id])) {
    out.push(`- ${c.speak} — [listen](${audio[c.id].url})`);
  }
  return out.join("\n") + "\n";
}

export const SCHOLAR_POINTS = [
  "Sirah reports used as history: Abrahah and the elephant's behaviour, the Year of the Elephant birth, Abdullah's death before the birth, Aminah, Halimah, Abd al-Muttalib and Abu Talib. Several have weak chains.",
  "Our plain meanings of Al-Fatihah and Al-Fil, and the one-line word meanings, especially 1:3, 1:4 and 1:7.",
  "The Friday activity says to bathe and dress clean. Sahih al-Bukhari 880 calls the bath compulsory for adults and scholars differ on the ruling; we give no ruling.",
  "The twelve Companions chosen, and telling their lives by one quality each. Muslim traditions differ in how they speak of some Companions.",
  "We say the parents and child may draw places and animals but no prophet. We draw no people in the stories at all.",
  "Adam and the Garden is told briefly from 7:19-23; check the wording about Shaytan and repentance.",
  "Weeks 2 to 12 are an outline only, in all eight subjects. Every lesson there still needs writing and checking.",
  "Arabic (an Arabic teacher): the letter names, the single syllables (ba, bi, bu), the everyday words without case endings, and the greeting. Wiktionary was used for the single words only.",
  "Arabic voices: a synthetic voice may get single letters and syllables wrong; listen to each before showing them.",
];
