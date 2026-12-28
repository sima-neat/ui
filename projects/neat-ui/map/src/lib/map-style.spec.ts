import type { StyleSpecification } from 'maplibre-gl';

import profile from '../../../planetiler/neat-map-extras.yml' with { loader: 'text' };

import { BACKGROUND_LAST, DATA_SOURCES, dataLayers, dataSources } from './data-layers';
import {
  basemapLabelSet,
  BUILDING_OPACITY,
  EXTRAS_KINDS,
  HILLSHADE_EXAGGERATION,
  HILLSHADE_SOURCE,
  isLabel,
  labelsAfter,
  MAP_TOKENS,
  MapColors,
  MapColorToken,
  mapStyle,
  pictureId,
  QUIET_MIXED,
  ROUTE_TOKENS,
  TERRAIN,
  TILT_LAYERS,
  tiltedStyle,
} from './map-style';
import { CASED_FROM, ROAD_WIDTHS } from './road-widths';
import {
  ALTERNATIVES_SOURCE,
  ROUTE_MARKS,
  ROUTES_LAST,
  routeStyleLayers,
  WAYPOINT_LAYERS,
} from './route-layers';

const NAMES = Object.keys(MAP_TOKENS) as MapColorToken[];
const COLORS = Object.fromEntries(
  NAMES.map((name, i) => [name, `#${(i + 1).toString(16).padStart(2, '0')}2040`]),
) as MapColors;

const input = (
  basemap: 'full' | 'quiet' | 'none',
  labels: 'all' | 'major' | 'none' = basemapLabelSet(basemap, 'auto'),
) => ({
  colors: COLORS,
  basemap,
  labels,
  source: { type: 'vector' as const, url: 'https://tiles.example/planet' },
  glyphs: 'https://fonts.example/{fontstack}/{range}.pbf',
  attribution: '© OpenStreetMap contributors',
  extras: null,
  terrain: null,
  pictures: [],
  buildings: 'solid' as const,
});
/** The same, with the extras' tiles. */
const withExtras = (basemap: 'full' | 'quiet' | 'none') => ({
  ...input(basemap),
  extras: { type: 'vector' as const, url: 'pmtiles://https://h/extras.pmtiles' },
});

/** The same, with an elevation source as `terrainSource` makes it. */
const TERRAIN_SPEC = {
  type: 'raster-dem' as const,
  url: 'https://h/tilejson.json',
  encoding: 'terrarium' as const,
  tileSize: 512 as const,
};
const withTerrain = (basemap: 'full' | 'quiet' | 'none') => ({
  ...input(basemap),
  terrain: TERRAIN_SPEC,
});

/** A picture as `NeatMap` hands it to the style: its address resolved against the document. */
const PICTURE_GIVEN = {
  src: 'https://h/area.webp',
  bounds: { west: 9.18, south: 48.77, east: 9.19, north: 48.78 },
};
/** A second picture, a detail inside the first. */
const DETAIL_GIVEN = {
  src: 'https://h/detail.png',
  bounds: { west: 9.182, south: 48.772, east: 9.184, north: 48.774 },
};
const withPictures = (
  basemap: 'full' | 'quiet' | 'none',
  pictures: readonly ({ src: string; bounds: typeof PICTURE_GIVEN.bounds } | null)[] = [
    PICTURE_GIVEN,
  ],
) => ({ ...input(basemap), pictures });
/** Whether a source's or a layer's id is one of the pictures', named after an index or an id. */
const isPicture = (id: string) => /^picture[-:]/.test(id);
/**
 * The layer the pictures follow in each look: the last of the areas (the flat buildings' outline)
 * over the base map's land use, parks, water and hillshade, or the background without a base map.
 */
