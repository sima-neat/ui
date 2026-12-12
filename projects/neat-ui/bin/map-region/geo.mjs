// The geometry the map region command needs: a rectangle around a point in meters, the union of
// rectangles, and the tiles a rectangle touches. A shape is a rectangle in degrees,
// `{ label, west, south, east, north }`, its label saying where it came from for messages.

/** Web Mercator's latitude limit, beyond which no tile lies. */
export const MAX_LATITUDE = 85.051129;

/** The WGS84 ellipsoid: its semi-major axis in meters and its squared eccentricity. */
const WGS84_A = 6378137;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);

const RADIANS = Math.PI / 180;

/**
 * The rectangle `width` by `height` meters centered on `lon`, `lat`, in degrees. The meters are
 * measured on the WGS84 ellipsoid at the center's latitude (its meridian and prime vertical radii),
 * which is exact to a few centimeters for the sizes a map region has.
 */
export function aroundBox(lon, lat, width, height) {
  const sin = Math.sin(lat * RADIANS);
  const w = 1 - WGS84_E2 * sin * sin;
  const meridian = (WGS84_A * (1 - WGS84_E2)) / w ** 1.5;
  const primeVertical = WGS84_A / Math.sqrt(w);
  const halfLat = height / 2 / meridian / RADIANS;
  const halfLon = width / 2 / (primeVertical * Math.cos(lat * RADIANS)) / RADIANS;
  return { west: lon - halfLon, south: lat - halfLat, east: lon + halfLon, north: lat + halfLat };
}

/** The smallest rectangle holding every one of `boxes`. */
export function unionBounds(boxes) {
  return {
    west: Math.min(...boxes.map((box) => box.west)),
    south: Math.min(...boxes.map((box) => box.south)),
    east: Math.max(...boxes.map((box) => box.east)),
    north: Math.max(...boxes.map((box) => box.north)),
  };
}

/** The middle of a rectangle, as `neat-map`'s `center` takes it. */
export function centerOf(bounds) {
  return { lat: (bounds.south + bounds.north) / 2, lon: (bounds.west + bounds.east) / 2 };
}

/** Whether rectangle `inner` lies inside rectangle `outer`, edges included. */
export function boxContains(outer, inner) {
  return (
    outer.west <= inner.west &&
    outer.south <= inner.south &&
    outer.east >= inner.east &&
    outer.north >= inner.north
  );
}

/** A longitude as a tile column's coordinate at `zoom`, a fraction of the world's width. */
const tileX = (lon, zoom) => ((lon + 180) / 360) * 2 ** zoom;
/** A latitude as a tile row's coordinate at `zoom`, counted from the north. */
function tileY(lat, zoom) {
  const phi = lat * RADIANS;
  return ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * 2 ** zoom;
}

/**
 * The tiles at `zoom` a rectangle overlaps, as column and row ranges, both ends included: those
 * Planetiler builds for it. A rectangle edge on a tile edge does not reach into the next tile.
 */
export function tileRange(box, zoom) {
  const last = 2 ** zoom - 1;
  const clamp = (value) => Math.min(Math.max(value, 0), last);
  const x0 = clamp(Math.floor(tileX(box.west, zoom)));
  const y0 = clamp(Math.floor(tileY(box.north, zoom)));
  return {
    zoom,
    x0,
    y0,
    x1: Math.max(x0, clamp(Math.ceil(tileX(box.east, zoom)) - 1)),
    y1: Math.max(y0, clamp(Math.ceil(tileY(box.south, zoom)) - 1)),
  };
}

/** Whether two tile ranges of one zoom share a tile. */
export function rangesOverlap(a, b) {
  return a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;
}
