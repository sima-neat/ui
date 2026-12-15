/*
 * The routes' lines (`NeatMapRoute`, all but the alternatives), drawn by a MapLibre custom layer:
 * each route's casing, then its line, in the driven color up to its split and the route's color
 * after it, each route over the routes before it. Why not MapLibre's line layers with a
 * `line-gradient`, as first built: MapLibre renders a gradient into a texture per tile in
 * JavaScript on every paint change, and on the bench's map page a route whose progress moved at
 * 20 Hz cost 3.9 fps flat and 4.4 tilted over the terrain with the CPU slowed 4×, where a route
 * held still cost 0.2 to 0.4. Here a segment carries the share of its route's length at its two
 * ends, uploaded once per path, and the split is a uniform of the route's draw: a new progress
 * uploads nothing.
 *
 * It draws its lines as the objects' layer does (`objects-layer.ts`): one quad per segment lying
 * on the ground, its width in pixels at the map's center, round ends, so segments meeting at an
 * angle join round, the edge fading over a pixel. A fragment's share is its segment's, interpolated
 * along it and carried on into its round ends (0 at the least), so the driven part ends where the
 * split is, also within half a width of a joint, which the next segment's cap covers. Positions
 * are Web Mercator relative to the first route's first point, the camera's matrix moved there in
 * 64 bits.
 * While the terrain shows, MapLibre has it draw into its terrain tiles (`renderToTerrainTile`).
 *
 * All of its WebGL is here, called only where MapLibre lets a custom layer call it: `onAdd` builds
 * the program (and changes no state MapLibre tracks), `render` and `renderToTerrainTile` bind its
 * own vertex array, upload and draw, `onRemove` frees. Outside Angular: the engine owns it and
 * MapLibre calls it.
 */
import type { NeatRgb } from '@sima-palette/ui';
import type {
  CustomLayerInterface,
  CustomRenderMethodInput,
  CustomTerrainRenderInput,
} from 'maplibre-gl';

import type { LayerMap } from './layer-map';
import {
  matrixAt,
  mercatorX,
  mercatorY,
  nearestLongitude,
  nearestWorldCopy,
  WORLD_SIZE,
} from './mercator';
import type { NeatMapRouteId } from './model';
import { ROUTE_CASING_EXTRA, routeWidthAt } from './route-layers';
import type { RouteMeasure } from './routes';
import { terrainTileOf, tileCopyX, tileMatrix } from './terrain-tile';
import { buildProgram, drawnPixelRatio, type LayerProgram } from './webgl-program';

/** The custom layer's id in the map's style. */
export const ROUTE_LINES_LAYER = 'neat-route-lines';

/** A route as the layer draws it. */
export interface MapRouteLine {
  readonly id: NeatMapRouteId;
  /** Its path as measured, the same object while the route's `lonLat` is the same array. */
  readonly measure: RouteMeasure;
  /** The share of its drawn length driven (`routeShare`), or null for none. */
  readonly share: number | null;
}

/** Floats a segment takes: from x, y, to x, y, then the share of its route's length at each end. */
export const ROUTE_SEGMENT_FLOATS = 6;

/** The routes' segments, as the layer uploads them. */
export interface RouteGeometry {
  /** The first route's first point, in Mercator: 0 to 1 from the world's north-west corner. */
  readonly origin: readonly [x: number, y: number];
  /** `ROUTE_SEGMENT_FLOATS` floats a segment, its positions relative to the origin. */
  readonly segments: Float32Array;
  /** Each route's segments in `segments`, in the order of the routes. */
  readonly ranges: readonly RouteRange[];
}

/** A route's segments: the first one's index and how many. */
export interface RouteRange {
  readonly first: number;
  readonly count: number;
}

/**
 * `routes` as the layer draws them: each route's segments in Mercator relative to the first route's
 * first point, each route on the origin's side of the antimeridian (its own points are continuous
 * already, `measureRoute`), and each end's share of its route's Mercator length, which is what
 * `routeShare` gives. A route of no length is one segment of no length, which draws as a dot.
 */
