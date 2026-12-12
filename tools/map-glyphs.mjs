// `node tools/map-glyphs.mjs <noto-sans.zip> <OFL.txt>`: extracts the label fonts `neat-map` ships,
// MapLibre glyph files (Protobuf, 256 characters each) of Noto Sans Regular, Italic and Bold, into
// `projects/neat-ui/src/assets/neat-map/glyphs/`. The package carries it in `assets/neat-map`, the
// map's folder beside MapLibre's worker, which an app copies to where the map's `assets` input
// points (`neat-map/` by default).
//
// Sources, both fetched by hand (the tool downloads nothing):
// - The glyphs: `noto-sans.zip` of openmaptiles/fonts, release v2.0 (files dated 2017-12-14),
//   https://github.com/openmaptiles/fonts/releases/tag/v2.0. Its folders are the font stacks'
//   names, "Noto Sans Regular/" and so on, and it carries no license file.
// - The license: `OFL.txt` of the Noto project, the SIL Open Font License 1.1,
//   https://github.com/notofonts/latin-greek-cyrillic (OFL.txt), copied beside the glyphs.
//
// Only European ranges are kept: Latin, Latin Extended and IPA (0 to 767), the combining marks,
// Greek and Coptic (768 to 1023), Cyrillic (1024 to 1279), Latin Extended Additional (7680 to 7935),
// General Punctuation (8192 to 8447) and Letterlike Symbols and Number Forms (8448 to 8703). The
// tool writes only into that one fixed folder, overwrites only the files it lists and deletes nothing.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The folder the glyphs go to, in the kit's source; the package carries it in `assets/neat-map`. */
export const OUTPUT_FOLDER = fileURLToPath(
  new URL('../projects/neat-ui/src/assets/neat-map/glyphs/', import.meta.url),
);

/** The font stacks' names, as the zip's folders and the map's text fonts name them. */
export const FONT_STACKS = ['Noto Sans Regular', 'Noto Sans Italic', 'Noto Sans Bold'];

/** The first character of each range kept; a range is 256 characters. */
const RANGE_STARTS = [0, 256, 512, 768, 1024, 7680, 8192, 8448];

/** The ranges kept, each as the file name of its glyphs, `"start-end"`. */
export function glyphRanges() {
  return RANGE_STARTS.map((start) => `${start}-${start + 255}`);
}

/** Every file kept, as its path under the output folder: `"<font stack>/<range>.pbf"`. */
export function glyphFiles() {
  return FONT_STACKS.flatMap((stack) => glyphRanges().map((range) => `${stack}/${range}.pbf`));
}

/**
 * Writes the glyph files out of the zip into `folder` (the package's by default), and the license
 * beside them. A file empty or missing in the zip throws.
 */
export function extractGlyphs(zipPath, licensePath, folder = OUTPUT_FOLDER) {
  for (const file of glyphFiles()) {
    const bytes = execFileSync('unzip', ['-p', zipPath, file], { maxBuffer: 16 * 1024 * 1024 });
    if (bytes.length === 0) throw new Error(`${file} is empty or missing in ${zipPath}`);
    const target = join(folder, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
  }
  copyFileSync(licensePath, join(folder, 'OFL.txt'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [zipPath, licensePath] = process.argv.slice(2);
  if (!zipPath || !licensePath) {
    console.error('usage: node tools/map-glyphs.mjs <noto-sans.zip> <OFL.txt>');
    process.exit(2);
  }
  extractGlyphs(zipPath, licensePath);
  console.log(`${glyphFiles().length} glyph files and OFL.txt written to ${OUTPUT_FOLDER}`);
}
