import type { CustomRenderMethodInput } from 'maplibre-gl';
import { beforeEach, describe, expect, it } from 'vitest';

import { mercatorX, mercatorY } from './mercator';
import {
  matrixAt,
  nearestWorldCopy,
  POINT_SIZE,
  pointRuns,
  PointsLayer,
  type PointsMap,
  PositionStore,
} from './points-layer';
import { asWebGL, FakeGL } from './webgl.testing';

const KARLSRUHE = { lon: 8.424319, lat: 49.003269 };

/** A column-major matrix that maps Mercator to clip space around `center`, north up, no tilt. */
function cameraMatrix(center: { x: number; y: number }, zoom: number, width = 1000): Float64Array {
  const world = 512 * 2 ** zoom;
  const sx = (2 * world) / width;
  const sy = (-2 * world) / width;
  const m = new Float64Array(16);
  m[0] = sx;
  m[5] = sy;
  m[10] = 1;
  m[12] = -sx * center.x;
  m[13] = -sy * center.y;
  m[15] = 1;
  return m;
}

/** What the layer renders with: the main matrix, as MapLibre's render arguments hold it. */
const renderArgs = (mainMatrix: Float64Array): CustomRenderMethodInput =>
  ({ defaultProjectionData: { mainMatrix } }) as unknown as CustomRenderMethodInput;

/**
 * A stand-in map: its center, its canvas 1000 CSS px wide as MapLibre sizes it, the device's pixel
 * ratio, and the repaints asked of it.
 */
class StubMap implements PointsMap {
  center = { lng: KARLSRUHE.lon, lat: KARLSRUHE.lat };
  readonly canvas = document.createElement('canvas');
  pixelRatio = 2;
  repaints = 0;
  constructor() {
    this.canvas.style.width = '1000px';
  }
  triggerRepaint(): void {
    this.repaints++;
  }
  getCenter() {
    return this.center;
  }
  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
  getPixelRatio(): number {
    return this.pixelRatio;
  }
}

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

  it('takes an x on the copy of the world nearest the center', () => {
    expect(nearestWorldCopy(0.3, 0.4)).toBe(0.3);
    expect(nearestWorldCopy(0.9997, 0.0001)).toBeCloseTo(-0.0003, 12);
    expect(nearestWorldCopy(0.0001, 0.9997)).toBeCloseTo(1.0001, 12);
    expect(nearestWorldCopy(0.2, 2.1)).toBeCloseTo(2.2, 12);
  });

  it('moves a matrix by an origin in 64 bits, its other columns kept', () => {
    const main = Float64Array.from({ length: 16 }, (_, i) => i + 1);
    const moved = matrixAt(main, 2, 3, new Float32Array(16));
    expect(Array.from(moved.slice(0, 12))).toEqual(Array.from(main.slice(0, 12)));
    expect(Array.from(moved.slice(12))).toEqual([
      1 * 2 + 5 * 3 + 13,
      2 * 2 + 6 * 3 + 14,
      3 * 2 + 7 * 3 + 15,
      4 * 2 + 8 * 3 + 16,
    ]);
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
});
