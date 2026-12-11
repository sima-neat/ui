import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import {
  END,
  licenseText,
  NOTICES_FILE,
  START,
  WORKER_BUNDLES,
  withSection,
  workerDependencies,
  workerImports,
  workerSection,
} from './maplibre-notices.mjs';

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A package folder in a temp dir; `files` maps a file name to its content. */
function packageWith(files) {
  const root = mkdtempSync(join(tmpdir(), 'maplibre-notices-'));
  roots.push(root);
  mkdirSync(root, { recursive: true });
  for (const [name, content] of Object.entries(files)) writeFileSync(join(root, name), content);
  return root;
}

test('lists every package the worker imports, and only those or what they depend on', () => {
  const imports = workerImports();
  // The worker's entry reaches a good part of MapLibre: the list is no accident of a bad walk.
  assert.ok(imports.has('earcut') && imports.has('@maplibre/maplibre-gl-style-spec'));
  for (const name of imports) assert.ok(WORKER_BUNDLES.includes(name), `${name} is not listed`);
  const reachable = new Set([...imports, ...workerDependencies(imports)]);
  for (const name of WORKER_BUNDLES) assert.ok(reachable.has(name), `${name} is no import`);
});

test('takes a package’s LICENSE file, or the License section of its README', () => {
  assert.equal(
    licenseText(packageWith({ 'LICENSE.md': 'ISC License\r\n\r\nCopyright x  \n' })),
    'ISC License\n\nCopyright x',
  );
  const readme =
    '# hash\n\nUse it.\n\n## License (MIT)\n\nCopyright (c) 2011 Someone\n\nPermission...\n';
  assert.equal(
    licenseText(packageWith({ 'README.md': readme })),
    'Copyright (c) 2011 Someone\n\nPermission...',
  );
  assert.throws(() => licenseText(packageWith({ 'README.md': '# none\n' })), /no license/);
});

test('replaces only what lies between the markers', () => {
  const file = `# Notices\n\nbefore\n\n${START}\nold\n${END}\n\nafter\n`;
  assert.equal(
    withSection(file, 'new\n'),
    `# Notices\n\nbefore\n\n${START}\nnew\n${END}\n\nafter\n`,
  );
  assert.throws(() => withSection('# Notices\n', 'new\n'), /markers/);
});

test('THIRD-PARTY-NOTICES.md holds the license of every package the worker bundles, as installed', () => {
  const notices = readFileSync(NOTICES_FILE, 'utf8');
  const section = workerSection();
  assert.equal(notices, withSection(notices, section), 'stale: run `npm run notices`');
  for (const name of WORKER_BUNDLES) assert.ok(section.includes(`### ${name} `), name);
});
