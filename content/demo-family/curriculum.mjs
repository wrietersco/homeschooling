// Twelve weeks, eight subjects. Week 1 is written out day by day in week-1-*.mjs;
// weeks 2 to 12 show the whole path a parent will follow.
export const CURRICULUM_DOC = {
  title: "Term 1: Walking with the Prophet ﷺ",
  objectives:
    "In twelve weeks our child will read and write more confidently in English, know the Arabic letters and their short sounds, work with numbers to 100, look at the world like a young scientist, say twelve surahs from memory and know what they ask of us, tell the life of the Prophet ﷺ in order, know twelve of his Companions by the good quality each one shows, and tell the story of Islam from Adam (peace be upon him) to today.",
  content:
    "Eight subjects: Qur'an, Seerah, The Sahabah, The Story of Islam, Arabic, English, Maths and Science. Each has its own twelve-week plan. They meet where it comes naturally: reading a Seerah passage in English, adding dates and market money in maths, learning in Arabic the words he hears in prayer, and looking closely at the living things Allah made.",
  instruction:
    "Short sessions with breaks, five a day from Monday to Thursday (about two and a half hours) and a light Friday. A parent reads the words on the page, asks the questions and lets the child answer. You do not need to know it already: learn it together.",
  assessment:
    "No tests and no marks. We ask: can he tell it back in his own words, and did it show in how he behaved today? A parent writes one short note a few times a week.",
  status: "active",
};

// [week, title, what happens, references]
const QURAN = [
  [1, "Al-Fatihah and Al-Fil", "The surah we say in every prayer, then the surah of the elephant. Living by it: ask Allah first.", "quran:1:1-7, quran:105:1-5, bukhari:4474"],
  [2, "Al-Ikhlas", "Allah is One. Living by it: say what you believe clearly.", "quran:112:1-4"],
  [3, "Al-Falaq", "Asking Allah to keep us safe. Living by it: turn to Him when afraid.", "quran:113:1-5"],
  [4, "An-Nas", "Allah is our Lord, King and God. Living by it: ask Him to protect your heart from bad whispers.", "quran:114:1-6"],
  [5, "Al-Asr", "Believe, do good, help each other to truth and patience. Living by it: use time well.", "quran:103:1-3"],
  [6, "Al-Kawthar", "Allah gives so much, so we pray and give. Living by it: say thank you with actions.", "quran:108:1-3"],
  [7, "Quraysh", "Food and safety are gifts. Living by it: thank Allah at every meal.", "quran:106:1-4"],
  [8, "Al-Ma'un", "Care for the orphan and the hungry. Living by it: share small things.", "quran:107:1-7"],
  [9, "Ad-Duha", "Allah did not leave His Messenger ﷺ. Living by it: be gentle with anyone who asks for help.", "quran:93:1-11"],
  [10, "Ash-Sharh", "With hardship comes ease. Living by it: try again.", "quran:94:1-8"],
  [11, "An-Nasr", "When help comes, praise Allah and ask His forgiveness. Living by it: stay humble when you win.", "quran:110:1-3"],
  [12, "All together", "Say all the surahs of the term to the family and choose a favourite.", ""],
];

const SEERAH = [
  [1, "Before and after the birth", "Makkah and the Ka'bah, the year of the elephant, the birth of Muhammad ﷺ, his childhood as an orphan, and his gentle character.", "quran:2:127, quran:105:1-5, muslim:1162, quran:93:6"],
  [2, "A truthful young man", "Looking after sheep, travelling to trade, being known as honest, and marrying Khadijah (may Allah be pleased with her).", "bukhari:2262, bukhari:4971, sirah"],
  [3, "The first revelation", "The cave of Hira, the word Read, and how Khadijah (may Allah be pleased with her) comforted him.", "bukhari:3, quran:96:1-5"],
  [4, "Calling people to Allah", "The first believers, and the day on the hill of Safa.", "bukhari:4971, quran:26:214"],
  [5, "Years of patience", "How the believers held on when things were hard, and the difficult day at Ta'if.", "bukhari:3231"],
  [6, "The Night Journey and the pledge", "The journey to Al-Aqsa, the gift of prayer, and the people of Madinah who promised to help.", "quran:17:1, bukhari:3893"],
  [7, "The Hijrah", "Leaving Makkah with Abu Bakr (may Allah be pleased with him), the cave, and the road to Madinah. We draw the route.", "quran:9:40, bukhari:3905"],
  [8, "A new home in Madinah", "Building the mosque, and pairing families as brothers.", "bukhari:3932, bukhari:3780"],
  [9, "Trust when it is difficult", "Badr and Uhud, told for a child: trusting Allah and listening to instructions.", "quran:3:123, quran:3:152"],
  [10, "The trench and the treaty", "Digging together around Madinah, and choosing peace at Hudaybiyyah.", "bukhari:4101, bukhari:2731"],
  [11, "Coming home to Makkah", "The opening of Makkah and the Prophet ﷺ choosing mercy.", "bukhari:4280, quran:110:1-3"],
  [12, "The farewell", "His last pilgrimage, what he asked people to hold on to, and why we love to send blessings on him.", "bukhari:1739, muslim:1218, quran:33:56"],
];

