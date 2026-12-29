// Week 1, English: sounds, reading, comprehension and writing.
import { activity, story, worksheet } from "./helpers.mjs";

export const ENGLISH_ACTIVITIES = [
  activity({
    id: "demo-tue-phonics",
    title: "Sounds: sh, ch and th",
    type: "english_reading",
    subjectId: "demo-english",
    minutes: 20,
    instructions: "Find sh, ch and th. Say the one sound they make, then read the story.",
    parent: {
      ready: "The story on the screen, paper and a pencil.",
      say: [
        "Sometimes two letters work together and make one sound. s and h say sh, as in sheep.",
        "c and h say ch, as in chin. t and h say th, as in thin.",
      ],
      ask: [
        ["Can you find a word with sh?", "sheep, shepherd, shuts, fresh or dish."],
        ["How many sounds are in ship?", "Three: sh, i, p."],
        ["Can you spell chin?", "c, h, i, n."],
      ],
      stuck: "Play I spy with sounds around the room: something that starts with sh or ch.",
    },
    walkthrough:
      "Zayd points under each word as he reads. When he reaches sheep, he says sh first, then the rest. At the end he writes three words: ship, chin, thin.",
    sources: [{ claim: "A practice story we made up. It is not history.", refs: ["own"] }],
    ...story(
      "The Thin Sheep",
      [
        "A shepherd has a thin sheep. He shuts the gate. Then he gets fresh grass and a dish of water.",
        "The sheep munches and munches. The shepherd rubs its chin. Soon the thin sheep is not so thin.",
      ],
      [
        ["shepherd", "a person who looks after sheep"],
        ["fresh", "new and clean"],
        ["munches", "chews with a crunchy sound"],
      ],
      ["What did the shepherd give the sheep?", "Find two words that start with sh."],
    ),
  }),
  activity({
    id: "demo-wed-reading",
    title: "Reading: a baby born in Makkah",
    type: "english_reading",
    subjectId: "demo-english",
    minutes: 20,
    instructions: "You read one sentence, a grown-up reads the next. Circle any word you know.",
    parent: {
      ready: "The story on the screen, a pencil and paper. A calendar to find Monday.",
      say: [
        "Today we meet him: Muhammad ﷺ.",
        "When we hear his name we say a blessing for him: salla Allahu alayhi wa sallam.",
      ],
      ask: [
        ["Which day of the week was he born on?", "Monday."],
        ["What does the name Muhammad ﷺ make you think of?", "Praise: a person who is praised."],
        ["Who looked after him as a baby?", "His mother Aminah, and then Halimah who nursed him."],
      ],
      stuck: "Let him read only the three vocabulary words and you read the rest. Ask him to find Monday on the calendar.",
    },
    walkthrough:
      "Zayd reads the first sentence slowly. Help with Aminah and Abdullah. After the story he finds Monday on the calendar and says the blessing once with you.",
    sources: [
      { claim: "He was born on a Monday.", refs: ["muslim:1162"] },
      { claim: "His names include Muhammad and Ahmad.", refs: ["bukhari:3532"] },
      { claim: "His father Abdullah died before he was born; his mother was Aminah; he was nursed by Halimah of the tribe of Sa'd. Sirah reports.", refs: ["sirah:ibn-hisham"] },
      { claim: "Allah and His angels send blessings on the Prophet ﷺ, and believers are told to do the same.", refs: ["quran:33:56"] },
    ],
    ...story(
      "A Baby Born in Makkah",
      [
        "In Makkah there lived a woman named Aminah. Her husband, Abdullah, died before their baby was born. Then, on a Monday, Aminah had a baby boy.",
        "He was named Muhammad ﷺ. The name means the one who is praised. He later told us that he had other names too, and one of them is Ahmad.",
        "The books of the Seerah say that a kind woman named Halimah took him to her home in the countryside. She nursed him and cared for him, and he grew strong in the fresh open air.",
      ],
      [
        ["born", "came into the world"],
        ["praised", "spoken well of"],
        ["nursed", "fed with milk and cared for as a baby"],
      ],
      ["On which day of the week was he born?", "Who took care of him in the countryside?"],
    ),
  }),
  activity({
    id: "demo-thu-writing",
    title: "Writing: my Seerah book, page one",
    type: "physical",
    subjectId: "demo-english",
    minutes: 20,
    instructions: "Make the first page of your own book about the life of the Prophet ﷺ.",
    parent: {
      ready: "Two sheets of paper folded in half, a pencil and colours. Staple or tie them later.",
      say: [
        "You are going to make your own book about the life of the Prophet ﷺ. This is page one.",
        "Out of respect we do not draw any prophet. We can draw places, things and animals.",
      ],
      ask: [
        ["What happened first in our story this week?", "The valley, the water or the House."],
        ["What will you draw?", "The Ka'bah, the Zamzam water, the elephant or the hills."],
      ],
      stuck: "You write the sentence in dotted letters and he traces it, or he writes only one word: Makkah.",
    },
    walkthrough:
      "Zayd draws the Ka'bah and two hills. He says a sentence: He was born in Makkah. You write it lightly and he writes it underneath. Praise one letter he wrote well.",
    sources: [
      { claim: "He was born in Makkah, in the Year of the Elephant.", refs: ["sirah:ibn-hisham"] },
      { claim: "He was born on a Monday.", refs: ["muslim:1162"] },
    ],
    ...worksheet(
      "A first page with a title, a picture of a place and one sentence in your own writing.",
      ["Folded paper", "Pencil", "Colours"],
      [
        ["Write the title on the front: The Life of the Prophet ﷺ.", "A grown-up may write it first for you to copy."],
        ["Draw a place from this week: the valley, the Ka'bah or the hills.", "We draw places and things, not prophets."],
        ["Say one sentence about your picture.", "For example: He was born in Makkah."],
        ["Write your sentence under the picture.", "Leave a finger space between words."],
        ["Write your name and today's day at the bottom."],
      ],
      ["Does your sentence start with a capital letter?", "Can you read your page to someone?"],
    ),
  }),
  activity({
    id: "demo-fri-reading",
    title: "Reading: Anas and the errand",
    type: "english_reading",
    subjectId: "demo-english",
    minutes: 20,
    instructions: "Read together. Then say what happened first, next and last.",
    parent: {
      ready: "Sit together. Think of a time this week you stayed calm, or wished you had.",
      say: [
        "Allah says in the Qur'an that the Prophet ﷺ had a great character.",
        "A boy named Anas lived close to him for years. Let us read what he noticed.",
      ],
      ask: [
        ["What happened first, next and last?", "Anas was sent, he stopped by the children, the Prophet ﷺ found him smiling."],
        ["What did Anas say he never heard?", "An angry word of impatience."],
        ["What can you do when someone makes a mistake?", "Speak softly and help to fix it."],
      ],
      stuck: "You read and he finds the words Anas, smiling and ten.",
    },
    walkthrough:
      "You read one sentence, Zayd reads the next. Share your own honest example of being cross or gentle. Then he chooses one gentle thing to do before bedtime.",
    sources: [
      { claim: "Anas served him for ten years and was never told Uff or blamed.", refs: ["bukhari:6038", "muslim:2309"] },
      { claim: "Anas was sent on an errand, stopped where children were playing, and the Prophet ﷺ came up behind him smiling.", refs: ["muslim:2310"] },
      { claim: "You are of a great character.", refs: ["quran:68:4"] },
    ],
    ...story(
      "Anas and the Errand",
      [
        "Anas (may Allah be pleased with him) was a boy when he began to help the Prophet ﷺ. One day he was sent on an errand. On the way he stopped where some children were playing.",
        "Then he felt a hand at the back of his neck. He turned round, and there was the Prophet ﷺ, smiling. He asked if Anas had gone where he was sent. Anas said he was going now.",
        "Anas served him for ten years. He said that in all that time the Prophet ﷺ never even said Uff to him, a small word people say when they are annoyed.",
      ],
      [
        ["errand", "a small job that takes you somewhere"],
        ["annoyed", "a little bit angry"],
        ["smiling", "showing a happy face"],
      ],
      ["What did the Prophet ﷺ do when he found Anas?", "What gentle thing can you do today?"],
    ),
  }),
];
