// Every sentence Sound Splash's help can speak. The set is fixed, so each one
// can be pre-generated and verified once (functions/scripts/
// generate-phonics-word-audio.mjs --set hints). No imports: Node reads it too.
export const MAX_COUNTED_SOUNDS = 12;

const count = (n) => `${n} ${n === 1 ? "sound" : "sounds"}`;

export const SENTENCES = {
  replay: "Great building! Listen to what you made.",
  greatBuilding: "Great building!",
  didIt: "You did it!",
  greatSoundingOut: "Great sounding out!",
  goodTry: "Good try!",
  soundsLike: "Does it sound like",
  heartPraise: "Great sounding out! This word has a tricky part.",
  findThem: "Let's find them!",
  youUsed: "You used",
  wordNeeds: "But the word needs this sound.",
  magicE: "A magic e at the end makes the vowel say its name.",
  bd: "b and d love to swap. Your left hand makes b, and your right hand makes d.",
  vowelFriend: "Every word needs a vowel friend!",
  order: "You have the right letters! Listen for which sound comes first.",
  youWrote: "You wrote that sound this way.",
  trickyWrites: "This word writes it with its tricky letters. We learn it by heart.",
  specialWrites: "This word writes it a special way.",
  extra: "There are more letters than the word needs. Listen to its sounds.",
  hiding: "One more sound is hiding. Listen!",
  listenFor: "Listen for this sound.",
  together: "Let's listen to the sounds together.",
  choices: "Which one did you mean?",
  ghost: "Here is a shadow of the word. Build it with your blocks!",
};

export const gotSounds = (n) => `You got ${count(n)}!`;
export const wordHas = (n) => `This word has ${count(n)}.`;
export const found = (n) => (n ? `You found ${n}!` : SENTENCES.findThem);

const numbers = Array.from({ length: MAX_COUNTED_SOUNDS }, (_, i) => i + 1);

export const ALL_SENTENCES = [
  ...new Set([...Object.values(SENTENCES), ...numbers.flatMap((n) => [gotSounds(n), wordHas(n), found(n)])]),
];