const PICTURES_AFTER = {
  full: 'building-line',
  quiet: 'building-line',
  none: 'background',
} as const;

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
  it('names the 28 map tokens as custom properties, as neatThemeColors reads them', () => {
    expect(NAMES.length).toBe(28);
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

  it('draws no icons of the base map’s', () => {
    for (const l of baseLayers(style)) expect(l.layout?.['icon-image']).toBeUndefined();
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
    const tunnelCasings = roads.filter((r) => /^road-tunnel-.*-casing$/.test(r.id));
    for (const l of roads.filter(
      (r) => !paths.includes(r) && !r.id.startsWith('rail') && !tunnelCasings.includes(r),
    )) {
      expect(l.layout?.['line-cap'], l.id).toBe('round');
      expect(l.layout?.['line-join'], l.id).toBe('round');
    }
  });

  describe('tunnels and bridges', () => {
    const KINDS = ['service', 'link', 'minor', 'medium', 'major'];
    const ids = () => layers(style).map((l) => l.id);
    const at = (id: string) => ids().indexOf(id);
    const layer = (id: string) => layers(style).find((l) => l.id === id)!;
    const crossingOf = (id: string) => (layer(id).filter as unknown[]).at(-1);

    it('draws every kind of road in a tunnel, on the surface and on a bridge, each by brunnel', () => {
      const brunnel = ['coalesce', ['get', 'brunnel'], ''];
      for (const kind of KINDS) {
        for (const part of ['casing', 'fill']) {
          expect(crossingOf(`road-tunnel-${kind}-${part}`)).toEqual(['==', brunnel, 'tunnel']);
          expect(crossingOf(`road-bridge-${kind}-${part}`)).toEqual(['==', brunnel, 'bridge']);
          expect(crossingOf(`road-${kind}-${part}`)).toEqual([
            '!',
            ['in', brunnel, ['literal', ['tunnel', 'bridge']]],
          ]);
        }
      }
      expect(crossingOf('rail-tunnel')).toEqual(['==', brunnel, 'tunnel']);
      expect(crossingOf('rail-bridge')).toEqual(['==', brunnel, 'bridge']);
    });

    it('draws tunnels under the surface’s roads, and bridges over its roads, paths and railways', () => {
      const tunnels = ids()
        .filter((id) => /^(road|rail)-tunnel/.test(id))
        .map(at);
      const surface = ids()
        .filter((id) => /^road-(?!tunnel|bridge|name)|^path$|^rail$/.test(id))
        .map(at);
      const bridges = ids()
        .filter((id) => /^(road|rail)-bridge/.test(id))
        .map(at);
      expect(Math.max(...tunnels)).toBeLessThan(Math.min(...surface));
      expect(Math.max(...surface)).toBeLessThan(Math.min(...bridges));
      // Within a crossing, every casing under every fill, as on the surface.
      for (const crossing of ['tunnel-', 'bridge-', '']) {
        const casings = KINDS.map((k) => at(`road-${crossing}${k}-casing`));
        const fills = KINDS.map((k) => at(`road-${crossing}${k}-fill`));
        expect(Math.max(...casings)).toBeLessThan(Math.min(...fills));
      }
    });

    it('dashes a tunnel’s casing with butt caps, and a railway in a tunnel, and nothing else', () => {
      for (const kind of KINDS) {
        const tunnel = layer(`road-tunnel-${kind}-casing`);
        expect(tunnel.paint['line-dasharray']).toEqual([0.3, 0.2]);
        expect(tunnel.layout?.['line-cap']).toBe('butt');
        for (const id of [`road-${kind}-casing`, `road-bridge-${kind}-casing`]) {
          expect(layer(id).paint['line-dasharray'], id).toBeUndefined();
        }
        expect(layer(`road-tunnel-${kind}-fill`).paint['line-dasharray']).toBeUndefined();
      }
      expect(layer('rail-tunnel').paint['line-dasharray']).toEqual([2, 2]);
      expect(layer('rail').paint['line-dasharray']).toBeUndefined();
      expect(layer('rail-bridge').paint['line-dasharray']).toBeUndefined();
    });

    it('draws a busway as a minor street, a guided busway and a race track as a service road', () => {
      const classes = (id: string) => JSON.stringify(layer(id).filter);
      expect(classes('road-minor-fill')).toContain('"busway"');
      for (const name of ['"bus_guideway"', '"raceway"']) {
        expect(classes('road-service-fill')).toContain(name);
      }
      expect(JSON.stringify(layer('road-name').filter)).toContain('"busway"');
    });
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
    // Every data layer but the routes' sentinel, which draws nothing, reads a data source.
    for (const l of layers(style).filter((l) => isData(l) && l.id !== ROUTES_LAST))
      expect(DATA_SOURCES).toContain(l.source);
  });
});

