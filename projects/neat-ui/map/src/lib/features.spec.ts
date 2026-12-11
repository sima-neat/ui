import type { ɵLabelLook as LabelLook } from '@sima-palette/ui';

import { frameFeatures, layerFeatures } from './features';
import { footprint } from './footprint';
import type { NeatMapFeatureCollection, NeatMapObject } from './model';

/** Each label's look: its color is a name, since the features only carry it. */
const LOOKS: Record<string, LabelLook> = {
  car: { color: 'color-car', rgb: null, style: null, width: 2 },
  bus: { color: 'color-bus', rgb: null, style: 'dotted', width: 4 },
  lane: { color: 'color-lane', rgb: null, style: 'dashed', width: 3 },
};
const look = (label: string): LabelLook =>
  LOOKS[label] ?? { color: `color-${label}`, rgb: null, style: null, width: 2 };

const car = (over: Partial<NeatMapObject> = {}): NeatMapObject => ({
  lat: 49,
  lon: 8,
  length: 4,
  width: 2,
  bearing: 30,
  label: 'car',
  ...over,
});

const pairs = (...values: number[]) => new Float64Array(values);

describe('frameFeatures', () => {
  it('gives each object its footprint as a polygon, in its label’s look, with its id and index', () => {
    const objects = [car({ id: 'a' }), car({ label: 'bus', lon: 8.001 }), car({ id: 7 })];
    const { objects: drawn } = frameFeatures({ objects }, look);
    expect(drawn.type).toBe('FeatureCollection');
    // Each object's heading follows its footprint in the collection.
    expect(drawn.features).toHaveLength(6);
    expect(drawn.features.map((f) => f.geometry.type)).toEqual(
      Array(3).fill(['Polygon', 'LineString']).flat(),
    );
    expect(drawn.features[0]).toEqual({
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [footprint(objects[0]).ring] },
      properties: { color: 'color-car', width: 2, dash: 'solid', id: 'a', index: 0 },
    });
    // An object without an id is known by its index; a style row's line dashes its outline.
    expect(drawn.features[2].properties).toEqual({
      color: 'color-bus',
      width: 4,
      dash: 'dotted',
      id: 1,
      index: 1,
    });
    expect(drawn.features[4].properties).toMatchObject({ id: 7, index: 2 });
  });

  it('draws each object’s heading solid, from its center to its front edge, in the objects’ collection', () => {
    const objects = [car({ id: 'a', label: 'bus' })];
    const frame = frameFeatures({ objects }, look);
    expect(frame).not.toHaveProperty('headings');
    expect(frame.objects.features.map((f) => f.geometry.type)).toEqual(['Polygon', 'LineString']);
    expect(frame.objects.features.slice(1)).toEqual([
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: footprint(objects[0]).heading },
        properties: { color: 'color-bus', width: 4, dash: 'solid', id: 'a', index: 0 },
      },
    ]);
  });

  it('builds nothing of the frame’s points, which the points’ layer draws from their arrays', () => {
    const asked: string[] = [];
    const frame = frameFeatures({ points: [{ label: 'radar', lonLat: pairs(8, 49) }] }, (label) => {
      asked.push(label);
      return look(label);
    });
    expect(frame).not.toHaveProperty('points');
    expect(asked).toEqual([]);
  });

  it('draws a line in its label’s look, its own dash under a style row’s, and closes it when asked', () => {
    const { lines } = frameFeatures(
      {
        lines: [
          { label: 'car', lonLat: pairs(8, 49, 8.1, 49), style: 'dotted' },
          { label: 'lane', lonLat: pairs(8, 49, 8.1, 49), style: 'dotted' },
          { label: 'car', lonLat: pairs(8, 49, 8.1, 49, 8.1, 49.1), closed: true },
        ],
      },
      look,
    );
    expect(lines.features.map((f) => f.properties)).toEqual([
      { color: 'color-car', width: 2, dash: 'dotted' },
      { color: 'color-lane', width: 3, dash: 'dashed' },
      { color: 'color-car', width: 2, dash: 'solid' },
    ]);
    expect(lines.features[2].geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [8, 49],
        [8.1, 49],
        [8.1, 49.1],
        [8, 49],
      ],
    });
  });

  it('leaves out a line of fewer than two points', () => {
    const { lines } = frameFeatures({ lines: [{ label: 'car', lonLat: pairs(8, 49) }] }, look);
    expect(lines.features).toEqual([]);
  });

  it('makes each filled line one closed area of its label, drawn without an outline', () => {
    const { lines, areas } = frameFeatures(
      {
        lines: [
          { label: 'lane', lonLat: pairs(8, 49, 8.1, 49, 8.1, 49.1), fill: true },
          { label: 'lane', lonLat: pairs(8, 49, 8.1, 49, 8.1, 49.1, 8, 49), fill: true },
          { label: 'lane', lonLat: pairs(8, 49, 8.1, 49), fill: true },
        ],
      },
      look,
    );
    expect(lines.features).toEqual([]);
    expect(areas.features).toHaveLength(2);
    const ring = [
      [8, 49],
      [8.1, 49],
      [8.1, 49.1],
      [8, 49],
    ];
    // An area carries its label's look as every feature does; its layer draws no line.
    for (const area of areas.features) {
      expect(area).toEqual({
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [ring] },
        properties: { color: 'color-lane', width: 3, dash: 'dashed' },
      });
    }
  });

  it('leaves out an object it cannot place, the others keeping their indices', () => {
    const objects = [
      car({ lat: NaN }),
      car({ id: 'b' }),
      car({ lon: Infinity }),
      car({ bearing: NaN }),
      car({ length: NaN }),
    ];
    const { objects: drawn } = frameFeatures({ objects }, look);
    expect(drawn.features.map((f) => f.properties.index)).toEqual([1, 1]);
    expect(drawn.features.map((f) => f.properties.id)).toEqual(['b', 'b']);
  });

  it('leaves out the positions that are no finite numbers, and a line too short without them', () => {
    const { points, lines, areas } = layerFeatures(
      {
        points: [
          { label: 'car', lonLat: pairs(8, NaN, 8.1, 49.1, Infinity, 49) },
          { label: 'bus', lonLat: pairs(NaN, 49) },
        ],
        lines: [
          { label: 'lane', lonLat: pairs(8, 49, NaN, 49.1, 8.2, 49.2) },
          { label: 'lane', lonLat: pairs(8, 49, 8.1, -Infinity) },
          { label: 'zone', fill: true, lonLat: pairs(8, 49, 8.1, 49, 8.1, NaN, 8, 49.1) },
          { label: 'zone', fill: true, lonLat: pairs(8, 49, 8.1, 49, NaN, NaN) },
        ],
      },
      look,
    );
    const coordinates = (f: { geometry: unknown }) =>
      (f.geometry as { coordinates: unknown }).coordinates;
    expect(points.features.map(coordinates)).toEqual([[[8.1, 49.1]]]);
    expect(lines.features.map(coordinates)).toEqual([
      [
        [8, 49],
        [8.2, 49.2],
      ],
    ]);
    expect(areas.features.map(coordinates)).toEqual([
      [
        [
          [8, 49],
          [8.1, 49],
          [8, 49.1],
          [8, 49],
        ],
      ],
    ]);
  });

  it('gives an empty frame empty collections, and leaves the grids to their images', () => {
    const empty = frameFeatures(
      {
        grids: [
          {
            label: 'car',
            cells: new Uint8Array(1),
            columns: 1,
            rows: 1,
            bounds: { west: 8, south: 49, east: 8.1, north: 49.1 },
          },
        ],
      },
      look,
    );
    for (const collection of Object.values(empty)) expect(collection.features).toEqual([]);
    expect(Object.keys(empty).sort()).toEqual(['areas', 'lines', 'objects']);
  });
});

