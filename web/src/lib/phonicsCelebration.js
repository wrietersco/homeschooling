// Celebrate FINISHED words only. A child building "teacher" passes through
// "tea" and "teach"; a row is celebrated once it has settled (no change for a
// moment, and no block in the child's hand), or on request from its speaker.
export const SETTLE_MS = 1800;

// onCelebrate(key, { words, newWords }) — `words` are the row's real words,
// `newWords` those this row hasn't been credited with yet (drives the score).
// onSettle(key) — any row, word or not, has settled (or its speaker was
// pressed); lesson help and the attempt log listen here.
export function createSettleCelebrator({ onCelebrate = () => {}, onSettle = () => {}, delayMs = SETTLE_MS }) {
  const rows = new Map(); // key → { signature, words, credited, pending, timer }
  let held = false;

  function disarm(row) {
    clearTimeout(row.timer);
    row.timer = 0;
  }

  function arm(key, row) {
    disarm(row);
    if (row.pending && !held) row.timer = setTimeout(() => settle(key), delayMs);
  }

  // Credit the words not yet counted for this row (repeats count separately).
  function credit(row) {
    const left = [...row.credited];
    const fresh = row.words.filter((w) => {
      const at = left.indexOf(w);
      if (at < 0) return true;
      left.splice(at, 1);
      return false;
    });
    row.credited.push(...fresh);
    return fresh;
  }

  function settle(key, { replay = false } = {}) {
    const row = rows.get(key);
    if (!row) return;
    disarm(row);
    row.pending = false;
    const newWords = credit(row);
    if (newWords.length || (replay && row.words.length)) onCelebrate(key, { words: [...row.words], newWords });
    onSettle(key);
  }

  return {
    // The rows now on the canvas: [{ key, signature, words }]. A changed
    // signature restarts that row's wait; a vanished row is forgotten.
    sync(list) {
      const seen = new Set();
      for (const { key, signature, words } of list) {
        seen.add(key);
        let row = rows.get(key);
        if (row && row.signature === signature) continue;
        if (!row) rows.set(key, (row = { credited: [], timer: 0 }));
        Object.assign(row, { signature, words, pending: true });
        arm(key, row);
      }
      for (const [key, row] of rows) {
        if (seen.has(key)) continue;
        disarm(row);
        rows.delete(key);
      }
    },
    // The row's speaker was pressed: celebrate now, even if already celebrated.
    now: (key) => settle(key, { replay: true }),
    // A block is being dragged: nothing is finished yet.
    hold() {
      held = true;
      rows.forEach(disarm);
    },
    release() {
      held = false;
      rows.forEach((row, key) => arm(key, row));
    },
    dispose() {
      rows.forEach(disarm);
      rows.clear();
    },
  };
}
