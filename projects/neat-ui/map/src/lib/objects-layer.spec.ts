import {
  ɵLINE_WIDTH as LINE_WIDTH,
  ɵOBJECT_FILL_ALPHA as OBJECT_FILL_ALPHA,
} from '@sima-palette/ui';
import { beforeEach, describe, expect, it } from 'vitest';

import { footprint } from './footprint';
import { matrixAt, mercatorX, mercatorY } from './mercator';
import {
  HIGHLIGHT_EXTRA,
  type MapFlatObject,
  objectGeometry,
  OBJECTS_LAYER,
  ObjectsLayer,
  ObjectStore,
} from './objects-layer';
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

const CAR = [0.1, 0.2, 0.9] as const;
const BUS = [1, 0.5, 0] as const;

/** A car at Karlsruhe, or moved by `over`. */
const car = (over: Partial<MapFlatObject> = {}): MapFlatObject => ({
  lon: KARLSRUHE.lon,
  lat: KARLSRUHE.lat,
  bearing: 30,
  length: 4.5,
  width: 1.8,
  rgb: CAR,
  lineWidth: LINE_WIDTH,
  dash: 'solid',
  ...over,
});

/** Floats a segment takes, as the layer lays them out. */
const SEGMENT = 11;
/** Bytes a segment takes. */
const SEGMENT_BYTES = SEGMENT * 4;

/** Segment `i` of `segments` as an object of its fields. */
const segmentAt = (segments: Float32Array, i: number) => {
  const f = Array.from(segments.subarray(i * SEGMENT, (i + 1) * SEGMENT));
  return {
    from: [f[0], f[1]],
    to: [f[2], f[3]],
    rgb: [f[4], f[5], f[6]],
    width: f[7],
    dash: [f[8], f[9]],
    along: f[10],
  };
};

/** `lon`, `lat` in Mercator relative to the first car, as 32-bit floats. */
const relative = ([lon, lat]: readonly number[]): number[] =>
  Array.from(
    new Float32Array([
      mercatorX(lon) - mercatorX(KARLSRUHE.lon),
      mercatorY(lat) - mercatorY(KARLSRUHE.lat),
    ]),
  );