describe('the colors the features carry', () => {
  /** A style row's color in a notation MapLibre may not parse, as the page resolved it. */
  const resolved = (label: string): LabelLook => ({
    color: 'oklch(0.6 0.2 250)',
    rgb: [0.2, 0.4, 0.6],
    style: label === 'lane' ? 'dashed' : null,
    width: 2,
  });

  it('give MapLibre a color the page resolved as rgb(), in every kind of feature', () => {
    const frame = frameFeatures(
      {
        objects: [car()],
        lines: [
          { label: 'lane', lonLat: pairs(8, 49, 8.1, 49) },
          { label: 'car', lonLat: pairs(8, 49, 8.1, 49, 8.1, 49.1), fill: true },
        ],
      },
      resolved,
    );
    for (const collection of Object.values(frame)) {
      expect(collection.features).not.toHaveLength(0);
      for (const feature of collection.features) {
        expect(feature.properties.color).toBe('rgb(51 102 153)');
      }
    }
    const geojson: NeatMapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Point', coordinates: [8, 49] }, properties: null },
      ],
    };
    expect(layerFeatures({ geojson }, resolved).points.features[0].properties.color).toBe(
      'rgb(51 102 153)',
    );
    const points = [{ label: 'bus', lonLat: pairs(8, 49) }];
    expect(layerFeatures({ points }, resolved).points.features[0].properties.color).toBe(
      'rgb(51 102 153)',
    );
  });

  it('give MapLibre the CSS text as it is where the page could not resolve it', () => {
    const { objects } = frameFeatures({ objects: [car()] }, () => ({
      color: 'oklch(0.6 0.2 250)',
      rgb: null,
      style: null,
      width: 2,
    }));
    expect(objects.features.map((f) => f.properties.color)).toEqual([
      'oklch(0.6 0.2 250)',
      'oklch(0.6 0.2 250)',
    ]);
  });
});

