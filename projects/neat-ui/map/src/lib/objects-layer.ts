/*
 * The frame's objects on the ground, drawn by a MapLibre custom layer straight from the frame, as
 * the points are (`points-layer.ts`): each object's footprint filled lightly and outlined in its
 * label's line, its heading, and the hovered object's outline. Why not GeoJSON layers, as before
 * 2026-12-12: MapLibre tiles GeoJSON in its worker, a frame or two after `setData`, and hands the
 * tiles back one at a time, so a camera that follows an object ran ahead of it, and an object that
 * straddles a tile edge was drawn for a frame with one tile new and the other old. Drawn here, an
 * object moves in the same frame as the camera, whole.
 *
 * It draws what the GeoJSON layers drew, in their order: the fills at `OBJECT_FILL_ALPHA`, the
 * outlines in their label's width and dash (a solid line with round caps and joins; a dashed one in
 * its dash pattern, measured in its own widths, with butt ends), the headings, solid and round, and
 * the hover outline `HIGHLIGHT_EXTRA` px wider. A line is one quad per segment, lying on the ground
 * as MapLibre's lines do (its width in pixels at the map's center, so a tilt foreshortens it as it
 * did), and its fragment shader keeps what lies within half the width of the segment (of the dash,
 * for a dashed one), its edge fading over a pixel of the screen. Positions are Web Mercator
 * relative to the first object, as 32-bit floats; the camera's matrix is moved to it in 64 bits on
 * the CPU, as for the points. While the terrain is on, MapLibre has it draw the same into its
 * terrain tiles instead (`renderToTerrainTile`), which it drapes over the terrain, in the tile's
 * matrix: the widths are on the ground already (a pixel at the map's center, in Mercator), so a
 * line is as wide on the terrain as on a flat map, and its edge fades over a pixel of the tile.
 *
 * All of its WebGL is here, called only where MapLibre lets a custom layer call it: `onAdd` builds
 * the programs (and changes no state MapLibre tracks), `render` and `renderToTerrainTile` bind its
 * own vertex arrays, upload and draw, `onRemove` frees. Outside Angular: the engine owns it and
 * MapLibre calls it.
 */
import type { NeatRgb } from '@sima-palette/ui';
import {
  ɵdashOf as dashOf,
  ɵLINE_WIDTH as LINE_WIDTH,
  ɵOBJECT_FILL_ALPHA as OBJECT_FILL_ALPHA,
} from '@sima-palette/ui';
import type { NeatOverlayLineStyle } from '@sima-palette/ui/video';
import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  CustomTerrainRenderInput,
} from 'maplibre-gl';

import { footprint } from './footprint';
import type { LayerMap } from './layer-map';
import {
  matrixAt,
  mercatorX,
  mercatorY,
  nearestLongitude,
  nearestWorldCopy,
  WORLD_SIZE,
} from './mercator';
import type { SceneObject } from './scene-geometry';
import { terrainTileOf, tileCopyX, tileMatrix } from './terrain-tile';
import { buildProgram, drawnPixelRatio, type LayerProgram } from './webgl-program';

/** The custom layer's id in the map's style. */
export const OBJECTS_LAYER = 'neat-frame-objects';

/** How much wider the hover outline is than the object's own line, CSS px. */
export const HIGHLIGHT_EXTRA = 2;

/** An object as the layer draws it: where it is, its size, its label's color and line. */
export interface MapFlatObject extends SceneObject {
  /** Its label's color, sRGB from 0 to 1. */
  readonly rgb: NeatRgb;
  /** Its outline's width, CSS px. */
  readonly lineWidth: number;
  /** Its outline's dash; the heading is always solid. */
  readonly dash: NeatOverlayLineStyle;
}

