// The speller profile, the practice generator and the parent summary, on
// persona-shaped logs.
//
//   PHONICS_PROFILE_OUT=profiles.md npx vitest run src/lib/phonicsProfile.test.js
//   → also writes the report's persona profiles
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MIN_TRIES, buildProfile, groupTries } from "./phonicsProfile";
import { PRACTICE_SIZE, practiceSet } from "./phonicsPractice";
import { parentSummary, staysWithinFacts, summaryFacts, templateSummary } from "./phonicsSummary";
import { NOW, personaLog, record } from "./phonicsPersonaLogs.fixture";
import { PERSONAS } from "./phonicsPersonas.fixture";
import { isTargetWord } from "./phonicsTargets";

const profileOf = (log) => buildProfile(log, { now: NOW });
const EXPECTED = {
  phonetic: { stage: "phonetic", pattern: "by-sound" },
  vowelConfuser: { stage: "phonetic", pattern: "long-for-short" },
  consonantSkeleton: { stage: "semi-phonetic", pattern: "drops-vowels" },
  reversal: { stage: "phonetic", pattern: "b-d" },
  advanced: { stage: "transitional", pattern: "by-sound" },
};

describe("buildProfile: the five personas", () => {
  it.each(Object.keys(PERSONAS))("%s gets its recognisable stage and pattern", (persona) => {
    const profile = profileOf(personaLog(persona));
    expect(profile.enough).toBe(true);
    expect(profile.stage.id).toBe(EXPECTED[persona].stage);
    expect(profile.patterns.slice(0, 2).map((p) => p.key)).toContain(EXPECTED[persona].pattern);
    for (const p of profile.patterns) {
      expect(p.examples.length).toBeGreaterThanOrEqual(2);
      expect(p.count).toBeGreaterThanOrEqual(2);
    }
  });

  it("shows the heart words the phonetic speller still finds tricky", () => {
    const { heart } = profileOf(personaLog("phonetic"));
    expect(heart.tricky).toEqual(expect.arrayContaining(["said", "friend"]));
  });

  it("shows the reversal speller's order slips as well as b/d", () => {
    expect(profileOf(personaLog("reversal")).patterns.map((p) => p.key)).toEqual(expect.arrayContaining(["b-d", "order"]));
  });

  it("marks the skeleton speller's vowels shaky and consonants secure", () => {
    const { sounds } = profileOf(personaLog("consonantSkeleton"));
    expect(sounds.secure.map((s) => s.sound)).toEqual(expect.arrayContaining(["t", "d"]));
    expect(sounds.shaky.map((s) => s.name)).toEqual(expect.arrayContaining(["short a", "short o"]));
  });

  it("names a repeated vowel swap with the child's own examples", () => {
    const words = [["bed", "bad"], ["pen", "pan"], ["ten", "tan"], ["net", "nat"]];
    const log = [...words, ...words].map(([t, b], i) => record(t, b, 10 - i));
    const [top] = profileOf(log).patterns;
    expect(top).toMatchObject({ key: "vowel:e>a", label: "short e written as a", count: 8 });
    expect(top.examples[0]).toEqual({ built: "bad", target: "bed" });
  });

  it("calls unrelated letters pre-phonetic", () => {
    const words = ["cat", "dog", "sun", "bed", "pig", "hat", "cup", "fox"];
    expect(profileOf(words.map((w, i) => record(w, "zzv", 8 - i))).stage.id).toBe("pre-phonetic");
  });

  it("calls mostly right spelling conventional", () => {
    const words = ["cat", "dog", "sun", "bed", "pig", "hat", "cup", "fox"];
    expect(profileOf(words.map((w, i) => record(w, w, 8 - i))).stage.id).toBe("conventional");
  });
});