describe('the objects’ geometry', () => {
  it('lays out each footprint as two triangles in its color, relative to the first object', () => {
    const { origin, count, fills } = objectGeometry([car(), car({ lon: 8.43, rgb: BUS })]);
    expect(origin).toEqual([mercatorX(KARLSRUHE.lon), mercatorY(KARLSRUHE.lat)]);
    expect(count).toBe(2);
    expect(fills).toHaveLength(2 * 6 * 5);
    const { ring } = footprint(car());
    const vertex = (i: number) => Array.from(fills.subarray(i * 5, i * 5 + 5));
    expect([0, 1, 2, 3, 4, 5].map((i) => vertex(i).slice(0, 2))).toEqual(
      [0, 1, 2, 0, 2, 3].map((corner) => relative(ring[corner])),
    );
    expect(vertex(0).slice(2)).toEqual(Array.from(new Float32Array(CAR)));
    expect(vertex(6).slice(2)).toEqual(Array.from(new Float32Array(BUS)));
  });

  it('lays out every outline, its four sides, then every heading', () => {
    const objects = [car(), car({ lon: 8.43, rgb: BUS, lineWidth: 3 })];
    const { segments } = objectGeometry(objects);
    expect(segments).toHaveLength(2 * 5 * SEGMENT);
    const { ring, heading } = footprint(objects[1]);
    for (let side = 0; side < 4; side++) {
      const segment = segmentAt(segments, 4 + side);
      expect(segment.from).toEqual(relative(ring[side]));
      expect(segment.to).toEqual(relative(ring[side + 1]));
      expect(segment.rgb).toEqual(Array.from(new Float32Array(BUS)));
      expect(segment.width).toBe(3);
    }
    const second = segmentAt(segments, 8 + 1);
    expect(second.from).toEqual(relative(heading[0]));
    expect(second.to).toEqual(relative(heading[1]));
    expect(second.dash, 'a heading is solid').toEqual([0, 0]);
  });

  it('measures how far along its outline each side starts, for the dash to run on', () => {
    const { segments } = objectGeometry([car({ dash: 'dashed' })]);
    let along = 0;
    for (let side = 0; side < 4; side++) {
      const { from, to, along: start } = segmentAt(segments, side);
      expect(start).toBeCloseTo(along, 12);
      along += Math.hypot(to[0] - from[0], to[1] - from[1]);
    }
  });

  it('gives a dash its pattern in CSS px, scaled with the line’s width; a solid line none', () => {
    const dashed = objectGeometry([car({ dash: 'dashed', lineWidth: 2 * LINE_WIDTH })]);
    expect(segmentAt(dashed.segments, 0).dash).toEqual([12, 8]);
    const dotted = objectGeometry([car({ dash: 'dotted' })]);
    expect(segmentAt(dotted.segments, 0).dash).toEqual([2, 2]);
    expect(segmentAt(objectGeometry([car()]).segments, 0).dash).toEqual([0, 0]);
  });

  it('keeps an object across the antimeridian beside the first, on its side', () => {
    const { segments } = objectGeometry([
      car({ lon: 179.9999, lat: 0 }),
      car({ lon: -179.9999, lat: 0 }),
    ]);
    const { from } = segmentAt(segments, 4);
    expect(Math.abs(from[0])).toBeLessThan(1e-6);
  });

  it('writes into the store it is given, which grows only where it holds too few', () => {
    const store = new ObjectStore();
    const first = objectGeometry([car(), car()], store);
    const again = objectGeometry([car({ lon: 8.43 }), car()], store);
    expect(again.fills.buffer).toBe(first.fills.buffer);
    expect(again.segments.buffer).toBe(first.segments.buffer);
    const fewer = objectGeometry([car()], store);
    expect(fewer.fills.buffer).toBe(first.fills.buffer);
    expect(fewer.count).toBe(1);
  });

  it('has nothing for no objects', () => {
    const none = objectGeometry([]);
    expect(none.count).toBe(0);
    expect(none.fills).toHaveLength(0);
    expect(none.segments).toHaveLength(0);
  });
});

