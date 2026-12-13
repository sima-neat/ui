import type { CustomRenderMethodInput } from 'maplibre-gl';
import * as three from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beforeEach, describe, expect, it } from 'vitest';

import type { LayerMap } from './layer-map';
import { heightPerMeter, matrixAt, mercatorPerMeter, mercatorX, mercatorY } from './mercator';
import { ModelStore, type ModelTemplate } from './model-template';
import {
  FACE_OPACITY,
  HOVER_FACE_OPACITY,
  type MapSceneItem,
  Objects3dLayer,
} from './objects-3d-layer';
import { type ModelAspect, objectMatrix, objectSize } from './scene-geometry';
import { asRenderer, FakeRenderer } from './three.testing';
import { asWebGL, FakeGL } from './webgl.testing';

const KARLSRUHE = { lon: 8.424319, lat: 49.003269 };
const CAR = [0.1, 0.2, 0.9] as const;
const BUS = [1, 0.5, 0] as const;
const SEDAN = 'models/sedan.glb';
const WIDTH = 1000;
const HEIGHT = 600;
const ZOOM = 18;

/**
 * A column-major matrix that maps Mercator to clip space around `center`, north up, seen from
 * straight above: every point's w is 1, and z goes to clip z alone.
 */
function cameraMatrix(center: { x: number; y: number }): Float64Array {
  const world = 512 * 2 ** ZOOM;
  const sx = (2 * world) / WIDTH;
  const sy = (-2 * world) / HEIGHT;
  const m = new Float64Array(16);
  m[0] = sx;
  m[5] = sy;
  m[10] = 1;
  m[12] = -sx * center.x;
  m[13] = -sy * center.y;
  m[15] = 1;
  return m;
}

const renderArgs = (mainMatrix: Float64Array): CustomRenderMethodInput =>
  ({ defaultProjectionData: { mainMatrix } }) as unknown as CustomRenderMethodInput;

/** A stand-in map: its center, its canvas as MapLibre sizes it, and the repaints asked of it. */
class StubMap implements LayerMap {
  center = { lng: KARLSRUHE.lon, lat: KARLSRUHE.lat };
  readonly canvas = document.createElement('canvas');
  repaints = 0;
  constructor() {
    this.canvas.style.width = `${WIDTH}px`;
    this.canvas.style.height = `${HEIGHT}px`;
  }
  triggerRepaint(): void {
    this.repaints++;
  }
  getCenter() {
    return this.center;
  }
  getZoom(): number {
    return 18;
  }
  getCanvas(): HTMLCanvasElement {
    return this.canvas;
  }
}

/** A y-up glTF scene of a car: 2 wide (x), 1 tall (y), 4 long (z). */
function carScene(): three.Group {
  const scene = new three.Group();
  scene.add(new three.Mesh(new three.BoxGeometry(2, 1, 4)));
  return scene;
}

/** A load the spec settles. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

/** Lets a settled load reach the store. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve));

const item = (over: Partial<MapSceneItem> = {}): MapSceneItem => ({
  lon: KARLSRUHE.lon,
  lat: KARLSRUHE.lat,
  bearing: 0,
  length: 4.5,
  width: 2,
  rgb: CAR,
  model: null,
  ...over,
});

/** A position `east` meters east of Karlsruhe's. */
const east = (meters: number): number =>
  KARLSRUHE.lon + meters * mercatorPerMeter(KARLSRUHE.lat) * 360;

const originOf = (first: MapSceneItem): [number, number] => [
  mercatorX(first.lon),
  mercatorY(first.lat),
];

/** The instance matrix an item is drawn with, as three.js holds it: in 32 bits. */
function expectedMatrix(
  of: MapSceneItem,
  aspect: ModelAspect | null,
  origin: [number, number],
): number[] {
  const matrix = objectMatrix(
    of,
    objectSize(of, aspect, new Float64Array(3))!,
    origin,
    new Float64Array(16),
    heightPerMeter(KARLSRUHE.lat),
  )!;
  return Array.from(Float32Array.from(matrix));
}