describe("buildProfile: evidence", () => {
  it("claims nothing below the threshold", () => {
    const log = personaLog("consonantSkeleton").slice(0, MIN_TRIES - 1);
    const profile = profileOf(log);
    expect(profile).toMatchObject({ enough: false, stage: null, patterns: [], needed: 1 });
    expect(profile.sounds).toEqual({ secure: [], shaky: [] });
    expect(profileOf([])).toMatchObject({ enough: false, triesCount: 0, needed: MIN_TRIES });
  });

  it("counts a word's builds in one sitting as one try, skipping the half-built ones", () => {
    const at = (minutes, built, extra = {}) => record("cat", built, 1 - minutes / 1440, extra);
    const [one, ...rest] = groupTries([at(0, "ca"), at(1, "ct"), at(2, "cat", { rung: 3 })]);
    expect(rest).toEqual([]);
    expect(one).toMatchObject({ built: "ct", solved: true, helped: 3, independent: false });
    expect(groupTries([at(0, "ct"), at(30, "cat")])).toHaveLength(2);
    expect(groupTries([at(0, "ca")])[0].built).toBe("ca"); // gave up there
  });

  it("ignores free-play records without a word, old records and junk", () => {
    const log = [
      record("cat", "ct", 40),
      { childId: "kid", target: null, built: "zz", classification: "invented", rung: 0, solved: false, at: new Date(NOW) },
      { childId: "kid", target: "zorp", built: "zp", at: new Date(NOW) },
      { childId: "kid", target: "cat", built: "ct", at: undefined },
    ];
    expect(profileOf(log).triesCount).toBe(0);
  });

  it("accepts Firestore timestamps", () => {
    const stamped = { ...record("cat", "cat", 1), at: { toMillis: () => NOW - 1000 } };
    expect(profileOf([stamped]).triesCount).toBe(1);
  });

  it("masters a heart word after two unaided right tries in a row", () => {
    const heart = (log) => profileOf(log).heart;
    expect(heart([record("said", "sed", 5), record("said", "said", 3), record("said", "said", 1)]))
      .toEqual({ mastered: ["said"], tricky: [] });
    expect(heart([record("said", "said", 3), record("said", "said", 1, { rung: 5 })]).tricky).toEqual(["said"]);
    expect(heart([record("said", "said", 1)])).toEqual({ mastered: [], tricky: [] });
  });

  it("reads the trend from the last week against earlier ones", () => {
    const words = ["cat", "dog", "sun", "bed", "pig"];
    const log = (older, newer) => [
      ...words.map((w, i) => record(w, older(w), 20 - i)),
      ...words.map((w, i) => record(w, newer(w), 5 - i)),
    ];
    const skeleton = (w) => w[0] + w[2];
    expect(profileOf(log(skeleton, (w) => w)).trend.direction).toBe("improving");
    expect(profileOf(log((w) => w, skeleton)).trend.direction).toBe("slipping");
    expect(profileOf(log((w) => w, (w) => w)).trend.direction).toBe("steady");
    expect(profileOf([record("cat", "cat", 1)]).trend.direction).toBe("unknown");
  });
});

describe("practiceSet", () => {
  const setOf = (log) => practiceSet(profileOf(log), { now: NOW });

  it.each(Object.keys(PERSONAS))("%s gets a short, deterministic list of real words", (persona) => {
    const set = setOf(personaLog(persona));
    expect(set.items.length).toBeGreaterThan(3);
    expect(set.items.length).toBeLessThanOrEqual(PRACTICE_SIZE);
    expect(new Set(set.items.map((i) => i.word)).size).toBe(set.items.length);
    for (const i of set.items) expect(isTargetWord(i.word), i.word).toBe(true);
    expect(setOf(personaLog(persona).reverse())).toEqual(set);
  });

  it("builds a contrast ladder for a vowel swap, the child's words first", () => {
    const words = [["bed", "bad"], ["pen", "pan"], ["ten", "tan"]];
    const set = setOf([...words, ...words, ...words].map(([t, b], i) => record(t, b, 12 - i)));
    expect(set.items.slice(0, 6).map((i) => i.word)).toEqual(["bed", "bad", "pen", "pan", "ten", "tan"]);
    expect(set.focus[0]).toBe("short e written as a");
  });

  it("adds tricky heart words and words missed two to seven days ago", () => {
    const log = [
      ...["cat", "dog", "sun", "bed", "pig", "hat", "cup"].map((w, i) => record(w, w, 15 - i)),
      record("said", "sed", 1),
      record("frog", "frg", 4),
      record("milk", "mik", 12),
    ];
    const set = setOf(log);
    const why = Object.fromEntries(set.items.map((i) => [i.word, i.why]));
    expect(why.said).toMatch(/Heart word/);
    expect(why.frog).toMatch(/Review/);
    expect(why.milk).toBeUndefined(); // too long ago to be due
  });

  it("is empty when there is nothing to go on", () => {
    expect(setOf([])).toEqual({ items: [], focus: [] });
  });
});

