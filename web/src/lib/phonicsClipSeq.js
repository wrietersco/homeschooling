// Plays a row's sound clips one after another, then calls onDone — which is
// where the joined WORD gets spoken. The chain must never stall: a clip whose
// "ended"/"error" event never arrives (stalled network, a browser that parks
// play() until a gesture) used to freeze it silently, so the child never heard
// the word. Every clip therefore has a watchdog that moves on regardless.
export const CLIP_WATCHDOG_MS = 2500;

// createAudio(unit) → HTMLAudioElement-like; setTimer/clearTimer are injectable
// for tests. Returns cancel().
export function playClipSequence(units, { createAudio, gap = 220, onEach = null, onDone = null, setTimer = setTimeout, clearTimer = clearTimeout } = {}) {
  let cancelled = false;
  let i = 0;
  let gapTimer = 0;
  let current = null;
  let watchdog = 0;

  const step = () => {
    if (cancelled) return;
    if (i >= units.length) {
      if (onDone) onDone();
      return;
    }
    const unit = units[i++];
    if (onEach) onEach(unit);
    let advanced = false;
    const next = () => {
      if (advanced || cancelled) return;
      advanced = true;
      clearTimer(watchdog);
      gapTimer = setTimer(step, gap);
    };
    watchdog = setTimer(next, CLIP_WATCHDOG_MS);
    try {
      const a = createAudio(unit);
      current = a;
      a.onended = next;
      a.onerror = next;
      const p = a.play();
      if (p && typeof p.catch === "function") p.catch(next);
    } catch {
      next();
    }
  };
  step();

  return () => {
    cancelled = true;
    clearTimer(gapTimer);
    clearTimer(watchdog);
    try { current?.pause?.(); } catch { /* ignore */ }
  };
}
