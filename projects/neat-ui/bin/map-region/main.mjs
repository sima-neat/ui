// The map region command (`npx neat-map-region`): from shapes to the `.pmtiles` files an app
// serves, `<name>.pmtiles` (the base map), `<name>-extras.pmtiles` (the extras) and, with
// `--terrain`, `<name>-terrain.pmtiles` (Mapterhorn's elevation), and the values it gives
// `neat-map`. Its steps: read the command line; pick the extract of each shape
// (Geofabrik's, downloaded into the cache, or the `--osm` files); per extract, write its shapes as
// one `.poly` and run Planetiler twice; merge the cuts of several extracts; move the files into
// `--out`.
// Everything in between lives in a temporary folder, removed at the end however the run ends.
import { constants, existsSync, readFileSync } from 'node:fs';
import { copyFile, link, mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { helpText, parseArgs, RegionError } from './args.mjs';
import { ensureExtract, formatSize, geofabrikIndex } from './download.mjs';
import { fileExtract, geofabrikExtracts, groupShapes } from './extracts.mjs';
import { centerOf, unionBounds } from './geo.mjs';
import { mergeArchives } from './merge.mjs';
import { osmPbfBounds } from './osm-pbf.mjs';
import { openArchive, tilesPerZoom } from './pmtiles-file.mjs';
import {
  baseArgs,
  EXTRAS_MINZOOM,
  extrasArgs,
  findPlanetiler,
  runPlanetiler,
} from './planetiler.mjs';
import { polyText } from './poly.mjs';
import { makeTempDir, removeTempDir } from './temp.mjs';
import { cutTerrain, MAPTERHORN_ATTRIBUTION, terrainArchives } from './terrain.mjs';

/** The kit's named regions, from the JSON file beside the command. */
export const REGIONS_FILE = fileURLToPath(new URL('../map-regions.json', import.meta.url));
/** The kit's Planetiler profile of the extras, in the package's `planetiler` folder. */
export const EXTRAS_PROFILE = fileURLToPath(
  new URL('../../planetiler/neat-map-extras.yml', import.meta.url),
);

/** The named regions of `REGIONS_FILE`. */
export function loadRegions() {
  return JSON.parse(readFileSync(REGIONS_FILE, 'utf8')).regions;
}

/** A coordinate as the command prints it: 6 decimals (about 0.1 m), no trailing zeros. */
const degrees = (value) => String(Number(value.toFixed(6)));

/**
 * Moves a finished file from the temporary folder to `dest`. Without `force` a file already there
 * is refused, also one that appeared while Planetiler ran.
 */
async function moveInto(src, dest, force) {
  try {
    if (force) await rename(src, dest);
    else await link(src, dest);
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new RegionError(`${dest} exists; remove it, choose another --name, or pass --force`);
    }
    if (error.code !== 'EXDEV') throw error;
    await copyFile(src, dest, force ? 0 : constants.COPYFILE_EXCL);
  }
}

/** Says which extract each group of shapes is cut from. */
function logChoice(groups, log) {
  for (const { extract, shapes } of groups) {
    log(`${extract.title} for ${shapes.map((shape) => shape.label).join(', ')}`);
  }
}

/** A line about a written archive: its size, tiles and zooms. */
async function describe(path) {
  const archive = await openArchive(path);
  try {
    const counts = await tilesPerZoom(archive);
    const zooms = Object.keys(counts).map(Number);
    const tiles = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const { size } = await stat(path);
    const range = zooms.length ? ` at zoom ${Math.min(...zooms)} to ${Math.max(...zooms)}` : '';
    return `${formatSize(size)}, ${tiles} tiles${range}`;
  } finally {
    await archive.close();
  }
}

