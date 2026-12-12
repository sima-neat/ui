import type { StyleSpecification } from 'maplibre-gl';

import profile from '../../../planetiler/neat-map-extras.yml' with { loader: 'text' };

import { DATA_SOURCES, dataLayers, dataSources, OBJECT_LAYERS } from './data-layers';
import {
  BUILDING_OPACITY,
  EXTRAS_KINDS,
  MAP_TOKENS,
  MapColors,
  MapColorToken,
  mapStyle,
  QUIET_MIXED,
  TILT_LAYERS,
  tiltedStyle,
} from './map-style';
import { CASED_FROM, ROAD_WIDTHS } from './road-widths';

const NAMES = Object.keys(MAP_TOKENS) as MapColorToken[];
const COLORS = Object.fromEntries(
  NAMES.map((name, i) => [name, `#${(i + 1).toString(16).padStart(2, '0')}2040`]),
) as MapColors;

const input = (basemap: 'full' | 'quiet' | 'none') => ({
  colors: COLORS,
  basemap,
  source: { type: 'vector' as const, url: 'https://tiles.example/planet' },
  glyphs: 'https://fonts.example/{fontstack}/{range}.pbf',
  attribution: '© OpenStreetMap contributors',
  extras: null,
  buildings: 'solid' as const,
});
/** The same, with the extras' tiles. */
const withExtras = (basemap: 'full' | 'quiet' | 'none') => ({
  ...input(basemap),
  extras: { type: 'vector' as const, url: 'pmtiles://https://h/extras.pmtiles' },
});

/** A layer as the specs read it: any property, since the style spec's own types are a union. */
interface Layer {
  id: string;
  type: string;
  source?: string;
  filter?: unknown;
  minzoom?: number;
  layout?: Record<string, unknown>;
  paint: Record<string, unknown>;
  [key: string]: unknown;
}
const layers = (style: StyleSpecification) => style.layers as unknown as Layer[];
/** The app's data: the kit's own layers over the base map. */
const isData = (l: Layer) => l.id.startsWith('neat-');
/** The base map's layers, without the data's. */
const baseLayers = (style: StyleSpecification) => layers(style).filter((l) => !isData(l));
const ids = (part: 'background' | 'frame' | 'foreground') => dataLayers(part).map((l) => l.id);
const sourceLayer = (l: Layer) => l['source-layer'] as string | undefined;

/** Every string in the value that is a color: a `#rrggbb`. */
function colorsIn(value: unknown, found: string[] = []): string[] {
  if (typeof value === 'string') {
    if (value.startsWith('#')) found.push(value);
  } else if (Array.isArray(value)) value.forEach((v) => colorsIn(v, found));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => colorsIn(v, found));
  return found;
}

describe('MAP_TOKENS', () => {
  it('names the 19 map tokens as custom properties, as neatThemeColors reads them', () => {
    expect(NAMES.length).toBe(19);
    for (const name of NAMES) expect(MAP_TOKENS[name]).toBe(`--${name}`);
  });
});

