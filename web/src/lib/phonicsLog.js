// The attempt log: one compact record per settled attempt, written in batches.
// It holds the child's id and what they built — nothing else about them.
export const BATCH_SIZE = 10;
export const BATCH_WAIT_MS = 20_000;
export const MAX_BUILT = 24; // also enforced by firestore.rules

// write(records) persists a batch. A failed batch is dropped: the log must
// never get in the way of play (Firestore itself queues while offline).
export function createAttemptLog({ write, size = BATCH_SIZE, waitMs = BATCH_WAIT_MS, now = () => new Date() }) {
  let queue = [];
  let timer = 0;

  function flush() {
    clearTimeout(timer);
    timer = 0;
    if (!queue.length) return;
    const batch = queue;
    queue = [];
    new Promise((resolve) => resolve(write(batch)))
      .catch((e) => console.warn("[phonics] attempt log not saved:", e?.message || e));
  }

  function add({ childId, target = null, built, classification, rung = 0, solved = false }) {
    if (!childId || !built) return;
    queue.push({
      childId,
      target: target || null,
      built: built.slice(0, MAX_BUILT),
      classification,
      rung,
      solved: Boolean(solved),
      at: now(),
    });
    if (queue.length >= size) flush();
    else if (!timer) timer = setTimeout(flush, waitMs);
  }

  return { add, flush };
}
