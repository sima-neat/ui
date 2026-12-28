import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, test } from 'node:test';
import {
  DEV_ONLY,
  findProblems,
  INSTALLED_MAP_WORKER,
  LEGAL_FILES,
  MAP_GLYPHS,
  MAP_EXTRAS_PROFILE,
  MAP_MODELS,
  MAP_REGION_BIN,
  MAP_REGION_FILES,
  MAP_WORKER,
  SEAM_NAMES,
  SECONDARY_ENTRIES,
  seamNames,
} from './check-dist.mjs';

const PRIMARY = 'fesm2022/sima-palette-ui.mjs';
const SEGMENTED = 'fesm2022/sima-palette-ui-segmented.mjs';
const STYLESHEET = 'styles/neat-ui.tailwind.css';
const FAVICON = 'assets/favicon.svg';
/** The map's folder in the package: its glyphs and MapLibre's worker. */
const MAP_FOLDER = 'assets/neat-map';
const WORKER = `${MAP_FOLDER}/${MAP_WORKER}`;

const roots = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** Writes a dist tree to a temp dir; `files` maps a path under it to its content. */
function distWith(files) {
  const root = mkdtempSync(join(tmpdir(), 'check-dist-'));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

/** A secondary entry's FESM, which carries the selectors the primary must not. */
const entryFesm = (name) => `fesm2022/sima-palette-ui-${name}.mjs`;

const SHIPPABLE = {
  [PRIMARY]: 'export class NeatButton {}\n',
  ...Object.fromEntries(
    Object.entries(SECONDARY_ENTRIES).map(([name, selectors]) => [
      entryFesm(name),
      selectors.map((selector) => `selector: "${selector}"\n`).join(''),
    ]),
  ),
  [STYLESHEET]: '.flex{display:flex}\n',
  [FAVICON]: '<svg xmlns="http://www.w3.org/2000/svg"></svg>\n',
  ...Object.fromEntries(LEGAL_FILES.map((name) => [name, `${name}\n`])),
  ...Object.fromEntries(MAP_GLYPHS.map((name) => [`${MAP_FOLDER}/glyphs/${name}`, 'glyphs'])),
  [WORKER]: readFileSync(INSTALLED_MAP_WORKER),
  ...Object.fromEntries(MAP_MODELS.map((name) => [`${MAP_FOLDER}/models/${name}`, 'models'])),
  [MAP_EXTRAS_PROFILE]: 'profile',
  ...Object.fromEntries(
    MAP_REGION_FILES.map((name) => [name, "import { PMTiles } from 'pmtiles';"]),
  ),
  'package.json': JSON.stringify({ name: '@sima-palette/ui', bin: MAP_REGION_BIN }),
};

/** The folders beside the primary's `src` that hold an ng-package.json: the kit's secondary entries. */
const LIBRARY = fileURLToPath(new URL('../projects/neat-ui', import.meta.url));
const entryFolders = readdirSync(LIBRARY, { withFileTypes: true })
  .filter(
    (entry) => entry.isDirectory() && existsSync(join(LIBRARY, entry.name, 'ng-package.json')),
  )
  .map((entry) => entry.name);

test('check-dist lists every kit entry point that is not the primary', () => {
  assert.deepEqual(Object.keys(SECONDARY_ENTRIES).sort(), entryFolders.sort());
});

test('check-dist fails when a listed secondary entry FESM is missing', () => {
  for (const name of Object.keys(SECONDARY_ENTRIES)) {
    const { [entryFesm(name)]: _entry, ...withoutEntry } = SHIPPABLE;
    const problems = findProblems(distWith(withoutEntry));
    assert.equal(problems.length, 1, name);
    assert.match(problems[0], new RegExp(`sima-palette-ui-${name}\\.mjs is missing`), name);
    assert.match(problems[0], new RegExp(`@sima-palette/ui/${name} entry point`), name);
  }
});

test('check-dist fails when the primary FESM contains a moved selector such as "neat-segmented"', () => {
  const problems = findProblems(
    distWith({ ...SHIPPABLE, [PRIMARY]: 'selector: "neat-segmented"\n' }),
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sima-palette-ui\.mjs contains "neat-segmented"/);
  assert.match(problems[0], /@sima-palette\/ui\/segmented/);
});

test('check-dist fails when the primary FESM contains any selector of an entry, not only its first', () => {
  const problems = findProblems(distWith({ ...SHIPPABLE, [PRIMARY]: 'selector: "neat-tab"\n' }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /contains "neat-tab"; that code belongs in @sima-palette\/ui\/tabs/);
});

test('check-dist fails when the primary FESM contains the string "neat-video-tile"', () => {
  const problems = findProblems(
    distWith({ ...SHIPPABLE, [PRIMARY]: 'selector: "neat-video-tile"\n' }),
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sima-palette-ui\.mjs contains "neat-video-tile"/);
});

test('check-dist fails when the primary FESM is missing', () => {
  const { [PRIMARY]: _primary, ...withoutPrimary } = SHIPPABLE;
  const problems = findProblems(distWith(withoutPrimary));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sima-palette-ui\.mjs is missing/);
});

test('check-dist fails when the compiled stylesheet is missing', () => {
  const { [STYLESHEET]: _css, ...withoutCss } = SHIPPABLE;
  const problems = findProblems(distWith(withoutCss));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /neat-ui\.tailwind\.css is missing/);
});

