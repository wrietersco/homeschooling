// Canvas rendering for the Wikido 3D globe — shared by the child explorer
// (WikidoGlobe) and the superadmin studio editor (WikidoGlobeEditor), so both
// draw the identical planet: ocean, graticule, continents in their own colours
// with country borders (real Natural Earth outlines when the lazy borders
// dataset is loaded; a stylized fallback until then), limb shading, the place
// pins' boundary rings and the reference names (labels.js).
import { latLngToVec3, projectVec, horizonBlend, screenToLatLng, DEG } from "./projection";
import { LANDMASSES } from "./land";
import { CONTINENT_STYLES, landByContinent } from "./continents";
import { drawFootprints, drawLabels, layoutFootprints, layoutLabels } from "./labels";
import {
  TILE_PX, getTile, latToTileY, lngToTileX, tileLat, tileLng, tileZoomFor,
} from "./tiles";

// Past this globe radius (px) canvas coordinates get too large to trust: the
// planet disc, gradients and country polygons are then drawn clipped to the
// viewport ("deep" mode), and street-level map tiles fade in over the land.
// (the "© OpenStreetMap contributors" credit is an HTML link overlay — OsmAttribution.vue)
export const DEEP_RADIUS = 6000;

// Normalized blend of two unit vectors (exact enough for tiny segments).
export function mix(a, b, t) {
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const z = a.z + (b.z - a.z) * t;
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

// The unrotated unit vectors of an outline, computed once: a spinning globe
// re-walks some 27k border points every frame, and only the rotation changes.
const baseCache = new WeakMap();
function baseVecs(list) {
  let base = baseCache.get(list);
  if (!base) {
    base = list.map(([lng, lat]) => latLngToVec3(lat, lng));
    baseCache.set(list, base);
  }
  return base;
}

// Build the vec3 ring for a lat/lng polyline in the camera frame (the same
// result as latLngToVec3 per point, as two cheap rotations).
export function ringVecs(list, rot) {
  const lam = (Number(rot.lambda) || 0) * DEG;
  const phi = (Number(rot.phi) || 0) * DEG;
  const cl = Math.cos(lam);
  const sl = Math.sin(lam);
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return baseVecs(list).map((v) => {
    const x = v.x * cl - v.z * sl;
    const z = v.z * cl + v.x * sl;
    return { x, y: v.y * c - z * s, z: v.y * s + z * c };
  });
}

// Trace an open polyline, cutting at the horizon (visible→hidden edges leave
// the path at the limb; hidden→visible edges re-enter it).
export function strokeSegments(g, vecs, cx, cy, r) {
  let penDown = false;
  for (let i = 0; i < vecs.length - 1; i += 1) {
    const a = vecs[i];
    const b = vecs[i + 1];
    const aV = a.z > 0;
    const bV = b.z > 0;
    if (aV && bV) {
      const p = projectVec(a, cx, cy, r);
      if (!penDown) { g.moveTo(p.x, p.y); penDown = true; }
      else g.lineTo(p.x, p.y);
    } else if (aV && !bV) {
      const q = projectVec(mix(a, b, horizonBlend(a, b)), cx, cy, r);
      if (penDown) g.lineTo(q.x, q.y);
      else g.moveTo(q.x, q.y);
      penDown = false;
    } else if (!aV && bV) {
      const q = projectVec(mix(b, a, horizonBlend(b, a)), cx, cy, r);
      g.moveTo(q.x, q.y);
      penDown = true;
    }
  }
}

// ── deep-zoom clipping ────────────────────────────────────────────────────────
// Sutherland–Hodgman against the (padded) viewport, for closed fills.
function clipPolygon(pts, x0, y0, x1, y1) {
  let out = pts;
  const edges = [
    [(p) => p.x >= x0, (a, b) => ({ x: x0, y: a.y + ((b.y - a.y) * (x0 - a.x)) / (b.x - a.x) })],
    [(p) => p.x <= x1, (a, b) => ({ x: x1, y: a.y + ((b.y - a.y) * (x1 - a.x)) / (b.x - a.x) })],
    [(p) => p.y >= y0, (a, b) => ({ y: y0, x: a.x + ((b.x - a.x) * (y0 - a.y)) / (b.y - a.y) })],
    [(p) => p.y <= y1, (a, b) => ({ y: y1, x: a.x + ((b.x - a.x) * (y1 - a.y)) / (b.y - a.y) })],
  ];
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i += 1) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) {
        out.push(cut(prev, cur));
      }
    }
    if (!out.length) break;
  }
  return out;
}

