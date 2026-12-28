// `npm run check:dist`: fails when dist/neat-ui would ship a broken package. ng-packagr builds
// green even when vendored helm code still imports through the `@neat-ui/helm` alias (it treats
// the alias as an external package, which no app can resolve), and `ng build neat-ui` alone leaves
// out the compiled stylesheet that styles/neat-ui.css imports, and nothing would notice a missing
// favicon (assets/favicon.svg), which every app's build copies, a missing label font or 3D model
// of the map or a missing or stale copy of MapLibre's worker (assets/neat-map), a missing file of
// the map region command (bin/) or its manifest entry, or a missing LICENSE or
// THIRD-PARTY-NOTICES.md, which the published package must carry. It also cannot tell that the
// code of a secondary entry point (video, switch, ...) leaked back into the primary, which would
// put it in every page's bundle again, that something reached for one of the rendering bench's dev
// dependencies, which no app installs, that the diagram's bench seam was shipped, or that Shiki or
// one of its grammars, or three.js in the map's module, reached the static part of a module
// instead of a dynamic import. Run after `npm run build`.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { glyphFiles } from './map-glyphs.mjs';

const DIST = fileURLToPath(new URL('../dist/neat-ui', import.meta.url));
const ALIAS = '@neat-ui/helm';
/** The license and the third-party notices, which every published package carries. */
export const LEGAL_FILES = ['LICENSE', 'THIRD-PARTY-NOTICES.md'];
/**
 * The label fonts of `neat-map` and their license, under `assets/neat-map/glyphs/`
 * (tools/map-glyphs.mjs).
 */
export const MAP_GLYPHS = [...glyphFiles(), 'OFL.txt'];
/**
 * The 3D models of `neat-map` and their license, under `assets/neat-map/models/`: the Kenney sedan
 * (tools/map-model.mjs) and its CC0 text.
 */
export const MAP_MODELS = ['navigation-chevron.glb', 'sedan.glb', 'License.txt'];
/**
 * The Planetiler profile of the map's extras, which an app cuts its own extras with (`NeatMap`'s
 * doc), outside `assets/` so an app that copies the map's folder does not serve it.
 */
export const MAP_EXTRAS_PROFILE = 'planetiler/neat-map-extras.yml';
/**
 * The map region command (`npx neat-map-region`, AGENTS.md "How the map is drawn"): the package
 * manifest's `bin` entry, and the files of `projects/neat-ui/bin/` it runs, which the package ships
 * under `bin/` as they are.
 */
export const MAP_REGION_BIN = { 'neat-map-region': 'bin/neat-map-region.mjs' };
const MAP_REGION_SOURCE = fileURLToPath(new URL('../projects/neat-ui/bin', import.meta.url));
export const MAP_REGION_FILES = readdirSync(MAP_REGION_SOURCE, {
  recursive: true,
  withFileTypes: true,
})
  // A dotfile (.DS_Store, an editor's swap file) is no file of the command's.
  .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
  .map((entry) =>
    ['bin', relative(MAP_REGION_SOURCE, join(entry.parentPath, entry.name))]
      .join('/')
      .split(sep)
      .join('/'),
  )
  .sort();
/** MapLibre's worker, under `assets/neat-map/`, beside the glyphs. */
export const MAP_WORKER = 'maplibre-gl-worker.mjs';
/**
 * The worker of the installed maplibre-gl, which `npm run build` copies into the package: the one
 * the map's module was built with, since a worker of another version cannot talk to it.
 */
export const INSTALLED_MAP_WORKER = createRequire(import.meta.url).resolve(
  `maplibre-gl/dist/${MAP_WORKER}`,
);
/**
 * The kit's secondary entry points (@sima-palette/ui/<name>) and every selector each declares. A
 * selector appears in the primary FESM only if that entry's code leaked into it, and listing all of
 * an entry's selectors catches a partial leak too. A new entry point is added here; the test
 * compares this table with the entry folders on disk, so one missing from it fails the test.
 */
