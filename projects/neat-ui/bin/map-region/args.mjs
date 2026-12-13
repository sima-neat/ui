// The map region command's command line: what it reads from `argv` and every way that can be
// wrong, said so that a user can fix it. Nothing here touches the disk or the network.
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs as parseNodeArgs } from 'node:util';
import { aroundBox, MAX_LATITUDE } from './geo.mjs';

/** A mistake of the user's (an argument, a missing file, a refused merge), said without a stack. */
export class RegionError extends Error {}

/** Planetiler's highest zoom. */
export const MAX_ZOOM = 16;
/** The zooms a cut has when none are given: what the showcase's tiles have. */
export const DEFAULT_ZOOMS = { minzoom: 12, maxzoom: 16 };

const OPTIONS = {
  name: { type: 'string' },
  box: { type: 'string', multiple: true },
  around: { type: 'string', multiple: true },
  osm: { type: 'string', multiple: true },
  out: { type: 'string' },
  minzoom: { type: 'string' },
  maxzoom: { type: 'string' },
  cache: { type: 'string' },
  planetiler: { type: 'string' },
  terrain: { type: 'boolean' },
  'terrain-maxzoom': { type: 'string' },
  'terrain-smooth': { type: 'string' },
  force: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
};

/**
 * `argv` with each option that takes a value joined to it (`--box=-71.06,...`): Node's parser
 * takes a value that starts with "-" for an option, and a western longitude does.
 */
function joinValues(argv) {
  const joined = [];
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].startsWith('--') ? argv[i].slice(2) : null;
    if (OPTIONS[name]?.type === 'string' && i + 1 < argv.length)
      joined.push(`${argv[i]}=${argv[++i]}`);
    else joined.push(argv[i]);
  }
  return joined;
}

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/** The numbers of a comma-separated list, or null when any is no plain decimal number. */
function numbers(text, count) {
  const parts = text.split(',').map((part) => part.trim());
  if (parts.length !== count || !parts.every((part) => NUMBER.test(part))) return null;
  return parts.map(Number);
}

/** Checks a rectangle in degrees, in the words of the option it came from. */
function checkBox(box, label) {
  const { west, south, east, north } = box;
  if ([west, east].some((lon) => lon < -180 || lon > 180)) {
    throw new RegionError(`${label}: a longitude lies outside -180 to 180`);
  }
  if ([south, north].some((lat) => lat < -MAX_LATITUDE || lat > MAX_LATITUDE)) {
    throw new RegionError(
      `${label}: a latitude lies outside ±${MAX_LATITUDE}, Web Mercator's limit, where no tile lies`,
    );
  }
  if (west >= east) {
    throw new RegionError(
      `${label}: west must be less than east (a box across the antimeridian is two boxes)`,
    );
  }
  if (south >= north) throw new RegionError(`${label}: south must be less than north`);
  return { label, ...box };
}

/** A shape from `--box west,south,east,north`. */
export function parseBox(text) {
  const label = `--box ${text}`;
  const values = numbers(text, 4);
  if (values === null) {
    throw new RegionError(
      `--box takes west,south,east,north in degrees, such as --box 9.17,48.76,9.20,48.78; got "${text}"`,
    );
  }
  const [west, south, east, north] = values;
  return checkBox({ west, south, east, north }, label);
}

