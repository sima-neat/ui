import { isDevMode } from '@angular/core';
import { ɵGRID_ALPHA as GRID_ALPHA, type ɵLabelLook as LabelLook } from '@sima-palette/ui';
import type { NeatOverlayClassStyle } from '@sima-palette/ui/video';
import type { FeatureCollection } from 'geojson';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DATA_SOURCES, sourceId } from './data-layers';
import { FakeImageData } from './image-data.testing';
import { MapData, type MapDataInput } from './map-data';
import type { MapGrid } from './map-engine';
import type { MapPointSet } from './points-layer';
import type { NeatMapFrame, NeatMapGrid, NeatMapLayer, NeatMapObject } from './model';

/** Records what the map data gives the engine. */
class FakeSink {
  readonly data: [string, FeatureCollection][] = [];
  readonly grids: (readonly MapGrid[])[] = [];
  readonly points: (readonly MapPointSet[])[] = [];
  setData(source: string, data: FeatureCollection): void {
    this.data.push([source, data]);
  }
  setGrids(grids: readonly MapGrid[]): void {
    this.grids.push(grids);
  }
  setPoints(sets: readonly MapPointSet[]): void {
    this.points.push(sets);
  }
  /** The sources set, in order. */
  sources(): string[] {
    return this.data.map(([source]) => source);
  }
  /** The colors of the features last set on `source`. */
  /** The colors of `source`'s last features; of the objects' source, its footprints', not headings'. */
  colorsOf(source: string): unknown[] {
    const last = this.data.filter(([id]) => id === source).at(-1)?.[1];
    return (
      last?.features
        .filter(
          (feature) =>
            source !== sourceId('frame', 'objects') || feature.geometry.type === 'Polygon',
        )
        .map((feature) => feature.properties?.['color']) ?? []
    );
  }
  clear(): void {
    this.data.length = 0;
    this.grids.length = 0;
    this.points.length = 0;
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

/** The sources a frame of objects alone fills: the others stay empty and are left alone. */
const OBJECT_SOURCES = [sourceId('frame', 'objects')];
const BACKGROUND_LINES = sourceId('background', 'lines');
const NO_STYLES: readonly NeatOverlayClassStyle[] = [];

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
    input = { frame: null, background: null, foreground: null, styles: NO_STYLES };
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
    const frame: NeatMapFrame = { objects: [car] };
    update({ frame });
    expect(sink.sources()).toEqual(OBJECT_SOURCES);
    expect(sink.colorsOf(sourceId('frame', 'objects'))).toEqual(['color-car']);
    sink.clear();
    update({ frame });
    update({ frame });
    expect(sink.data).toEqual([]);
    update({ frame: { objects: [car, car] } });
    expect(sink.sources()).toEqual(OBJECT_SOURCES);
  });

  it('leaves a source that stays empty alone, and empties one that held features once', () => {
    update({ frame: { objects: [car] } });
    sink.clear();
    // Every frame a new object, as a live app gives them: the empty sources are not set again.
    update({ frame: { objects: [{ ...car, lat: 48.79 }] } });
    update({ frame: { objects: [{ ...car, lat: 48.8 }] } });
    expect(sink.sources()).toEqual([...OBJECT_SOURCES, ...OBJECT_SOURCES]);
    sink.clear();
    update({ frame: { lines: route().lines } });
    expect(sink.sources()).toEqual([sourceId('frame', 'lines'), ...OBJECT_SOURCES]);
    expect(sink.data.slice(1).map(([, data]) => data.features)).toEqual([[]]);
    sink.clear();
    update({ frame: { lines: route().lines } });
    expect(sink.sources()).toEqual([sourceId('frame', 'lines')]);
  });

  it('sets the background’s and the foreground’s sources only when their objects change', () => {
    const background = route();
    update({ background });
    expect(sink.sources()).toEqual([BACKGROUND_LINES]);
    sink.clear();
    update({ frame: { objects: [car] } });
    expect(sink.sources()).toEqual(OBJECT_SOURCES);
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
    expect([...sink.sources()].sort()).toEqual([...DATA_SOURCES].sort());
  });

  it('clears a part that goes back to null, and then sets it no more', () => {
    update({ frame: { objects: [car] }, background: route() });
    sink.clear();
    update({ frame: null, background: null });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...OBJECT_SOURCES]);
    for (const [, collection] of sink.data) expect(collection.features).toEqual([]);
    sink.clear();
    update({ styles: [] });
    expect(sink.data).toEqual([]);
  });

  it('colors every part anew for new style rows, in the rows’ colors', () => {
    update({ frame: { objects: [car] }, background: route() });
    sink.clear();
    update({ styles: [{ label: 'car', color: '#123456', style: 'dashed', width: 3 }] });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...OBJECT_SOURCES]);
    expect(sink.colorsOf(sourceId('frame', 'objects'))).toEqual(['#123456']);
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
    update({ frame: { objects: [car] } });
    expect(sink.sources()).toEqual([BACKGROUND_LINES, ...OBJECT_SOURCES]);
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

    it('leaves out a set whose label’s color does not resolve to numbers, said once per map', () => {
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
});