/** What an app gives `neat-map` for the files, as TypeScript it can paste. */
function appValues({ name, shapes, minzoom, maxzoom, extras, terrain }) {
  const bounds = unionBounds(shapes);
  const center = centerOf(bounds);
  const lines = [
    `  const tiles: NeatMapTiles = '${name}.pmtiles';`,
    ...(extras ? [`  const extras: NeatMapTiles = '${name}-extras.pmtiles';`] : []),
    ...(terrain ? [`  const terrain: NeatMapTerrain = { tiles: '${name}-terrain.pmtiles' };`] : []),
    `  const panBounds: NeatMapBounds = { west: ${degrees(bounds.west)}, south: ${degrees(bounds.south)}, east: ${degrees(bounds.east)}, north: ${degrees(bounds.north)} };`,
    `  const center: NeatMapPosition = { lat: ${degrees(center.lat)}, lon: ${degrees(center.lon)} };`,
    `  const zoom = ${maxzoom};`,
    `  // No tiles below zoom ${minzoom}; above ${maxzoom}, MapLibre enlarges the zoom ${maxzoom} tiles.`,
    `  const zoomExtent = [${minzoom}, 19] as const;`,
  ];
  if (shapes.length > 1) {
    lines.push("  // Each shape's own center:");
    for (const shape of shapes) {
      const own = centerOf(shape);
      lines.push(`  //   ${shape.label}: { lat: ${degrees(own.lat)}, lon: ${degrees(own.lon)} }`);
    }
  }
  return lines.join('\n');
}

/**
 * Runs the command with the arguments `argv`. `env`, `cwd`, `home`, `fetch` and `java` stand in for
 * the process's own in tests; `log` takes each line the command prints. Resolves when the files are
 * written; rejects with a `RegionError` for anything a user can fix.
 */