describe('ObjectsLayer', () => {
  let gl: FakeGL;
  let map: StubMap;
  let layer: ObjectsLayer;
  let errors: string[];
  const main = cameraMatrix({ x: mercatorX(KARLSRUHE.lon), y: mercatorY(KARLSRUHE.lat) }, 18);

  beforeEach(() => {
    gl = new FakeGL();
    gl.drawingBufferWidth = 2000;
    gl.drawingBufferHeight = 1200;
    map = new StubMap();
    errors = [];
    layer = new ObjectsLayer((message) => errors.push(message));
  });

  const add = () => layer.onAdd(map, asWebGL(gl));
  const render = () => layer.render(asWebGL(gl), renderArgs(main));
  /** The draws of the last render, by kind. */
  const fills = () => gl.draws.filter((draw) => draw.mode === gl.TRIANGLES);
  const lines = () => gl.draws.filter((draw) => draw.mode === gl.TRIANGLE_STRIP);

  it('is MapLibre’s custom layer of the frame’s objects, drawn flat', () => {
    expect(layer.id).toBe(OBJECTS_LAYER);
    expect(layer.type).toBe('custom');
    expect(layer.renderingMode).toBe('2d');
  });

  it('draws the fills, then the outlines, then the headings, each once for all objects', () => {
    add();
    layer.setObjects([car(), car({ lon: 8.43, rgb: BUS }), car({ lat: 49.01 })]);
    render();
    expect(gl.errors).toEqual([]);
    expect(fills()).toHaveLength(1);
    expect(fills()[0]).toMatchObject({ first: 0, count: 18 });
    expect(fills()[0].uniforms['u_alpha']).toEqual([OBJECT_FILL_ALPHA]);
    expect(lines().map(({ count, instances, offsets }) => [count, instances, offsets[1]])).toEqual([
      [4, 12, 0],
      [4, 3, 12 * SEGMENT_BYTES],
    ]);
    expect(lines()[0].uniforms['u_solid']).toEqual([0]);
    expect(lines()[1].uniforms['u_solid'], 'headings are solid').toEqual([1]);
    expect(gl.draws.map((draw) => draw.mode)).toEqual([
      gl.TRIANGLES,
      gl.TRIANGLE_STRIP,
      gl.TRIANGLE_STRIP,
    ]);
  });

  it('outlines the highlighted object last, solid and HIGHLIGHT_EXTRA px wider, and none for null', () => {
    add();
    layer.setObjects([car(), car({ lon: 8.43 }), car({ lat: 49.01 })]);
    layer.setHighlight(1);
    render();
    const outline = lines().at(-1)!;
    expect(outline).toMatchObject({ count: 4, instances: 4 });
    expect(outline.offsets[1]).toBe(4 * SEGMENT_BYTES);
    expect(outline.uniforms['u_extra']).toEqual([HIGHLIGHT_EXTRA]);
    expect(outline.uniforms['u_solid']).toEqual([1]);
    gl.draws.length = 0;
    layer.setHighlight(null);
    render();
    expect(lines()).toHaveLength(2);
    // An index past the objects outlines nothing.
    gl.draws.length = 0;
    layer.setHighlight(3);
    render();
    expect(lines()).toHaveLength(2);
  });

  it('hides the footprints while the 3D layer draws the objects, its headings and outline kept', () => {
    add();
    layer.setObjects([car(), car({ lon: 8.43 })]);
    layer.setHighlight(0);
    layer.setFootprintsShown(false);
    render();
    expect(fills()).toEqual([]);
    expect(lines().map(({ instances }) => instances)).toEqual([2, 4]);
    gl.draws.length = 0;
    layer.setFootprintsShown(true);
    render();
    expect(fills()).toHaveLength(1);
    expect(lines()).toHaveLength(3);
  });

  it('draws in the camera’s matrix moved to the first object, at the pixel ratio drawn at', () => {
    add();
    map.zoom = 17.5;
    layer.setObjects([car()]);
    render();
    const expected = Array.from(
      matrixAt(main, mercatorX(KARLSRUHE.lon), mercatorY(KARLSRUHE.lat), new Float32Array(16)),
    );
    const { uniforms } = lines()[0];
    expect(fills()[0].uniforms['u_matrix']).toEqual(expected);
    expect(uniforms['u_matrix']).toEqual(expected);
    expect(uniforms['u_ratio']).toEqual([2]);
    expect(uniforms['u_px_per_unit']).toEqual([512 * 2 ** 17.5 * 2]);
    // The quad reaches 2 device px past a line's edge, for its fade.
    expect(uniforms['u_fringe'][0] * 512 * 2 ** 17.5 * 2).toBeCloseTo(2, 9);
  });

  it('uploads each update once, and asks the map to draw again for it', () => {
    add();
    layer.setObjects([car()]);
    expect(map.repaints).toBe(1);
    render();
    render();
    const uploads = () => gl.calls.filter((call) => call.name === 'bufferData');
    // The quad once, then the fills and the segments.
    expect(uploads()).toHaveLength(3);
    layer.setObjects([car({ lon: 8.43 })]);
    render();
    expect(uploads()).toHaveLength(5);
    layer.setHighlight(0);
    layer.setFootprintsShown(false);
    expect(map.repaints).toBe(4);
  });

  it('draws objects given before it was added, and nothing for none', () => {
    layer.setObjects([car()]);
    add();
    render();
    expect(gl.draws).toHaveLength(3);
    gl.draws.length = 0;
    layer.setObjects([]);
    render();
    expect(gl.draws).toEqual([]);
  });

  it('touches no state in onAdd, and leaves no vertex array of its own bound', () => {
    add();
    expect(gl.calls.map((call) => call.name)).not.toContain('bindVertexArray');
    expect(gl.calls.map((call) => call.name)).not.toContain('bindBuffer');
    layer.setObjects([car()]);
    render();
    const binds = gl.argsOf('bindVertexArray');
    expect(binds.at(-1)).toEqual([null]);
  });

  it('builds anew when added after the context was lost and restored', () => {
    add();
    layer.setObjects([car()]);
    render();
    gl.lose();
    layer.onRemove(map, asWebGL(gl));
    gl.restore();
    add();
    gl.draws.length = 0;
    render();
    expect(gl.errors).toEqual([]);
    expect(gl.draws).toHaveLength(3);
  });

  it('keeps what it built when added again to the same context, uploading nothing', () => {
    add();
    layer.setObjects([car()]);
    render();
    const programs = gl.calls.filter((call) => call.name === 'createProgram').length;
    add();
    render();
    expect(gl.calls.filter((call) => call.name === 'createProgram')).toHaveLength(programs);
    expect(gl.calls.filter((call) => call.name === 'bufferData')).toHaveLength(3);
  });

  it('frees its programs, vertex arrays and buffers when removed', () => {
    add();
    layer.setObjects([car()]);
    render();
    layer.onRemove(map, asWebGL(gl));
    const names = gl.calls.map((call) => call.name);
    expect(names.filter((name) => name === 'deleteProgram')).toHaveLength(2);
    expect(names.filter((name) => name === 'deleteVertexArray')).toHaveLength(2);
    expect(names.filter((name) => name === 'deleteBuffer')).toHaveLength(3);
    expect(gl.errors).toEqual([]);
  });

  it('says that it cannot draw where its shaders do not compile, and draws nothing', () => {
    gl.compileFails = 'syntax error';
    add();
    layer.setObjects([car()]);
    render();
    expect(errors).toEqual(['The map’s objects cannot be drawn: syntax error']);
    expect(gl.draws).toEqual([]);
  });

  it('builds nothing, and says nothing, while added to a lost context', () => {
    gl.lose();
    add();
    layer.setObjects([car()]);
    render();
    expect(errors).toEqual([]);
    expect(gl.draws).toEqual([]);
  });
  describe('on the terrain', () => {
    /** The tile of z 16 that holds Karlsruhe. */
    const tile = {
      x: Math.floor(mercatorX(KARLSRUHE.lon) * 2 ** 16),
      y: Math.floor(mercatorY(KARLSRUHE.lat) * 2 ** 16),
      z: 16,
      wrap: 0,
    };
    const drape = (over: Partial<typeof tile> = {}, width = 2048) =>
      layer.renderToTerrainTile(asWebGL(gl), terrainInput({ ...tile, ...over }, width));
    const atOrigin = (onTile = tile) =>
      Array.from(
        tileMatrix(
          onTile,
          mercatorX(KARLSRUHE.lon),
          mercatorY(KARLSRUHE.lat),
          new Float32Array(16),
        ),
      );

    it('draws what it draws on the screen into a terrain tile, in the tile’s matrix', () => {
      add();
      layer.setObjects([car(), car({ lon: 8.4245, rgb: BUS })]);
      layer.setHighlight(1);
      render();
      const onScreen = gl.draws.map(({ mode, first, count, instances, offsets }) => ({
        mode,
        first,
        count,
        instances,
        offsets,
      }));
      gl.draws.length = 0;
      drape();
      expect(
        gl.draws.map(({ mode, first, count, instances, offsets }) => ({
          mode,
          first,
          count,
          instances,
          offsets,
        })),
      ).toEqual(onScreen);
      for (const draw of gl.draws) expect(draw.uniforms['u_matrix']).toEqual(atOrigin());
      expect(lines().at(-1)!.uniforms['u_extra']).toEqual([HIGHLIGHT_EXTRA]);
      expect(gl.errors).toEqual([]);
    });

    it('keeps its lines as wide on the ground as on the screen: the tile’s pixels at the map’s zoom', () => {
      map.zoom = 17.5;
      add();
      layer.setObjects([car({ lineWidth: 3 })]);
      drape({}, 2048);
      const { uniforms } = lines()[0];
      // As the line shader widens it: half the width in device px, over device px a Mercator unit.
      const half = (3 * uniforms['u_ratio'][0] * 0.5) / uniforms['u_px_per_unit'][0];
      // The tile's matrix spans 2 clip units, its framebuffer 2048 px, over a tile's Mercator width.
      const halfInTilePx = half * uniforms['u_matrix'][0] * (2048 / 2);
      // On the screen 1.5 CSS px at the pixel ratio of 2, 3 device px; the tile of z 16 is
      // 512 × 2^1.5 CSS px across at zoom 17.5, 2 device px each, over 2048 px of its own.
      const tileOnScreen = 512 * 2 ** (17.5 - 16) * 2;
      expect(halfInTilePx).toBeCloseTo((1.5 * 2 * 2048) / tileOnScreen, 6);
      expect(uniforms['u_ratio']).toEqual([2]);
      expect(uniforms['u_px_per_unit']).toEqual([512 * 2 ** 17.5 * 2]);
    });

    it('reaches 2 of the tile’s own pixels past a line’s edge, however large they show', () => {
      add();
      layer.setObjects([car()]);
      for (const [zoom, width] of [
        [17.5, 2048],
        [21, 2048],
        [17.5, 1024],
      ] as const) {
        map.zoom = zoom;
        drape({}, width);
        const fringe = lines().at(-1)!.uniforms['u_fringe'][0];
        // In the tile's pixels: its matrix spans 2 clip units over `width` px.
        const inTilePx = fringe * lines().at(-1)!.uniforms['u_matrix'][0] * (width / 2);
        expect(inTilePx, `zoom ${zoom}, ${width} px`).toBeCloseTo(2, 6);
      }
    });

    it('draws on the tile’s copy of the world, whichever the camera is on', () => {
      add();
      layer.setObjects([car()]);
      map.center = { lng: -179, lat: 0 };
      const east = { ...tile, wrap: 1 };
      drape(east);
      expect(fills()[0].uniforms['u_matrix']).toEqual(
        Array.from(
          tileMatrix(
            east,
            mercatorX(KARLSRUHE.lon) + 1,
            mercatorY(KARLSRUHE.lat),
            new Float32Array(16),
          ),
        ),
      );
    });

    it('uploads an update once, for the screen and the tiles both, and draws nothing before it is added', () => {
      layer.setObjects([car()]);
      drape();
      expect(gl.draws).toEqual([]);
      add();
      drape();
      drape({ x: tile.x + 1 });
      render();
      // The quad once, then the fills and the segments.
      expect(gl.calls.filter((call) => call.name === 'bufferData')).toHaveLength(3);
      expect(gl.errors).toEqual([]);
    });

    it('changes its revision with every update, before it asks the map to draw again', () => {
      add();
      const seen: number[] = [];
      map.triggerRepaint = () => seen.push(layer.terrainTileRevision);
      const first = layer.terrainTileRevision;
      layer.setObjects([car()]);
      layer.setHighlight(0);
      layer.setFootprintsShown(false);
      expect(seen).toEqual([first + 1, first + 2, first + 3]);
      // What changes nothing draws nothing anew.
      layer.setHighlight(0);
      layer.setFootprintsShown(false);
      expect(layer.terrainTileRevision).toBe(first + 3);
    });
  });
});
