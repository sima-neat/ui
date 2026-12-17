import { MAP_LOAD } from './map-load';
import { mulberry32 } from './prng';

/*
 * The route the map's bench draws with `?route=1`: a serpentine of five rows across the load's
 * area (`MAP_LOAD.area`, inside what the flight shows), 400 points about 10 m apart, each but the
 * ends nudged by up to 3 m (seeded), so the line winds as a road's does and is the same in every
 * run; about 4 km long. Its progress moves at 20 m a second and starts again at the end, so the
 * split moves with every update the page gives the map at 20 Hz.
 */

/** Points on the route. */
const POINTS = 400;
/** Rows of the serpentine. */
const ROWS = 5;
/** The share of the area's width and height the serpentine keeps clear on each side. */
const MARGIN = 0.1;
/** The most a point is nudged, in degrees (about 3 m). */
const NUDGE = 0.00003;
/** Meters a second the route is driven. */
const SPEED = 20;
/** The Earth's mean radius in meters, as the map measures a route's length. */
const EARTH_RADIUS = 6_371_008.8;

/** The great-circle distance between two points in degrees, meters. */
function groundMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The serpentine's corners, west to east and back, south to north. */
function corners(): [number, number][] {
  const { west, east, south, north } = MAP_LOAD.area;
  const left = west + (east - west) * MARGIN;
  const right = east - (east - west) * MARGIN;
  const bottom = south + (north - south) * MARGIN;
  const top = north - (north - south) * MARGIN;
  const out: [number, number][] = [];
  for (let row = 0; row < ROWS; row += 1) {
    const lat = bottom + ((top - bottom) * row) / (ROWS - 1);
    const [from, to] = row % 2 === 0 ? [left, right] : [right, left];
    out.push([from, lat], [to, lat]);
  }
  return out;
}

/** `POINTS` points evenly along the corners' path, the inner ones nudged. */
function serpentine(): Float64Array {
  const path = corners();
  const along = [0];
  for (let i = 1; i < path.length; i += 1) {
    along.push(along[i - 1] + groundMeters(...path[i - 1], ...path[i]));
  }
  const total = along[along.length - 1];
  const nudge = mulberry32(0x40a7e);
  const lonLat = new Float64Array(POINTS * 2);
  let segment = 1;
  for (let k = 0; k < POINTS; k += 1) {
    const at = (total * k) / (POINTS - 1);
    while (segment < path.length - 1 && along[segment] < at) segment += 1;
    const t = (at - along[segment - 1]) / (along[segment] - along[segment - 1]);
    const [lon0, lat0] = path[segment - 1];
    const [lon1, lat1] = path[segment];
    const inner = k > 0 && k < POINTS - 1;
    lonLat[2 * k] = lon0 + (lon1 - lon0) * t + (inner ? (nudge() * 2 - 1) * NUDGE : 0);
    lonLat[2 * k + 1] = lat0 + (lat1 - lat0) * t + (inner ? (nudge() * 2 - 1) * NUDGE : 0);
  }
  return lonLat;
}

/** The length of `lonLat`'s path on the ground, meters, as the map measures it. */
function lengthOf(lonLat: Float64Array): number {
  let meters = 0;
  for (let i = 2; i + 1 < lonLat.length; i += 2) {
    meters += groundMeters(lonLat[i - 2], lonLat[i - 1], lonLat[i], lonLat[i + 1]);
  }
  return meters;
}

const LON_LAT = serpentine();
const METERS = lengthOf(LON_LAT);

export const MAP_ROUTE = {
  /** The path, longitude, latitude pairs in degrees: one array, kept, as an app keeps its path. */
  lonLat: LON_LAT,
  /** Its length on the ground, meters. */
  meters: METERS,
  /** Meters driven after `seconds`, starting again at the end. */
  progressAt: (seconds: number): number => (SPEED * seconds) % METERS,
} as const;
