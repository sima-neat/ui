// Planetiler (onthegomap/planetiler on GitHub), which cuts the tiles: where the command finds it,
// the two command lines it runs per extract, and running them. The flags are the ones the
// showcase's own tiles were cut with (projects/showcase/public/map/README.md in the repository).
import { spawn, spawnSync } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { RegionError } from './args.mjs';

/** The zoom the extras' features start at (the profile's `min_zoom`). */
export const EXTRAS_MINZOOM = 15;
/** The Java the Planetiler jar needs. */
export const JAVA_NEEDED = 25;

const GET_PLANETILER =
  'install it (`brew install planetiler`, or the single-file launcher from ' +
  'https://github.com/onthegomap/planetiler/releases/latest) and put it on the PATH, or pass ' +
  '--planetiler <path> (its executable, or planetiler.jar, which needs Java ' +
  `${JAVA_NEEDED} or later)`;

/** The executable `name` on the PATH, or null. */
function onPath(name, env) {
  for (const dir of (env.PATH ?? '').split(delimiter).filter(Boolean)) {
    const candidate = join(dir, name);
    try {
      if (!statSync(candidate).isFile()) continue;
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Not here.
    }
  }
  return null;
}

/** The major version of the `java` on the PATH (25 for "25.0.1", 8 for "1.8.0"), or null. */
export function javaVersion() {
  const result = spawnSync('java', ['-version'], { encoding: 'utf8' });
  if (result.error) return null;
  const match = /version "(\d+)(?:\.(\d+))?/.exec(`${result.stderr}${result.stdout}`);
  if (!match) return null;
  return match[1] === '1' ? Number(match[2]) : Number(match[1]);
}

/**
 * The Planetiler to run, as `{ command, args }` (`args` go before Planetiler's own): `given`
 * (`--planetiler`: an executable, or a `.jar` run with `java -jar`), else `planetiler` on the PATH.
 * Throws a `RegionError` saying how to get it when there is none, or Java is missing or too old.
 */
export function findPlanetiler(given, { env = process.env, java = javaVersion } = {}) {
  if (given === null) {
    const found = onPath('planetiler', env);
    if (!found) throw new RegionError(`Planetiler is not on the PATH: ${GET_PLANETILER}`);
    return { command: found, args: [] };
  }
  if (!statSync(given, { throwIfNoEntry: false })?.isFile()) {
    throw new RegionError(`--planetiler ${given}: no such file; ${GET_PLANETILER}`);
  }
  if (!given.endsWith('.jar')) return { command: given, args: [] };
  const version = java();
  if (version === null) {
    throw new RegionError(
      `${given} needs Java ${JAVA_NEEDED} or later, and there is no java on the PATH: install one ` +
        '(https://adoptium.net), or use the single-file launcher, which brings its own',
    );
  }
  if (version < JAVA_NEEDED) {
    throw new RegionError(
      `${given} needs Java ${JAVA_NEEDED} or later, and the java on the PATH is ${version}: ` +
        'install a newer one (https://adoptium.net), or use the single-file launcher',
    );
  }
  return { command: 'java', args: ['-jar', given] };
}

/**
 * Planetiler's arguments for the base map: the OpenMapTiles profile (its default) over `osm`, the
 * tiles touching the shapes in `poly`. Without simplification at the highest zoom the roads keep
 * every point OpenStreetMap has, and `building_hide_outlines_with_parts` marks an outline its
 * `building:part`s mostly cover `hide_3d`, so a tilted map stands the parts alone.
 */
export function baseArgs({ osm, poly, output, minzoom, maxzoom, tmpdir, downloadDir }) {
  return [
    `--osm-path=${osm}`,
    `--output=${output}`,
    `--polygon=${poly}`,
    `--minzoom=${minzoom}`,
    `--maxzoom=${maxzoom}`,
    '--simplify-tolerance-at-max-zoom=0',
    '--building_hide_outlines_with_parts=true',
    `--download_dir=${downloadDir}`,
    `--tmpdir=${tmpdir}`,
  ];
}

/**
 * Planetiler's arguments for the extras: the kit's profile over `osm`, for the same shapes, from
 * zoom 15 (or `minzoom` if higher) to `maxzoom`. Null when `maxzoom` is below 15, where the extras
 * have no features.
 */
export function extrasArgs({ profile, osm, poly, output, minzoom, maxzoom, tmpdir }) {
  if (maxzoom < EXTRAS_MINZOOM) return null;
  return [
    profile,
    `--osm_local_path=${osm}`,
    `--output=${output}`,
    `--polygon=${poly}`,
    `--minzoom=${Math.max(EXTRAS_MINZOOM, minzoom)}`,
    `--maxzoom=${maxzoom}`,
    `--tmpdir=${tmpdir}`,
  ];
}

/**
 * Runs Planetiler with `args` in `cwd`, its output shown as it comes. Rejects with a `RegionError`
 * naming `what` (such as "the base map of monaco") when it fails.
 */
export function runPlanetiler(planetiler, args, { cwd, what }) {
  return new Promise((resolve, reject) => {
    const child = spawn(planetiler.command, [...planetiler.args, ...args], {
      cwd,
      stdio: 'inherit',
    });
    child.on('error', (error) =>
      reject(
        new RegionError(`cannot run ${planetiler.command} (${error.message}); ${GET_PLANETILER}`),
      ),
    );
    child.on('exit', (code, signal) => {
      if (code === 0) resolve();
      else {
        reject(
          new RegionError(
            `Planetiler failed cutting ${what} (${signal ? `stopped by ${signal}` : `exit code ${code}`}); its output above says why`,
          ),
        );
      }
    });
  });
}