describe('layerFeatures', () => {
  it('draws a layer’s lines and areas as a frame’s', () => {
    const layer = {
      lines: [
        { label: 'lane', lonLat: pairs(8, 49, 8.1, 49) },
        { label: 'car', lonLat: pairs(8, 49, 8.1, 49, 8.1, 49.1), fill: true },
      ],
    };
    const drawn = layerFeatures(layer, look);
    const framed = frameFeatures(layer, look);
    expect(drawn).toEqual({ lines: framed.lines, points: drawn.points, areas: framed.areas });
    expect(drawn.points.features).toEqual([]);
  });

  it('gives each set of points one multi-point, and none for an empty set', () => {
    const { points } = layerFeatures(
      {
        points: [
          { label: 'car', lonLat: pairs(8, 49, 8.1, 49.1) },
          { label: 'bus', lonLat: pairs() },
        ],
      },
      look,
    );
    expect(points.features).toEqual([
      {
        type: 'Feature',
        geometry: {
          type: 'MultiPoint',
          coordinates: [
            [8, 49],
            [8.1, 49.1],
          ],
        },
        properties: { color: 'color-car', width: 2, dash: 'solid' },
      },
    ]);
  });

  it('sorts GeoJSON features by their geometry, each in its `label`’s look', () => {
    const geojson: NeatMapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [8, 49] },
          properties: { label: 'bus' },
        },
        {
          type: 'Feature',
          geometry: { type: 'MultiPoint', coordinates: [[8, 49]] },
          properties: { label: 'car' },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [8, 49],
              [8.1, 49],
            ],
          },
          properties: { label: 'lane', name: 'B10' },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'MultiLineString',
            coordinates: [
              [
                [8, 49],
                [8.1, 49],
              ],
            ],
          },
          properties: { label: 'car' },
        },
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [8, 49],
                [8.1, 49],
                [8, 49.1],
                [8, 49],
              ],
            ],
          },
          properties: { label: 'lane' },
        },
        {
          type: 'Feature',
          geometry: { type: 'MultiPolygon', coordinates: [] },
          properties: { label: 'car' },
        },
      ],
    };
    const { points, lines, areas } = layerFeatures({ geojson }, look);
    expect(points.features.map((f) => [f.geometry.type, f.properties.color])).toEqual([
      ['Point', 'color-bus'],
      ['MultiPoint', 'color-car'],
    ]);
    expect(lines.features.map((f) => [f.geometry.type, f.properties])).toEqual([
      ['LineString', { color: 'color-lane', width: 3, dash: 'dashed' }],
      ['MultiLineString', { color: 'color-car', width: 2, dash: 'solid' }],
    ]);
    expect(areas.features.map((f) => [f.geometry.type, f.properties.color])).toEqual([
      ['Polygon', 'color-lane'],
      ['MultiPolygon', 'color-car'],
    ]);
    // The geometry is the app's, passed on as it is.
    expect(lines.features[0].geometry).toBe(geojson.features[2].geometry);
  });

  it('gives a feature without a label, or a label that is no text, the `default` look', () => {
    const point = { type: 'Point', coordinates: [8, 49] };
    const { points } = layerFeatures(
      {
        geojson: {
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', geometry: point, properties: null },
            { type: 'Feature', geometry: point, properties: { label: 3 } },
          ],
        },
      },
      look,
    );
    expect(points.features.map((f) => f.properties.color)).toEqual([
      'color-default',
      'color-default',
    ]);
  });

  it('splits a geometry collection into its members and leaves out what it cannot draw', () => {
    const { points, lines, areas } = layerFeatures(
      {
        geojson: {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'GeometryCollection',
                geometries: [
                  { type: 'Point', coordinates: [8, 49] },
                  {
                    type: 'LineString',
                    coordinates: [
                      [8, 49],
                      [8.1, 49],
                    ],
                  },
                ],
              },
              properties: { label: 'car' },
            },
            { type: 'Feature', geometry: null, properties: { label: 'car' } },
            { type: 'Feature', geometry: { type: 'Circle', coordinates: [8, 49] }, properties: {} },
          ],
        },
      },
      look,
    );
    expect(points.features.map((f) => f.geometry.type)).toEqual(['Point']);
    expect(lines.features.map((f) => f.geometry.type)).toEqual(['LineString']);
    expect(areas.features).toEqual([]);
  });
});
