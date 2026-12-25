// Settings of the static /learn pages. See docs/wikido.md ("Search pages").

export const SITE_ORIGIN = "https://homeschooling.snapkodex.com";
export const SITE_NAME = "Wikido";
export const ORG_NAME = "Dar-al-Hikmah";
export const APP_TITLE = "Dar-al-Hikmah OS";

// Published worlds that must NOT get search pages (topic id → why). Nothing is
// emitted for them: no pages, no pictures, no app-shell copy, no links.
export const EXCLUDED_TOPICS = {
  "pakistan-a-trust": "religious wording awaits the owner's review",
};

// A scene page needs at least this many words of its own (narration + cards +
// facts). World pages are exempt: they list their scenes.
export const MIN_SCENE_WORDS = 100;

export const IMAGE_WIDTHS = [480, 800, 1280];
export const IMAGE_QUALITY = 70;
export const OG_SIZE = { width: 1200, height: 630 };
export const FETCH_CONCURRENCY = 6;

// ids that would collide with the site's own folders
export const RESERVED_TOPIC_IDS = new Set(["guides", "media", "music"]);
export const RESERVED_SCENE_IDS = new Set(["audio"]);

export const AI_NOTICE = "Illustrations are AI-generated and narration is a synthetic voice.";