test('check-dist fails when the favicon is missing', () => {
  const { [FAVICON]: _icon, ...withoutFavicon } = SHIPPABLE;
  const problems = findProblems(distWith(withoutFavicon));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /assets\/favicon\.svg is missing/);
});

test('check-dist fails when a label font of the map is missing', () => {
  assert.equal(MAP_GLYPHS.length, 25);
  assert.ok(MAP_GLYPHS.includes('OFL.txt'));
  const name = `${MAP_FOLDER}/glyphs/Noto Sans Bold/8448-8703.pbf`;
  const { [name]: _glyphs, ...without } = SHIPPABLE;
  const problems = findProblems(distWith(without));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /neat-map\/glyphs\/Noto Sans Bold\/8448-8703\.pbf is missing/);
});

test('check-dist fails when MapLibre’s worker is missing', () => {
  assert.match(INSTALLED_MAP_WORKER, /maplibre-gl\/dist\/maplibre-gl-worker\.mjs$/);
  const { [WORKER]: _worker, ...without } = SHIPPABLE;
  const problems = findProblems(distWith(without));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /neat-map\/maplibre-gl-worker\.mjs is missing/);
});

test('check-dist fails when a model of the map or its license is missing', () => {
  assert.deepEqual([...MAP_MODELS].sort(), ['License.txt', 'navigation-chevron.glb', 'sedan.glb']);
  for (const name of MAP_MODELS) {
    const { [`${MAP_FOLDER}/models/${name}`]: _model, ...without } = SHIPPABLE;
    const problems = findProblems(distWith(without));
    assert.equal(problems.length, 1, name);
    assert.match(problems[0], new RegExp(`neat-map/models/${name.replace('.', '\\.')} is missing`));
  }
});

test('check-dist fails when the map’s extras profile is missing, which the package ships', () => {
  assert.equal(MAP_EXTRAS_PROFILE, 'planetiler/neat-map-extras.yml');
  assert.ok(
    existsSync(
      fileURLToPath(new URL(`../projects/neat-ui/${MAP_EXTRAS_PROFILE}`, import.meta.url)),
    ),
  );
  const { [MAP_EXTRAS_PROFILE]: _profile, ...without } = SHIPPABLE;
  const problems = findProblems(distWith(without));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /planetiler\/neat-map-extras\.yml is missing/);
});

test('check-dist fails when a file of the map region command is missing', () => {
  assert.ok(MAP_REGION_FILES.includes('bin/neat-map-region.mjs'));
  assert.ok(MAP_REGION_FILES.includes('bin/map-regions.json'));
  assert.ok(MAP_REGION_FILES.includes('bin/map-region/main.mjs'));
  for (const name of MAP_REGION_FILES) {
    const { [name]: _file, ...without } = SHIPPABLE;
    const problems = findProblems(distWith(without));
    assert.equal(problems.length, 1, name);
    assert.ok(problems[0].endsWith(`${name} is missing`), problems[0]);
  }
});

