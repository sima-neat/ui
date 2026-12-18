import { footprint } from './footprint';
import { nearestLongitude } from './mercator';
import type {
  NeatMapBounds,
  NeatMapFrame,
  NeatMapGeometry,
  NeatMapLayer,
  NeatMapMarker,
  NeatMapNavigationChevron,
  NeatMapRoute,
} from './model';
import { hasNavigationPose } from './navigation-chevron-layer';
import { distinctRoutes, measureRoute, waypointFeatures } from './routes';

/** What `dataExtent` reads: every part is optional. */
export interface ExtentInput {
  readonly frame?: NeatMapFrame | null;
  readonly background?: NeatMapLayer | null;
  readonly foreground?: NeatMapLayer | null;
  readonly markers?: readonly NeatMapMarker[];
  readonly routes?: readonly NeatMapRoute[];
  readonly navigationChevron?: NeatMapNavigationChevron | null;
}

/** A box grown one position at a time. */
class Box {
  west = Infinity;
  south = Infinity;
  east = -Infinity;
  north = -Infinity;

  add(lon: number, lat: number): void {
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) return;
    this.west = Math.min(this.west, lon);
    this.east = Math.max(this.east, lon);
    this.south = Math.min(this.south, lat);
    this.north = Math.max(this.north, lat);
  }

  addPairs(lonLat: Float64Array): void {
    for (let i = 0; i + 1 < lonLat.length; i += 2) this.add(lonLat[i], lonLat[i + 1]);
  }

  /** GeoJSON coordinates: a position, or arrays of them to any depth. */
  addCoordinates(coordinates: unknown): void {
    if (!Array.isArray(coordinates)) return;
    if (typeof coordinates[0] === 'number') this.add(coordinates[0], coordinates[1]);
    else for (const part of coordinates) this.addCoordinates(part);
  }

  addGeometry(geometry: NeatMapGeometry | null): void {
    if (!geometry) return;
    this.addCoordinates(geometry.coordinates);
    for (const part of geometry.geometries ?? []) this.addGeometry(part);
  }

  addLayer(layer: NeatMapLayer | null | undefined): void {
    for (const line of layer?.lines ?? []) this.addPairs(line.lonLat);
    for (const points of layer?.points ?? []) this.addPairs(points.lonLat);
    for (const feature of layer?.geojson?.features ?? []) this.addGeometry(feature.geometry);
  }

  /**
   * A route as the map draws it: its path continuous across the antimeridian, and its waypoints
   * (none for an alternative) on the copy of the world nearest the path's start.
   */
  addRoute(route: NeatMapRoute): void {
    const path = measureRoute(route.lonLat)?.coordinates ?? [];
    for (const [lon, lat] of path) this.add(lon, lat);
    const start = path[0]?.[0];
    for (const { geometry } of waypointFeatures(route)) {
      const [lon, lat] = geometry.coordinates;
      this.add(start === undefined ? lon : nearestLongitude(lon, start), lat);
    }
  }

  result(): NeatMapBounds | null {
    return this.west > this.east
      ? null
      : { west: this.west, south: this.south, east: this.east, north: this.north };
  }
}

/**
 * The smallest rectangle holding all the data: the frame's objects (by their footprints), points,
 * lines and grids, the layers' lines, points and GeoJSON, the markers, the routes as the map
 * draws them, and the navigation chevron. It is null for none, and a zero-size box for a single
 * position.
 */
export function dataExtent(input: ExtentInput): NeatMapBounds | null {
  const box = new Box();
  const frame = input.frame;
  for (const object of frame?.objects ?? []) {
    for (const [lon, lat] of footprint(object).ring) box.add(lon, lat);
  }
  for (const points of frame?.points ?? []) box.addPairs(points.lonLat);
  for (const line of frame?.lines ?? []) box.addPairs(line.lonLat);
  for (const grid of frame?.grids ?? []) {
    box.add(grid.bounds.west, grid.bounds.south);
    box.add(grid.bounds.east, grid.bounds.north);
  }
  box.addLayer(input.background);
  box.addLayer(input.foreground);
  for (const marker of input.markers ?? []) box.add(marker.lon, marker.lat);
  for (const route of distinctRoutes(input.routes ?? [])) box.addRoute(route);
  const chevron = input.navigationChevron;
  if (hasNavigationPose(chevron)) {
    // Join the copy of the world the rest of the data occupies, including unwrapped routes.
    const midpoint = box.west / 2 + box.east / 2;
    const lon = Number.isFinite(midpoint) ? nearestLongitude(chevron.lon, midpoint) : chevron.lon;
    box.add(lon, chevron.lat);
  }
  return box.result();
}
