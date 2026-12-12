/*
 * jsdom has no WebGL, so the custom layers' specs stand in a WebGL2 context that records every call
 * and keeps what a draw reads: the program in use, its uniforms' values, the buffer bound to each
 * attribute and the bytes each buffer holds. It fails where WebGL does, as errors a spec reads
 * (`errors`) rather than throws, since WebGL raises none: an object of a lost context, or deleted,
 * used; a draw without a linked program or past the end of its buffer. While the context is lost
 * (`lose`) every call does nothing and the `create` calls give null, as WebGL's do; once restored
 * (`restore`) the objects made before stay invalid, as WebGL invalidates them.
 */

/** A WebGL object the fake made: its kind, its context's generation and its state. */
interface FakeObject {
  readonly kind: 'shader' | 'program' | 'buffer';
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

/** One draw, with what it read: the mode, the range of vertices and the program's uniforms. */
export interface FakeDraw {
  readonly mode: number;
  readonly first: number;
  readonly count: number;
  readonly uniforms: Readonly<Record<string, readonly number[]>>;
}

/** The bytes a vertex of the layer takes: two 32-bit floats. */
const VERTEX_BYTES = 8;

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
  /** The buffer each attribute reads, and whether it is enabled. */
  private readonly attributes = new Map<number, { buffer: FakeObject | null; on: boolean }>();
  /** Each program's uniforms' values, by name. */
  private readonly uniforms = new Map<FakeObject, Record<string, number[]>>();

  /** Loses the context, as a GPU reset or a tab in the background on some GPUs does. */
  lose(): void {
    this.lost = true;
    this.program = null;
    this.arrayBuffer = null;
    this.attributes.clear();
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
    this.attribute(index).buffer = this.arrayBuffer;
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
    if (!this.use('drawArrays', [mode, first, count])) return;
    const program = this.program;
    if (!program?.linked) {
      this.errors.push('drawArrays: no linked program');
      return;
    }
    const attribute = this.attributes.get(0);
    const bytes =
      attribute?.on && attribute.buffer && this.valid(attribute.buffer) && attribute.buffer.bytes;
    if (!bytes || (first + count) * VERTEX_BYTES > bytes) {
      this.errors.push('drawArrays: the vertices run past the buffer');
      return;
    }
    const uniforms = this.uniforms.get(program) ?? {};
    this.draws.push({ mode, first, count, uniforms: structuredClone(uniforms) });
  }

  private attribute(index: number): { buffer: FakeObject | null; on: boolean } {
    const held = this.attributes.get(index) ?? { buffer: null, on: false };
    this.attributes.set(index, held);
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
