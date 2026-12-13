import { beforeEach, describe, expect, it } from 'vitest';

import { matrixAt, mercatorX, mercatorY } from './mercator';
import { POINT_SIZE, pointRuns, PointsLayer, PositionStore } from './points-layer';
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

const RADAR = [0.1, 0.2, 0.9] as const;
const LIDAR = [1, 0.5, 0] as const;

describe('the points’ conversion', () => {
  it('places the positions relative to the first finite one, each set a run of its own', () => {
    const converted = pointRuns([
      { lonLat: new Float64Array([NaN, 49, 8.42, 49.0]), rgb: RADAR },
      { lonLat: new Float64Array([8.43, 49.01, 8.42, 49.0]), rgb: LIDAR },
    ]);
    expect(converted.origin).toEqual([mercatorX(8.42), mercatorY(49.0)]);
    expect(converted.runs).toEqual([
      { first: 0, count: 1, rgb: RADAR },
      { first: 1, count: 2, rgb: LIDAR },
    ]);
    expect(Array.from(converted.positions)).toEqual(
      Array.from(
        new Float32Array([
          0,
          0,
          mercatorX(8.43) - mercatorX(8.42),
          mercatorY(49.01) - mercatorY(49.0),
          0,
          0,
        ]),
      ),
    );
  });

  it('leaves out every position that is no finite number, and a set left with none', () => {
    const converted = pointRuns([
      { lonLat: new Float64Array([Infinity, 49, 8, NaN]), rgb: RADAR },
      { lonLat: new Float64Array([]), rgb: RADAR },
      { lonLat: new Float64Array([8, 49, 8.1]), rgb: LIDAR },
    ]);
    expect(converted.runs).toEqual([{ first: 0, count: 1, rgb: LIDAR }]);
    expect(converted.positions).toHaveLength(2);
    expect(Array.from(converted.positions).every(Number.isFinite)).toBe(true);
    expect(pointRuns([]).runs).toEqual([]);
    expect(
      pointRuns([{ lonLat: new Float64Array([NaN, NaN]), rgb: RADAR }]).positions,
    ).toHaveLength(0);
  });

  it('writes into the store it is given, which grows only where it holds too few', () => {
    const store = new PositionStore();
    const of = (n: number) => [
      {
        lonLat: Float64Array.from({ length: 2 * n }, (_, i) => (i % 2 ? 49 : 8 + i * 1e-4)),
        rgb: RADAR,
      },
    ];
    const first = pointRuns(of(3), store).positions;
    const same = pointRuns(of(3), store).positions;
    expect(same.buffer).toBe(first.buffer);
    expect(same).toHaveLength(6);
    // Grown to twice the first's 6 floats, it holds 12: 7 points need 14.
    const more = pointRuns(of(7), store).positions;
    expect(more.buffer).not.toBe(first.buffer);
    const fewer = pointRuns(of(2), store).positions;
    expect(fewer.buffer).toBe(more.buffer);
    expect(fewer).toHaveLength(4);
  });

  it('keeps a set across the antimeridian together, on the origin’s side', () => {
    const converted = pointRuns([{ lonLat: new Float64Array([179.9, 0, -179.9, 0]), rgb: RADAR }]);
    // -179.9° is 0.2° east of 179.9°, not 359.8° west of it.
    expect(converted.positions[2]).toBeCloseTo(0.2 / 360, 9);
  });

  it('keeps a dot within a hundredth of a pixel at zoom 18, where whole 32-bit coordinates miss', () => {
    const f = Math.fround;
    // A 32-bit dot product, rounded after each step as a GPU's is.
    const clipX = (m: ArrayLike<number>, x: number, y: number) =>
      f(f(f(m[0]) * f(x)) + f(f(f(m[4]) * f(y)) + f(m[12])));
    const zoom = 18;
    const width = 1000;
    const center = { x: mercatorX(KARLSRUHE.lon), y: mercatorY(KARLSRUHE.lat) };
    const main = cameraMatrix(center, zoom, width);
    // A row of dots 2 m apart, near the center.
    const lonLat = Float64Array.from({ length: 40 }, (_, i) =>
      i % 2 ? 49.0031 + i * 1e-6 : 8.424 + i * 1.5e-5,
    );
    const converted = pointRuns([{ lonLat, rgb: RADAR }]);
    const [ox, oy] = converted.origin;
    const matrix = matrixAt(main, ox, oy, new Float32Array(16));
    let worst = 0;
    for (let i = 0; i < lonLat.length / 2; i++) {
      const x = mercatorX(lonLat[2 * i]);
      const y = mercatorY(lonLat[2 * i + 1]);
      const exact = main[0] * x + main[4] * y + main[12];
      const px = (clip: number) => Math.abs(clip - exact) * (width / 2);
      expect(
        px(clipX(matrix, converted.positions[2 * i], converted.positions[2 * i + 1])),
      ).toBeLessThan(0.01);
      worst = Math.max(worst, px(clipX(main, x, y)));
    }
    expect(worst).toBeGreaterThan(2);
  });
});