test('check-dist fails when the package’s manifest does not name the map region command', () => {
  assert.deepEqual(MAP_REGION_BIN, { 'neat-map-region': 'bin/neat-map-region.mjs' });
  for (const manifest of [undefined, '{"name":"@sima-palette/ui"}', '{"bin":{"other":"x.mjs"}}']) {
    const { 'package.json': _manifest, ...without } = SHIPPABLE;
    const problems = findProblems(
      distWith(manifest ? { ...without, 'package.json': manifest } : without),
    );
    assert.equal(problems.length, 1, String(manifest));
    assert.match(
      problems[0],
      /package\.json has the bin entry .*, not \{"neat-map-region":"bin\/neat-map-region\.mjs"\}/,
    );
  }
});

test('check-dist lets the map region command import pmtiles, which no app bundles', () => {
  assert.deepEqual(findProblems(distWith(SHIPPABLE)), []);
  const problems = findProblems(
    distWith({ ...SHIPPABLE, 'fesm2022/sima-palette-ui-chat.mjs': "import 'pmtiles';" }),
  );
  assert.ok(problems.some((problem) => /names MapLibre, pmtiles or three/.test(problem)));
});

test('check-dist fails when MapLibre’s worker is not the installed maplibre-gl’s', () => {
  const problems = findProblems(distWith({ ...SHIPPABLE, [WORKER]: 'self.onmessage = () => {};' }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /maplibre-gl-worker\.mjs is not the installed maplibre-gl's worker/);
});

test('check-dist fails when the license or the third-party notices are missing', () => {
  assert.deepEqual(LEGAL_FILES, ['LICENSE', 'THIRD-PARTY-NOTICES.md']);
  for (const name of LEGAL_FILES) {
    const { [name]: _file, ...without } = SHIPPABLE;
    const problems = findProblems(distWith(without));
    assert.equal(problems.length, 1);
    assert.ok(problems[0].includes(`${name} is missing`), problems[0]);
  }
});

test('check-dist fails when any file references the helm alias', () => {
  const problems = findProblems(
    distWith({ ...SHIPPABLE, [SEGMENTED]: 'import "@neat-ui/helm/button";\n' }),
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sima-palette-ui-segmented\.mjs references @neat-ui\/helm/);
});

test('check-dist fails when any file imports a dev-only package', () => {
  assert.deepEqual(DEV_ONLY, [
    'ngx-vflow',
    'd3-drag',
    'playwright',
    'playwright-core',
    'source-map',
    'sharp',
    'lucide-static',
  ]);
  const imports = [
    (name) => `import { x } from '${name}';\n`,
    (name) => `export * from "${name}/sub/path.js";\n`,
    (name) => `const x = await import('${name}');\n`,
    (name) => `{ "dependencies": { "${name}": "^1.0.0" } }\n`,
  ];
  for (const name of DEV_ONLY) {
    for (const source of imports) {
      const problems = findProblems(distWith({ ...SHIPPABLE, [SEGMENTED]: source(name) }));
      assert.equal(problems.length, 1, source(name));
      assert.match(problems[0], new RegExp(`sima-palette-ui-segmented\\.mjs references ${name},`));
      assert.match(problems[0], /a dev dependency no app installs/);
    }
  }
});

test('check-dist leaves alone names that only start with a dev-only one', () => {
  const source = [
    "import { x } from 'source-map-js';",
    "import { y } from 'd3-dragging';",
    "import { z } from 'lucide';",
    '//# sourceMappingURL=sima-palette-ui.mjs.map',
    '// a source-map comment, not an import',
  ].join('\n');
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, [SEGMENTED]: source })), []);
});

const DIAGRAM = 'fesm2022/sima-palette-ui-diagram.mjs';
const DIAGRAM_TYPES = 'types/sima-palette-ui-diagram.d.ts';