describe('basemapLabelSet', () => {
  it('follows the look for auto: every label in full, the major ones in quiet', () => {
    expect(basemapLabelSet('full', 'auto')).toBe('all');
    expect(basemapLabelSet('quiet', 'auto')).toBe('major');
    expect(basemapLabelSet('none', 'auto')).toBe('all');
  });

  it('takes a set given as it is, in any look', () => {
    for (const basemap of ['full', 'quiet', 'none'] as const)
      for (const set of ['all', 'major', 'none'] as const)
        expect(basemapLabelSet(basemap, set)).toBe(set);
  });
});

describe('mapStyle, label sets', () => {
  const symbols = (style: StyleSpecification) => layers(style).filter(isLabel);
  const notSymbols = (style: StyleSpecification) => layers(style).filter((l) => !isLabel(l));

  it('draws the major labels in full colors: the set quiet draws, over full’s fills and lines', () => {
    const fullMajor = mapStyle(input('full', 'major'));
    expect(symbols(fullMajor)).toEqual(symbols(mapStyle(input('quiet'))));
    expect(notSymbols(fullMajor)).toEqual(notSymbols(mapStyle(input('full'))));
    expect(layers(fullMajor).some((l) => sourceLayer(l) === 'poi')).toBe(false);
  });

  it('draws every label in quiet colors: the set full draws, over quiet’s fills and lines', () => {
    const quietAll = mapStyle(input('quiet', 'all'));
    expect(symbols(quietAll)).toEqual(symbols(mapStyle(input('full'))));
    expect(notSymbols(quietAll)).toEqual(notSymbols(mapStyle(input('quiet'))));
  });

  for (const basemap of ['full', 'quiet'] as const) {
    it(`draws no label of the base map with none in ${basemap}, and the rest as with every label`, () => {
      const unlabeled = mapStyle(input(basemap, 'none'));
      expect(layers(unlabeled).some(isLabel)).toBe(false);
      expect(layers(unlabeled)).toEqual(notSymbols(mapStyle(input(basemap, 'all'))));
    });

    it(`keeps the order of a ${basemap} map without labels when it tilts`, () => {
      const unlabeled = mapStyle(input(basemap, 'none'));
      const tilted = tiltedStyle(unlabeled, { tilted: true, objectsIn3d: true });
      expect(layers(tilted).map((l) => l.id)).toEqual(layers(unlabeled).map((l) => l.id));
    });
  }

  it('draws no label without a base map, and the same style whatever the set', () => {
    const plain = mapStyle(input('none'));
    expect(symbols(plain)).toEqual([]);
    for (const set of ['all', 'major', 'none'] as const)
      expect(mapStyle(input('none', set))).toEqual(plain);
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

  it('draws the routes in their own colors, unmixed, in every look', () => {
    for (const basemap of ['full', 'quiet', 'none'] as const) {
      const line = layers(mapStyle(input(basemap))).find(
        (l) => l.id === `${ALTERNATIVES_SOURCE}-line`,
      )!;
      expect((line.paint as Record<string, unknown>)['line-color'], basemap).toBe(
        COLORS['neat-map-route-alternative'],
      );
    }
  });

  it('mixes the colors of fills and lines, and leaves the land and the labels', () => {
    expect([...QUIET_MIXED].sort()).toEqual(
      Object.keys(MAP_TOKENS)
        .filter(
          (name) =>
            name !== 'neat-map-land' &&
            !name.startsWith('neat-map-label') &&
            !name.startsWith('neat-map-route') &&
            !name.startsWith('neat-map-waypoint'),
        )
        .sort(),
    );
    // A route is the app's data, as the frame is: `quiet` leaves its colors as they are.
    for (const name of ROUTE_TOKENS) expect(QUIET_MIXED.has(name), name).toBe(false);
    const drawn = new Set(
      layers(quiet)
        .filter((l) => l.type === 'fill' || l.type === 'line')
        .filter((l) => !('source' in l) || l.source !== ALTERNATIVES_SOURCE)
        .flatMap((l) => colorsIn([l.paint])),
    );
    const mixed = new Set([...QUIET_MIXED].map((name) => COLORS[name]));
    for (const color of drawn) expect(mixed.has(color), color).toBe(true);
  });
});

describe('mapStyle, the extras', () => {
  const EXTRAS = [
    'extras-hedge-area',
    'extras-hedge',
    'extras-fence',
    'extras-wall',
    'extras-tree-row',
    'extras-tree',
  ];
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
      return l.paint['line-color'] ?? l.paint['circle-color'] ?? l.paint['fill-color'];
    };
    for (const id of ['extras-tree', 'extras-tree-row', 'extras-hedge', 'extras-hedge-area'])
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
    const hillshade = [
      'neat-map-hillshade-shadow',
      'neat-map-hillshade-highlight',
      'neat-map-hillshade-accent',
    ] as const;
    for (const name of hillshade) expect(QUIET_MIXED.has(name), name).toBe(true);
  });
});

