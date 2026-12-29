// Small builders so every activity has the same parts, in the same order.
export const CHILD = "demo-child";
export const CURRICULUM = "demo-curriculum";

export const SUBJECT_NAMES = {
  "demo-quran": "Qur'an",
  "demo-seerah": "Seerah",
  "demo-sahabah": "The Sahabah",
  "demo-story": "The Story of Islam",
};

// What a parent who is not a teacher reads before and during the activity.
export function guide({ ready, say, ask, stuck }) {
  return [
    `Get ready: ${ready}`,
    `Say: ${say.map((s) => `“${s}”`).join(" Then say: ")}`,
    ["Ask:", ...ask.map(([q, a]) => `• ${q} (A good answer: ${a})`)].join("\n"),
    `If your child is bored or stuck: ${stuck}`,
  ].join("\n\n");
}

export function activity({ id, title, type, subjectId, minutes, rank = 1, instructions, parent, walkthrough, sources, ...content }) {
  return {
    id,
    title,
    type,
    subjectId,
    subject: SUBJECT_NAMES[subjectId],
    curriculumId: CURRICULUM,
    complexityRank: rank,
    coopMode: false,
    targetChildren: [CHILD],
    durationMinutes: minutes,
    parentInstructions: guide(parent),
    exampleWalkthrough: walkthrough,
    content: { activityType: type, instructions, primaryLang: "en", ...content },
    sources, // kept in the repo (SOURCES.md), not written to the database
  };
}

export const story = (title, paragraphs, vocab, comprehension) => ({
  kind: "story",
  story: { title, lang: "en", paragraphs, vocab: vocab.map(([word, meaning]) => ({ word, meaning })), comprehension },
});

export const lesson = ({ title, paragraphs, moral, discussion, tips, watchFor, encourage }) => ({
  kind: "tips",
  tips: {
    lang: "en",
    story: { title, lang: "en", paragraphs, moral },
    discussionQuestions: discussion,
    tips,
    watchFor,
    encourage,
  },
});

export const worksheet = (goal, materials, steps, checks) => ({
  kind: "steps",
  worksheet: { goal, materials, steps: steps.map(([instruction, detail = ""]) => ({ instruction, detail })), checks },
});

export const problems = (list) => ({
  kind: "problems",
  problems: list.map(([question, answer, hint, working]) => ({ question, answer, hint, working })),
});

export const dialogue = (title, scenario, turns) => ({
  kind: "dialogue",
  dialogue: {
    title,
    lang: "en",
    scenario,
    turns: turns.map(([speaker, role, text]) => ({ speaker, role, text })),
  },
});