export async function main(
  argv,
  {
    env = process.env,
    cwd = process.cwd(),
    home = homedir(),
    fetch = globalThis.fetch,
    java,
    log = (line) => console.log(line),
  } = {},
) {
  const regions = loadRegions();
  const options = parseArgs(argv, { regions, cwd, home });
  if (options.help) {
    log(helpText(regions));
    return;
  }
  const {
    name,
    shapes,
    out,
    minzoom,
    maxzoom,
    cache,
    force,
    terrain,
    terrainMaxzoom,
    terrainSmooth,
  } = options;
  const outputs = {
    base: join(out, `${name}.pmtiles`),
    extras: join(out, `${name}-extras.pmtiles`),
    terrain: join(out, `${name}-terrain.pmtiles`),
  };
  // Below the extras' first zoom no extras file is written, so one there is no output of this run;
  // nor is a terrain file without `--terrain`.
  const writes = Object.entries(outputs)
    .filter(([kind]) =>
      kind === 'extras' ? maxzoom >= EXTRAS_MINZOOM : kind !== 'terrain' || terrain,
    )
    .map(([, path]) => path);
  for (const path of writes) {
    if (!force && existsSync(path)) {
      throw new RegionError(`${path} exists; remove it, choose another --name, or pass --force`);
    }
  }
  const planetiler = findPlanetiler(options.planetiler, { env, java });
  if (!existsSync(EXTRAS_PROFILE)) {
    throw new Error(`the extras profile is missing: ${EXTRAS_PROFILE}`);
  }
  // Mapterhorn's list before any download or cut, so an outage fails at once, not after minutes of
  // Planetiler.
  const terrainSources = terrain ? await terrainArchives({ fetch }) : null;

  let groups;
  if (options.osm.length > 0) {
    const files = [];
    for (const path of options.osm) files.push(fileExtract(path, await osmPbfBounds(path)));
    const list = files
      .map(
        ({ path, bounds }) =>
          `${path} (${[bounds.west, bounds.south, bounds.east, bounds.north].join(',')})`,
      )
      .join(', ');
    groups = groupShapes(shapes, files, {
      minzoom,
      missing: (shape) => `${shape.label} lies outside the bounds of every --osm file: ${list}`,
      apart: 'give one --osm file that holds both',
    });
    logChoice(groups, log);
  } else {
    const extracts = geofabrikExtracts(await geofabrikIndex(cache, { fetch, log }));
    groups = groupShapes(shapes, extracts, {
      minzoom,
      missing: (shape) =>
        `no Geofabrik extract contains ${shape.label}; give an .osm.pbf file that does with --osm`,
      apart: 'give one .osm.pbf file that holds both with --osm',
    });
    logChoice(groups, log);
    for (const group of groups) {
      group.extract = {
        ...group.extract,
        path: await ensureExtract(group.extract, cache, { fetch, log }),
      };
    }
  }

  // Beside the cache, on disk: Planetiler's temporary files for a large extract take gigabytes,
  // which a /tmp kept in memory may not hold.
  const temp = await makeTempDir(join(cache, 'tmp'));
  try {
    const cuts = [];
    for (const [index, { extract, shapes: own }] of groups.entries()) {
      const label = `${extract.id} (${own.map((shape) => shape.label).join(', ')})`;
      const poly = join(temp, `${index + 1}.poly`);
      await writeFile(poly, polyText(`${name} ${extract.id}`, own));
      const common = {
        osm: extract.path,
        poly,
        minzoom,
        maxzoom,
        tmpdir: join(temp, 'planetiler'),
      };
      const cut = { label, base: join(temp, `${index + 1}-base.pmtiles`), extras: null };
      const extrasOutput = join(temp, `${index + 1}-extras.pmtiles`);
      log(`Cutting the base map of ${label}`);
      await runPlanetiler(
        planetiler,
        baseArgs({ ...common, output: cut.base, downloadDir: join(cache, 'planetiler-sources') }),
        { cwd: temp, what: `the base map of ${label}` },
      );
      const extras = extrasArgs({
        ...common,
        profile: EXTRAS_PROFILE,
        output: extrasOutput,
      });
      if (extras) {
        cut.extras = extrasOutput;
        log(`Cutting the extras of ${label}`);
        await runPlanetiler(planetiler, extras, { cwd: temp, what: `the extras of ${label}` });
      }
      cuts.push(cut);
    }

    const finished = {};
    if (terrainSources) {
      finished.terrain = join(temp, 'terrain.pmtiles');
      await cutTerrain({
        shapes,
        minzoom,
        maxzoom: terrainMaxzoom,
        smooth: terrainSmooth,
        sources: terrainSources,
        fetch,
        output: finished.terrain,
        log,
      });
    }
    for (const kind of ['base', 'extras']) {
      if (cuts[0][kind] === null) continue;
      if (cuts.length === 1) finished[kind] = cuts[0][kind];
      else {
        log(`Merging the ${kind === 'base' ? 'base maps' : 'extras'} of ${cuts.length} extracts`);
        finished[kind] = join(temp, `merged-${kind}.pmtiles`);
        await mergeArchives(
          cuts.map((cut) => ({ path: cut[kind], label: cut.label })),
          finished[kind],
        );
      }
    }

    await mkdir(out, { recursive: true });
    const written = [];
    for (const [kind, path] of Object.entries(finished)) {
      await moveInto(path, outputs[kind], force);
      written.push(`  ${outputs[kind]}  ${await describe(outputs[kind])}`);
    }
    log('');
    log('Wrote');
    for (const line of written) log(line);
    if (!finished.extras) {
      log(`  (no extras: they start at zoom ${EXTRAS_MINZOOM}, above --maxzoom ${maxzoom})`);
      if (existsSync(outputs.extras)) {
        log(`  ${outputs.extras} is left as it was: it is from another run, not this one`);
      }
    }
    log('');
    log("Serve the files with the app's static assets and give neat-map:");
    log(
      appValues({
        name,
        shapes,
        minzoom,
        maxzoom,
        extras: Boolean(finished.extras),
        terrain: Boolean(finished.terrain),
      }),
    );
    if (finished.terrain) {
      log('');
      log(`The terrain is Mapterhorn's: neat-map credits it in its corner, "Terrain: Mapterhorn"`);
      log(`(${MAPTERHORN_ATTRIBUTION}); keep that credit if you show the terrain another way.`);
    }
  } finally {
    await removeTempDir(temp);
  }
}