export const SECONDARY_ENTRIES = {
  badge: ['neat-badge', 'button[neatBadge]'],
  bev: ['neat-bev'],
  bubble: ['neat-bubble'],
  callout: ['neat-callout'],
  card: ['neat-card'],
  charts: [
    'neat-sparkline',
    'neat-time-chart',
    'neat-stacked-chart',
    'neat-heatmap',
    'neat-chart-card',
    '[neatChartCardValue]',
  ],
  chat: [
    'neat-chat-transcript',
    'neat-message-box',
    'ng-template[neatChatMessageFooter]',
    'ng-template[neatChatErrorActions]',
  ],
  'code-block': ['neat-code-block', 'neat-copy-button', 'ng-template[neatCodeNote]'],
  collapsible: ['neat-collapsible'],
  confirm: ['neat-confirm-dialog'],
  details: ['dl[neatDetails]'],
  diagram: [
    'neat-diagram',
    'neat-diagram-legend',
    'neat-diagram-messages',
    'neat-diagram-rate-card',
    'neat-diagram-figure-card',
    'neat-diagram-animation-settings',
    'ng-template[neatDiagramBlock]',
    'ng-template[neatDiagramEdgeTip]',
    'ng-template[neatDiagramNote]',
    '[neatDiagramNoteBox]',
  ],
  dialog: ['neat-dialog-panel', 'neat-dialog-body', 'neat-dialog-actions'],
  dock: ['neat-dock', 'neat-dock-menu'],
  'drop-zone': ['neat-drop-zone'],
  empty: ['neat-empty'],
  field: ['neat-field', 'neat-error-note'],
  'file-browser': ['neat-file-browser'],
  gauge: ['neat-gauge'],
  grid: ['neat-grid', '[neatGridCell]'],
  input: ['input[neatInput]'],
  // A function only: no selector for the primary to leak, so it is listed for the FESM check alone.
  insight: [],
  'level-meter': ['neat-level-meter'],
  'line-list': ['ul[neatLineList]', 'li[neatLine]', '[neatLineEnd]'],
  // Glyphs only: no selector for the primary to leak, so it is listed for the FESM check alone.
  lucide: [],
  map: ['neat-map'],
  markdown: ['neat-markdown'],
  'number-field': ['neat-number-field'],
  popover: [
    'neat-popover',
    'ng-template[neatPopoverContent]',
    'button[neatPopoverTrigger]',
    'button[neatPopoverItem]',
    'hr[neatPopoverDivider]',
  ],
  progress: ['neat-progress'],
  segmented: ['neat-segmented'],
  select: ['neat-select'],
  'select-list': ['neat-select-list', 'ng-template[neatColumn]'],
  slider: ['neat-slider'],
  'search-palette': ['neat-search-palette'],
  'status-chip': ['neat-status-chip', 'button[neatStatusChip]'],
  // Functions and a class only: no selector for the primary to leak, so it is listed for the FESM check alone.
  stream: [],
  switch: ['button[neatSwitch]'],
  table: [
    'table[neatTable]',
    'td[neatFigure]',
    'th[neatFigure]',
    'td[neatNumeric]',
    'th[neatNumeric]',
  ],
  tabs: ['neat-tabs', 'neat-tab'],
  toast: ['neat-toast-host'],
  video: ['neat-video-tile', 'neat-tile-grid', 'neat-roi-editor', 'neat-roi-swatch'],
};
/**
 * The dev dependencies no app installs: the rendering bench's (AGENTS.md "The rendering bench"),
 * which the lint rules keep under projects/bench/, and the showcase's `lucide-static` (its icon
 * finder's tags), kept under projects/showcase/. A quoted specifier of one (an import, an export, a
 * dynamic import, a manifest's dependency) anywhere in the package means it would reach apps that
 * never install it. `playwright-core` is what `playwright` wraps. sharp is the docs' capture tool's,
 * held to the same.
 */
export const DEV_ONLY = [
  'ngx-vflow',
  'd3-drag',
  'playwright',
  'playwright-core',
  'source-map',
  'sharp',
  'lucide-static',
];
const DEV_SPECIFIER = new RegExp(`['"](${DEV_ONLY.join('|')})(/[^'"]*)?['"]`, 'g');

/**
 * The diagram entry's bench seam (AGENTS.md "The rendering bench"): internals the bench alone may
 * import, never in `public-api.ts`. The package's code uses the same internals, so their names are
 * in it; what must not be there is any of them exported by the diagram entry, or the seam's file
 * named (a source map lists every file a bundle was built from). The names are read from the seam
 * itself, so it can change without this list falling behind.
 */
const SEAM_FILE = fileURLToPath(
  new URL('../projects/neat-ui/diagram/src/bench-seam.ts', import.meta.url),
);
const SEAM_BASENAME = 'bench-seam';
/**
 * The files that make up the diagram entry, where the seam's names must not be exported. Other
 * entries may export a name of their own that is also one of the seam's (a `Rect` of the video
 * ROI editor, say): the seam's file name is checked package-wide, its names only here.
 */