describe('mapStyle, none', () => {
  it('is the background under the data, with no tile source', () => {
    const style = mapStyle(input('none'));
    expect(style.sources).toEqual(dataSources());
    expect(layers(style).map((l) => l.id)).toEqual([
      'background',
      ...ids('background'),
      ...routeStyleLayers(COLORS).map((l) => l.id),
      ...ids('frame'),
      ...ids('foreground'),
      ...WAYPOINT_LAYERS,
    ]);
    expect(layers(style)[0].paint['background-color']).toBe(COLORS['neat-map-land']);
  });

  for (const basemap of ['full', 'quiet'] as const) {
    it(`is what ${basemap} draws without a tile source, with the pictures and the terrain`, () => {
      const given = { ...withTerrain('none'), pictures: [PICTURE_GIVEN] };
      const sourceless = mapStyle({ ...given, basemap, source: null });
      expect(sourceless).toEqual(mapStyle(given));
      expect(sourceless.sources).not.toHaveProperty('openmaptiles');
    });
  }
});

describe('mapStyle, the data’s place', () => {
  for (const basemap of ['full', 'quiet'] as const) {
    it(`puts the background and the routes under the ${basemap} labels, the frame and foreground over all`, () => {
      const all = layers(mapStyle(input(basemap))).map((l) => l.id);
      const firstLabel = layers(mapStyle(input(basemap))).findIndex(isLabel);
      const under = [...ids('background'), ...routeStyleLayers(COLORS).map((l) => l.id)];
      const start = all.indexOf(under[0]);
      expect(all.slice(start, start + under.length)).toEqual(under);
      expect(start + under.length).toBe(firstLabel);
      const over = [...ids('frame'), 'building-3d', ...ids('foreground'), ...WAYPOINT_LAYERS];
      const lastBase = all.length - over.length;
      expect(layers(mapStyle(input(basemap)))[lastBase - 1].type).toBe('symbol');
      // The buildings in 3D stand on the frame (`buildings3d`).
      expect(all.slice(lastBase)).toEqual(over);
      expect(all.slice(0, start).every((id) => !id.startsWith('neat-'))).toBe(true);
    });
  }
});

