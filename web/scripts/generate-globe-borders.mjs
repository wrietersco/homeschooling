// Codegen: build the globe's country-border dataset from Natural Earth 50m
// (public domain, via the world-atlas package) keyed by our gazetteer's ISO2
// codes. Land features that are not sovereign countries in the gazetteer
// (Antarctica, Greenland, …) are kept under the reserved "_other" key so the
// globe still draws them. Run: node scripts/generate-globe-borders.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { feature } from "topojson-client";
import { slugName, countries } from "../../functions/lib/wikidoGazetteer.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const topo = JSON.parse(readFileSync(path.join(root, "node_modules/world-atlas/countries-50m.json"), "utf8"));

// Natural Earth display names that don't slug-match the gazetteer name.
const NAME_ALIASES = {
  "united states of america": "us",
  "dem rep congo": "cd",
  "democratic republic of the congo": "cd",
  congo: "cg",
  "republic of the congo": "cg",
  turkey: "tr",
  "czech rep": "cz",
  "czech republic": "cz",
  "bosnia and herz": "ba",
  "dominican rep": "do",
  "eq guinea": "gq",
  "central african rep": "cf",
  "s sudan": "ss",
  "solomon is": "sb",
  "cote d ivoire": "ci",
  "ivoire cote": "ci",
  eswatini: "sz",
  swaziland: "sz",
  macedonia: "mk",
  "north macedonia": "mk",
  "united kingdom of great britain and northern ireland": "gb",
  korea: "kr",
  "south korea": "kr",
  "dem rep korea": "kp",
  "north korea": "kp",
  "lao pdr": "la",
  laos: "la",
  "myanmar burma": "mm",
  burma: "mm",
  "timor leste": "tl",
  "east timor": "tl",
  "cabo verde": "cv",
  "cape verde": "cv",
  "sao tome and principe": "st",
  palestine: "ps",
  "west bank": "ps",
  "vatican city": "va",
  micronesia: "fm",
  "federated states of micronesia": "fm",
  "marshall is": "mh",
  "marshall islands": "mh",
  "cayman is": null,
  "antigua and barb": "ag",
  "st kitts and nevis": "kn",
  "st vin and gren": "vc",
};

const norm = (s) => slugName(s).replace(/-/g, " ").trim();
const byName = new Map(countries.map((c) => [norm(c.name), c.id]));

const out = {};
const other = [];
const matchedNames = new Set();
const unmatchedCountries = new Set(countries.map((c) => c.id));

const round = (n) => Math.round(n * 100) / 100;
// Douglas–Peucker: the raw 50m outlines carry ~100k points, far more than a
// spinning canvas needs. Keeping points that stray > TOLERANCE degrees from
// their chord is invisible on screen and about a third of the weight.
const TOLERANCE = 0.08;
function simplify(points) {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    const [ax, ay] = points[from];
    const dx = points[to][0] - ax;
    const dy = points[to][1] - ay;
    const len = Math.hypot(dx, dy);
    let far = 0;
    let index = -1;
    for (let i = from + 1; i < to; i += 1) {
      const px = points[i][0] - ax;
      const py = points[i][1] - ay;
      // a closed ring starts and ends on one point: measure from that point
      const d = len ? Math.abs(dx * py - dy * px) / len : Math.hypot(px, py);
      if (d > far) { far = d; index = i; }
    }
    if (far > TOLERANCE) {
      keep[index] = 1;
      stack.push([from, index], [index, to]);
    }
  }
  const out = points.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : points; // short arcs and tiny islands stay as they are
}
// Simplify the topology's shared arcs, not each country's ring: neighbours then
// keep exactly the same border and no slivers open between them.
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  const points = arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [round(x * scale[0] + translate[0]), round(y * scale[1] + translate[1])];
  });
  return simplify(points);
});
const geo = feature({ ...topo, transform: undefined, arcs }, topo.objects.countries);
const ring = (r) => r;

for (const f of geo.features) {
  const polys =
    f.geometry.type === "Polygon"
      ? [f.geometry.coordinates]
      : f.geometry.type === "MultiPolygon"
        ? f.geometry.coordinates
        : [];
  const shapes = polys.map((p) => p.map(ring));
  const name = norm(f.properties?.name);
  const alias = NAME_ALIASES[name];
  const iso2 = alias !== undefined ? alias : byName.get(name);
  if (iso2) {
    out[iso2] = (out[iso2] || []).concat(shapes);
    matchedNames.add(name);
    unmatchedCountries.delete(iso2);
  } else {
    other.push(...shapes);
  }
}

// Sovereign land that Natural Earth 110m does not carry (microstates and tiny
// island nations) — pins still show for them; only their outline is absent.
const TINY_NATIONS = new Set(["mc", "sm", "va", "li", "mt", "sg", "bh", "mv", "bb", "sc", "km", "mu", "tv", "nr", "pw", "mh", "ki", "to", "ws", "fm"]);
const gaps = [...unmatchedCountries].filter((id) => !TINY_NATIONS.has(id));

const payload = { ...out, _other: other };
const file = `// GENERATED by scripts/generate-globe-borders.mjs — do not edit by hand.
// Country borders from Natural Earth 50m (public domain, via world-atlas),
// simplified to about ${TOLERANCE} degrees,
// keyed by gazetteer ISO2; "_other" holds land that is not a gazetteer
// country (Antarctica, Greenland, …). Each polygon is [outerRing, ...holes],
// each ring a list of [lng, lat].
export const COUNTRY_BORDERS = ${JSON.stringify(payload)};
`;
writeFileSync(path.join(root, "src/lib/wikido/globe/borders.js"), file);
console.log(`matched ${Object.keys(out).length - 0} countries, ${other.length} other features, ${(file.length / 1024).toFixed(0)} KB`);
if (gaps.length) console.log("gazetteer countries WITHOUT borders:", gaps.join(", "));
