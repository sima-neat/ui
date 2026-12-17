import { beforeEach, describe, expect, it } from 'vitest';

import { matrixAt, mercatorX, mercatorY } from './mercator';
import { ROUTE_CASING_EXTRA, routeWidthAt } from './route-layers';
import {
  type MapRouteLine,
  ROUTE_LINES_LAYER,
  ROUTE_SEGMENT_FLOATS,
  routeGeometry,
  RouteLinesLayer,
} from './route-lines-layer';
import { measureRoute } from './routes';
import { tileMatrix } from './terrain-tile';
import {
  asWebGL,
  cameraMatrix,
  FakeGL,
  KARLSRUHE,
  renderArgs,
  StubMap,
  terrainInput,
} from './webgl.testing';

const route = (id: string | number, share: number | null, ...pairs: number[]): MapRouteLine => ({
  id,
  measure: measureRoute(new Float64Array(pairs))!,
  share,
});

/** Segment `i`'s floats. */
const segment = (segments: Float32Array, i: number) =>
  Array.from(segments.subarray(i * ROUTE_SEGMENT_FLOATS, (i + 1) * ROUTE_SEGMENT_FLOATS));

describe('routeGeometry', () => {
  it('gives each route its range of segments, in order', () => {
    const geometry = routeGeometry([
      route('a', null, 8, 49, 8.001, 49, 8.001, 49.001),
      route('b', 0.5, 8.002, 49, 8.003, 49),
    ]);
    expect(geometry.ranges).toEqual([
      { first: 0, count: 2 },
      { first: 2, count: 1 },
    ]);
    expect(geometry.segments).toHaveLength(3 * ROUTE_SEGMENT_FLOATS);
  });

  it('places the segments in Mercator relative to the first route’s first point', () => {
    const geometry = routeGeometry([route('a', null, 8, 49, 8.001, 49.001)]);
    const ox = mercatorX(8);
    const oy = mercatorY(49);
    expect(geometry.origin).toEqual([ox, oy]);
    const [fromX, fromY, toX, toY] = segment(geometry.segments, 0);
    expect(fromX).toBe(0);
    expect(fromY).toBe(0);
    expect(toX).toBeCloseTo(mercatorX(8.001) - ox, 12);
    expect(toY).toBeCloseTo(mercatorY(49.001) - oy, 12);
  });

  it('gives each segment the share of its route’s length at its ends', () => {
    const line = route('a', null, 8, 49, 8.001, 49, 8.003, 49);
    const geometry = routeGeometry([line]);
    const total = line.measure.mercator[2];
    const first = segment(geometry.segments, 0);
    const second = segment(geometry.segments, 1);
    expect(first[4]).toBe(0);
    expect(first[5]).toBeCloseTo(line.measure.mercator[1] / total, 6);
    expect(first[5]).toBeCloseTo(1 / 3, 5);
    expect(second[4]).toBe(first[5]);
    expect(second[5]).toBe(1);
  });

  it('keeps a route across the antimeridian continuous, and a later one beside the first', () => {
    const geometry = routeGeometry([
      route('a', null, 179.999, 0, -179.999, 0),
      route('b', null, -179.998, 0.001, -179.997, 0.001),
    ]);
    const step = mercatorX(180.001) - mercatorX(179.999);
    expect(segment(geometry.segments, 0)[2]).toBeCloseTo(step, 12);
    // The second route starts just past the first one's end, not a world away.
    expect(segment(geometry.segments, 1)[0]).toBeCloseTo(
      mercatorX(180.002) - mercatorX(179.999),
      12,
    );
  });

  it('still draws a route of no length, as its round dot', () => {
    const geometry = routeGeometry([route('a', null, 8, 49, 8, 49)]);
    expect(geometry.ranges).toEqual([{ first: 0, count: 1 }]);
    expect(segment(geometry.segments, 0)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('draws nothing without routes', () => {
    const geometry = routeGeometry([]);
    expect(geometry.ranges).toEqual([]);
    expect(geometry.segments).toHaveLength(0);
  });
});

/** Bytes a segment takes. */
const SEGMENT_BYTES = ROUTE_SEGMENT_FLOATS * 4;

const COLORS = {
  route: [0.82, 0.4, 0.16],
  casing: [0.3, 0.11, 0],
  driven: [0.67, 0.69, 0.69],
} as const;

describe('RouteLinesLayer', () => {
  let gl: FakeGL;
  let map: StubMap;
  let layer: RouteLinesLayer;
  let errors: string[];
  const { lon, lat } = KARLSRUHE;
  const main = cameraMatrix({ x: mercatorX(lon), y: mercatorY(lat) }, 18);
  /** Three points, two segments, starting at Karlsruhe. */
  const a = route('a', null, lon, lat, lon + 0.001, lat, lon + 0.001, lat + 0.001);
  /** Two points, one segment. */
  const b = route(7, 0.5, lon + 0.002, lat, lon + 0.003, lat);

  beforeEach(() => {
    gl = new FakeGL();
    gl.drawingBufferWidth = 2000;
    gl.drawingBufferHeight = 1200;
    map = new StubMap();
    errors = [];
    layer = new RouteLinesLayer((message) => errors.push(message));
  });

  const add = () => layer.onAdd(map, asWebGL(gl));
  const render = () => layer.render(asWebGL(gl), renderArgs(main));
  const uploads = () => gl.calls.filter((call) => call.name === 'bufferData');
  /** Each draw of the last renders: its instances, its first segment's offset and its pass. */
  const draws = () =>
    gl.draws.map(({ count, instances, offsets, uniforms }) => ({
      count,
      instances,
      offset: offsets[1],
      casing: uniforms['u_casing_pass'][0],
    }));
  /** The fragment shader's source, as the layer gave it to WebGL. */
  const fragment = () =>
    gl.calls
      .filter((call) => call.name === 'shaderSource')
      .map((call) => call.args[1] as string)
      .find((source) => source.includes('fragColor'))!;
  const splits = () =>
    gl.draws
      .filter((draw) => draw.uniforms['u_casing_pass'][0] === 0)
      .map((d) => d.uniforms['u_split'][0]);

  it('colors its round ends by the share extrapolated along the segment, so the driven part ends where the split is', () => {
    // The next segment's start cap is drawn over the last half width before each joint: a share
    // held at the segment's start there would stop the driven part half a width short of every
    // joint until the split passed it. Extrapolated, it is the share along the line on a straight
    // joint; held at 0 only before the route's start, so nothing is driven there with no progress.
    add();
    expect(fragment()).toContain('float t = v_length > 0.0 ? along / v_length : 0.0;');
    expect(fragment()).toContain('float share = max(mix(v_shares.x, v_shares.y, t), 0.0);');
    expect(fragment()).not.toContain('clamp(along / v_length');
  });

  it('is MapLibre’s custom layer of the routes’ lines, drawn flat', () => {
    expect(layer.id).toBe(ROUTE_LINES_LAYER);
    expect(layer.type).toBe('custom');
    expect(layer.renderingMode).toBe('2d');
  });

  it('draws each route in order, its casing then its line, from its own segments', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a, b]);
    render();
    expect(gl.errors).toEqual([]);
    expect(draws()).toEqual([
      { count: 4, instances: 2, offset: 0, casing: 1 },
      { count: 4, instances: 2, offset: 0, casing: 0 },
      { count: 4, instances: 1, offset: 2 * SEGMENT_BYTES, casing: 1 },
      { count: 4, instances: 1, offset: 2 * SEGMENT_BYTES, casing: 0 },
    ]);
    expect(gl.draws.every((draw) => draw.mode === gl.TRIANGLE_STRIP)).toBe(true);
    // The quad once, then the segments.
    expect(uploads()).toHaveLength(2);
  });

  it('draws the line at the route’s width at the map’s zoom, the casing ROUTE_CASING_EXTRA wider', () => {
    add();
    map.zoom = 15.5;
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    const [casing, line] = gl.draws;
    expect(line.uniforms['u_width'][0]).toBeCloseTo(routeWidthAt(15.5), 5);
    expect(casing.uniforms['u_width'][0]).toBeCloseTo(routeWidthAt(15.5) + ROUTE_CASING_EXTRA, 5);
    expect(line.uniforms['u_ratio']).toEqual([2]);
    expect(line.uniforms['u_px_per_unit']).toEqual([512 * 2 ** 15.5 * 2]);
    expect(line.uniforms['u_fringe'][0] * 512 * 2 ** 15.5 * 2).toBeCloseTo(2, 9);
    expect(line.uniforms['u_matrix']).toEqual(
      Array.from(matrixAt(main, mercatorX(lon), mercatorY(lat), new Float32Array(16))),
    );
  });

  it('splits each route at its share: none for no share, past the end for its end', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a, b, { ...b, id: 8, share: 1 }]);
    render();
    const [none, half, whole] = splits();
    expect(none).toBe(0);
    expect(half).toBe(0.5);
    expect(whole).toBeGreaterThan(1);
  });

  it('moves the split with new shares of the same paths, uploading nothing', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a, b]);
    render();
    gl.draws.length = 0;
    layer.setRoutes([
      { ...a, share: 0.25 },
      { ...b, share: 0.75 },
    ]);
    render();
    expect(uploads()).toHaveLength(2);
    expect(splits()).toEqual([0.25, 0.75]);
  });

  it('uploads once for a new path, routes reordered or a route gone, and draws the new order', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a, b]);
    render();
    layer.setRoutes([b, a]);
    render();
    render();
    expect(uploads()).toHaveLength(3);
    gl.draws.length = 0;
    layer.setRoutes([b]);
    render();
    expect(uploads()).toHaveLength(4);
    expect(draws()).toEqual([
      { count: 4, instances: 1, offset: 0, casing: 1 },
      { count: 4, instances: 1, offset: 0, casing: 0 },
    ]);
    layer.setRoutes([b, route('c', null, lon, lat, lon, lat + 0.001)]);
    render();
    expect(uploads()).toHaveLength(5);
  });

  it('draws in its colors, as numbers', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    const { uniforms } = gl.draws[0];
    expect(uniforms['u_route']).toEqual(COLORS.route);
    expect(uniforms['u_driven']).toEqual(COLORS.driven);
    expect(uniforms['u_casing']).toEqual(COLORS.casing);
  });

  it('draws nothing without colors or without routes', () => {
    add();
    layer.setRoutes([a]);
    render();
    expect(gl.draws).toEqual([]);
    layer.setColors(COLORS);
    layer.setRoutes([]);
    render();
    expect(gl.draws).toEqual([]);
  });

  it('changes its revision and asks for a frame with every change, and only then', () => {
    add();
    const seen: number[] = [];
    map.triggerRepaint = () => seen.push(layer.terrainTileRevision);
    const first = layer.terrainTileRevision;
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    layer.setRoutes([{ ...a, share: 0.3 }]);
    expect(seen).toEqual([first + 1, first + 2, first + 3]);
    layer.setColors({ ...COLORS, route: [...COLORS.route] });
    layer.setRoutes([{ ...a, share: 0.3 }]);
    expect(layer.terrainTileRevision).toBe(first + 3);
  });

  it('leaves no vertex array of its own bound, and touches no state in onAdd', () => {
    add();
    expect(gl.calls.map((call) => call.name)).not.toContain('bindVertexArray');
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    expect(gl.argsOf('bindVertexArray').at(-1)).toEqual([null]);
  });

  it('builds anew and uploads again when added after the context was lost and restored', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    gl.lose();
    layer.onRemove(map, asWebGL(gl));
    gl.restore();
    add();
    gl.draws.length = 0;
    render();
    expect(gl.errors).toEqual([]);
    expect(gl.draws).toHaveLength(2);
    expect(uploads().length).toBeGreaterThan(2);
  });

  it('frees its program, vertex array and buffers when removed', () => {
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    layer.onRemove(map, asWebGL(gl));
    const names = gl.calls.map((call) => call.name);
    expect(names.filter((name) => name === 'deleteProgram')).toHaveLength(1);
    expect(names.filter((name) => name === 'deleteVertexArray')).toHaveLength(1);
    expect(names.filter((name) => name === 'deleteBuffer')).toHaveLength(2);
    expect(gl.errors).toEqual([]);
  });

  it('says that it cannot draw where its shaders do not compile, and draws nothing', () => {
    gl.compileFails = 'syntax error';
    add();
    layer.setColors(COLORS);
    layer.setRoutes([a]);
    render();
    expect(errors).toEqual(['The map’s routes cannot be drawn: syntax error']);
    expect(gl.draws).toEqual([]);
  });

  describe('on the terrain', () => {
    const tile = {
      x: Math.floor(mercatorX(lon) * 2 ** 16),
      y: Math.floor(mercatorY(lat) * 2 ** 16),
      z: 16,
      wrap: 0,
    };
    const drape = (width = 2048) =>
      layer.renderToTerrainTile(asWebGL(gl), terrainInput(tile, width));

    it('draws what it draws on the screen into a terrain tile, in the tile’s matrix', () => {
      add();
      layer.setColors(COLORS);
      layer.setRoutes([a, b]);
      render();
      const onScreen = draws();
      gl.draws.length = 0;
      drape();
      expect(draws()).toEqual(onScreen);
      const expected = Array.from(
        tileMatrix(tile, mercatorX(lon), mercatorY(lat), new Float32Array(16)),
      );
      for (const draw of gl.draws) expect(draw.uniforms['u_matrix']).toEqual(expected);
      // 2 of the tile's own pixels past the edge.
      const { uniforms } = gl.draws[0];
      expect(uniforms['u_fringe'][0] * uniforms['u_matrix'][0] * (2048 / 2)).toBeCloseTo(2, 6);
      expect(gl.errors).toEqual([]);
    });

    it('draws a new split into the tiles without uploading', () => {
      add();
      layer.setColors(COLORS);
      layer.setRoutes([a]);
      drape();
      const revision = layer.terrainTileRevision;
      gl.draws.length = 0;
      layer.setRoutes([{ ...a, share: 0.6 }]);
      expect(layer.terrainTileRevision).toBe(revision + 1);
      drape();
      expect(splits()).toEqual([0.6]);
      expect(uploads()).toHaveLength(2);
    });
  });
});
