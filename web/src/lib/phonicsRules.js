// Pronunciation rules for the Phonics Playground — the "smart blending"
// engine. When a child joins blocks into a row, the row is not sounded out
// tile-by-tile; this module groups the tiles into pronunciation UNITS and
// picks the right sound for each, applying beginner phonics rules:
//
//   • Digraph formation: adjacent single-letter tiles that spell one sound
//     blend into it — c+h, s+h, t+h, n+g, c+k, and the vowel teams ai, oa,
//     ee, oo, oi, ow, ar, or, er (+ trigraphs igh, air, ear).
//   • q+u say /kw/ together; a q without its u says /k/ (so "qeen" sounds
//     different from "queen" and the child can hear the gap).
//   • ph → /f/, wh → /w/, aw → /or/, ew → /oo/, oy → /oi/.
//   • c+h pronunciation: /ch/ by default; /k/ in the Greek-origin word
//     family (school, echo, chemistry, …) — decided by lexicon, position
//     aware (word start defaults to /ch/; "lunch" stays /ch/).
//   • Soft c: c before e/i/y says /s/ (face, city, mice).
//   • Soft g: g before e/i/y says /j/ in known soft-g words (gem, magic,
//     fridge); hard-g exceptions (get, girl, give) are lexicon-listed.
//   • Magic e: V+C+e at word end → long vowel + silent e (cake, bike,
//     home); irregulars (have, love, come) keep the short vowel.
//   • Final e: silent after a vowel-team sound (care, more); says /ee/ when
//     it is the word's only vowel (me, she, we).
//   • Final y: /igh/ when the word's only vowel (my, try, sky); /ee/ when
//     another vowel exists (happy, city).
//   • ow disambiguation: /ow/ as in cow by default, /oa/ sound in known
//     long-o words (snow, yellow, window).
//
// Pure data-in/data-out over sound ids — fully unit-tested (see
// phonicsRules.test.js). The view plays each unit's clip and highlights all
// of the unit's tiles at once, so the child SEES which blocks merged.
//
// These rules only drive the recorded sound clips. They never produce text for
// a speech voice: only real words are spoken (see phonicsPlayback.js).

import { HEART_WORDS, SPACE_ID, SOUND_BY_ID, WORDS, spellingForIds, wordForIds } from "./phonicsData";

// Words where "ch" is pronounced /k/ (Greek-origin family).
export const CH_SAYS_K = new Set([
  "school", "scheme", "scholar", "chemistry", "chorus", "choir", "christmas",
  "chrome", "chronic", "chronicle", "anchor", "echo", "ache", "stomach",
  "monarch", "orchid", "character", "technology", "sceptre", "scepter",
]);

// Words where "ow" is the long-o sound /oa/ rather than /ow/ as in cow.
export const OW_SAYS_OA = new Set([
  "snow", "low", "show", "grow", "blow", "flow", "glow", "slow", "throw",
  "tow", "row", "own", "bowl", "elbow", "below", "follow", "hollow",
  "yellow", "mellow", "pillow", "window", "shadow", "shallow", "meadow",
  "sparrow", "barrow", "arrow", "narrow", "rainbow", "snowman", "willow",
]);

// Words where g before e/i/y is SOFT (/j/).
export const SOFT_G_WORDS = new Set([
  "gem", "giant", "gentle", "germ", "generate", "gentle", "magic", "tragic",
  "page", "cage", "rage", "sage", "wage", "age", "huge", "edge", "hedge",
  "ledge", "ridge", "bridge", "fridge", "dodge", "budge", "nudge", "fudge",
  "legend", "region", "angel", "gentry", "agenda", "gymnast",
]);

// Common hard-g words that would otherwise look soft (g before e/i/y).
export const HARD_G_WORDS = new Set([
  "get", "girl", "give", "gift", "guitar", "giggle", "gills", "geese",
  "giddy", "gear", "begin", "together", "finger", "tiger", "anger", "angle",
  "single", "jungle", "hungry", "angry", "biggest", "gather", "gadget",
]);