const DIAGRAM_ENTRY_FILES =
  /^(?:fesm2022\/sima-palette-ui-diagram\.mjs|types\/sima-palette-ui-diagram\.d\.ts|diagram\/.*\.d\.ts)$/;

/** The entries of every `export { … }` and `export type { … }` list, `a as b` as written. */
function exportListEntries(source) {
  return Array.from(source.matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g)).flatMap((match) =>
    match[1]
      .split(',')
      .map((part) => part.trim().replace(/^type\s+/, ''))
      .filter(Boolean),
  );
}

/** The names the seam's `export { … } from` lists make public, in order. */
export function seamNames(source) {
  return exportListEntries(source).map((entry) => entry.split(/\s+as\s+/).at(-1));
}

export const SEAM_NAMES = seamNames(readFileSync(SEAM_FILE, 'utf8'));

/**
 * The names a built module or declaration file exports, with the local name of an `a as b` too,
 * so a seam name exported under another one is still found.
 */
function exportedNames(source) {
  const declared = Array.from(
    source.matchAll(
      /export\s+(?:declare\s+)?(?:abstract\s+)?(?:class|function|const|let|var|type|interface|enum)\s+([\w$\u0275]+)/g,
    ),
    (match) => match[1],
  );
  const listed = exportListEntries(source).flatMap((entry) => entry.split(/\s+as\s+/));
  return new Set([...declared, ...listed]);
}

/**
 * Shiki, the code block's highlighter (AGENTS.md "How the code block colors code"): the code-block
 * entry loads its packages and grammars through dynamic `import()`s only, so a page without a
 * colored block carries none of it. A static import or export of one in a built module or a type
 * declaration would put it in the bundle of every page that imports the entry, and a module of
 * another entry should not name it at all. A TextMate grammar's `scopeName` in a module means a
 * grammar was bundled into it instead of imported on use.
 */
const SHIKI = String.raw`(?:shiki|@shikijs/[^'"/]+)(?:/[^'"]*)?`;
const SHIKI_SPECIFIER = new RegExp(`['"]${SHIKI}['"]`);
/** `import … from`, `import '…'`, `export … from`; not `import(…)`, whose `(` it cannot cross. */
const SHIKI_STATIC = new RegExp(String.raw`\b(?:import|export)\b[^;()'"]*['"](${SHIKI})['"]`, 'g');
/**
 * MapLibre, pmtiles and three.js (AGENTS.md "How the map is drawn"): the map entry's own, so a page
 * carries them only with that entry. A built module or type declaration of any other entry, or the
 * primary, naming one means the map's code or types leaked into it.
 */
const MAP_PACKAGE_SPECIFIER = /['"](?:maplibre-gl|pmtiles|three)(?:\/[^'"]*)?['"]/;
const MAP_FILES = /(^|\/)(fesm2022\/sima-palette-ui-map\.mjs|types\/sima-palette-ui-map\.d\.ts)$/;
/** The map region command: a Node program an app runs and never bundles, which reads pmtiles. */
const MAP_REGION_CODE = /^bin\//;
/**
 * The WebP codec the map region command smooths the terrain with (libwebp in WebAssembly): the
 * command's alone, so no entry's module or type declaration may name it.
 */
const REGION_ONLY_SPECIFIER = /['"]@jsquash\/webp(?:\/[^'"]*)?['"]/;
/**
 * three.js in the map's own module: loaded through `three-modules.ts`'s dynamic `import()`s only,
 * so a flat map carries none of it. A static import or export of it would put it in the bundle of
 * every page with a map.
 */
const MAP_MODULE = /(^|\/)fesm2022\/sima-palette-ui-map\.mjs$/;
const THREE_STATIC = new RegExp(
  String.raw`\b(?:import|export)\b[^;()'"]*['"](three(?:/[^'"]*)?)['"]`,
  'g',
);
/**
 * The map's published types import neither MapLibre's types, three.js's nor GeoJSON's: the kit
 * declares the types an app passes (`NeatMapFeatureCollection`), so an app's compiler needs none
 * of those packages, and `@types/geojson` is only MapLibre's dependency, which an app's package
 * manager may not put where the app resolves it.
 */
