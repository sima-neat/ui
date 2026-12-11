import type { StyleSpecification } from 'maplibre-gl';

import { MAP_TOKENS, MapColors, MapColorToken, mapStyle, QUIET_MIXED } from './map-style';
import { ROAD_WIDTHS } from './road-widths';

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
});

/** A layer as the specs read it: any property, since the style spec's own types are a union. */
interface Layer {
  id: string;
  type: string;
  source?: string;
  filter?: unknown;
  layout?: Record<string, unknown>;
  paint: Record<string, unknown>;
  [key: string]: unknown;
}
const layers = (style: StyleSpecification) => style.layers as unknown as Layer[];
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
  it('names the 17 map tokens as custom properties, as neatThemeColors reads them', () => {
    expect(NAMES.length).toBe(17);
    for (const name of NAMES) expect(MAP_TOKENS[name]).toBe(`--${name}`);
  });
});

describe('mapStyle, full', () => {
  const style = mapStyle(input('full'));

  it('carries the glyphs and one vector source with its attribution', () => {
    expect(style.version).toBe(8);
    expect(style.glyphs).toBe('https://fonts.example/{fontstack}/{range}.pbf');
    expect(style.sources).toEqual({
      openmaptiles: {
        type: 'vector',
        url: 'https://tiles.example/planet',
        attribution: '© OpenStreetMap contributors',
      },
    });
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

  it('has unique layer ids, all on the one source', () => {
    const ids = layers(style).map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of layers(style))
      if (l.type !== 'background') expect(l.source).toBe('openmaptiles');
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
    for (const l of layers(quiet)) {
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

describe('mapStyle, none', () => {
  it('is the background alone, with no source', () => {
    const style = mapStyle(input('none'));
    expect(style.sources).toEqual({});
    expect(layers(style).map((l) => l.type)).toEqual(['background']);
    expect(layers(style)[0].paint['background-color']).toBe(COLORS['neat-map-land']);
  });
});
