/*
 * The frame's objects in 3D on a tilted map, drawn by three.js inside MapLibre's own WebGL context
 * as a MapLibre custom layer: each object as its label's 3D model, or as a box where it has none
 * or its model is still loading or failed. The look is the Autoware demo's: faces in the label's
 * color, see-through, unlit and double-sided, and edge lines where faces meet at an angle; the
 * hovered object's faces more opaque. Each stands on its `elevation`, the ground's height under it
 * that the engine gives while the map has terrain, and at height 0 without one.
 *
 * The scene is Web Mercator relative to an origin (the first object with a finite position), so
 * its coordinates stay small and 32-bit floats hold them to the millimeter; the camera's matrix is
 * moved to that origin in 64 bits (`matrixAt`), on the copy of the world nearest the map's center,
 * as the points layer moves its own. Faces are one instanced mesh per template (the box, each 3D
 * model), colored per instance; edges are one line object per object, sharing its template's
 * edges, with a material per color. An update converts the objects once, on the next frame or hit
 * test; the meshes, lines and their memory are kept across updates and grow only where an update
 * needs more.
 *
 * three.js is handed in, so nothing here imports it as a value: the map loads it on the first tilt.
 * Outside Angular: the engine owns the layer and MapLibre calls it.
 */
import type { NeatRgb } from '@sima-palette/ui';
import type { CustomLayerInterface, CustomRenderMethodInput } from 'maplibre-gl';
import type {
  Camera,
  Color,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Scene,
  WebGLRenderer,
} from 'three';

import { hitBox } from './box-hit';
import type { LayerMap } from './layer-map';
import { heightPerMeter, matrixAt, mercatorX, mercatorY, nearestWorldCopy } from './mercator';
import { boxTemplate, type ModelStore, type ModelTemplate, type Three } from './model-template';
import { boxCorners, objectMatrix, objectSize, type SceneObject } from './scene-geometry';

/** The custom layer's id in the map's style. */
export const OBJECTS_3D_LAYER = 'neat-frame-objects-3d';

/** How opaque an object's faces are drawn. */
export const FACE_OPACITY = 0.22;

/** How opaque the hovered object's faces are drawn. */
export const HOVER_FACE_OPACITY = 0.45;

/** An object as the layer draws it. */
export interface MapSceneItem extends SceneObject {
  /** Its label's color, sRGB from 0 to 1. */
  readonly rgb: NeatRgb;
  /** The address of its label's 3D model (a glTF file), or null for a box. */
  readonly model: string | null;
}

type Context = WebGLRenderingContext | WebGL2RenderingContext;

/** A drawn object's place, kept across updates: its item, template, matrix and box corners. */
interface Slot {
  item: number;
  template: ModelTemplate;
  /** The template's frame to the scene, relative to the origin. */
  readonly matrix: Float64Array;
  /** Its box's 8 corners in the scene, for the hit test. */
  readonly corners: Float64Array;
}

/** A template's faces: its instanced mesh, once made, and the instances an update gives it. */
interface FaceGroup {
  mesh: InstancedMesh | null;
  count: number;
  filled: number;
}

/**
 * A color's key among the edge materials: its whole bytes, which are all a resolved color holds
 * (`neatResolveColor` reads it from a canvas).
 */
const colorKey = (rgb: NeatRgb): number =>
  Math.round(rgb[0] * 255) * 65536 + Math.round(rgb[1] * 255) * 256 + Math.round(rgb[2] * 255);

export class Objects3dLayer implements CustomLayerInterface {
  readonly id = OBJECTS_3D_LAYER;
  readonly type = 'custom';
  readonly renderingMode = '3d';

  private map: LayerMap | null = null;
  private gl: Context | null = null;
  private renderer: WebGLRenderer | null = null;

  private readonly scene: Scene;
  /** Its projection matrix is the whole camera: MapLibre's matrix, moved to the origin. */
  private readonly camera: Camera;
  private readonly box: ModelTemplate;
  private readonly faceMaterial: MeshBasicMaterial;
  /** The hovered object's faces, drawn alone at `HOVER_FACE_OPACITY`. */
  private readonly hover: Mesh;
  private readonly hoverMaterial: MeshBasicMaterial;
  private readonly faces = new Map<ModelTemplate, FaceGroup>();
  private readonly edgeMaterials = new Map<number, LineBasicMaterial>();
  private readonly lines: LineSegments[] = [];
  private readonly matrix4: Matrix4;
  private readonly color: Color;

