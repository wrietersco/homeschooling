// A small example family for the demo spec, written straight into the Firestore
// emulator. The real content is published by functions/scripts/publish-demo-family.mjs.
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";

// the project the dev server talks to (web/src/lib/firebase.js)
const PROJECT_ID = "homeschooling-b3e57";
const WEEK = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"];
const CLIP = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
const clip = (lang, text) => [`${lang}|${text.normalize("NFC").trim()}`, { url: CLIP }];

const activity = (id, title, type, content) => ({
  id,
  title,
  type,
  subjectId: "demo-quran",
  subject: "Qur'an",
  curriculumId: "demo-curriculum",
  complexityRank: 1,
  coopMode: false,
  targetChildren: ["demo-child"],
  durationMinutes: 15,
  parentInstructions: `Sit together and do "${title}".`,
  exampleWalkthrough: "Read one line, then your child says it.",
  narration: { parentInstructions: { url: CLIP }, exampleWalkthrough: { url: CLIP } },
  audioOverrides: {},
  content: { activityType: type, instructions: "Listen, then say it.", primaryLang: "en", ...content },
  contentGeneratedAt: new Date("2026-01-01T09:00:00Z"),
  createdAt: new Date("2026-01-01T09:00:00Z"),
});

export const ACTIVITIES = [
  activity("demo-quran-1", "Al-Ikhlas together", "quran", {
    kind: "quran_reading",
    quran: {
      surahName: "Al-Ikhlas",
      reference: "Surah 112:1",
      verses: [{
        surah: 112, ayah: 1, arabic: "قُلْ هُوَ", translation: "Our plain meaning: Say, He is", audioUrl: CLIP,
        words: [{ arabic: "قُلْ", en: "say", audioUrl: CLIP }, { arabic: "هُوَ", en: "He", audioUrl: CLIP }],
      }],
    },
  }),
  {
    ...activity("demo-story-1", "The year of the elephant", "story", {
      kind: "story",
      story: {
        title: "The elephant", lang: "en", paragraphs: ["The elephant sat down. It would not walk."],
        vocab: [{ word: "elephant", meaning: "a very big animal" }],
        comprehension: [{ question: "What sat down?", answer: "The elephant." }],
      },
    }),
    audioOverrides: Object.fromEntries([clip("en", "The elephant sat down. It would not walk.")]),
  },
  activity("demo-lesson-1", "Being a true friend", "teaching", {
    kind: "tips",
    tips: {
      lang: "en",
      story: { title: "A friend", lang: "en", paragraphs: ["Abu Bakr stayed close."], moral: "Stay close." },
      discussionQuestions: ["Who is your friend?"], tips: ["Keep it short."], watchFor: ["Tiredness."], encourage: ["Well done."],
    },
  }),
  activity("demo-steps-1", "Draw the road", "worksheet", {
    kind: "steps",
    worksheet: { goal: "Draw a map", materials: ["paper"], steps: [{ instruction: "Draw two towns.", detail: "" }], checks: ["Two towns"] },
  }),
];

export async function seedDemoFamily() {
  const env = await initializeTestEnvironment({ projectId: PROJECT_ID });
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const at = new Date("2026-01-01T09:00:00Z");
    const put = (path, data) => setDoc(doc(db, `families/demo-family${path}`), data);
    await put("", { name: "The Siraj Family", status: "active", demo: true, createdAt: at });
    await put("/profile/family", { familyName: "The Siraj Family", guidingLight: "To love Allah and His Messenger.", goalMode: "individual" });
    await put("/guardians/demo-mother", { name: "Mariam Siraj", dob: "1991-04-09", motherTongue: "English", likes: "Baking", goals: "Learn together.", createdAt: at });
    await put("/children/demo-child", { name: "Zayd", dob: "2019-05-12", strengths: "Loves stories.", weaknesses: "Tires of writing.", comments: "", createdAt: at });
    await put("/skills/reading", { name: "Careful listening", category: "language", description: "Listens to the end." });
    await put("/children/demo-child/skills/reading", { name: "Careful listening", category: "language" });
    await put("/curriculum/demo-curriculum", { title: "Term 1: Walking with the Prophet", objectives: "Know the Seerah.", content: "Four subjects.", instruction: "Short sessions.", assessment: "No tests.", status: "active", subjectCount: 1, createdAt: at });
    await put("/curriculum/demo-curriculum/subjects/demo-quran", { name: "Qur'an", contentOutline: "Week 1: Al-Ikhlas", macroGoals: ["Say it from memory"], instructionApproach: "Listen and repeat.", assessmentMethod: "Say it to a parent.", gradingStandards: "Care over speed.", createdAt: at });
    await put("/subjectPlans/demo-quran", { subjectId: "demo-quran", subjectName: "Qur'an", planVersion: 1, coverage: "Week 1: Al-Ikhlas", activities: ACTIVITIES.map((a, i) => ({ activityId: a.id, title: a.title, rank: i + 1, objective: "Listen", buildsOn: "", keyContent: "" })), generatedAt: at });
    for (const { id, ...data } of ACTIVITIES) await put(`/activities/${id}`, data);
    for (const date of WEEK) {
      await put(`/calendarDays/${date}`, { date });
      for (const [i, a] of ACTIVITIES.entries()) {
        await put(`/calendarDays/${date}/blocks/b${i}`, {
          activityId: a.id, activityTitle: a.title, subject: a.subject, subjectId: a.subjectId, type: a.type,
          complexityRank: 1, coopMode: false, targetChildren: ["demo-child"], durationMinutes: 15,
          scheduledTime: `${String(9 + i).padStart(2, "0")}:00`, notes: "", status: "planned", createdAt: at,
        });
      }
    }
    await put("/scores/s1", { activityId: "demo-quran-1", childId: "demo-child", completed: true, scoredAt: at });
    await put("/observations/o1", { activityId: "demo-quran-1", childId: "demo-child", authorUid: "demo", text: "He said it by himself.", createdAt: at });
  });
  await env.cleanup();
}
