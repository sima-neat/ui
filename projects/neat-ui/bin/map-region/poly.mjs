// The shapes of one extract as an Osmosis polygon file, which Planetiler's `--polygon` reads
// (https://wiki.openstreetmap.org/wiki/Osmosis/Polygon_Filter_File_Format): one section per
// shape, each a closed ring of longitude, latitude pairs. Planetiler builds the tiles that touch
// their union.

/** The decimals a coordinate keeps in the file: 7, about a centimeter. */
const POLY_DECIMALS = 7;
/** How far the file moves a coordinate at most, and less: its last decimal, in degrees. */
export const POLY_STEP = 10 ** -POLY_DECIMALS;

/** A coordinate as the file writes it: at most `POLY_DECIMALS` decimals, no exponent. */
const coordinate = (value) => String(Number(value.toFixed(POLY_DECIMALS)));

/** The `.poly` text of `shapes`, named `name` on its first line. */
export function polyText(name, shapes) {
  const sections = shapes.map((shape, index) => {
    const { west, south, east, north } = shape;
    const ring = [
      [west, south],
      [east, south],
      [east, north],
      [west, north],
      [west, south],
    ];
    const points = ring.map(([lon, lat]) => `   ${coordinate(lon)} ${coordinate(lat)}`);
    return [`shape_${index + 1}`, ...points, 'END'].join('\n');
  });
  return [name, ...sections, 'END', ''].join('\n');
}