describe('mapStyle, full', () => {
  const style = mapStyle(input('full'));

  it('carries the glyphs, one vector source with its attribution and the data’s sources', () => {
    expect(style.version).toBe(8);
    expect(style.glyphs).toBe('https://fonts.example/{fontstack}/{range}.pbf');
    expect(style.sources).toEqual({
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.example/planet',
        attribution: '© OpenStreetMap contributors',
      },
      ...dataSources(),
    });
  });

  it('leaves out a waterway in a tunnel, which runs under the ground', () => {
    const waterway = layers(style).find((l) => l.id === 'waterway')!;
    expect(waterway.filter).toEqual(['!=', ['get', 'brunnel'], 'tunnel']);
  });

  it('draws no icons', () => {
    for (const l of layers(style)) expect(l.layout?.['icon-image']).toBeUndefined();
  });

  it('gives every road line but paths a round cap, and paths a dash', () => {
    const roads = layers(style).filter(
      (l) => l.type === 'line' && sourceLayer(l) === 'transportation',
    );
    expect(roads.length).toBeGreaterThan(8);
    const paths = roads.filter((l) => l.id.startsWith('path'));
    expect(paths.length).toBeGreaterThan(0);
    for (const l of paths) {
      if (l.paint?.['line-dasharray']) expect(l.layout?.['line-cap']).toBe('square');
    }
    expect(paths.some((l) => l.paint?.['line-dasharray'])).toBe(true);
    for (const l of roads.filter((r) => !paths.includes(r) && !r.id.startsWith('rail'))) {
      expect(l.layout?.['line-cap']).toBe('round');
      expect(l.layout?.['line-join']).toBe('round');
    }
  });

  it('widens the primary road to 21 at zoom 18', () => {
    const fill = layers(style).find((l) => l.id === 'road-major-fill')!;
    const width = fill.paint['line-width'] as unknown[];
    expect(width[0]).toBe('interpolate');
    const pairs = width.slice(3);
    const at18 = pairs.findIndex((v, i) => i % 2 === 0 && v === 18);
    expect(pairs[at18 + 1]).toBe(21);
    expect(ROAD_WIDTHS.major).toContain(18);
  });

  /** The width an `interpolate` over the zoom (`['exponential', base]`) gives at `zoom`. */
  function widthAt(expression: unknown, zoom: number): number {
    const [, [, base], , ...flat] = expression as [string, [string, number], unknown, ...number[]];
    if (zoom <= flat[0]) return flat[1];
    for (let i = 2; i < flat.length; i += 2) {
      if (zoom > flat[i]) continue;
      const [z0, w0, z1, w1] = [flat[i - 2], flat[i - 1], flat[i], flat[i + 1]];
      const t = (base ** (zoom - z0) - 1) / (base ** (z1 - z0) - 1);
      return w0 + (w1 - w0) * t;
    }
    return flat[flat.length - 1];
  }

  it('draws a major road as a thin line at zoom 8, where the tiles carry it', () => {
    const fill = layers(style).find((l) => l.id === 'road-major-fill')!;
    expect(fill.minzoom!).toBeLessThanOrEqual(8);
    const width = widthAt(fill.paint['line-width'], 8);
    expect(width).toBeGreaterThan(0);
    expect(width).toBeLessThanOrEqual(2);
  });

  it('draws a medium road from zoom 9 and a minor one from zoom 12', () => {
    const minzoom = (id: string) => layers(style).find((l) => l.id === id)!.minzoom!;
    expect(minzoom('road-medium-fill')).toBeLessThanOrEqual(9);
    expect(minzoom('road-minor-fill')).toBeLessThanOrEqual(12);
  });

  it('cases a road only from the zoom its casing starts at, its fill alone below', () => {
    for (const kind of ['major', 'medium', 'minor', 'link', 'service'] as const) {
      const casing = layers(style).find((l) => l.id === `road-${kind}-casing`)!;
      const fill = layers(style).find((l) => l.id === `road-${kind}-fill`)!;
      expect(casing.minzoom).toBe(CASED_FROM[kind]);
      expect(fill.minzoom!).toBeLessThanOrEqual(CASED_FROM[kind]);
    }
  });

  it('uses only the given colors', () => {
    const given = new Set(Object.values(COLORS));
    const used = colorsIn(layers(style).map((l) => [l.paint, l.layout]));
    expect(used.length).toBeGreaterThan(20);
    for (const c of used) expect(given.has(c)).toBe(true);
  });

  it('draws every kind of label', () => {
    const symbols = layers(style)
      .filter((l) => l.type === 'symbol')
      .map(sourceLayer);
    for (const s of ['transportation_name', 'water_name', 'place', 'poi'])
      expect(symbols).toContain(s);
  });

  it('has unique layer ids, the base map’s all on the one tile source', () => {
    const all = layers(style).map((l) => l.id);
    expect(new Set(all).size).toBe(all.length);
    for (const l of baseLayers(style))
      if (l.type !== 'background') expect(l.source).toBe('openmaptiles');
    for (const l of layers(style).filter(isData)) expect(DATA_SOURCES).toContain(l.source);
  });
});

