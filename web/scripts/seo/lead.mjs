// The answer-first opening of a page, chosen from the page's own words. Whole
// sentences only, never rewritten and never invented.

export const splitSentences = (text) => String(text || "").split(/(?<=[.!?]["'”’)]*)\s+(?=\S)/).map((s) => s.trim()).filter(Boolean);

const countWords = (s) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

// sentences that only make sense inside the app ("Tap each part…")
const APP_ONLY = [
  /(^|[,;:—–]\s*|\b(and|then)\s+)(tap|click|swipe)\s+(on\b|each\b|around\b|every\b|a\b|the\s+(?!water))/i,
  /(^|[,;:—–]\s*|\b(and|then)\s+)step\s+(inside|into|deeper)\b/i,
  /\bspin the (globe|earth)\b|\bgive the earth a spin\b|\bglowing spot\b|\bzoom in close\b|(^|—\s*)zoom in to\b/i,
];
export const isAppOnly = (s) => APP_ONLY.some((re) => re.test(s));

// text for a static page: the same words without the in-app instructions
export function withoutAppOnly(text) {
  const all = splitSentences(text);
  const kept = all.filter((s) => !isAppOnly(s));
  return kept.length === all.length ? String(text || "").trim() : kept.join(" ");
}

const INVITATION = /^(tap into\b|we['’]ll (watch|see|explore|look)\b|let['’]s|get\b|prepare\b|look\b|explore\b|discover\b|find\b|watch\b|see\b|dive\b|step\b|come\b|imagine\b|jump\b|pull\b|journey\b|travel\b|shh\b|listen\b|wow\b|brr+\b|mmm+\b|merhaba\b|hop\b|down, down\b|here (are|is)\b|down here\b)/i;
const GREETING = /^(welcome|hello|meet|you['’]ve landed)\b/i;
// a first sentence that leans on something said before is no answer on its own
const DANGLING = /^(it|it['’]s|its|they|they['’]re|their|these|those|that|he|she|each|one|another|here|instead|but|so|and|also|then|up here|inside(?=,)|this(?!\s+is\s+(?!like\b)))\b|\b(of|like) (them|these|those)[.!]/i;
// after a skipped sentence, more openings have lost what they point to
const AFTER_GAP = /^(this\b|like all\b)/i;

// does the sentence tell the reader something?
export function isInformative(s) {
  if (isAppOnly(s) || /(\?|\.\.\.|…)["'”’)]*$/.test(s) || countWords(s) < 5) return false;
  if (INVITATION.test(s) || /\blet['’]s\b|,\s*discover\b/i.test(s)) return false;
  // "Welcome to Asia, the biggest continent on Earth!" says something; "Welcome to our lab!" does not
  if (GREETING.test(s) && !/,\s+(a|an|the|one of|[A-Z]?\p{L}+['’]s)\b/u.test(s)) return false;
  return true;
}

const MAX_WORDS = 60;
const MIN_WORDS = 12;

function take(candidates, chosen) {
  let words = chosen.reduce((n, s) => n + countWords(s), 0);
  for (const [i, s] of candidates.entries()) {
    if (chosen.length >= 3) break;
    // a sentence that points back needs the one before it in the lead too
    const follows = chosen.length > 0 && chosen.at(-1) === candidates[i - 1];
    if (!isInformative(s) || (!follows && (DANGLING.test(s) || ((i > 0 || chosen.length > 0) && AFTER_GAP.test(s))))) continue;
    if (chosen.length && words + countWords(s) > MAX_WORDS) break;
    chosen.push(s);
    words += countWords(s);
  }
  return chosen;
}

// → { sentences, lead, rest }: `rest` is the narration still to show under the
// picture. `cards` are the scene's card texts, used when the narration says too
// little on its own.
export function pickLead(narration, cards = []) {
  const all = splitSentences(narration);
  const chosen = take(all, []);
  const fromNarration = new Set(chosen);
  const short = () => chosen.reduce((n, s) => n + countWords(s), 0) < MIN_WORDS;
  for (const card of cards) {
    if (!short()) break;
    take(splitSentences(card), chosen);
  }
  // nothing better anywhere: the narration as it stands, minus app instructions
  if (!chosen.length) {
    for (const s of all.filter((x) => !isAppOnly(x)).slice(0, 2)) {
      chosen.push(s);
      fromNarration.add(s);
    }
  }
  return {
    sentences: chosen,
    lead: chosen.join(" "),
    rest: all.filter((s) => !fromNarration.has(s) && !isAppOnly(s)).join(" "),
  };
}

// a meta description: whole sentences while they fit, else cut at a clause
export function summary(sentenceList, max = 158) {
  let out = "";
  for (const s of sentenceList) {
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  if (out) return out;
  const first = sentenceList[0] || "";
  const head = first.slice(0, max - 1);
  const clause = Math.max(head.lastIndexOf(", "), head.lastIndexOf("; "), head.lastIndexOf(" — "), head.lastIndexOf(": "));
  if (clause >= 60) return `${head.slice(0, clause)}.`;
  return `${head.slice(0, head.lastIndexOf(" ")).replace(/[,;:\s—-]+$/, "")}…`;
}
