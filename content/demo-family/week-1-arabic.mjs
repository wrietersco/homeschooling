// Week 1, Arabic: four letters, short vowels, joined shapes and first words.
// Everyday words are written without case endings. An Arabic teacher should
// check this file before it is shown as finished.
import { activity, qaida } from "./helpers.mjs";

const letter = (text, say, transliteration, hint) => ({ text, say, transliteration, hint });
const sound = (text, transliteration) => ({ text, say: text, transliteration });
const word = (text, transliteration, en) => ({ text, say: text, transliteration, en });
const fromQuran = (quranWord, en) => ({ quranWord, en });

const LETTER_SOURCES = [
  { claim: "Letter names, shapes and short vowels are the standard Arabic alphabet.", refs: ["wiktionary"] },
];

export const ARABIC_ACTIVITIES = [
  activity({
    id: "demo-mon-arabic",
    title: "Letters: Alif, Ba, Ta, Tha",
    type: "noorani_qaida",
    subjectId: "demo-arabic",
    minutes: 20,
    instructions: "Tap a letter to hear its name. Say it, then draw it in the air.",
    parent: {
      ready: "Four cards or scraps of paper and a pen. A tray with a little rice or flour is fun for drawing letters.",
      say: [
        "Arabic is read from right to left, this way.",
        "These are our first four letters: alif, ba, ta, tha. Count the dots with me.",
      ],
      ask: [
        ["Which letter has no dots?", "Alif."],
        ["Ba has its dot where?", "Underneath, one dot."],
        ["How many dots does tha have?", "Three, on top."],
      ],
      stuck: "Do two letters only, alif and ba. Make ba from string with a bean underneath.",
    },
    walkthrough:
      "Tap alif and both say it. Zayd draws it in the tray. Add ba and ask where the dot goes. Mix the four cards and he points to the one you name.",
    sources: LETTER_SOURCES,
    ...qaida([
      ["Meet the letters", "Tap, listen, then say the name.", [
        letter("ا", "أَلِف", "alif", "A tall straight line, no dots."),
        letter("ب", "بَاء", "ba", "A boat with one dot underneath."),
        letter("ت", "تَاء", "ta", "The same boat with two dots on top."),
        letter("ث", "ثَاء", "tha", "Three dots on top. Put the tip of your tongue between your teeth."),
      ]],
    ]),
  }),
  activity({
    id: "demo-wed-arabic",
    title: "Three short sounds, and letters that join",
    type: "noorani_qaida",
    subjectId: "demo-arabic",
    minutes: 20,
    instructions: "Say each sound. Then look at how a letter changes shape when it joins.",
    parent: {
      ready: "Monday's cards, and a pencil.",
      say: [
        "A small line on top says a. A small line underneath says i. A tiny curl on top says u.",
        "When letters hold hands they change shape a little, but the dots stay the same.",
      ],
      ask: [
        ["Where is the mark for i?", "Under the letter."],
        ["How do you know it is still ta when it joins?", "It still has two dots on top."],
      ],
      stuck: "Only do ba, bi, bu as a clapping rhythm.",
    },
    walkthrough:
      "You tap ba, Zayd copies, then bi and bu. Cover the sound, point to a mark and let him guess. In the second part he circles the dots in each joined shape with his finger.",
    sources: LETTER_SOURCES,
    ...qaida([
      ["Ba, bi, bu", "Listen and copy.", [sound("بَ", "ba"), sound("بِ", "bi"), sound("بُ", "bu"), sound("تَ", "ta"), sound("تِ", "ti"), sound("تُ", "tu"), sound("ثَ", "tha"), sound("ثِ", "thi"), sound("ثُ", "thu")]],
      ["At the start, middle and end", "Tap to hear the letter's name. The dots tell you which one it is.", [
        letter("بـ", "بَاء", "ba at the start", "Joins to the next letter."),
        letter("ـبـ", "بَاء", "ba in the middle", "Joins on both sides."),
        letter("ـب", "بَاء", "ba at the end", "Keeps its boat shape."),
        letter("تـ", "تَاء", "ta at the start", "Two dots on top."),
        letter("ـتـ", "تَاء", "ta in the middle", "Two dots on top."),
        letter("ـت", "تَاء", "ta at the end", "Two dots on top."),
      ]],
    ]),
  }),
  activity({
    id: "demo-thu-arabic",
    title: "First words: from prayer and from home",
    type: "noorani_qaida",
    subjectId: "demo-arabic",
    minutes: 20,
    instructions: "Tap a word, say it, then point to the thing or say what it means.",
    parent: {
      ready: "A cup of water, a few dates, a pen and a book to point at.",
      say: [
        "You already know some Arabic. You say these words in Al-Fatihah.",
        "Now some words for things at home.",
      ],
      ask: [
        ["What does maa mean?", "Water."],
        ["Which word did you know from the Qur'an?", "Allah, al-hamdu or rabbi."],
      ],
      stuck: "Play fetch: you say the word and he brings the thing.",
    },
    walkthrough:
      "Start with the three words from Al-Fatihah, spoken by the reciter. Then point to the door and say bab. Zayd places each card beside the real thing and ends by greeting you with as-salamu alaykum.",
    sources: [
      { claim: "The three prayer words are copied from Al-Fatihah and played in a reciter's voice.", refs: ["quran:1:1-2", "alquran:quran-uthmani", "audio:qurancdn"] },
      { claim: "Spellings of the everyday words were compared with Wiktionary.", refs: ["wiktionary"] },
    ],
    ...qaida([
      ["Words from Al-Fatihah", "These are read by a Qur'an reciter.", [
        fromQuran("1:1:2", "Allah"),
        fromQuran("1:2:1", "all praise"),
        fromQuran("1:2:3", "Lord"),
      ]],
      ["Things at home", "Say the word and touch the thing.", [
        word("بَاب", "bab", "door"),
        word("بَيْت", "bayt", "house"),
        word("مَاء", "maa", "water"),
        word("تَمْر", "tamr", "dates"),
        word("قَلَم", "qalam", "pen"),
        word("كِتَاب", "kitab", "book"),
        word("أَب", "ab", "father"),
        word("أُمّ", "umm", "mother"),
      ]],
      ["A greeting", "Say it to someone today.", [
        word("السَّلَامُ عَلَيْكُمْ", "as-salamu alaykum", "peace be upon you"),
      ]],
    ]),
  }),
];