/** Floats a fill's vertex takes: x, y, then r, g, b. */
const FILL_FLOATS = 5;
/** Vertices a footprint's fill takes: two triangles. */
const FILL_VERTICES = 6;
/**
 * Floats a line segment takes: from x, y, to x, y, r, g, b, its width (CSS px), its dash's on and
 * off lengths (CSS px, 0 for a solid line) and how far along its outline it starts (Mercator).
 */
const SEGMENT_FLOATS = 11;
/** An outline's segments: the footprint's four sides. */
const OUTLINE_SEGMENTS = 4;

/** The objects as arrays: their fills, and their line segments (all outlines, then all headings). */
export interface ObjectGeometry {
  /** The first object's center, in Mercator: 0 to 1 from the world's north-west corner. */
  readonly origin: readonly [x: number, y: number];
  readonly count: number;
  /** `FILL_VERTICES` vertices an object, relative to the origin. */
  readonly fills: Float32Array;
  /** `OUTLINE_SEGMENTS` segments an object, then one heading an object. */
  readonly segments: Float32Array;
}

/**
 * The arrays' memory, kept across updates: a live frame of as many objects as the last is written
 * into the same arrays, so an update allocates none. Each grows to twice what an update needs where
 * it holds too few, and never shrinks.
 */
export class ObjectStore {
  private fills = new Float32Array(0);
  private segments = new Float32Array(0);

  /** Room for `count` objects, as views; what they held before is overwritten by the caller. */
  take(count: number): { fills: Float32Array; segments: Float32Array } {
    const fills = count * FILL_VERTICES * FILL_FLOATS;
    const segments = count * (OUTLINE_SEGMENTS + 1) * SEGMENT_FLOATS;
    if (this.fills.length < fills) this.fills = new Float32Array(2 * fills);
    if (this.segments.length < segments) this.segments = new Float32Array(2 * segments);
    return { fills: this.fills.subarray(0, fills), segments: this.segments.subarray(0, segments) };
  }
}

/**
 * `objects` as the layer draws them, written into `store`: each object's footprint and heading in
 * Mercator relative to the first object, each longitude taken on its side of the antimeridian. The
 * objects come with a finite footprint (`MapData` leaves the others out).
 */
export function objectGeometry(
  objects: readonly MapFlatObject[],
  store: ObjectStore = new ObjectStore(),
): ObjectGeometry {
  const count = objects.length;
  const { fills, segments } = store.take(count);
  if (count === 0) return { origin: [0, 0], count, fills, segments };
  const originLon = objects[0].lon;
  const ox = mercatorX(originLon);
  const oy = mercatorY(objects[0].lat);
  const x = (lon: number) => mercatorX(nearestLongitude(lon, originLon)) - ox;
  const y = (lat: number) => mercatorY(lat) - oy;
  let fill = 0;
  objects.forEach((object, i) => {
    const { ring, heading } = footprint(object);
    const [r, g, b] = object.rgb;
    for (const corner of [0, 1, 2, 0, 2, 3]) {
      fills.set([x(ring[corner][0]), y(ring[corner][1]), r, g, b], fill);
      fill += FILL_FLOATS;
    }
    const [on, off] = dashLengths(object.dash, object.lineWidth);
    let along = 0;
    for (let side = 0; side < OUTLINE_SEGMENTS; side++) {
      const fromX = x(ring[side][0]);
      const fromY = y(ring[side][1]);
      const toX = x(ring[side + 1][0]);
      const toY = y(ring[side + 1][1]);
      const at = (i * OUTLINE_SEGMENTS + side) * SEGMENT_FLOATS;
      segments.set([fromX, fromY, toX, toY, r, g, b, object.lineWidth, on, off, along], at);
      along += Math.hypot(toX - fromX, toY - fromY);
    }
    const at = (count * OUTLINE_SEGMENTS + i) * SEGMENT_FLOATS;
    const [start, end] = heading;
    segments.set(
      [x(start[0]), y(start[1]), x(end[0]), y(end[1]), r, g, b, object.lineWidth, 0, 0, 0],
      at,
    );
  });
  return { origin: [ox, oy], count, fills, segments };
}

