import {
  ɵdashOf as dashOf,
  ɵGRID_ALPHA as GRID_ALPHA,
  ɵLINE_WIDTH as LINE_WIDTH,
  ɵOBJECT_FILL_ALPHA as OBJECT_FILL_ALPHA,
} from '@sima-palette/ui';

import {
  DATA_SOURCES,
  dataLayers,
  dataSources,
  GRID_BEFORE,
  gridCoordinates,
  gridLayer,
  gridId,
  gridSource,
  HIGHLIGHT_LAYER,
  highlightFilter,
  isDataSource,
  OBJECT_LAYERS,
  OBJECT_OPACITY,
  OBJECTS_3D_BEFORE,
  POINTS_BEFORE,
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
const POLYGONS = ['==', ['geometry-type'], 'Polygon'];
const STATIC_LAYERS = (part: string) => [...AREAS_AND_LINES(part), `neat-${part}-points`];

describe('the data sources', () => {
  it('are one GeoJSON source per part and kind, each empty at first; the frame’s points have none', () => {
    expect([...DATA_SOURCES]).toEqual([
      'neat-background-areas',
      'neat-background-lines',
      'neat-background-points',
      'neat-frame-areas',
      'neat-frame-lines',
      'neat-frame-objects',
      'neat-foreground-areas',
      'neat-foreground-lines',
      'neat-foreground-points',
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

  it('stacks the frame’s objects, their headings and the highlight over its areas and lines', () => {
    // The frame's points are a custom layer of the engine's, between its lines and its objects.
    expect(layersOf('frame').map((l) => l.id)).toEqual([
      ...AREAS_AND_LINES('frame'),
      'neat-frame-objects',
      'neat-frame-objects-outline-solid',
      'neat-frame-objects-outline-dashed',
      'neat-frame-objects-outline-dotted',
      'neat-frame-headings',
      'neat-frame-highlight',
    ]);
    expect(HIGHLIGHT_LAYER).toBe('neat-frame-highlight');
    expect(POINTS_BEFORE).toBe('neat-frame-objects');
  });

  it('puts the objects in 3D (a custom layer) over the frame’s highlight, under the foreground', () => {
    expect(OBJECTS_3D_BEFORE).toBe(layersOf('foreground')[0].id);
    expect(layersOf('frame').at(-1)!.id).toBe(HIGHLIGHT_LAYER);
  });

  it('draws each kind from its own source, in the color and width its features carry', () => {
    for (const part of ['background', 'frame', 'foreground'] as const) {
      for (const layer of layersOf(part)) {
        const kind = layer.id.split('-')[2];
        expect(layer.source).toBe(
          kind === 'highlight' || kind === 'headings'
            ? 'neat-frame-objects'
            : `neat-${part}-${kind}`,
        );
        const color = layer.paint[`${layer.type}-color`];
        expect(color, layer.id).toEqual(['get', 'color']);
        if (layer.type === 'line' && layer.id !== HIGHLIGHT_LAYER) {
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

  it('fills objects lightly and outlines them by their dash, headings solid', () => {
    expect(byId('frame', 'neat-frame-objects').paint['fill-opacity']).toBe(OBJECT_FILL_ALPHA);
    for (const dash of ['solid', 'dashed', 'dotted']) {
      const outline = byId('frame', `neat-frame-objects-outline-${dash}`);
      expect(outline.type).toBe('line');
      expect(outline.filter).toEqual(['all', POLYGONS, ['==', ['get', 'dash'], dash]]);
    }
    const headings = byId('frame', 'neat-frame-headings');
    expect(headings.type).toBe('line');
    expect(headings.paint['line-dasharray']).toBeUndefined();
  });

  it('draws the objects and their headings from one source, each layer taking its geometry', () => {
    const layers = layersOf('frame').filter((layer) => layer.source === 'neat-frame-objects');
    expect(layers.map((layer) => layer.id)).toEqual([
      'neat-frame-objects',
      'neat-frame-objects-outline-solid',
      'neat-frame-objects-outline-dashed',
      'neat-frame-objects-outline-dotted',
      'neat-frame-headings',
      HIGHLIGHT_LAYER,
    ]);
    expect(byId('frame', 'neat-frame-objects').filter).toEqual(POLYGONS);
    expect(byId('frame', 'neat-frame-headings').filter).toEqual([
      '==',
      ['geometry-type'],
      'LineString',
    ]);
    expect(byId('frame', HIGHLIGHT_LAYER).filter).toBe(false);
  });

  it('outlines the highlighted object 2 px wider than its outline, as the bird’s-eye view, and none at first', () => {
    const highlight = byId('frame', HIGHLIGHT_LAYER);
    expect(highlight.type).toBe('line');
    expect(highlight.filter).toBe(false);
    expect(highlight.paint['line-color']).toEqual(['get', 'color']);
    expect(highlight.paint['line-width']).toEqual(['+', ['get', 'width'], 2]);
    expect(highlight.paint['line-dasharray']).toBeUndefined();
  });

  it('hits objects on their fill and their outlines', () => {
    expect([...OBJECT_LAYERS]).toEqual([
      'neat-frame-objects',
      'neat-frame-objects-outline-solid',
      'neat-frame-objects-outline-dashed',
      'neat-frame-objects-outline-dotted',
    ]);
    // The source holds the headings too, so a hit's layers take footprints only.
    for (const id of OBJECT_LAYERS) {
      expect(JSON.stringify(byId('frame', id).filter), id).toContain(JSON.stringify(POLYGONS));
    }
  });

  it('names each object layer’s opacity and the value it is drawn at, its fill’s or 1', () => {
    expect(OBJECT_OPACITY.map(([id]) => id)).toEqual([...OBJECT_LAYERS]);
    for (const [id, property, shown] of OBJECT_OPACITY) {
      const layer = byId('frame', id) as { type: string; paint: Record<string, unknown> };
      expect(property, id).toBe(`${layer.type}-opacity`);
      expect(layer.paint[property] ?? 1, id).toBe(shown);
    }
    expect(OBJECT_OPACITY[0][2]).toBe(0.25);
  });
});

describe('highlightFilter', () => {
  it('matches the object at an index, so a repeated id outlines one, and nothing without one', () => {
    expect(highlightFilter(3)).toEqual(['all', POLYGONS, ['==', ['get', 'index'], 3]]);
    expect(highlightFilter(0)).toEqual(['all', POLYGONS, ['==', ['get', 'index'], 0]]);
    expect(highlightFilter(null)).toBe(false);
  });
});

describe('the grids’ layers', () => {
  const bounds = { west: 8, south: 49, east: 8.1, north: 49.1 };

  it('place an image over its bounds, clockwise from the north-west corner', () => {
    expect(gridCoordinates(bounds)).toEqual([
      [8, 49.1],
      [8.1, 49.1],
      [8.1, 49],
      [8, 49],
    ]);
    expect(gridSource(bounds)).toEqual({ type: 'image', coordinates: gridCoordinates(bounds) });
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
