import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import type { FeatureCollection } from 'geojson';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DATA_SOURCES, sourceId } from './data-layers';
import {
  ALTERNATIVES_SOURCE,
  PATHS_SOURCE,
  ROUTE_DATA_SOURCES,
  WAYPOINTS_SOURCE,
} from './route-layers';
import { FakeImageData } from './image-data.testing';
import { MapData, type MapDataInput } from './map-data';
import type { MapGrid, MapObject } from './map-engine';
import type { MapPointSet } from './points-layer';
import type { MapRouteLine } from './route-lines-layer';
import type { NeatMapFrame, NeatMapGrid, NeatMapLayer, NeatMapObject, NeatMapRoute } from './model';
import { measureRoute, routeShare, waypointFeatures } from './routes';

/** Records what the map data gives the engine. */
class FakeSink {
  readonly data: [string, FeatureCollection][] = [];
  readonly grids: (readonly MapGrid[])[] = [];
  readonly points: (readonly MapPointSet[])[] = [];
  readonly objects: (readonly MapObject[])[] = [];
  readonly routes: (readonly MapRouteLine[])[] = [];
  setData(source: string, data: FeatureCollection): void {
    this.data.push([source, data]);
  }
  setGrids(grids: readonly MapGrid[]): void {
    this.grids.push(grids);
  }
  setPoints(sets: readonly MapPointSet[]): void {
    this.points.push(sets);
  }
  setObjects(objects: readonly MapObject[]): void {
    this.objects.push(objects);
  }
  setRoutes(routes: readonly MapRouteLine[]): void {
    this.routes.push(routes);
  }
  /** The sources set, in order. */
  sources(): string[] {
    return this.data.map(([source]) => source);
  }
  /** The colors of the features last set on `source`. */
  colorsOf(source: string): unknown[] {
    const last = this.data.filter(([id]) => id === source).at(-1)?.[1];
    return last?.features.map((feature) => feature.properties?.['color']) ?? [];
  }
  clear(): void {
    this.data.length = 0;
    this.grids.length = 0;
    this.points.length = 0;
    this.objects.length = 0;
    this.routes.length = 0;
  }
}

/** Label colors as a map: each label its own color unless a style row or a spec sets one. */
class FakeLooks {
  readonly colors = new Map<string, string>();
  readonly begun: number[] = [];
  readonly asked: string[] = [];
  /** The grids' label's color as numbers, a new array on every look, as a spec may change it. */
  drivable: readonly [number, number, number] = [0, 0, 1];
  /** The other labels' colors as numbers, where a spec gives them. */
  readonly rgbs = new Map<string, readonly [number, number, number]>();
  styles: readonly NeatOverlayClassStyle[] = [];
  setStyles(rows: readonly NeatOverlayClassStyle[]): void {
    this.styles = rows;
  }
  begin(now: number): void {
    this.begun.push(now);
  }
  of(label: string): LabelLook {
    this.asked.push(label);
    const row = this.styles.find((style) => style.label === label);
    const color = row?.color ?? this.colors.get(label) ?? `color-${label}`;
    // Only the grids' label, and those a spec gives, resolve to numbers, so the features carry the
    // colors as named here.
    const rgb: LabelLook['rgb'] =
      label === 'drivable' ? [...this.drivable] : (this.rgbs.get(label) ?? null);
    return { color, rgb, style: row?.style ?? null, width: row?.width ?? 2 };
  }
}

const car: NeatMapObject = {
  lat: 48.78,
  lon: 9.18,
  length: 4,
  width: 2,
  bearing: 0,
  label: 'car',
};
const route = (label = 'route'): NeatMapLayer => ({
  lines: [{ label, lonLat: new Float64Array([9.18, 48.78, 9.19, 48.79]) }],
});
const grid = (over: Partial<NeatMapGrid> = {}): NeatMapGrid => ({
  label: 'drivable',
  cells: new Uint8Array([0, 255]),
  columns: 2,
  rows: 1,
  bounds: { west: 9.18, south: 48.78, east: 9.19, north: 48.79 },
  ...over,
});

