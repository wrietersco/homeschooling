// Persona-shaped attempt logs, as lesson mode would write them: each persona's
// misspellings on two different days, plus a few words they get right. The
// strong speller gets all of their correct words.
import { PERSONAS } from "./phonicsPersonas.fixture";
import { assessAttempt } from "./phonicsAttempt";

export const NOW = Date.parse("2026-11-29T12:00:00Z");
const DAY = 86_400_000;

export function record(target, built, daysAgo, extra = {}) {
  const { kind } = assessAttempt(built, target);
  return {
    childId: "kid", target, built, classification: kind, rung: 0, solved: built === target,
    at: new Date(NOW - daysAgo * DAY), ...extra,
  };
}

export function personaLog(persona) {
  const wrong = PERSONAS[persona].filter(([t, b]) => t !== b);
  const right = PERSONAS[persona].filter(([t, b]) => t === b);
  // Spread over three weeks, one word every few hours, so each is its own try.
  const pairs = persona === "advanced"
    ? [...wrong, ...right, ...wrong.slice(0, 2)]
    : [...wrong, ...right.slice(0, 3), ...wrong];
  return pairs.map(([target, built], i) => record(target, built, 20 - (i * 19) / pairs.length));
}
