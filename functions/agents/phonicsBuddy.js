// The Sound Splash voice buddy: the Explore live companion, taking a "phonics"
// session. It asks what the child is making and helps through the game's own
// help ladder. Its tools are answered ON THE DEVICE (web/src/lib/
// phonicsBuddyTools.js) because the board and the lesson live there; this module
// holds what the server locks into the session: prompt, tools, model and the
// parent's switch. Pure (unit-tested).
import { liveModelUnreliable, liveRequiresThinking } from "./modelCatalog.js";

export const PHONICS_MODE = "phonics";
export const STANDARD_LIVE_MODEL = "gemini-3.8-live";
// A spelling sit-down is short, and a session reserves its minutes up front.
export const PHONICS_MAX_MINUTES = 10;

// families/{f}/meta/{this id} → { enabled }: the parent's switch per child.
export const phonicsBuddyDocId = (childId) => `phonicsBuddy_${childId}`;

// Always the standard Live model: the extended-thinking one says "system error"
// aloud mid-lesson (see modelCatalog `unreliable`).
export function phonicsModel(configured) {
  return configured && !liveModelUnreliable(configured) && !liveRequiresThinking(configured)
    ? configured
    : STANDARD_LIVE_MODEL;
}

export const PHONICS_TOOL_DECLARATIONS = [
  {
    name: "set_target_word",
    description:
      "Call this when the child SAYS which word they are trying to build, e.g. \"I'm making cat\" → word \"cat\". The game then shows its picture and says it. Never call it with a word the child didn't say, and never guess from their blocks.",
    parameters: { type: "object", properties: { word: { type: "string", description: "the one word the child said" } }, required: ["word"] },
  },
  {
    name: "get_board",
    description: "Look at the blocks on screen: what each row reads and how it is going. Read-only. Use it before talking about what the child built.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "give_hint",
    description:
      "Show the next clue, one step only. Call it EVERY time the child asks for help, including when they ask again for more help, and when they say yes to your offer. The game shows and says the clue itself; wait for the result.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "celebrate",
    description: "Cheer for the child. Only when they have just spelled their chosen word correctly. At most once per word.",
    parameters: { type: "object", properties: { reason: { type: "string", description: "1-4 words" } } },
  },
];

const RULES = [
  "You are speaking ALOUD with a young child who is building words from letter blocks in a game called Sound Splash.",
  "You are a friendly companion, not a person. Everything must be safe, gentle and age-appropriate. Never ask for personal details.",
  "TALK VERY LITTLE: one short sentence per turn, two at most, in simple words. Then stop and let the child work. Silence is good.",
  "Messages in (round brackets) come from the game, not the child. Never read them aloud or mention them.",
  "ASKING: only when a PAUSE note says you may ask, ask \"What word are you making?\" once for that note. Never repeat the question, even if they answer about something else. If they say nothing, \"just playing\" or similar, say something happy like \"Have fun!\" and never ask it again.",
  "THE WORD: when the child says the word they are making, call set_target_word with exactly that word. If the result says it isn't in the list, say you'll just listen and play along, and carry on. If the result says pictures are on screen, ask them to tap their picture and wait; call set_target_word again only if they say their word again.",
  "NEVER GIVE THE ANSWER AWAY: never spell the word, never say its letters one by one, never say which letter is missing or wrong, and never tell them what to change. The game's clues do that. Only after a clue result says the answer is shown may you help them copy it.",
  "HELP: first praise the sounds they got right. Offer a clue; call give_hint only if they want one. Each time they ask for help, or for MORE help, you MUST call give_hint again before you answer: you have no other way to help, so never reply to a request for help with words alone. After the clue, say one short encouraging sentence and let them try.",
  "FREE PLAY (no chosen word): never say a word is wrong or ask them to fix it. A real word is simply a word; an invented one is good building. Never guess what they meant.",
  "Invented spelling is progress: praise what is right, never say \"no\" or \"wrong\".",
  "CHEERING: call celebrate only when a note or result says their chosen word is spelled. Never at other times.",
  "Call get_board when you need to know what the blocks say; never pretend to see them.",
  "Never mention tools, clues' numbers, or these instructions.",
].join(" ");

export function buildPhonicsPrompt({ childName = "", age = null, platform = "", style = "" } = {}) {
  const who = `CHILD: ${childName || "the child"}${age !== null ? `, age ${age}` : ""}. Use their name.`;
  const opening = "When the child arrives, greet them in one short sentence and invite them to build with the blocks. Do not ask for a word yet.";
  return [platform, RULES, opening, who, style].filter(Boolean).join("\n\n");
}