const MAP_TYPES = /(^|\/)types\/sima-palette-ui-map\.d\.ts$/;
/**
 * The ways a declaration file reaches the types of one of `packages` (a regex alternation): an
 * import or export statement (`from`), a type declaration emit writes inline for an inferred type
 * (`import("maplibre-gl").X`), and a triple-slash reference. The package, with any path, is the
 * match's group 1.
 */
const typesReaching = (packages) =>
  new RegExp(
    String.raw`(?:\bfrom\s*|\bimport\s*\(\s*|<reference\s+types\s*=\s*)` +
      String.raw`['"]((?:${packages})(?:\/[^'"]*)?)['"]`,
    'g',
  );
const MAP_TYPES_FORBIDDEN = typesReaching(String.raw`maplibre-gl|three|geojson|@types\/geojson`);
/**
 * The dock's published types import none of dockview-core's (AGENTS.md "dockview-core belongs to
 * the dock entry"): apps describe panels and layouts in the kit's own types, never dockview's.
 */
const DOCK_TYPES = /(^|\/)types\/sima-palette-ui-dock\.d\.ts$/;
const DOCK_TYPES_FORBIDDEN = typesReaching('dockview-core');
const GRAMMAR_FINGERPRINT = 'scopeName';
const CODE_BLOCK_FILES =
  /(^|\/)(fesm2022\/sima-palette-ui-code-block\.mjs|types\/sima-palette-ui-code-block\.d\.ts)$/;
/** Built modules and type declarations: the files an app's build and its compiler read. */
const CODE_FILES = /\.(mjs|d\.ts)$/;

/** Packed tarballs are compressed; their contents are the files checked here. */
const SKIPPED = /\.tgz$/;

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* files(path);
    else if (!SKIPPED.test(entry.name)) yield path;
  }
}