  private items: readonly MapSceneItem[] = [];
  private highlight: number | null = null;
  /** Whether the items, the highlight or a template changed since the last conversion. */
  private dirty = true;
  /** The 3D models that were not there at the last conversion: drawn as boxes until they are. */
  private readonly waiting = new Set<string>();
  /**
   * Mercator units in a meter of the ground's height as MapLibre draws it in the last frame
   * (`heightPerMeter` at the view's center), by which the items stand on their elevation.
   */
  private groundPerMeter = 0;
  /** Whether an item stands off 0 m, so a new `groundPerMeter` moves it. */
  private elevated = false;
  /** Mercator, 0 to 1: the first finite position of the items. */
  private readonly origin: [x: number, y: number] = [0, 0];
  private readonly slots: Slot[] = [];
  /** The drawn objects' box corners, in the order of `slots`. */
  private readonly corners: Float64Array[] = [];

  /** Whether it draws: off while the map is flat, when it stays added and draws nothing. */
  private shown = true;
  /** Whether a frame was drawn since it was added or shown, so the hit test has its camera. */
  private framed = false;
  /** The last frame's camera, as MapLibre gave it, its center's Mercator x and the canvas's size. */
  private readonly main = new Float64Array(16);
  private centerX = 0;
  private width = 0;
  private height = 0;
  private readonly moved = new Float32Array(16);
  /** An object's size in meters, as a conversion draws it. */
  private readonly size = new Float64Array(3);

  /**
   * `store` gives the 3D models' templates (the engine makes it, repainting the map as each model
   * arrives); `createRenderer` makes three.js's renderer on MapLibre's context and canvas; `onError`
   * is told when three.js cannot take the context.
   */
  constructor(
    private readonly three: Three,
    private readonly store: ModelStore,
    private readonly createRenderer: (gl: Context, canvas: HTMLCanvasElement) => WebGLRenderer,
    private readonly onError: (message: string) => void,
  ) {
    this.scene = new three.Scene();
    // Its objects move only in a conversion, which updates their world matrices once.
    this.scene.matrixWorldAutoUpdate = false;
    this.camera = new three.Camera();
    this.box = boxTemplate(three);
    this.faceMaterial = this.faceLook(FACE_OPACITY);
    this.hoverMaterial = this.faceLook(HOVER_FACE_OPACITY);
    this.hover = this.placed(new three.Mesh(this.box.faces, this.hoverMaterial));
    this.hover.visible = false;
    this.scene.add(this.hover);
    this.matrix4 = new three.Matrix4();
    this.color = new three.Color();
  }

  /**
   * Whether it can draw: added to a map, with three.js's renderer made on the map's context. False
   * before that, where three.js cannot take the context (it needs WebGL 2), and once removed.
   */
  get drawable(): boolean {
    return this.renderer !== null;
  }

  /**
   * Shows the objects, or hides them while the map is flat: then it stays added, keeping its
   * renderer, meshes and lines, and its frames draw nothing and run nothing of three.js's, so a
   * tilt again makes and uploads nothing. Asks the map for a frame when it changes.
   */
  setShown(shown: boolean): void {
    if (shown === this.shown) return;
    this.shown = shown;
    this.framed = false;
    this.map?.triggerRepaint();
  }

  /** Takes the objects to draw, converted with the next frame, which it asks for. */
  setObjects(items: readonly MapSceneItem[]): void {
    this.items = items;
    this.elevated = items.some((it) => Number.isFinite(it.elevation) && it.elevation !== 0);
    this.dirty = true;
    this.map?.triggerRepaint();
  }

  /** The hovered object, by its index in the items; null for none. */
  setHighlight(index: number | null): void {
    if (index === this.highlight) return;
    this.highlight = index;
    this.dirty = true;
    this.map?.triggerRepaint();
  }

  /**
   * The index, in the items, of the object under `x`, `y` (CSS px from the canvas's top left), or
   * within `tolerance` px of it, as the last frame's camera sees it (`hitBox`); null for none, and
   * before a frame since it was added or shown.
   */
  hit(x: number, y: number, tolerance: number): number | null {
    if (!this.framed) return null;
    this.convert();
    const clip = matrixAt(
      this.main,
      nearestWorldCopy(this.origin[0], this.centerX),
      this.origin[1],
      this.moved,
    );
    const at = hitBox(clip, this.corners, this.width, this.height, x, y, tolerance);
    return at === null ? null : this.slots[at].item;
  }

