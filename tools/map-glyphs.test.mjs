import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FONT_STACKS, glyphFiles, glyphRanges, OUTPUT_FOLDER } from './map-glyphs.mjs';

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
