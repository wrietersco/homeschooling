import { describe, it, expect } from "vitest";
import { boxesOverlap, countryAreas, layoutFootprints, layoutLabels, pinBox, LABEL_STYLES } from "./labels.js";
import { CITY_FOOTPRINTS } from "./urban.js";
import { cities } from "../../../../../functions/lib/wikidoGazetteer.js";
import { continentAt, continentPieces, landByContinent, CONTINENT_STYLES } from "./continents.js";
import { isHidden, ringVecs } from "./render.js";
import { latLngToVec3 } from "./projection.js";
import { COUNTRY_BORDERS } from "./borders.js";

const measure = (text) => text.length * 7;
const view = (lat, lng, r, w = 1200, h = 900) => ({ w, h, rot: { lambda: lng, phi: lat }, r });
const names = (labels, kind) => labels.filter((l) => l.kind === kind).map((l) => l.text);
const boxOf = (l) => {
  const half = measure(l.text) / 2;
  const tall = LABEL_STYLES[l.kind].height / 2;
  return { x0: l.x - half, x1: l.x + half, y0: l.y - tall, y1: l.y + tall };
};

describe("globe continent mapping", () => {
  const where = (iso2) => new Set(COUNTRY_BORDERS[iso2].flatMap((p) => continentPieces(iso2, p).map((x) => x.continentId)));

  it("paints countries with their real continent, Americas and Oceania included", () => {
    expect([...where("pk")]).toEqual(["asia"]);
    expect([...where("eg")]).toEqual(["africa"]);
    expect([...where("br")]).toEqual(["south-america"]);
    expect([...where("mx")]).toEqual(["north-america"]);
    expect([...where("au")]).toEqual(["oceania"]);
    expect([...where("gb")]).toEqual(["europe"]);
  });

  it("splits Russia at the Urals, Chukotka staying in Asia", () => {
    expect([...where("ru")].sort()).toEqual(["asia", "europe"]);
    const chukotka = [[[-175, 65], [-172, 65], [-172, 67], [-175, 67], [-175, 65]]];
    expect(continentPieces("ru", chukotka).map((p) => p.continentId)).toEqual(["asia"]);
  });

  it("places overseas land and unnamed land by where it is", () => {
    expect(where("fr").has("europe")).toBe(true);
    expect(where("fr").has("south-america")).toBe(true); // French Guiana
    expect(continentAt(-42, 72)).toBe("north-america"); // Greenland
    expect(continentAt(20, -80)).toBe("antarctica");
    expect(continentAt(-13, 24)).toBe("africa"); // Western Sahara
    expect(continentAt(33.6, 35.2)).toBe("asia"); // northern Cyprus
  });

  it("has a colour for every continent it hands out", () => {
    for (const id of Object.keys(landByContinent(COUNTRY_BORDERS))) expect(CONTINENT_STYLES[id], id).toBeTruthy();
  });
});

describe("globe label layout", () => {
  const opts = { borders: COUNTRY_BORDERS, measure };

  it("names continents and oceans on the whole Earth, not countries or cities", () => {
    const out = layoutLabels(view(22, 70, 340), opts);
    expect(names(out, "continent")).toEqual(expect.arrayContaining(["Asia", "Africa", "Europe"]));
    expect(names(out, "ocean")).toContain("Indian Ocean");
    expect(names(out, "city")).toEqual([]);
    expect(names(out, "country")).toEqual([]);
  });

  it("names the big countries first as the child zooms in", () => {
    const near = names(layoutLabels(view(25, 75, 600), opts), "country");
    expect(near).toContain("India");
    expect(near).toContain("China");
    expect(near).not.toContain("Bhutan");
    expect(countryAreas(COUNTRY_BORDERS).get("in")).toBeGreaterThan(countryAreas(COUNTRY_BORDERS).get("bt"));
  });

  it("names capitals and cities with a dot when zoomed close", () => {
    const out = layoutLabels(view(31.5, 73, 3500), opts);
    expect([...names(out, "city"), ...names(out, "capital")]).toEqual(expect.arrayContaining(["Lahore", "Islamabad"]));
    for (const l of out.filter((x) => x.kind === "city" || x.kind === "capital")) expect(l.dot).toBeTruthy();
  });

  it("never lets two names overlap", () => {
    for (const [r, w, h] of [[142, 375, 700], [340, 1200, 900], [900, 1200, 900], [4000, 375, 700]]) {
      const boxes = layoutLabels(view(30, 70, r, w, h), opts).map(boxOf);
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) expect(boxesOverlap(boxes[i], boxes[j])).toBe(false);
      }
    }
  });

  it("keeps clear of the tappable pins and doesn't repeat their names", () => {
    const pin = { x: 600, y: 450, label: "Lahore" };
    const out = layoutLabels(view(31.55, 74.34, 3500), { ...opts, pins: [pin] });
    expect(out.map((l) => l.text)).not.toContain("Lahore");
    const taken = pinBox(pin, measure);
    for (const l of out) expect(boxesOverlap(boxOf(l), taken), l.text).toBe(false);
  });

  it("hides names on the far side of the planet", () => {
    const out = layoutLabels(view(22, 70, 340), opts);
    expect(out.map((l) => l.text)).not.toContain("South America");
  });
});

describe("globe outline rotation", () => {
  it("skips only outlines that are wholly on the far side", () => {
    for (const rot of [{ lambda: 70, phi: 22 }, { lambda: -90, phi: -60 }, { lambda: 180, phi: 80 }]) {
      for (const polys of Object.values(COUNTRY_BORDERS)) {
        for (const [outer] of polys) {
          if (isHidden(outer, rot)) expect(ringVecs(outer, rot).every((v) => v.z <= 0)).toBe(true);
        }
      }
    }
  });

  it("matches the point-by-point projection", () => {
    const rot = { lambda: 73, phi: -31 };
    const list = [[10, 20], [-170, 65], [120, -40]];
    ringVecs(list, rot).forEach((v, i) => {
      const want = latLngToVec3(list[i][1], list[i][0], rot);
      expect(v.x).toBeCloseTo(want.x, 9);
      expect(v.y).toBeCloseTo(want.y, 9);
      expect(v.z).toBeCloseTo(want.z, 9);
    });
  });
});

describe("globe city footprints", () => {
  const near = view(31.5, 73, 3500);
  const shapes = (v, extra = {}) => layoutFootprints(v, layoutLabels(v, { measure }), { urban: CITY_FOOTPRINTS, ...extra }).map((f) => f.id);

  it("only holds shapes of real gazetteer cities, close to where they are", () => {
    const byId = new Map(cities.map((c) => [c.id, c]));
    expect(Object.keys(CITY_FOOTPRINTS).length).toBeGreaterThan(400);
    const bad = Object.entries(CITY_FOOTPRINTS).filter(([id, ring]) => {
      const c = byId.get(id);
      return !c || ring.length < 4 || !ring.some(([lng, lat]) => Math.hypot(lng - c.lng, lat - c.lat) < 1.5);
    });
    expect(bad.map(([id]) => id)).toEqual([]);
  });

  it("draws the shapes of named cities once they are big enough to see", () => {
    expect(shapes(near)).toContain("lahore-pk");
    expect(shapes(view(22, 70, 340))).toEqual([]); // whole Earth
    expect(shapes(view(31.5, 73, 700))).not.toContain("multan-pk"); // named, but a few pixels wide
  });

  it("draws a pinned city's shape although the pin replaces its name", () => {
    const pins = [{ x: 600, y: 450, label: "Lahore" }];
    expect(shapes(view(31.55, 74.34, 3500), { pins })).toContain("lahore-pk");
  });
});
