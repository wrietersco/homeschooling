// The whole public example family, in one place.
export { FAMILY, PROFILE, GUARDIANS, CHILDREN } from "./family.mjs";
export { CURRICULUM_DOC, SUBJECT_DOCS } from "./curriculum.mjs";
export { SKILLS } from "./skills.mjs";
export { MEANINGS, WORDS, BISMILLAH_WORDS, MEANING_LABEL } from "./quran-meanings.mjs";
export { BLOCKS, SCORES, OBSERVATIONS, WEEK } from "./schedule.mjs";
import { QURAN_ACTIVITIES } from "./week-1-quran.mjs";
import { SEERAH_ACTIVITIES } from "./week-1-seerah.mjs";
import { STORY_ACTIVITIES, SAHABAH_ACTIVITIES } from "./week-1-sahabah-story.mjs";
import { ARABIC_ACTIVITIES } from "./week-1-arabic.mjs";
import { ENGLISH_ACTIVITIES } from "./week-1-english.mjs";
import { MATHS_ACTIVITIES } from "./week-1-maths.mjs";
import { SCIENCE_ACTIVITIES } from "./week-1-science.mjs";

export const ACTIVITIES = [
  ...QURAN_ACTIVITIES, ...SEERAH_ACTIVITIES, ...SAHABAH_ACTIVITIES, ...STORY_ACTIVITIES,
  ...ARABIC_ACTIVITIES, ...ENGLISH_ACTIVITIES, ...MATHS_ACTIVITIES, ...SCIENCE_ACTIVITIES,
];
