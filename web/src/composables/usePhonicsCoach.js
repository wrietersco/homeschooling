// Sound Splash's coach: lesson mode ("Spell a word"), the help ladder and the
// attempt log. The view tells it what is on the canvas; it decides what help to
// show and what to record. It never judges a real word in free play: there help
// is only given when asked, and only for builds that aren't words yet.
import { computed, ref } from "vue";
import { assessAttempt, suggestWords } from "@/lib/phonicsAttempt";
import { SETTLE_MS, createSettleCelebrator } from "@/lib/phonicsCelebration";
import { hintFor, nextRung, playerSteps } from "@/lib/phonicsHelp";
import { analyseRow } from "@/lib/phonicsRules";
import { SENTENCES } from "@/lib/phonicsSentences";
import { pictureFor } from "@/lib/phonicsTargets";

// In a lesson, help offers itself once per word, and only after a longer pause
// than a celebration needs — a child hunting for a block isn't stuck.
export const AUTO_HELP_MS = SETTLE_MS * 2;
const RECENT_WORDS = 20;

// What a row holds, as the coach reads it: `segments` from analyseRow.
function reading(ids, lesson) {
  const segments = analyseRow(ids);
  const joined = segments.map((s) => s.spelling).join("");
  // Free play helps with the first part that isn't a word yet.
  const unfinished = segments.find((s) => !s.word && s.spelling.length > 1)?.spelling ?? "";
  return { segments, joined, unfinished, built: lesson ? joined : unfinished };
}

