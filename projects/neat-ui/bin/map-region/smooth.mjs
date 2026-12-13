// The terrain's smoothing (`--terrain-smooth`): Mapterhorn's elevation carries details a few meters
// across (platforms, curbs, retaining walls), which a tilted map's mesh shows as bumps, so a line
// on a plain slope (a tram's tracks) wobbles. A Gaussian blur of the heights takes them out and
// keeps the shape of the land. Each tile is blurred with a margin of its neighbors' heights, so a
// tile's edge is blurred as its middle is and no seam shows between tiles, while only the tiles of
// three rows of a zoom are held decoded at a time.
import { tileIdToZxy } from 'pmtiles';

/** The heights' step once smoothed, meters: a blur's fractions cost file size and show nothing. */
export const HEIGHT_STEP = 0.1;

/** The Earth's circumference at the equator in Web Mercator, meters. */
const EQUATOR = 40075016.686;

/** Terrarium's heights of an RGBA image: `R·256 + G + B/256 − 32768` meters. */
export function terrariumHeights(rgba) {
  const heights = new Float64Array(rgba.length / 4);
  for (let i = 0; i < heights.length; i++) {
    const at = i * 4;
    heights[i] = rgba[at] * 256 + rgba[at + 1] + rgba[at + 2] / 256 - 32768;
  }
  return heights;
}

/** The opaque RGBA image of `heights` in Terrarium, each rounded to `HEIGHT_STEP`. */
export function terrariumPixels(heights) {
  const rgba = new Uint8ClampedArray(heights.length * 4);
  for (let i = 0; i < heights.length; i++) {
    const meters = Math.round(heights[i] / HEIGHT_STEP) * HEIGHT_STEP;
    // In 1/256 m, as the three bytes hold it, within what they can.
    const value = Math.min(2 ** 24 - 1, Math.max(0, Math.round((meters + 32768) * 256)));
    const at = i * 4;
    rgba[at] = Math.floor(value / 65536);
    rgba[at + 1] = Math.floor(value / 256) % 256;
    rgba[at + 2] = value % 256;
    rgba[at + 3] = 255;
  }
  return rgba;
}

/** The ground a pixel of a `size`-pixel tile covers at `zoom` and `latitude` (degrees), meters. */
export function metersPerPixel(zoom, latitude, size) {
  return (EQUATOR * Math.cos((latitude * Math.PI) / 180)) / (size * 2 ** zoom);
}

/** The latitude of the middle of tile row `y` at `zoom`, degrees. */
function rowLatitude(y, zoom) {
  return (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** zoom))) * 180) / Math.PI;
}

/**
 * A Gaussian blur of a `width` × `height` field of heights by `sigma` pixels, reaching 3 sigma. A
 * place with no height (`NaN`) is left out and the others weighted by what remains (a normalized
 * convolution), so the edge of what is known is not pulled toward 0; it stays `NaN`.
 */
export function blurField(field, width, height, sigma) {
  const radius = Math.ceil(3 * sigma);
  const kernel = new Float64Array(2 * radius + 1);
  for (let d = -radius; d <= radius; d++)
    kernel[d + radius] = Math.exp(-(d * d) / (2 * sigma ** 2));
  const pass = (source, dx, dy) => {
    const out = new Float64Array(field.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (Number.isNaN(field[y * width + x])) {
          out[y * width + x] = NaN;
          continue;
        }
        let sum = 0;
        let weight = 0;
        for (let d = -radius; d <= radius; d++) {
          const sx = x + d * dx;
          const sy = y + d * dy;
          if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
          const value = source[sy * width + sx];
          if (Number.isNaN(value)) continue;
          sum += value * kernel[d + radius];
          weight += kernel[d + radius];
        }
        out[y * width + x] = sum / weight;
      }
    }
    return out;
  };
  // Across, then down: a Gaussian is the two one-dimensional ones in turn. The second pass reads
  // the first's values where the field has heights; with no NaN the result is the 2D blur's.
  return pass(pass(field, 1, 0), 0, 1);
}

