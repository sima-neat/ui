// `node tools/map-picture.mjs [--url <address>] [--out <file>] [--channel <name>]`: draws the
// showcase's base picture, `projects/showcase/public/map/showcase-picture.webp`, from the
// showcase's own tiles, and prints the bounds it covers, which the examples' `AREA_PICTURE` holds
// (the tool's test checks that they agree).
//
// It needs the showcase's dev server (`npx ng serve showcase`, at `--url`, http://localhost:4200 by
// default), since it reaches the map through Angular's dev-mode `ng` API, which a production build
// leaves out. No example draws the base map without labels at an arbitrary view, and an Angular
// input cannot be set from outside its parent, so the tool uses the Looks example's own bindings.
// On its capture route, light, it gives the example one look, `full` with `basemapLabels` `none`
// (the street and place names would name the area, which the examples never do), and the area's
// middle as its `center`: the map's public inputs, through the example's template. It sets the
// map's public `zoom` model, sizes the map to the picture's pixels at a device pixel ratio of 1,
// waits until the map is no longer `aria-busy` (loaded and drawn), and takes the map with its
// attribution hidden. sharp (libwebp) encodes it.
//
// The bounds are computed from that view as MapLibre lays it out: 512 px tiles in Web Mercator, the
// center in the middle of the canvas. The tool writes only `--out` and deletes nothing.
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCHEME_KEY } from './docs-capture.mjs';

/**
 * The picture's view: the middle of the showcase's area, at a zoom where 1024 px span about
 * 1.43 km (about 1.4 m a pixel), so it covers the loop and the streets around it while a map of
 * the Base picture example's size and zoom enlarges it less than twice.
 */
export const PICTURE = {
  center: { lat: 48.773854, lon: 9.187424 },
  zoom: 15.178,
  size: 1024,
};

/**
 * How it is encoded: lossy WebP at quality 75, libwebp's slowest and smallest effort. A drawn map's
 * thin lines compress poorly, and lossless was 487 kB; this keeps it under about 200 kB.
 */
export const ENCODING = { quality: 75, effort: 6 };

/** Where the picture goes, in the showcase's static files beside its tiles. */
export const OUTPUT = fileURLToPath(
  new URL('../projects/showcase/public/map/showcase-picture.webp', import.meta.url),
);

/** MapLibre's tile size: the world is this many CSS px wide at zoom 0. */
const TILE_SIZE = 512;

const DEFAULTS = { url: 'http://localhost:4200', out: OUTPUT, channel: 'chrome' };

/** The options from the command line's arguments; throws with the reason for one it cannot read. */
export function parseArgs(argv) {
  const options = { ...DEFAULTS };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith('--')) throw new Error(`${arg} needs a value`);
      return next;
    };
    if (arg === '--url') options.url = value().replace(/\/+$/, '');
    else if (arg === '--out') options.out = value();
    else if (arg === '--channel') options.channel = value();
    else throw new Error(`unknown option ${arg} (--url, --out, --channel)`);
  }
  return options;
}

/**
 * The rectangle a north-up, flat view of `size` × `size` CSS px shows at `center` and `zoom`, in
 * degrees: Web Mercator with MapLibre's 512 px tiles, the center in the middle.
 */
export function pictureBounds({ center, zoom, size }) {
  const world = TILE_SIZE * 2 ** zoom;
  const x = ((center.lon + 180) / 360) * world;
  const y =
    ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (center.lat * Math.PI) / 360))) /
      360) *
    world;
  const lon = (px) => (px / world) * 360 - 180;
  const lat = (py) =>
    (360 / Math.PI) * Math.atan(Math.exp(((180 - (py / world) * 360) * Math.PI) / 180)) - 90;
  const half = size / 2;
  return { west: lon(x - half), south: lat(y + half), east: lon(x + half), north: lat(y - half) };
}

/** `bounds` rounded to six decimals, about 0.1 m, as the examples' `AREA_PICTURE` holds them. */
export function roundBounds(bounds) {
  const round = (degrees) => Math.round(degrees * 1e6) / 1e6;
  return Object.fromEntries(Object.entries(bounds).map(([edge, value]) => [edge, round(value)]));
}

/** The look the picture is drawn in: the base map's full colors, without its labels. */
export const LOOK = { basemap: 'full', basemapLabels: 'none' };

/**
 * What differs between the view a map shows (its `basemap`, `basemapLabels`, `center` and `zoom`,
 * as read back from it) and the picture's, as a sentence; null where they agree. The tool sets the
 * view through the Looks example's fields, so a renamed field would leave the example's own view
 * and the printed bounds would no longer be the picture's.
 */