export function routeGeometry(routes: readonly MapRouteLine[]): RouteGeometry {
  const count = routes.reduce((sum, { measure }) => sum + measure.coordinates.length - 1, 0);
  const segments = new Float32Array(count * ROUTE_SEGMENT_FLOATS);
  if (routes.length === 0) return { origin: [0, 0], segments, ranges: [] };
  const [originLon, originLat] = routes[0].measure.coordinates[0];
  const ox = mercatorX(originLon);
  const oy = mercatorY(originLat);
  const ranges: RouteRange[] = [];
  let at = 0;
  for (const { measure } of routes) {
    const { coordinates, mercator } = measure;
    const last = coordinates.length - 1;
    const total = mercator[last];
    const shift = nearestLongitude(coordinates[0][0], originLon) - coordinates[0][0];
    const x = (i: number) => mercatorX(coordinates[i][0] + shift) - ox;
    const y = (i: number) => mercatorY(coordinates[i][1]) - oy;
    const share = (i: number) => (total > 0 ? mercator[i] / total : 0);
    ranges.push({ first: at / ROUTE_SEGMENT_FLOATS, count: last });
    for (let i = 0; i < last; i++) {
      segments.set([x(i), y(i), x(i + 1), y(i + 1), share(i), share(i + 1)], at);
      at += ROUTE_SEGMENT_FLOATS;
    }
  }
  return { origin: [ox, oy], segments, ranges };
}

/** The colors the layer draws in, sRGB from 0 to 1. */
export interface RouteLineColors {
  /** The line ahead of the split. */
  readonly route: NeatRgb;
  /** The casing under the line. */
  readonly casing: NeatRgb;
  /** The line up to the split. */
  readonly driven: NeatRgb;
}

/**
 * Where a route's line turns from driven to ahead, in shares of its length: 0, nothing driven, for
 * no share, and past the last share, 1, for a route driven to its end, so its end is driven too.
 */
const splitOf = (share: number | null): number => (share === null ? 0 : share >= 1 ? 2 : share);

const VERTEX = `#version 300 es
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec4 a_ends;
layout(location = 2) in vec2 a_shares;
uniform mat4 u_matrix;
uniform float u_ratio;
uniform float u_width;
uniform float u_px_per_unit;
uniform float u_fringe;
out vec2 v_local;
flat out float v_length;
flat out float v_half_width;
flat out vec2 v_shares;
void main() {
  vec2 from = a_ends.xy;
  vec2 d = a_ends.zw - from;
  float len = length(d);
  vec2 dir = len > 0.0 ? d / len : vec2(1.0, 0.0);
  vec2 normal = vec2(-dir.y, dir.x);
  // Half the width on the ground at the map's center, in Mercator, as MapLibre widens its lines.
  float half_width = u_width * u_ratio * 0.5 / u_px_per_unit;
  // Half the width and the fringe its edge fades in, past the ends for a round end.
  float reach = half_width + u_fringe;
  float along = mix(-reach, len + reach, a_corner.x);
  float across = a_corner.y * reach;
  gl_Position = u_matrix * vec4(from + dir * along + normal * across, 0.0, 1.0);
  v_local = vec2(along, across);
  v_length = len;
  v_half_width = half_width;
  v_shares = a_shares;
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform float u_casing_pass;
uniform float u_split;
uniform vec3 u_route;
uniform vec3 u_driven;
uniform vec3 u_casing;
in vec2 v_local;
flat in float v_length;
flat in float v_half_width;
flat in vec2 v_shares;
out vec4 fragColor;
void main() {
  float along = v_local.x;
  float beyond = along < 0.0 ? -along : max(along - v_length, 0.0);
  float distance = length(vec2(beyond, v_local.y));
  // How much of a screen pixel at this distance from the line lies within its edge.
  float alpha = clamp((v_half_width - distance) / max(fwidth(distance), 1e-20) + 0.5, 0.0, 1.0);
  if (alpha <= 0.0) discard;
  // The share of the route's length here, carried on past the segment's ends into its round ends:
  // the next segment's start cap covers the last half width before a joint, and a share held at
  // the joint there would hold the driven part back. Held at 0 before the route's start.
  float t = v_length > 0.0 ? along / v_length : 0.0;
  float share = max(mix(v_shares.x, v_shares.y, t), 0.0);
  vec3 color = u_casing_pass > 0.5 ? u_casing : (share < u_split ? u_driven : u_route);
  // Premultiplied, as MapLibre blends.
  fragColor = vec4(color * alpha, alpha);
}`;

