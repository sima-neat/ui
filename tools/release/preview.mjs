// What merging a release PR into `main` will release: the version and the notes. It runs
// semantic-release's own plugins with the release configuration (`release.config.mjs`), so the
// preview and the release cannot disagree, over the commits since the newest release tag merged
// into HEAD. On a PR that is the merge result's HEAD, not `develop`'s: each release tag sits on a
// merge commit of `main` that `develop` never contains.
//
//   node tools/release/preview.mjs [--out <file>]
//
// It prints the PR comment, appends it to `$GITHUB_STEP_SUMMARY` when that is set, and writes it
// to `--out` for the workflow to post.
import { execFileSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { newestRelease } from '../set-kit-version.mjs';
import config from './release.config.mjs';
import { TYPES } from './rules.mjs';

/** The marker the workflow finds its comment by, to edit it rather than add another. */
export const MARKER = '<!-- release-preview -->';

const ANALYZER = '@semantic-release/commit-analyzer';
const NOTES = '@semantic-release/release-notes-generator';
const SILENT = { log() {}, warn() {}, error() {}, success() {} };
/**
 * semantic-release leaves a commit whose message holds this out of the analysis, though not out of
 * the notes (`lib/definitions/plugins.js`, `analyzeCommits.preprocess`).
 */
const SKIP_RELEASE = /\[skip\s+release]|\[release\s+skip]/i;

/** A plugin of the configuration: its module and its options. */
async function plugin(name) {
  const entry = config.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);
  if (!entry) throw new Error(`The release configuration has no ${name}`);
  return { module: await import(name), options: Array.isArray(entry) ? entry[1] : {} };
}

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8' });

/** The newest release merged into HEAD and the commits since, as semantic-release reads them. */
function readHistory(cwd) {
  const lastRelease = newestRelease(
    git(cwd, 'tag', '--merged', 'HEAD', '--list', 'v*').split('\n'),
  );
  const range = lastRelease ? [`v${lastRelease}..HEAD`] : ['HEAD'];
  const commits = git(cwd, 'log', '--format=%H%x00%B%x1e', ...range)
    .split('\x1e')
    .map((record) => record.trim())
    .filter(Boolean)
    .map((record) => {
      const [hash, message] = record.split('\x00');
      return { hash, message: message.trimEnd() };
    });
  return { lastRelease, commits };
}

/** The version after `version` for a release type; semantic-release's first release is 1.0.0. */
function nextVersion(version, type) {
  if (!version) return '1.0.0';
  const [major, minor, patch] = version.split('.').map(Number);
  if (type === 'major') return `${major + 1}.0.0`;
  if (type === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

/**
 * The release that the commits since `lastRelease` make: its `version` and release `type` (both
 * null for none), its `notes`, and how many of the `total` commits make a release (`counted`).
 * Without `commits`, reads them and the last release from git in `cwd`.
 */
export async function preview({ cwd, commits, lastRelease }) {
  if (!commits) ({ commits, lastRelease } = readHistory(cwd));
  const analyzer = await plugin(ANALYZER);
  const notesGenerator = await plugin(NOTES);
  const context = { cwd, env: process.env, logger: SILENT, options: config };
  const analyze = (list) =>
    analyzer.module.analyzeCommits(analyzer.options, {
      ...context,
      commits: list.filter((commit) => !SKIP_RELEASE.test(commit.message)),
    });

  const type = await analyze(commits);
  let counted = 0;
  for (const commit of commits) if (await analyze([commit])) counted++;
  if (!type) return { version: null, type: null, notes: '', counted, total: commits.length };

  const version = nextVersion(lastRelease, type);
  const notes = await notesGenerator.module.generateNotes(notesGenerator.options, {
    ...context,
    commits,
    lastRelease: lastRelease ? { version: lastRelease, gitTag: `v${lastRelease}` } : {},
    nextRelease: { type, version, gitTag: `v${version}` },
  });
  return { version, type, notes: notes.trim(), counted, total: commits.length };
}

const RELEASING_TYPES = Object.keys(TYPES)
  .filter((type) => TYPES[type])
  .map((type) => `\`${type}\``)
  .join(', ');

/** The PR comment for a preview, starting with `MARKER`. */
export function renderComment({ version, type, notes, counted, total }) {
  const commits = total === 1 ? '1 commit' : `${total} commits`;
  const lines = [MARKER, '## Release preview', ''];
  if (!version) {
    lines.push(
      `Merging this pull request releases nothing: no commit since the last release (${commits} in all) is of a type that makes a release (${RELEASING_TYPES}) or marked as a breaking change.`,
    );
  } else {
    lines.push(
      `Merging this pull request releases \`${version}\`, a ${type} release: ${counted} of the ${commits} since the last release make it. These are its notes:`,
      '',
      notes,
    );
  }
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const out = args[0] === '--out' ? args[1] : null;
  const comment = renderComment(await preview({ cwd: process.cwd() }));
  console.log(comment);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, comment);
  if (out) writeFileSync(out, comment);
}