test('check-dist reads the names the diagram’s bench seam exports from the seam itself', () => {
  const source = [
    "export { drawLevel, type DrawnEdge } from './lib/drawing';",
    "export type { Rect } from './lib/layout';",
    'export {',
    '  DIAGRAM_MESSAGES_CONTEXT,',
    '  type DotFrameProbe,',
    "} from './lib/messages/context';",
    "export { MAX_DOTS as CAP } from './lib/messages/dot-model';",
  ].join('\n');
  assert.deepEqual(seamNames(source), [
    'drawLevel',
    'DrawnEdge',
    'Rect',
    'DIAGRAM_MESSAGES_CONTEXT',
    'DotFrameProbe',
    'CAP',
  ]);
  for (const name of ['drawLevel', 'DIAGRAM_MESSAGES_CONTEXT', 'DOT_FRAME_PROBE', 'MAX_DOTS']) {
    assert.ok(SEAM_NAMES.includes(name), name);
  }
});

test('check-dist fails when the package exports a name of the bench seam', () => {
  const exporting = [
    [DIAGRAM, 'const MAX_DOTS = 16384;\nexport { NeatDiagramView, MAX_DOTS };\n', 'MAX_DOTS'],
    [DIAGRAM, 'export { drawLevel as draw };\n', 'drawLevel'],
    [DIAGRAM_TYPES, 'export declare const DOT_FRAME_PROBE: unknown;\n', 'DOT_FRAME_PROBE'],
    [DIAGRAM_TYPES, 'export type { NeatDiagram, DiagramTransform };\n', 'DiagramTransform'],
    [DIAGRAM_TYPES, 'export declare function placeNotes(): void;\n', 'placeNotes'],
  ];
  for (const [file, source, name] of exporting) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [file]: source }));
    assert.equal(problems.length, 1, source);
    assert.match(problems[0], new RegExp(`exports ${name}, .*bench seam`), source);
  }
});

test('check-dist leaves another entry alone that exports a name the seam also has', () => {
  // The video entry may well export its own `Rect` one day: not the diagram's seam.
  const video = 'fesm2022/sima-palette-ui-video.mjs';
  const videoTypes = 'types/sima-palette-ui-video.d.ts';
  assert.ok(SEAM_NAMES.includes('Rect'));
  const exports = {
    [video]: 'class Rect {}\nexport { Rect, DrawnEdge };\n',
    [videoTypes]: 'export interface Rect { x: number }\nexport declare const MAX_DOTS = 1;\n',
  };
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, ...exports })), []);
  // The same names are refused in the diagram's files.
  const problems = findProblems(
    distWith({ ...SHIPPABLE, [DIAGRAM_TYPES]: 'export interface Rect { x: number }\n' }),
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /exports Rect, .*bench seam/);
});

test('check-dist fails when the package names the bench seam’s file', () => {
  const map = '{"sources":["../../projects/neat-ui/diagram/src/bench-seam.ts"]}';
  const problems = findProblems(distWith({ ...SHIPPABLE, [`${DIAGRAM}.map`]: map }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /sima-palette-ui-diagram\.mjs\.map names bench-seam/);
  // Package-wide: another entry's map is no exception.
  const other = findProblems(
    distWith({ ...SHIPPABLE, 'fesm2022/sima-palette-ui-video.mjs.map': map }),
  );
  assert.equal(other.length, 1);
  assert.match(other[0], /sima-palette-ui-video\.mjs\.map names bench-seam/);
});

test('check-dist leaves alone the seam’s names where the package uses them without exporting', () => {
  const fesm = [
    'const MAX_DOTS = 16384;',
    "const DOT_FRAME_PROBE = new InjectionToken('DOT_FRAME_PROBE');",
    'function drawLevel() {}',
    'export { NeatDiagramView };',
  ].join('\n');
  const types = 'declare const DIAGRAM_MESSAGES_CONTEXT: unknown;\nexport { NeatDiagramView };\n';
  assert.deepEqual(
    findProblems(distWith({ ...SHIPPABLE, [DIAGRAM]: fesm, [DIAGRAM_TYPES]: types })),
    [],
  );
});

test('check-dist fails when the dist directory does not exist', () => {
  const problems = findProblems(join(tmpdir(), 'check-dist-no-such-dir'));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /does not exist/);
});

