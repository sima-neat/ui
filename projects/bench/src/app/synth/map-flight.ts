/*
 * The map's measured path: a fixed 20 s flight over the middle of the showcase's area, which the
 * bench's tiles cover. It is a function of time alone, so every run draws the same views: a pan at zoom 16
 * to 17 (the first 5 s), a zoom out to 14 and in to 18, a full turn of the bearing and a tilt from
 * 0 to 60 degrees and back, all at once, so the map pays for each on top of the others. It ends
 * where it began (the bearing at 360, a full turn), so a page that measures longer than 20 s flies
 * it again.
 */

/** Where the bench serves its tiles from, relative to the page. */
export const MAP_TILES = 'map/showcase.pmtiles';

/** The showcase's terrain around the tiles' area, served beside them, as `neat-map` takes it. */
export const MAP_TERRAIN = { tiles: 'map/showcase-terrain.pmtiles' } as const;

/** The middle of the tiles' area. */
export const AREA_CENTER = { lat: 48.773854, lon: 9.187424 };

/** One moment of the flight: the four view models of `neat-map`. */
export interface MapFlightView {
  readonly center: { readonly lat: number; readonly lon: number };
  readonly zoom: number;
  readonly bearing: number;
  readonly pitch: number;
}

const DURATION_MS = 20_000;
/** Degrees the center strays from the middle: a figure eight about 600 m wide. */
const REACH = { lon: 0.004, lat: 0.0025 };
/** The zoom at the given seconds, between which it changes linearly. */
const ZOOMS: readonly (readonly [seconds: number, zoom: number])[] = [
  [0, 16],
  [5, 17],
  [8, 14],
  [14, 18],
  [17, 17],
  [20, 16],
];
/** The most the flight tilts the map, in degrees. */
export const MAX_PITCH = 60;

function zoomAt(ms: number): number {
  const seconds = ms / 1000;
  const next = ZOOMS.findIndex(([at]) => at >= seconds);
  if (next <= 0) return ZOOMS[Math.max(next, 0)][1];
  const [from, a] = ZOOMS[next - 1];
  const [to, b] = ZOOMS[next];
  return a + ((b - a) * (seconds - from)) / (to - from);
}

export const MAP_FLIGHT = {
  durationMs: DURATION_MS,
  /** The view `ms` into the flight; a time past its end is the same time into the next flight. */
  viewAt(ms: number): MapFlightView {
    const t = ms > DURATION_MS ? ms % DURATION_MS : ms;
    const turn = t / DURATION_MS;
    return {
      center: {
        lat: AREA_CENTER.lat + REACH.lat * Math.sin(4 * Math.PI * turn),
        lon: AREA_CENTER.lon + REACH.lon * Math.sin(2 * Math.PI * turn),
      },
      zoom: zoomAt(t),
      bearing: 360 * turn,
      pitch: (MAX_PITCH / 2) * (1 - Math.cos(2 * Math.PI * turn)),
    };
  },
} as const;
