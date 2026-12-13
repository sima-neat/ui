// `npm run build:copy`, the last step of `npm run build`: copies into dist/neat-ui what the package
// carries from outside the library's folder, since ng-packagr copies no asset from there:
// - the kit's license and the third-party notices, from the repository's root;
// - MapLibre's worker, from the installed maplibre-gl, into the map's folder (`assets/neat-map`)
//   beside the label fonts. It is copied at build time, never committed, so it is always the
//   worker of the MapLibre the map's module was built with.
// check:dist fails a package without them, or with a worker that is not the installed one.
import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { INSTALLED_MAP_WORKER, LEGAL_FILES, MAP_WORKER } from './check-dist.mjs';

const ROOT = new URL('../', import.meta.url);
const DIST = new URL('../dist/neat-ui/', import.meta.url);
const MAP_FOLDER = new URL('assets/neat-map/', DIST);

for (const name of LEGAL_FILES) {
  copyFileSync(fileURLToPath(new URL(name, ROOT)), fileURLToPath(new URL(name, DIST)));
}
mkdirSync(MAP_FOLDER, { recursive: true });
copyFileSync(INSTALLED_MAP_WORKER, fileURLToPath(new URL(MAP_WORKER, MAP_FOLDER)));