/**
 * A dash's on and off lengths in CSS px for a line `width` wide: `dashOf`'s pattern is for a line
 * of `LINE_WIDTH`, so it scales with the width, as the GeoJSON layers measured it in widths. A
 * solid line has none.
 */
function dashLengths(dash: NeatOverlayLineStyle, width: number): [on: number, off: number] {
  const pattern = dashOf(dash);
  if (pattern.length < 2) return [0, 0];
  return [(pattern[0] * width) / LINE_WIDTH, (pattern[1] * width) / LINE_WIDTH];
}

const FILL_VERTEX = `#version 300 es
layout(location = 0) in vec2 a_pos;
layout(location = 1) in vec3 a_color;
uniform mat4 u_matrix;
out vec3 v_color;
void main() {
  gl_Position = u_matrix * vec4(a_pos, 0.0, 1.0);
  v_color = a_color;
}`;

const FILL_FRAGMENT = `#version 300 es
precision mediump float;
uniform float u_alpha;
in vec3 v_color;
out vec4 fragColor;
void main() {
  // Premultiplied, as MapLibre blends.
  fragColor = vec4(v_color * u_alpha, u_alpha);
}`;

const LINE_VERTEX = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_ends;
layout(location = 2) in vec3 a_color;
layout(location = 3) in vec4 a_line;
uniform mat4 u_matrix;
uniform float u_ratio;
uniform float u_extra;
uniform float u_solid;
uniform float u_px_per_unit;
uniform float u_fringe;
out vec2 v_local;
flat out float v_length;
flat out vec3 v_color;
flat out vec4 v_line;
void main() {
  vec2 from = a_ends.xy;
  vec2 d = a_ends.zw - from;
  float len = length(d);
  vec2 dir = len > 0.0 ? d / len : vec2(1.0, 0.0);
  vec2 normal = vec2(-dir.y, dir.x);
  // A device pixel on the ground at the map's center, in Mercator, as MapLibre widens its lines.
  float pixel = 1.0 / u_px_per_unit;
  float half_width = (a_line.x + u_extra) * u_ratio * 0.5 * pixel;
  // Half the width and the fringe its edge fades in, past the ends for a round cap.
  float reach = half_width + u_fringe;
  float along = mix(-reach, len + reach, a_corner.x);
  float across = a_corner.y * reach;
  gl_Position = u_matrix * vec4(from + dir * along + normal * across, 0.0, 1.0);
  v_local = vec2(along, across);
  v_length = len;
  v_color = a_color;
  float dashed = (u_solid > 0.5 || a_line.y <= 0.0) ? 0.0 : 1.0;
  v_line = vec4(half_width, dashed * a_line.y * u_ratio * pixel,
    dashed * a_line.z * u_ratio * pixel, a_line.w);
}`;

const LINE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_local;
flat in float v_length;
flat in vec3 v_color;
flat in vec4 v_line;
out vec4 fragColor;
// How much of a screen pixel at this distance from the line lies within its edge.
float coverage(float edge, float distance) {
  return clamp((edge - distance) / max(fwidth(distance), 1e-20) + 0.5, 0.0, 1.0);
}
void main() {
  float along = v_local.x;
  float across = abs(v_local.y);
  float alpha;
  if (v_line.y <= 0.0) {
    // Solid: within half the width of the segment, its ends round.
    float beyond = along < 0.0 ? -along : max(along - v_length, 0.0);
    alpha = coverage(v_line.x, length(vec2(beyond, across)));
  } else {
    // Dashed: within half the width across, and within a dash along, its ends butt.
    float m = mod(v_line.w + along, v_line.y + v_line.z);
    float inside = min(min(along, v_length - along), min(m, v_line.y - m));
    alpha = coverage(v_line.x, across) * coverage(0.0, -inside);
  }
  if (alpha <= 0.0) discard;
  fragColor = vec4(v_color * alpha, alpha);
}`;