/**
 * The tiles of a Terrarium WebP archive smoothed by a Gaussian of `meters` on the ground: `tiles`
 * is `{ tileId, data }` in tile id order, as the archive's writer takes them, and so is the result.
 * Each zoom is blurred in pixels of its own (the meters over the ground a pixel covers at the
 * tile's latitude); a tile whose blur would be under 0.3 px is kept as it is. `codec` is
 * `webpCodec()`'s; `log` is told how long each zoom it smoothed took.
 */
export async function smoothTiles(tiles, { meters, codec, log }) {
  const byZoom = new Map();
  for (const tile of tiles) {
    const [zoom, x, y] = tileIdToZxy(tile.tileId);
    if (!byZoom.has(zoom)) byZoom.set(zoom, []);
    byZoom.get(zoom).push({ ...tile, x, y });
  }
  const smoothed = new Map();
  for (const [zoom, level] of byZoom) {
    const started = Date.now();
    const done = await smoothZoom(zoom, level, meters, codec);
    for (const tile of done) smoothed.set(tile.tileId, tile.data);
    if (done.length === 0) continue;
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    const count = `${done.length} tile${done.length === 1 ? '' : 's'}`;
    log(`Smoothed the terrain at zoom ${zoom} by ${meters} m: ${count} in ${seconds} s`);
  }
  return tiles.map(({ tileId, data }) => ({ tileId, data: smoothed.get(tileId) ?? data }));
}

/**
 * The tiles of one zoom smoothed, a row at a time, with the rows above and below decoded; a tile
 * its blur would not reach a third of a pixel of is left out.
 */
async function smoothZoom(zoom, level, meters, codec) {
  const at = new Map(level.map((tile) => [`${tile.x}/${tile.y}`, tile]));
  const rows = [...new Set(level.map((tile) => tile.y))].sort((a, b) => a - b);
  const decoded = new Map();
  let size = null;
  const heightsOf = async (x, y) => {
    const key = `${x}/${y}`;
    const tile = at.get(key);
    if (!tile) return null;
    if (!decoded.has(key)) {
      const image = await codec.decode(tile.data);
      if (image.width !== image.height || (size !== null && image.width !== size)) {
        throw new Error(
          `terrain tile ${zoom}/${key} is ${image.width} × ${image.height} px, not square as the others`,
        );
      }
      size = image.width;
      decoded.set(key, terrariumHeights(image.data));
    }
    return decoded.get(key);
  };

  const inRow = Map.groupBy(level, (tile) => tile.y);
  const out = [];
  for (const y of rows) {
    for (const key of decoded.keys()) if (Number(key.split('/')[1]) < y - 1) decoded.delete(key);
    for (const tile of inRow.get(y)) {
      const own = await heightsOf(tile.x, y);
      const sigma = meters / metersPerPixel(zoom, rowLatitude(y, zoom), size);
      if (sigma < 0.3) continue;
      const margin = Math.ceil(3 * sigma);
      if (margin > size) {
        throw new Error(
          `smoothing by ${meters} m reaches ${margin} px at zoom ${zoom}, past the next tile`,
        );
      }
      const span = size + 2 * margin;
      const field = new Float64Array(span * span).fill(NaN);
      for (let ty = -1; ty <= 1; ty++) {
        for (let tx = -1; tx <= 1; tx++) {
          const heights = ty === 0 && tx === 0 ? own : await heightsOf(tile.x + tx, y + ty);
          if (!heights) continue;
          // The part of the neighbor within the margin, placed around the tile.
          for (let py = 0; py < size; py++) {
            const fy = margin + ty * size + py;
            if (fy < 0 || fy >= span) continue;
            for (let px = 0; px < size; px++) {
              const fx = margin + tx * size + px;
              if (fx < 0 || fx >= span) continue;
              field[fy * span + fx] = heights[py * size + px];
            }
          }
        }
      }
      const blurred = blurField(field, span, span, sigma);
      const heights = new Float64Array(size * size);
      for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
          heights[py * size + px] = blurred[(margin + py) * span + margin + px];
        }
      }
      const data = await codec.encode({
        data: terrariumPixels(heights),
        width: size,
        height: size,
      });
      out.push({ tileId: tile.tileId, data });
    }
  }
  return out;
}