describe('mapStyle, quiet', () => {
  const full = mapStyle(input('full'));
  const quiet = mapStyle(input('quiet'));

  it('leaves out points of interest', () => {
    expect(layers(quiet).some((l) => sourceLayer(l) === 'poi')).toBe(false);
  });

  it('names only major roads', () => {
    const names = layers(quiet).filter((l) => sourceLayer(l) === 'transportation_name');
    expect(names.length).toBeGreaterThan(0);
    for (const l of names) {
      const f = JSON.stringify(l.filter);
      expect(f).toContain('motorway');
      expect(f).not.toContain('minor');
      expect(f).not.toContain('service');
    }
  });

  it('names no place below a town', () => {
    const places = layers(quiet).filter((l) => sourceLayer(l) === 'place');
    expect(places.length).toBeGreaterThan(0);
    for (const l of places) {
      const f = JSON.stringify(l.filter);
      expect(f).not.toContain('village');
      expect(f).not.toContain('suburb');
    }
    expect(layers(full).some((l) => JSON.stringify(l.filter ?? '').includes('village'))).toBe(true);
  });

  it('draws its layers opaque in the colors it is given, which NeatMap mixes toward the land', () => {
    const land = layers(quiet).find((l) => l.type === 'background')!;
    expect(land.paint['background-color']).toBe(COLORS['neat-map-land']);
    for (const l of baseLayers(quiet)) {
      expect(l.paint).not.toHaveProperty('fill-opacity');
      expect(l.paint).not.toHaveProperty('line-opacity');
    }
    const given = new Set(Object.values(COLORS));
    for (const c of colorsIn(layers(quiet).map((l) => l.paint))) expect(given.has(c)).toBe(true);
  });

  it('mixes the colors of fills and lines, and leaves the land and the labels', () => {
    expect([...QUIET_MIXED].sort()).toEqual(
      Object.keys(MAP_TOKENS)
        .filter((name) => name !== 'neat-map-land' && !name.startsWith('neat-map-label'))
        .sort(),
    );
    const drawn = new Set(
      layers(quiet)
        .filter((l) => l.type === 'fill' || l.type === 'line')
        .flatMap((l) => colorsIn([l.paint])),
    );
    const mixed = new Set([...QUIET_MIXED].map((name) => COLORS[name]));
    for (const color of drawn) expect(mixed.has(color), color).toBe(true);
  });
});

