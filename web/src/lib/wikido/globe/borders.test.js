import { describe, it, expect } from "vitest";
import { COUNTRY_BORDERS } from "./borders.js";
import { countries } from "../../../../../functions/lib/wikidoGazetteer.js";

// The border dataset is GENERATED from Natural Earth 50m (public domain) by
// scripts/generate-globe-borders.mjs. These checks catch a broken or stale
// codegen run before a malformed ring reaches a child's screen.
describe("globe country borders", () => {
  it("covers the world's sovereign land", () => {
    const keyed = Object.keys(COUNTRY_BORDERS).filter((k) => !k.startsWith("_"));
    expect(keyed.length).toBeGreaterThanOrEqual(160);
    // the places the user actually pins first
    for (const id of ["pk", "in", "us", "cn", "br", "eg", "tr", "gb", "za", "jp"]) {
      expect(COUNTRY_BORDERS[id], id).toBeTruthy();
    }
    // non-sovereign land kept for the globe's drawing (Antarctica, Greenland…)
    expect(COUNTRY_BORDERS._other.length).toBeGreaterThan(5);
  });

  it("carries valid coordinates and well-formed polygons", () => {
    // collected and asserted once: an expect() per point is too slow here
    const bad = [];
    for (const [id, polys] of Object.entries(COUNTRY_BORDERS)) {
      if (!polys.length) bad.push(`${id}: no polygons`);
      for (const rings of polys) {
        if (!rings.length) bad.push(`${id}: empty polygon`);
        for (const ring of rings) {
          if (ring.length < 4) bad.push(`${id}: short ring`);
          if (ring.some(([lng, lat]) => !(Math.abs(lng) <= 180 && Math.abs(lat) <= 90))) bad.push(`${id}: off the planet`);
          // rings are closed (first point repeats at the end)
          if (String(ring[0]) !== String(ring[ring.length - 1])) bad.push(`${id}: open ring`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("covers most of the gazetteer, and the gaps are only tiny nations", () => {
    const keyed = new Set(Object.keys(COUNTRY_BORDERS));
    const missing = countries.filter((c) => !keyed.has(c.id)).map((c) => c.id);
    // everything else than this allowlist of microstates / tiny islands must
    // have outlines — a big country without borders is a codegen regression
    // (ag/dm/gd/lc/kn/vc are Caribbean island nations too small to have kept an outline at 110m; xk is
    // Kosovo, drawn inside the "_other" land until Natural Earth names it)
    const tiny = new Set(["ad", "cv", "st", "mc", "sm", "va", "li", "mt", "sg", "bh", "mv", "bb", "sc", "km", "mu", "tv", "nr", "pw", "mh", "ki", "to", "ws", "fm", "ag", "dm", "gd", "lc", "kn", "vc", "xk"]);
    expect(missing.filter((id) => !tiny.has(id))).toEqual([]);
  });
});
