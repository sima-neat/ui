/*
 * three.js and the 3D layers' addons, loaded once per page on the first tilt or navigation pose.
 * Dynamic imports keep the chunks off the initial load of flat maps without a chevron.
 */
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import type { MergeGeometries, Three } from './model-template';

/** What the 3D layer is made with: three.js, its glTF loader and its geometry merge. */
export interface ThreeModules {
  readonly three: Three;
  readonly GLTFLoader: typeof GLTFLoader;
  readonly mergeGeometries: MergeGeometries;
}

/** The page's one load, shared across maps for their lifetime. */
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
