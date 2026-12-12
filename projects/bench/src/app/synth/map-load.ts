import type { NeatMapBounds, NeatMapFrame, NeatMapObject } from '@sima-palette/ui/map';
import { AREA_CENTER } from './map-flight';
import { mulberry32 } from './prng';

/*
 * The map's measured load, the bird's-eye view's (`bev-load.ts`) in geographic coordinates: 100
 * objects driving about the flight's area and a radar's 30,000 returns redrawn every frame, at 20
 * frames a second. Seeded, so every run draws the same thing. The points are rewritten in place, as
 * a driver's buffer would be, the objects keep their ids from frame to frame, and each frame is a
 * new object, as an app hands one over.
 */

/** How big a load is: the budget's by default, smaller or larger to find where a cost lies. */
export interface MapLoadSize {
  readonly objects: number;
  readonly points: number;
}

/** Degrees the load reaches from the middle: the flight's figure eight and its margin. */
const REACH = { lon: 0.006, lat: 0.004 };
/** Meters in a degree of latitude, and of longitude at the middle's latitude. */
const METERS_PER_LAT = 111_320;
const METERS_PER_LON = METERS_PER_LAT * Math.cos((AREA_CENTER.lat * Math.PI) / 180);

export const MAP_LOAD = {
  objects: 100,
  points: 30_000,
  /** Frames a second the load is fed at. */
  hz: 20,
  /** The area the load stays in: the flight's, with a margin. */
  area: {
    west: AREA_CENTER.lon - REACH.lon,
    east: AREA_CENTER.lon + REACH.lon,
    south: AREA_CENTER.lat - REACH.lat,
    north: AREA_CENTER.lat + REACH.lat,
  } satisfies NeatMapBounds,
} as const;

const LABELS = ['car', 'truck', 'pedestrian', 'bicycle', 'bus'] as const;

interface Mover {
  readonly object: Omit<NeatMapObject, 'lat' | 'lon'>;
  readonly lon: number;
  readonly lat: number;
  /** Degrees per second along each axis, from its heading and speed. */
  readonly dLon: number;
  readonly dLat: number;
}

/** `value` moved into `[min, max]` by wrapping, so a mover leaves one side and enters the other. */
const wrap = (value: number, min: number, max: number): number =>
  min + ((((value - min) % (max - min)) + (max - min)) % (max - min));

export class MapLoad {
  private readonly movers: Mover[];
  private readonly lonLat: Float64Array;
  /** Each return's place, fixed; jittered into `lonLat` each frame. */
  private readonly base: Float64Array;
  private readonly jitter: ReturnType<typeof mulberry32>;

  constructor(
    seed = 1,
    private readonly size: MapLoadSize = MAP_LOAD,
  ) {
    const rand = mulberry32(seed);
    const { area } = MAP_LOAD;
    this.movers = Array.from({ length: size.objects }, (_, i) => {
      const label = LABELS[i % LABELS.length];
      const big = label === 'truck' || label === 'bus';
      const small = label === 'pedestrian' || label === 'bicycle';
      const bearing = rand() * 360;
      const speed = small ? 1.5 : 8;
      const radians = (bearing * Math.PI) / 180;
      return {
        object: {
          id: i,
          label,
          length: big ? 9 : small ? 0.8 : 4.5,
          width: big ? 2.5 : small ? 0.6 : 1.9,
          bearing,
          text: `Score ${(0.4 + 0.6 * rand()).toFixed(2)}`,
        },
        lon: area.west + rand() * (area.east - area.west),
        lat: area.south + rand() * (area.north - area.south),
        dLon: (Math.sin(radians) * speed) / METERS_PER_LON,
        dLat: (Math.cos(radians) * speed) / METERS_PER_LAT,
      };
    });
    this.base = new Float64Array(size.points * 2);
    for (let i = 0; i < size.points; i++) {
      this.base[2 * i] = area.west + rand() * (area.east - area.west);
      this.base[2 * i + 1] = area.south + rand() * (area.north - area.south);
    }
    this.lonLat = new Float64Array(size.points * 2);
    this.jitter = rand;
  }

  /** What the map draws at `seconds`: a new frame object, the points rewritten in place. */
  frameAt(seconds: number): NeatMapFrame {
    const { area } = MAP_LOAD;
    const rand = this.jitter;
    // About 0.3 m of jitter, as a lidar's: the returns stay in the area.
    for (let i = 0; i < this.size.points; i++) {
      this.lonLat[2 * i] = Math.min(
        area.east,
        Math.max(area.west, this.base[2 * i] + ((rand() - 0.5) * 0.3) / METERS_PER_LON),
      );
      this.lonLat[2 * i + 1] = Math.min(
        area.north,
        Math.max(area.south, this.base[2 * i + 1] + ((rand() - 0.5) * 0.3) / METERS_PER_LAT),
      );
    }
    const objects = this.movers.map(({ object, lon, lat, dLon, dLat }) => ({
      ...object,
      lon: wrap(lon + dLon * seconds, area.west, area.east),
      lat: wrap(lat + dLat * seconds, area.south, area.north),
    }));
    return { objects, points: [{ label: 'radar', lonLat: this.lonLat }] };
  }
}
