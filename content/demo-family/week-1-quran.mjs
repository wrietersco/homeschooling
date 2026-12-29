// Week 1, Qur'an. The verses themselves are added by the publish script from
// quran.json; here we only name them.
import { activity } from "./helpers.mjs";

const quran = (surahName, reference, verses) => ({ kind: "quran_reading", quran: { surahName, reference, verses } });
const INSTRUCTIONS = "Listen to each line, then say it. Tap a word to hear it on its own. The English under each line is our plain meaning, not a translation.";

const LISTEN_SOURCES = [
  { claim: "The Arabic text of the verses is the Uthmani text.", refs: ["alquran:quran-uthmani"] },
  { claim: "Recitation is by the reciter Mishary Alafasy (verse audio) and the word-by-word recordings used by Quran.com.", refs: ["audio:everyayah", "audio:qurancdn"] },
  { claim: "The English lines are our own plain meanings for a child, not a translation.", refs: ["own"] },
];

export const QURAN_ACTIVITIES = [
  activity({
    id: "demo-mon-quran",
    title: "Al-Fatihah: the first four lines",
    type: "quran",
    subjectId: "demo-quran",
    minutes: 15,
    instructions: INSTRUCTIONS,
    parent: {
      ready: "A quiet corner, a cushion each, and this screen. Wash hands and faces first if you like.",
      say: [
        "This is the first surah in the Qur'an. It is called Al-Fatihah, which means the Opening.",
        "The Prophet ﷺ called it the greatest surah in the Qur'an. Let us listen to it slowly.",
      ],
      ask: [
        ["Who do we thank in the second line?", "Allah, who looks after all the worlds."],
        ["Tell me one thing Allah looks after.", "Anything true: birds, rain, me, the sea."],
      ],
      stuck: "Do one line only and clap softly for it. Let him press the play button himself. Stop while it is still pleasant and try the rest tomorrow.",
    },
    walkthrough:
      "Play line two. You say it, then Zayd says it. If he says a word wrongly, tap that one word, listen together and say it again without telling him off. End by asking him to name three things Allah looks after.",
    sources: [
      { claim: "Al-Fatihah is called the greatest surah in the Qur'an.", refs: ["bukhari:4474"] },
      { claim: "Meanings of verses 1 to 4.", refs: ["quran:1:1-4"] },
      ...LISTEN_SOURCES,
    ],
    ...quran("Al-Fatihah", "Surah 1:1-4", ["1:1", "1:2", "1:3", "1:4"]),
  }),
  activity({
    id: "demo-tue-quran",
    title: "Al-Fatihah: asking for the straight path",
    type: "quran",
    subjectId: "demo-quran",
    minutes: 15,
    instructions: INSTRUCTIONS,
    parent: {
      ready: "The same quiet corner as yesterday, and a piece of string or a belt laid straight on the floor.",
      say: [
        "Yesterday we praised Allah. Today we ask Him for something.",
        "This string is a straight path. In these lines we ask Allah to show us the right way and keep us on it.",
      ],
      ask: [
        ["Who do we ask for help?", "Allah."],
        ["What is one choice today that keeps you on the right way?", "Telling the truth, sharing, listening to Mum or Dad."],
      ],
      stuck: "Let him walk along the string while you both say one line. Moving helps many children remember.",
    },
    walkthrough:
      "Zayd walks the string and says: Only You do we worship. At the end of the string he says one good choice he will make. Then play lines five to seven and repeat them one at a time.",
    sources: [{ claim: "Meanings of verses 5 to 7.", refs: ["quran:1:5-7"] }, ...LISTEN_SOURCES],
    ...quran("Al-Fatihah", "Surah 1:5-7", ["1:5", "1:6", "1:7"]),
  }),
  activity({
    id: "demo-wed-quran",
    title: "Al-Fil: the surah of the elephant",
    type: "quran",
    subjectId: "demo-quran",
    minutes: 15,
    instructions: INSTRUCTIONS,
    parent: {
      ready: "Yesterday's story of the elephant in your mind. A toy animal and a few small stones or dried beans.",
      say: [
        "Remember the big elephant that would not go to the Ka'bah? Allah told us about it in the Qur'an.",
        "Listen for the word Al-Fil. It means the elephant.",
      ],
      ask: [
        ["Who protected the Ka'bah?", "Allah."],
        ["Is a big army stronger than Allah?", "No. Nothing is stronger than Allah."],
      ],
      stuck: "Act it out with the toy animal and the beans while the recitation plays, then repeat just the first line.",
    },
    walkthrough:
      "Play line one twice. Zayd taps each word and says it. When he reaches the word for elephant, he lifts the toy. Do lines two and three today if he is happy, and leave the last two for tomorrow.",
    sources: [{ claim: "Allah defeated the people of the elephant.", refs: ["quran:105:1-5"] }, ...LISTEN_SOURCES],
    ...quran("Al-Fil", "Surah 105:1-5", ["105:1", "105:2", "105:3", "105:4", "105:5"]),
  }),
  activity({
    id: "demo-thu-quran",
    title: "Al-Fil: say it all together",
    type: "quran",
    subjectId: "demo-quran",
    minutes: 15,
    instructions: INSTRUCTIONS,
    parent: {
      ready: "Five cups or five cushions in a row, one for each line of the surah.",
      say: [
        "There are five lines in Surah Al-Fil, and here are five cups.",
        "Each time you say a line, you may turn one cup over. Use my help whenever you want it.",
      ],
      ask: [
        ["Which line has the birds in it?", "The third one."],
        ["What did Al-Fil teach you about Allah?", "Allah protects, and He is stronger than any army."],
      ],
      stuck: "Say the line with him instead of waiting for him to say it alone. Three cups is a good day.",
    },
    walkthrough:
      "Play each line, then pause. Zayd says it and turns a cup. If he forgets line four, give him the first word and smile. Finish by listening to the whole surah together without stopping.",
    sources: [{ claim: "Surah Al-Fil has five verses; the birds are in verse 3.", refs: ["quran:105:1-5"] }, ...LISTEN_SOURCES],
    ...quran("Al-Fil", "Surah 105:1-5", ["105:1", "105:2", "105:3", "105:4", "105:5"]),
  }),
  activity({
    id: "demo-fri-quran",
    title: "Friday: Al-Fatihah for the family",
    type: "quran",
    subjectId: "demo-quran",
    minutes: 10,
    instructions: INSTRUCTIONS,
    parent: {
      ready: "Ask everyone at home to sit together for five minutes. A grandparent on a video call is welcome too.",
      say: [
        "It is Friday. You have been practising all week, and we would love to hear you.",
        "Say as much as you like. We are listening.",
      ],
      ask: [
        ["Which line do you like best?", "Any line, with one reason why."],
        ["When do we say Al-Fatihah?", "In every prayer."],
      ],
      stuck: "Say it all together as a family so no one is on the spot. That still counts.",
    },
    walkthrough:
      "Zayd says Al-Fatihah. Nobody corrects him during the recitation. Afterwards each person says one kind true thing, such as: you said the last line clearly.",
    sources: [
      { claim: "Al-Fatihah is recited in the prayer.", refs: ["muslim:395"] },
      ...LISTEN_SOURCES,
    ],
    ...quran("Al-Fatihah", "Surah 1:1-7", ["1:1", "1:2", "1:3", "1:4", "1:5", "1:6", "1:7"]),
  }),
];