const FILL_UNIFORMS = ['u_matrix', 'u_alpha'] as const;
const LINE_UNIFORMS = [
  'u_matrix',
  'u_ratio',
  'u_extra',
  'u_solid',
  'u_px_per_unit',
  'u_fringe',
] as const;
/** The framebuffer pixels a line's quad reaches past its edge, which fades over one of them. */
const FRINGE_PX = 2;

/** A segment's quad as a triangle strip: start or end (x), and which side (y). */
const QUAD = new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]);

/** Attribute places: the fill's position and color; the line's corner, ends, color and line. */
const FILL_POSITION = 0;
const FILL_COLOR = 1;
const CORNER = 0;
const ENDS = 1;
const COLOR = 2;
const LINE = 3;

/** The layer's programs, built in `onAdd`. */
interface Programs {
  readonly fill: LayerProgram<(typeof FILL_UNIFORMS)[number]>;
  readonly line: LayerProgram<(typeof LINE_UNIFORMS)[number]>;
}

/**
 * Its vertex arrays and buffers, made in the first `render`, after which MapLibre sets its own
 * state again, unlike after `onAdd`.
 */
interface Arrays {
  readonly fillArray: WebGLVertexArrayObject;
  readonly lineArray: WebGLVertexArrayObject;
  readonly fillBuffer: WebGLBuffer;
  readonly segmentBuffer: WebGLBuffer;
  readonly quadBuffer: WebGLBuffer;
}

const NO_OBJECTS: ObjectGeometry = {
  origin: [0, 0],
  count: 0,
  fills: new Float32Array(0),
  segments: new Float32Array(0),
};

export class ObjectsLayer implements CustomLayerInterface {
  readonly id = OBJECTS_LAYER;
  readonly type = 'custom';
  readonly renderingMode = '2d';
  /** Changed with every update, so that MapLibre draws its terrain tiles again. */
  terrainTileRevision = 0;

  private map: LayerMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private programs: Programs | null = null;
  private arrays: Arrays | null = null;
  private geometry = NO_OBJECTS;
  private readonly store = new ObjectStore();
  /** Whether the buffers hold `geometry`. */
  private uploaded = false;
  private highlight: number | null = null;
  private footprintsShown = true;
  private readonly matrix = new Float32Array(16);

  /** `onError` is told when a program cannot be built, other than for a lost context. */
  constructor(private readonly onError: (message: string) => void) {}

  /** Takes the objects to draw, converted now and uploaded with the next frame, which it asks for. */
  setObjects(objects: readonly MapFlatObject[]): void {
    this.geometry = objectGeometry(objects, this.store);
    this.uploaded = false;
    this.changed();
  }

  /** Outlines the object at `index` among those set, or none for null. */
  setHighlight(index: number | null): void {
    if (index === this.highlight) return;
    this.highlight = index;
    this.changed();
  }

  /**
   * Whether the footprints' fills and outlines show: not while the 3D layer draws the objects. Their
   * headings and the hover outline stay on the ground.
   */
  setFootprintsShown(shown: boolean): void {
    if (shown === this.footprintsShown) return;
    this.footprintsShown = shown;
    this.changed();
  }

  /** Asks the map to draw again, its terrain tiles too. */
  private changed(): void {
    this.terrainTileRevision++;
    this.map?.triggerRepaint();
  }

  /**
   * Added to the map's style: builds what it draws with, unless it holds it of this context still
   * (a style built anew without a lost context), so the objects are uploaded again only after a
   * lost one.
   */
  onAdd(map: LayerMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    if (this.gl === gl && this.programs && gl.isProgram(this.programs.line.handle)) return;
    this.gl = gl;
    this.programs = this.build(gl);
    this.arrays = null;
    this.uploaded = false;
  }