// Liang–Barsky: the part of segment a→b inside the box, or null.
function clipSegment(a, b, x0, y0, x1, y1) {
  let t0 = 0;
  let t1 = 1;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - x0, x1 - a.x, a.y - y0, y1 - a.y];
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return null;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return null;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return null;
        if (t < t1) t1 = t;
      }
    }
  }
  return [{ x: a.x + t0 * dx, y: a.y + t0 * dy }, { x: a.x + t1 * dx, y: a.y + t1 * dy }];
}

// Visible sub-polylines of a vec3 ring (cut at the horizon) as screen points.
function ringSubpaths(vecs, cx, cy, r) {
  const paths = [];
  let cur = null;
  const push = (v) => {
    const p = projectVec(v, cx, cy, r);
    if (!cur) { cur = []; paths.push(cur); }
    cur.push({ x: p.x, y: p.y });
  };
  for (let i = 0; i < vecs.length - 1; i += 1) {
    const a = vecs[i];
    const b = vecs[i + 1];
    const aV = a.z > 0;
    const bV = b.z > 0;
    if (aV && bV) {
      if (!cur) push(a);
      push(b);
    } else if (aV && !bV) {
      if (!cur) push(a);
      push(mix(a, b, horizonBlend(a, b)));
      cur = null;
    } else if (!aV && bV) {
      cur = null;
      push(mix(b, a, horizonBlend(b, a)));
      push(b);
    }
  }
  return paths;
}

// One polygon at deep zoom: fill (clipped, even-odd) + stroke (clipped segments).
function drawPolygonDeep(g, rings, cx, cy, r, rot, box) {
  const [x0, y0, x1, y1] = box;
  const subs = [];
  for (const ring of rings) subs.push(...ringSubpaths(ringVecs(ring, rot), cx, cy, r));
  g.beginPath();
  let any = false;
  for (const path of subs) {
    if (path.length < 3) continue;
    const clipped = clipPolygon(path, x0, y0, x1, y1);
    if (clipped.length < 3) continue;
    any = true;
    g.moveTo(clipped[0].x, clipped[0].y);
    for (let i = 1; i < clipped.length; i += 1) g.lineTo(clipped[i].x, clipped[i].y);
    g.closePath();
  }
  if (any) g.fill("evenodd");
  // borders: per-segment clipping, so the clip box adds no false edges
  g.beginPath();
  for (const path of subs) {
    for (let i = 0; i < path.length - 1; i += 1) {
      const seg = clipSegment(path[i], path[i + 1], x0, y0, x1, y1);
      if (!seg) continue;
      g.moveTo(seg[0].x, seg[0].y);
      g.lineTo(seg[1].x, seg[1].y);
    }
  }
  g.stroke();
}