const SAHABAH = [
  [1, "Khadijah (may Allah be pleased with her)", "Standing by someone you love.", "bukhari:3, bukhari:3820"],
  [2, "Abu Bakr (may Allah be pleased with him)", "Being a true friend.", "bukhari:3653, quran:9:40"],
  [3, "Aishah (may Allah be pleased with her)", "Asking questions to learn.", "bukhari:103"],
  [4, "Bilal (may Allah be pleased with him)", "Holding firm.", "bukhari:3754"],
  [5, "Umm Salamah (may Allah be pleased with her)", "Turning to Allah when sad.", "muslim:918"],
  [6, "Umar (may Allah be pleased with him)", "Being fair and strong for what is right.", "bukhari:3689"],
  [7, "Asma bint Abi Bakr (may Allah be pleased with her)", "Clever help when it is needed.", "bukhari:2979"],
  [8, "Uthman (may Allah be pleased with him)", "Giving generously.", "bukhari:2778"],
  [9, "Umm Sulaym (may Allah be pleased with her)", "Patience and trust in Allah.", "bukhari:5470"],
  [10, "Anas (may Allah be pleased with him)", "Serving others, and learning by watching.", "bukhari:6038"],
  [11, "Fatimah (may Allah be pleased with her)", "Hard work at home, and remembering Allah.", "bukhari:5361"],
  [12, "Ali (may Allah be pleased with him)", "Courage with a soft heart.", "bukhari:3701"],
];

const STORY = [
  [1, "Adam (peace be upon him)", "The first person and what Allah taught him.", "quran:2:30-33, quran:38:71-72"],
  [2, "Nuh (peace be upon him)", "Never giving up on calling people to good.", "quran:11:25-48, quran:71:1-10"],
  [3, "Ibrahim (peace be upon him)", "Thinking carefully and trusting only Allah.", "quran:6:75-79, quran:21:51-70"],
  [4, "Ibrahim and Isma'il (peace be upon them)", "Building the House and praying for us.", "quran:2:127-129"],
  [5, "Yusuf (peace be upon him)", "Forgiving family.", "quran:12:88-92"],
  [6, "Musa (peace be upon him)", "Being brave with Allah's help.", "quran:20:25-46, quran:26:61-67"],
  [7, "Dawud and Sulayman (peace be upon them)", "Thanking Allah for skills.", "quran:34:10-13, quran:27:15-19"],
  [8, "Yunus (peace be upon him)", "Calling to Allah from any place.", "quran:21:87-88, quran:37:139-148"],
  [9, "Maryam and Isa (peace be upon them)", "Trusting Allah and honouring mothers.", "quran:19:16-34"],
  [10, "Muhammad ﷺ, the last Messenger", "Sent as a mercy, and the last of the prophets.", "quran:21:107, quran:33:40"],
  [11, "The message travels", "Letters to rulers, and teachers sent to other lands.", "bukhari:7"],
  [12, "The message and us", "Passing on even one thing we know, and where our own family learned it.", "bukhari:3461"],
];

