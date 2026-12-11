// `npm run notices` (`-- --check` only checks, as `npm run test:tools` does): writes the licenses of
// the packages MapLibre bundles into its worker into THIRD-PARTY-NOTICES.md, between two markers in
// the MapLibre section. The package carries that worker (`assets/neat-map/maplibre-gl-worker.mjs`,
// copied in by tools/copy-into-package.mjs), and with it their code, so it carries their notices.
// The texts come from the installed packages, so a MapLibre version change only needs this run
// again, and the test fails until it is. The test also walks the worker's imports in MapLibre's
// source (`src/source/worker.ts`, shipped in the package): a new import fails it until the list
// below is reviewed.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const NOTICES_FILE = fileURLToPath(new URL('../THIRD-PARTY-NOTICES.md', import.meta.url));
export const START = '<!-- maplibre-worker-notices: written by `npm run notices` -->';
export const END = '<!-- end of maplibre-worker-notices -->';

const MAPLIBRE = dirname(createRequire(import.meta.url).resolve('maplibre-gl/package.json'));

/**
 * The packages whose code is in MapLibre's worker: what the worker's source imports, and two that
 * come with those (`kdbush` with geojson-vt, `quickselect` with the style spec), each found in the
 * worker's code for 6.22.0. The other dependencies of these packages are build tools, command
 * lines or types, and are not in the worker: `@mapbox/jsonlint-lines-primitives`,
 * `json-stringify-pretty-compact`, `minimist`, `protocol-buffers-schema`, `require-from-string`
 * and `@types/geojson`.
 */
export const WORKER_BUNDLES = [
  '@mapbox/point-geometry',
  '@mapbox/unitbezier',
  '@mapbox/vector-tile',
  '@maplibre/geojson-vt',
  '@maplibre/maplibre-gl-style-spec',
  '@maplibre/mlt',
  '@maplibre/vt-pbf',
  'bidi-js',
  'earcut',
  'gl-matrix',
  'kdbush',
  'murmurhash-js',
  'pbf',
  'potpack',
  'quickselect',
  'tinyqueue',
];

/** The folder of package `name` as Node resolves it from `from`, the nearest `node_modules` up. */
function packageDir(name, from = MAPLIBRE) {
  for (let dir = from; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dirname(dir) === dir) throw new Error(`${name} is not installed`);
  }
}

const packageJson = (dir) => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));

/** A package's name of an import specifier (`a/b` is `a`, `@s/a/b` is `@s/a`). */
const packageOf = (specifier) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');

/** Whether an import's braces name only types (`import {type A, type B} from`), which TS drops. */
const typesOnly = (clause) => /^\{\s*(type\s+[\w$]+\s*(as\s+[\w$]+\s*)?,?\s*)+\}$/.test(clause);

/**
 * The packages MapLibre's worker imports at runtime: the bare specifiers reachable from its entry
 * through relative imports, type-only imports left out.
 */
export function workerImports() {
  const src = join(MAPLIBRE, 'src');
  const seen = new Set();
  const found = new Set();
  const queue = [join(src, 'source', 'worker.ts')];
  const statement =
    /^\s*(import|export)\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm;
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    for (const match of readFileSync(file, 'utf8').matchAll(statement)) {
      if (match[2] || (match[3] && typesOnly(match[3]))) continue;
      const specifier = match[4] ?? match[5];
      if (!specifier.startsWith('.')) {
        found.add(packageOf(specifier));
        continue;
      }
      const base = resolve(dirname(file), specifier);
      const target = [base, `${base}.ts`, join(base, 'index.ts')].find(
        (path) => path.endsWith('.ts') && existsSync(path),
      );
      if (target) queue.push(target);
    }
  }
  return found;
}

/** The dependencies of the installed packages `names`. */
export function workerDependencies(names) {
  return new Set(
    [...names].flatMap((name) => Object.keys(packageJson(packageDir(name)).dependencies ?? {})),
  );
}

/** The text with Windows line ends and trailing spaces gone, and no blank lines around it. */
const tidy = (text) =>
  text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();

/** A package's license: its LICENSE file, or else the License section of its README. */
export function licenseText(dir) {
  const names = readdirSync(dir);
  const file = names.find((name) => /^licen[cs]e(\.|$)/i.test(name));
  if (file) return tidy(readFileSync(join(dir, file), 'utf8'));
  const readme = names.find((name) => /^readme(\.|$)/i.test(name));
  const text = readme ? readFileSync(join(dir, readme), 'utf8').replace(/\r\n?/g, '\n') : '';
  const heading = /^(#+)[^\n]*licen[cs]e[^\n]*\n/im.exec(text);
  if (!heading) throw new Error(`${dir} has no license file or License section in its README`);
  const rest = text.slice(heading.index + heading[0].length);
  const next = new RegExp(`^#{1,${heading[1].length}} `, 'm').exec(rest);
  return tidy(next ? rest.slice(0, next.index) : rest);
}

/** The notices of the worker's packages, each a heading with its version and its license text. */
export function workerSection() {
  return WORKER_BUNDLES.map((name) => {
    const dir = packageDir(name);
    const { version, license } = packageJson(dir);
    // An SPDX expression may come in parentheses, "(MIT OR Apache-2.0)"; the heading adds its own.
    return `### ${name} ${version} (${license.replace(/^\((.*)\)$/, '$1')})\n\n\`\`\`text\n${licenseText(dir)}\n\`\`\`\n`;
  }).join('\n');
}

/** `file` with what lies between the markers replaced by `section`. */
export function withSection(file, section) {
  const start = file.indexOf(START);
  const end = file.indexOf(END);
  if (start < 0 || end < start) throw new Error(`THIRD-PARTY-NOTICES.md lacks the markers`);
  return `${file.slice(0, start)}${START}\n${section}${file.slice(end)}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = readFileSync(NOTICES_FILE, 'utf8');
  const updated = withSection(file, workerSection());
  if (process.argv.includes('--check')) {
    if (updated !== file) {
      console.error('THIRD-PARTY-NOTICES.md is stale: run `npm run notices`');
      process.exit(1);
    }
    console.log('THIRD-PARTY-NOTICES.md holds the licenses of what MapLibre’s worker bundles.');
  } else {
    writeFileSync(NOTICES_FILE, updated);
    console.log(`wrote ${WORKER_BUNDLES.length} notices into THIRD-PARTY-NOTICES.md`);
  }
}