describe('mapStyle, the waypoints', () => {
  for (const basemap of ['full', 'quiet', 'none'] as const) {
    it(`are the ${basemap} style’s last layers, flat and tilted, over the foreground and the labels`, () => {
      const last = (style: StyleSpecification) =>
        layers(style)
          .slice(-WAYPOINT_LAYERS.length)
          .map((l) => l.id);
      const style = mapStyle(input(basemap));
      expect(last(style)).toEqual([...WAYPOINT_LAYERS]);
      const tilted = tiltedStyle(style, { tilted: true, objectsIn3d: true });
      expect(last(tilted)).toEqual([...WAYPOINT_LAYERS]);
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
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 0],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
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
  it('names the layers a tilt switches: the buildings', () => {
    expect(TILT_LAYERS).toEqual({
      flat: ['building', 'building-line'],
      tilted: ['building-3d'],
    });
  });

  it('shows the flat buildings on a flat map', () => {
    const style = tiltedStyle(mapStyle(input('full')), { tilted: false, objectsIn3d: false });
    expect(visibility(style)).toEqual({
      building: 'visible',
      'building-line': 'visible',
      'building-3d': 'none',
    });
  });

  it('extrudes the buildings at a tilt, whether or not the objects are drawn in 3D', () => {
    for (const objectsIn3d of [false, true]) {
      const tilted = tiltedStyle(mapStyle(input('quiet')), { tilted: true, objectsIn3d });
      expect(visibility(tilted)).toEqual({
        building: 'none',
        'building-line': 'none',
        'building-3d': 'visible',
      });
    }
  });

  const ids = (style: StyleSpecification) => layers(style).map((l) => l.id);
  const labelIds = (style: StyleSpecification) =>
    layers(style)
      .filter(isLabel)
      .map((l) => l.id);

  it('takes the symbol layers of the base map for its labels, and not the routes’', () => {
    const style = mapStyle(input('full'));
    expect(labelIds(style)).toEqual([
      'road-name',
      'water-name',
      'place-region',
      'place-city',
      'place-town',
      'place-small',
      'poi-name',
    ]);
    const others = layers(style).filter((l) => l.type === 'symbol' && !isLabel(l));
    const [names, , , numbers] = WAYPOINT_LAYERS;
    expect(others.map((l) => l.id)).toEqual([ROUTE_MARKS, names, numbers]);
  });

  it('keeps the labels under the frame and over the routes on a flat map, as the style places them', () => {
    const style = mapStyle(input('full'));
    const flat = tiltedStyle(style, { tilted: false, objectsIn3d: false });
    expect(ids(flat)).toEqual(ids(style));
    const routes = routeStyleLayers(COLORS).map((l) => l.id);
    const at = ids(flat).indexOf(BACKGROUND_LAST);
    expect(ids(flat).slice(at + 1, at + 1 + routes.length)).toEqual(routes);
    expect(labelsAfter(false)).toBe(ROUTES_LAST);
    const after = at + routes.length;
    expect(ids(flat).slice(after + 1, after + 8)).toEqual(labelIds(style));
    expect(ids(flat)[after + 8]).toBe('neat-frame-areas');
  });

  it('keeps the routes under the buildings in 3D at a tilt, with the frame’s flat layers', () => {
    const style = mapStyle(input('full'));
    const tilted = ids(tiltedStyle(style, { tilted: true, objectsIn3d: true }));
    expect(tilted.indexOf(ROUTES_LAST)).toBe(tilted.indexOf('neat-frame-areas') - 1);
    expect(tilted.indexOf(ROUTES_LAST)).toBeLessThan(tilted.indexOf('building-3d'));
    expect(tilted.indexOf('road-name')).toBeGreaterThan(tilted.indexOf('building-3d'));
  });

  it('puts the labels over the buildings in 3D at a tilt, in their order, under the foreground', () => {
    for (const basemap of ['full', 'quiet'] as const) {
      const style = mapStyle(input(basemap));
      const tilted = tiltedStyle(style, { tilted: true, objectsIn3d: true });
      const labels = labelIds(style);
      const at = ids(tilted).indexOf('building-3d');
      expect(ids(tilted).slice(at + 1, at + 1 + labels.length)).toEqual(labels);
      expect(ids(tilted)[at + 1 + labels.length]).toBe('neat-foreground-areas');
      // The rest keeps its order, and back flat the labels are where the style had them.
      const rest = (s: StyleSpecification) => ids(s).filter((id) => !labels.includes(id));
      expect(rest(tilted)).toEqual(rest(style));
      expect(ids(tiltedStyle(tilted, { tilted: false, objectsIn3d: false }))).toEqual(ids(style));
    }
  });

  it('switches only the layers a look has, and changes nothing else of the style', () => {
    const none = mapStyle(input('none'));
    const style = tiltedStyle(none, { tilted: true, objectsIn3d: true });
    expect(visibility(style)).toEqual({});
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

describe('mapStyle, the terrain', () => {
  const hillshade = (style: StyleSpecification) => layers(style).find((l) => l.id === 'hillshade');

  for (const basemap of ['full', 'quiet', 'none'] as const) {
    it(`without terrain has no elevation source and no hillshade in ${basemap}`, () => {
      const style = mapStyle(input(basemap));
      expect(Object.keys(style.sources)).not.toContain(TERRAIN);
      expect(Object.keys(style.sources)).not.toContain(HILLSHADE_SOURCE);
      expect(hillshade(style)).toBeUndefined();
      expect(style).not.toHaveProperty('terrain');
    });

    it(`carries the mesh's elevation source and no style-level terrain in ${basemap}`, () => {
      const style = mapStyle(withTerrain(basemap));
      expect(style.sources[TERRAIN]).toEqual({
        ...TERRAIN_SPEC,
        attribution: 'Terrain:\u00a0Mapterhorn',
      });
      expect(style).not.toHaveProperty('terrain');
    });
  }

  for (const basemap of ['full', 'quiet'] as const) {
    it(`gives the hillshade a source of its own over the same tiles in ${basemap}`, () => {
      const style = mapStyle(withTerrain(basemap));
      expect(HILLSHADE_SOURCE).not.toBe(TERRAIN);
      expect(style.sources[HILLSHADE_SOURCE]).toEqual(style.sources[TERRAIN]);
      expect(hillshade(style)!.source).toBe(HILLSHADE_SOURCE);
      const readers = layers(style).filter((l) => l.source === TERRAIN);
      expect(readers, 'no layer reads the mesh’s source').toEqual([]);
    });
  }

  for (const basemap of ['full', 'quiet'] as const) {
    it(`shades the relief in ${basemap} right after the park, before the water`, () => {
      const style = mapStyle(withTerrain(basemap));
      const order = layers(style).map((l) => l.id);
      expect(order.indexOf('hillshade')).toBe(order.indexOf('park') + 1);
      expect(order.indexOf('water')).toBe(order.indexOf('hillshade') + 1);
      const shade = hillshade(style)!;
      expect(shade.type).toBe('hillshade');
      expect(shade.source).toBe(HILLSHADE_SOURCE);
      expect(shade.paint).toEqual({
        'hillshade-exaggeration': HILLSHADE_EXAGGERATION,
        'hillshade-shadow-color': COLORS['neat-map-hillshade-shadow'],
        'hillshade-highlight-color': COLORS['neat-map-hillshade-highlight'],
        'hillshade-accent-color': COLORS['neat-map-hillshade-accent'],
      });
    });
  }

  it('draws no hillshade without a base map, and has its source only for the mesh', () => {
    const style = mapStyle(withTerrain('none'));
    expect(hillshade(style)).toBeUndefined();
    expect(Object.keys(style.sources)).toContain(TERRAIN);
    expect(Object.keys(style.sources)).not.toContain(HILLSHADE_SOURCE);
  });

  it('changes nothing else of the style', () => {
    for (const basemap of ['full', 'quiet', 'none'] as const) {
      const plain = mapStyle(input(basemap));
      const shaded = mapStyle(withTerrain(basemap));
      expect(layers(shaded).filter((l) => l.id !== 'hillshade')).toEqual(layers(plain));
      const elevation = [TERRAIN, HILLSHADE_SOURCE];
      expect(Object.keys(shaded.sources).filter((id) => !elevation.includes(id))).toEqual(
        Object.keys(plain.sources),
      );
      for (const id of Object.keys(plain.sources)) {
        expect(shaded.sources[id], id).toEqual(plain.sources[id]);
      }
    }
  });
});

describe('mapStyle, the pictures', () => {
  it('names each picture’s source and layer by its place in the list, or by its own id', () => {
    expect([0, 1, 12].map((index) => pictureId({}, index))).toEqual([
      'picture-0',
      'picture-1',
      'picture-12',
    ]);
    expect(pictureId({ id: 'site west' }, 3)).toBe('picture:site west');
    // An id never takes an index's name, nor another source's or layer's.
    expect(pictureId({ id: '0' }, 0)).toBe('picture:0');
    expect(pictureId({ id: '' }, 0)).toBe('picture:');
    const all = mapStyle({ ...withTerrain('full'), extras: withExtras('full').extras });
    const named = [...Object.keys(all.sources), ...layers(all).map((l) => l.id)];
    expect(named.filter((id) => id.startsWith('picture'))).toEqual([]);
  });

  for (const basemap of ['full', 'none'] as const) {
    it(`names a picture with an id after it in ${basemap}, so its source stays where it moves in the list`, () => {
      const area = { ...PICTURE_GIVEN, id: 'area' };
      const style = mapStyle(withPictures(basemap, [DETAIL_GIVEN, area]));
      expect(style.sources['picture:area']).toEqual({
        type: 'image',
        url: 'https://h/area.webp',
        coordinates: [
          [9.18, 48.78],
          [9.19, 48.78],
          [9.19, 48.77],
          [9.18, 48.77],
        ],
      });
      const moved = mapStyle(withPictures(basemap, [area, DETAIL_GIVEN]));
      expect(moved.sources['picture:area']).toEqual(style.sources['picture:area']);
      const order = (s: typeof style) =>
        layers(s)
          .map((l) => l.id)
          .filter(isPicture);
      expect(order(style)).toEqual(['picture-0', 'picture:area']);
      expect(order(moved)).toEqual(['picture:area', 'picture-1']);
      expect(layers(moved).find((l) => l.id === 'picture:area')).toEqual({
        id: 'picture:area',
        type: 'raster',
        source: 'picture:area',
        paint: { 'raster-fade-duration': 0 },
      });
    });
  }

  it('lays a picture across the antimeridian, or on another copy of the world, where it is on the globe', () => {
    const across = {
      src: 'https://h/strait.webp',
      bounds: { west: 175, south: 60, east: 185, north: 70 },
    };
    const far = {
      src: 'https://h/far.webp',
      bounds: { west: 530, south: 60, east: 545, north: 70 },
    };
    const style = mapStyle(withPictures('none', [across, far]));
    expect(style.sources[pictureId({}, 0)]).toMatchObject({
      coordinates: [
        [-185, 70],
        [-175, 70],
        [-175, 60],
        [-185, 60],
      ],
    });
    expect(style.sources[pictureId({}, 1)]).toMatchObject({
      coordinates: [
        [170, 70],
        [185, 70],
        [185, 60],
        [170, 60],
      ],
    });
  });

  for (const basemap of ['full', 'quiet', 'none'] as const) {
    it(`has no picture’s source or layer without pictures in ${basemap}`, () => {
      const style = mapStyle(input(basemap));
      expect(Object.keys(style.sources).filter(isPicture)).toEqual([]);
      expect(layers(style).filter((l) => isPicture(l.id))).toEqual([]);
    });

    it(`lays a picture over the ${basemap} look's ground, under the rest`, () => {
      const style = mapStyle(withPictures(basemap));
      expect(style.sources[pictureId({}, 0)]).toEqual({
        type: 'image',
        url: 'https://h/area.webp',
        // Clockwise from the north-west, as an image source takes its corners.
        coordinates: [
          [9.18, 48.78],
          [9.19, 48.78],
          [9.19, 48.77],
          [9.18, 48.77],
        ],
      });
      const ids = layers(style).map((l) => l.id);
      const at = ids.indexOf(pictureId({}, 0));
      expect(ids[at - 1]).toBe(PICTURES_AFTER[basemap]);
      // No fade: the frame that ends `aria-busy` shows the picture whole, not on its way in.
      expect(layers(style)[at]).toEqual({
        id: pictureId({}, 0),
        type: 'raster',
        source: pictureId({}, 0),
        paint: { 'raster-fade-duration': 0 },
      });
      expect(layers(style).filter((l) => l.source === pictureId({}, 0))).toHaveLength(1);
    });

    it(`lays the pictures in the list’s order over the ${basemap} look's ground, the first lowest`, () => {
      const style = mapStyle(withPictures(basemap, [PICTURE_GIVEN, DETAIL_GIVEN]));
      const all = layers(style);
      const at = all.findIndex((l) => l.id === PICTURES_AFTER[basemap]);
      const [first, second, next] = all.slice(at + 1);
      expect([first.id, second.id]).toEqual([pictureId({}, 0), pictureId({}, 1)]);
      expect(isPicture(next.id)).toBe(false);
      expect(first).toMatchObject({
        source: pictureId({}, 0),
        paint: { 'raster-fade-duration': 0 },
      });
      expect(second).toMatchObject({
        source: pictureId({}, 1),
        paint: { 'raster-fade-duration': 0 },
      });
      expect(style.sources[pictureId({}, 0)]).toMatchObject({ url: 'https://h/area.webp' });
      expect(style.sources[pictureId({}, 1)]).toMatchObject({
        url: 'https://h/detail.png',
        coordinates: [
          [9.182, 48.774],
          [9.184, 48.774],
          [9.184, 48.772],
          [9.182, 48.772],
        ],
      });
    });

    it(`draws nothing for a picture drawn as nothing in ${basemap}, the others under their own ids`, () => {
      const style = mapStyle(withPictures(basemap, [null, DETAIL_GIVEN]));
      const ids = layers(style).map((l) => l.id);
      expect(Object.keys(style.sources).filter(isPicture)).toEqual([pictureId({}, 1)]);
      expect(ids[ids.indexOf(PICTURES_AFTER[basemap]) + 1]).toBe(pictureId({}, 1));
      expect(ids.filter(isPicture)).toHaveLength(1);
    });

    it(`changes nothing else of the ${basemap} style`, () => {
      const plain = mapStyle(input(basemap));
      const pictured = mapStyle(withPictures(basemap, [PICTURE_GIVEN, DETAIL_GIVEN]));
      expect(layers(pictured).filter((l) => !isPicture(l.id))).toEqual(layers(plain));
      const rest = Object.fromEntries(
        Object.entries(pictured.sources).filter(([id]) => !isPicture(id)),
      );
      expect(Object.keys(pictured.sources).filter(isPicture)).toHaveLength(2);
      expect(rest).toEqual(plain.sources);
    });
  }

  for (const basemap of ['full', 'quiet'] as const) {
    it(`lie in ${basemap} over the areas and the hillshade, under the extras, the roads, the labels and the 3D buildings`, () => {
      const given = { ...withExtras(basemap), terrain: TERRAIN_SPEC };
      const plain = layers(mapStyle(given)).map((l) => l.id);
      const order = layers(mapStyle({ ...given, pictures: [PICTURE_GIVEN, DETAIL_GIVEN] })).map(
        (l) => l.id,
      );
      const cut = plain.indexOf('building-line') + 1;
      const [under, over] = [plain.slice(0, cut), plain.slice(cut)];
      expect(order).toEqual([...under, pictureId({}, 0), pictureId({}, 1), ...over]);
      for (const id of ['landuse-alt', 'park', 'hillshade', 'water', 'waterway', 'building']) {
        expect(under, id).toContain(id);
      }
      for (const id of [
        'extras-hedge-area',
        'extras-tree',
        'road-tunnel-service-casing',
        'road-major-fill',
        'rail',
        'boundary',
        'road-name',
        'building-3d',
      ]) {
        expect(over, id).toContain(id);
      }
    });
  }
});