// Magic-e irregulars: final e stays silent but does NOT lengthen the vowel.
export const NO_MAGIC_E = new Set([
  "have", "give", "live", "love", "come", "some", "one", "done", "gone",
  "none", "above",
]);

// Vowel-team disambiguation lexicons.
// "ea" says short e in these words (head, bread) instead of /ee/.
export const EA_SAYS_E = new Set([
  "head", "bread", "dead", "ready", "steady", "heavy", "health", "wealth",
  "weather", "feather", "leather", "breath", "sweat", "threat", "spread",
  "thread", "instead", "breadth",
]);
// "ou" says /oo/ in these words instead of /ow/.
export const OU_SAYS_OO = new Set(["you", "youth", "soup", "group"]);
// "ey" says long a in these words instead of /ee/.
export const EY_SAYS_AI = new Set(["they", "grey", "prey", "hey", "obey", "whey"]);

// Adjacent single-letter pairs that always form one sound (clip id per pair).
const PAIR_DIGRAPHS = {
  sh: "sh", th: "th", ng: "ng", ck: "ck",
  ai: "ai", oa: "oa", ee: "ee", oo: "oo", oi: "oi", ar: "ar", or: "or", er: "er",
};
const TRIGRAPHS = { igh: "igh", air: "air", ear: "ear" };

// Vowel-team clip ids — a final lone e is silent after one of these.
const VOWEL_TEAM_CLIPS = new Set(["ai", "oa", "ee", "oo", "oi", "ow", "ar", "or", "er", "air", "ear", "igh"]);
// Long-vowel clip for magic-e (a_e → ai sound, i_e → igh sound, …).
const LONG_FOR = { a: "ai", i: "igh", o: "oa", u: "oo", e: "ee" };
const VOWELS = "aeiou";

/**
 * Turn a row of sound ids into pronunciation units, left to right.
 * Each unit: { tileIdxs: [indices into the row], clip: soundId to play,
 *              label: human description, silent?: true }.
 * Silent units (magic-e, team-final e) cover their tile but play nothing.
 */