  /** Removed from the map's style (as MapLibre does on a lost context): frees what it made. */
  onRemove(_map: LayerMap, gl: WebGL2RenderingContext): void {
    if (!gl.isContextLost()) {
      if (this.programs) {
        gl.deleteProgram(this.programs.fill.handle);
        gl.deleteProgram(this.programs.line.handle);
      }
      if (this.arrays) deleteArrays(gl, this.arrays);
    }
    this.map = null;
    this.gl = null;
    this.programs = null;
    this.arrays = null;
    this.uploaded = false;
  }

  /** Draws the objects on the screen, in the camera's matrix moved to the copy nearest its center. */
  render(gl: WebGL2RenderingContext, args: CustomRenderMethodInput): void {
    const map = this.map;
    if (!map) return;
    const main = args.defaultProjectionData.mainMatrix;
    const [ox, oy] = this.geometry.origin;
    const ratio = drawnPixelRatio(gl, map.getCanvas());
    this.draw(
      gl,
      map,
      matrixAt(main, nearestWorldCopy(ox, mercatorX(map.getCenter().lng)), oy, this.matrix),
      // Device pixels on the ground at the map's center, as the widths are.
      FRINGE_PX / (WORLD_SIZE * 2 ** map.getZoom() * ratio),
    );
  }

  /** Draws the objects into a terrain tile, on its copy of the world, as wide on the ground. */
  renderToTerrainTile(gl: WebGL2RenderingContext, input: CustomTerrainRenderInput): void {
    const map = this.map;
    if (!map) return;
    const tile = terrainTileOf(input);
    const [ox, oy] = this.geometry.origin;
    // Pixels of the tile's own framebuffer, `input.width` across the tile's Mercator width: near
    // the camera a tile's pixel spans several of the screen's, and a fringe of screen pixels
    // would cut the edge's fade.
    const fringe = FRINGE_PX / (input.width * 2 ** tile.z);
    this.draw(gl, map, tileMatrix(tile, tileCopyX(ox, tile), oy, this.matrix), fringe);
  }

  /**
   * Draws the fills, the outlines, the headings and the hover outline in `matrix`, uploading them
   * if new: their widths in pixels of the screen at the map's center, whatever the framebuffer, and
   * each line's quad `fringe` (Mercator) past its edge, for the edge's fade.
   */
  private draw(
    gl: WebGL2RenderingContext,
    map: LayerMap,
    matrix: Float32Array,
    fringe: number,
  ): void {
    const { programs, geometry } = this;
    if (!programs || geometry.count === 0) return;
    this.arrays ??= makeArrays(gl);
    const made = this.arrays;
    if (!made) return;
    if (!this.uploaded) {
      gl.bindBuffer(gl.ARRAY_BUFFER, made.fillBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, geometry.fills, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, made.segmentBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, geometry.segments, gl.DYNAMIC_DRAW);
      this.uploaded = true;
    }
    const { count } = geometry;

    if (this.footprintsShown) {
      const { uniforms } = programs.fill;
      gl.useProgram(programs.fill.handle);
      gl.uniformMatrix4fv(uniforms.u_matrix, false, matrix);
      gl.uniform1f(uniforms.u_alpha, OBJECT_FILL_ALPHA);
      gl.bindVertexArray(made.fillArray);
      gl.drawArrays(gl.TRIANGLES, 0, count * FILL_VERTICES);
    }

    const { uniforms } = programs.line;
    const ratio = drawnPixelRatio(gl, map.getCanvas());
    gl.useProgram(programs.line.handle);
    gl.uniformMatrix4fv(uniforms.u_matrix, false, matrix);
    gl.uniform1f(uniforms.u_ratio, ratio);
    gl.uniform1f(uniforms.u_px_per_unit, WORLD_SIZE * 2 ** map.getZoom() * ratio);
    gl.uniform1f(uniforms.u_fringe, fringe);
    gl.bindVertexArray(made.lineArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, made.segmentBuffer);
    const segments = (first: number, instances: number, extra: number, solid: boolean) => {
      pointSegments(gl, first);
      gl.uniform1f(uniforms.u_extra, extra);
      gl.uniform1f(uniforms.u_solid, solid ? 1 : 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, instances);
    };
    if (this.footprintsShown) segments(0, count * OUTLINE_SEGMENTS, 0, false);
    segments(count * OUTLINE_SEGMENTS, count, 0, true);
    const highlight = this.highlight;
    if (highlight !== null && highlight >= 0 && highlight < count) {
      segments(highlight * OUTLINE_SEGMENTS, OUTLINE_SEGMENTS, HIGHLIGHT_EXTRA, true);
    }
    gl.bindVertexArray(null);
  }

