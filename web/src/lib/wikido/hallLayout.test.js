import { describe, expect, it } from "vitest";
import { ringOffset, visiblePanels, panelPose, settleIndex, stepsTo, wrapIndex, panelCaption, corsImageUrl, VISIBLE, isPortrait, designSize, portraitPanelSize, portraitStepDeg } from "./hallLayout";

describe("portrait panels", () => {
  it("is portrait only when the screen is taller than wide", () => {
    expect(isPortrait(368 / 812)).toBe(true);
    expect(isPortrait(1)).toBe(false);
    expect(isPortrait(16 / 9)).toBe(false);
  });

  it("paints 3:4 when portrait and 4:3 otherwise", () => {
    expect(designSize(true)).toEqual({ W: 480, H: 640 });
    expect(designSize(false)).toEqual({ W: 640, H: 480 });
  });

  it("sizes the focused panel to about 70% of the screen width, 3:4, and caps it on short screens", () => {
    for (const aspect of [368 / 812, 390 / 844, 430 / 932]) {
      const vfov = 92;
      const { w, h } = portraitPanelSize({ aspect, vfovDeg: vfov });
      expect(h / w).toBeCloseTo(4 / 3);
      // on-screen share of the width: world width × focus scale over the visible width
      const dist = 9 * 0.96;
      const visibleW = 2 * dist * Math.tan((vfov * Math.PI) / 360) * aspect;
      expect((w * 1.1) / visibleW).toBeCloseTo(0.70, 2);
    }
    // 360×640: the height cap wins, so the panel is narrower than 78% of the width
    const short = portraitPanelSize({ aspect: 360 / 640, vfovDeg: 89 });
    const dist = 9 * 0.96;
    const visibleW = 2 * dist * Math.tan((89 * Math.PI) / 360) * (360 / 640);
    expect((short.w * 1.1) / visibleW).toBeLessThan(0.70);
    expect((short.w * 1.1) / visibleW).toBeGreaterThan(0.6);
  });

  it("spaces the ring so the focused panel does not cover its neighbours", () => {
    const { w } = portraitPanelSize({ aspect: 368 / 812, vfovDeg: 92 });
    const step = portraitStepDeg(w);
    expect(step).toBeGreaterThan(27);
    // neighbour centre sits beyond the focused panel's edge (both halves, plus the gap)
    const gapAtRing = 9 * Math.sin((step * Math.PI) / 180) - (w * 1.1) / 2 - (w * 0.92) / 2;
    expect(gapAtRing).toBeGreaterThanOrEqual(0.04);
    expect(portraitStepDeg(1)).toBe(27); // small panels keep the landscape step
  });
});

describe("hall layout", () => {
  it("wraps offsets round the ring", () => {
    expect(ringOffset(0, 0, 5)).toBe(0);
    expect(ringOffset(4, 0, 5)).toBe(-1);
    expect(ringOffset(1, 4, 5)).toBe(2);
    expect(ringOffset(0, 4.5, 5)).toBeCloseTo(0.5);
  });

  it("draws the same handful of panels for 5 or 500 perspectives", () => {
    expect(visiblePanels(0, 5).length).toBe(5);
    const big = visiblePanels(37, 500);
    expect(big.length).toBeLessThanOrEqual(2 * VISIBLE + 2);
    expect(big[0]).toEqual({ i: 37, d: 0 });
    expect(big.every((p) => Math.abs(p.d) <= VISIBLE + 0.5)).toBe(true);
  });

  it("works for 100 perspectives and wraps at the ends", () => {
    const at = visiblePanels(99, 100);
    expect(at.some((p) => p.i === 0 && p.d === 1)).toBe(true);
    expect(at.some((p) => p.i === 93 && p.d === -6)).toBe(true);
  });

  it("puts the focused panel straight ahead and big, far ones faded", () => {
    const front = panelPose(0);
    expect(front.x).toBeCloseTo(0);
    expect(front.z).toBeLessThan(0);
    expect(front.opacity).toBe(1);
    expect(front.scale).toBeGreaterThan(1);
    expect(panelPose(VISIBLE).opacity).toBe(0);
    expect(panelPose(-1).x).toBeLessThan(0);
    expect(panelPose(1).x).toBeGreaterThan(0);
    expect(panelPose(3).scale).toBeLessThan(panelPose(1).scale);
  });

  it("settles a swipe on a panel, with a flick carrying further", () => {
    expect(settleIndex(2.3, 0, 10)).toBe(2);
    expect(settleIndex(2.3, 20, 10)).toBeGreaterThan(2);
    expect(settleIndex(0.2, -30, 10)).toBeLessThan(10);
    expect(settleIndex(-0.2, 0, 10)).toBe(0);
  });

  it("finds the shortest way round to a tapped panel", () => {
    expect(stepsTo(0, 9, 10)).toBe(-1);
    expect(stepsTo(0, 3, 10)).toBe(3);
    expect(wrapIndex(-1, 10)).toBe(9);
  });

  it("captions a panel from its lens", () => {
    const c = panelCaption({ lens: { name: "History", emoji: "📜", color: "#a16207" }, scene: { hotspots: [1, 2, 3] } });
    expect(c).toMatchObject({ title: "History", emoji: "📜", color: "#a16207", spots: 3, sub: "3 things to discover" });
    expect(panelCaption(null).title).toBe("Overview");
  });
});

describe("corsImageUrl", () => {
  it("gives the CORS texture load its own cache entry", () => {
    const u = "https://firebasestorage.googleapis.com/v0/b/b/o/a.jpg?alt=media&token=t";
    expect(corsImageUrl(u)).toBe(`${u}&wdcors=1`);
    expect(corsImageUrl("https://x/a.jpg")).toBe("https://x/a.jpg?wdcors=1");
    expect(corsImageUrl("https://x/a.jpg#f")).toBe("https://x/a.jpg?wdcors=1#f");
  });
  it("is idempotent and leaves local/data/empty sources alone", () => {
    const once = corsImageUrl("https://x/a.jpg");
    expect(corsImageUrl(once)).toBe(once);
    expect(corsImageUrl("/img/a.jpg")).toBe("/img/a.jpg");
    expect(corsImageUrl("data:image/png;base64,AAA")).toBe("data:image/png;base64,AAA");
    expect(corsImageUrl("")).toBe("");
    expect(corsImageUrl(undefined)).toBe("");
  });
});