const UNIFORMS = [
  'u_matrix',
  'u_ratio',
  'u_width',
  'u_px_per_unit',
  'u_fringe',
  'u_casing_pass',
  'u_split',
  'u_route',
  'u_driven',
  'u_casing',
] as const;

/** The framebuffer pixels a line's quad reaches past its edge, which fades over one of them. */
const FRINGE_PX = 2;

/** A segment's quad as a triangle strip: start or end (x), and which side (y). */
const QUAD = new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]);

/** Attribute places: the quad's corner, the segment's ends and their shares. */
const CORNER = 0;
const ENDS = 1;
const SHARES = 2;

/**
 * Its vertex array and buffers, made in the first `render`, after which MapLibre sets its own
 * state again, unlike after `onAdd`.
 */
interface Arrays {
  readonly array: WebGLVertexArrayObject;
  readonly segmentBuffer: WebGLBuffer;
  readonly quadBuffer: WebGLBuffer;
}

const NO_ROUTES: RouteGeometry = { origin: [0, 0], segments: new Float32Array(0), ranges: [] };

export class RouteLinesLayer implements CustomLayerInterface {
  readonly id = ROUTE_LINES_LAYER;
  readonly type = 'custom';
  readonly renderingMode = '2d';
  /** Changed with every update, so that MapLibre draws its terrain tiles again. */
  terrainTileRevision = 0;

  private map: LayerMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private program: LayerProgram<(typeof UNIFORMS)[number]> | null = null;
  private arrays: Arrays | null = null;
  private routes: readonly MapRouteLine[] = [];
  private geometry = NO_ROUTES;
  /** Whether the buffer holds `geometry`. */
  private uploaded = false;
  private colors: RouteLineColors | null = null;
  private readonly matrix = new Float32Array(16);

  /** `onError` is told when its program cannot be built, other than for a lost context. */
  constructor(private readonly onError: (message: string) => void) {}

  /**
   * Takes the routes to draw, bottom up. Their segments are laid out anew, and uploaded with the
   * next frame, only where a path or the order changed; new shares alone are uniforms of the next
   * frame. Asks for that frame where anything changed.
   */
  setRoutes(routes: readonly MapRouteLine[]): void {
    const before = this.routes;
    this.routes = routes;
    const samePaths =
      routes.length === before.length && routes.every((r, i) => r.measure === before[i].measure);
    if (!samePaths) {
      this.geometry = routeGeometry(routes);
      this.uploaded = false;
    } else if (routes.every((r, i) => r.share === before[i].share)) {
      return;
    }
    this.changed();
  }

  /** Takes the colors to draw in, from the theme. */
  setColors(colors: RouteLineColors): void {
    const before = this.colors;
    if (
      before &&
      sameRgb(before.route, colors.route) &&
      sameRgb(before.casing, colors.casing) &&
      sameRgb(before.driven, colors.driven)
    ) {
      return;
    }
    this.colors = colors;
    this.changed();
  }

  /** Asks the map to draw again, its terrain tiles too. */
  private changed(): void {
    this.terrainTileRevision++;
    this.map?.triggerRepaint();
  }

  /**
   * Added to the map's style: builds what it draws with, unless it holds it of this context still
   * (a style built anew without a lost context), so the routes are uploaded again only after a
   * lost one.
   */
  onAdd(map: LayerMap, gl: WebGL2RenderingContext): void {
    this.map = map;
    if (this.gl === gl && this.program && gl.isProgram(this.program.handle)) return;
    this.gl = gl;
    this.program = buildProgram(gl, VERTEX, FRAGMENT, UNIFORMS, (log) =>
      this.onError(`The map’s routes cannot be drawn: ${log}`),
    );
    this.arrays = null;
    this.uploaded = false;
  }

  /** Removed from the map's style (as MapLibre does on a lost context): frees what it made. */
  onRemove(_map: LayerMap, gl: WebGL2RenderingContext): void {
    if (!gl.isContextLost()) {
      if (this.program) gl.deleteProgram(this.program.handle);
      if (this.arrays) {
        gl.deleteVertexArray(this.arrays.array);
        gl.deleteBuffer(this.arrays.segmentBuffer);
        gl.deleteBuffer(this.arrays.quadBuffer);
      }
    }
    this.map = null;
    this.gl = null;
    this.program = null;
    this.arrays = null;
    this.uploaded = false;
  }

