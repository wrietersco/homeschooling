// The whole public example family, in one place.
export { FAMILY, PROFILE, GUARDIANS, CHILDREN } from "./family.mjs";
export { CURRICULUM_DOC, SUBJECT_DOCS } from "./curriculum.mjs";
export { MEANINGS, WORDS, BISMILLAH_WORDS, MEANING_LABEL } from "./quran-meanings.mjs";
export { BLOCKS, SCORES, OBSERVATIONS, WEEK } from "./schedule.mjs";
import { QURAN_ACTIVITIES } from "./week-1-quran.mjs";
import { SEERAH_ACTIVITIES } from "./week-1-seerah.mjs";
import { STORY_ACTIVITIES, SAHABAH_ACTIVITIES } from "./week-1-sahabah-story.mjs";

export const ACTIVITIES = [...QURAN_ACTIVITIES, ...SEERAH_ACTIVITIES, ...STORY_ACTIVITIES, ...SAHABAH_ACTIVITIES];
