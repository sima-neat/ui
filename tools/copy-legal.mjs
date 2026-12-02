// `npm run build:legal`, the last step of `npm run build`: copies the kit's license and the
// third-party notices from the repository's root into dist/neat-ui, since ng-packagr copies no
// asset from outside the library's folder. check:dist fails a package without them.
import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LEGAL_FILES } from './check-dist.mjs';

const ROOT = new URL('../', import.meta.url);
const DIST = new URL('../dist/neat-ui/', import.meta.url);

for (const name of LEGAL_FILES) {
  copyFileSync(fileURLToPath(new URL(name, ROOT)), fileURLToPath(new URL(name, DIST)));
}
