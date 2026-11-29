// The voice buddy's side of the game: its tools (declared and prompted in
// functions/agents/phonicsBuddy.js) answered on the device, and the notes the
// app sends it. The rules that matter are enforced HERE, not only asked for:
//   • a target is only a listed word;
//   • one clue per thing the child says or does — never two rungs at once;
//   • no answer from any tool before the last rung shows it;
//   • a cheer only for a solved word;
//   • if the buddy starts spelling the word aloud, it is cut off.
import { confusableChoices } from "./phonicsConfusables";
import { isTargetWord } from "./phonicsTargets";

export const HELLO_NOTE = "(The child has just arrived in Sound Splash. Greet them in one short sentence.)";

// A child's words are transcribed a little late: speech heard right after a clue
// is the request that got it, not a new one.
export const HINT_GAP_MS = 4000;

// "Cat!" → "cat". The tool asks for one word; a whole phrase is accepted only in
// the shape "…making cat", so nothing is ever picked out of chatter.
export function normalizeSpokenWord(raw) {
  const text = String(raw || "").toLowerCase().replace(/[^a-z\s]/g, "").trim().replace(/\s+/g, " ");
  const phrased = /(?:^| )(?:making|spelling|building|writing)(?: the word)? ([a-z]+)$/.exec(text);
  return phrased ? phrased[1] : text;
}

