/*
 * jsdom has no WebGL, so the custom layers' specs stand in a WebGL2 context that records every call
 * and keeps what a draw reads: the program in use, its uniforms' values, the vertex array bound,
 * each of its attributes' buffer, layout and divisor, and the bytes each buffer holds. It fails
 * where WebGL does, as errors a spec reads (`errors`) rather than throws, since WebGL raises none:
 * an object of a lost context, or deleted, used; a draw without a linked program or that reads past
 * the end of a buffer. While the context is lost (`lose`) every call does nothing and the `create`
 * calls give null, as WebGL's do; once restored (`restore`) the objects made before stay invalid,
 * as WebGL invalidates them. With it, a stand-in map, a camera for a layer to render with and a
 * terrain tile to draw into.
 */

import type { CustomRenderMethodInput, CustomTerrainRenderInput } from 'maplibre-gl';

import type { LayerMap } from './layer-map';
import type { TerrainTile } from './terrain-tile';

/** The specs' place: Karlsruhe, where the points' specs started. */
export const KARLSRUHE = { lon: 8.424319, lat: 49.003269 };

/** A column-major matrix that maps Mercator to clip space around `center`, north up, no tilt. */
export function cameraMatrix(
  center: { x: number; y: number },
  zoom: number,
  width = 1000,
): Float64Array {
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
export const renderArgs = (mainMatrix: Float64Array): CustomRenderMethodInput =>
  ({ defaultProjectionData: { mainMatrix } }) as unknown as CustomRenderMethodInput;

/** What the layer draws a terrain tile with, as MapLibre gives it: the tile, its framebuffer square. */
export const terrainInput = (
  { x, y, z, wrap }: TerrainTile,
  width: number,
): CustomTerrainRenderInput => ({
  tileID: { canonical: { x, y, z }, wrap },
  width,
  height: width,
});

/**
 * A stand-in map for a custom layer: its center and zoom, its canvas 1000 CSS px wide as MapLibre
 * sizes it, the device's pixel ratio, and the repaints asked of it.
 */
export class StubMap implements LayerMap {
  center = { lng: KARLSRUHE.lon, lat: KARLSRUHE.lat };
  readonly canvas = document.createElement('canvas');
  zoom = 18;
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
  getZoom(): number {
    return this.zoom;
  }
  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}

/** A WebGL object the fake made: its kind, its context's generation and its state. */
interface FakeObject {
  readonly kind: 'shader' | 'program' | 'buffer' | 'vertex array';
  readonly generation: number;
  deleted: boolean;
  /** A shader's source, a program's link status, a buffer's bytes. */
  source?: string;
  linked?: boolean;
  bytes?: number;
}

/** A uniform's place in a program. */
interface FakeLocation {
  readonly program: FakeObject;
  readonly name: string;
}

/**
 * One draw, with what it read: the mode, the range of vertices, the instances (1 for a draw that
 * is not instanced), the program's uniforms and the vertex array bound.
 */
export interface FakeDraw {
  readonly mode: number;
  readonly first: number;
  readonly count: number;
  readonly instances: number;
  readonly uniforms: Readonly<Record<string, readonly number[]>>;
  readonly vertexArray: object | null;
  /** Each enabled attribute's byte offset into its buffer, by its index. */
  readonly offsets: Readonly<Record<number, number>>;
}

/** What an attribute reads: its buffer, whether it is enabled, its layout and its divisor. */
interface FakeAttribute {
  buffer: FakeObject | null;
  on: boolean;
  size: number;
  stride: number;
  offset: number;
  divisor: number;
}

export class FakeGL {
  readonly VERTEX_SHADER = 0x8b31;
  readonly FRAGMENT_SHADER = 0x8b30;
  readonly COMPILE_STATUS = 0x8b81;
  readonly LINK_STATUS = 0x8b82;
  readonly ARRAY_BUFFER = 0x8892;
  readonly STATIC_DRAW = 0x88e4;
  readonly DYNAMIC_DRAW = 0x88e8;
  readonly STREAM_DRAW = 0x88e0;
  readonly FLOAT = 0x1406;
  readonly POINTS = 0x0000;
  readonly TRIANGLES = 0x0004;
  readonly TRIANGLE_STRIP = 0x0005;

  /** Every call, in order, with its arguments (typed arrays copied). */
  readonly calls: { name: string; args: unknown[] }[] = [];
  /** What WebGL would have raised, as messages. */
  readonly errors: string[] = [];
  /** Every draw, with the uniforms it read. */
  readonly draws: FakeDraw[] = [];
  /** The memory each `bufferData` read from, so a spec sees an array reused. */
  readonly uploadedFrom: ArrayBufferLike[] = [];
  /** A compile log to fail every compile with; null compiles every shader. */
  compileFails: string | null = null;
  /** The drawing buffer's width, device px: WebGL's default canvas's until a spec sizes it. */
  drawingBufferWidth = 300;
  /** The drawing buffer's height, device px: WebGL's default canvas's until a spec sizes it. */
  drawingBufferHeight = 150;

  private lost = false;
  private generation = 0;
  private program: FakeObject | null = null;
  private arrayBuffer: FakeObject | null = null;
  /** The vertex array bound; null is the default one. */
  private vertexArray: FakeObject | null = null;
  /** Each vertex array's attributes, by their index; the default one's under null. */
  private readonly arrays = new Map<FakeObject | null, Map<number, FakeAttribute>>();
  /** Each program's uniforms' values, by name. */
  private readonly uniforms = new Map<FakeObject, Record<string, number[]>>();

  /** Loses the context, as a GPU reset or a tab in the background on some GPUs does. */
  lose(): void {
    this.lost = true;
    this.program = null;
    this.arrayBuffer = null;
    this.vertexArray = null;
    this.arrays.clear();
  }

  /** Restores it: what was made before stays invalid. */
  restore(): void {
    this.lost = false;
    this.generation++;
  }

  /** The arguments of each call named `name`. */
  argsOf(name: string): unknown[][] {
    return this.calls.filter((call) => call.name === name).map((call) => call.args);
  }

  isContextLost(): boolean {
    return this.lost;
  }

  createShader(type: number): FakeObject | null {
    return this.make('createShader', [type], 'shader');
  }
  shaderSource(shader: FakeObject, source: string): void {
    if (this.use('shaderSource', [shader, source], shader)) shader.source = source;
  }
  compileShader(shader: FakeObject): void {
    this.use('compileShader', [shader], shader);
  }
  getShaderParameter(shader: FakeObject, name: number): boolean | null {
    if (!this.use('getShaderParameter', [shader, name], shader)) return null;
    return this.compileFails === null;
  }
  getShaderInfoLog(shader: FakeObject): string | null {
    if (!this.use('getShaderInfoLog', [shader], shader)) return null;
    return this.compileFails ?? '';
  }
  deleteShader(shader: FakeObject | null): void {
    this.remove('deleteShader', shader);
  }
  createProgram(): FakeObject | null {
    return this.make('createProgram', [], 'program');
  }
  attachShader(program: FakeObject, shader: FakeObject): void {
    this.use('attachShader', [program, shader], program, shader);
  }
  linkProgram(program: FakeObject): void {
    if (this.use('linkProgram', [program], program)) program.linked = this.compileFails === null;
  }
  getProgramParameter(program: FakeObject, name: number): boolean | null {
    if (!this.use('getProgramParameter', [program, name], program)) return null;
    return program.linked === true;
  }
  getProgramInfoLog(program: FakeObject): string | null {
    if (!this.use('getProgramInfoLog', [program], program)) return null;
    return program.linked ? '' : 'not linked';
  }
  isProgram(program: FakeObject | null): boolean {
    this.calls.push({ name: 'isProgram', args: [program] });
    return !this.lost && program !== null && this.valid(program) && program.kind === 'program';
  }
  deleteProgram(program: FakeObject | null): void {
    this.remove('deleteProgram', program);
    if (program === this.program) this.program = null;
  }
  getUniformLocation(program: FakeObject, name: string): FakeLocation | null {
    if (!this.use('getUniformLocation', [program, name], program)) return null;
    return { program, name };
  }
  useProgram(program: FakeObject | null): void {
    if (!this.use('useProgram', [program], program)) return;
    if (program && !program.linked) this.errors.push('useProgram: the program is not linked');
    this.program = program;
  }
  createBuffer(): FakeObject | null {
    return this.make('createBuffer', [], 'buffer');
  }
  bindBuffer(target: number, buffer: FakeObject | null): void {
    if (this.use('bindBuffer', [target, buffer], buffer)) this.arrayBuffer = buffer;
  }
  bufferData(target: number, data: Float32Array, usage: number): void {
    if (!this.use('bufferData', [target, data.slice(), usage])) return;
    this.uploadedFrom.push(data.buffer);
    if (!this.arrayBuffer) {
      this.errors.push('bufferData: no buffer is bound');
      return;
    }
    this.arrayBuffer.bytes = data.byteLength;
  }
  deleteBuffer(buffer: FakeObject | null): void {
    this.remove('deleteBuffer', buffer);
  }
  createVertexArray(): FakeObject | null {
    return this.make('createVertexArray', [], 'vertex array');
  }
  bindVertexArray(array: FakeObject | null): void {
    if (this.use('bindVertexArray', [array], array)) this.vertexArray = array;
  }
  deleteVertexArray(array: FakeObject | null): void {
    this.remove('deleteVertexArray', array);
  }
  vertexAttribDivisor(index: number, divisor: number): void {
    if (this.use('vertexAttribDivisor', [index, divisor])) this.attribute(index).divisor = divisor;
  }
  enableVertexAttribArray(index: number): void {
    if (this.use('enableVertexAttribArray', [index])) this.attribute(index).on = true;
  }
  disableVertexAttribArray(index: number): void {
    if (this.use('disableVertexAttribArray', [index])) this.attribute(index).on = false;
  }
  vertexAttribPointer(
    index: number,
    size: number,
    type: number,
    normalized: boolean,
    stride: number,
    offset: number,
  ): void {
    if (!this.use('vertexAttribPointer', [index, size, type, normalized, stride, offset])) return;
    if (!this.arrayBuffer) this.errors.push('vertexAttribPointer: no buffer is bound');
    Object.assign(this.attribute(index), { buffer: this.arrayBuffer, size, stride, offset });
  }
  uniform2f(location: FakeLocation | null, x: number, y: number): void {
    this.uniform('uniform2f', location, [x, y]);
  }
  uniform1f(location: FakeLocation | null, x: number): void {
    this.uniform('uniform1f', location, [x]);
  }
  uniform3f(location: FakeLocation | null, x: number, y: number, z: number): void {
    this.uniform('uniform3f', location, [x, y, z]);
  }
  uniformMatrix4fv(location: FakeLocation | null, transpose: boolean, value: Float32Array): void {
    if (transpose) this.errors.push('uniformMatrix4fv: WebGL takes no transposed matrix');
    this.uniform('uniformMatrix4fv', location, Array.from(value));
  }
  drawArrays(mode: number, first: number, count: number): void {
    if (this.use('drawArrays', [mode, first, count]))
      this.draw('drawArrays', mode, first, count, 1);
  }
  viewport(x: number, y: number, width: number, height: number): void {
    this.use('viewport', [x, y, width, height]);
  }
  drawArraysInstanced(mode: number, first: number, count: number, instances: number): void {
    if (!this.use('drawArraysInstanced', [mode, first, count, instances])) return;
    this.draw('drawArraysInstanced', mode, first, count, instances);
  }

  /**
   * A draw, if it can be made: a linked program in use, an enabled attribute, and every enabled
   * attribute's reads inside its buffer, a vertex for one without a divisor and an instance for
   * one with.
   */
  private draw(name: string, mode: number, first: number, count: number, instances: number): void {
    const program = this.program;
    if (!program?.linked) {
      this.errors.push(`${name}: no linked program`);
      return;
    }
    const enabled = [...this.attributesOf(this.vertexArray)].filter(([, held]) => held.on);
    if (enabled.length === 0) {
      this.errors.push(`${name}: no attribute is enabled`);
      return;
    }
    const offsets: Record<number, number> = {};
    for (const [index, held] of enabled) {
      const bytes = held.buffer && this.valid(held.buffer) && held.buffer.bytes;
      const stride = held.stride || held.size * 4;
      const last = held.divisor === 0 ? first + count - 1 : instances - 1;
      if (!bytes || held.offset + last * stride + held.size * 4 > bytes) {
        this.errors.push(`${name}: attribute ${index} reads past its buffer`);
        return;
      }
      offsets[index] = held.offset;
    }
    const uniforms = this.uniforms.get(program) ?? {};
    this.draws.push({
      mode,
      first,
      count,
      instances,
      uniforms: structuredClone(uniforms),
      vertexArray: this.vertexArray,
      offsets,
    });
  }

  private attributesOf(array: FakeObject | null): Map<number, FakeAttribute> {
    const held = this.arrays.get(array) ?? new Map<number, FakeAttribute>();
    this.arrays.set(array, held);
    return held;
  }

  private attribute(index: number): FakeAttribute {
    const attributes = this.attributesOf(this.vertexArray);
    const held = attributes.get(index) ?? {
      buffer: null,
      on: false,
      size: 2,
      stride: 0,
      offset: 0,
      divisor: 0,
    };
    attributes.set(index, held);
    return held;
  }

  private uniform(name: string, location: FakeLocation | null, value: number[]): void {
    if (!this.use(name, [location, value])) return;
    if (location === null) return;
    if (location.program !== this.program) {
      this.errors.push(`${name}: the location is not the program's in use`);
      return;
    }
    const values = this.uniforms.get(location.program) ?? {};
    values[location.name] = value;
    this.uniforms.set(location.program, values);
  }

  /** Whether `object` is of this context's generation and not deleted. */
  private valid(object: FakeObject): boolean {
    return object.generation === this.generation && !object.deleted;
  }

  private make(name: string, args: unknown[], kind: FakeObject['kind']): FakeObject | null {
    this.calls.push({ name, args });
    if (this.lost) return null;
    return { kind, generation: this.generation, deleted: false };
  }

  /**
   * Records a call, and whether it does anything: nothing while the context is lost, and an error
   * for an object that is invalid.
   */
  private use(name: string, args: unknown[], ...objects: (FakeObject | null)[]): boolean {
    this.calls.push({ name, args });
    if (this.lost) return false;
    for (const object of objects) {
      if (object && !this.valid(object)) {
        this.errors.push(`${name}: the ${object.kind} is deleted or of a lost context`);
        return false;
      }
    }
    return true;
  }

  /** Deletes `object`; deleting one twice does nothing, as in WebGL. */
  private remove(name: string, object: FakeObject | null): void {
    if (object?.deleted && object.generation === this.generation) {
      this.calls.push({ name, args: [object] });
      return;
    }
    if (!this.use(name, [object], object) || !object) return;
    object.deleted = true;
  }
}

/** The fake as the layer takes it. */
export const asWebGL = (gl: FakeGL): WebGL2RenderingContext =>
  gl as unknown as WebGL2RenderingContext;