/** The source a frame of one line fills: the others stay empty and are left alone. */
const FRAME_LINES = [sourceId('frame', 'lines')];
/** A frame of one line of `car` at `lat`. */
const lineFrame = (lat = 48.78): NeatMapFrame => ({
  lines: [{ label: 'car', lonLat: new Float64Array([9.18, lat, 9.19, lat]) }],
});
const BACKGROUND_LINES = sourceId('background', 'lines');
const NO_STYLES: readonly NeatOverlayClassStyle[] = [];
const NO_MODELS: Readonly<Record<string, string>> = {};

describe('MapData', () => {
  let sink: FakeSink;
  let looks: FakeLooks;
  let data: MapData;
  let input: MapDataInput;
  let now: number;

  /** Updates with `change` on top of the input given last. */
  const update = (change: Partial<MapDataInput> = {}): void => {
    input = { ...input, ...change };
    data.update(input, (now += 16));
  };

  beforeEach(() => {
    sink = new FakeSink();
    looks = new FakeLooks();
    data = new MapData(sink, looks);
    input = {
      frame: null,
      background: null,
      foreground: null,
      styles: NO_STYLES,
      models: NO_MODELS,
      routes: [],
    };
    now = 0;
    vi.stubGlobal('ImageData', FakeImageData);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('gives the engine nothing while every part is null', () => {
    update();
    update({ styles: [{ label: 'car', color: '#123456', style: 'solid', width: 3 }] });
    expect(sink.data).toEqual([]);
    expect(sink.grids).toEqual([]);
  });

  it('sets each of a new frame’s sources once, and nothing for the same frame again', () => {
    const frame = lineFrame();
    update({ frame });
    expect(sink.sources()).toEqual(FRAME_LINES);
    expect(sink.colorsOf(sourceId('frame', 'lines'))).toEqual(['color-car']);
    sink.clear();
    update({ frame });
    update({ frame });
    expect(sink.data).toEqual([]);
    update({ frame: lineFrame(48.79) });
    expect(sink.sources()).toEqual(FRAME_LINES);
  });

  it('leaves a source that stays empty alone, and empties one that held features once', () => {
    update({ frame: lineFrame() });
    sink.clear();
    // Every frame a new line, as a live app gives them: the empty sources are not set again.
    update({ frame: lineFrame(48.79) });
    update({ frame: lineFrame(48.8) });
    expect(sink.sources()).toEqual([...FRAME_LINES, ...FRAME_LINES]);
    sink.clear();
    // The frame's objects are no source's, so a frame of objects alone sets none but to empty one.
    update({ frame: { objects: [car] } });
    expect(sink.sources()).toEqual(FRAME_LINES);
    expect(sink.data.map(([, data]) => data.features)).toEqual([[]]);
    sink.clear();
    update({ frame: { objects: [{ ...car, lat: 48.79 }] } });
    expect(sink.sources()).toEqual([]);
  });

  it('sets the background’s and the foreground’s sources only when their objects change', () => {
    const background = route();
    update({ background });
    expect(sink.sources()).toEqual([BACKGROUND_LINES]);
    sink.clear();
    update({ frame: lineFrame() });
    expect(sink.sources()).toEqual(FRAME_LINES);
    sink.clear();
    update({ foreground: route('zone') });
    expect(sink.sources()).toEqual([sourceId('foreground', 'lines')]);
  });

  it('fills every data source of every part', () => {
    const lonLat = new Float64Array([9.18, 48.78, 9.19, 48.78, 9.19, 48.79]);
    const lines = [
      { label: 'lane', lonLat },
      { label: 'zone', lonLat, fill: true },
    ];
    const points = [{ label: 'stop', lonLat }];
    update({
      background: { lines, points },
      frame: { lines, points, objects: [car] },
      foreground: { lines, points },
    });
    // The routes' fixed sources are the routes', not a part's.
    const parts = DATA_SOURCES.filter((id) => !ROUTE_DATA_SOURCES.includes(id));
    expect([...sink.sources()].sort()).toEqual([...parts].sort());
  });

  it('clears a part that goes back to null, and then sets it no more', () => {
    update({ frame: lineFrame(), background: route() });
    sink.clear();
    update({ frame: null, background: null });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...FRAME_LINES]);
    for (const [, collection] of sink.data) expect(collection.features).toEqual([]);
    sink.clear();
    update({ styles: [] });
    expect(sink.data).toEqual([]);
  });

  it('colors every part anew for new style rows, in the rows’ colors', () => {
    update({ frame: lineFrame(), background: route() });
    sink.clear();
    update({ styles: [{ label: 'car', color: '#123456', style: 'dashed', width: 3 }] });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...FRAME_LINES]);
    expect(sink.colorsOf(sourceId('frame', 'lines'))).toEqual(['#123456']);
    expect(sink.colorsOf(sourceId('background', 'lines'))).toEqual(['color-route']);
  });

  it('begins the label colors once per update, at its time', () => {
    update({ frame: { objects: [car] } });
    update();
    expect(looks.begun).toEqual([16, 32]);
  });

  it('keeps the labels of a part that stays in use, so their colors stay theirs', () => {
    update({ background: route(), frame: { objects: [car] } });
    looks.asked.length = 0;
    update({ frame: { objects: [car] } });
    // The background's label is seen before the new frame's labels take a color.
    expect(looks.asked[0]).toBe('route');
    expect(looks.asked).toContain('car');
  });

  it('draws a part again when the color of one of its labels changed under it', () => {
    update({ background: route() });
    sink.clear();
    // Gone for a while, its color was given to another label, and it took another.
    looks.colors.set('route', '#0000ff');
    update({ frame: lineFrame() });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...FRAME_LINES]);
    expect(sink.colorsOf(sourceId('background', 'lines'))).toEqual(['#0000ff']);
  });

  describe('the frame’s points', () => {
    const BLUE = [0, 0, 1] as const;
    const lonLat = new Float64Array([9.18, 48.78, 9.19, 48.79]);
    const radar = () => [{ label: 'radar', lonLat }];

    beforeEach(() => looks.rgbs.set('radar', BLUE));

    it('hands the engine each set with its label’s color as numbers, and builds no GeoJSON of them', () => {
      update({ frame: { points: radar() } });
      expect(sink.points).toEqual([[{ lonLat, rgb: BLUE }]]);
      expect(sink.points[0][0].lonLat).toBe(lonLat);
      expect(sink.data).toEqual([]);
    });

    it('hands them again for every new frame, the same arrays included, and not for the same frame', () => {
      const frame: NeatMapFrame = { points: radar() };
      update({ frame });
      update({ frame });
      // A live app may rewrite its arrays in place and give a new frame object.
      update({ frame: { points: radar() } });
      expect(sink.points).toHaveLength(2);
    });

    it('leaves out a set whose label’s color does not resolve to numbers, said once a map', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const frame = () => ({ points: [...radar(), { label: 'unresolved', lonLat }] });
      update({ frame: frame() });
      update({ frame: frame() });
      expect(sink.points.at(-1)).toEqual([{ lonLat, rgb: BLUE }]);
      expect(warn.mock.calls).toEqual(
        isDevMode()
          ? [
              [
                'neat-map: a set of points of "unresolved" is drawn as nothing: its label’s color (color-unresolved) does not resolve to numbers',
              ],
            ]
          : [],
      );
      new MapData(sink, looks).update({ ...input, frame: frame() }, 1);
      expect(warn).toHaveBeenCalledTimes(isDevMode() ? 2 : 0);
    });

    it('hands none while frames hold none, and none once after they held some', () => {
      update({ frame: { objects: [car] } });
      update({ frame: { objects: [car] } });
      expect(sink.points).toEqual([]);
      update({ frame: { points: radar() } });
      update({ frame: { objects: [car] } });
      update({ frame: { objects: [car] } });
      update({ frame: null });
      expect(sink.points.map((sets) => sets.length)).toEqual([1, 0]);
    });

    it('hands them again in the new color when their label’s color changed under them', () => {
      const frame: NeatMapFrame = { points: radar() };
      update({ frame });
      sink.clear();
      looks.colors.set('radar', '#ff0000');
      looks.rgbs.set('radar', [1, 0, 0]);
      update({ frame, background: route() });
      expect(sink.points).toEqual([[{ lonLat, rgb: [1, 0, 0] }]]);
    });
  });

  describe('the frame’s objects', () => {
    const BLUE = [0, 0, 1] as const;
    const ORANGE = [1, 0.5, 0] as const;
    const SEDAN = 'https://h/neat-map/models/sedan.glb';
    const bus: NeatMapObject = { ...car, id: 'b-1', lat: 48.79, height: 3.2, label: 'bus' };
    const scene = (
      object: NeatMapObject,
      index: number,
      rgb: readonly [number, number, number],
      model: string | null = null,
      line: { width: number; dash: MapObject['dash'] } = { width: 2, dash: 'solid' },
    ): MapObject => ({
      lon: object.lon,
      lat: object.lat,
      bearing: object.bearing,
      length: object.length,
      width: object.width,
      height: object.height,
      rgb,
      model,
      lineWidth: line.width,
      dash: line.dash,
      index,
      id: object.id ?? index,
    });

    beforeEach(() => {
      looks.rgbs.set('car', BLUE);
      looks.rgbs.set('bus', ORANGE);
    });

    it('hands the engine each object with its label’s color as numbers, line and 3D model, as no source', () => {
      update({ frame: { objects: [car, bus] }, models: { car: SEDAN } });
      expect(sink.objects).toEqual([[scene(car, 0, BLUE, SEDAN), scene(bus, 1, ORANGE)]]);
      expect(sink.data).toEqual([]);
    });

    it('gives each object its label’s line: a style row’s width and dash', () => {
      update({
        frame: { objects: [car] },
        styles: [{ label: 'car', color: '#123456', style: 'dotted', width: 3 }],
      });
      expect(sink.objects.at(-1)).toEqual([
        scene(car, 0, BLUE, null, { width: 3, dash: 'dotted' }),
      ]);
    });

    it('leaves out an object it cannot place, the others keeping their indices', () => {
      const objects = [
        { ...car, lat: Number.NaN },
        { ...car, id: 'b' },
        { ...car, lon: Infinity },
        { ...car, bearing: Number.NaN },
        { ...car, length: Number.NaN },
      ];
      update({ frame: { objects } });
      expect(sink.objects.at(-1)!.map(({ index, id }) => [index, id])).toEqual([[1, 'b']]);
    });

    it('hands them for a new frame, and not for the same frame again', () => {
      const frame: NeatMapFrame = { objects: [car] };
      update({ frame });
      update({ frame });
      update({ frame: { objects: [car] } });
      expect(sink.objects).toHaveLength(2);
    });

    it('hands them again for new 3D models, and not for the same ones', () => {
      const frame: NeatMapFrame = { objects: [car] };
      const models = { car: SEDAN };
      update({ frame });
      update({ frame, models });
      update({ frame, models });
      expect(sink.objects).toEqual([[scene(car, 0, BLUE)], [scene(car, 0, BLUE, SEDAN)]]);
    });

    it('hands them again in the new color for new style rows, or a color that changed under them', () => {
      const frame: NeatMapFrame = { objects: [car] };
      update({ frame });
      looks.rgbs.set('car', ORANGE);
      update({ frame, styles: [{ label: 'car', color: '#ff8000', style: 'solid', width: 3 }] });
      looks.colors.set('car', '#0000ff');
      looks.rgbs.set('car', BLUE);
      update({ frame, styles: [] });
      expect(sink.objects.map((objects) => objects[0].rgb)).toEqual([BLUE, ORANGE, BLUE]);
    });

    it('leaves out an object whose label’s color does not resolve to numbers, said once a map', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const truck = { ...car, label: 'truck' };
      update({ frame: { objects: [truck, bus] } });
      update({ frame: { objects: [truck, bus] } });
      // The others keep their index in the frame, which the hit and the highlight name.
      expect(sink.objects.at(-1)).toEqual([scene(bus, 1, ORANGE)]);
      expect(warn.mock.calls).toEqual(
        isDevMode()
          ? [
              [
                'neat-map: an object of "truck" is drawn as nothing: its label’s color (color-truck) does not resolve to numbers',
              ],
            ]
          : [],
      );
    });

    it('says once a label an object whose height is no positive number, which is drawn as without one', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const flat = { ...car, height: 0 };
      const low = { ...bus, height: Number.NaN };
      update({ frame: { objects: [flat, low, { ...car, height: -1 }] }, models: { car: SEDAN } });
      update({ frame: { objects: [flat, low] }, models: { car: SEDAN } });
      // Handed as given: the 3D layer draws it as it draws an object without a height.
      expect(sink.objects.at(-1)).toEqual([scene(flat, 0, BLUE, SEDAN), scene(low, 1, ORANGE)]);
      expect(warn.mock.calls).toEqual(
        isDevMode()
          ? [
              [
                'neat-map: an object of "car" has a height that is no positive number (0); drawn at its 3D model’s proportions in 3D',
              ],
              [
                'neat-map: an object of "bus" has a height that is no positive number (NaN); drawn 1.5 m tall in 3D',
              ],
            ]
          : [],
      );
    });

    it('hands none while frames hold none, and none once after they held some', () => {
      update({ frame: { lines: route().lines } });
      update({ models: { car: SEDAN } });
      expect(sink.objects).toEqual([]);
      update({ frame: { objects: [car] } });
      update({ frame: { lines: route().lines } });
      update({ frame: null });
      update({ models: {} });
      expect(sink.objects.map((objects) => objects.length)).toEqual([1, 0]);
    });
  });

  describe('the grids', () => {
    it('gives each grid an id from its place in the frame, unique where grids share a label', () => {
      update({ frame: { grids: [grid(), grid({ bounds: { ...grid().bounds, west: 9.17 } })] } });
      expect(sink.grids).toHaveLength(1);
      const [grids] = sink.grids;
      expect(grids.map((g) => g.id)).toEqual(['frame-0', 'frame-1']);
      expect(grids[1].bounds.west).toBe(9.17);
      expect(Array.from(grids[0].image.data)).toEqual([
        0,
        0,
        0,
        0,
        0,
        0,
        255,
        Math.round(255 * GRID_ALPHA),
      ]);
    });

    it('leaves out a grid it cannot draw, the others keeping their ids', () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      update({ frame: { grids: [grid({ cells: new Uint8Array(3) }), grid()] } });
      expect(sink.grids[0].map((g) => g.id)).toEqual(['frame-1']);
    });

    it('says a grid it cannot draw once per map, however many frames hold it', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const bad = grid({ bounds: { west: 9, south: 89, east: 10, north: 90 } });
      update({ frame: { grids: [bad] } });
      update({ frame: { grids: [bad] } });
      expect(warn).toHaveBeenCalledTimes(isDevMode() ? 1 : 0);
      const other = new MapData(sink, looks);
      other.update({ ...input, frame: { grids: [bad] } }, 1);
      expect(warn).toHaveBeenCalledTimes(isDevMode() ? 2 : 0);
    });

    it('keeps a grid’s image while its cells are the same array in the same color', () => {
      const cells = new Uint8Array([0, 255]);
      // A new frame and a new grid object each time, as a live app gives them, over the same cells.
      update({ frame: { grids: [grid({ cells })] } });
      update({ frame: { grids: [grid({ cells })] } });
      const moved = { west: 9.181, south: 48.78, east: 9.191, north: 48.79 };
      update({ frame: { objects: [car], grids: [grid({ cells, bounds: moved })] } });
      const images = sink.grids.map(([g]) => g.image);
      expect(images[1]).toBe(images[0]);
      expect(images[2]).toBe(images[0]);
      expect(sink.grids[2][0].bounds).toBe(moved);
    });

    it('makes a new image for new cells, a new size or a new color', () => {
      const cells = new Uint8Array([0, 255]);
      update({ frame: { grids: [grid({ cells })] } });
      update({ frame: { grids: [grid({ cells: new Uint8Array([0, 255]) })] } });
      const resized = new Uint8Array([0, 255]);
      update({ frame: { grids: [grid({ cells: resized })] } });
      update({ frame: { grids: [grid({ cells: resized, columns: 1, rows: 2 })] } });
      looks.drivable = [1, 0, 0];
      update({ frame: { grids: [grid({ cells: resized, columns: 1, rows: 2 })] } });
      const images = sink.grids.map(([g]) => g.image);
      expect(new Set(images).size).toBe(5);
      expect(images[2]).not.toBe(images[1]);
      expect(images[3]).not.toBe(images[2]);
      expect([images[3].width, images[3].height]).toEqual([1, 2]);
      expect(Array.from(images[4].data.slice(4, 7))).toEqual([255, 0, 0]);
    });

    it('sets the grids with the frame, and not while frames hold none', () => {
      update({ frame: { objects: [car] } });
      update({ frame: { objects: [car] } });
      expect(sink.grids).toEqual([]);
      update({ frame: { grids: [grid()] } });
      update({ frame: { objects: [car] } });
      update({ frame: { objects: [car] } });
      expect(sink.grids.map((grids) => grids.length)).toEqual([1, 0]);
    });
  });
  describe('the routes', () => {
    const PATH = new Float64Array([9.18, 48.78, 9.19, 48.78, 9.19, 48.79]);
    const navRoute = (over: Partial<NeatMapRoute> = {}): NeatMapRoute => ({
      id: 'r',
      lonLat: PATH,
      ...over,
    });
    const lastRoutes = () => sink.routes.at(-1)!;
    const alternatives = () => sink.data.filter(([id]) => id === ALTERNATIVES_SOURCE);

    const paths = () => sink.data.filter(([id]) => id === PATHS_SOURCE);

    it('hands the engine each route’s path, measured, and the share its progress makes', () => {
      update({ routes: [navRoute({ progress: 500 })] });
      const [given] = lastRoutes();
      expect(given.id).toBe('r');
      expect(given.measure).toEqual(measureRoute(PATH));
      expect(given.share).toBeCloseTo(routeShare(measureRoute(PATH)!, 500)!, 12);
    });

    it('keeps the same measure for the same path, and measures a new path anew', () => {
      update({ routes: [navRoute({ progress: 100 })] });
      const first = lastRoutes()[0].measure;
      update({ routes: [navRoute({ progress: 200 })] });
      expect(lastRoutes()[0].measure).toBe(first);
      expect(lastRoutes()[0].share).toBeGreaterThan(sink.routes[0][0].share!);
      update({ routes: [navRoute({ lonLat: new Float64Array(PATH) })] });
      expect(lastRoutes()[0].measure).not.toBe(first);
    });

    it('sets the routes’ paths in their source, each with its id, once while they stay', () => {
      update({ routes: [navRoute({ progress: 1 }), navRoute({ id: 2, progress: 3 })] });
      update({ routes: [navRoute({ progress: 2 }), navRoute({ id: 2, progress: 4 })] });
      expect(paths()).toHaveLength(1);
      const [[, collection]] = paths();
      expect(collection.features.map((f) => f.properties)).toEqual([{ route: 'r' }, { route: 2 }]);
      expect(collection.features[0].geometry).toEqual({
        type: 'LineString',
        coordinates: measureRoute(PATH)!.coordinates,
      });
      update({ routes: [navRoute({ lonLat: new Float64Array(PATH) }), navRoute({ id: 2 })] });
      expect(paths()).toHaveLength(2);
      update({ routes: [navRoute({ id: 2 })] });
      expect(paths()).toHaveLength(3);
    });

    it('tells a number and a string of the same digits apart', () => {
      update({ routes: [navRoute({ id: 1 }), navRoute({ id: '1' })] });
      expect(lastRoutes().map((route) => route.id)).toEqual([1, '1']);
    });

    it('gives the engine nothing for the same routes array again', () => {
      const routes = [navRoute()];
      update({ routes });
      update({ routes });
      update({ frame: lineFrame() });
      expect(sink.routes).toHaveLength(1);
    });

    it('draws an alternative in the alternatives’ source, ignoring its progress', () => {
      update({ routes: [navRoute(), navRoute({ id: 'alt', alternative: true, progress: 50 })] });
      expect(lastRoutes().map((route) => route.id)).toEqual(['r']);
      const [[, collection]] = alternatives();
      expect(collection.features.map((f) => f.properties)).toEqual([{ route: 'alt' }]);
    });

    it('sets the alternatives once while they stay the same', () => {
      const alt = navRoute({ id: 'alt', alternative: true });
      update({ routes: [navRoute({ progress: 1 }), alt] });
      update({ routes: [navRoute({ progress: 2 }), alt] });
      expect(alternatives()).toHaveLength(1);
      update({ routes: [navRoute({ progress: 2 })] });
      expect(alternatives()).toHaveLength(2);
      expect(alternatives()[1][1].features).toEqual([]);
    });

    it('leaves out a second route with an id already given, and says so once', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      update({ routes: [navRoute(), navRoute({ lonLat: new Float64Array(PATH) })] });
      update({ routes: [navRoute(), navRoute({ lonLat: new Float64Array(PATH) })] });
      expect(lastRoutes()).toHaveLength(1);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toContain('"r"');
    });

    it('draws no line for a path of fewer than two positions', () => {
      update({ routes: [navRoute({ lonLat: new Float64Array([9.18, 48.78]) })] });
      expect(lastRoutes()).toEqual([]);
    });

    describe('their waypoints', () => {
      const STOPS = [
        { lon: 9.18, lat: 48.78 },
        { lon: 9.19, lat: 48.78, name: 'Depot' },
        { lon: 9.19, lat: 48.79 },
      ];
      const waypoints = () => sink.data.filter(([id]) => id === WAYPOINTS_SOURCE);

      it('sets those of every route but the alternatives in one collection', () => {
        const a = navRoute({ waypoints: STOPS });
        const b = navRoute({ id: 2, waypoints: STOPS.slice(0, 1) });
        const alt = navRoute({ id: 'alt', alternative: true, waypoints: STOPS });
        update({ routes: [a, alt, b] });
        expect(waypoints()).toHaveLength(1);
        expect(waypoints()[0][1].features).toEqual([
          ...waypointFeatures(a),
          ...waypointFeatures(b),
        ]);
      });

      it('sets them again only for a new waypoints array or other routes', () => {
        update({ routes: [navRoute({ waypoints: STOPS, progress: 1 })] });
        update({ routes: [navRoute({ waypoints: STOPS, progress: 2 })] });
        expect(waypoints()).toHaveLength(1);
        update({ routes: [navRoute({ waypoints: [...STOPS], progress: 2 })] });
        expect(waypoints()).toHaveLength(2);
        update({
          routes: [navRoute({ waypoints: STOPS }), navRoute({ id: 2, lonLat: new Float64Array() })],
        });
        expect(waypoints()).toHaveLength(3);
      });

      it('draws them for a route whose path draws no line', () => {
        update({ routes: [navRoute({ lonLat: new Float64Array([9.18]), waypoints: STOPS })] });
        expect(lastRoutes()).toEqual([]);
        expect(waypoints()[0][1].features).toHaveLength(3);
      });

      it('leaves out one with a position that is no finite number, said once', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const odd = [STOPS[0], { lon: NaN, lat: 48.78 }, STOPS[2]];
        update({ routes: [navRoute({ waypoints: odd })] });
        update({ routes: [navRoute({ waypoints: [...odd] })] });
        expect(waypoints().at(-1)![1].features).toHaveLength(2);
        expect(warn).toHaveBeenCalledTimes(isDevMode() ? 1 : 0);
        if (isDevMode()) expect(warn.mock.calls[0][0]).toMatch(/"r".*waypoint 1|waypoint 1.*"r"/);
      });
    });
  });
});
