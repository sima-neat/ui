// Writes the kit's real version into a working copy for a build. The repo holds a placeholder,
// since semantic-release commits nothing and the version lives in the git tag.
//
//   node tools/set-kit-version.mjs --tag v0.51.0 [--root <dir>]
//   node tools/set-kit-version.mjs --dev <sha> [--root <dir>]
//
// Only `node:` built-ins, so a workflow can run it without `node_modules`.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIT_PACKAGE, KIT_VERSION_OUTPUT, renderKitVersion } from './kit-version.mjs';

const NUMBER = '(0|[1-9]\\d*)';
const IDENTIFIER = '(?:0|[1-9]\\d*|\\d*[a-zA-Z-][0-9a-zA-Z-]*)';
const PRERELEASE = `(?:-${IDENTIFIER}(?:\\.${IDENTIFIER})*)`;
const BUILD = '(?:\\+[0-9a-zA-Z-]+(?:\\.[0-9a-zA-Z-]+)*)';
const SEMVER = `${NUMBER}\\.${NUMBER}\\.${NUMBER}${PRERELEASE}?${BUILD}?`;
const SEMVER_PATTERN = new RegExp(`^${SEMVER}$`);
const TAG_PATTERN = new RegExp(`^v(${SEMVER})$`);

/** `v0.51.0` as `0.51.0`; throws on anything that is not `v<semver>`. */
export function versionFromTag(tag) {
  const match = TAG_PATTERN.exec(tag);
  if (!match) throw new Error(`Not a release tag (v<semver>): "${tag}"`);
  return match[1];
}

/** The highest release among the tags, as a version without the `v`; null if there is none. */
export function newestRelease(tags) {
  let best = null;
  for (const tag of tags) {
    const match = TAG_PATTERN.exec(tag);
    if (!match || match[1].includes('-')) continue;
    const parts = match[1].split('+')[0].split('.').map(Number);
    if (!best || compare(parts, best.parts) > 0) best = { version: match[1], parts };
  }
  return best ? best.version : null;
}

function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * The version of a build off a branch: the newest release plus the commit, after a `g` as `git
 * describe` writes it, since a commit of digits only with a leading zero is no valid pre-release
 * identifier.
 */
export function devVersion(base, sha) {
  return `${base}-dev.g${sha.slice(0, 8)}`;
}

/** Writes `version` into the kit's manifest and the showcase's generated version module. */
export function setKitVersion(root, version) {
  if (!SEMVER_PATTERN.test(version)) throw new Error(`Not a semantic version: "${version}"`);
  const manifestPath = join(root, KIT_PACKAGE);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  manifest.version = version;
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(root, KIT_VERSION_OUTPUT), renderKitVersion(version));
}

function main(argv) {
  const options = new Map();
  for (let i = 0; i < argv.length; i += 2) options.set(argv[i], argv[i + 1]);
  const root = resolve(
    options.get('--root') ?? join(dirname(fileURLToPath(import.meta.url)), '..'),
  );
  let version;
  if (options.has('--tag')) {
    version = versionFromTag(options.get('--tag'));
  } else if (options.has('--dev')) {
    const tags = execFileSync('git', ['tag', '--list', 'v*'], { cwd: root, encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
    version = devVersion(newestRelease(tags) ?? '0.0.0', options.get('--dev'));
  } else {
    throw new Error('Usage: set-kit-version.mjs (--tag <tag> | --dev <sha>) [--root <dir>]');
  }
  setKitVersion(root, version);
  console.log(version);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