export function viewProblem(shown, picture = PICTURE, look = LOOK) {
  const close = (a, b) => Math.abs(a - b) < 1e-9;
  const at = (center) => `${center?.lat}, ${center?.lon}`;
  const sameCenter =
    close(shown.center?.lat, picture.center.lat) && close(shown.center?.lon, picture.center.lon);
  const differences = [
    shown.basemap !== look.basemap && `basemap ${shown.basemap}, not ${look.basemap}`,
    shown.basemapLabels !== look.basemapLabels &&
      `basemapLabels ${shown.basemapLabels}, not ${look.basemapLabels}`,
    !sameCenter && `center ${at(shown.center)}, not ${at(picture.center)}`,
    !close(shown.zoom, picture.zoom) && `zoom ${shown.zoom}, not ${picture.zoom}`,
  ].filter(Boolean);
  if (differences.length === 0) return null;
  return (
    `The map shows ${differences.join('; ')}, not the picture's view: ` +
    "has the Looks example's `looks` or `center` been renamed?"
  );
}

/**
 * Why the dev server's page at `address` could not be opened, from Playwright's `error`: a refused
 * connection names the dev server and `--url`; any other error is its first line.
 */
export function openProblem(error, address) {
  const [first] = String(error?.message ?? error).split('\n');
  if (first.includes('ERR_CONNECTION_REFUSED')) {
    return (
      `No dev server answers at ${address}: start it with \`npx ng serve showcase\`, ` +
      'or pass --url with its address'
    );
  }
  return `Could not open ${address}: ${first}`;
}

/** Resolves once the map has not been `aria-busy` for a second, or throws after a minute. */
async function settled(page) {
  const unsettled = () => new Error('The map did not settle within a minute');
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      // At least 1 ms: Playwright takes a timeout of 0 for none.
      await page.waitForFunction(
        () => !document.querySelector('neat-map')?.hasAttribute('aria-busy'),
        undefined,
        { timeout: Math.max(1, deadline - Date.now()) },
      );
    } catch (error) {
      if (error?.name === 'TimeoutError') throw unsettled();
      throw error;
    }
    await page.waitForTimeout(1000);
    if (await page.evaluate(() => !document.querySelector('neat-map').hasAttribute('aria-busy')))
      return;
  }
  throw unsettled();
}

/** Draws the picture from the dev server at `url` into `out`; resolves with its bytes' length. */
export async function drawPicture({ url, out, channel }) {
  const [{ chromium }, { default: sharp }] = await Promise.all([
    import('playwright'),
    import('sharp'),
  ]);
  const browser = await chromium.launch({ channel });
  try {
    const page = await browser.newPage({
      viewport: { width: PICTURE.size + 200, height: PICTURE.size + 200 },
      deviceScaleFactor: 1,
    });
    await page.addInitScript((key) => localStorage.setItem(key, 'light'), SCHEME_KEY);
    const address = `${url}/capture/map/looks`;
    try {
      await page.goto(address);
    } catch (error) {
      throw new Error(openProblem(error, address));
    }
    await page.waitForSelector('neat-map canvas');
    await page.evaluate(
      ({ center, size, look }) => {
        const { ng } = globalThis;
        if (!ng?.getComponent) throw new Error('No Angular dev-mode API: run the dev server');
        const example = document.querySelector('app-looks');
        if (!example) throw new Error('The capture route shows no Looks example (`app-looks`)');
        const looks = ng.getComponent(example);
        looks.looks = [{ basemap: look.basemap, labels: look.basemapLabels, name: 'picture' }];
        looks.center = center;
        ng.applyChanges(looks);
        const host = document.querySelector('neat-map');
        const box = `width: ${size}px; height: ${size}px;`;
        host.style.cssText = `position: fixed; left: 0; top: 0; ${box}`;
      },
      { ...PICTURE, look: LOOK },
    );
    await page.evaluate((zoom) => {
      globalThis.ng.getComponent(document.querySelector('neat-map')).zoom.set(zoom);
    }, PICTURE.zoom);
    await settled(page);
    const shown = await page.evaluate(() => {
      const map = globalThis.ng.getComponent(document.querySelector('neat-map'));
      return {
        basemap: map.basemap(),
        basemapLabels: map.basemapLabels(),
        center: map.center(),
        zoom: map.zoom(),
      };
    });
    const problem = viewProblem(shown);
    if (problem) throw new Error(problem);
    const png = await page
      .locator('neat-map')
      .screenshot({ style: 'neat-map .attribution { visibility: hidden; }' });
    const { width, height } = await sharp(png).metadata();
    if (width !== PICTURE.size || height !== PICTURE.size) {
      throw new Error(`The map was taken at ${width} × ${height} px, not ${PICTURE.size} square`);
    }
    const webp = await sharp(png).webp(ENCODING).toBuffer();
    await writeFile(out, webp);
    return webp.length;
  } finally {
    await browser.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  drawPicture(options).then(
    (bytes) => {
      console.log(`${options.out}: ${Math.round(bytes / 1000)} kB`);
      console.log(`bounds: ${JSON.stringify(roundBounds(pictureBounds(PICTURE)))}`);
    },
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}