export function pronounceIds(ids) {
  const tokens = ids.map((id, i) => ({ id, glyph: (SOUND_BY_ID[id]?.letters || String(id)).toLowerCase(), i }));
  const word = tokens.map((t) => t.glyph).join("");
  const units = [];
  const consumed = new Array(ids.length).fill(false);
  const single = (t) => Boolean(t) && t.glyph.length === 1;

  // Vowel presence EXCLUDING the final tile (for final-y / final-e rules).
  const hasVowelBefore = (endExclusive) =>
    tokens.slice(0, endExclusive).some((t) => (single(t) && VOWELS.includes(t.glyph)) || VOWEL_TEAM_CLIPS.has(t.id));

  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    const next = tokens[i + 1];
    const next2 = tokens[i + 2];
    const isLast = i === tokens.length - 1;

    // ── Trigraph over three single tiles (igh, air, ear) ──────────────────
    if (single(t) && single(next) && single(next2)) {
      const tri = t.glyph + next.glyph + next2.glyph;
      if (TRIGRAPHS[tri]) {
        units.push({ tileIdxs: [i, i + 1, i + 2], clip: TRIGRAPHS[tri], label: tri });
        consumed[i] = consumed[i + 1] = consumed[i + 2] = true;
        i += 3;
        continue;
      }
    }

    // ── q + u → /kw/; a q without its u is just /k/ (a lone block still
    //    introduces itself as /kw/, the way q is taught) ─────────────────────
    if (t.glyph === "q") {
      const paired = single(next) && next.glyph === "u";
      const tileIdxs = paired ? [i, i + 1] : [i];
      units.push(
        paired || tokens.length === 1
          ? { tileIdxs, clip: "qu", label: "qu" }
          : { tileIdxs, clip: "c", label: "k (q without u)" },
      );
      tileIdxs.forEach((n) => (consumed[n] = true));
      i += tileIdxs.length;
      continue;
    }

    // ── c + h → one sound: /ch/ normally, /k/ in the Greek-origin family ──
    if (single(t) && t.glyph === "c" && single(next) && next.glyph === "h") {
      const kSound = CH_SAYS_K.has(word);
      units.push({ tileIdxs: [i, i + 1], clip: kSound ? "c" : "ch", label: kSound ? "k (ch says k)" : "ch" });
      consumed[i] = consumed[i + 1] = true;
      i += 2;
      continue;
    }
    // A ready-made "ch" tile is disambiguated the same way.
    if (t.glyph === "ch") {
      const kSound = CH_SAYS_K.has(word);
      units.push({ tileIdxs: [i], clip: kSound ? "c" : "ch", label: kSound ? "k (ch says k)" : "ch" });
      consumed[i] = true;
      i += 1;
      continue;
    }
    // Same for a ready-made "ow" tile.
    if (t.glyph === "ow") {
      const oa = OW_SAYS_OA.has(word);
      units.push({ tileIdxs: [i], clip: oa ? "oa" : "ow", label: oa ? "oa (ow says oa)" : "ow" });
      consumed[i] = true;
      i += 1;
      continue;
    }

    // ── Soft c: c before e/i/y says /s/ ───────────────────────────────────
    if (single(t) && t.glyph === "c" && single(next) && "eiy".includes(next.glyph)) {
      units.push({ tileIdxs: [i], clip: "s", label: "s (soft c)" });
      consumed[i] = true;
      i += 1;
      continue;
    }

    // ── Soft g: g before e/i/y says /j/ — in listed soft-g words, or in any
    // known dictionary word that isn't a hard-g exception (get, girl, give…) ──
    if (
      single(t) && t.glyph === "g" && single(next) && "eiy".includes(next.glyph) &&
      (SOFT_G_WORDS.has(word) || (WORDS.has(word) && !HARD_G_WORDS.has(word)))
    ) {
      units.push({ tileIdxs: [i], clip: "j", label: "j (soft g)" });
      consumed[i] = true;
      i += 1;
      continue;
    }

    // ── Letter pairs → an existing sound (ay→ai, ea→ee, ie, oe→oa, ue→oo, ou, ey,
    //    ir/ur→er). Sound-based mapping: the pair is spelled with two letters
    //    but PRONOUNCED like an existing sound clip. ─────────────────────────
    if (single(t) && single(next)) {
      const pair = t.glyph + next.glyph;
      const after = tokens[i + 2];
      // "ie" is word-final or inflected (-ied) → long i; inside the word → /ee/.
      const ieFinal = i + 1 === tokens.length - 1 ||
        (i + 2 === tokens.length - 1 && after && after.glyph === "d");
      let teamClip = null;
      if (pair === "ay") teamClip = "ai";
      else if (pair === "ph") teamClip = "f";
      else if (pair === "wh") teamClip = "w";
      // "aw" before another vowel belongs to two syllables (a-way, a-wake).
      else if (pair === "aw" && !(after && "aeiouy".includes(after.glyph[0]))) teamClip = "or";
      else if (pair === "ew") teamClip = "oo";
      else if (pair === "oy") teamClip = "oi";
      else if (pair === "ea") teamClip = EA_SAYS_E.has(word) ? "e" : "ee";
      else if (pair === "ie") teamClip = ieFinal ? "igh" : "ee";
      else if (pair === "oe") teamClip = "oa";
      else if (pair === "ue") teamClip = "oo";
      else if (pair === "ou") teamClip = OU_SAYS_OO.has(word) ? "oo" : "ow";
      else if (pair === "ey") teamClip = EY_SAYS_AI.has(word) ? "ai" : "ee";
      else if (pair === "ir" || pair === "ur") teamClip = "er";
      if (teamClip) {
        units.push({ tileIdxs: [i, i + 1], clip: teamClip, label: `${pair} → ${teamClip}` });
        consumed[i] = consumed[i + 1] = true;
        i += 2;
        continue;
      }
    }

    // ── Pair digraphs (incl. vowel teams) ─────────────────────────────────
    if (single(t) && single(next)) {
      const pair = t.glyph + next.glyph;
      if (pair === "ow") {
        const oa = OW_SAYS_OA.has(word);
        units.push({ tileIdxs: [i, i + 1], clip: oa ? "oa" : "ow", label: oa ? "oa (ow says oa)" : "ow" });
        consumed[i] = consumed[i + 1] = true;
        i += 2;
        continue;
      }
      if (PAIR_DIGRAPHS[pair]) {
        units.push({ tileIdxs: [i, i + 1], clip: PAIR_DIGRAPHS[pair], label: pair });
        consumed[i] = consumed[i + 1] = true;
        i += 2;
        continue;
      }
    }

    // ── Magic e before an inflection: canes, bikes, taped, baked. V+C+e then a
    //    final -s/-d lengthens the vowel just as in the bare word. Not when the
    //    consonant is a digraph (ashes, picked), or sibilant before -s (faces,
    //    boxes: the e is its own syllable), or for irregular bases (ones, does).
    if (
      single(t) && t.glyph === "e" && single(next) && (next.glyph === "s" || next.glyph === "d") &&
      i === tokens.length - 2 && tokens.length >= 4
    ) {
      const base = word.slice(0, -1);
      const prevUnit = units[units.length - 1];
      const vowelUnit = units[units.length - 2];
      const cons = prevUnit && prevUnit.tileIdxs.length === 1 ? tokens[prevUnit.tileIdxs[0]].glyph : "";
      const lone = vowelUnit && vowelUnit.tileIdxs.length === 1 ? tokens[vowelUnit.tileIdxs[0]].glyph : "";
      if (
        cons && !VOWELS.includes(cons) && cons !== "y" && LONG_FOR[lone] && VOWELS.includes(lone) &&
        !(next.glyph === "s" && "sxzcgj".includes(cons)) && !NO_MAGIC_E.has(base) && !HEART_WORDS.has(base)
      ) {
        units[units.length - 2] = { tileIdxs: vowelUnit.tileIdxs, clip: LONG_FOR[lone], label: `${lone} (magic e → long ${lone})` };
        units.push({ tileIdxs: [i], clip: "e", label: "silent e (magic e)", silent: true });
        consumed[i] = true;
        i += 1;
        continue;
      }
    }

    // ── Final e rules ─────────────────────────────────────────────────────
    if (isLast && single(t) && t.glyph === "e" && tokens.length >= 2) {
      const pushSilent = (label) => {
        units.push({ tileIdxs: [i], clip: "e", label, silent: true });
        consumed[i] = true;
        i += 1;
      };
      // Unit-shape helpers (units are sounds, so "ch" in ache = ONE consonant).
      const isLoneVowelUnit = (u) => u && u.tileIdxs.length === 1 && VOWELS.includes(tokens[u.tileIdxs[0]].glyph);
      const isVowelSoundUnit = (u) => u && (isLoneVowelUnit(u) || VOWEL_TEAM_CLIPS.has(u.clip));
      const prevUnit = units[units.length - 1];

      // Irregulars (have, love…): e silent, vowel unchanged.
      if (NO_MAGIC_E.has(word)) {
        pushSilent("silent e");
        continue;
      }
      // Magic e: exactly one consonant SOUND between a vowel and the final
      // e. A LONE vowel lengthens (cake); a vowel TEAM just silences the e
      // (house, noise — the team is already long). Looking at units (not
      // tile offsets) makes this work across digraphs: "ache" is a + [ch] +
      // e just like "cake" is c + a + k + e.
      if (prevUnit && !isVowelSoundUnit(prevUnit)) {
        const vowelUnit = units[units.length - 2];
        const vowelGlyph = vowelUnit && isLoneVowelUnit(vowelUnit) ? tokens[vowelUnit.tileIdxs[0]].glyph : null;
        if (vowelGlyph && LONG_FOR[vowelGlyph]) {
          units[units.length - 2] = { tileIdxs: vowelUnit.tileIdxs, clip: LONG_FOR[vowelGlyph], label: `${vowelGlyph} (magic e → long ${vowelGlyph})` };
          pushSilent("silent e (magic e)");
          continue;
        }
        if (vowelUnit && isVowelSoundUnit(vowelUnit)) {
          pushSilent("silent e");
          continue;
        }
      }
      // After a vowel-team sound the final e is silent (care, more, phone)…
      if (prevUnit && VOWEL_TEAM_CLIPS.has(prevUnit.clip)) {
        pushSilent("silent e");
        continue;
      }
      // …and so is the -ce / -ge ending (lace, page, bridge).
      if (prevUnit && /soft/.test(prevUnit.label)) {
        pushSilent("silent e");
        continue;
      }
      // Only vowel in the word → e says /ee/ (me, she, we).
      if (!hasVowelBefore(i)) {
        units.push({ tileIdxs: [i], clip: "ee", label: "ee (e says ee)" });
        consumed[i] = true;
        i += 1;
        continue;
      }
    }

    // ── Final y rules ─────────────────────────────────────────────────────
    if (isLast && single(t) && t.glyph === "y" && tokens.length >= 2) {
      if (!hasVowelBefore(i)) {
        units.push({ tileIdxs: [i], clip: "igh", label: "igh (y says eye)" });
      } else {
        units.push({ tileIdxs: [i], clip: "ee", label: "ee (y says ee)" });
      }
      consumed[i] = true;
      i += 1;
      continue;
    }

    // ── Default: the tile's own sound ─────────────────────────────────────
    units.push({ tileIdxs: [i], clip: t.id, label: t.glyph });
    consumed[i] = true;
    i += 1;
  }
  return units;
}

