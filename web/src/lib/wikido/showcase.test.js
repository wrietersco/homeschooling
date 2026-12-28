import { describe, expect, it } from "vitest";
import { roundDown, statFigures } from "./showcase";

describe("Wikido figures", () => {
  it("rounds down, never up", () => {
    expect([0, 9, 99, 109, 230, 999, 1007, 1199, 12345].map(roundDown))
      .toEqual(["", "9", "99", "100+", "230+", "990+", "1,000+", "1,100+", "12,300+"]);
  });
  it("shows whole hours and leaves out what is not known", () => {
    expect(statFigures({ hours: 9.9, pictures: 239 }).map((f) => f.value)).toEqual(["9+", "230+"]);
    expect(statFigures({ hours: null, pictures: 12 }).map((f) => f.key)).toEqual(["pictures"]);
    expect(statFigures({ hours: 0.6 })).toEqual([]);
    expect(statFigures(undefined)).toEqual([]);
  });
});