test('check-dist passes for a tree with every entry point FESM, the stylesheet, and no @neat-ui/helm reference', () => {
  assert.deepEqual(findProblems(distWith(SHIPPABLE)), []);
});

const CODE_BLOCK = entryFesm('code-block');

test('check-dist leaves the code block’s dynamic imports of Shiki and its grammars alone', () => {
  const lazy = [
    'const shiki = () => Promise.all([import("@shikijs/primitive"), import("@shikijs/engine-javascript")]);',
    "const python = () => import('@shikijs/langs/python');",
  ].join('\n');
  const types =
    "/** rust: () => import('@shikijs/langs/rust') */\nexport type NeatCodeLanguages = object;\n";
  assert.deepEqual(
    findProblems(
      distWith({
        ...SHIPPABLE,
        [CODE_BLOCK]: lazy,
        'types/sima-palette-ui-code-block.d.ts': types,
        'package.json': JSON.stringify({
          dependencies: { '@shikijs/langs': '4.6.0' },
          bin: MAP_REGION_BIN,
        }),
      }),
    ),
    [],
  );
});

test('check-dist fails a static import or export of Shiki, in the code block too', () => {
  for (const statement of [
    'import { createShikiPrimitive } from "@shikijs/primitive";',
    'import python from "@shikijs/langs/python";',
    'import "@shikijs/engine-javascript";',
    'export * from "shiki/core";',
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [CODE_BLOCK]: statement }));
    assert.equal(problems.length, 1, statement);
    assert.match(problems[0], /statically/, statement);
  }
  const typed = "import { ThemedToken } from '@shikijs/primitive';\n";
  const problems = findProblems(
    distWith({ ...SHIPPABLE, 'types/sima-palette-ui-code-block.d.ts': typed }),
  );
  assert.equal(problems.length, 1);
  assert.match(problems[0], /statically/);
});

test('check-dist fails another entry that names Shiki, even lazily', () => {
  const lazy = "const python = () => import('@shikijs/langs/python');";
  const problems = findProblems(distWith({ ...SHIPPABLE, [SEGMENTED]: lazy }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /only @sima-palette\/ui\/code-block/);
});

test('check-dist fails a module that holds a TextMate grammar', () => {
  const grammar = 'const lang = { name: "python", scopeName: "source.python", patterns: [] };';
  const problems = findProblems(distWith({ ...SHIPPABLE, [CODE_BLOCK]: grammar }));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /TextMate grammar/);
});

test('check-dist leaves alone names that only start with shiki', () => {
  const code = 'import { x } from "shikiji-like";\nimport { y } from "@shikijsx/core";';
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, [SEGMENTED]: code })), []);
});

const MAP = entryFesm('map');

const MAP_TYPES = 'types/sima-palette-ui-map.d.ts';

test('check-dist leaves the map entry’s module importing MapLibre and pmtiles, and three lazily, alone', () => {
  const code =
    'import maplibregl from "maplibre-gl";\nimport { Protocol } from "pmtiles";\n' +
    'const three = () => Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]);';
  const types = 'export declare class NeatMap {}\n';
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, [MAP]: code, [MAP_TYPES]: types })), []);
});

test('check-dist fails a static import or export of three in the map entry’s module', () => {
  for (const statement of [
    'import { Scene } from "three";',
    'import * as three from "three";',
    'import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";',
    'import "three";',
    'export { Color } from "three";',
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [MAP]: statement }));
    assert.equal(problems.length, 1, statement);
    assert.match(
      problems[0],
      /imports three.* statically; the map loads three\.js through import\(\) only/,
      statement,
    );
  }
});

