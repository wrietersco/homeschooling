// Activity content service — triggers server-side generation of the ready-to-do
// content (flashcards / qaida drills / story) and returns the structured payload.
import { callable } from "@/lib/callable";

const _generateActivityContent = callable("generateActivityContent");
const _deleteActivityContent = callable("deleteActivityContent");
const _backfillActivityContent = callable("backfillActivityContent", { timeout: 540000 });
const _requestContentBackfill = callable("requestContentBackfill");
const _stopContentBackfill = callable("stopContentBackfill");

// `guidance` is the parent's optional free-text direction for this (re)generation
// — why they're regenerating and what to change. Capped at 6000 chars server-side.
export async function generateActivityContent(activityId, guidance = "") {
  const res = await _generateActivityContent({ activityId, guidance });
  return res.data;
}

// Delete the generated content for a single activity, returning it to the
// "no content yet" state. Owner/parent only.
export async function deleteActivityContent(activityId) {
  const res = await _deleteActivityContent({ activityId });
  return res.data;
}

// Fill content for all activities missing it. Processes one batch; returns
// { total, processed, remaining } so the caller can loop until remaining === 0.
export async function backfillActivityContent(limit = 6) {
  const res = await _backfillActivityContent({ limit });
  return res.data;
}

// Ask the server to (re)start a backfill for the caller's family. Returns
// immediately — a scheduled worker drains it server-side (like the syllabus
// builder). Progress lives at families/{familyId}/meta/contentBackfill.
//   force=true  → REGENERATE: overwrite content activities already have.
//   subjectId   → scope the run to one subject (optional).
//   types       → scope the run to one or more activity types (optional).
//   guidance    → parent's free-text direction for the run (why / what to fix),
//                 capped at 6000 chars server-side (optional).
// Default (no args) fills only activities missing content — and is what the
// progress card's Resume calls, so it must keep working with zero arguments.
export async function requestContentBackfill({ force = false, subjectId = "", types = [], guidance = "" } = {}) {
  const res = await _requestContentBackfill({ force, subjectId, types, guidance });
  return res.data;
}

// Stop an in-flight content backfill for the caller's family. The server marks
// the run cancelled; the scheduled worker halts within one activity.
export async function stopContentBackfill() {
  const res = await _stopContentBackfill({});
  return res.data;
}

// Plan-first layer: design a coherent per-subject learning arc (the "canvas")
// that content generation then reads. Pass a subjectId to plan just one subject.
// Runs inline with live progress on agentRuns (type "contentplan").
const _requestContentPlanning = callable("requestContentPlanning", { timeout: 540000 });
export async function requestContentPlanning(subjectId = "") {
  const res = await _requestContentPlanning(subjectId ? { subjectId } : {});
  return res.data;
}

// QA sample: generate content for the first N activities of ONE subject so a
// parent/QA tester can quality-check the impact before a full run. Returns the
// generated items. Best with a plan already built for that subject.
const _requestContentSample = callable("requestContentSample", { timeout: 540000 });
export async function requestContentSample(subjectId, limit = 6, guidance = "") {
  const res = await _requestContentSample({ subjectId, limit, guidance });
  return res.data;
}

// Retry a bounded batch of activities that previously FAILED (carry a
// contentError). Returns { processed, generated, remaining, items }. Optionally
// scope to one subject. Call again to chip through a large backlog.
const _regenerateFailedContent = callable("regenerateFailedContent", { timeout: 540000 });
export async function regenerateFailedContent(subjectId = "", limit = 10, guidance = "") {
  const res = await _regenerateFailedContent({ ...(subjectId ? { subjectId } : {}), limit, guidance });
  return res.data;
}