describe('mapStyle, the extras', () => {
  const EXTRAS = ['extras-hedge', 'extras-fence', 'extras-wall', 'extras-tree-row', 'extras-tree'];
  const extrasOf = (style: StyleSpecification) =>
    layers(style).filter((l) => l.id.startsWith('extras-'));

  it('draws the kinds the kit’s Planetiler profile gives its features, each once', () => {
    const [features, examples] = profile.split('\nexamples:\n');
    // The features' kinds: a constant `value: <kind>`, or the keys of a match under `value:`.
    const constants = [...features.matchAll(/^ {12}value: (\w+)$/gm)].map((m) => m[1]);
    const matched = [...features.matchAll(/^ {14}(\w+):(?: otherwise)?$/gm)].map((m) => m[1]);
    expect([...new Set([...constants, ...matched])].sort()).toEqual([...EXTRAS_KINDS].sort());
    // Its examples, which `planetiler verify` holds to the features, cover each kind.
    const tested = new Set([...examples.matchAll(/^ {8}kind: (\w+)$/gm)].map((m) => m[1]));
    expect([...tested].sort()).toEqual([...EXTRAS_KINDS].sort());
    const drawn = extrasOf(mapStyle(withExtras('full'))).map(
      (l) => (l.filter as [string, unknown, string])[2],
    );
    expect(drawn.sort()).toEqual([...EXTRAS_KINDS].sort());
  });

  it('has no extras’ source or layers without the extras’ tiles', () => {
    for (const basemap of ['full', 'quiet', 'none'] as const) {
      const style = mapStyle(input(basemap));
      expect(Object.keys(style.sources)).not.toContain('extras');
      expect(extrasOf(style)).toEqual([]);
    }
  });

  it('has none in the look without a base map, even with the extras’ tiles', () => {
    expect(mapStyle(withExtras('none'))).toEqual(mapStyle(input('none')));
  });

  for (const basemap of ['full', 'quiet'] as const) {
    it(`carries the extras' source in ${basemap}, with the data's attribution`, () => {
      expect(mapStyle(withExtras(basemap)).sources['extras']).toEqual({
        type: 'vector',
        url: 'pmtiles://https://h/extras.pmtiles',
        attribution: '© OpenStreetMap contributors',
      });
    });

    it(`draws the extras in ${basemap} over the areas and under the roads, the trees last`, () => {
      const plain = layers(mapStyle(input(basemap))).map((l) => l.id);
      const firstRoad = plain.findIndex((id) => id.startsWith('road-'));
      expect(layers(mapStyle(withExtras(basemap))).map((l) => l.id)).toEqual([
        ...plain.slice(0, firstRoad),
        ...EXTRAS,
        ...plain.slice(firstRoad),
      ]);
    });
  }

  it('reads each kind from the extras’ one layer, from zoom 15', () => {
    for (const l of extrasOf(mapStyle(withExtras('full')))) {
      expect(l.source, l.id).toBe('extras');
      expect(sourceLayer(l), l.id).toBe('extras');
      expect(l.minzoom, l.id).toBe(15);
      expect(l.filter, l.id).toEqual([
        '==',
        ['get', 'kind'],
        l.id.slice('extras-'.length).replace('-', '_'),
      ]);
    }
    expect(EXTRAS).toEqual(extrasOf(mapStyle(withExtras('full'))).map((l) => l.id));
  });

  it('draws trees, tree rows and hedges in the tree color, fences and walls in the barrier’s', () => {
    const color = (id: string) => {
      const l = extrasOf(mapStyle(withExtras('full'))).find((x) => x.id === id)!;
      return l.paint['line-color'] ?? l.paint['circle-color'];
    };
    for (const id of ['extras-tree', 'extras-tree-row', 'extras-hedge'])
      expect(color(id), id).toBe(COLORS['neat-map-tree']);
    for (const id of ['extras-fence', 'extras-wall'])
      expect(color(id), id).toBe(COLORS['neat-map-barrier']);
  });

  it('grows a tree’s crown, a tree row and a hedge as the ground grows, and lays a crown flat on a tilted map', () => {
    const extras = extrasOf(mapStyle(withExtras('full')));
    const tree = extras.find((l) => l.id === 'extras-tree')!;
    expect(tree.type).toBe('circle');
    expect(tree.paint['circle-pitch-alignment']).toBe('map');
    expect(tree.paint['circle-pitch-scale']).toBe('map');
    const doubling = (value: unknown) => {
      const [kind, base, , z0, v0, z1, v1] = value as [
        string,
        [string, number],
        unknown,
        ...number[],
      ];
      expect(kind).toBe('interpolate');
      expect(base).toEqual(['exponential', 2]);
      // From one zoom to the next the size doubles, as the ground under it does.
      expect(v1 / v0).toBeCloseTo(2 ** (z1 - z0));
    };
    doubling(tree.paint['circle-radius']);
    doubling(extras.find((l) => l.id === 'extras-tree-row')!.paint['line-width']);
    doubling(extras.find((l) => l.id === 'extras-hedge')!.paint['line-width']);
  });

  it('has its colors mixed toward the land in quiet, as every fill and line', () => {
    expect(QUIET_MIXED.has('neat-map-tree')).toBe(true);
    expect(QUIET_MIXED.has('neat-map-barrier')).toBe(true);
  });
});

describe('mapStyle, none', () => {
  it('is the background under the data, with no tile source', () => {
    const style = mapStyle(input('none'));
    expect(style.sources).toEqual(dataSources());
    expect(layers(style).map((l) => l.id)).toEqual([
      'background',
      ...ids('background'),
      ...ids('frame'),
      ...ids('foreground'),
    ]);
    expect(layers(style)[0].paint['background-color']).toBe(COLORS['neat-map-land']);
  });
});

describe('mapStyle, the data’s place', () => {
  for (const basemap of ['full', 'quiet'] as const) {
    it(`puts the background under the ${basemap} labels, the frame and foreground over all`, () => {
      const all = layers(mapStyle(input(basemap))).map((l) => l.id);
      const firstLabel = layers(mapStyle(input(basemap))).findIndex((l) => l.type === 'symbol');
      const background = ids('background');
      const start = all.indexOf(background[0]);
      expect(all.slice(start, start + background.length)).toEqual(background);
      expect(start + background.length).toBe(firstLabel);
      const lastBase = all.length - ids('frame').length - 1 - ids('foreground').length;
      expect(layers(mapStyle(input(basemap)))[lastBase - 1].type).toBe('symbol');
      // The buildings in 3D stand on the frame (`buildings3d`).
      expect(all.slice(lastBase)).toEqual([...ids('frame'), 'building-3d', ...ids('foreground')]);
      expect(all.slice(0, start).every((id) => !id.startsWith('neat-'))).toBe(true);
    });
  }
});