describe('PointsLayer', () => {
  let gl: FakeGL;
  let map: StubMap;
  let errors: string[];
  let layer: PointsLayer;
  const main = cameraMatrix({ x: mercatorX(KARLSRUHE.lon), y: mercatorY(KARLSRUHE.lat) }, 16);
  const render = () => layer.render(asWebGL(gl), renderArgs(main));
  const uploads = () => gl.argsOf('bufferData').length;
  const sets = () => [
    { lonLat: new Float64Array([8.42, 49.0, 8.43, 49.01]), rgb: RADAR },
    { lonLat: new Float64Array([8.44, 49.02]), rgb: LIDAR },
  ];

  beforeEach(() => {
    gl = new FakeGL();
    map = new StubMap();
    // The drawing buffer at the device's pixel ratio, as MapLibre sizes it on a small canvas.
    gl.drawingBufferWidth = 1000 * map.pixelRatio;
    errors = [];
    layer = new PointsLayer((message) => errors.push(message));
  });

  it('is MapLibre’s custom layer of the frame’s points, drawn flat', () => {
    expect(layer.id).toBe('neat-frame-points');
    expect(layer.type).toBe('custom');
    expect(layer.renderingMode).toBe('2d');
  });

  it('draws each set once, in its color, in one buffer uploaded once per update', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    render();
    expect(uploads()).toBe(1);
    expect(gl.draws.map(({ mode, first, count }) => [mode, first, count])).toEqual([
      [gl.POINTS, 0, 2],
      [gl.POINTS, 2, 1],
      [gl.POINTS, 0, 2],
      [gl.POINTS, 2, 1],
    ]);
    expect(gl.draws.slice(0, 2).map((draw) => draw.uniforms['u_color'])).toEqual([
      [...RADAR],
      [...LIDAR],
    ]);
    layer.setPoints(sets());
    render();
    expect(uploads()).toBe(2);
    expect(gl.errors).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('uploads an update of as many points from the memory of the last, allocating none', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    layer.setPoints(sets());
    render();
    const [first, second] = gl.uploadedFrom;
    expect(second).toBe(first);
    // Only the update's own vertices: 3 points of 2 floats.
    expect(gl.argsOf('bufferData').map(([, data]) => (data as Float32Array).length)).toEqual([
      6, 6,
    ]);
    expect(gl.draws).toHaveLength(4);
    expect(gl.errors).toEqual([]);
  });

  it('asks the map to draw again for new points, once it is on one', () => {
    layer.setPoints(sets());
    expect(map.repaints).toBe(0);
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    expect(map.repaints).toBe(1);
  });

  it('draws points given before it was added', () => {
    layer.setPoints(sets());
    layer.onAdd(map, asWebGL(gl));
    render();
    expect(gl.draws).toHaveLength(2);
  });

  it('draws round dots of 2.5 CSS px at the device’s pixel ratio, the matrix at the origin', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    const [draw] = gl.draws;
    expect(POINT_SIZE).toBe(5);
    expect(draw.uniforms['u_size']).toEqual([5 * 2]);
    const [ox, oy] = pointRuns(sets()).origin;
    expect(draw.uniforms['u_matrix']).toEqual(
      Array.from(matrixAt(main, ox, oy, new Float32Array(16))),
    );
    // No tilt: every dot is as far from the camera as the center, so none is scaled.
    expect(draw.uniforms['u_center_w']).toEqual([1]);
  });

  it('sizes the dots by the pixel ratio drawn at, below the device’s on a large canvas', () => {
    // 2560 CSS px at the device's 2 would pass MapLibre's largest canvas, 4096 px: it draws at 1.6.
    map.canvas.style.width = '2560px';
    gl.drawingBufferWidth = 4096;
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    expect(gl.draws[0].uniforms['u_size']).toEqual([5 * 1.6]);
  });

  it('draws on the copy of the world nearest the camera', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints([{ lonLat: new Float64Array([179.9, 0]), rgb: RADAR }]);
    map.center = { lng: -179.95, lat: 0 };
    render();
    const [ox, oy] = pointRuns([{ lonLat: new Float64Array([179.9, 0]), rgb: RADAR }]).origin;
    expect(gl.draws[0].uniforms['u_matrix']).toEqual(
      Array.from(matrixAt(main, ox - 1, oy, new Float32Array(16))),
    );
  });

  it('draws nothing, and uploads nothing, for no points or only points that are no numbers', () => {
    layer.onAdd(map, asWebGL(gl));
    render();
    layer.setPoints([{ lonLat: new Float64Array([NaN, 49]), rgb: RADAR }]);
    render();
    layer.setPoints([]);
    render();
    expect(gl.draws).toEqual([]);
    expect(uploads()).toBe(0);
    layer.setPoints(sets());
    render();
    layer.setPoints([]);
    render();
    expect(gl.draws).toHaveLength(2);
    expect(gl.errors).toEqual([]);
  });

  it('leaves the vertex attribute it used switched off, and touches no state in onAdd', () => {
    layer.onAdd(map, asWebGL(gl));
    const touched = ['bindBuffer', 'useProgram', 'enableVertexAttribArray', 'bufferData'];
    expect(gl.calls.some((call) => touched.includes(call.name))).toBe(false);
    layer.setPoints(sets());
    render();
    expect(gl.calls.at(-1)).toEqual({ name: 'disableVertexAttribArray', args: [0] });
  });

  it('builds its program and buffer anew when added after the context was lost and restored', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    // MapLibre removes the style's layers on a lost context, and adds them to the restored one.
    gl.lose();
    expect(() => layer.onRemove(map, asWebGL(gl))).not.toThrow();
    expect(() => render()).not.toThrow();
    gl.restore();
    layer.onAdd(map, asWebGL(gl));
    render();
    expect(gl.argsOf('createProgram')).toHaveLength(2);
    expect(gl.argsOf('createBuffer')).toHaveLength(2);
    expect(uploads()).toBe(2);
    expect(gl.draws).toHaveLength(4);
    expect(gl.errors).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('rebuilds where it is added to a restored context without having been removed', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    gl.lose();
    gl.restore();
    layer.onAdd(map, asWebGL(gl));
    render();
    expect(gl.argsOf('createProgram')).toHaveLength(2);
    expect(gl.draws).toHaveLength(4);
    expect(gl.errors).toEqual([]);
  });

  it('keeps its program and buffer when added again to the same context, uploading nothing', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    // A style built anew without a lost context: MapLibre drops the layer without removing it.
    layer.onAdd(map, asWebGL(gl));
    render();
    expect(gl.argsOf('createProgram')).toHaveLength(1);
    expect(uploads()).toBe(1);
    expect(gl.draws).toHaveLength(4);
  });

  it('frees its program and buffer when removed', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    render();
    layer.onRemove(map, asWebGL(gl));
    expect(gl.argsOf('deleteProgram')).toHaveLength(1);
    expect(gl.argsOf('deleteBuffer')).toHaveLength(1);
    layer.setPoints(sets());
    expect(map.repaints).toBe(1);
    expect(gl.errors).toEqual([]);
  });

  it('says that it cannot draw where its shaders do not compile, and draws nothing', () => {
    gl.compileFails = 'ERROR: 0:1: bad';
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    expect(() => render()).not.toThrow();
    expect(gl.draws).toEqual([]);
    expect(errors).toEqual(['The map’s points cannot be drawn: ERROR: 0:1: bad']);
  });

  it('builds nothing, and says nothing, while added to a lost context', () => {
    gl.lose();
    layer.onAdd(map, asWebGL(gl));
    layer.setPoints(sets());
    expect(() => render()).not.toThrow();
    expect(errors).toEqual([]);
  });
  describe('on the terrain', () => {
    /** The tile of z 15 that holds Karlsruhe. */
    const tile = {
      x: Math.floor(mercatorX(KARLSRUHE.lon) * 2 ** 15),
      y: Math.floor(mercatorY(KARLSRUHE.lat) * 2 ** 15),
      z: 15,
      wrap: 0,
    };
    /** The share of a viewport with the layer's margin that the tile takes, at `zoom` and `z`. */
    const inMargin = (width: number, z = tile.z) => {
      const size = (POINT_SIZE * width) / (512 * 2 ** (map.zoom - z));
      return width / (width + 2 * (Math.ceil(size / 2) + 1));
    };
    const drape = (over: Partial<typeof tile> = {}, width = 2048) =>
      layer.renderToTerrainTile(asWebGL(gl), terrainInput({ ...tile, ...over }, width));

    it('draws each set into a terrain tile, in the tile’s matrix at the origin', () => {
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(sets());
      drape();
      expect(gl.draws.map(({ mode, first, count }) => [mode, first, count])).toEqual([
        [gl.POINTS, 0, 2],
        [gl.POINTS, 2, 1],
      ]);
      expect(gl.draws.map((draw) => draw.uniforms['u_color'])).toEqual([[...RADAR], [...LIDAR]]);
      const [ox, oy] = pointRuns(sets()).origin;
      expect(gl.draws[0].uniforms['u_matrix']).toEqual(
        Array.from(tileMatrix(tile, ox, oy, new Float32Array(16), inMargin(2048))),
      );
      // The tile has no perspective: no dot is scaled by its distance.
      expect(gl.draws[0].uniforms['u_center_w']).toEqual([1]);
      expect(gl.errors).toEqual([]);
    });

    it('sizes the dots from the screen’s pixels to the tile’s at the map’s zoom', () => {
      map.zoom = 16.5;
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(sets());
      drape({}, 2048);
      // On the screen 5 CSS px at the pixel ratio of 2: 10 device px. The tile of z 15 is
      // 512 × 2^1.5 CSS px across at zoom 16.5, 2 device px each, over 2048 px of its own.
      const screen = POINT_SIZE * map.pixelRatio;
      const tileOnScreen = 512 * 2 ** (16.5 - 15) * map.pixelRatio;
      const [size] = gl.draws[0].uniforms['u_size'];
      expect(size).toBeCloseTo((screen * 2048) / tileOnScreen, 9);
      expect(size).toBeCloseTo(10 * 0.70710678, 6);
      // A device's pixel ratio is the screen's alone: the dot covers as much ground at any.
      map.canvas.style.width = '2000px';
      gl.draws.length = 0;
      drape({}, 2048);
      expect(gl.draws[0].uniforms['u_size'][0]).toBeCloseTo(size, 9);
    });

    it('draws into a viewport with a margin, so a dot just outside the tile still shows its part', () => {
      map.zoom = 16.5;
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(sets());
      drape({}, 2048);
      const [size] = gl.draws[0].uniforms['u_size'];
      const margin = Math.ceil(size / 2) + 1;
      expect(margin).toBe(5);
      expect(gl.argsOf('viewport')).toEqual([
        [-margin, -margin, 2048 + 2 * margin, 2048 + 2 * margin],
      ]);
      // The viewport keeps the tile's pixel scale: the tile's corners land on its framebuffer's.
      const span = 2048 + 2 * margin;
      const matrix = gl.draws[0].uniforms['u_matrix'];
      const [ox, oy] = pointRuns(sets()).origin;
      const pixel = (x: number, y: number) => [
        -margin + ((matrix[0] * (x - ox) + matrix[12] + 1) / 2) * span,
        -margin + ((matrix[5] * (y - oy) + matrix[13] + 1) / 2) * span,
      ];
      const size15 = 1 / 2 ** 15;
      const [west, north] = [tile.x * size15, tile.y * size15];
      const [swX, swY] = pixel(west, north + size15);
      const [neX, neY] = pixel(west + size15, north);
      expect(swX).toBeCloseTo(0, 2);
      expect(swY).toBeCloseTo(0, 2);
      expect(neX).toBeCloseTo(2048, 2);
      expect(neY).toBeCloseTo(2048, 2);
      // A dot whose center lies half its size west of the tile is inside the clip volume: drawn.
      const outside = west - (size / 2) * (size15 / 2048);
      const clipX = matrix[0] * (outside - ox) + matrix[12];
      expect(clipX).toBeGreaterThan(-1);
      expect(clipX).toBeLessThan(-2048 / span);
    });

    it('draws on the tile’s copy of the world, whichever the camera is on', () => {
      const across = [{ lonLat: new Float64Array([179.9, 0]), rgb: RADAR }];
      const [ox, oy] = pointRuns(across).origin;
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(across);
      map.center = { lng: 0, lat: 0 };
      const east = { x: 0, y: 0, z: 0, wrap: 1 };
      drape(east);
      expect(gl.draws[0].uniforms['u_matrix']).toEqual(
        Array.from(tileMatrix(east, ox + 1, oy, new Float32Array(16), inMargin(2048, 0))),
      );
    });

    it('uploads an update once, for the screen and the tiles both', () => {
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(sets());
      drape();
      drape({ x: tile.x + 1 });
      render();
      expect(uploads()).toBe(1);
      expect(gl.draws).toHaveLength(6);
      expect(gl.errors).toEqual([]);
    });

    it('draws nothing into a tile for no points, nor before it is added', () => {
      layer.setPoints(sets());
      drape();
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints([]);
      drape();
      expect(gl.draws).toEqual([]);
      expect(gl.errors).toEqual([]);
    });

    it('changes its revision with every update, before it asks the map to draw again', () => {
      const seen: number[] = [];
      map.triggerRepaint = () => seen.push(layer.terrainTileRevision);
      const first = layer.terrainTileRevision;
      layer.setPoints(sets());
      expect(layer.terrainTileRevision).toBe(first + 1);
      layer.onAdd(map, asWebGL(gl));
      layer.setPoints(sets());
      layer.setPoints([]);
      expect(seen).toEqual([first + 2, first + 3]);
    });
  });
});