const ARABIC = [
  [1, "Alif, Ba, Ta, Tha", "Names, shapes, joined forms and the three short vowels. Words he hears in prayer.", "quran:1:1-2"],
  [2, "Jim, Ha, Kha", "Three letters with one shape; the dot tells them apart. Review week 1.", ""],
  [3, "Dal, Dhal, Ra, Zay", "Letters that do not join to the letter after them.", ""],
  [4, "Sin, Shin, Sad, Dad", "Teeth and loop shapes. Careful listening to s and the heavy s.", ""],
  [5, "Taa, Zaa, Ayn, Ghayn", "Sounds English does not have. Listen first, then copy.", ""],
  [6, "Fa, Qaf, Kaf, Lam", "Reading two joined letters.", ""],
  [7, "Mim, Nun, Ha, Waw, Ya", "All the letters are met. Sing through the alphabet.", ""],
  [8, "Short vowels everywhere", "Fathah, kasrah and dammah on any letter.", ""],
  [9, "Sukun and long sounds", "Stopping a letter, and stretching aa, ee and oo.", ""],
  [10, "Shaddah", "The doubled letter, as in Rabb.", "quran:1:2"],
  [11, "Words from home and from prayer", "Reading whole words he knows.", ""],
  [12, "Short phrases", "Greetings and phrases, read and said with meaning.", ""],
];

const ENGLISH = [
  [1, "sh, ch and th", "Two letters that make one sound. Full stops. Reading a short passage.", ""],
  [2, "ck, ng and wh", "More two-letter sounds. Spelling short words.", ""],
  [3, "ai and ay", "The long a sound. Writing a sentence about the day.", ""],
  [4, "ee and ea", "The long e sound. Reading aloud with expression.", ""],
  [5, "oa and ow", "The long o sound. Spelling games.", ""],
  [6, "First, next, last", "Retelling a story in order.", ""],
  [7, "Who, what, where, why", "Asking and answering questions about a passage.", ""],
  [8, "Capital letters", "Names, places and days of the week.", ""],
  [9, "Describing words", "Making a sentence more interesting.", ""],
  [10, "And, but, because", "Joining two ideas into one sentence.", ""],
  [11, "A short letter", "Writing to a grandparent or friend.", ""],
  [12, "My own book", "Finishing, reading and sharing the Seerah book.", ""],
];

const MATHS = [
  [1, "Adding, taking away and time", "Sums within 20, tens and ones, market money and hours on the clock.", ""],
  [2, "Adding to 100", "Using tens and ones to add two numbers.", ""],
  [3, "Taking away to 100", "Counting back and finding the difference.", ""],
  [4, "Place value", "Comparing numbers and putting them in order.", ""],
  [5, "Measuring length", "Hand spans, steps, then centimetres.", ""],
  [6, "Money", "Coins, totals and change at a home shop.", ""],
  [7, "Shapes", "Flat and solid shapes, sides and corners.", ""],
  [8, "Groups of 2, 5 and 10", "The start of multiplication.", ""],
  [9, "Sharing and fractions", "Fair shares, halves and quarters.", ""],
  [10, "Time and calendar", "Quarter hours, days and months.", ""],
  [11, "Heavy and full", "Weighing and pouring in the kitchen.", ""],
  [12, "Picture charts", "Counting what we see and drawing a chart, then review.", ""],
];

const SCIENCE = [
  [1, "Living or not, and clean hands", "What living things do, a bean that sprouts, and washing with soap.", "quran:6:99"],
  [2, "Plants", "Roots, stem, leaves, and what a plant needs.", ""],
  [3, "Animals and their homes", "Watching birds and insects without harming them.", ""],
  [4, "My body and senses", "Seeing, hearing, smelling, tasting and touching.", ""],
  [5, "Food and health", "Kinds of food, teeth, sleep and movement.", ""],
  [6, "Materials", "Wood, metal, plastic, cloth and which suits what.", ""],
  [7, "Water", "Ice, water and steam, with a grown-up doing anything hot.", ""],
  [8, "Weather and seasons", "A weather chart by the window.", ""],
  [9, "Light and shadows", "Making shadows and measuring them. Never look at the sun.", ""],
  [10, "Sound", "Shaking, plucking and listening.", ""],
  [11, "The sky", "Sun, moon and stars, and the moon's changing shape.", ""],
  [12, "My nature journal", "Looking back at drawings and notes.", ""],
];

const subject = (id, name, rows, rest) => ({
  id,
  name,
  ...rest,
  weekPlan: rows.map(([week, title, detail, reference]) => ({ week, title, detail, reference })),
  contentOutline: rows.map(([week, title, detail]) => `Week ${week}: ${title}. ${detail}`).join("\n"),
  targetChildren: ["demo-child"],
});