describe('mapStyle, the buildings in 3D', () => {
  for (const basemap of ['full', 'quiet'] as const) {
    it(`extrudes the ${basemap} buildings over the frame, under the foreground, hidden until a tilt`, () => {
      const all = layers(mapStyle(input(basemap)));
      const at = all.findIndex((l) => l.id === 'building-3d');
      // Over everything on the ground, which a flat layer after them would paint over them.
      expect(all[at - 1].id).toBe(ids('frame').at(-1));
      expect(all[at + 1].id).toBe(ids('foreground')[0]);
      expect(all[at]).toEqual({
        id: 'building-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 13,
        // Not an outline whose parts the tiles hold too: both would stand, wall in wall.
        filter: ['!', ['has', 'hide_3d']],
        layout: { visibility: 'none' },
        paint: {
          'fill-extrusion-color': COLORS['neat-map-building'],
          'fill-extrusion-height': ['get', 'render_height'],
          'fill-extrusion-base': ['get', 'render_min_height'],
          'fill-extrusion-opacity': 1,
        },
      });
    });
  }

  it('draws the buildings solid, or see-through at 80 %, as the map is given', () => {
    expect(BUILDING_OPACITY).toEqual({ solid: 1, 'see-through': 0.8 });
    const opacity = (buildings: 'solid' | 'see-through') =>
      layers(mapStyle({ ...input('full'), buildings })).find((l) => l.id === 'building-3d')!.paint[
        'fill-extrusion-opacity'
      ];
    expect(opacity('solid')).toBe(1);
    expect(opacity('see-through')).toBe(0.8);
  });

  it('has no buildings in the look without a base map', () => {
    expect(layers(mapStyle(input('none'))).map((l) => l.id)).not.toContain('building-3d');
  });
});

describe('tiltedStyle', () => {
  const visibility = (style: StyleSpecification) =>
    Object.fromEntries(
      layers(style)
        .filter((l) => l.layout?.['visibility'] !== undefined)
        .map((l) => [l.id, l.layout!['visibility']]),
    );
  const FLAT_OBJECTS = Object.fromEntries(OBJECT_LAYERS.map((id) => [id, 'visible']));
  const HIDDEN_OBJECTS = Object.fromEntries(OBJECT_LAYERS.map((id) => [id, 'none']));

  it('names the layers a tilt switches: the buildings and the objects’ fill and outlines', () => {
    expect(TILT_LAYERS).toEqual({
      flat: ['building', 'building-line'],
      tilted: ['building-3d'],
      objects: [...OBJECT_LAYERS],
    });
  });

  it('shows the flat buildings and objects on a flat map', () => {
    const style = tiltedStyle(mapStyle(input('full')), { tilted: false, objectsIn3d: false });
    expect(visibility(style)).toEqual({
      building: 'visible',
      'building-line': 'visible',
      'building-3d': 'none',
      ...FLAT_OBJECTS,
    });
  });

  it('extrudes the buildings at a tilt, the objects flat until they are drawn in 3D', () => {
    const tilted = tiltedStyle(mapStyle(input('quiet')), { tilted: true, objectsIn3d: false });
    expect(visibility(tilted)).toEqual({
      building: 'none',
      'building-line': 'none',
      'building-3d': 'visible',
      ...FLAT_OBJECTS,
    });
    const drawn = tiltedStyle(mapStyle(input('quiet')), { tilted: true, objectsIn3d: true });
    expect(visibility(drawn)).toMatchObject(HIDDEN_OBJECTS);
  });

  it('switches only the layers a look has, and changes nothing else of the style', () => {
    const none = mapStyle(input('none'));
    const style = tiltedStyle(none, { tilted: true, objectsIn3d: true });
    expect(visibility(style)).toEqual(HIDDEN_OBJECTS);
    expect(style.layers.map((l) => l.id)).toEqual(none.layers.map((l) => l.id));
    expect(style.sources).toBe(none.sources);
    const strip = (s: StyleSpecification) =>
      layers(s).map(({ layout, ...rest }) => ({
        ...rest,
        layout: { ...layout, visibility: undefined },
      }));
    expect(strip(style)).toEqual(strip(none));
    // The style it was given is left as it was.
    expect(visibility(none)).toEqual({});
  });
});