/** A shape from `--around lon,lat,WIDTHxHEIGHT`, the sizes in meters. */
export function parseAround(text) {
  const label = `--around ${text}`;
  const match = /^(.*),\s*(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(text);
  const point = match && numbers(match[1], 2);
  if (!point) {
    throw new RegionError(
      `--around takes lon,lat,WIDTHxHEIGHT, the sizes in meters, such as --around 9.1874,48.7739,2000x2000; got "${text}"`,
    );
  }
  const [lon, lat] = point;
  const [width, height] = [Number(match[2]), Number(match[3])];
  if (width <= 0 || height <= 0) throw new RegionError(`${label}: the sizes must be above 0`);
  if (lon < -180 || lon > 180)
    throw new RegionError(`${label}: the longitude lies outside -180 to 180`);
  if (Math.abs(lat) >= MAX_LATITUDE) {
    throw new RegionError(`${label}: the latitude lies outside ±${MAX_LATITUDE}`);
  }
  const box = aroundBox(lon, lat, width, height);
  if (box.west < -180 || box.east > 180) {
    throw new RegionError(
      `${label}: the box around the point crosses the antimeridian (±180); give it as two shapes`,
    );
  }
  if (box.south < -MAX_LATITUDE || box.north > MAX_LATITUDE) {
    throw new RegionError(
      `${label}: the box around the point reaches past ±${MAX_LATITUDE}, Web Mercator's limit, where no tile lies`,
    );
  }
  return checkBox(box, label);
}

/** A zoom option's whole number from 0 to `MAX_ZOOM`. */
function parseZoom(text, option) {
  if (!/^\d+$/.test(text) || Number(text) > MAX_ZOOM) {
    throw new RegionError(`--${option} takes a whole number from 0 to ${MAX_ZOOM}; got "${text}"`);
  }
  return Number(text);
}

/**
 * The terrain's zooms: Mapterhorn's area archives end at 13 to 18, of which the command reads up
 * to 17.
 */
export const TERRAIN_ZOOMS = { min: 13, max: 17, default: 15 };

/** The terrain's highest zoom, a whole number within `TERRAIN_ZOOMS`. */
function parseTerrainMaxzoom(text) {
  const { min, max } = TERRAIN_ZOOMS;
  if (!/^\d+$/.test(text) || Number(text) < min || Number(text) > max) {
    throw new RegionError(
      `--terrain-maxzoom takes a whole number from ${min} to ${max}; got "${text}"`,
    );
  }
  return Number(text);
}

/**
 * How far the terrain is smoothed, meters on the ground: the standard deviation of the Gaussian
 * (smooth.mjs), 0 for Mapterhorn's heights as they are. 5 m takes out the curbs, platforms and
 * walls a tilted map's mesh showed as bumps, and keeps the land's shape.
 */
export const TERRAIN_SMOOTH = { max: 50, default: 5 };

/** The terrain's smoothing, a number of meters from 0 to `TERRAIN_SMOOTH.max`. */
function parseTerrainSmooth(text) {
  if (!/^\d+(\.\d+)?$/.test(text) || Number(text) > TERRAIN_SMOOTH.max) {
    throw new RegionError(
      `--terrain-smooth takes a number of meters from 0 to ${TERRAIN_SMOOTH.max}; got "${text}"`,
    );
  }
  return Number(text);
}

/** The shapes of a named region of the kit's list. */
function regionShapes(region) {
  return region.boxes.map(([west, south, east, north], index) =>
    checkBox(
      { west, south, east, north },
      region.boxes.length > 1 ? `${region.id} (box ${index + 1})` : region.id,
    ),
  );
}

/**
 * What the command was asked to do. `regions` is the kit's list of named regions; `cwd` and `home`
 * resolve the paths. Throws a `RegionError` for every mistake, before anything runs.
 *
 * Returns `{ help }` alone for `--help`, else `{ name, shapes, osm, out, minzoom, maxzoom, cache,
 * planetiler, terrain, terrainMaxzoom, terrainSmooth, force }` (`terrainMaxzoom` and
 * `terrainSmooth` null without `terrain`): the shapes in the order given (a region's where it
 * stands), the paths absolute, `osm` empty when the extracts are Geofabrik's.
 */
export function parseArgs(argv, { regions, cwd = process.cwd(), home = homedir() }) {
  let parsed;
  try {
    parsed = parseNodeArgs({
      args: joinValues(argv),
      options: OPTIONS,
      allowPositionals: true,
      tokens: true,
    });
  } catch (error) {
    throw new RegionError(`${error.message}; see --help`);
  }
  const { values, tokens } = parsed;
  if (values.help) return { help: true };

  const shapes = [];
  const named = [];
  for (const token of tokens) {
    if (token.kind === 'option' && token.name === 'box') shapes.push(parseBox(token.value));
    if (token.kind === 'option' && token.name === 'around') shapes.push(parseAround(token.value));
    if (token.kind === 'positional') {
      const region = regions.find((candidate) => candidate.id === token.value);
      if (!region) {
        throw new RegionError(
          `no region "${token.value}"; the kit's regions are ${regions.map((r) => r.id).join(', ')}`,
        );
      }
      named.push(region.id);
      shapes.push(...regionShapes(region));
    }
  }
  if (shapes.length === 0) {
    throw new RegionError('no shapes: give --box, --around or a named region; see --help');
  }

  // One named region alone names its files after itself.
  const onlyRegion = named.length === 1 && !values.box && !values.around;
  const name = values.name ?? (onlyRegion ? named[0] : undefined);
  if (name === undefined) {
    throw new RegionError(
      '--name is needed: it names the files, <name>.pmtiles and <name>-extras.pmtiles',
    );
  }
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
    throw new RegionError(
      `--name takes letters, digits, ".", "_" and "-", no folder (that is --out); got "${name}"`,
    );
  }

  const minzoom =
    values.minzoom === undefined ? DEFAULT_ZOOMS.minzoom : parseZoom(values.minzoom, 'minzoom');
  const maxzoom =
    values.maxzoom === undefined ? DEFAULT_ZOOMS.maxzoom : parseZoom(values.maxzoom, 'maxzoom');
  if (minzoom > maxzoom) {
    throw new RegionError(`--minzoom (${minzoom}) must not be above --maxzoom (${maxzoom})`);
  }

  if (values['terrain-maxzoom'] !== undefined && !values.terrain) {
    throw new RegionError('--terrain-maxzoom needs --terrain');
  }
  const terrain = values.terrain ?? false;
  const terrainMaxzoom = !terrain
    ? null
    : values['terrain-maxzoom'] === undefined
      ? TERRAIN_ZOOMS.default
      : parseTerrainMaxzoom(values['terrain-maxzoom']);
  if (values['terrain-smooth'] !== undefined && !values.terrain) {
    throw new RegionError('--terrain-smooth needs --terrain');
  }
  const terrainSmooth = !terrain
    ? null
    : values['terrain-smooth'] === undefined
      ? TERRAIN_SMOOTH.default
      : parseTerrainSmooth(values['terrain-smooth']);
  if (terrain && terrainMaxzoom < minzoom) {
    throw new RegionError(
      `--terrain-maxzoom (${terrainMaxzoom}) must not be below --minzoom (${minzoom})`,
    );
  }

  const path = (value) => resolve(cwd, value);
  return {
    name,
    shapes,
    osm: (values.osm ?? []).map(path),
    out: path(values.out ?? '.'),
    minzoom,
    maxzoom,
    cache:
      values.cache === undefined ? join(home, '.cache', 'neat-map-region') : path(values.cache),
    planetiler: values.planetiler === undefined ? null : path(values.planetiler),
    terrain,
    terrainMaxzoom,
    terrainSmooth,
    force: values.force ?? false,
  };
}