  /** The programs, or null where one cannot be built (said, unless the context is lost). */
  private build(gl: WebGL2RenderingContext): Programs | null {
    const fail = (log: string) => this.onError(`The map’s objects cannot be drawn: ${log}`);
    const fill = buildProgram(gl, FILL_VERTEX, FILL_FRAGMENT, FILL_UNIFORMS, fail);
    const line = fill && buildProgram(gl, LINE_VERTEX, LINE_FRAGMENT, LINE_UNIFORMS, fail);
    if (fill && line) return { fill, line };
    if (fill) gl.deleteProgram(fill.handle);
    return null;
  }
}

/** Points the segment attributes at the segment `first`: WebGL 2 draws no instance range. */
function pointSegments(gl: WebGL2RenderingContext, first: number): void {
  const stride = SEGMENT_FLOATS * 4;
  const at = first * stride;
  gl.vertexAttribPointer(ENDS, 4, gl.FLOAT, false, stride, at);
  gl.vertexAttribPointer(COLOR, 3, gl.FLOAT, false, stride, at + 16);
  gl.vertexAttribPointer(LINE, 4, gl.FLOAT, false, stride, at + 28);
}

/** The vertex arrays and their buffers, or null where the context makes none (a lost one). */
function makeArrays(gl: WebGL2RenderingContext): Arrays | null {
  const fillArray = gl.createVertexArray();
  const lineArray = gl.createVertexArray();
  const fillBuffer = gl.createBuffer();
  const segmentBuffer = gl.createBuffer();
  const quadBuffer = gl.createBuffer();
  if (!fillArray || !lineArray || !fillBuffer || !segmentBuffer || !quadBuffer) return null;
  // The fills: position and color, interleaved.
  gl.bindVertexArray(fillArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, fillBuffer);
  gl.enableVertexAttribArray(FILL_POSITION);
  gl.vertexAttribPointer(FILL_POSITION, 2, gl.FLOAT, false, FILL_FLOATS * 4, 0);
  gl.enableVertexAttribArray(FILL_COLOR);
  gl.vertexAttribPointer(FILL_COLOR, 3, gl.FLOAT, false, FILL_FLOATS * 4, 8);
  // The lines: the quad's corners per vertex, the segments per instance.
  gl.bindVertexArray(lineArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(CORNER);
  gl.vertexAttribPointer(CORNER, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, segmentBuffer);
  for (const attribute of [ENDS, COLOR, LINE]) {
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribDivisor(attribute, 1);
  }
  pointSegments(gl, 0);
  gl.bindVertexArray(null);
  return { fillArray, lineArray, fillBuffer, segmentBuffer, quadBuffer };
}

function deleteArrays(gl: WebGL2RenderingContext, arrays: Arrays): void {
  gl.deleteVertexArray(arrays.fillArray);
  gl.deleteVertexArray(arrays.lineArray);
  gl.deleteBuffer(arrays.fillBuffer);
  gl.deleteBuffer(arrays.segmentBuffer);
  gl.deleteBuffer(arrays.quadBuffer);
}