/** A three.js matrix in 32 bits, as the GPU takes it, its -0s as 0 (a product makes either). */
const inThirtyTwoBits = (elements: readonly number[]): number[] =>
  Array.from(Float32Array.from(elements), (value) => value + 0);

/** A color as three.js holds it after taking it as sRGB, in 32 bits. */
const linear = (rgb: readonly [number, number, number]): number[] =>
  Array.from(
    Float32Array.from(
      new three.Color().setRGB(rgb[0], rgb[1], rgb[2], three.SRGBColorSpace).toArray(),
    ),
  );

const isFaces = (object: three.Object3D): object is three.InstancedMesh =>
  (object as three.InstancedMesh).isInstancedMesh === true;
const isEdges = (object: three.Object3D): object is three.LineSegments =>
  (object as three.LineSegments).isLineSegments === true;
const isHover = (object: three.Object3D): object is three.Mesh =>
  (object as three.Mesh).isMesh === true && !isFaces(object);

describe('Objects3dLayer', () => {
  let gl: FakeGL;
  let map: StubMap;
  let renderers: FakeRenderer[];
  let errors: string[];
  let loads: Map<string, ReturnType<typeof deferred<three.Object3D>>>;
  let loaded: number;
  let store: ModelStore;
  let layer: Objects3dLayer;
  const main = cameraMatrix({ x: mercatorX(KARLSRUHE.lon), y: mercatorY(KARLSRUHE.lat) });
  const render = () => layer.render(asWebGL(gl), renderArgs(main));
  const renderer = () => renderers.at(-1)!;
  const scene = () => renderer().scene!;
  const faces = () =>
    scene()
      .children.filter(isFaces)
      .filter((mesh) => mesh.visible);
  const edges = () =>
    scene()
      .children.filter(isEdges)
      .filter((line) => line.visible);
  const hover = () =>
    scene()
      .children.filter(isHover)
      .filter((mesh) => mesh.visible);
  const isBox = (geometry: three.BufferGeometry) => geometry.type === 'BoxGeometry';
  const sedan = (): ModelTemplate => store.template(SEDAN)!;
  const colorsOf = (mesh: three.InstancedMesh, count: number) =>
    Array.from(mesh.instanceColor!.array.slice(0, 3 * count));

  beforeEach(() => {
    gl = new FakeGL();
    gl.drawingBufferWidth = 2 * WIDTH;
    gl.drawingBufferHeight = 2 * HEIGHT;
    map = new StubMap();
    renderers = [];
    errors = [];
    loads = new Map();
    loaded = 0;
    store = new ModelStore(
      three,
      mergeGeometries,
      (address) => {
        const load = deferred<three.Object3D>();
        loads.set(address, load);
        return load.promise;
      },
      () => loaded++,
      (message) => errors.push(message),
    );
    layer = new Objects3dLayer(
      three,
      store,
      (context, canvas) => {
        const made = new FakeRenderer(context, canvas);
        renderers.push(made);
        return asRenderer(made);
      },
      (message) => errors.push(message),
    );
  });

  /** Loads the sedan, as its file arriving does. */
  async function loadSedan(): Promise<void> {
    store.template(SEDAN);
    loads.get(SEDAN)!.resolve(carScene());
    await settle();
  }

  it('is MapLibre’s custom layer of the frame’s objects, drawn in 3D', () => {
    expect(layer.id).toBe('neat-frame-objects-3d');
    expect(layer.type).toBe('custom');
    expect(layer.renderingMode).toBe('3d');
  });

  it('draws the items as instances of their templates, one instanced mesh per template', async () => {
    await loadSedan();
    layer.onAdd(map, asWebGL(gl));
    const items = [
      item({ rgb: CAR }),
      item({ lon: east(10), rgb: BUS, model: SEDAN }),
      item({ lon: east(20), rgb: BUS, bearing: 90 }),
    ];
    layer.setObjects(items);
    render();
    const drawn = faces();
    expect(drawn).toHaveLength(2);
    const box = drawn.find((mesh) => isBox(mesh.geometry))!;
    const model = drawn.find((mesh) => mesh.geometry === sedan().faces)!;
    expect(box.count).toBe(2);
    expect(model.count).toBe(1);
    const origin = originOf(items[0]);
    expect(Array.from(box.instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(items[0], null, origin),
    );
    expect(Array.from(box.instanceMatrix.array.slice(16, 32))).toEqual(
      expectedMatrix(items[2], null, origin),
    );
    expect(Array.from(model.instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(items[1], sedan().aspect, origin),
    );
    // The colors are taken as sRGB, which three.js holds in its linear working space.
    expect(colorsOf(box, 2)).toEqual([...linear(CAR), ...linear(BUS)]);
    expect(colorsOf(model, 1)).toEqual(linear(BUS));
    expect(linear(BUS)[1]).toBeLessThan(0.5);
    expect(box.instanceMatrix.version).toBeGreaterThan(0);
    expect(box.instanceColor!.version).toBeGreaterThan(0);
  });

  it('draws the faces in the demo’s look: see-through, unlit, double-sided, no depth write', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item()]);
    render();
    const material = faces()[0].material as three.MeshBasicMaterial;
    expect(material).toBeInstanceOf(three.MeshBasicMaterial);
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBe(FACE_OPACITY);
    expect(FACE_OPACITY).toBe(0.22);
    expect(material.depthWrite).toBe(false);
    expect(material.side).toBe(three.DoubleSide);
    expect(material.vertexColors).toBe(false);
  });

  it('draws each item’s edges with its template’s edges, a material per color', async () => {
    await loadSedan();
    layer.onAdd(map, asWebGL(gl));
    const items = [
      item({ rgb: CAR }),
      item({ lon: east(10), rgb: BUS, model: SEDAN }),
      item({ lon: east(20), rgb: CAR }),
    ];
    layer.setObjects(items);
    render();
    const lines = edges();
    expect(lines).toHaveLength(3);
    expect(lines[0].geometry.type).toBe('EdgesGeometry');
    expect(lines[1].geometry).toBe(sedan().edges);
    expect(lines[0].geometry).toBe(lines[2].geometry);
    expect(lines[0].material).toBe(lines[2].material);
    expect(lines[0].material).not.toBe(lines[1].material);
    const color = (line: three.LineSegments) =>
      Array.from(Float32Array.from((line.material as three.LineBasicMaterial).color.toArray()));
    expect(color(lines[0])).toEqual(linear(CAR));
    expect(color(lines[1])).toEqual(linear(BUS));
    lines[1].updateMatrixWorld();
    expect(inThirtyTwoBits(lines[1].matrixWorld.elements)).toEqual(
      inThirtyTwoBits(expectedMatrix(items[1], sedan().aspect, originOf(items[0]))),
    );
  });

  it('draws an item whose 3D model is loading as a box, and as the model once it has loaded', async () => {
    layer.onAdd(map, asWebGL(gl));
    const items = [item({ model: SEDAN })];
    layer.setObjects(items);
    render();
    expect(faces()).toHaveLength(1);
    expect(isBox(faces()[0].geometry)).toBe(true);
    expect(Array.from(faces()[0].instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(items[0], null, originOf(items[0])),
    );
    // The engine's store repaints the map as the model arrives; the frame draws it as the model.
    loads.get(SEDAN)!.resolve(carScene());
    await settle();
    expect(loaded).toBe(1);
    render();
    expect(faces()).toHaveLength(1);
    expect(faces()[0].geometry).toBe(sedan().faces);
    expect(edges()[0].geometry).toBe(sedan().edges);
    expect(Array.from(faces()[0].instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(items[0], sedan().aspect, originOf(items[0])),
    );
  });

  it('draws an item whose 3D model failed to load as a box', async () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item({ model: SEDAN })]);
    render();
    loads.get(SEDAN)!.reject(new Error('404'));
    await settle();
    render();
    expect(faces()).toHaveLength(1);
    expect(isBox(faces()[0].geometry)).toBe(true);
    expect(errors).toHaveLength(1);
  });

  it('leaves out an item whose size or position is no finite number', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([
      item({ lon: NaN }),
      item({ length: 0 }),
      item({ bearing: Infinity }),
      item({ width: NaN }),
      item({ lon: east(5) }),
    ]);
    render();
    expect(faces()[0].count).toBe(1);
    expect(edges()).toHaveLength(1);
    // The origin is the first finite position, even of an item left out.
    expect(Array.from(faces()[0].instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(item({ lon: east(5) }), null, originOf(item({ length: 0 }))),
    );
  });

  it('draws an item whose height is no positive number as one without a height', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item({ height: 0 }), item({ height: NaN }), item({ height: -1 })]);
    render();
    expect(faces()[0].count).toBe(3);
    const box = expectedMatrix(item(), null, originOf(item()));
    for (let k = 0; k < 3; k++) {
      expect(Array.from(faces()[0].instanceMatrix.array.slice(16 * k, 16 * k + 16))).toEqual(box);
    }
  });

  it('draws nothing, and renders nothing, for no items or none it can draw', () => {
    layer.onAdd(map, asWebGL(gl));
    render();
    layer.setObjects([item({ lon: NaN, lat: NaN })]);
    render();
    expect(renderer().names()).not.toContain('render');
    layer.setObjects([item()]);
    render();
    layer.setObjects([]);
    render();
    expect(
      renderer()
        .names()
        .filter((name) => name === 'render'),
    ).toHaveLength(1);
  });

  it('shows the hovered item’s faces at the hover opacity, in its color and its template', async () => {
    await loadSedan();
    layer.onAdd(map, asWebGL(gl));
    const items = [item({ rgb: CAR }), item({ lon: east(10), rgb: BUS, model: SEDAN })];
    layer.setObjects(items);
    layer.setHighlight(1);
    render();
    // Its faces are drawn once, by the hover's mesh, not also among the instances.
    expect(faces()).toHaveLength(1);
    expect(isBox(faces()[0].geometry)).toBe(true);
    expect(faces()[0].count).toBe(1);
    const [hovered] = hover();
    expect(hovered.geometry).toBe(sedan().faces);
    const material = hovered.material as three.MeshBasicMaterial;
    expect(material.opacity).toBe(HOVER_FACE_OPACITY);
    expect(HOVER_FACE_OPACITY).toBe(0.45);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    expect(material.side).toBe(three.DoubleSide);
    expect(Array.from(Float32Array.from(material.color.toArray()))).toEqual(linear(BUS));
    hovered.updateMatrixWorld();
    expect(inThirtyTwoBits(hovered.matrixWorld.elements)).toEqual(
      inThirtyTwoBits(expectedMatrix(items[1], sedan().aspect, originOf(items[0]))),
    );
    // Its edges stay as every item's.
    expect(edges()).toHaveLength(2);

    layer.setHighlight(null);
    render();
    expect(hover()).toEqual([]);
    expect(
      faces()
        .map((mesh) => mesh.count)
        .sort(),
    ).toEqual([1, 1]);
  });

  it('hovers nothing for an index of no item it draws', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item({ lon: NaN }), item()]);
    layer.setHighlight(0);
    render();
    expect(hover()).toEqual([]);
    layer.setHighlight(5);
    render();
    expect(hover()).toEqual([]);
    expect(faces()[0].count).toBe(1);
  });

  it('asks the map to draw again for new items and a new highlight, once it is on one', () => {
    layer.setObjects([item()]);
    layer.setHighlight(0);
    expect(map.repaints).toBe(0);
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item()]);
    layer.setHighlight(null);
    layer.setHighlight(null);
    expect(map.repaints).toBe(2);
  });

  it('draws items given before it was added', () => {
    layer.setObjects([item()]);
    layer.onAdd(map, asWebGL(gl));
    render();
    expect(faces()[0].count).toBe(1);
  });

  it('makes one renderer per context, drawing into MapLibre’s, and a new one for another', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.onAdd(map, asWebGL(gl));
    expect(renderers).toHaveLength(1);
    expect(renderer().gl).toBe(asWebGL(gl));
    expect(renderer().canvas).toBe(map.canvas);
    expect(renderer().autoClear).toBe(false);
    const first = renderer();
    const other = new FakeGL();
    layer.onAdd(map, asWebGL(other));
    expect(renderers).toHaveLength(2);
    expect(first.disposed).toBe(true);
    expect(renderer().gl).toBe(asWebGL(other));
    expect(renderer().autoClear).toBe(false);
  });

  it('renders each frame as MapLibre’s context needs: reset, the whole drawing buffer, render', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item()]);
    render();
    render();
    const frame = ['resetState', 'setViewport', 'render'];
    expect(renderer().names()).toEqual([...frame, ...frame]);
    expect(renderer().calls[1].args).toEqual([0, 0, 2 * WIDTH, 2 * HEIGHT]);
    // The layer itself calls nothing of MapLibre's context.
    expect(gl.calls).toEqual([]);
  });

  it('moves the camera’s matrix to the origin, and sets the objects’ matrices itself', () => {
    layer.onAdd(map, asWebGL(gl));
    const items = [item({ lon: east(3) }), item()];
    layer.setObjects(items);
    render();
    const [ox, oy] = originOf(items[0]);
    expect(renderer().projections[0]).toEqual(
      Array.from(matrixAt(main, ox, oy, new Float32Array(16))),
    );
    for (const object of scene().children) {
      expect(object.matrixAutoUpdate).toBe(false);
      expect(object.frustumCulled).toBe(false);
    }
  });

  it('updates the scene’s world matrices with each conversion, not with each frame', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item(), item({ lon: east(10), rgb: BUS })]);
    layer.setHighlight(1);
    render();
    // three.js's renderer would update them on every frame; the layer does when they change.
    expect(scene().matrixWorldAutoUpdate).toBe(false);
    for (const object of [...edges(), ...hover()]) {
      // As products, the world matrices may hold -0 where the matrices hold 0.
      expect(object.matrixWorld.toArray().map((v) => v + 0)).toEqual(
        object.matrix.toArray().map((v) => v + 0),
      );
    }
  });

  it('draws on the copy of the world nearest the camera', () => {
    layer.onAdd(map, asWebGL(gl));
    const across = item({ lon: 179.9, lat: 0 });
    layer.setObjects([across]);
    map.center = { lng: -179.95, lat: 0 };
    render();
    const [ox, oy] = originOf(across);
    expect(renderer().projections[0]).toEqual(
      Array.from(matrixAt(main, ox - 1, oy, new Float32Array(16))),
    );
  });

  it('grows an instanced mesh to twice what an update needs, and keeps it otherwise', () => {
    layer.onAdd(map, asWebGL(gl));
    const row = (n: number) => Array.from({ length: n }, (_, i) => item({ lon: east(10 * i) }));
    layer.setObjects(row(2));
    render();
    const first = faces()[0];
    expect(first.instanceMatrix.count).toBe(4);
    layer.setObjects(row(4));
    render();
    expect(faces()[0]).toBe(first);
    expect(first.count).toBe(4);
    layer.setObjects(row(5));
    render();
    const grown = faces()[0];
    expect(grown).not.toBe(first);
    expect(grown.instanceMatrix.count).toBe(10);
    expect(grown.count).toBe(5);
    expect(scene().children.filter(isFaces)).toHaveLength(1);
    layer.setObjects(row(1));
    render();
    expect(faces()[0]).toBe(grown);
    expect(grown.count).toBe(1);
  });

  it('keeps its edge lines across updates, showing as many as it draws', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item(), item({ lon: east(10) })]);
    render();
    const before = edges();
    layer.setObjects([item({ lon: east(1) })]);
    render();
    expect(edges()).toEqual([before[0]]);
    layer.setObjects([item(), item({ lon: east(10) })]);
    render();
    expect(edges()).toEqual(before);
    expect(scene().children.filter(isEdges)).toHaveLength(2);
  });

  it('answers the hit test with the item under a point, after a frame and not before', () => {
    const items = [item({ lon: NaN }), item(), item({ lon: east(50), length: 10, width: 10 })];
    layer.setObjects(items);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    layer.onAdd(map, asWebGL(gl));
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    render();
    // The item at the center, by its index among the items as given.
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBe(1);
    // 50 m east at zoom 18, about 256 px.
    const pxPerMeter = 512 * 2 ** ZOOM * mercatorPerMeter(KARLSRUHE.lat);
    expect(layer.hit(WIDTH / 2 + 50 * pxPerMeter, HEIGHT / 2, 4)).toBe(2);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2 + 100, 4)).toBeNull();
    // Within the tolerance of the box's edge: half the item's 4.5 m length south, then 3 px.
    expect(layer.hit(WIDTH / 2, HEIGHT / 2 + 2.25 * pxPerMeter + 3, 4)).toBe(1);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2 + 2.25 * pxPerMeter + 5, 4)).toBeNull();
  });

  it('stands an item on its elevation: drawn there, and hit where it shows', () => {
    // A camera that sees up as up the screen: clip y grows by 1 for each 100 m of height.
    const oblique = Float64Array.from(main);
    oblique[9] = 1 / (100 * mercatorPerMeter(KARLSRUHE.lat));
    layer.onAdd(map, asWebGL(gl));
    const raised = item({ elevation: 50 });
    layer.setObjects([raised]);
    layer.render(asWebGL(gl), renderArgs(oblique));
    const box = faces()[0];
    expect(Array.from(box.instanceMatrix.array.slice(0, 16))).toEqual(
      expectedMatrix(raised, null, originOf(raised)),
    );
    expect(box.instanceMatrix.array[14]).toBeCloseTo(
      50 * heightPerMeter(KARLSRUHE.lat) + 0.75 * mercatorPerMeter(KARLSRUHE.lat),
      12,
    );
    // Its foot is 50 m up: half a clip unit, a quarter of the canvas's height above its center.
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    expect(layer.hit(WIDTH / 2, HEIGHT / 4, 4)).toBe(0);
  });

  it('moves an elevated item with the ground as the view’s center moves north, as MapLibre draws it', () => {
    layer.onAdd(map, asWebGL(gl));
    const raised = item({ elevation: 500 });
    layer.setObjects([raised]);
    render();
    const foot = () => faces()[0].instanceMatrix.array[14] - 0.75 * mercatorPerMeter(KARLSRUHE.lat);
    expect(foot() / heightPerMeter(KARLSRUHE.lat)).toBeCloseTo(500, 3);
    map.center = { lng: KARLSRUHE.lon, lat: KARLSRUHE.lat + 0.02 };
    render();
    expect(foot() / heightPerMeter(KARLSRUHE.lat + 0.02)).toBeCloseTo(500, 3);
  });

  it('converts nothing again as the view moves while no item stands off the ground', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item()]);
    render();
    const version = faces()[0].instanceMatrix.version;
    map.center = { lng: KARLSRUHE.lon, lat: KARLSRUHE.lat + 0.02 };
    render();
    expect(faces()[0].instanceMatrix.version).toBe(version);
  });

  it('answers the hit test for new items with the last frame’s camera', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item()]);
    render();
    const pxPerMeter = 512 * 2 ** ZOOM * mercatorPerMeter(KARLSRUHE.lat);
    // A new origin, and the item it hits at a new index, before the next frame.
    layer.setObjects([item({ lon: east(-50) }), item({ lon: east(30) })]);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    expect(layer.hit(WIDTH / 2 + 30 * pxPerMeter, HEIGHT / 2, 4)).toBe(1);
  });

  it('frees what it made when removed, answers no hit, and draws again once added', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item(), item({ lon: east(10), rgb: BUS })]);
    render();
    const madeFaces = faces();
    const madeLines = edges();
    const disposed: string[] = [];
    for (const mesh of madeFaces) {
      mesh.addEventListener('dispose', () => disposed.push('faces'));
      (mesh.material as three.Material).addEventListener('dispose', () =>
        disposed.push('face material'),
      );
    }
    for (const material of new Set(madeLines.map((line) => line.material as three.Material))) {
      material.addEventListener('dispose', () => disposed.push('edge material'));
    }
    const first = renderer();
    layer.onRemove();
    expect(disposed.sort()).toEqual(['edge material', 'edge material', 'face material', 'faces']);
    expect(first.disposed).toBe(true);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    layer.setObjects([item()]);
    expect(map.repaints).toBe(1);
    render();
    expect(first.names().filter((name) => name === 'render')).toHaveLength(1);

    layer.onAdd(map, asWebGL(gl));
    expect(renderers).toHaveLength(2);
    render();
    expect(faces()[0].count).toBe(1);
    expect(edges()).toHaveLength(1);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBe(0);
  });

  it('can draw once added with a renderer: not before, not once removed', () => {
    expect(layer.drawable).toBe(false);
    layer.onAdd(map, asWebGL(gl));
    expect(layer.drawable).toBe(true);
    layer.onRemove();
    expect(layer.drawable).toBe(false);
    layer.onAdd(map, asWebGL(gl));
    expect(layer.drawable).toBe(true);
  });

  it('draws nothing while hidden and answers no hit, then draws again as it was, nothing made anew', () => {
    layer.onAdd(map, asWebGL(gl));
    layer.setObjects([item(), item({ lon: east(10), rgb: BUS })]);
    render();
    const madeFaces = faces();
    const madeLines = edges();
    const versions = madeFaces.map((mesh) => mesh.instanceMatrix.version);
    const renders = () =>
      renderer()
        .names()
        .filter((name) => name === 'render').length;
    const repaints = map.repaints;

    layer.setShown(false);
    expect(map.repaints).toBe(repaints + 1);
    const calls = renderer().calls.length;
    render();
    // Nothing of three.js's runs, so MapLibre's state is left as it is.
    expect(renderer().calls).toHaveLength(calls);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    layer.setShown(false);
    expect(map.repaints).toBe(repaints + 1);

    layer.setShown(true);
    expect(map.repaints).toBe(repaints + 2);
    // Until a frame is drawn again, the hit test has no camera.
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    render();
    expect(renders()).toBe(2);
    expect(renderers).toHaveLength(1);
    expect(faces()).toEqual(madeFaces);
    expect(edges()).toEqual(madeLines);
    expect(faces().map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBe(0);
  });

  it('says that it cannot draw where three.js cannot take the context, and draws nothing', () => {
    layer = new Objects3dLayer(
      three,
      store,
      () => {
        throw new Error('WebGL 1 is not supported');
      },
      (message) => errors.push(message),
    );
    layer.onAdd(map, asWebGL(gl));
    expect(layer.drawable).toBe(false);
    layer.setObjects([item()]);
    expect(() => render()).not.toThrow();
    expect(layer.hit(WIDTH / 2, HEIGHT / 2, 4)).toBeNull();
    expect(errors).toEqual(['The map’s 3D objects cannot be drawn: WebGL 1 is not supported']);
  });
});
