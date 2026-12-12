import * as three from 'three';
import { describe, expect, it, vi } from 'vitest';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxTemplate, EDGE_THRESHOLD, ModelStore, modelTemplate } from './model-template';

const mesh = (geometry: three.BufferGeometry): three.Mesh => new three.Mesh(geometry);

/** A y-up scene as a glTF car has: front along +z, two meshes, one moved and one turned. */
function carScene(): three.Group {
  const scene = new three.Group();
  // The body: 2 wide (x), 1 tall (y), 4 long (z).
  scene.add(mesh(new three.BoxGeometry(2, 1, 4)));
  // A roof block, moved up and toward the front.
  const roof = mesh(new three.BoxGeometry(1, 1, 1));
  roof.position.set(0, 1, 1);
  scene.add(roof);
  // A spoiler, turned a quarter about y, 2 long (z after the turn) and thin.
  const spoiler = mesh(new three.BoxGeometry(2, 0.2, 0.2));
  spoiler.rotation.y = Math.PI / 2;
  spoiler.position.set(0, 0.5, -1);
  scene.add(spoiler);
  return scene;
}

const boundsOf = (geometry: three.BufferGeometry): three.Box3 => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};

describe('boxTemplate', () => {
  it('is the unit cube with its 12 edges', () => {
    const t = boxTemplate(three);
    const bounds = boundsOf(t.faces);
    expect(bounds.min.toArray()).toEqual([-0.5, -0.5, -0.5]);
    expect(bounds.max.toArray()).toEqual([0.5, 0.5, 0.5]);
    expect(t.edges.getAttribute('position').count).toBe(24);
    expect(t.aspect).toBeNull();
    t.faces.dispose();
    t.edges.dispose();
  });
});

describe('modelTemplate', () => {
  it('merges the meshes into one unit box, front at +x, z up', () => {
    const t = modelTemplate(three, carScene(), mergeGeometries);
    const bounds = boundsOf(t.faces);
    for (const v of [...bounds.min.toArray(), ...bounds.max.toArray()].map(Math.abs)) {
      expect(v).toBeCloseTo(0.5, 6);
    }
    // Stood up and turned, the scene is 4 long (x), 2 wide (y) and 2 tall (z): the roof sits on
    // the body, 1 above its top half.
    expect(t.aspect!.length).toBeCloseTo(2, 6);
    expect(t.aspect!.width).toBeCloseTo(1, 6);
    expect(t.edges.getAttribute('position').count).toBeGreaterThan(0);
  });

  it('puts the front at +x: the roof, ahead of the middle, lands at positive x', () => {
    const t = modelTemplate(three, carScene(), mergeGeometries);
    const position = t.faces.getAttribute('position');
    // The roof's top face is the highest geometry; find the points at the top and take their x.
    let topX = 0;
    let count = 0;
    for (let i = 0; i < position.count; i++) {
      if (position.getZ(i) > 0.499) {
        topX += position.getX(i);
        count++;
      }
    }
    expect(count).toBeGreaterThan(0);
    expect(topX / count).toBeGreaterThan(0);
  });

  it('keeps only positions, so meshes with other attributes merge, indexed or not', () => {
    const scene = new three.Group();
    scene.add(mesh(new three.BoxGeometry(1, 1, 1))); // indexed, normals and UVs
    scene.add(mesh(new three.BoxGeometry(1, 1, 1).toNonIndexed().deleteAttribute('uv')));
    const t = modelTemplate(three, scene, mergeGeometries);
    expect(Object.keys(t.faces.attributes)).toEqual(['position']);
  });

  it('bakes the scene’s own transform in', () => {
    const scene = new three.Group();
    scene.position.set(5, 0, 0);
    scene.scale.setScalar(3);
    scene.add(mesh(new three.BoxGeometry(2, 1, 4)));
    const t = modelTemplate(three, scene, mergeGeometries);
    // 4 long, 2 wide and 1 tall, as the body is, whatever the scene's own scale.
    expect(t.aspect!.length).toBeCloseTo(4, 6);
    expect(t.aspect!.width).toBeCloseTo(2, 6);
  });

  it('refuses a model without height or without a mesh', () => {
    const flat = new three.Group();
    flat.add(mesh(new three.PlaneGeometry(2, 4).rotateX(-Math.PI / 2)));
    expect(() => modelTemplate(three, flat, mergeGeometries)).toThrowError(/height/);
    expect(() => modelTemplate(three, new three.Group(), mergeGeometries)).toThrowError(/mesh/);
  });

  it('draws edges only where faces meet at more than the threshold', () => {
    const cube = new three.Group();
    cube.add(mesh(new three.BoxGeometry(1, 1, 1)));
    const t = modelTemplate(three, cube, mergeGeometries);
    expect(EDGE_THRESHOLD).toBe(30);
    expect(t.edges.getAttribute('position').count).toBe(24);
  });
});

describe('ModelStore', () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve));

  it('loads an address once, says it is loaded once, and returns the template after', async () => {
    const load = vi.fn(() => Promise.resolve(carScene()));
    const onLoaded = vi.fn();
    const store = new ModelStore(three, mergeGeometries, load, onLoaded, vi.fn());
    expect(store.template('a.glb')).toBeNull();
    expect(store.template('a.glb')).toBeNull();
    await flush();
    expect(load).toHaveBeenCalledTimes(1);
    expect(onLoaded).toHaveBeenCalledTimes(1);
    const t = store.template('a.glb');
    expect(t).not.toBeNull();
    expect(store.template('a.glb')).toBe(t);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('says a rejected load once and never tries again', async () => {
    const load = vi.fn(() => Promise.reject(new Error('404')));
    const onError = vi.fn();
    const onLoaded = vi.fn();
    const store = new ModelStore(three, mergeGeometries, load, onLoaded, onError);
    store.template('x.glb');
    await flush();
    expect(store.template('x.glb')).toBeNull();
    expect(store.template('x.glb')).toBeNull();
    expect(load).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      'The 3D model at x.glb could not be loaded: 404; its label’s objects are drawn as boxes.',
    );
    expect(onLoaded).not.toHaveBeenCalled();
  });

  it('counts a model that cannot be normalized as a failed load', async () => {
    const flat = new three.Group();
    flat.add(mesh(new three.PlaneGeometry(2, 4).rotateX(-Math.PI / 2)));
    const onError = vi.fn();
    const store = new ModelStore(
      three,
      mergeGeometries,
      () => Promise.resolve(flat),
      vi.fn(),
      onError,
    );
    store.template('flat.glb');
    await flush();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(store.template('flat.glb')).toBeNull();
  });

  it('frees its geometries on dispose, and ignores a load that finishes after', async () => {
    const store = new ModelStore(
      three,
      mergeGeometries,
      () => Promise.resolve(carScene()),
      vi.fn(),
      vi.fn(),
    );
    store.template('a.glb');
    await flush();
    const t = store.template('a.glb')!;
    const disposed = vi.fn();
    t.faces.addEventListener('dispose', disposed);
    t.edges.addEventListener('dispose', disposed);
    store.dispose();
    expect(disposed).toHaveBeenCalledTimes(2);

    const onLoaded = vi.fn();
    let finish!: (scene: three.Group) => void;
    const late = new ModelStore(
      three,
      mergeGeometries,
      () => new Promise<three.Group>((resolve) => (finish = resolve)),
      onLoaded,
      vi.fn(),
    );
    late.template('b.glb');
    late.dispose();
    finish(carScene());
    await flush();
    expect(onLoaded).not.toHaveBeenCalled();
    expect(late.template('b.glb')).toBeNull();
  });
});
