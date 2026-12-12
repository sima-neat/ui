/*
 * The frame's points, drawn by a MapLibre custom layer straight from their arrays: no GeoJSON, no
 * worker, no tiles, which cost a live frame of many points its round trip to MapLibre's worker on
 * every update. Each update converts the positions once to Web Mercator relative to an origin near
 * the data, as 32-bit floats in an array kept across updates; the next frame uploads them in one
 * buffer and draws each set of points with one call, in its label's color. The camera's matrix is
 * moved to the origin in 64-bit floats on the CPU, so a dot keeps its place at zoom 18, where a
 * whole Mercator coordinate in 32 bits lands pixels off. The dots look as MapLibre's circle layer
 * drew them: round, 2.5 CSS px in radius at the pixel ratio it draws at, the edge fading over the
 * outer device pixel, and scaled with the map under a tilt.
 *
 * All of its WebGL is here, called only where MapLibre lets a custom layer call it: `onAdd` builds
 * the program (and changes no state MapLibre tracks), `render` binds, uploads and draws, `onRemove`
 * frees. Outside Angular: the engine owns it and MapLibre calls it.
 */
import type { NeatRgb } from '@sima-palette/ui';
import type { CustomLayerInterface, CustomRenderMethodInput } from 'maplibre-gl';

import { POINT_RADIUS } from './data-layers';
import { mercatorX, mercatorY, nearestLongitude } from './mercator';

/** The custom layer's id in the map's style. */
export const POINTS_LAYER = 'neat-frame-points';

/** A dot's size across, CSS px. */
export const POINT_SIZE = 2 * POINT_RADIUS;

/** A set of points as the layer draws it: its positions and its label's color. */
export interface MapPointSet {
  /** Longitude, latitude pairs in degrees. */
  readonly lonLat: Float64Array;
  /** Its label's color, sRGB from 0 to 1. */
  readonly rgb: NeatRgb;
}

/** What the layer reads of the map it is on, as MapLibre's map has it. */
export interface PointsMap {
  triggerRepaint(): void;
  getCenter(): { readonly lng: number; readonly lat: number };
  getCanvas(): HTMLCanvasElement;
}

/** A set's run of vertices in the buffer. */
export interface PointRun {
  readonly first: number;
  readonly count: number;
  readonly rgb: NeatRgb;
}

/** The sets converted: Mercator positions relative to `origin`, each set a run of them. */
export interface PointRuns {
  /** The first finite position, in Mercator: 0 to 1 from the world's north-west corner. */
  readonly origin: readonly [x: number, y: number];
  /** x, y pairs, relative to the origin. */
  readonly positions: Float32Array;
  /** The sets with a finite position, in order. */
  readonly runs: readonly PointRun[];
}

/**
 * The positions' memory, kept across updates: a live frame of as many points as the last is written
 * into the same array, so an update allocates none. It grows to twice what an update needs where it
 * holds too few, and never shrinks.
 */
export class PositionStore {
  private array = new Float32Array(0);

  /** Its first `length` floats, as a view; what they held before is overwritten by the caller. */
  take(length: number): Float32Array {
    if (this.array.length < length) this.array = new Float32Array(2 * length);
    return this.array.subarray(0, length);
  }
}

const finitePair = (lon: number, lat: number): boolean =>
  Number.isFinite(lon) && Number.isFinite(lat);

/**
 * `sets` relative to their first finite position, written into `store`: a position that is no
 * finite number is left out, and a set left with none is no run. Each longitude is taken on the
 * origin's side of the antimeridian, so a set across it stays together.
 */
