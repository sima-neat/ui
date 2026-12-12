// The map region command's one way to delete: its own temporary folders. The dangerous paths are
// tested against the check alone, as strings; only folders inside a test's own temporary folder
// ever reach the code that removes.
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { afterEach, test } from 'node:test';
import {
  isOwnTempDir,
  makeTempDir,
  removeTempDir,
  TEMP_PREFIX,
} from '../projects/neat-ui/bin/map-region/temp.mjs';
import { scratch } from './map-region-fixtures.mjs';

const folders = scratch();
afterEach(() => folders.cleanup());

test('the check refuses every path the command did not make, as a string', () => {
  for (const path of [
    '/',
    '.',
    '..',
    '',
    homedir(),
    `${homedir()}/`,
    '/tmp',
    undefined,
    null,
    42,
  ]) {
    assert.equal(isOwnTempDir(path), false, String(path));
  }
  assert.equal(isOwnTempDir(`/tmp/${TEMP_PREFIX}abc`), false, 'a name alone is not enough');
});

test('a folder the command made is accepted, removed whole and then refused', async () => {
  const root = folders.dir();
  const dir = await makeTempDir(join(root, 'cache'));
  assert.ok(dir.startsWith(join(root, 'cache', TEMP_PREFIX)));
  assert.equal(isOwnTempDir(dir), true);
  mkdirSync(join(dir, 'inner'));
  writeFileSync(join(dir, 'inner', 'file'), 'x');
  await removeTempDir(dir);
  assert.equal(existsSync(dir), false);
  assert.equal(isOwnTempDir(dir), false);
  assert.ok(existsSync(join(root, 'cache')), 'the parent stays');
});

test('a folder of the same name the command did not make is refused and left', async () => {
  const root = folders.dir();
  const foreign = mkdtempSync(join(root, TEMP_PREFIX));
  await assert.rejects(removeTempDir(foreign), /refusing to remove/);
  assert.ok(existsSync(foreign));
});

test('a folder replaced by a link is refused, and what the link points at is left', async () => {
  const root = folders.dir();
  const dir = await makeTempDir(root);
  const target = join(root, 'target');
  mkdirSync(target);
  writeFileSync(join(target, 'keep'), 'x');
  rmSync(dir, { recursive: true });
  symlinkSync(target, dir);
  await assert.rejects(removeTempDir(dir), /no longer the folder/);
  assert.ok(existsSync(join(target, 'keep')));
});

test('a link inside the folder is removed as a link, not followed', async () => {
  const root = folders.dir();
  const dir = await makeTempDir(root);
  const outside = join(root, 'outside');
  mkdirSync(outside);
  writeFileSync(join(outside, 'keep'), 'x');
  symlinkSync(outside, join(dir, 'link'));
  await removeTempDir(dir);
  assert.ok(existsSync(join(outside, 'keep')));
});
