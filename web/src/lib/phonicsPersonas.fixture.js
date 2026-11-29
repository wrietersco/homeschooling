// The five persona spellers of docs/phonics-persona-sim-2026-11.md, shared by
// the playback simulation and the attempt engine tests.
// [target, built] pairs. built === target is a correct attempt.
export const PERSONAS = {
  phonetic: [
    ["said", "sed"], ["said", "said"], ["was", "wuz"], ["was", "was"],
    ["friend", "frend"], ["friend", "friend"], ["some", "sum"], ["some", "some"],
    ["because", "becoz"], ["because", "because"], ["night", "nite"], ["night", "night"],
    ["phone", "fone"], ["phone", "phone"],
  ],
  vowelConfuser: [
    ["bed", "bad"], ["bed", "bed"], ["pin", "pen"], ["pin", "pin"], ["cup", "cap"],
    ["ship", "shep"], ["ship", "ship"], ["rain", "ran"], ["rain", "rain"],
    ["boat", "bot"], ["boat", "boat"], ["feet", "fet"],
  ],
  consonantSkeleton: [
    ["cat", "ct"], ["cat", "cat"], ["dog", "dg"], ["dog", "dog"], ["frog", "frg"],
    ["frog", "frog"], ["stop", "stp"], ["stop", "stop"], ["jump", "jmp"], ["jump", "jump"],
    ["hand", "hnd"], ["milk", "mlk"],
  ],
  reversal: [
    ["dog", "bog"], ["bad", "dab"], ["dad", "bab"], ["bed", "deb"], ["was", "saw"],
    ["saw", "saw"], ["on", "no"], ["no", "no"], ["left", "lfet"], ["left", "left"],
    ["girl", "gril"], ["girl", "girl"],
  ],
  advanced: [
    ["cake", "cake"], ["bike", "bike"], ["school", "school"], ["snow", "snow"],
    ["city", "city"], ["happy", "happy"], ["fridge", "fridge"], ["light", "light"],
    ["chair", "chair"], ["cake", "kake"], ["bike", "bik"], ["school", "skool"],
    ["snow", "sno"], ["queen", "queen"], ["queen", "qeen"], ["teacher", "teacher"],
  ],
};
