// Turns today's planner blocks into one list per child for the home page.
import { hourOf, hourLabel } from "@/lib/plannerGrid";

// A block with no (or only stale) target children belongs to everyone, the same
// rule the Activity Player uses.
export function planByChild(blocks, children) {
  const known = new Set(children.map((c) => c.id));
  const ordered = [...(blocks || [])].sort((a, b) => String(a.scheduledTime).localeCompare(String(b.scheduledTime)));
  return children.map((child) => ({
    child,
    items: ordered
      .filter((b) => {
        const ids = (b.targetChildren || []).filter((id) => known.has(id));
        return !ids.length || ids.includes(child.id);
      })
      .map((b) => ({
        id: b.id,
        title: b.activityTitle || "Activity",
        subject: b.subject || "",
        time: hourLabel(hourOf(b.scheduledTime)),
        done: b.status === "done",
      })),
  }));
}
