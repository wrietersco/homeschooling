// Our own plain-English meanings for children. They are NOT a translation of the
// Qur'an, and the app shows them as "In simple words". The Arabic comes from
// quran.json (fetched from the source, never typed).
export const MEANING_LABEL = "In simple words";

export const MEANINGS = {
  "1:1": "I begin with the name of Allah, who is full of mercy and always merciful.",
  "1:2": "All thanks and praise belong to Allah, who looks after all the worlds.",
  "1:3": "He is full of mercy and always merciful.",
  "1:4": "He is the Owner of the Day when everyone is repaid for what they did.",
  "1:5": "Only You do we worship, and only You do we ask for help.",
  "1:6": "Show us the straight path and keep us on it.",
  "1:7": "The path of those You have blessed, not of those who earned anger, and not of those who lost their way.",
  "105:1": "Have you not seen what your Lord did to the people of the elephant?",
  "105:2": "Did He not make their plan fail completely?",
  "105:3": "He sent birds against them, flock after flock,",
  "105:4": "throwing stones of baked clay at them,",
  "105:5": "and He made them like chewed-up straw.",
};

// One short meaning for each Arabic word, in order (the Bismillah in front of
// Al-Fil is handled separately).
export const BISMILLAH_WORDS = ["In the name", "of Allah", "the Most Merciful", "the Ever Merciful"];
export const WORDS = {
  "1:1": BISMILLAH_WORDS,
  "1:2": ["All praise", "is for Allah", "Lord", "of all worlds"],
  "1:3": ["the Most Merciful", "the Ever Merciful"],
  "1:4": ["Owner", "of the Day", "of Repayment"],
  "1:5": ["You alone", "we worship", "and You alone", "we ask for help"],
  "1:6": ["Guide us", "to the path", "the straight one"],
  "1:7": ["the path", "of those", "You have blessed", "upon them", "not", "those who earned anger", "upon them", "and not", "those who lost the way"],
  "105:1": ["Have not", "you seen", "how", "dealt", "your Lord", "with the people", "of the elephant"],
  "105:2": ["Did not", "He make", "their plan", "into", "ruin"],
  "105:3": ["And He sent", "against them", "birds", "in flocks"],
  "105:4": ["pelting them", "with stones", "of", "baked clay"],
  "105:5": ["So He made them", "like straw", "eaten up"],
};
