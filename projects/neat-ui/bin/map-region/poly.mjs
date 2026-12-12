// The shapes of one extract as an Osmosis polygon file, which Planetiler's `--polygon` reads
// (https://wiki.openstreetmap.org/wiki/Osmosis/Polygon_Filter_File_Format): one section per
// shape, each a closed ring of longitude, latitude pairs. Planetiler builds the tiles that touch
// their union.

/** A coordinate as the file writes it: at most 7 decimals (about a centimeter), no exponent. */
const coordinate = (value) => String(Number(value.toFixed(7)));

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
