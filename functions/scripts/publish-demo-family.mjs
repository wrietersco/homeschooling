// Publishes the public example family (content/demo-family) to families/demo-family.
//   node scripts/publish-demo-family.mjs                  dry run: check everything, print counts and voice cost
//   node scripts/publish-demo-family.mjs --offline        dry run without the web checks
//   node scripts/publish-demo-family.mjs --fetch-quran    refresh content/demo-family/quran.json
//   node scripts/publish-demo-family.mjs --write          rewrite SOURCES.md and voice-manifest.json
//   node scripts/publish-demo-family.mjs --emulator       write to the local Firestore emulator
//   node scripts/publish-demo-family.mjs --live --confirm-demo-family    write to the real project
// Voiceovers are recorded separately by demo-family-audio.mjs (Batch API only).
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  CONTENT_DIR, FAMILY_ID, PRICING_URL, content, buildDocuments, validate, estimateCost,
  loadQuran, sourcesMarkdown, verseAudioUrl, wordAudioUrl, recitations,
  NARRATOR, ARABIC_VOICE, TTS_MODEL, CHECK_MODEL,
} from "./demo-family-lib.mjs";

const PROJECT = "homeschooling-b3e57";
const API = "https://api.alquran.cloud/v1/ayah";

async function fetchVerse(key) {
  const res = await fetch(`${API}/${key}/editions/quran-uthmani,en.transliteration`);
  if (!res.ok) throw new Error(`Qur'an source ${res.status} for ${key}`);
  const [arabic, translit] = (await res.json()).data;
  const clean = (t) => String(t).replace(/^﻿/, "").trim();
  return { arabic: clean(arabic.text), transliteration: clean(translit.text).replace(/<[^>]+>/g, "") };
}

const verseKeys = () => [...new Set(content.ACTIVITIES.flatMap((a) => a.content.quran?.verses || []))];

async function fetchQuran() {
  const verses = {};
  for (const key of verseKeys()) verses[key] = await fetchVerse(key);
  writeFileSync(new URL("quran.json", CONTENT_DIR), JSON.stringify({ source: "api.alquran.cloud", edition: "quran-uthmani", verses }, null, 2) + "\n");
  console.log(`quran.json: ${Object.keys(verses).length} verses`);
}

// Arabic equals the source, and every recitation address answers.
async function checkOnline(built) {
  const errors = [];
  const saved = loadQuran().verses;
  for (const key of verseKeys()) {
    if ((await fetchVerse(key)).arabic !== saved[key]?.arabic) errors.push(`${key}: Arabic differs from the source`);
  }
  const urls = new Set();
  for (const a of built.activities) for (const v of a.content.quran?.verses || []) {
    urls.add(verseAudioUrl(v.surah, v.ayah));
    urls.add(v.audioUrl);
    v.words.forEach((w) => urls.add(w.audioUrl));
    // No recording beyond the last word proves the word count matches.
    const lead = v.ayah === 1 && v.surah !== 1 ? 4 : 0;
    const beyond = wordAudioUrl(v.surah, v.ayah, v.words.length - lead + 1);
    if ((await fetch(beyond, { method: "HEAD" })).ok) errors.push(`${v.surah}:${v.ayah}: the reciter has more words than we split`);
  }
  for (const url of urls) {
    const res = await fetch(url, { method: "HEAD" });
    if (!res.ok || !/audio|octet/.test(res.headers.get("content-type") || "")) errors.push(`no audio (${res.status}): ${url}`);
  }
  console.log(`checked online: ${verseKeys().length} verses, ${urls.size} recitation addresses`);
  return errors;
}

export function parseMode(argv, env = process.env) {
  const has = (f) => argv.includes(f);
  if (has("--live")) {
    if (has("--emulator")) throw new Error("Choose --emulator or --live, not both.");
    if (!has("--confirm-demo-family")) throw new Error("--live also needs --confirm-demo-family.");
    if (env.FIRESTORE_EMULATOR_HOST) throw new Error("FIRESTORE_EMULATOR_HOST is set, so this would not be live. Unset it first.");
    return "live";
  }
  return has("--emulator") ? "emulator" : "dry";
}

