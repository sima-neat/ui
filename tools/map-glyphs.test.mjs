import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import {
  extractGlyphs,
  FONT_STACKS,
  glyphFiles,
  glyphRanges,
  OUTPUT_FOLDER,
} from './map-glyphs.mjs';

test('the ranges are the Latin, Greek and Cyrillic blocks and the three punctuation and symbol ones', () => {
  assert.deepEqual(glyphRanges(), [
    '0-255',
    '256-511',
    '512-767',
    '768-1023',
    '1024-1279',
    '7680-7935',
    '8192-8447',
    '8448-8703',
  ]);
});

test('the files are every range of every font stack', () => {
  const files = glyphFiles();
  assert.equal(files.length, 24);
  assert.equal(new Set(files).size, 24);
  assert.deepEqual(FONT_STACKS, ['Noto Sans Regular', 'Noto Sans Italic', 'Noto Sans Bold']);
  assert.ok(files.includes('Noto Sans Italic/7680-7935.pbf'));
  assert.ok(files.every((file) => /^Noto Sans (Regular|Italic|Bold)\/\d+-\d+\.pbf$/.test(file)));
});

test('the tool writes into one fixed folder of the package source', () => {
  assert.match(OUTPUT_FOLDER, /projects\/neat-ui\/src\/assets\/neat-map\/glyphs\/?$/);
});

/** A zip in a fresh temporary folder holding `files`, each its own name as bytes, and a license. */
function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'map-glyphs-'));
  const source = join(root, 'source');
  for (const file of files) {
    mkdirSync(dirname(join(source, file)), { recursive: true });
    writeFileSync(join(source, file), file);
  }
  const zip = join(root, 'fonts.zip');
  execFileSync('zip', ['-q', '-r', zip, '.'], { cwd: source });
  const license = join(root, 'OFL.txt');
  writeFileSync(license, 'SIL Open Font License');
  return { root, zip, license };
}

test('extracts every glyph file and the license into the folder it is given', () => {
  const { root, zip, license } = fixture(glyphFiles());
  const out = join(root, 'out');
  extractGlyphs(zip, license, out);
  for (const file of glyphFiles()) assert.equal(readFileSync(join(out, file), 'utf8'), file);
  assert.equal(readFileSync(join(out, 'OFL.txt'), 'utf8'), 'SIL Open Font License');
});

test('throws for a glyph file the zip lacks', () => {
  const [missing, ...rest] = glyphFiles();
  const { root, zip, license } = fixture(rest);
  assert.throws(() => extractGlyphs(zip, license, join(root, 'out')), new RegExp(missing));
});