// Convenience: just the playable clip ids in order (skips silent units).
export function clipsForIds(ids) {
  return pronounceIds(ids).filter((u) => !u.silent).map((u) => u.clip);
}

// ── Reading a row ───────────────────────────────────────────────────────────
// Split a row into its space-free segments, each with its row position.
function segmentsOf(ids) {
  const segments = [];
  let start = 0;
  for (let i = 0; i <= ids.length; i++) {
    if (i < ids.length && ids[i] !== SPACE_ID) continue;
    if (i > start) segments.push({ start, ids: ids.slice(start, i) });
    start = i + 1;
  }
  return segments;
}

// Which tiles of a segment carry any of a heart word's tricky letters.
function trickyTiles(ids, letterIdxs, start) {
  const out = [];
  let from = 0;
  ids.forEach((id, i) => {
    const to = from + (SOUND_BY_ID[id]?.letters.length ?? 1);
    if (letterIdxs.some((n) => n >= from && n < to)) out.push(start + i);
    from = to;
  });
  return out;
}

// What a row of sound ids holds, one entry per space-free segment:
//   spelling  the letters exactly as the tiles show them
//   word      that spelling when it is a real word, otherwise ""
//   heart     tile indices of the tricky part when it is a heart word, else null
//   tileIdxs  the segment's tiles (row coordinates)
//   units     the audible sound units. Empty for heart words, whose
//             letter-by-letter sounds would mislead.
export function analyseRow(ids) {
  return segmentsOf(ids).map(({ start, ids: seg }) => {
    const word = wordForIds(seg);
    const tricky = HEART_WORDS.get(word);
    return {
      spelling: spellingForIds(seg),
      word,
      heart: tricky ? trickyTiles(seg, tricky, start) : null,
      tileIdxs: seg.map((_, i) => start + i),
      units: tricky
        ? []
        : pronounceIds(seg)
            .filter((u) => !u.silent)
            .map((u) => ({ ...u, tileIdxs: u.tileIdxs.map((i) => i + start) })),
    };
  });
}