// play(steps)      sound out steps through the step player
// record(entry)    one attempt-log record (lib/phonicsLog.js)
// getChildId()     who is playing in free play ("" = unknown: nothing logged)
export function usePhonicsCoach({ play, record, getChildId }) {
  const lesson = ref(null); // { childId, targets, index, rung, solved }
  const card = ref(null); // the hint on screen: { key, hint, assessment, choices }
  const rows = ref([]); // [{ key, ids }]
  const memory = ref(new Map()); // free play, per row: { rung, chosen, solved }
  const logged = new Map(); // row key → what was last recorded
  let recent = [];
  let attempt = null; // the lesson word's latest settled build
  let touched = null; // the row the child changed last
  const listeners = new Set(); // the voice buddy, when it is on
  const emit = (event) => listeners.forEach((fn) => fn(event));

  const target = computed(() => lesson.value?.targets[lesson.value.index] ?? null);
  const rowFor = (key) => rows.value.find((r) => r.key === key);
  const remembered = (key) => memory.value.get(key) ?? { rung: 0, chosen: "", solved: false };
  const remember = (key, patch) => memory.value.set(key, { ...remembered(key), ...patch });

  /* ── Attempt log ──────────────────────────────────────────────────────── */
  function write(entry) {
    record(entry);
    if (lesson.value) attempt = { ...entry };
  }

  function logSettled(key) {
    const row = rowFor(key);
    if (!row || row.ids.length < 2) return;
    const { segments, joined } = reading(row.ids, true);
    if (joined.length < 2) return;
    const childId = lesson.value?.childId || getChildId();
    let entry;
    if (lesson.value) {
      const word = target.value.word;
      const { kind } = assessAttempt(joined, word);
      entry = { target: word, built: joined, classification: kind, rung: lesson.value.rung, solved: kind === "correct" };
    } else {
      const { chosen, rung } = remembered(key);
      const kind = chosen ? assessAttempt(joined, chosen).kind : segments.every((s) => s.word) ? "word" : "invented";
      entry = {
        target: chosen || null,
        built: chosen ? joined : segments.map((s) => s.spelling).join(" "),
        classification: kind,
        rung,
        solved: kind === "correct",
      };
    }
    const signature = `${entry.target}|${entry.built}`;
    if (logged.get(key) === signature) return;
    logged.set(key, signature);
    write({ childId, ...entry });
  }

  // A lesson word left unsolved after more help than its last record shows.
  function logAbandoned() {
    const l = lesson.value;
    if (l && attempt && !l.solved && l.rung > attempt.rung) record({ ...attempt, rung: l.rung });
    attempt = null;
  }

  /* ── Help ─────────────────────────────────────────────────────────────── */
  function canHelp(key) {
    const row = rowFor(key);
    if (!row) return false;
    if (lesson.value) return !lesson.value.solved;
    const { chosen, solved } = remembered(key);
    if (chosen) return !solved;
    return Boolean(reading(row.ids, false).unfinished);
  }

  function show(key, rung, { assessment = null, choices = [] } = {}) {
    const row = rowFor(key);
    const hint = hintFor(rung, assessment);
    card.value = { key, hint, assessment, choices };
    play(playerSteps(hint.play, { ids: row.ids, target: assessment?.target, owner: key }));
  }

  // One tap, one rung.
  function help(key) {
    if (!canHelp(key)) return;
    const row = rowFor(key);
    if (lesson.value) {
      const assessment = assessAttempt(reading(row.ids, true).joined, target.value.word);
      if (assessment.kind !== "correct") lesson.value.rung = nextRung(lesson.value.rung, { lesson: true });
      show(key, lesson.value.rung, { assessment });
      return;
    }
    const { rung, chosen } = remembered(key);
    const next = nextRung(rung, { chosen: Boolean(chosen) });
    const built = reading(row.ids, false).built || reading(row.ids, true).joined;
    if (next === 4) {
      const choices = suggestWords(built, { recent, prefer: (w) => Boolean(pictureFor(w)) })
        .map(({ word }) => ({ word, picture: pictureFor(word) }));
      remember(key, { rung: next });
      if (choices.length) show(key, 4, { choices });
      else show(key, 1); // nothing to offer: hear it again
      return;
    }
    remember(key, { rung: next });
    show(key, next, { assessment: chosen ? assessAttempt(reading(row.ids, true).joined, chosen) : null });
  }

  // Free play: the child picked the picture of the word they meant. The next
  // clue waits for the next tap.
  function choose(word) {
    if (card.value?.pick) {
      const { pick } = card.value;
      card.value = null;
      pick(word);
      return;
    }
    const key = card.value?.key;
    if (key === undefined) return;
    remember(key, { chosen: word, solved: false });
    card.value = null;
    play([{ kind: "word", text: word, tileIdxs: [] }]);
  }

  // "Something else": no guessing — praise the building and start over.
  function somethingElse() {
    if (card.value?.pick) {
      card.value = null;
      emit({ type: "none-picked" });
      return;
    }
    const key = card.value?.key;
    if (key !== undefined) memory.value.delete(key);
    card.value = null;
    play([{ kind: "word", text: SENTENCES.greatBuilding, tileIdxs: [] }]);
  }

  /* ── Which word? ──────────────────────────────────────────────────────── */
  // The voice buddy isn't sure which word it heard: show each one's picture, say
  // it, and let the child tap. Nothing is chosen until they do.
  function sayChoices(choices) {
    play([hintFor(4).text, ...choices.map((c) => c.word)].map((text) => ({ kind: "word", text, tileIdxs: [] })));
  }

  function offerTargets(childId, words) {
    const choices = words.map((word) => ({ word, picture: pictureFor(word) }));
    card.value = {
      key: null,
      hint: hintFor(4),
      assessment: null,
      choices,
      pick: (word) => {
        startVoiceLesson(childId, word);
        emit({ type: "picked", word });
      },
    };
    sayChoices(choices);
  }

  function replayHint() {
    const c = card.value;
    if (c?.pick) return sayChoices(c.choices);
    const row = c && rowFor(c.key);
    if (row) play(playerSteps(c.hint.play, { ids: row.ids, target: c.assessment?.target, owner: c.key }));
  }

  /* ── Settling ─────────────────────────────────────────────────────────── */
  function settled(key) {
    const row = rowFor(key);
    if (!row) return;
    const { segments, joined } = reading(row.ids, true);
    recent = [...segments.map((s) => s.word).filter(Boolean), ...recent].slice(0, RECENT_WORDS);
    const l = lesson.value;
    const wanted = l ? target.value.word : remembered(key).chosen;
    logSettled(key);
    if (!wanted || joined !== wanted) return;
    const already = l ? l.solved : remembered(key).solved;
    if (l) l.solved = true;
    else remember(key, { solved: true });
    card.value = null;
    if (!already) emit({ type: "solved", key, word: wanted });
  }

  // A row left alone for a while. The buddy offers help itself when it is on.
  function offerHelp(key) {
    if (rowFor(key)) emit({ type: "pause", key });
    if (listeners.size) return;
    const l = lesson.value;
    const row = rowFor(key);
    if (!l || l.solved || l.rung > 0 || !row) return;
    const { joined } = reading(row.ids, true);
    if (joined === target.value.word || joined.length < 2) return;
    // Wait until the build is nearly as long as the word has sounds.
    if (joined.length < assessAttempt(joined, target.value.word).boxes.length - 1) return;
    help(key);
  }

  const settleTracker = createSettleCelebrator({ onSettle: settled });
  const helpTracker = createSettleCelebrator({ onSettle: offerHelp, delayMs: AUTO_HELP_MS });

  /* ── Canvas ───────────────────────────────────────────────────────────── */
  function sync(next) {
    for (const { key, ids } of next) {
      if (rowFor(key)?.ids.join() !== ids.join()) touched = key;
    }
    rows.value = next.map(({ key, ids }) => ({ key, ids: [...ids] }));
    const tracked = rows.value.map(({ key, ids }) => ({ key, signature: ids.join(" "), words: [] }));
    settleTracker.sync(tracked);
    helpTracker.sync(tracked);
    for (const key of memory.value.keys()) if (!rowFor(key)) memory.value.delete(key);
    for (const key of logged.keys()) if (!rowFor(key)) logged.delete(key);
    // A card about a vanished row goes; picture choices go stale with any edit.
    if (card.value && !card.value.pick && !rowFor(card.value.key)) card.value = null;
  }

  /* ── Lesson ───────────────────────────────────────────────────────────── */
  function sayTarget() {
    if (target.value) play([{ kind: "word", text: target.value.word, tileIdxs: [] }]);
  }

  function reset() {
    card.value = null;
    memory.value = new Map();
    logged.clear();
  }

  function startLesson(childId, targets, { voice = false } = {}) {
    if (!targets.length) return;
    logAbandoned();
    reset();
    lesson.value = { childId, targets, index: 0, rung: 0, solved: false, voice };
    sayTarget();
  }

  // The child said which word they are making: a one-word lesson around the
  // blocks already there.
  function startVoiceLesson(childId, word) {
    startLesson(childId, [{ word, picture: pictureFor(word) }], { voice: true });
    const done = rows.value.find((r) => reading(r.ids, true).joined === word);
    if (done) settled(done.key);
  }

  /* ── For the voice buddy ──────────────────────────────────────────────── */
  // What is on the canvas. It never carries a letter of the target word: only
  // what the child built and how that is going.
  function board() {
    const l = lesson.value;
    return rows.value.map((row) => {
      const { segments, joined } = reading(row.ids, true);
      const entry = {
        row: row.key,
        letters: segments.map((s) => s.spelling).join(" "),
        realWord: segments.length > 0 && segments.every((s) => s.word),
        latest: row.key === touched,
      };
      if (!l) return entry;
      const a = assessAttempt(joined, target.value.word);
      return { ...entry, result: a.kind, soundsRight: a.rightSounds, soundsInWord: a.boxes.length };
    });
  }

  // One rung on the ladder, for the row being worked on.
  function nextHint() {
    const key = [touched, ...rows.value.map((r) => r.key)].find((k) => rowFor(k) && canHelp(k));
    if (key === undefined) return null;
    help(key);
    return card.value;
  }

  // Next word, wrapping round at the end of the list.
  function nextWord() {
    const l = lesson.value;
    if (!l) return;
    logAbandoned();
    reset();
    Object.assign(l, { index: (l.index + 1) % l.targets.length, rung: 0, solved: false });
    sayTarget();
  }

  function stopLesson() {
    logAbandoned();
    reset();
    lesson.value = null;
  }

  return {
    lesson,
    target,
    card,
    canHelp,
    help,
    choose,
    somethingElse,
    replayHint,
    closeCard: () => (card.value = null),
    startLesson,
    startVoiceLesson,
    offerTargets,
    choosing: () => Boolean(card.value?.pick),
    board,
    nextHint,
    listen(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    nextWord,
    stopLesson,
    sayTarget,
    sync,
    // The row's golden speaker counts as "I'm done".
    settleNow: (key) => settleTracker.now(key),
    hold() {
      settleTracker.hold();
      helpTracker.hold();
    },
    release() {
      settleTracker.release();
      helpTracker.release();
    },
    dispose() {
      logAbandoned();
      settleTracker.dispose();
      helpTracker.dispose();
    },
  };
}
