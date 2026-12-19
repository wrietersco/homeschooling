// Perspective Hall layout — pure maths, no DOM and no three.js.
//
// The hall is a ring of hologram panels around the viewer (who stands at the
// centre). Only the panels near the front are ever drawn, so 5 or 500
// perspectives cost the same: panel i sits at a signed offset d from the
// focused one (wrapped around the ring), and anything past `VISIBLE` steps is
// skipped. Swiping just changes the focus position.

export const STEP_DEG = 27; // angle between neighbouring panels
export const VISIBLE = 6; // panels drawn each side of the focused one

// Signed shortest offset of index i from position `pos` on a ring of n panels,
// in (-n/2, n/2]. `pos` may be fractional (mid-swipe).
export function ringOffset(i, pos, n) {
  if (n <= 0) return 0;
  let d = (((i - pos) % n) + n) % n; // 0..n
  if (d > n / 2) d -= n;
  return d;
}

// Which panels to draw for a fractional focus position: [{ i, d }], nearest first.
export function visiblePanels(pos, n, visible = VISIBLE) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = ringOffset(i, pos, n);
    if (Math.abs(d) <= visible + 0.5) out.push({ i, d });
  }
  return out.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
}

// Pose of a panel at offset d: angle round the ring, how big, how bright.
// The ring is small and cosy for a few panels and never so tight that
// neighbours overlap; with many panels the same angular step keeps every
// visible panel the same size.
export function panelPose(d, { stepDeg = STEP_DEG, radius = 9, visible = VISIBLE } = {}) {
  const a = Math.abs(d);
  const angle = (d * stepDeg * Math.PI) / 180;
  return {
    angle, // radians, 0 = straight ahead; panel centre = (sin a·R, 0, -cos a·R)
    x: Math.sin(angle) * radius,
    z: -Math.cos(angle) * radius,
    // the focused panel stands forward; the rest shrink smoothly with distance
    scale: a <= 1 ? 1.1 - 0.18 * a : Math.max(0.6, 0.92 - (a - 1) * 0.06),
    opacity: Math.max(0, Math.min(1, 1 - Math.max(0, a - (visible - 3)) / 3)),
    focus: Math.max(0, 1 - a), // 1 when centred, 0 a whole step away
  };
}

// Tall screens (phones held upright) get portrait panels; landscape screens keep 4:3.
export const isPortrait = (aspect) => aspect < 1;

// Design-space size the artwork and text are painted in (pixels, before any tier scale).
export function designSize(portrait) {
  return portrait ? { W: 480, H: 640 } : { W: 640, H: 480 };
}

// World size (width, height) of a portrait panel, 3:4, chosen so the focused panel fills
// `fill` of the screen width at its resting distance. `focusScale` is the extra scale
// the focused panel gets in panelPose; `focusBack` is how far in front of the ring it stands.
// On short screens the panel is also capped so its height stays within `maxHeight` of the
// stage (the ENTER box and the caption need the room below it).
export function portraitPanelSize({ aspect, vfovDeg, radius = 9, fill = 0.72, maxHeight = 0.52, focusScale = 1.1, focusBack = 0.96 } = {}) {
  const tanHalfH = Math.tan((vfovDeg * Math.PI) / 360) * aspect; // horizontal half-angle, tangent
  const dist = radius * focusBack;
  const share = Math.min(fill, (maxHeight * 0.75) / aspect); // panel height = 4/3 × width × aspect of the screen
  const w = Math.max(2.4, Math.min(9, (share * 2 * dist * tanHalfH) / focusScale));
  return { w, h: (w * 4) / 3 };
}

// Ring step for portrait panels: wide enough that the focused panel never covers its
// neighbours, so their inner edges just peek in at the sides of the screen.
export function portraitStepDeg(panelW, { radius = 9, focusScale = 1.1, sideScale = 0.92, gap = 0.05 } = {}) {
  const need = (panelW * (focusScale + sideScale)) / 2 + gap; // focused half-width + neighbour half-width + gap
  return Math.max(STEP_DEG, (Math.asin(Math.min(1, need / radius)) * 180) / Math.PI);
}

// Clamp or wrap a target index onto the ring.
export const wrapIndex = (i, n) => (n > 0 ? ((i % n) + n) % n : 0);

// Where a swipe should settle: round a fractional position (plus a flick
// velocity, in panels per second) to the panel to centre.
export function settleIndex(pos, velocity = 0, n = 1) {
  const flick = Math.max(-3, Math.min(3, Math.round(velocity * 0.18)));
  return wrapIndex(Math.round(pos) + flick, n);
}

// The shortest signed number of steps from the current position to a target index.
export function stepsTo(pos, target, n) {
  return ringOffset(target, pos, n);
}

// The text a panel carries (kept short: it is drawn onto a texture).
export function panelCaption(lens) {
  const scene = lens?.scene;
  const spots = Array.isArray(scene?.hotspots) ? scene.hotspots.length : 0;
  const tagline = lens?.lens?.description || "";
  return {
    title: lens?.lens?.name || "Overview",
    emoji: lens?.lens?.emoji || "🔭",
    color: lens?.lens?.color || "#38bdf8",
    sub: tagline ? String(tagline).slice(0, 90) : spots ? `${spots} things to discover` : "Look around",
    spots,
  };
}

// The URL a WebGL texture should load a picture from. The scene itself shows the
// same picture in a plain <img> (no CORS), and browsers keep that response in the
// HTTP cache WITHOUT the Access-Control-Allow-Origin header; a later CORS load of
// the identical URL is then served from that entry and fails, so the panel would
// stay a placeholder. A harmless extra query parameter gives the CORS load its own
// cache entry (storage download URLs ignore unknown parameters).
export function corsImageUrl(src) {
  const s = String(src || "");
  if (!/^https?:\/\//i.test(s) || /[?&]wdcors=1(&|$)/.test(s)) return s;
  const hash = s.indexOf("#");
  const base = hash >= 0 ? s.slice(0, hash) : s;
  const tail = hash >= 0 ? s.slice(hash) : "";
  return `${base}${base.includes("?") ? "&" : "?"}wdcors=1${tail}`;
}
