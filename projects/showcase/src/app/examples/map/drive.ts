import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type {
  NeatMapFrame,
  NeatMapPosition,
  NeatMapRoute,
  NeatMapWaypoint,
} from '@sima-palette/ui/map';
import { LOOP } from './tracks';
import { Track } from './traffic';

/*
 * A made-up delivery round for the map's Routes example: a route along most of the loop round a
 * block (`tracks.ts`), with a start, two named stops and an end, and a van driving it at a steady
 * speed, back at the start once it arrives, so the example repeats. A moment is a function of time
 * alone: the same moment draws the same route and frame, on every load and in every picture.
 */

/** The loop, measured. */
const TRACK = new Track(LOOP);

/** How much of the loop the route takes, so its end stands apart from its start. */
const SHARE = 0.8;

/** The route's length, m. */
const LENGTH = TRACK.length * SHARE;

/** The van's speed, m/s (36 km/h). */
const SPEED = 10;

/** The route's path, from the loop's start to the route's end. */
const PATH = TRACK.upTo(LENGTH);

/** The middle of the rectangle around the route, where the example centers its map. */
export const ROUND_CENTER: NeatMapPosition = (() => {
  const lon = PATH.filter((_, i) => i % 2 === 0);
  const lat = PATH.filter((_, i) => i % 2 === 1);
  return {
    lon: (Math.min(...lon) + Math.max(...lon)) / 2,
    lat: (Math.min(...lat) + Math.max(...lat)) / 2,
  };
})();

/** The waypoints, each with how far along the route it is, as a share of its length. */
const STOPS: readonly (Omit<NeatMapWaypoint, 'lat' | 'lon' | 'passed'> & { at: number })[] = [
  { at: 0, name: 'Depot' },
  { at: 0.3, name: 'Bakery' },
  { at: 0.65, name: 'Pharmacy' },
  { at: 1, name: 'Garage' },
];

/**
 * The waypoints with the first `passed` of them passed, one array for each count, so the map is
 * given a new array only when a waypoint is passed.
 */
const WAYPOINTS: readonly (readonly NeatMapWaypoint[])[] = Array.from(
  { length: STOPS.length + 1 },
  (_, passed) =>
    STOPS.map(({ at, name }, i) => ({ ...TRACK.at(at * LENGTH), name, passed: i < passed })),
);

/** A moment of the round: the route, with how far the van has come, and the van. */
export interface Round {
  readonly route: NeatMapRoute;
  readonly frame: NeatMapFrame;
}

/** The round `seconds` after the start. */
export function roundAt(seconds: number): Round {
  return roundAtDistance((SPEED * seconds) % LENGTH);
}

/** A position along the route, including the end at 100 percent. */
export function roundAtPercent(percent: number): Round {
  return roundAtDistance((percent / 100) * LENGTH);
}

function roundAtDistance(progress: number): Round {
  const passed = STOPS.filter(({ at }) => at * LENGTH <= progress).length;
  return {
    route: { id: 'round', lonLat: PATH, progress, waypoints: WAYPOINTS[passed] },
    frame: {
      objects: [
        {
          id: 'van',
          label: 'van',
          length: 5.5,
          width: 2.1,
          ...TRACK.at(progress),
          bearing: TRACK.bearing(progress),
          text: `${Math.round(SPEED * 3.6)} km/h`,
        },
      ],
    },
  };
}

/**
 * The round, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function roundFrames(): Signal<Round> {
  const started = performance.now();
  const round = signal(roundAt(0));
  const timer = setInterval(() => round.set(roundAt((performance.now() - started) / 1000)), 50);
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return round.asReadonly();
}