async function publish(mode, built) {
  if (mode === "emulator") process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:8080";
  const { initializeApp } = await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  initializeApp({ projectId: PROJECT });
  const db = getFirestore();
  const root = db.collection("families").doc(FAMILY_ID);

  const existing = await root.get();
  if (existing.exists && existing.data().demo !== true) throw new Error("families/demo-family exists and is not marked as the demo. Stopping.");

  for (let i = 0; i < built.docs.length; i += 100) {
    const batch = db.batch();
    for (const { path, data } of built.docs.slice(i, i + 100)) batch.set(db.doc(path), data);
    await batch.commit();
  }

  // Remove what an earlier version published and this one no longer has.
  const wanted = new Set(built.docs.map((d) => d.path));
  const collections = [
    "guardians", "children", "curriculum", "curriculum/demo-curriculum/subjects", "subjectPlans", "activities",
    "calendarDays", "scores", "observations", ...content.WEEK.map((d) => `calendarDays/${d}/blocks`),
  ];
  let removed = 0;
  for (const name of collections) {
    for (const snap of (await db.collection(`families/${FAMILY_ID}/${name}`).get()).docs) {
      if (!wanted.has(snap.ref.path)) { await snap.ref.delete(); removed++; }
    }
  }
  console.log(`${mode}: wrote ${built.docs.length} documents under families/${FAMILY_ID}, removed ${removed} old ones`);
}

async function main(argv) {
  const mode = parseMode(argv);
  if (argv.includes("--fetch-quran")) await fetchQuran();
  const built = buildDocuments();
  const errors = validate(built);
  if (!argv.includes("--offline")) errors.push(...(await checkOnline(built)));
  if (errors.length) {
    errors.forEach((e) => console.error("✗", e));
    console.error(`${errors.length} problem(s). Nothing was published.`);
    process.exit(1);
  }
  const cost = estimateCost(built.manifest.clips);
  if (argv.includes("--write")) {
    writeFileSync(new URL("SOURCES.md", CONTENT_DIR), sourcesMarkdown());
    const { clips } = built.manifest;
    writeFileSync(new URL("voice-manifest.json", CONTENT_DIR), JSON.stringify({
      model: TTS_MODEL,
      voices: { en: NARRATOR, ar: ARABIC_VOICE },
      totals: cost,
      arabicNote: "Pronunciation must be right. Each Arabic item is listed apart so the owner can choose TTS or a human voice, and each should be heard by someone who reads Arabic.",
      arabicTeachingWords: clips.filter((c) => c.lang === "ar"),
      quranWordsReadByReciter: recitations(built.activities),
      clips: clips.filter((c) => c.lang !== "ar"),
    }, null, 2) + "\n");
    console.log("wrote SOURCES.md and voice-manifest.json");
  }
  console.log(`✓ ${built.docs.length} documents, ${built.activities.length} activities, ${content.BLOCKS.length} calendar blocks`);
  const money = (c) => `$${c.until2026} until 31 Dec 2026, $${c.from2027} from 1 Jan 2027`;
  console.log(`✓ voice (${NARRATOR} for English, ${ARABIC_VOICE} for Arabic, ${TTS_MODEL}, Batch API):`);
  console.log(`  all:     ${cost.clips} clips to record (+${cost.stitched} stitched), ${cost.characters} characters, about ${Math.round(cost.audioSeconds / 60)} min; ${money(cost.usd[TTS_MODEL])}`);
  console.log(`  English: ${cost.english.clips} clips, ${cost.english.characters} characters; ${money(cost.english.usd[TTS_MODEL])}`);
  console.log(`  Arabic:  ${cost.arabic.clips} clips, ${cost.arabic.characters} characters; ${money(cost.arabic.usd[TTS_MODEL])}`);
  console.log(`  listening check of the Arabic (${CHECK_MODEL}): ${money(cost.arabicCheck)}`);
  console.log(`  total with the check: ${money(cost.total)}`);
  console.log(`  prices: ${PRICING_URL}`);
  if (built.manifest.skipped.length) console.log(`  too long to attach (parts still play): ${built.manifest.skipped.join(" | ")}`);
  if (mode !== "dry") await publish(mode, built);
  else console.log("Dry run: nothing was written to a database.");
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  main(process.argv.slice(2)).then(() => process.exit(0), (e) => { console.error(e.message || e); process.exit(1); });
}