/** The command's `--help`, listing the kit's named regions. */
export function helpText(regions) {
  return `Cuts map tiles for neat-map (@sima-palette/ui/map) with Planetiler: the base map and the extras
of one or more shapes, from OpenStreetMap extracts it downloads from Geofabrik or that you give.

Usage:
  npx neat-map-region --name <name> [shapes...] [options]
  npx neat-map-region <region> [--name <name>] [shapes...] [options]

Shapes (repeatable and mixed; the map covers their union):
  --box west,south,east,north      a rectangle in degrees
  --around lon,lat,WIDTHxHEIGHT    a rectangle centered on a point, its sizes in meters
  <region>                         a named region of the kit's list (below)

Options:
  --name <name>          names the files: <name>.pmtiles, <name>-extras.pmtiles
                         and <name>-terrain.pmtiles (a single region's id when not given)
  --out <dir>            where the files go (default: the current folder)
  --osm <file>           an .osm.pbf extract to read instead of downloading (repeatable);
                         each shape takes a file whose bounds contain it
  --minzoom <z>          the lowest zoom (default ${DEFAULT_ZOOMS.minzoom})
  --maxzoom <z>          the highest zoom, up to ${MAX_ZOOM} (default ${DEFAULT_ZOOMS.maxzoom})
  --cache <dir>          where downloads are kept (default ~/.cache/neat-map-region)
  --planetiler <path>    the Planetiler to run: its executable or planetiler.jar (default:
                         planetiler on the PATH)
  --terrain              also cut the terrain from Mapterhorn (https://mapterhorn.com, free,
                         online while the command runs): <name>-terrain.pmtiles, for
                         neat-map's terrain input; beyond it the ground lies at 0 m, a wall
                         on a tilted map, so cut it wider than the map's panBounds
  --terrain-maxzoom <z>  the terrain's highest zoom, 13 to ${TERRAIN_ZOOMS.max} (default ${TERRAIN_ZOOMS.default});
                         Mapterhorn's terrain ends at 13 to 18 depending on the area
  --terrain-smooth <m>   smooths the terrain's heights by a blur of that many meters, 0 to
                         ${TERRAIN_SMOOTH.max} (default ${TERRAIN_SMOOTH.default}); 0 keeps them as Mapterhorn has them, with
                         the curbs and walls a tilted map shows as bumps
  --force                replace files of the same name in --out
  -h, --help             this text

Regions:
${regions.map((region) => `  ${region.id.padEnd(36)} ${region.name}`).join('\n')}

Example:
  npx neat-map-region --name stuttgart --around 9.187424,48.773854,2000x2000
`;
}
