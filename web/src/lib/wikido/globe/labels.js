// Reference labels for the Wikido globe: continent, ocean, country and city
// names, and the rules that keep them readable for a child. Pure layout — text
// is measured by a function passed in, so it all unit-tests without a canvas.
// Labels are drawn on the map (render.js); none of them is tappable.
import { latLngToVec3, projectSpot, projectVec, DEG } from "./projection";
import { cities, continents, countries } from "../../../../../functions/lib/wikidoGazetteer.js";

export const LABEL_STYLES = {
  continent: { font: "800 19px system-ui, sans-serif", height: 22, color: "#2A1052", halo: "rgba(255, 253, 247, 0.95)", haloWidth: 5 },
  ocean: { font: "italic 700 14px system-ui, sans-serif", height: 17, color: "#FFFFFF", halo: "rgba(14, 40, 96, 0.75)", haloWidth: 3.5 },
  country: { font: "700 13px system-ui, sans-serif", height: 16, color: "#241238", halo: "rgba(255, 253, 247, 0.92)", haloWidth: 3.5 },
  city: { font: "600 12px system-ui, sans-serif", height: 15, color: "#1B1B2F", halo: "rgba(255, 255, 255, 0.95)", haloWidth: 3 },
  capital: { font: "800 12.5px system-ui, sans-serif", height: 15, color: "#5B0F2E", halo: "rgba(255, 255, 255, 0.95)", haloWidth: 3 },
};

export const OCEANS = [
  { name: "Pacific Ocean", lat: 0, lng: -145 },
  { name: "Pacific Ocean", lat: 22, lng: 160 },
  { name: "Atlantic Ocean", lat: 28, lng: -42 },
  { name: "Atlantic Ocean", lat: -28, lng: -18 },
  { name: "Indian Ocean", lat: -22, lng: 80 },
  { name: "Southern Ocean", lat: -58, lng: 40 },
  { name: "Southern Ocean", lat: -60, lng: -120 },
  { name: "Arctic Ocean", lat: 80, lng: -10 },
];

// The globe radius as a fraction of the shorter side: ~0.4 shows the whole
// Earth. These say when each family of names belongs on screen.
const CONTINENT_MAX_REL = 1.15;
const OCEAN_MAX_REL = 2.2;
const COUNTRY_MIN_REL = 0.5;
// pixels per degree a city needs before it may be named, by prominence
const CITY_MIN_PPD = { 1: 9, capital: 9, 2: 17, 3: 30 };

// Names near the edge of the planet are squashed and unreadable: hide them.
const MIN_DEPTH = 0.22;

export const shortName = { "Bosnia and Herzegovina": "Bosnia", "United Arab Emirates": "UAE", "Central African Republic": "Central African Rep.", "Democratic Republic of the Congo": "DR Congo" };

// Rough land area of each country (square degrees, shrunk toward the poles) —
// "bigger countries first". Cached per borders dataset.
const areaCache = new WeakMap();
export function countryAreas(borders) {
  let areas = areaCache.get(borders);
  if (areas) return areas;
  areas = new Map();
  for (const [iso2, polys] of Object.entries(borders)) {
    let total = 0;
    for (const [outer] of polys) {
      let twice = 0;
      let lat = 0;
      for (let i = 0; i < outer.length - 1; i += 1) {
        let dx = outer[i + 1][0] - outer[i][0];
        if (dx > 180) dx -= 360;
        if (dx < -180) dx += 360;
        twice += dx * (outer[i + 1][1] + outer[i][1]);
        lat += outer[i][1];
      }
      total += (Math.abs(twice) / 2) * Math.cos((lat / Math.max(1, outer.length - 1)) * DEG);
    }
    areas.set(iso2, total);
  }
  areaCache.set(borders, areas);
  return areas;
}

export function boxesOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}

// The screen space a tappable pin takes: its dot plus the name pill above it
// (see WikidoHotspot.vue). `label` empty = a bare dot (the studio editor).
export function pinBox({ x, y, label }, measure) {
  if (!label) return { x0: x - 16, x1: x + 16, y0: y - 16, y1: y + 16 };
  const half = Math.max(18, (measure(label, "700 14px system-ui, sans-serif") + 52) / 2);
  return { x0: x - half, x1: x + half, y0: y - 60, y1: y + 17 };
}

// Every name worth considering for this view, most important first.
function candidates({ rel, ppd, borders }) {
  const out = [];
  if (rel < CONTINENT_MAX_REL) {
    for (const c of continents) out.push({ kind: "continent", text: c.name, lat: c.lat, lng: c.lng, priority: 0 });
  }
  if (rel < OCEAN_MAX_REL) {
    for (const o of OCEANS) out.push({ kind: "ocean", text: o.name, lat: o.lat, lng: o.lng, priority: 2 });
  }
  if (rel >= COUNTRY_MIN_REL && borders) {
    const areas = countryAreas(borders);
    for (const c of countries) {
      const size = Math.sqrt(areas.get(c.id) || 0) * ppd; // the country's width on screen
      out.push({
        kind: "country", text: shortName[c.name] || c.name, lat: c.lat, lng: c.lng,
        size, priority: 1 + 1 / (1 + (areas.get(c.id) || 0)),
      });
    }
  }
  for (const city of cities) {
    const rank = city.capital ? "capital" : city.rank || 3;
    if (ppd < CITY_MIN_PPD[rank]) continue;
    out.push({
      kind: city.capital ? "capital" : "city", id: city.id, text: city.name, lat: city.lat, lng: city.lng, dot: true,
      priority: { 1: 3, capital: 3.5, 2: 4, 3: 5 }[rank],
    });
  }
  return out.sort((a, b) => a.priority - b.priority);
}