test('check-dist fails the map’s types that import MapLibre’s, three.js’s or GeoJSON’s types', () => {
  for (const types of [
    "import type { Map } from 'maplibre-gl';",
    "import type { Object3D } from 'three';",
    'export declare const scene: import("three").Scene;',
    "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';",
    'import * as maplibre from "maplibre-gl";',
    'import { FeatureCollection } from "geojson";',
    "import type { Feature } from '@types/geojson';",
    // Declaration emit writes an inferred type inline, without an import statement.
    'export declare const style: import("maplibre-gl").StyleSpecification;',
    "readonly data: import( 'geojson' ).FeatureCollection;",
    'export type Map = typeof import("maplibre-gl/dist/maplibre-gl");',
    '/// <reference types="geojson" />',
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [MAP_TYPES]: types }));
    assert.equal(problems.length, 1, types);
    assert.match(problems[0], /an app's compiler would need/, types);
  }
});

test('check-dist leaves the map’s types naming GeoJSON in words alone', () => {
  const types = '/** A GeoJSON feature collection; a `GeoJSON.FeatureCollection` fits it. */\n';
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, [MAP_TYPES]: types })), []);
});

test('check-dist fails another entry or the primary that names MapLibre, pmtiles or three', () => {
  for (const [file, code] of [
    [SEGMENTED, 'import maplibregl from "maplibre-gl";'],
    [SEGMENTED, 'import "maplibre-gl/dist/maplibre-gl.css";'],
    [SEGMENTED, "const p = () => import('pmtiles');"],
    ['types/sima-palette-ui-segmented.d.ts', "import type { Map } from 'maplibre-gl';"],
    ['fesm2022/sima-palette-ui.mjs', 'import { Protocol } from "pmtiles";'],
    [SEGMENTED, 'import { Scene } from "three";'],
    [SEGMENTED, "const l = () => import('three/addons/loaders/GLTFLoader.js');"],
    ['types/sima-palette-ui-segmented.d.ts', "import type { Object3D } from 'three';"],
    ['fesm2022/sima-palette-ui.mjs', 'import { Scene } from "three";'],
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [file]: code }));
    assert.equal(problems.length, 1, code);
    assert.match(problems[0], /only @sima-palette\/ui\/map/, code);
  }
});

test('check-dist fails an entry that names the map region command’s WebP codec', () => {
  for (const [file, code] of [
    ['fesm2022/sima-palette-ui-map.mjs', "const c = () => import('@jsquash/webp/decode.js');"],
    [SEGMENTED, 'import encode from "@jsquash/webp";'],
    ['types/sima-palette-ui-map.d.ts', "import type { EncodeOptions } from '@jsquash/webp';"],
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [file]: code }));
    assert.equal(problems.length, 1, code);
    assert.match(problems[0], /names @jsquash\/webp, which only the map region command imports/);
  }
});

test('check-dist leaves alone names that only start with maplibre-gl, pmtiles or three', () => {
  const code =
    'import { x } from "maplibre-gl-draw";\nimport { y } from "pmtiles-extra";\n' +
    'import { z } from "three-mesh-bvh";';
  assert.deepEqual(findProblems(distWith({ ...SHIPPABLE, [SEGMENTED]: code })), []);
});

const DOCK_TYPES = 'types/sima-palette-ui-dock.d.ts';

test('check-dist fails the dock’s types that import dockview-core’s', () => {
  for (const types of [
    "import type { DockviewApi } from 'dockview-core';",
    'import { createDockview } from "dockview-core";',
    'export declare const api: import("dockview-core").DockviewApi;',
    "export type Layout = import( 'dockview-core/dist/cjs/index' ).SerializedDockview;",
    '/// <reference types="dockview-core" />',
  ]) {
    const problems = findProblems(distWith({ ...SHIPPABLE, [DOCK_TYPES]: types }));
    assert.equal(problems.length, 1, types);
    assert.match(problems[0], /imports dockview-core.*; the dock's types are the kit's own/, types);
  }
});

test('check-dist leaves the dock’s module importing dockview-core, and its types naming it in words, alone', () => {
  const code = 'import { createDockview } from "dockview-core";\n';
  const types =
    '/** Wraps dockview-core, whose types stay out of the API. */\nexport declare class NeatDock {}\n';
  assert.deepEqual(
    findProblems(distWith({ ...SHIPPABLE, [entryFesm('dock')]: code, [DOCK_TYPES]: types })),
    [],
  );
});
