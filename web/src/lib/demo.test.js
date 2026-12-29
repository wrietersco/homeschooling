import { describe, it, expect, afterEach } from "vitest";
import { demoSwitch, isDemoPath, templateDateKey, localDateKey, demoBlocks, TEMPLATE_WEEK } from "./demo";

const tz = process.env.TZ;
afterEach(() => { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; });

describe("the demo switch", () => {
  it("is off in a production build unless set to exactly true", () => {
    expect(demoSwitch({ DEV: false })).toBe(false);
    expect(demoSwitch({ DEV: false, VITE_DEMO_ENABLED: "" })).toBe(false);
    expect(demoSwitch({ DEV: false, VITE_DEMO_ENABLED: "1" })).toBe(false);
    expect(demoSwitch({ DEV: false, VITE_DEMO_ENABLED: "true" })).toBe(true);
  });
  it("is on in development unless turned off", () => {
    expect(demoSwitch({ DEV: true })).toBe(true);
    expect(demoSwitch({ DEV: true, VITE_DEMO_ENABLED: "false" })).toBe(false);
  });
  it("recognises only /demo and what is below it", () => {
    expect(isDemoPath("/demo")).toBe(true);
    expect(isDemoPath("/demo/planner")).toBe(true);
    expect(isDemoPath("/demonstration")).toBe(false);
    expect(isDemoPath("/planner")).toBe(false);
  });
});

describe("mapping a date to the template week", () => {
  it("keeps the template week as it is", () => {
    for (const day of TEMPLATE_WEEK) expect(templateDateKey(day)).toBe(day);
  });
  it.each([
    ["2026-12-28", "2026-01-05"], // Monday
    ["2027-01-03", "2026-01-11"], // Sunday, across a year
    ["2027-01-04", "2026-01-05"], // Monday after it
    ["2026-05-31", "2026-01-11"], // Sunday, last day of a month
    ["2026-06-01", "2026-01-05"], // Monday, first day of the next
    ["2028-02-29", "2026-01-06"], // leap day, a Tuesday
    ["2025-12-31", "2026-01-07"], // before the template
  ])("%s shows %s", (date, template) => expect(templateDateKey(date)).toBe(template));

  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago", "America/Sao_Paulo", "Europe/London", "Asia/Karachi"])(
    "does not depend on the time zone (%s), clock changes included",
    (zone) => {
      process.env.TZ = zone;
      expect(templateDateKey("2026-03-29")).toBe("2026-01-11");
      expect(templateDateKey("2026-10-25")).toBe("2026-01-11");
      expect(templateDateKey("2026-03-30")).toBe("2026-01-05");
    },
  );

  it("reads today's date from the visitor's own clock", () => {
    const instant = new Date("2026-06-30T23:30:00Z");
    process.env.TZ = "Asia/Karachi";
    expect(localDateKey(instant)).toBe("2026-07-01");
    process.env.TZ = "America/New_York";
    expect(localDateKey(instant)).toBe("2026-06-30");
  });
});

describe("block status in the demo", () => {
  const blocks = [{ id: "a", status: "planned" }, { id: "b", status: "done" }];
  const statuses = (date, today) => demoBlocks(blocks, date, today).map((b) => b.status);
  it("is done before today and planned from today on", () => {
    expect(statuses("2026-06-30", "2026-07-01")).toEqual(["done", "done"]);
    expect(statuses("2026-07-01", "2026-07-01")).toEqual(["planned", "planned"]);
    expect(statuses("2027-01-01", "2026-12-31")).toEqual(["planned", "planned"]);
  });
  it("does not change the stored blocks", () => {
    demoBlocks(blocks, "2026-01-01", "2026-07-01");
    expect(blocks[0].status).toBe("planned");
  });
});
