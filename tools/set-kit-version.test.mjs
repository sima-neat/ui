import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { KIT_PACKAGE, KIT_VERSION_OUTPUT } from './kit-version.mjs';
import { devVersion, newestRelease, setKitVersion, versionFromTag } from './set-kit-version.mjs';

describe('versionFromTag', () => {
  it('drops the v', () => {
    assert.equal(versionFromTag('v0.51.0'), '0.51.0');
    assert.equal(versionFromTag('v0.51.0-next.1'), '0.51.0-next.1');
  });
  it('refuses what is no release tag', () => {
    for (const tag of ['0.51.0', 'v0.51', 'dev-develop', 'v01.2.3', '']) {
      assert.throws(() => versionFromTag(tag), undefined, tag);
    }
  });
});

describe('newestRelease', () => {
  it('takes the highest release by number, not by text', () => {
    const tags = ['v0.9.0', 'v0.50.0', 'v0.51.0-next.1', 'dev-develop', 'v0.10.0'];
    assert.equal(newestRelease(tags), '0.50.0');
  });
  it('is null without a release', () => {
    assert.equal(newestRelease(['dev-x']), null);
  });
});

describe('devVersion', () => {
  it('appends g and the first 8 characters of the commit', () => {
    assert.equal(devVersion('0.50.0', 'c955f274abcdef'), '0.50.0-dev.gc955f274');
  });
  it('gives a valid version for a commit of digits with a leading zero', () => {
    assert.equal(devVersion('0.50.0', '01234567ab'), '0.50.0-dev.g01234567');
  });
});

describe('setKitVersion', () => {
  let root;
  const manifest = `${JSON.stringify({ name: '@sima-palette/ui', version: '0.0.0-development', peer: { a: '1' } }, null, 2)}\n`;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'set-kit-version-'));
    for (const file of [KIT_PACKAGE, KIT_VERSION_OUTPUT]) {
      mkdirSync(dirname(join(root, file)), { recursive: true });
    }
    writeFileSync(join(root, KIT_PACKAGE), manifest);
    writeFileSync(join(root, KIT_VERSION_OUTPUT), 'old\n');
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('writes the version into the manifest and the generated module', () => {
    setKitVersion(root, '0.51.0');
    const text = readFileSync(join(root, KIT_PACKAGE), 'utf8');
    assert.equal(text, manifest.replace('0.0.0-development', '0.51.0'));
    assert.match(readFileSync(join(root, KIT_VERSION_OUTPUT), 'utf8'), /KIT_VERSION = '0\.51\.0'/);
  });
  it('accepts a dev version of any commit', () => {
    const version = devVersion('0.50.0', '01234567ab');
    setKitVersion(root, version);
    assert.match(
      readFileSync(join(root, KIT_PACKAGE), 'utf8'),
      /"version": "0\.50\.0-dev\.g01234567"/,
    );
  });
  it('refuses a version that is no semver and changes nothing', () => {
    assert.throws(() => setKitVersion(root, 'banana'));
    assert.equal(readFileSync(join(root, KIT_PACKAGE), 'utf8'), manifest);
    assert.equal(readFileSync(join(root, KIT_VERSION_OUTPUT), 'utf8'), 'old\n');
  });
});