export function pointRuns(
  sets: readonly MapPointSet[],
  store: PositionStore = new PositionStore(),
): PointRuns {
  let count = 0;
  let origin: [number, number] | null = null;
  for (const { lonLat } of sets) {
    for (let i = 0; i + 1 < lonLat.length; i += 2) {
      if (!finitePair(lonLat[i], lonLat[i + 1])) continue;
      origin ??= [lonLat[i], lonLat[i + 1]];
      count++;
    }
  }
  const positions = store.take(2 * count);
  const runs: PointRun[] = [];
  if (!origin) return { origin: [0, 0], positions, runs };
  const [originLon, originLat] = origin;
  const ox = mercatorX(originLon);
  const oy = mercatorY(originLat);
  let at = 0;
  for (const { lonLat, rgb } of sets) {
    const first = at;
    for (let i = 0; i + 1 < lonLat.length; i += 2) {
      const lon = lonLat[i];
      const lat = lonLat[i + 1];
      if (!finitePair(lon, lat)) continue;
      positions[2 * at] = mercatorX(nearestLongitude(lon, originLon)) - ox;
      positions[2 * at + 1] = mercatorY(lat) - oy;
      at++;
    }
    if (at > first) runs.push({ first, count: at - first, rgb });
  }
  return { origin: [ox, oy], positions, runs };
}

/**
 * `matrix` (column-major) moved to `x`, `y`, computed in 64 bits and given in 32: it takes a
 * position relative to `x`, `y` where `matrix` takes it whole. Written into `out`.
 */
export function matrixAt(
  matrix: ArrayLike<number>,
  x: number,
  y: number,
  out: Float32Array,
): Float32Array {
  for (let i = 0; i < 12; i++) out[i] = matrix[i];
  for (let row = 0; row < 4; row++) {
    out[12 + row] = matrix[row] * x + matrix[4 + row] * y + matrix[12 + row];
  }
  return out;
}

/**
 * The Mercator x `x` on the copy of the world nearest `centerX`, the x of the map's center: `x`
 * plus the whole worlds that bring it within half a world of it. A layer that draws relative to an
 * origin moves the camera's matrix to the origin's copy nearest the center, so what it draws shows
 * where the camera looks, across the antimeridian too.
 */
export const nearestWorldCopy = (x: number, centerX: number): number => x + Math.round(centerX - x);

/**
 * The device px per CSS px the map draws at: the device's pixel ratio, unless MapLibre lowered it
 * to keep a large canvas within its largest size (`maxCanvasSize`), as its own layers then draw.
 * Read from the drawing buffer and the canvas's CSS width, which MapLibre sets on the canvas, so
 * reading it lays nothing out.
 */
const drawnPixelRatio = (gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): number =>
  gl.drawingBufferWidth / parseFloat(canvas.style.width);

/** The position's place in the vertex: attribute 0. */
const POSITION = 0;

const VERTEX = `#version 300 es
layout(location = 0) in vec2 a_pos;
uniform mat4 u_matrix;
uniform float u_size;
uniform float u_center_w;
out float v_edge;
void main() {
  gl_Position = u_matrix * vec4(a_pos, 0.0, 1.0);
  // Scaled with the map as MapLibre's circles are: by how far the dot is against the center.
  gl_PointSize = u_size * u_center_w / max(gl_Position.w, 1e-6);
  // One device pixel, in radii: the edge that fades.
  v_edge = 2.0 / max(gl_PointSize, 1e-6);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform vec3 u_color;
in float v_edge;
out vec4 fragColor;
void main() {
  float d = length(gl_PointCoord * 2.0 - 1.0);
  float alpha = 1.0 - smoothstep(1.0 - v_edge, 1.0, d);
  if (alpha <= 0.0) discard;
  // Premultiplied, as MapLibre blends.
  fragColor = vec4(u_color * alpha, alpha);
}`;

/** The program and where its uniforms are. */
interface Program {
  readonly handle: WebGLProgram;
  readonly matrix: WebGLUniformLocation | null;
  readonly size: WebGLUniformLocation | null;
  readonly centerW: WebGLUniformLocation | null;
  readonly color: WebGLUniformLocation | null;
}

const NO_POINTS: PointRuns = { origin: [0, 0], positions: new Float32Array(0), runs: [] };

export class PointsLayer implements CustomLayerInterface {
  readonly id = POINTS_LAYER;
  readonly type = 'custom';
  readonly renderingMode = '2d';

  private map: PointsMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: Program | null = null;
  private buffer: WebGLBuffer | null = null;
  private points = NO_POINTS;
  /** The memory `points` are written into, kept across updates. */
  private readonly store = new PositionStore();
  /** Whether the buffer holds `points`. */
  private uploaded = false;
  private readonly matrix = new Float32Array(16);

