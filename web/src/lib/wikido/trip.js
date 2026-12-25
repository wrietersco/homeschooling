// The places of a globe world in the order a traveller would visit them:
// continent by continent, west to east, each city straight after its country.
// Used by the globe's story and by the contents page. Pure.
import { continentById, countryById, slugName } from "../../../../functions/lib/wikidoGazetteer.js";
import { isSpotEnabled } from "../../../../functions/lib/wikidoGlobe.js";
import { continentAt } from "./globe/continents.js";

// Antarctica last: the far end of a trip round the world.
export const TRIP_CONTINENTS = [
  ["europe", "Europe"],
  ["africa", "Africa"],
  ["asia", "Asia"],
  ["oceania", "Oceania"],
  ["north-america", "North America"],
  ["south-america", "South America"],
  ["antarctica", "Antarctica"],
];

export function continentOfSpot(spot) {
  const region = countryById.get(spot.countryId)?.region;
  if (region) return slugName(region);
  if (continentById.has(spot.id)) return spot.id;
  return continentAt(Number(spot.lng), Number(spot.lat));
}

const west = (a, b) => Number(a.lng) - Number(b.lng) || String(a.id).localeCompare(String(b.id));
const DEPTH = { continent: 0, country: 1, city: 2, location: 3 };

function inOrder(spots) {
  const continent = spots.filter((s) => s.level === "continent").sort(west);
  const rest = spots.filter((s) => s.level !== "continent");
  const countries = new Set(rest.filter((s) => s.level === "country" && s.countryId).map((s) => s.countryId));
  const follows = (s) => s.level !== "country" && countries.has(s.countryId);
  const out = [...continent];
  const taken = new Set();
  for (const anchor of rest.filter((s) => !follows(s)).sort(west)) {
    out.push(anchor);
    if (anchor.level !== "country" || !anchor.countryId || taken.has(anchor.countryId)) continue;
    taken.add(anchor.countryId);
    out.push(...rest.filter((s) => follows(s) && s.countryId === anchor.countryId)
      .sort((a, b) => (DEPTH[a.level] ?? 9) - (DEPTH[b.level] ?? 9) || west(a, b)));
  }
  return out;
}

/**
 * [{ id, name, spots }] for the continents that have somewhere to go. Switched
 * off places, places with nothing inside and doorways to other worlds are left out.
 */
export function tripGroups(hub, topicId = "") {
  const scenes = new Set();
  const open = (hub?.hotspots || []).filter((s) => {
    if (!isSpotEnabled(s) || !s.childSceneId || (s.childTopicId && s.childTopicId !== topicId)) return false;
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lng) || scenes.has(s.childSceneId)) return false;
    scenes.add(s.childSceneId);
    return true;
  });
  return TRIP_CONTINENTS
    .map(([id, name]) => ({ id, name, spots: inOrder(open.filter((s) => continentOfSpot(s) === id)) }))
    .filter((g) => g.spots.length);
}
