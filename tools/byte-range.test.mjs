import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { byteRange } from './byte-range.mjs';

describe('byteRange', () => {
  it('reads a range from its first byte to its last, both included', () => {
    assert.deepEqual(byteRange('bytes=0-99', 1000), { start: 0, end: 99 });
    assert.deepEqual(byteRange('bytes=900-', 1000), { start: 900, end: 999 });
    assert.deepEqual(byteRange('bytes=-100', 1000), { start: 900, end: 999 });
  });

  it('holds a range that runs past the end to the file', () => {
    assert.deepEqual(byteRange('bytes=900-5000', 1000), { start: 900, end: 999 });
    assert.deepEqual(byteRange('bytes=-5000', 1000), { start: 0, end: 999 });
  });

  it('takes the whole file without a range, or for one it does not read', () => {
    assert.equal(byteRange(undefined, 1000), null);
    assert.equal(byteRange('bytes=0-9,20-29', 1000), null, 'several ranges');
    assert.equal(byteRange('items=0-9', 1000), null);
    assert.equal(byteRange('bytes=9-0', 1000), null, 'backwards');
  });

  it('refuses a range that starts past the end', () => {
    assert.equal(byteRange('bytes=1000-', 1000), 'unsatisfiable');
    assert.equal(byteRange('bytes=-0', 1000), 'unsatisfiable');
  });
});