// Lay the street-map tiles over the view. Each tile is placed with an affine
// transform through three projected corners (tiles are tiny next to the sphere).
function drawTiles(g, view, alpha, onTile) {
  const { w, h, rot, r, dpr } = view;
  const cx = w / 2;
  const cy = h / 2;
  const geo = { cx, cy, r };
  const corners = [[0, 0], [w, 0], [0, h], [w, h], [cx, cy]].map(([sx, sy]) => screenToLatLng(sx, sy, rot, geo));
  const centre = corners[4];
  const lngs = corners.map((c) => {
    let d = c.lng - centre.lng;
    while (d > 180) d -= 360;
    while (d < -180) d += 360;
    return centre.lng + d;
  });
  const lats = corners.map((c) => c.lat);
  const pxPerDeg = r * DEG * Math.cos(Math.min(85, Math.abs(centre.lat)) * DEG);
  const z = tileZoomFor(pxPerDeg);
  const n = 2 ** z;
  const xa = Math.floor(lngToTileX(Math.min(...lngs), z));
  const xb = Math.floor(lngToTileX(Math.max(...lngs), z));
  const yb = Math.floor(latToTileY(Math.min(...lats), z));
  const ya = Math.floor(latToTileY(Math.max(...lats), z));
  if ((xb - xa + 1) * (yb - ya + 1) > 80) return;
  g.save();
  g.globalAlpha = alpha;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  const proj = (lat, lng) => projectVec(latLngToVec3(lat, lng, rot), cx, cy, r);
  const k = 1 / TILE_PX;
  for (let ty = Math.max(0, ya); ty <= Math.min(n - 1, yb); ty += 1) {
    for (let tx = xa; tx <= xb; tx += 1) {
      const img = getTile(z, ((tx % n) + n) % n, ty, onTile);
      if (!img) continue;
      const nw = proj(tileLat(ty, z), tileLng(tx, z));
      const ne = proj(tileLat(ty, z), tileLng(tx + 1, z));
      const sw = proj(tileLat(ty + 1, z), tileLng(tx, z));
      g.setTransform(
        dpr * (ne.x - nw.x) * k, dpr * (ne.y - nw.y) * k,
        dpr * (sw.x - nw.x) * k, dpr * (sw.y - nw.y) * k,
        dpr * nw.x, dpr * nw.y,
      );
      g.drawImage(img, 0, 0, TILE_PX + 0.6, TILE_PX + 0.6);
    }
  }
  g.restore();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Deep zoom (a city, a landmark): no planet disc — the view is a window onto
// flat-ish ground. Ocean colour, clipped country land, then street tiles.
function drawDeep(g, view, opts, dpr) {
  const { w, h, rot, r } = view;
  const cx = w / 2;
  const cy = h / 2;
  g.fillStyle = "#9CC7EE";
  g.fillRect(0, 0, w, h);
  const box = [-40, -40, w + 40, h + 40];
  g.fillStyle = "#7FC98F";
  g.strokeStyle = "rgba(23, 66, 40, 0.7)";
  g.lineWidth = 2;
  if (opts.borders) {
    for (const [id, polys] of Object.entries(landByContinent(opts.borders))) {
      g.fillStyle = CONTINENT_STYLES[id].fill;
      g.strokeStyle = CONTINENT_STYLES[id].edge;
      for (const rings of polys) drawPolygonDeep(g, rings, cx, cy, r, rot, box);
    }
  } else {
    for (const land of LANDMASSES) drawPolygonDeep(g, [land.points], cx, cy, r, rot, box);
  }

  if (opts.tiles !== false) {
    const alpha = 1;
    drawTiles(g, { ...view, dpr }, alpha, opts.onTile);
  } else {
    drawNames(g, view, opts); // street tiles carry their own names
  }

  // pin marker rings keep a fixed, legible size at depth
  for (const ring of opts.rings || []) {
    if (!(ring.opacity > 0.02)) continue;
    g.strokeStyle = `rgba(255, 253, 247, ${0.95 * ring.opacity})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    g.stroke();
  }
}

// A circle on the sphere that holds a whole outline, so a polygon wholly on the
// far side is skipped without projecting its points.
const capCache = new WeakMap();
function capOf(ring) {
  let cap = capCache.get(ring);
  if (cap) return cap;
  const base = baseVecs(ring);
  let x = 0;
  let y = 0;
  let z = 0;
  for (const v of base) {
    x += v.x;
    y += v.y;
    z += v.z;
  }
  const len = Math.hypot(x, y, z);
  if (len < 1e-6) {
    cap = { centre: null };
  } else {
    const centre = { x: x / len, y: y / len, z: z / len };
    let cos = 1;
    for (const v of base) cos = Math.min(cos, v.x * centre.x + v.y * centre.y + v.z * centre.z);
    // wider than a hemisphere: never skip it
    cap = { centre: cos > 0 ? centre : null, sin: Math.sqrt(Math.max(0, 1 - cos * cos)) };
  }
  capCache.set(ring, cap);
  return cap;
}

export function isHidden(ring, rot) {
  const { centre, sin } = capOf(ring);
  if (!centre) return false;
  const lam = (Number(rot.lambda) || 0) * DEG;
  const phi = (Number(rot.phi) || 0) * DEG;
  const z = centre.z * Math.cos(lam) + centre.x * Math.sin(lam);
  return centre.y * Math.sin(phi) + z * Math.cos(phi) < -sin;
}

// Land by continent: a dark outline first, then every polygon of that colour on
// top of it, so only the continent's outer edge stays bold. Country borders are
// thin lines over the fill and grow clearer as the child zooms in.
function drawContinents(g, borders, cx, cy, r, rot, rel) {
  const land = Object.entries(landByContinent(borders));
  // each polygon (outer ring + holes) is projected once per frame and reused
  const paths = new Map();
  const pathOf = (rings) => {
    let path = paths.get(rings);
    if (path === undefined) {
      path = null;
      if (!isHidden(rings[0], rot)) {
        path = new Path2D();
        for (const ring of rings) strokeSegments(path, ringVecs(ring, rot), cx, cy, r);
      }
      paths.set(rings, path);
    }
    return path;
  };
  const merged = (polys) => {
    const all = new Path2D();
    for (const rings of polys) {
      const path = pathOf(rings);
      if (path) all.addPath(path);
    }
    return all;
  };

  g.lineJoin = "round";
  g.lineWidth = 3.5;
  for (const [id, polys] of land) {
    g.strokeStyle = CONTINENT_STYLES[id].edge;
    g.stroke(merged(polys));
  }
  for (const [id, polys] of land) {
    g.fillStyle = CONTINENT_STYLES[id].fill;
    for (const rings of polys) {
      const path = pathOf(rings);
      if (path) g.fill(path, "evenodd"); // evenodd: enclaves read correctly
    }
  }
  // borders come from the original outlines: no line along the Urals
  g.strokeStyle = `rgba(48, 24, 40, ${rel < 0.5 ? 0.28 : 0.6})`;
  g.lineWidth = rel < 0.9 ? 0.7 : 1.2;
  g.stroke(merged(Object.values(borders).flat()));
}

// The reference names: continents, oceans, countries and cities, never on top
// of each other or of the tappable pins (opts.pins = [{ x, y, label }]).
function drawNames(g, view, opts) {
  if (opts.labels === false) return;
  const measure = (text, font) => {
    g.font = font;
    return g.measureText(text).width;
  };
  const labels = layoutLabels(view, { borders: opts.borders, pins: opts.pins, measure });
  drawFootprints(g, layoutFootprints(view, labels, { urban: opts.urban, pins: opts.pins })); // under the names
  drawLabels(g, labels);
}

// One full frame. view = { w, h, rot, r }; opts:
//   borders — COUNTRY_BORDERS (iso2 → polygon rings) or null (stylized land)
//   rings   — [{ x, y, radius, opacity }] boundary rings under the pins
//   pins    — [{ x, y, label }] tappable pins the names must keep clear of
//   urban   — CITY_FOOTPRINTS (city id → ring) or null
export function drawGlobe(g, view, opts = {}) {
  const { w, h, rot, r } = view;
  if (!g || !w || !h) return;
  const dpr = opts.dpr || window.devicePixelRatio || 1;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;

  if (r > DEEP_RADIUS) {
    drawDeep(g, view, opts, dpr);
    return;
  }

  // atmosphere halo
  const halo = g.createRadialGradient(cx, cy, r * 0.92, cx, cy, r * 1.14);
  halo.addColorStop(0, "rgba(125, 211, 252, 0)");
  halo.addColorStop(0.55, "rgba(125, 211, 252, 0.34)");
  halo.addColorStop(1, "rgba(125, 211, 252, 0)");
  g.fillStyle = halo;
  g.beginPath();
  g.arc(cx, cy, r * 1.14, 0, Math.PI * 2);
  g.fill();

  // ocean
  const ocean = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
  ocean.addColorStop(0, "#8ECAFF");
  ocean.addColorStop(0.55, "#3E8DE3");
  ocean.addColorStop(1, "#1E3FA0");
  g.fillStyle = ocean;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // graticule
  g.strokeStyle = "rgba(255, 255, 255, 0.14)";
  g.lineWidth = 1;
  g.beginPath();
  for (let lng = -180; lng < 180; lng += 30) {
    const line = [];
    for (let lat = -80; lat <= 80; lat += 8) line.push([lng, lat]);
    strokeSegments(g, ringVecs(line, rot), cx, cy, r);
  }
  for (const lat of [-60, -30, 0, 30, 60]) {
    const line = [];
    for (let lng = -180; lng <= 180; lng += 8) line.push([lng, lat]);
    strokeSegments(g, ringVecs(line, rot), cx, cy, r);
  }
  g.stroke();

  // land: real country polygons when the borders dataset is loaded; otherwise
  // the stylized continents stand in.
  if (opts.borders) {
    drawContinents(g, opts.borders, cx, cy, r, rot, r / Math.min(w, h));
  } else {
    g.fillStyle = "#7FC98F";
    g.strokeStyle = "rgba(20, 60, 40, 0.35)";
    g.lineWidth = 1;
    for (const land of LANDMASSES) {
      g.beginPath();
      strokeSegments(g, ringVecs(land.points, rot), cx, cy, r);
      g.closePath();
      g.fill();
      g.stroke();
    }
  }

  // place boundary rings (cities and landmarks) under their pins
  for (const ring of opts.rings || []) {
    if (!(ring.opacity > 0.02)) continue;
    g.strokeStyle = `rgba(255, 253, 247, ${0.85 * ring.opacity})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    g.stroke();
  }

  // limb shading sells the sphere
  const shade = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.4, cx, cy, r * 1.02);
  shade.addColorStop(0, "rgba(255, 255, 240, 0.10)");
  shade.addColorStop(0.62, "rgba(10, 12, 40, 0)");
  shade.addColorStop(1, "rgba(8, 8, 34, 0.62)");
  g.fillStyle = shade;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // crisp rim
  g.strokeStyle = "rgba(190, 225, 255, 0.55)";
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();

  drawNames(g, view, opts); // last, so no shading dims a name
}
