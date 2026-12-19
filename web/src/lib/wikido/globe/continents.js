// Which continent each country outline belongs to, and the soft colour a child
// learns it by. The gazetteer's country `region` is the start, but a map needs
// finer rules than a database row: Russia stretches over two continents, some
// countries own land on another one (French Guiana), and the "_other" land
// (Antarctica, Greenland, …) has no row at all.
import { countryById, slugName } from "../../../../../functions/lib/wikidoGazetteer.js";

export const CONTINENT_STYLES = {
  asia: { fill: "#F7CB6B", edge: "#9A6400" },
  europe: { fill: "#BFA8F0", edge: "#4F32A0" },
  africa: { fill: "#F4A27E", edge: "#9C3F17" },
  "north-america": { fill: "#97D584", edge: "#2F7022" },
  "south-america": { fill: "#F3A6C4", edge: "#9B2F5E" },
  oceania: { fill: "#6FD6C6", edge: "#0F6B5E" },
  antarctica: { fill: "#EAF3FB", edge: "#6B86A3" },
};

// The Ural line: Russia west of it is painted Europe, east of it Asia.
export const URALS_LNG = 60;

// Countries whose land sits on more than one continent: judged by where each
// piece actually is, not by their database row.
const BY_PLACE = new Set(["fr", "nl"]);

// Continent of a point of land, for outlines the country row can't decide.
export function continentAt(lng, lat) {
  if (lat < -60 || (lat < -45 && lng > 30 && lng < 100)) return "antarctica";
  if (lat >= 58 && lng < -10 && lng > -75) return "north-america"; // Greenland
  if (lng >= -170 && lng < -25) {
    return lat >= 13 || (lat >= 7 && lng < -77) ? "north-america" : "south-america";
  }
  if (lng < -150 || lng >= 155 || (lng >= 110 && lat < 0)) return "oceania";
  if (lat >= 36 && lng >= -25 && lng < 45) return "europe";
  if (lng >= -25 && lng < 52 && lat < 37) {
    const arabia = (lat > 29 && lng > 32.5) || (lat > 12 && lng > 43.5);
    return arabia ? "asia" : "africa";
  }
  return "asia";
}

function centre(ring) {
  let lng = 0;
  let lat = 0;
  for (const p of ring) {
    lng += p[0];
    lat += p[1];
  }
  return [lng / ring.length, lat / ring.length];
}

// Keep the part of a lng/lat ring on one side of a meridian (Sutherland–Hodgman).
function halfRing(ring, lng, west) {
  const inside = (p) => (west ? p[0] <= lng : p[0] >= lng);
  const cut = (a, b) => [lng, a[1] + ((b[1] - a[1]) * (lng - a[0])) / (b[0] - a[0])];
  const out = [];
  for (let i = 0; i < ring.length; i += 1) {
    const cur = ring[i];
    const prev = ring[(i + ring.length - 1) % ring.length];
    if (inside(cur)) {
      if (!inside(prev)) out.push(cut(prev, cur));
      out.push(cur);
    } else if (inside(prev)) {
      out.push(cut(prev, cur));
    }
  }
  if (out.length >= 3) out.push(out[0]);
  return out.length >= 4 ? out : null;
}

// Russia's far-east pieces wrap past 180° to negative longitudes: unwrap them
// before cutting, so Chukotka stays in Asia.
function splitRussia(rings) {
  const eastward = rings.map((r) => r.map(([lng, lat]) => [lng < 0 ? lng + 360 : lng, lat]));
  const out = [];
  for (const [continentId, west] of [["europe", true], ["asia", false]]) {
    const cut = eastward.map((r) => halfRing(r, URALS_LNG, west));
    if (cut[0]) out.push({ continentId, rings: cut.filter(Boolean) });
  }
  return out;
}

// The continent-coloured pieces of one country polygon ([outer, ...holes]).
export function continentPieces(iso2, rings) {
  if (iso2 === "ru") return splitRussia(rings);
  const region = countryById.get(iso2)?.region;
  const continentId = region && !BY_PLACE.has(iso2)
    ? slugName(region)
    : continentAt(...centre(rings[0]));
  return [{ continentId, rings }];
}

// { continentId → [polygon rings] } for a whole borders dataset. Cached per
// dataset object: it is computed once, not every frame.
const cache = new WeakMap();
export function landByContinent(borders) {
  let out = cache.get(borders);
  if (out) return out;
  out = {};
  for (const [iso2, polys] of Object.entries(borders)) {
    for (const rings of polys) {
      for (const piece of continentPieces(iso2, rings)) {
        (out[piece.continentId] ||= []).push(piece.rings);
      }
    }
  }
  cache.set(borders, out);
  return out;
}
