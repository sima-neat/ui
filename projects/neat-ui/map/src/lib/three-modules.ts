/*
 * three.js and the two addons the 3D layer needs, loaded on the map's first tilt and once per page:
 * a flat map, the start of every map, carries none of it. Dynamic imports, so a build makes them a
 * chunk of their own that only a tilted map fetches.
 */
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { MergeGeometries, Three } from './model-template';

/** What the 3D layer is made with: three.js, its glTF loader and its geometry merge. */
export interface ThreeModules {
  readonly three: Three;
  readonly GLTFLoader: typeof GLTFLoader;
  readonly mergeGeometries: MergeGeometries;
}

/** The page's one load, started by the first tilt of any map; a failed one is not tried again. */
let threeLoading: Promise<ThreeModules> | null = null;

/** three.js and its addons, loaded the first time it is asked and the same promise after that. */
export function loadThree(): Promise<ThreeModules> {
  threeLoading ??= Promise.all([
    import('three'),
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]).then(([three, gltf, utils]) => ({
    three,
    GLTFLoader: gltf.GLTFLoader,
    mergeGeometries: utils.mergeGeometries,
  }));
  return threeLoading;
}
