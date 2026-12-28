import {
  ɵdashOf as dashOf,
  ɵGRID_ALPHA as GRID_ALPHA,
  ɵLINE_WIDTH as LINE_WIDTH,
} from '@sima-palette/ui';

import {
  boundsCoordinates,
  DATA_SOURCES,
  dataLayers,
  dataSources,
  FRAME_LAST,
  GRID_BEFORE,
  gridLayer,
  gridId,
  gridSource,
  isDataSource,
  OBJECTS_3D_BEFORE,
} from './data-layers';

/** A layer as the specs read it: any property, since the style spec's own types are a union. */
interface Layer {
  id: string;
  type: string;
  source?: string;
  filter?: unknown;
  layout?: Record<string, unknown>;
  paint: Record<string, unknown>;
}
const layersOf = (part: 'background' | 'frame' | 'foreground') =>
  dataLayers(part) as unknown as Layer[];
const byId = (part: 'background' | 'frame' | 'foreground', id: string) =>
  layersOf(part).find((l) => l.id === id)!;

/** A part's areas and lines by dash, which every part has. */
const AREAS_AND_LINES = (part: string) => [
  `neat-${part}-areas`,
  `neat-${part}-lines-solid`,
  `neat-${part}-lines-dashed`,
  `neat-${part}-lines-dotted`,
];
const STATIC_LAYERS = (part: string) => [...AREAS_AND_LINES(part), `neat-${part}-points`];

describe('the data sources', () => {
  it('are one GeoJSON source per part and kind and the routes’ paths, alternatives and waypoints, each empty at first; the frame’s points and objects have none', () => {
    expect([...DATA_SOURCES]).toEqual([
      'neat-background-areas',
      'neat-background-lines',
      'neat-background-points',
      'neat-frame-areas',
      'neat-frame-lines',
      'neat-foreground-areas',
      'neat-foreground-lines',
      'neat-foreground-points',
      'neat-route-alternatives',
      'neat-route-paths',
      'neat-route-waypoints',
    ]);
    const sources = dataSources();
    expect(Object.keys(sources)).toEqual([...DATA_SOURCES]);
    for (const source of Object.values(sources)) {
      expect(source).toEqual({
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
  });
});

describe('dataLayers', () => {
  it('stacks a static part’s areas, lines by dash and points, bottom up', () => {
    for (const part of ['background', 'foreground'] as const) {
      expect(layersOf(part).map((l) => l.id)).toEqual(STATIC_LAYERS(part));
    }
  });

  it('stacks the frame’s areas and lines; its points and objects are custom layers over them', () => {
    expect(layersOf('frame').map((l) => l.id)).toEqual(AREAS_AND_LINES('frame'));
    expect(FRAME_LAST).toBe('neat-frame-lines-dotted');
    expect(layersOf('frame').at(-1)!.id).toBe(FRAME_LAST);
  });

  it('puts the objects in 3D (a custom layer) under the foreground', () => {
    expect(OBJECTS_3D_BEFORE).toBe(layersOf('foreground')[0].id);
  });

  it('draws each kind from its own source, in the color and width its features carry', () => {
    for (const part of ['background', 'frame', 'foreground'] as const) {
      for (const layer of layersOf(part)) {
        const kind = layer.id.split('-')[2];
        expect(layer.source).toBe(`neat-${part}-${kind}`);
        const color = layer.paint[`${layer.type}-color`];
        expect(color, layer.id).toEqual(['get', 'color']);
        if (layer.type === 'line') {
          expect(layer.paint['line-width']).toEqual(['get', 'width']);
          expect(layer.layout?.['line-join']).toBe('round');
        }
      }
    }
  });

  it('fills areas as a light tint with no outline, as the bird’s-eye view does', () => {
    const areas = byId('frame', 'neat-frame-areas');
    expect(areas.type).toBe('fill');
    expect(areas.paint['fill-opacity']).toBe(GRID_ALPHA);
    for (const part of ['background', 'frame', 'foreground'] as const) {
      const outlines = layersOf(part).filter(
        (l) => l.type === 'line' && l.source === `neat-${part}-areas`,
      );
      expect(outlines).toEqual([]);
    }
  });

  it('draws a line layer per dash, filtered on the feature’s dash, in widths of the line', () => {
    for (const dash of ['solid', 'dashed', 'dotted'] as const) {
      const layer = byId('background', `neat-background-lines-${dash}`);
      expect(layer.type).toBe('line');
      expect(layer.filter).toEqual(['==', ['get', 'dash'], dash]);
      const pattern = dashOf(dash).map((px) => px / LINE_WIDTH);
      if (dash === 'solid') {
        expect(layer.paint['line-dasharray']).toBeUndefined();
        expect(layer.layout?.['line-cap']).toBe('round');
      } else {
        expect(layer.paint['line-dasharray']).toEqual(pattern);
        expect(layer.layout?.['line-cap']).toBe('butt');
      }
    }
    expect(byId('frame', 'neat-frame-lines-dashed').paint['line-dasharray']).toEqual([3, 2]);
    expect(byId('frame', 'neat-frame-lines-dotted').paint['line-dasharray']).toEqual([1, 1]);
  });

  it('draws points as small circles', () => {
    const points = byId('foreground', 'neat-foreground-points');
    expect(points.type).toBe('circle');
    expect(points.paint['circle-radius']).toBe(2.5);
  });
});

describe('the grids’ layers', () => {
  const bounds = { west: 8, south: 49, east: 8.1, north: 49.1 };

  it('place an image over its bounds, clockwise from the north-west corner', () => {
    expect(boundsCoordinates(bounds)).toEqual([
      [8, 49.1],
      [8.1, 49.1],
      [8.1, 49],
      [8, 49],
    ]);
    expect(gridSource(bounds)).toEqual({ type: 'image', coordinates: boundsCoordinates(bounds) });
  });

  it('place an image across the antimeridian, or on another copy of the world, on the first copy', () => {
    const band = { south: -10, north: 10 };
    expect(boundsCoordinates({ ...band, west: 175, east: 185 })).toEqual([
      [-185, 10],
      [-175, 10],
      [-175, -10],
      [-185, -10],
    ]);
    expect(boundsCoordinates({ ...band, west: -185, east: -175 })).toEqual([
      [-185, 10],
      [-175, 10],
      [-175, -10],
      [-185, -10],
    ]);
    expect(boundsCoordinates({ ...band, west: 530, east: 545 })).toEqual([
      [170, 10],
      [185, 10],
      [185, -10],
      [170, -10],
    ]);
    expect(gridSource({ ...band, west: 530, east: 545 }).coordinates[0]).toEqual([170, 10]);
  });

  it('draw a grid’s cells sharp, with no fade when they change, just over the frame’s areas', () => {
    expect(gridLayer('2')).toEqual({
      id: 'neat-grid-2',
      type: 'raster',
      source: 'neat-grid-2',
      paint: { 'raster-resampling': 'nearest', 'raster-fade-duration': 0 },
    });
    const ids = layersOf('frame').map((l) => l.id);
    expect(ids.indexOf(GRID_BEFORE)).toBe(ids.indexOf('neat-frame-areas') + 1);
  });
});

describe('isDataSource', () => {
  it('knows the data sources and the grids’ sources from the base map’s', () => {
    expect(DATA_SOURCES.every(isDataSource)).toBe(true);
    expect(isDataSource(gridId('frame-0'))).toBe(true);
    expect(isDataSource('openmaptiles')).toBe(false);
    expect(isDataSource('neat-frame')).toBe(false);
  });
});