export const SUBJECT_DOCS = [
  subject("demo-quran", "Qur'an", QURAN, {
    macroGoals: ["Say twelve surahs from memory", "Know what each one asks of us", "Look forward to Qur'an time"],
    competencies: ["Recites with care", "Says what a surah asks of us", "Listens quietly to recitation"],
    instructionApproach: "Listen to a reciter, repeat one line at a time, then talk about one thing to do today.",
    assessmentMethod: "He says the surah to a parent at the end of the week, with help whenever he wants it.",
    gradingStandards: "Saying it with care matters more than speed.",
  }),
  subject("demo-seerah", "Seerah", SEERAH, {
    macroGoals: ["Tell the life of the Prophet ﷺ in order", "Copy one part of his character each week", "Practise reading, writing and number work inside the story"],
    competencies: ["Puts events in order", "Retells a story", "Copies a good quality"],
    instructionApproach: "Read the story aloud, let him tell it back, then draw, write or count something from it.",
    assessmentMethod: "He retells the week to a family member on Friday.",
    gradingStandards: "Events in the right order and one example of good character.",
  }),
  subject("demo-sahabah", "The Sahabah", SAHABAH, {
    macroGoals: ["Know twelve Companions, men and women", "Name the quality each one teaches", "Try that quality at home"],
    competencies: ["Names a Companion and a quality", "Acts it out", "Tries it at home"],
    instructionApproach: "One person and one quality at a time. Act it out, then try it in real life.",
    assessmentMethod: "He can say who it was and show the quality in something he did.",
    gradingStandards: "A real action counts more than remembered facts.",
  }),
  subject("demo-story", "The Story of Islam", STORY, {
    macroGoals: ["Know that the prophets all called people to worship one God", "Place the main events in order", "Say what each prophet taught us to do"],
    competencies: ["Orders the main events", "Tells a story from the Qur'an", "Says what the prophets taught"],
    instructionApproach: "Stories from the Qur'an, told simply, with a timeline on the wall.",
    assessmentMethod: "He places the picture cards of the stories in order.",
    gradingStandards: "Order and meaning matter. Dates and long lists do not.",
  }),
  subject("demo-arabic", "Arabic", ARABIC, {
    macroGoals: ["Know every letter and its joined shapes", "Read letters with short vowels", "Understand everyday words and words heard in prayer"],
    competencies: ["Names each letter", "Reads fathah, kasrah and dammah", "Says and understands common words"],
    instructionApproach: "Hear it, say it, trace it, find it. A few letters at a time with plenty of review.",
    assessmentMethod: "He points to a letter or word and says it.",
    gradingStandards: "A clear sound with help if wanted. No rushing.",
  }),
  subject("demo-english", "English", ENGLISH, {
    macroGoals: ["Read short passages smoothly and understand them", "Spell common sound patterns", "Write clear sentences and a short piece of his own"],
    competencies: ["Blends sounds to read words", "Answers questions about what he read", "Writes a sentence with a capital letter and full stop"],
    instructionApproach: "Sound out, read, talk about it, then write a little.",
    assessmentMethod: "He reads the same passage again at the end of the week and tells it back.",
    gradingStandards: "Effort and improvement. Mistakes are how we learn.",
  }),
  subject("demo-maths", "Maths", MATHS, {
    macroGoals: ["Understand tens and ones to 100", "Add and take away with confidence", "Meet multiplication, measuring, time, money and shape"],
    competencies: ["Counts and compares numbers", "Solves simple sums and explains how", "Uses money, clocks and measures at home"],
    instructionApproach: "Touch real things first, then draw, then write the sum.",
    assessmentMethod: "He solves one problem and shows how.",
    gradingStandards: "Explaining the method counts as much as the answer.",
  }),
  subject("demo-science", "Science", SCIENCE, {
    macroGoals: ["Look carefully and ask why", "Try safe experiments at home", "Care for living things as part of thanking Allah"],
    competencies: ["Observes and describes", "Makes a guess and checks it", "Draws and records what happened"],
    instructionApproach: "Guess, try, watch, draw. A grown-up stays close for every experiment.",
    assessmentMethod: "He explains his drawing in his own words.",
    gradingStandards: "A careful look and an honest record.",
  }),
];