const nameKey = (s) => String(s || "").trim().toLowerCase();

// Place the names for one frame. view = { w, h, rot, r }; options: borders,
// pins [{ x, y, label }], measure(text, font) → px. Returns
// [{ kind, text, x, y, dot?: { x, y } }] where (x, y) is the text's centre.
// Greedy by priority: a name that would touch a pin or a more important name
// is left out, so nothing ever overlaps.
export function layoutLabels(view, { borders = null, pins = [], measure } = {}) {
  const { w, h, rot, r } = view;
  const geo = { cx: w / 2, cy: h / 2, r };
  const rel = r / Math.max(1, Math.min(w, h));
  const taken = pins.map((p) => pinBox(p, measure));
  const pinned = new Set(pins.map((p) => nameKey(p.label)).filter(Boolean));
  const free = (box) => !taken.some((t) => boxesOverlap(t, box));
  const out = [];
  for (const c of candidates({ rel, ppd: r * DEG, borders })) {
    if (pinned.has(nameKey(c.text))) continue; // the pin already says it
    const p = projectSpot(c.lat, c.lng, rot, geo);
    if (p.z < MIN_DEPTH || p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
    const style = LABEL_STYLES[c.kind];
    const width = measure(c.text, style.font);
    if (c.kind === "country" && c.size < width * 0.6) continue; // too small to hold its name yet
    const half = style.height / 2;
    const at = (x, y) => ({ x0: x - width / 2 - 3, x1: x + width / 2 + 3, y0: y - half - 1, y1: y + half + 1 });
    if (c.dot) {
      const dotBox = { x0: p.x - 5, x1: p.x + 5, y0: p.y - 5, y1: p.y + 5 };
      if (!free(dotBox)) continue;
      // right of the dot, else left, above, below
      const spots = [
        [p.x + 8 + width / 2, p.y], [p.x - 8 - width / 2, p.y],
        [p.x, p.y - half - 7], [p.x, p.y + half + 7],
      ];
      const found = spots.find(([x, y]) => free(at(x, y)));
      if (!found) continue;
      taken.push(dotBox, at(...found));
      out.push({ kind: c.kind, id: c.id, text: c.text, x: found[0], y: found[1], dot: { x: p.x, y: p.y } });
    } else {
      // area names may shift a little to step out of a pin's way
      const found = [0, style.height + 4, -style.height - 4].map((dy) => [p.x, p.y + dy]).find(([x, y]) => free(at(x, y)));
      if (!found) continue;
      taken.push(at(...found));
      out.push({ kind: c.kind, text: c.text, x: found[0], y: found[1] });
    }
  }
  return out;
}

// A footprint smaller than this on screen would hide under the city's own dot.
const MIN_FOOTPRINT_PX = 10;

// The built-up shapes to draw under the names: one per labelled city (and per
// pinned city) that has a footprint big enough to see. urban = { cityId: ring }.
// Returns screen-space rings [{ id, points: [{ x, y }] }].
export function layoutFootprints(view, labels, { urban = null, pins = [] } = {}) {
  if (!urban) return [];
  const { w, h, rot, r } = view;
  const wanted = new Set(labels.map((l) => l.id).filter(Boolean));
  const pinned = new Set(pins.map((p) => nameKey(p.label)).filter(Boolean));
  if (pinned.size) for (const city of cities) if (pinned.has(nameKey(city.name))) wanted.add(city.id);
  const out = [];
  for (const id of wanted) {
    const ring = urban[id];
    if (!ring) continue;
    const vecs = ring.map(([lng, lat]) => latLngToVec3(lat, lng, rot));
    if (vecs.some((v) => v.z <= 0)) continue;
    const points = vecs.map((v) => projectVec(v, w / 2, h / 2, r));
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < MIN_FOOTPRINT_PX) continue;
    out.push({ id, points });
  }
  return out;
}

// A soft filled shape with an outline, in the colour of the city's name.
export function drawFootprints(g, footprints) {
  g.save();
  g.lineJoin = "round";
  g.lineWidth = 1.5;
  g.fillStyle = "rgba(122, 28, 72, 0.3)";
  g.strokeStyle = "rgba(91, 15, 46, 0.85)";
  for (const { points } of footprints) {
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    g.closePath();
    g.fill();
    g.stroke();
  }
  g.restore();
}

// Paint laid-out labels: a light halo keeps them legible on any land colour.
export function drawLabels(g, labels) {
  g.save();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.lineJoin = "round";
  for (const label of labels) {
    const style = LABEL_STYLES[label.kind];
    if (label.dot) {
      g.beginPath();
      g.arc(label.dot.x, label.dot.y, label.kind === "capital" ? 4.5 : 3.5, 0, Math.PI * 2);
      g.fillStyle = style.color;
      g.fill();
      g.strokeStyle = "#FFFFFF";
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.font = style.font;
    g.strokeStyle = style.halo;
    g.lineWidth = style.haloWidth;
    g.strokeText(label.text, label.x, label.y);
    g.fillStyle = style.color;
    g.fillText(label.text, label.x, label.y);
  }
  g.restore();
}