  /**
   * Added to the map's style: makes three.js's renderer on the context, unless it has one of this
   * context still (a style built anew, or a context lost and restored, which three.js follows by
   * itself).
   */
  onAdd(map: LayerMap, gl: Context): void {
    this.map = map;
    if (this.renderer && this.gl === gl) return;
    this.renderer?.dispose();
    this.renderer = null;
    this.gl = gl;
    try {
      this.renderer = this.createRenderer(gl, map.getCanvas());
      // MapLibre has drawn the map below: three.js must not clear it.
      this.renderer.autoClear = false;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.onError(`The map’s 3D objects cannot be drawn: ${reason}`);
    }
  }

  /** Removed from the map's style: frees what it made, the renderer last. */
  onRemove(): void {
    for (const { mesh } of this.faces.values()) {
      if (!mesh) continue;
      this.scene.remove(mesh);
      mesh.dispose();
    }
    this.faces.clear();
    for (const line of this.lines) this.scene.remove(line);
    this.lines.length = 0;
    for (const material of this.edgeMaterials.values()) material.dispose();
    this.edgeMaterials.clear();
    this.faceMaterial.dispose();
    this.hoverMaterial.dispose();
    this.box.faces.dispose();
    this.box.edges.dispose();
    this.renderer?.dispose();
    this.renderer = null;
    this.map = null;
    this.gl = null;
    this.framed = false;
    this.dirty = true;
  }

  /** Draws the objects while shown, converting them first where they changed. */
  render(gl: Context, args: CustomRenderMethodInput): void {
    const { renderer, map } = this;
    if (!renderer || !map || !this.shown) return;
    const center = map.getCenter();
    this.centerX = mercatorX(center.lng);
    // MapLibre draws every height by the scale at the view's center: as it moves north or south,
    // the ground under an elevated item moves, and the item with it.
    const groundPerMeter = heightPerMeter(center.lat);
    if (groundPerMeter !== this.groundPerMeter) {
      this.groundPerMeter = groundPerMeter;
      if (this.elevated) this.dirty = true;
    }
    this.convert();
    const main = args.defaultProjectionData.mainMatrix;
    for (let i = 0; i < 16; i++) this.main[i] = main[i];
    const canvas = map.getCanvas();
    this.width = parseFloat(canvas.style.width);
    this.height = parseFloat(canvas.style.height);
    this.framed = true;
    if (this.corners.length === 0) return;
    const clip = matrixAt(
      main,
      nearestWorldCopy(this.origin[0], this.centerX),
      this.origin[1],
      this.moved,
    );
    this.camera.projectionMatrix.fromArray(clip);
    // MapLibre's state is not three.js's: forget what three.js last set, draw into the whole
    // drawing buffer (never `setSize`, which would resize MapLibre's canvas), and leave the rest to
    // MapLibre, which sets its state anew after a custom layer.
    renderer.resetState();
    renderer.setViewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    renderer.render(this.scene, this.camera);
  }

  /**
   * The items into the scene, where they, the highlight or a template changed: the origin, each
   * drawn object's slot, its faces among its template's instances (or as the hovered one), its
   * edge line and its box for the hit test.
   */
  private convert(): void {
    if (!this.dirty) {
      for (const address of this.waiting) {
        if (this.store.template(address)) this.dirty = true;
      }
      if (!this.dirty) return;
    }
    this.dirty = false;
    this.waiting.clear();
    for (const group of this.faces.values()) group.count = group.filled = 0;
    const { items, origin } = this;
    const first = items.find((it) => Number.isFinite(it.lon) && Number.isFinite(it.lat));
    origin[0] = first ? mercatorX(first.lon) : 0;
    origin[1] = first ? mercatorY(first.lat) : 0;

    let drawn = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const template = this.templateOf(it);
      const size = objectSize(it, template.aspect, this.size);
      const slot = this.slot(drawn);
      if (!size || !objectMatrix(it, size, origin, slot.matrix, this.groundPerMeter)) continue;
      slot.item = i;
      slot.template = template;
      this.corners[drawn] = boxCorners(slot.matrix, slot.corners);
      if (i !== this.highlight) this.group(template).count++;
      drawn++;
    }
    this.corners.length = drawn;

