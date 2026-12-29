import { callable } from "@/lib/callable";

// AI explanation of where a single activity sits in the overall plan — for
// parents who guide the child without seeing the full planner/syllabus.
export const getActivityJourney = (activityId) =>
  callable("getActivityJourney")({ activityId }).then((r) => r.data);

// Manually rebuild the single-source-of-truth knowledge brief.
export const rebuildKnowledgeBrief = () =>
  callable("rebuildKnowledgeBrief")({}).then((r) => r.data);
