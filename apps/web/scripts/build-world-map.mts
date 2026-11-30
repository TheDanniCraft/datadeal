/**
 * Builds public/maps/countries.json: world country outlines (Natural Earth
 * 1:110m via world-atlas) as GeoJSON with ISO alpha-2 codes, served from our
 * own origin so the insights map loads nothing from third parties.
 * Run: bun scripts/build-world-map.mts
 */
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";

const require = createRequire(import.meta.url);
const topology = JSON.parse(
  readFileSync(require.resolve("world-atlas/countries-110m.json"), "utf8"),
) as Topology;

const english = new Intl.DisplayNames(["en"], { type: "region" });
const byName = new Map<string, string>();
for (let a = 65; a <= 90; a++)
  for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    const name = english.of(code);
    if (name && name !== code) byName.set(name.toLowerCase(), code);
  }
// world-atlas abbreviations and older names.
const overrides: Record<string, string> = {
  "united states of america": "US",
  "dem. rep. congo": "CD",
  congo: "CG",
  "w. sahara": "EH",
  "central african rep.": "CF",
  "bosnia and herz.": "BA",
  "dominican rep.": "DO",
  "s. sudan": "SS",
  "eq. guinea": "GQ",
  "solomon is.": "SB",
  "falkland is.": "FK",
  "fr. s. antarctic lands": "TF",
  "n. cyprus": "CY",
  somaliland: "SO",
  kosovo: "XK",
  "côte d'ivoire": "CI",
  eswatini: "SZ",
  macedonia: "MK",
  "north macedonia": "MK",
  czechia: "CZ",
  "timor-leste": "TL",
  palestine: "PS",
  myanmar: "MM",
  bahamas: "BS",
  russia: "RU",
  "south korea": "KR",
  "north korea": "KP",
  laos: "LA",
  vietnam: "VN",
  syria: "SY",
  iran: "IR",
  tanzania: "TZ",
  bolivia: "BO",
  venezuela: "VE",
  moldova: "MD",
  brunei: "BN",
  taiwan: "TW",
  antarctica: "AQ",
  greenland: "GL",
  "puerto rico": "PR",
  "new caledonia": "NC",
  gambia: "GM",
  turkey: "TR",
  turkiye: "TR",
  "trinidad and tobago": "TT",
};
/** The middle of a country's largest outline, for its marker. */
function centerOf(geometry: GeoJSON.Geometry): [number, number] | null {
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  let best: number[][] = [];
  let area = -1;
  for (const [ring] of polygons) {
    const xs = ring.map((point) => point[0]);
    const ys = ring.map((point) => point[1]);
    const size =
      (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (size > area) {
      area = size;
      best = ring;
    }
  }
  if (!best.length) return null;
  const xs = best.map((point) => point[0]);
  const ys = best.map((point) => point[1]);
  return [
    (Math.max(...xs) + Math.min(...xs)) / 2,
    (Math.max(...ys) + Math.min(...ys)) / 2,
  ];
}

const collection = feature(
  topology,
  topology.objects.countries,
) as unknown as GeoJSON.FeatureCollection;
/**
 * Rings that cross the date line (Russia, Alaska, Fiji) jump from +180° to
 * −180° and would be filled across the whole map: move their western half
 * east so each ring stays continuous.
 */
function unwrap(geometry: GeoJSON.Geometry) {
  const rings =
    geometry.type === "Polygon"
      ? geometry.coordinates
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates.flat()
        : [];
  for (const ring of rings) {
    const xs = ring.map((point) => point[0]);
    if (Math.max(...xs) - Math.min(...xs) <= 180) continue;
    for (const point of ring) if (point[0] < 0) point[0] += 360;
  }
}
for (const item of collection.features) unwrap(item.geometry);

const missing: string[] = [];
for (const item of collection.features) {
  const name = String(item.properties?.name ?? "").toLowerCase();
  const iso2 = overrides[name] ?? byName.get(name);
  if (!iso2) missing.push(name);
  item.properties = {
    iso2: iso2 ?? null,
    name: item.properties?.name,
    center: centerOf(item.geometry),
  };
}
// Two decimals (about 1 km) are plenty at world scale and halve the file.
writeFileSync(
  new URL("../public/maps/countries.json", import.meta.url),
  JSON.stringify(collection, (key, value) =>
    typeof value === "number" && key !== "iso2"
      ? Math.round(value * 100) / 100
      : value,
  ),
);
// MapLibre's worker, served from our origin instead of a CDN.
const maplibre = dirname(require.resolve("maplibre-gl/package.json"));
for (const file of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"])
  copyFileSync(
    join(maplibre, "dist", file),
    new URL("../public/maps/" + file, import.meta.url),
  );

console.log(
  `${collection.features.length} countries` +
    (missing.length ? `; no code for: ${missing.join(", ")}` : ""),
);