    for (const [template, group] of this.faces) this.fit(template, group);
    this.hover.visible = false;
    for (let k = 0; k < drawn; k++) this.place(k);
    for (const { mesh } of this.faces.values()) {
      if (!mesh || mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    for (let k = drawn; k < this.lines.length; k++) this.lines[k].visible = false;
    this.scene.updateMatrixWorld();
  }

  /** The item's 3D model where it has one and it is there, else the box. */
  private templateOf(it: MapSceneItem): ModelTemplate {
    if (it.model === null) return this.box;
    const template = this.store.template(it.model);
    if (template) return template;
    this.waiting.add(it.model);
    return this.box;
  }

  /** The `k`th drawn object's faces and edges, from its slot. */
  private place(k: number): void {
    const { item, template, matrix } = this.slots[k];
    const { rgb } = this.items[item];
    this.matrix4.fromArray(matrix);
    this.color.setRGB(rgb[0], rgb[1], rgb[2], this.three.SRGBColorSpace);
    if (item === this.highlight) {
      this.hover.geometry = template.faces;
      this.hover.matrix.copy(this.matrix4);
      this.hover.matrixWorldNeedsUpdate = true;
      this.hoverMaterial.color.copy(this.color);
      this.hover.visible = true;
    } else {
      const group = this.faces.get(template)!;
      group.mesh!.setMatrixAt(group.filled, this.matrix4);
      group.mesh!.setColorAt(group.filled, this.color);
      group.filled++;
    }
    const line = this.line(k);
    line.geometry = template.edges;
    line.material = this.edgeMaterial(rgb);
    line.matrix.copy(this.matrix4);
    line.matrixWorldNeedsUpdate = true;
    line.visible = true;
  }

  /**
   * The group's mesh, holding its count: made anew, at twice the count, where it holds too few;
   * shown only while it draws any.
   */
  private fit(template: ModelTemplate, group: FaceGroup): void {
    const { three } = this;
    if (group.count > (group.mesh?.instanceMatrix.count ?? 0)) {
      if (group.mesh) {
        this.scene.remove(group.mesh);
        group.mesh.dispose();
      }
      const capacity = 2 * group.count;
      const mesh = this.placed(
        new three.InstancedMesh(template.faces, this.faceMaterial, capacity),
      );
      mesh.instanceMatrix.setUsage(three.DynamicDrawUsage);
      mesh.instanceColor = new three.InstancedBufferAttribute(new Float32Array(3 * capacity), 3);
      mesh.instanceColor.setUsage(three.DynamicDrawUsage);
      this.scene.add(mesh);
      group.mesh = mesh;
    }
    if (!group.mesh) return;
    group.mesh.count = group.count;
    group.mesh.visible = group.count > 0;
  }

  private group(template: ModelTemplate): FaceGroup {
    let group = this.faces.get(template);
    if (!group) {
      group = { mesh: null, count: 0, filled: 0 };
      this.faces.set(template, group);
    }
    return group;
  }

  private slot(k: number): Slot {
    this.slots[k] ??= {
      item: -1,
      template: this.box,
      matrix: new Float64Array(16),
      corners: new Float64Array(24),
    };
    return this.slots[k];
  }

  private line(k: number): LineSegments {
    if (!this.lines[k]) {
      this.lines[k] = this.placed(new this.three.LineSegments());
      this.scene.add(this.lines[k]);
    }
    return this.lines[k];
  }

  private edgeMaterial(rgb: NeatRgb): LineBasicMaterial {
    const key = colorKey(rgb);
    let material = this.edgeMaterials.get(key);
    if (!material) {
      material = new this.three.LineBasicMaterial();
      material.color.setRGB(rgb[0], rgb[1], rgb[2], this.three.SRGBColorSpace);
      this.edgeMaterials.set(key, material);
    }
    return material;
  }

  /** The faces' look at `opacity`: see-through, unlit, double-sided, writing no depth. */
  private faceLook(opacity: number): MeshBasicMaterial {
    return new this.three.MeshBasicMaterial({
      transparent: true,
      opacity,
      depthWrite: false,
      side: this.three.DoubleSide,
    });
  }

  /**
   * `object` placed by its matrix alone, which the layer sets, and never culled: the camera's
   * projection matrix is MapLibre's whole matrix, so three.js's view frustum would be wrong.
   */
  private placed<T extends Mesh | LineSegments>(object: T): T {
    object.matrixAutoUpdate = false;
    object.frustumCulled = false;
    return object;
  }
}