  /** Draws the routes on the screen, in the camera's matrix moved to the copy nearest its center. */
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

  /** Draws the routes into a terrain tile, on its copy of the world, as wide on the ground. */
  renderToTerrainTile(gl: WebGL2RenderingContext, input: CustomTerrainRenderInput): void {
    const map = this.map;
    if (!map) return;
    const tile = terrainTileOf(input);
    const [ox, oy] = this.geometry.origin;
    // Pixels of the tile's own framebuffer, as the objects' layer fades its edges there.
    const fringe = FRINGE_PX / (input.width * 2 ** tile.z);
    this.draw(gl, map, tileMatrix(tile, tileCopyX(ox, tile), oy, this.matrix), fringe);
  }

  /**
   * Draws each route's casing and line in `matrix`, uploading the segments if new: their widths in
   * pixels of the screen at the map's center, whatever the framebuffer, each quad `fringe`
   * (Mercator) past its edge, for the edge's fade.
   */
  private draw(
    gl: WebGL2RenderingContext,
    map: LayerMap,
    matrix: Float32Array,
    fringe: number,
  ): void {
    const { program, geometry, colors, routes } = this;
    if (!program || !colors || geometry.ranges.length === 0) return;
    this.arrays ??= makeArrays(gl);
    const made = this.arrays;
    if (!made) return;
    gl.bindVertexArray(made.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, made.segmentBuffer);
    if (!this.uploaded) {
      gl.bufferData(gl.ARRAY_BUFFER, geometry.segments, gl.DYNAMIC_DRAW);
      this.uploaded = true;
    }
    const { uniforms } = program;
    const ratio = drawnPixelRatio(gl, map.getCanvas());
    const zoom = map.getZoom();
    const width = routeWidthAt(zoom);
    gl.useProgram(program.handle);
    gl.uniformMatrix4fv(uniforms.u_matrix, false, matrix);
    gl.uniform1f(uniforms.u_ratio, ratio);
    gl.uniform1f(uniforms.u_px_per_unit, WORLD_SIZE * 2 ** zoom * ratio);
    gl.uniform1f(uniforms.u_fringe, fringe);
    gl.uniform3f(uniforms.u_route, ...colors.route);
    gl.uniform3f(uniforms.u_driven, ...colors.driven);
    gl.uniform3f(uniforms.u_casing, ...colors.casing);
    geometry.ranges.forEach(({ first, count }, i) => {
      pointSegments(gl, first);
      gl.uniform1f(uniforms.u_casing_pass, 1);
      gl.uniform1f(uniforms.u_width, width + ROUTE_CASING_EXTRA);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.uniform1f(uniforms.u_casing_pass, 0);
      gl.uniform1f(uniforms.u_width, width);
      gl.uniform1f(uniforms.u_split, splitOf(routes[i].share));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    });
    gl.bindVertexArray(null);
  }
}

const sameRgb = (a: NeatRgb, b: NeatRgb): boolean => a.every((v, i) => v === b[i]);

/** Points the segment attributes at the segment `first`: WebGL 2 draws no instance range. */
function pointSegments(gl: WebGL2RenderingContext, first: number): void {
  const stride = ROUTE_SEGMENT_FLOATS * 4;
  const at = first * stride;
  gl.vertexAttribPointer(ENDS, 4, gl.FLOAT, false, stride, at);
  gl.vertexAttribPointer(SHARES, 2, gl.FLOAT, false, stride, at + 16);
}

/** The vertex array and its buffers, or null where the context makes none (a lost one). */
function makeArrays(gl: WebGL2RenderingContext): Arrays | null {
  const array = gl.createVertexArray();
  const segmentBuffer = gl.createBuffer();
  const quadBuffer = gl.createBuffer();
  if (!array || !segmentBuffer || !quadBuffer) return null;
  // The quad's corners per vertex, the segments per instance.
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(CORNER);
  gl.vertexAttribPointer(CORNER, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, segmentBuffer);
  for (const attribute of [ENDS, SHARES]) {
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribDivisor(attribute, 1);
  }
  gl.bindVertexArray(null);
  return { array, segmentBuffer, quadBuffer };
}
