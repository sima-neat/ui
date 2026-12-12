import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP, SOUTH_EAST_TO_WEST, SOUTH_WEST_TO_WEST, WEST_TO_SOUTH_EAST } from './tracks';

/*
 * Made-up traffic for the map's examples: 21 vehicles driving along real roads at the
 * Ostring's roundabout (`tracks.ts`). Each track's vehicles keep evenly apart and pass any point of
 * it once every `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same
 * moment draws the same frame, on every load and in every picture. Nothing here comes from a real
 * recording.
 */

/** Seconds between two vehicles of a track passing the same point; the scene repeats as often. */
export const HEADWAY = 17;

/**
 * How far ahead and behind a vehicle its heading looks along the road, m: a heading from the road's
 * course over that stretch turns smoothly through a corner instead of snapping at each point.
 */
const LOOK = 4;

/**
 * What a vehicle is: its label and its size, m. A car has no height: tilted, the map draws it as
 * its 3D model, which keeps its own proportions.
 */
interface Kind {
  readonly label: string;
  readonly length: number;
  readonly width: number;
  readonly height?: number;
}

const CAR: Kind = { label: 'car', length: 4.6, width: 1.9 };
const BUS: Kind = { label: 'bus', length: 12, width: 2.55, height: 3.2 };
const TRUCK: Kind = { label: 'truck', length: 9, width: 2.5, height: 3.6 };

/** A track and the vehicles on it. */
interface Fleet {
  /** The track: longitude, latitude pairs. */
  readonly lonLat: Float64Array;
  /** Whether its last point joins its first, so the vehicles go round; else they start again. */
  readonly closed: boolean;
  /** Its vehicles, in order along it. */
  readonly kinds: readonly Kind[];
  /**
   * Where the first vehicle is at time 0, as a share of the gap between two. Chosen so that
   * vehicles of tracks that share a road, or cross, keep at least 12 m apart.
   */
  readonly phase: number;
}

const FLEETS: readonly Fleet[] = [
  { lonLat: LOOP, closed: true, kinds: [CAR, CAR, TRUCK, CAR, CAR, CAR], phase: 0 },
  { lonLat: WEST_TO_SOUTH_EAST, closed: false, kinds: [CAR, BUS, CAR, CAR, CAR], phase: 0 },
  { lonLat: SOUTH_EAST_TO_WEST, closed: false, kinds: [CAR, CAR, CAR, TRUCK, CAR], phase: 0.667 },
  { lonLat: SOUTH_WEST_TO_WEST, closed: false, kinds: [CAR, CAR, BUS, CAR, CAR], phase: 0 },
];

/** A track measured: its points, and how far along it each one is, m. */
class Track {
  private readonly lonLat: Float64Array;
  private readonly closed: boolean;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the track's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array, closed: boolean) {
    // A closed track ends where it starts.
    this.lonLat = closed ? Float64Array.of(...lonLat, lonLat[0], lonLat[1]) : lonLat;
    this.closed = closed;
    this.perLon = metersPerLonDegree(lonLat[1]);
    const count = this.lonLat.length / 2;
    this.along = new Float64Array(count);
    for (let i = 1; i < count; i++) {
      const east = (this.lonLat[2 * i] - this.lonLat[2 * i - 2]) * this.perLon;
      const north = (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]) * METERS_PER_DEGREE;
      this.along[i] = this.along[i - 1] + Math.hypot(east, north);
    }
  }

  get length(): number {
    return this.along[this.along.length - 1];
  }

  /** Where `distance` m along the track lies on it, counted round from its start. */
  private onTrack(distance: number): number {
    return ((distance % this.length) + this.length) % this.length;
  }

  /** The point `distance` m along the track, counted round from its start. */
  at(distance: number): { lat: number; lon: number } {
    return this.point(this.onTrack(distance));
  }

  /**
   * The road's heading `distance` m along the track, degrees clockwise from north. On an open
   * track it looks no further than the track's ends, not round from one end to the other.
   */
  bearing(distance: number): number {
    const d = this.onTrack(distance);
    const behind = this.closed ? this.at(d - LOOK) : this.point(Math.max(d - LOOK, 0));
    const ahead = this.closed ? this.at(d + LOOK) : this.point(Math.min(d + LOOK, this.length));
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The point `d` m from the track's start, from 0 to its length. */
  private point(d: number): { lat: number; lon: number } {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i] < d) i++;
    const share = (d - this.along[i - 1]) / (this.along[i] - this.along[i - 1]);
    const lon = this.lonLat[2 * i - 2] + share * (this.lonLat[2 * i] - this.lonLat[2 * i - 2]);
    const lat = this.lonLat[2 * i - 1] + share * (this.lonLat[2 * i + 1] - this.lonLat[2 * i - 1]);
    return { lat, lon };
  }
}

/** A vehicle: what it is, its id, its track, where it is at time 0 and its speed, m/s. */
interface Vehicle {
  readonly id: string;
  readonly kind: Kind;
  readonly track: Track;
  readonly start: number;
  readonly speed: number;
}

/** The vehicles of every fleet, each known by its label and a number ("car 3"). */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  return FLEETS.flatMap(({ lonLat, closed, kinds, phase }) => {
    const track = new Track(lonLat, closed);
    const gap = track.length / kinds.length;
    return kinds.map((kind, i) => {
      const n = (counts.get(kind.label) ?? 0) + 1;
      counts.set(kind.label, n);
      return {
        id: `${kind.label} ${n}`,
        kind,
        track,
        start: (i + phase) * gap,
        speed: gap / HEADWAY,
      };
    });
  });
}

/** The traffic at any moment. */
export class Traffic {
  private readonly vehicles = vehicles();

  /** The frame `seconds` after the start: every vehicle moved on along its track. */
  frameAt(seconds: number): NeatMapFrame {
    const objects = this.vehicles.map(({ id, kind, track, start, speed }): NeatMapObject => {
      const distance = start + speed * seconds;
      return {
        id,
        label: kind.label,
        length: kind.length,
        width: kind.width,
        ...(kind.height === undefined ? {} : { height: kind.height }),
        ...track.at(distance),
        bearing: track.bearing(distance),
        text: `${Math.round(speed * 3.6)} km/h`,
      };
    });
    return { objects };
  }
}

/**
 * The traffic, moving on at 20 frames a second while the example is shown. Call in an injection
 * context.
 */
export function trafficFrames(): Signal<NeatMapFrame> {
  const traffic = new Traffic();
  const started = performance.now();
  const frame = signal(traffic.frameAt(0));
  const timer = setInterval(
    () => frame.set(traffic.frameAt((performance.now() - started) / 1000)),
    50,
  );
  inject(DestroyRef).onDestroy(() => clearInterval(timer));
  return frame.asReadonly();
}
