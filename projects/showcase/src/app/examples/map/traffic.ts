import { DestroyRef, inject, signal, type Signal } from '@angular/core';
import type { NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { METERS_PER_DEGREE, metersPerLonDegree } from './geo';
import { LOOP } from './tracks';

/*
 * Made-up traffic for the map's examples: eight vehicles driving round a loop of real roads in the
 * showcase's area (`tracks.ts`). They keep evenly apart and pass any point of it once every
 * `HEADWAY`, so the scene repeats. A frame is a function of time alone: the same moment draws
 * the same frame, on every load and in every picture. Nothing here comes from a real recording.
 */

/** Seconds between two vehicles passing the same point; the scene repeats as often. */
export const HEADWAY = 10;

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

/** The vehicles, in order round the loop. */
const KINDS: readonly Kind[] = [CAR, CAR, TRUCK, CAR, CAR, BUS, CAR, CAR];

/** The loop measured: its points, and how far along it each one is, m. */
export class Track {
  private readonly lonLat: Float64Array;
  private readonly along: Float64Array;
  /** Meters per degree of longitude, at the loop's latitude. */
  private readonly perLon: number;

  constructor(lonLat: Float64Array) {
    // The loop ends where it starts.
    this.lonLat = Float64Array.of(...lonLat, lonLat[0], lonLat[1]);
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

  /** The road's heading `distance` m along the track, degrees clockwise from north. */
  bearing(distance: number): number {
    const behind = this.at(distance - LOOK);
    const ahead = this.at(distance + LOOK);
    const east = (ahead.lon - behind.lon) * this.perLon;
    const north = (ahead.lat - behind.lat) * METERS_PER_DEGREE;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  }

  /** The track's points from its start to `distance` m along it, ending at the point there. */
  upTo(distance: number): Float64Array {
    const end = Math.min(Math.max(distance, 0), this.length);
    const pairs: number[] = [];
    for (let i = 0; i < this.along.length && this.along[i] < end; i++) {
      pairs.push(this.lonLat[2 * i], this.lonLat[2 * i + 1]);
    }
    const { lon, lat } = this.point(end);
    pairs.push(lon, lat);
    return Float64Array.from(pairs);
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

/** The vehicles, each known by its label and a number ("car 3"), evenly apart round the loop. */
function vehicles(): Vehicle[] {
  const counts = new Map<string, number>();
  const track = new Track(LOOP);
  const gap = track.length / KINDS.length;
  return KINDS.map((kind, i) => {
    const n = (counts.get(kind.label) ?? 0) + 1;
    counts.set(kind.label, n);
    return { id: `${kind.label} ${n}`, kind, track, start: i * gap, speed: gap / HEADWAY };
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