describe("parent summary", () => {
  const profile = profileOf(personaLog("consonantSkeleton"));
  const set = practiceSet(profile, { now: NOW });
  const facts = summaryFacts(profile, set);

  it("is a template that stays within its own facts", () => {
    expect(templateSummary(facts)).toMatch(/word tries were spelled right first time/);
    expect(templateSummary(facts)).toContain(`"${facts.patterns[0].examples[0].built}"`);
    expect(staysWithinFacts(templateSummary(facts), facts)).toBe(true);
  });

  it("hands a rewriter only computed facts", async () => {
    let seen;
    await parentSummary(profile, set, async (f) => (seen = f, "Lovely work."));
    expect(Object.keys(seen).sort()).toEqual(
      ["correct", "patterns", "practiceWords", "stage", "trend", "trickyHeartWords", "tries"]);
    expect(JSON.stringify(seen)).not.toContain("childId");
  });

  it("accepts a faithful rewrite", async () => {
    const [x] = facts.patterns[0].examples;
    const text = `Vowels are the next step, as with "${x.built}" for "${x.target}". Praise the sounds they hear.`;
    expect(await parentSummary(profile, set, async () => text)).toEqual({ text, source: "ai" });
  });

  it.each([
    ["an invented word", 'Practise "elephant" next time.'],
    ["an invented number", "They spelled 97 words right."],
    ["an invented number in words", "They missed thirteen words."],
    ["a percentage", "They are 50% of the way."],
    ["too long", "One. Two. Three. Four."],
    ["nothing", ""],
  ])("rejects %s and falls back to the template", async (_, text) => {
    expect((await parentSummary(profile, set, async () => text)).source).toBe("template");
  });

  it("falls back when the rewriter fails", async () => {
    expect((await parentSummary(profile, set, async () => { throw new Error("offline"); })).source).toBe("template");
  });
});

// ── The report's persona profiles ───────────────────────────────────────────
function report() {
  return Object.keys(PERSONAS).map((persona) => {
    const p = profileOf(personaLog(persona));
    const set = practiceSet(p, { now: NOW });
    const sounds = (list) => list.map((s) => s.name).join(", ") || "none yet";
    return [
      `#### ${persona}`,
      "",
      `- **Stage:** ${p.stage.label} (${p.correctCount} of ${p.triesCount} tries right first time)`,
      `- **Patterns:** ${p.patterns.slice(0, 3).map((x) => `${x.label}, ${x.count}× (${x.examples.slice(0, 2).map((e) => `\`${e.built}\` for ${e.target}`).join(", ")})`).join("; ") || "none"}`,
      `- **Sounds:** secure: ${sounds(p.sounds.secure)}. Shaky: ${sounds(p.sounds.shaky)}.`,
      `- **Heart words:** tricky: ${p.heart.tricky.join(", ") || "none"}. Mastered: ${p.heart.mastered.join(", ") || "none"}.`,
      `- **Practice set:** ${set.items.map((i) => i.word).join(", ")}`,
      `- **Summary:** ${templateSummary(summaryFacts(p, set))}`,
      "",
    ].join("\n");
  }).join("\n");
}
if (process.env.PHONICS_PROFILE_OUT) writeFileSync(process.env.PHONICS_PROFILE_OUT, report());
