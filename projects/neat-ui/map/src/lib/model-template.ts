/*
 * The geometry the 3D view draws an object with, and the store that loads each 3D model's file once.
 *
 * A template is one position-only geometry in the unit frame `objectMatrix` expects: centered on
 * its bounding box, 1 long (x), 1 wide (y) and 1 tall (z), front toward +x, z up. A 3D model's
 * template is made from a loaded glTF scene; the box's from a cube. three.js is given to every
 * function, so nothing here imports it as a value: the map loads it on the first tilt.
 */

import type { BufferAttribute, BufferGeometry, Mesh, Object3D } from 'three';

import type { ModelAspect } from './scene-geometry';

/** three.js's module, which the map loads on the first tilt and hands to what needs it. */
export type Three = typeof import('three');
/** three.js's addon that merges geometries into one. */
export type MergeGeometries =
  (typeof import('three/addons/utils/BufferGeometryUtils.js'))['mergeGeometries'];

/** The angle between faces, in degrees, above which the edges of a template are drawn. */
export const EDGE_THRESHOLD = 30;

/** What the 3D layer draws one kind of object with. */
export interface ModelTemplate {
  /** The faces, position only, in the unit frame. */
  readonly faces: BufferGeometry;
  /** The faces' edges where they meet at more than `EDGE_THRESHOLD`. */
  readonly edges: BufferGeometry;
  /** The model's length and width in its heights; null for the box. */
  readonly aspect: ModelAspect | null;
}

/** The unit cube. */
export function boxTemplate(three: Three): ModelTemplate {
  const faces = new three.BoxGeometry(1, 1, 1);
  faces.deleteAttribute('normal');
  faces.deleteAttribute('uv');
  return { faces, edges: new three.EdgesGeometry(faces, EDGE_THRESHOLD), aspect: null };
}

/**
 * The template of a loaded glTF scene. A glTF stands y up with its front along +z: the scene is
 * stood up (z up, front along -y) and turned a quarter to front +x. Every mesh's world transform
 * is baked into a copy of its positions as 32-bit floats (positions stored as normalized or
 * quantized integers, as `KHR_mesh_quantization` has them, read as their values; the other
 * attributes are dropped, so meshes that differ in them merge), the copies are merged, centered
 * and scaled to the unit box, and the model's proportions recorded. A skinned or instanced mesh is
 * baked once, as it stands in its bind pose: the template is one shape. Throws for a scene without
 * a mesh or without volume.
 */
export function modelTemplate(
  three: Three,
  scene: Object3D,
  mergeGeometries: MergeGeometries,
): ModelTemplate {
  scene.updateMatrixWorld(true);
  const stand = new three.Matrix4()
    .makeRotationZ(Math.PI / 2)
    .multiply(new three.Matrix4().makeRotationX(Math.PI / 2));
  const parts: BufferGeometry[] = [];
  scene.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const part = new three.BufferGeometry();
    part.setAttribute('position', floatPositions(three, mesh.geometry));
    part.setIndex(mesh.geometry.index?.clone() ?? null);
    const flat = part.index ? part.toNonIndexed() : part;
    if (flat !== part) part.dispose();
    flat.applyMatrix4(new three.Matrix4().multiplyMatrices(stand, mesh.matrixWorld));
    parts.push(flat);
  });
  if (parts.length === 0) throw new Error('it has no mesh');
  const faces = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  if (!faces) throw new Error('its meshes cannot be merged');

  faces.computeBoundingBox();
  const bounds = faces.boundingBox!;
  const size = bounds.getSize(new three.Vector3());
  // Rounding in the transforms leaves a flat model a sliver of height, so "none" is relative.
  const least = 1e-6 * Math.max(size.x, size.y, size.z);
  if (!(size.x > least && size.y > least && size.z > least)) {
    faces.dispose();
    throw new Error('its bounding box has no height, length or width');
  }
  const center = bounds.getCenter(new three.Vector3());
  faces.translate(-center.x, -center.y, -center.z);
  faces.scale(1 / size.x, 1 / size.y, 1 / size.z);
  faces.computeBoundingBox();
  return {
    faces,
    edges: new three.EdgesGeometry(faces, EDGE_THRESHOLD),
    aspect: { length: size.x / size.z, width: size.y / size.z },
  };
}

/**
 * The geometry's positions as 32-bit floats: read through the attribute, which takes a normalized
 * integer to its value and an interleaved one out of its buffer, so a transform written back is
 * neither rounded to integers nor wrapped past their range.
 */
function floatPositions(three: Three, geometry: BufferGeometry): BufferAttribute {
  const given = geometry.getAttribute('position');
  const floats = new Float32Array(3 * given.count);
  for (let i = 0; i < given.count; i++) {
    floats[3 * i] = given.getX(i);
    floats[3 * i + 1] = given.getY(i);
    floats[3 * i + 2] = given.getZ(i);
  }
  return new three.BufferAttribute(floats, 3);
}

/**
 * The templates of the 3D models an app names, each address loaded once. `template` starts the
 * load on its first ask and answers null until the model is there and for good after a failure,
 * which `onError` says once and which is never tried again; `onLoaded` is told as each model
 * arrives, so the layer draws again.
 */
export class ModelStore {
  private readonly templates = new Map<string, ModelTemplate | null>();
  private disposed = false;

  constructor(
    private readonly three: Three,
    private readonly mergeGeometries: MergeGeometries,
    private readonly load: (address: string) => Promise<Object3D>,
    private readonly onLoaded: () => void,
    private readonly onError: (message: string) => void,
  ) {}

  template(address: string): ModelTemplate | null {
    if (!this.templates.has(address)) {
      this.templates.set(address, null);
      // A throwing `onLoaded` is no failed load: it is reported as any uncaught error.
      this.start(address).catch((error: unknown) => reportError(error));
    }
    return this.templates.get(address) ?? null;
  }

  /** Frees every geometry; a load still on its way is dropped when it arrives. */
  dispose(): void {
    this.disposed = true;
    for (const template of this.templates.values()) {
      template?.faces.dispose();
      template?.edges.dispose();
    }
    this.templates.clear();
  }

  private async start(address: string): Promise<void> {
    let template: ModelTemplate;
    try {
      template = modelTemplate(this.three, await this.load(address), this.mergeGeometries);
    } catch (error) {
      if (this.disposed) return;
      const reason = error instanceof Error ? error.message : String(error);
      this.onError(
        `The 3D model at ${address} could not be loaded: ${reason}; its label's objects are drawn as boxes.`,
      );
      return;
    }
    if (this.disposed) {
      template.faces.dispose();
      template.edges.dispose();
      return;
    }
    this.templates.set(address, template);
    this.onLoaded();
  }
}