// "nothing", "I'm just playing": the child is not making a word, and says so.
export const saysJustPlaying = (said) => /\b(just play(ing)?|nothing|no word|i'?m playing|not making)\b/i.test(String(said || ""));

// Pointing words are mostly mishearings ("I'm making cat" → "making that").
const VAGUE = new Set(["that", "this", "it", "the", "one", "some", "my"]);

// The word in what the child was heard to say ("I'm making sad"), or "" when the
// transcript doesn't plainly name one.
const wordHeard = (said) => {
  const word = normalizeSpokenWord(said);
  return isTargetWord(word) && !saysJustPlaying(word) && !VAGUE.has(word) ? word : "";
};

// "c, a, t" / "C-A-T" / "c a t": the word said letter by letter.
export function spellsAloud(text, word) {
  if (!word || word.length < 2) return false;
  const apart = [...word].join("[\\s,.\\-–—…]+");
  return new RegExp(`(^|[^a-z])${apart}($|[^a-z])`, "i").test(String(text || ""));
}

// coach     usePhonicsCoach
// childId() who is playing
// quiet()   resolves when the game has finished making sound
// cheer()   play the child's cheer
export function createPhonicsBuddy({ coach, childId, quiet = async () => {}, cheer = () => {} }) {
  let hintUsed = false; // one clue until the child does something again
  let hintAt = 0;
  let cheered = ""; // the word last cheered for
  const asked = new Set(); // rows already offered "What word are you making?"
  let justPlaying = false; // the child said so: stop asking
  let noted = ""; // the last build reported in a lesson
  let lastSaid = ""; // the child's latest words, as transcribed
  let unsure = ""; // a word held back until the child says it again
  let choice = null; // pictures on screen: { first, words, spokenSince }

  const lesson = () => coach.lesson.value;
  const word = () => coach.target.value?.word ?? "";
  const answerShown = () => Boolean(lesson()) && lesson().rung >= 5;

  const tools = {
    async set_target_word({ word: raw } = {}) {
      const spoken = normalizeSpokenWord(raw);
      // "Nothing" is on the word list, but as an answer it means no word.
      if (spoken === "nothing" || spoken === "playing") {
        justPlaying = true;
        return { started: false, note: "They are just playing. Say something happy and don't ask again." };
      }
      if (!isTargetWord(spoken)) {
        return { started: false, note: "That word isn't in the game's list. Say you'll just listen and play along; don't mention a list." };
      }
      justPlaying = false;
      if (word() !== spoken) {
        // The model hears the audio and the transcript is made separately.
        const transcript = wordHeard(lastSaid);
        const pending = coach.choosing() ? choice : null;
        if (pending?.words.includes(spoken)) {
          // Said again: clear only if it is a different word from the first
          // guess and the transcript, of speech since the pictures, agrees.
          if (!(pending.spokenSince && transcript === spoken && spoken !== pending.first)) return choosingResult;
        } else {
          const disagree = transcript && transcript !== spoken;
          const choices = confusableChoices(spoken).length
            ? confusableChoices(spoken, { also: disagree ? [transcript] : [] })
            : [];
          // A word with look-alikes: the child taps its picture.
          if (choices.length && (!disagree || choices.includes(transcript))) {
            choice = { first: spoken, words: choices, spokenSince: false };
            unsure = "";
            await quiet();
            coach.offerTargets(childId(), choices);
            await quiet();
            return choosingResult;
          }
          if (disagree && unsure !== spoken) {
            unsure = spoken;
            return { started: false, note: "Not sure which word that was. Ask them kindly to say their word once more, without naming a word yourself, then call set_target_word again." };
          }
        }
        unsure = "";
        choice = null;
        coach.startVoiceLesson(childId(), spoken);
        newWord();
      }
      await quiet();
      if (lesson()?.solved) return solvedResult();
      return { started: true, note: "Its picture is on screen and the game said it. Encourage them to build it. Do not spell it. If they say that is not their word, ask them to say it again and call set_target_word." };
    },

    async get_board() {
      return { chosenWord: Boolean(lesson()), rows: coach.board() };
    },

    async give_hint() {
      if (coach.choosing()) return { given: false, note: "First they pick their word: ask them to tap its picture." };
      if (hintUsed) return { given: false, note: "One clue at a time. Let the child try, or wait until they ask again." };
      await quiet();
      const card = coach.nextHint();
      if (!card) {
        return { given: false, note: "There's nothing to give a clue about yet. If their blocks read a real word, it is simply a word." };
      }
      hintUsed = true;
      await quiet();
      hintAt = Date.now();
      const { rung, text } = card.hint;
      if (rung === 5) return { given: true, answerShown: true, onScreen: text, note: "The word is now shown as a shadow. Help them copy it with their blocks." };
      if (rung === 4) return { given: true, answerShown: false, onScreen: text, note: "Picture choices are on screen. Ask them to tap one. Don't name or describe the pictures." };
      return { given: true, answerShown: false, onScreen: text, note: "The game showed and said this clue. Say one short encouraging sentence; don't repeat or add to the clue." };
    },

    async celebrate() {
      if (!lesson()?.solved) return { celebrated: false, note: "Only cheer when their chosen word is spelled. Carry on kindly." };
      if (cheered !== word()) {
        cheered = word();
        cheer(word());
      }
      return solvedResult();
    },
  };
  function newWord() {
    cheered = "";
    noted = "";
    hintUsed = false;
  }
  const choosingResult = {
    started: false,
    choosing: true,
    note: "Pictures are on screen and the game read each one aloud. Ask them to tap their picture, or say their word again. Don't name the words yourself.",
  };
  function solvedResult() {
    return { celebrated: true, solved: true, note: "The game is cheering. Say one happy sentence." };
  }

  return {
    // → a result, or undefined for a tool that isn't the buddy's.
    handle: async (name, args) => (Object.hasOwn(tools, name) ? tools[name](args) : undefined),

    // The child spoke: they may be asking for the next clue.
    childSpoke(said = "") {
      lastSaid = said;
      if (choice) choice.spokenSince = true;
      if (saysJustPlaying(said)) justPlaying = true;
      if (Date.now() - hintAt >= HINT_GAP_MS) hintUsed = false;
    },

    // A coach event → the note to send the buddy, or "" for none.
    noteFor(event) {
      if (event.type === "picked") {
        choice = null;
        justPlaying = false;
        newWord();
        return `(They tapped their word: "${event.word}". That is the word now, whatever you heard before. The game showed its picture and said it. Encourage them to build it; don't spell it.)`;
      }
      if (event.type === "none-picked") {
        choice = null;
        return "(None of the pictures was their word. Ask them kindly to say it again.)";
      }
      if (event.type === "solved") {
        if (!lesson()) return "";
        cheered = word();
        cheer(word());
        return "(SOLVED: they spelled their word. The game is cheering. Say one happy sentence.)";
      }
      if (event.type !== "pause" || coach.choosing()) return "";
      const row = coach.board().find((r) => r.row === event.key);
      if (!row || row.letters.replace(/ /g, "").length < 2) return "";
      const reads = `their blocks read "${row.letters}"`;
      if (lesson()) {
        if (lesson().solved || noted === row.letters) return "";
        noted = row.letters;
        hintUsed = false; // they have built something new since the last clue
        return `(PAUSE: ${reads}. Not finished yet: ${row.soundsRight} of ${row.soundsInWord} sounds are right. Praise what they got, then you may offer a clue.)`;
      }
      if (justPlaying || asked.has(event.key)) return "";
      asked.add(event.key);
      const judge = row.realWord ? "That is a real word; never call it wrong." : "Invented spelling is good building.";
      return `(PAUSE: ${reads}. ${judge} No word is chosen: you may ask once "What word are you making?")`;
    },

    // true → silence the buddy: it is spelling the word out before the last rung.
    shouldSilence: (said) => !answerShown() && Boolean(lesson()) && !lesson().solved && spellsAloud(said, word()),
    silencedNote: "(Never spell the word or say its letters. Just encourage the child.)",
  };
}
