import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";

vi.mock("@/lib/firebase", () => ({ auth: { currentUser: null }, db: {}, functions: {}, storage: {} }));
vi.mock("@/lib/demo", () => ({ isDemo: true }));
vi.mock("@/services/tts", () => ({ synthesizeSpeech: vi.fn() }));
vi.mock("@/composables/useQaidaLibrary", () => ({ useQaidaLibrary: () => ({ liveAudioUrl: () => "", liveSpellScript: () => "" }) }));

const { default: ActivityContent } = await import("./ActivityContent.vue");
const { overrideKey } = await import("@/lib/ttsOverrides");

const WORKSHEET = {
  kind: "steps", primaryLang: "en", instructions: "Do this.",
  worksheet: { goal: "A goal", materials: ["paper"], steps: [{ instruction: "Step one", detail: "A detail" }], checks: ["A check"] },
};
const OTHERS = [
  [{ kind: "story", instructions: "Read.", story: { title: "T", lang: "en", paragraphs: ["One."], comprehension: ["Why?"] } }, ["Read.", "Why?"]],
  [{ kind: "problems", instructions: "Solve.", problems: [{ question: "1 + 1", answer: "2", hint: "Count" }] }, ["Solve."]],
  [{ kind: "dialogue", instructions: "Act.", dialogue: { title: "T", scenario: "At home", turns: [] } }, ["Act.", "At home"]],
  [{ kind: "qaida_exercise", primaryLang: "ar", instructions: "Tap.", exercises: [{ title: "T", instruction: "Say each", lang: "ar", items: [] }] }, ["Tap.", "Say each"]],
  [{ kind: "quran_reading", instructions: "Listen.", quran: { verses: [{ ayah: 1, arabic: "ا", translation: "In simple words: a" }] } }, ["Listen.", "In simple words: a"]],
];

const clips = (texts) => Object.fromEntries(texts.map((t) => [overrideKey(t, "en"), { url: `/${t}.wav` }]));
const labels = (content, audioOverrides = {}) =>
  mount(ActivityContent, { props: { content, audioOverrides } }).findAll("button.speak-btn").map((b) => b.attributes("aria-label"));

describe("texts that are only read aloud from a recording", () => {
  it("have no button until a clip is saved", () => {
    expect(labels(WORKSHEET)).toEqual([]);
    for (const [content] of OTHERS) expect(labels(content)).not.toContain(`Listen: ${content.instructions}`);
  });

  it("get a button where the clip is saved", () => {
    const texts = ["Do this.", "A goal", "A detail", "A check"];
    expect(labels(WORKSHEET, clips(texts)).sort()).toEqual(texts.map((t) => `Listen: ${t}`).sort());
    for (const [content, expected] of OTHERS) {
      const shown = labels(content, clips(expected));
      for (const t of expected) expect(shown).toContain(`Listen: ${t}`);
    }
  });
});