/** Everything wrong with the package built in `dist`, one message per problem. */
export function findProblems(dist) {
  if (!existsSync(dist)) return [`${dist} does not exist; run \`npm run build\` first`];

  const problems = [];
  const compiledStylesheet = join(dist, 'styles', 'neat-ui.tailwind.css');
  if (!existsSync(compiledStylesheet)) {
    problems.push(`${compiledStylesheet} is missing; build with \`npm run build\`, not ng build`);
  }
  // The browser tab's icon, which every app's angular.json copies from the package (Getting started).
  const favicon = join(dist, 'assets', 'favicon.svg');
  if (!existsSync(favicon)) problems.push(`${favicon} is missing`);
  // The map's folder, which an app that shows a map copies into its build (the map's docs): the
  // label fonts, and MapLibre's worker, byte for byte the installed one.
  for (const name of MAP_GLYPHS) {
    const file = join(dist, 'assets', 'neat-map', 'glyphs', name);
    if (!existsSync(file)) problems.push(`${file} is missing`);
  }
  for (const name of MAP_MODELS) {
    const file = join(dist, 'assets', 'neat-map', 'models', name);
    if (!existsSync(file)) problems.push(`${file} is missing`);
  }
  const profile = join(dist, MAP_EXTRAS_PROFILE);
  if (!existsSync(profile)) problems.push(`${profile} is missing`);
  for (const name of MAP_REGION_FILES) {
    const file = join(dist, name);
    if (!existsSync(file)) problems.push(`${file} is missing`);
  }
  const manifest = join(dist, 'package.json');
  const bin = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')).bin : undefined;
  if (JSON.stringify(bin) !== JSON.stringify(MAP_REGION_BIN)) {
    problems.push(
      `${manifest} has the bin entry ${JSON.stringify(bin)}, not ${JSON.stringify(MAP_REGION_BIN)}`,
    );
  }
  const worker = join(dist, 'assets', 'neat-map', MAP_WORKER);
  if (!existsSync(worker)) {
    problems.push(`${worker} is missing; build with \`npm run build\``);
  } else if (!readFileSync(worker).equals(readFileSync(INSTALLED_MAP_WORKER))) {
    problems.push(
      `${worker} is not the installed maplibre-gl's worker; build with \`npm run build\``,
    );
  }
  // The kit's license and the notices of what it bundles under another (Spartan's helm, Tailwind),
  // which `npm run build` copies from the repository's root (copy-into-package.mjs).
  for (const name of LEGAL_FILES) {
    const file = join(dist, name);
    if (!existsSync(file)) problems.push(`${file} is missing; build with \`npm run build\``);
  }

  const fesm = (name) => join(dist, 'fesm2022', `sima-palette-ui${name ? `-${name}` : ''}.mjs`);
  const primary = fesm('');
  if (!existsSync(primary)) {
    problems.push(`${primary} is missing`);
  } else {
    const source = readFileSync(primary, 'utf8');
    for (const [name, selectors] of Object.entries(SECONDARY_ENTRIES)) {
      for (const selector of selectors.filter((candidate) => source.includes(candidate))) {
        problems.push(
          `${primary} contains "${selector}"; that code belongs in @sima-palette/ui/${name} only`,
        );
      }
    }
  }
  for (const name of Object.keys(SECONDARY_ENTRIES)) {
    if (!existsSync(fesm(name))) {
      problems.push(
        `${fesm(name)} is missing; the @sima-palette/ui/${name} entry point was not built`,
      );
    }
  }

  for (const file of files(dist)) {
    const source = readFileSync(file, 'utf8');
    if (source.includes(ALIAS)) problems.push(`${file} references ${ALIAS}`);
    const devOnly = new Set(Array.from(source.matchAll(DEV_SPECIFIER), (match) => match[1]));
    for (const name of devOnly) {
      problems.push(`${file} references ${name}, a dev dependency no app installs`);
    }
    if (source.includes(SEAM_BASENAME)) {
      problems.push(`${file} names ${SEAM_BASENAME}; the diagram's bench seam is never shipped`);
    }
    const path = relative(dist, file).split(sep).join('/');
    // MapLibre's worker is MapLibre's own build, checked byte for byte above, not the kit's code.
    if (CODE_FILES.test(path) && path !== `assets/neat-map/${MAP_WORKER}`) {
      for (const [, specifier] of source.matchAll(SHIKI_STATIC)) {
        problems.push(
          `${file} imports ${specifier} statically; the code block loads Shiki through import() only`,
        );
      }
      if (!CODE_BLOCK_FILES.test(path) && SHIKI_SPECIFIER.test(source)) {
        problems.push(`${file} names Shiki, which only @sima-palette/ui/code-block loads`);
      }
      if (
        !MAP_FILES.test(path) &&
        !MAP_REGION_CODE.test(path) &&
        MAP_PACKAGE_SPECIFIER.test(source)
      ) {
        problems.push(
          `${file} names MapLibre, pmtiles or three, which only @sima-palette/ui/map imports`,
        );
      }
      if (!MAP_REGION_CODE.test(path) && REGION_ONLY_SPECIFIER.test(source)) {
        problems.push(`${file} names @jsquash/webp, which only the map region command imports`);
      }
      if (MAP_MODULE.test(path)) {
        for (const [, specifier] of source.matchAll(THREE_STATIC)) {
          problems.push(
            `${file} imports ${specifier} statically; the map loads three.js through import() only`,
          );
        }
      }
      if (MAP_TYPES.test(path)) {
        for (const [, specifier] of source.matchAll(MAP_TYPES_FORBIDDEN)) {
          problems.push(
            `${file} imports ${specifier}, types an app's compiler would need; the map's types are the kit's own`,
          );
        }
      }
      if (DOCK_TYPES.test(path)) {
        for (const [, specifier] of source.matchAll(DOCK_TYPES_FORBIDDEN)) {
          problems.push(
            `${file} imports ${specifier}, a type of the library the dock wraps; the dock's types are the kit's own`,
          );
        }
      }
      if (path.endsWith('.mjs') && source.includes(GRAMMAR_FINGERPRINT)) {
        problems.push(
          `${file} contains a TextMate grammar (${GRAMMAR_FINGERPRINT}); grammars load through import() on first use`,
        );
      }
    }
    if (DIAGRAM_ENTRY_FILES.test(path)) {
      const exported = exportedNames(source);
      for (const name of SEAM_NAMES.filter((candidate) => exported.has(candidate))) {
        problems.push(`${file} exports ${name}, which only the diagram's bench seam may expose`);
      }
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = findProblems(DIST);
  if (problems.length) {
    console.error(`dist/neat-ui is not shippable:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    process.exit(1);
  }
  console.log(
    "dist/neat-ui: every entry point built, no secondary entry code in the primary, no helm alias, dev-only imports, bench seam, static Shiki, MapLibre, pmtiles or three outside the map, no static three in it, no MapLibre, three or GeoJSON types in the map's, no dockview types in the dock's, compiled stylesheet, favicon, the map's fonts, worker, models, extras profile and region command, license and notices present.",
  );
}