  /** `onError` is told when the program cannot be built, other than for a lost context. */
  constructor(private readonly onError: (message: string) => void) {}

  /** Takes the sets to draw, converted now and uploaded with the next frame, which it asks for. */
  setPoints(sets: readonly MapPointSet[]): void {
    this.points = pointRuns(sets, this.store);
    this.uploaded = false;
    this.map?.triggerRepaint();
  }

  /**
   * Added to the map's style: builds the program, unless it holds one of this context still (a
   * style built anew without a lost context, which drops the layer without removing it), and drops
   * a buffer of a lost one, so the points are uploaded again.
   */
  onAdd(map: PointsMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    if (this.gl === gl && this.program && gl.isProgram(this.program.handle)) return;
    this.gl = gl;
    this.program = null;
    this.buffer = null;
    this.uploaded = false;
    this.program = this.build(gl);
  }

  /** Removed from the map's style (as MapLibre does on a lost context): frees what it built. */
  onRemove(_map: PointsMap, gl: WebGL2RenderingContext): void {
    if (!gl.isContextLost()) {
      if (this.program) gl.deleteProgram(this.program.handle);
      if (this.buffer) gl.deleteBuffer(this.buffer);
    }
    this.map = null;
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.uploaded = false;
  }

  /** Draws the sets, uploading them first where they are new. */
  render(gl: WebGL2RenderingContext, args: CustomRenderMethodInput): void {
    const { program, map, points } = this;
    if (!program || !map || points.runs.length === 0) return;
    this.buffer ??= gl.createBuffer();
    if (!this.buffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (!this.uploaded) {
      gl.bufferData(gl.ARRAY_BUFFER, points.positions, gl.DYNAMIC_DRAW);
      this.uploaded = true;
    }
    gl.useProgram(program.handle);
    gl.enableVertexAttribArray(POSITION);
    gl.vertexAttribPointer(POSITION, 2, gl.FLOAT, false, 0, 0);

    const main = args.defaultProjectionData.mainMatrix;
    const center = map.getCenter();
    const cx = mercatorX(center.lng);
    const cy = mercatorY(center.lat);
    const [ox, oy] = points.origin;
    gl.uniformMatrix4fv(
      program.matrix,
      false,
      matrixAt(main, nearestWorldCopy(ox, cx), oy, this.matrix),
    );
    gl.uniform1f(program.size, POINT_SIZE * drawnPixelRatio(gl, map.getCanvas()));
    gl.uniform1f(program.centerW, main[3] * cx + main[7] * cy + main[15]);
    for (const { first, count, rgb } of points.runs) {
      gl.uniform3f(program.color, rgb[0], rgb[1], rgb[2]);
      gl.drawArrays(gl.POINTS, first, count);
    }
    gl.disableVertexAttribArray(POSITION);
  }

  /** The program, or null where it cannot be built: said, unless the context is lost. */
  private build(gl: WebGL2RenderingContext): Program | null {
    const vertex = this.shader(gl, gl.VERTEX_SHADER, VERTEX);
    const fragment = vertex && this.shader(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const handle = fragment && gl.createProgram();
    if (!vertex || !fragment || !handle) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return null;
    }
    gl.attachShader(handle, vertex);
    gl.attachShader(handle, fragment);
    gl.linkProgram(handle);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
      this.fail(gl, gl.getProgramInfoLog(handle));
      gl.deleteProgram(handle);
      return null;
    }
    return {
      handle,
      matrix: gl.getUniformLocation(handle, 'u_matrix'),
      size: gl.getUniformLocation(handle, 'u_size'),
      centerW: gl.getUniformLocation(handle, 'u_center_w'),
      color: gl.getUniformLocation(handle, 'u_color'),
    };
  }

  private shader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    this.fail(gl, gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }

  private fail(gl: WebGL2RenderingContext, log: string | null): void {
    if (!gl.isContextLost()) this.onError(`The map’s points cannot be drawn: ${log ?? ''}`);
  }
}
