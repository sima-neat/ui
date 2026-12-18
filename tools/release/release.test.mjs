import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { titleProblems } from './pr-title.mjs';
import { preview, renderComment } from './preview.mjs';
import { TYPES } from './rules.mjs';

const cwd = import.meta.dirname;
let hash = 0;
const commit = (message) => ({ hash: (++hash).toString(16).padStart(40, '0'), message });
const run = (...messages) => preview({ cwd, commits: messages.map(commit), lastRelease: '0.50.0' });

describe('preview', () => {
  it('makes a minor release of a feature', async () => {
    const result = await run('feat(map): x');
    assert.equal(result.version, '0.51.0');
    assert.equal(result.type, 'minor');
  });

  it('makes a patch release of a fix and of a performance change', async () => {
    assert.equal((await run('fix: x')).version, '0.50.1');
    assert.equal((await run('perf: x')).version, '0.50.1');
  });

  it('makes a minor release of a breaking change and puts its note in the notes', async () => {
    const result = await run('feat(map)!: x\n\nWhat it does.\n\nBREAKING CHANGE: apps must y');
    assert.equal(result.version, '0.51.0');
    assert.equal(result.type, 'minor');
    const breaking = result.notes.indexOf('BREAKING CHANGES');
    assert.ok(breaking >= 0, result.notes);
    assert.ok(result.notes.indexOf('apps must y', breaking) > breaking, result.notes);
    assert.ok(!result.notes.includes('What it does'), result.notes);
  });

  it('releases nothing for documentation and a merge commit', async () => {
    const result = await run('docs: x', 'Merge pull request #9 from sima-neat/develop\n\nRelease');
    assert.equal(result.version, null);
    assert.equal(result.type, null);
    assert.equal(result.notes, '');
    assert.equal(result.counted, 0);
    assert.equal(result.total, 2);
  });

  it('takes the highest release of several commits and lists them all', async () => {
    const result = await run('feat: a', 'fix: b');
    assert.equal(result.version, '0.51.0');
    assert.equal(result.counted, 2);
    assert.match(result.notes, /\* a\b/);
    assert.match(result.notes, /\* b\b/);
  });

  it('gives each type the release its rule names', async () => {
    for (const [type, release] of Object.entries(TYPES)) {
      assert.equal((await run(`${type}: x`)).type, release, type);
    }
  });

  it('finds a breaking change exactly where the PR title check finds a note', async () => {
    for (const body of [
      'BREAKING CHANGE: x',
      'breaking-change: x',
      '* BREAKING CHANGE: x',
      '  | BREAKING CHANGE x',
      'Text.\nBreaking change in the API.',
      'This is a BREAKING CHANGE: x',
      'BREAKING CHANGES: x',
      'BREAKING CHANGE',
      '- BREAKING CHANGE: x',
    ]) {
      const breaking = (await run(`fix: a\n\n${body}`)).type === 'minor';
      assert.equal(titleProblems('fix: a', body).length > 0, breaking, body);
    }
  });

  it('passes a breaking change in the PR title check only when the notes show its whole note', async () => {
    const end = 'and the end of the note';
    for (const body of [
      `What.\n\nBREAKING CHANGE: apps must y\n${end}`,
      `What.\n\n---\n\nBREAKING CHANGE: apps must y\n${end}`,
      `What.\n- a line in dashes -\n\nBREAKING CHANGE: apps must y\n${end}`,
      `BREAKING CHANGE: apps must y\nsee #7\n${end}`,
      `BREAKING CHANGE: apps must y\nuse #ff0000 now\n${end}`,
      `BREAKING CHANGE: apps must y\nCloses #7\n${end}`,
      `BREAKING CHANGE: apps must use #ff0000\n${end}`,
    ]) {
      const whole = (await run(`feat(map)!: x\n\n${body}`)).notes.includes(end);
      assert.equal(titleProblems('feat(map)!: x', body).length === 0, whole, body);
    }
  });

  it('makes a patch release of a revert whose description is what GitHub writes', async () => {
    assert.equal((await run('revert: x\n\nReverts sima-neat/ui#7')).version, '0.50.1');
  });

  it('keeps a breaking revert a minor release', async () => {
    const result = await run('revert!: x\n\nBREAKING CHANGE: apps must y');
    assert.equal(result.type, 'minor');
  });

  it('leaves out of the release a commit marked [skip release] or [release skip]', async () => {
    const result = await run('fix: a', 'feat: b [skip release]', 'feat: c\n\n[Release  Skip]');
    assert.equal(result.version, '0.50.1');
    assert.equal(result.type, 'patch');
    assert.equal(result.counted, 1);
    assert.equal(result.total, 3);
    assert.equal((await run('feat: b [skip release]')).version, null);
  });

  it('reads the commits since the newest release tag merged into HEAD', async (t) => {
    const repo = mkdtempSync(join(tmpdir(), 'release-preview-'));
    t.after(() => rmSync(repo, { recursive: true, force: true }));
    const git = (...args) =>
      execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', ...args], {
        cwd: repo,
        encoding: 'utf8',
      });
    const commitFile = (message) => {
      writeFileSync(join(repo, 'file.txt'), message);
      git('add', 'file.txt');
      git('commit', '--quiet', '-m', message);
    };
    git('init', '--quiet', '--initial-branch=develop');
    commitFile('feat: before');
    git('tag', 'v0.50.0');
    commitFile('fix: after');
    commitFile('docs: after');
    git('checkout', '--quiet', '-b', 'other');
    commitFile('feat: elsewhere');
    git('tag', 'v0.60.0');
    git('checkout', '--quiet', 'develop');

    const result = await preview({ cwd: repo });
    assert.equal(result.version, '0.50.1');
    assert.equal(result.counted, 1);
    assert.equal(result.total, 2);
  });
});

describe('renderComment', () => {
  it('starts with the marker the workflow finds it by', async () => {
    assert.ok(renderComment(await run('feat: a')).startsWith('<!-- release-preview -->\n'));
  });

  it('names the version and holds the notes', async () => {
    const comment = renderComment(await run('feat: a'));
    assert.match(comment, /`0\.51\.0`/);
    assert.match(comment, /\* a\b/);
  });

  it('says the merge releases nothing when no commit makes a release', async () => {
    const comment = renderComment(await run('docs: x'));
    assert.match(comment, /releases nothing/);
  });
});
