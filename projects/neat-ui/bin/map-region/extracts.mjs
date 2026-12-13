// Which OpenStreetMap extract each shape is cut from: the smallest of Geofabrik's that contains it
// (its index lists each extract's polygon), or the smallest of the files given with `--osm` whose
// bounds contain it. Shapes of different extracts are cut apart and merged afterwards, which works
// only while no two of them share a tile, so shapes close enough to share one are moved together
// into one extract that holds them all, or refused.
import { basename } from 'node:path';
import { RegionError } from './args.mjs';
import { boxContains, rangesOverlap, tileRange } from './geo.mjs';
import { POLY_STEP } from './poly.mjs';

/**
 * An extract: `id`, `name` and `title` (the two together) for messages, `area` (square degrees)
 * to pick the smallest, `bounds`, and `contains(box)`. Geofabrik's have `url`, their `.osm.pbf`; a
 * given file has `path`, which is its name and title too.
 */

/** The area of a ring in square degrees, by the shoelace formula. */
function ringArea(ring) {
  let twice = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    twice += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return Math.abs(twice) / 2;
}

/** Whether a point lies inside a polygon's rings by the even-odd rule (holes excluded). */
function pointInRings(lon, lat, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
  }
  return inside;
}

/** Whether segment `p`–`q` meets the rectangle, edges included (Liang–Barsky clipping). */
function segmentMeetsBox([px, py], [qx, qy], box) {
  const dx = qx - px;
  const dy = qy - py;
  let t0 = 0;
  let t1 = 1;
  const edges = [
    [-dx, px - box.west],
    [dx, box.east - px],
    [-dy, py - box.south],
    [dy, box.north - py],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * Whether a rectangle lies inside a polygon (GeoJSON rings, the outer first): its corners inside
 * and no edge of any ring reaching into it, so neither the outline's bays nor a hole cut it.
 */
export function polygonContains(rings, box) {
  const corners = [
    [box.west, box.south],
    [box.east, box.south],
    [box.east, box.north],
    [box.west, box.north],
  ];
  if (!corners.every(([lon, lat]) => pointInRings(lon, lat, rings))) return false;
  return rings.every((ring) =>
    ring.every((point, i) => i === 0 || !segmentMeetsBox(ring[i - 1], point, box)),
  );
}

/** The bounds of a list of rings. */
function ringsBounds(rings) {
  const points = rings.flat();
  return {
    west: Math.min(...points.map(([lon]) => lon)),
    south: Math.min(...points.map(([, lat]) => lat)),
    east: Math.max(...points.map(([lon]) => lon)),
    north: Math.max(...points.map(([, lat]) => lat)),
  };
}

/** The extracts of Geofabrik's index (`index-v1.json`, a GeoJSON FeatureCollection). */
export function geofabrikExtracts(index) {
  return index.features
    .filter((feature) => feature.properties?.urls?.pbf && feature.geometry)
    .map((feature) => {
      const { type, coordinates } = feature.geometry;
      const polygons = type === 'Polygon' ? [coordinates] : coordinates;
      const parts = polygons.map((rings) => ({ rings, bounds: ringsBounds(rings) }));
      return {
        id: feature.properties.id,
        name: feature.properties.name ?? feature.properties.id,
        title: `${feature.properties.name ?? feature.properties.id} (${feature.properties.id})`,
        url: feature.properties.urls.pbf,
        area: polygons.reduce(
          (sum, [outer, ...holes]) =>
            sum + ringArea(outer) - holes.reduce((holeSum, hole) => holeSum + ringArea(hole), 0),
          0,
        ),
        bounds: ringsBounds(polygons.flat()),
        contains: (box) =>
          parts.some((part) => boxContains(part.bounds, box) && polygonContains(part.rings, box)),
      };
    });
}

/** A local `.osm.pbf` file as an extract, by the bounds its header gives. */
export function fileExtract(path, bounds) {
  return {
    id: basename(path),
    name: path,
    title: path,
    path,
    area: (bounds.east - bounds.west) * (bounds.north - bounds.south),
    bounds,
    contains: (box) => boxContains(bounds, box),
  };
}

/** The smallest of `extracts` that contains every one of `shapes`, or null. */
function smallestContaining(extracts, shapes) {
  const fitting = extracts.filter((extract) => shapes.every((shape) => extract.contains(shape)));
  return fitting.sort((a, b) => a.area - b.area)[0] ?? null;
}

/**
 * The tiles at `zoom` Planetiler may build for `shape`: those of its box grown by `POLY_STEP` on
 * every side. The `.poly` file rounds the box to that step, and Planetiler's floating point and
 * this command's can each put an edge lying on a tile edge on either side of it; grown, a shape
 * that reaches a tile edge counts the tile beyond, so two shapes meeting there are found here,
 * before anything is downloaded, not by the merge after the cuts.
 */
const reach = (shape, zoom) =>
  tileRange(
    {
      west: shape.west - POLY_STEP,
      south: shape.south - POLY_STEP,
      east: shape.east + POLY_STEP,
      north: shape.north + POLY_STEP,
    },
    zoom,
  );

/** The first tile at `zoom` that a shape of `a` and a shape of `b` may share (`reach`), or null. */
function sharedTile(a, b, zoom) {
  for (const shapeA of a.shapes) {
    for (const shapeB of b.shapes) {
      const rangeA = reach(shapeA, zoom);
      const rangeB = reach(shapeB, zoom);
      if (rangesOverlap(rangeA, rangeB)) {
        const tile = `${zoom}/${Math.max(rangeA.x0, rangeB.x0)}/${Math.max(rangeA.y0, rangeB.y0)}`;
        return { shapeA, shapeB, tile };
      }
    }
  }
  return null;
}

/**
 * The extracts to cut and the shapes each is cut for: `[{ extract, shapes }]`, in the order of the
 * shapes. Each shape goes to the smallest extract containing it; `missing(shape)` says what to do
 * about one none contains. Groups whose shapes share a tile at `minzoom` (and so at every zoom
 * above) go together into the smallest extract containing all their shapes; where there is none,
 * the shapes are refused, with `apart` saying what else to do.
 */
export function groupShapes(shapes, extracts, { minzoom, missing, apart }) {
  let groups = [];
  for (const shape of shapes) {
    const extract = smallestContaining(extracts, [shape]);
    if (!extract) throw new RegionError(missing(shape));
    const group = groups.find((candidate) => candidate.extract === extract);
    if (group) group.shapes.push(shape);
    else groups.push({ extract, shapes: [shape] });
  }

  const order = (list) => shapes.filter((shape) => list.includes(shape));
  for (;;) {
    let joined = false;
    for (let i = 0; i < groups.length && !joined; i++) {
      for (let j = i + 1; j < groups.length && !joined; j++) {
        const shared = sharedTile(groups[i], groups[j], minzoom);
        if (!shared) continue;
        const both = order([...groups[i].shapes, ...groups[j].shapes]);
        const extract = smallestContaining(extracts, both);
        if (!extract) {
          throw new RegionError(
            `${shared.shapeA.label} (from ${groups[i].extract.id}) and ${shared.shapeB.label} ` +
              `(from ${groups[j].extract.id}) share tile ${shared.tile}, and no extract holds both. ` +
              `Shapes from different extracts must not share a tile at any zoom from --minzoom ` +
              `(${minzoom}) up: move them apart, raise --minzoom, or ${apart}.`,
          );
        }
        // A third group of the same extract joins them too: one extract is cut once.
        const same = groups.find((group, k) => k !== i && k !== j && group.extract === extract);
        const joinedGroup = { extract, shapes: order([...both, ...(same?.shapes ?? [])]) };
        groups = groups
          .map((group, k) => (k === i ? joinedGroup : group))
          .filter((group, k) => k !== j && group !== same);
        joined = true;
      }
    }
    if (!joined) return groups;
  }
}
