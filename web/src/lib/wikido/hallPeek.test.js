import { describe, expect, it } from "vitest";
import { Euler, PerspectiveCamera, Vector3 } from "three";
import { panelPose, portraitPanelSize, portraitStepDeg } from "./hallLayout";

// Projects the real panel corners (same maths as hall3d's applyPoses, at rest) to
// normalised screen x, so "the neighbour peeks in" is checked, not eyeballed.
// NDC x = -1 (left edge of the screen) … +1 (right edge).
const RADIUS = 9; // as in hall3d.js

function baseFovFor(aspect) {
  return aspect >= 1.2 ? 52 : Math.min(92, 52 + (1.2 - aspect) * 58); // as in hall3d.applyLayout
}

function cornersNdc(aspect, d) {
  const vfov = baseFovFor(aspect);
  const size = portraitPanelSize({ aspect, vfovDeg: vfov });
  const step = portraitStepDeg(size.w, { radius: RADIUS });
  const cam = new PerspectiveCamera(vfov, aspect, 0.1, 80);
  cam.position.set(0, 0, 0);
  cam.updateMatrixWorld();
  const pose = panelPose(d, { stepDeg: step, radius: RADIUS });
  const a = Math.abs(d);
  // settled panel (entrance finished), as in hall3d.applyPoses
  const back = (1 + 0.045 * Math.min(a, 3)) - 0.04 * pose.focus;
  const pos = new Vector3(Math.sin(pose.angle) * RADIUS * back, 0.1 + 0.1 * pose.focus, -Math.cos(pose.angle) * RADIUS * back);
  const euler = new Euler(0, -pose.angle, 0, "YXZ");
  const out = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const local = new Vector3(sx * size.w / 2, sy * size.h / 2, 0.55); // curved edge: z = 0.55·u²
    local.x *= pose.scale; local.y *= pose.scale; local.z *= pose.scale;
    local.applyEuler(euler).add(pos);
    out.push(local.project(cam));
  }
  return { xs: out.map((v) => v.x), size, step };
}

describe("portrait ring at rest: neighbours peek in, front stays clear", () => {
  for (const [label, aspect] of [["368x812", 368 / 812], ["390x844", 390 / 844], ["430x932", 430 / 932], ["360x640", 360 / 640]]) {
    it(`${label}: front centred, both neighbours peek 7–10% of the width`, () => {
      const front = cornersNdc(aspect, 0);
      const frontMin = Math.min(...front.xs), frontMax = Math.max(...front.xs);
      expect(frontMin + frontMax).toBeCloseTo(0, 1); // centred
      const right = cornersNdc(aspect, 1);
      const left = cornersNdc(aspect, -1);
      const rightInner = Math.min(...right.xs); // neighbour's edge nearest the front
      const leftInner = Math.max(...left.xs);
      const peekR = (1 - rightInner) / 2; // share of the screen width showing the neighbour
      const peekL = (1 + leftInner) / 2;
      console.log(`${label}: front ${frontMin.toFixed(3)}..${frontMax.toFixed(3)} (NDC), step ${right.step.toFixed(1)}°, peek L ${(peekL * 100).toFixed(1)}% R ${(peekR * 100).toFixed(1)}%`);
      expect(rightInner).toBeGreaterThan(frontMax); // no overlap with the front panel
      expect(leftInner).toBeLessThan(frontMin);
      expect(peekR).toBeGreaterThanOrEqual(0.07);
      expect(peekR).toBeLessThanOrEqual(0.10);
      expect(peekL).toBeGreaterThanOrEqual(0.07);
      expect(peekL).toBeLessThanOrEqual(0.10);
    });
  }
});
