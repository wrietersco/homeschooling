import { describe, it, expect } from "vitest";
import { planByChild } from "./todayPlan";

const children = [{ id: "a", name: "Aisha" }, { id: "b", name: "Bilal" }];

describe("planByChild", () => {
  it("gives each child their own and shared blocks, earliest first", () => {
    const rows = planByChild(
      [
        { id: "2", activityTitle: "Maths", scheduledTime: "11:00", targetChildren: ["b"], status: "done" },
        { id: "1", activityTitle: "Qaida", scheduledTime: "09:30", targetChildren: [] },
        { id: "3", activityTitle: "Story", scheduledTime: "14:00", targetChildren: ["gone"] },
      ],
      children,
    );
    expect(rows[0].items.map((i) => i.title)).toEqual(["Qaida", "Story"]);
    expect(rows[1].items.map((i) => i.title)).toEqual(["Qaida", "Maths", "Story"]);
    expect(rows[1].items[1]).toMatchObject({ time: "11 AM", done: true });
  });
});
