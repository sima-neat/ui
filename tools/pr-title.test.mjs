import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { titleProblems } from './pr-title.mjs';
import { TYPES } from './release/rules.mjs';

describe('titleProblems', () => {
  it('passes a Conventional Commit title', () => {
    for (const title of [
      'feat(map): routes with waypoints',
      'fix: a typo',
      'docs(readme): pictures',
      'ci(release): semantic-release',
    ]) {
      assert.deepEqual(titleProblems(title, null), [], title);
    }
  });

  it('passes every type the rules list', () => {
    for (const type of Object.keys(TYPES)) {
      assert.deepEqual(titleProblems(`${type}: x`, null), [], type);
    }
  });

  it('names one problem for a title that breaks the form', () => {
    for (const title of ['Map routes', 'Feat: x', 'feat(map) : x', 'feat: ', 'fixup! fix: x']) {
      assert.equal(titleProblems(title, null).length, 1, title);
    }
  });

  it('lists the allowed types for an unknown type', () => {
    const problems = titleProblems('feature: x', null);
    assert.equal(problems.length, 1);
    for (const type of Object.keys(TYPES)) assert.match(problems[0], new RegExp(`\\b${type}\\b`));
  });

  describe('a breaking change', () => {
    const note = 'Text.\n\nBREAKING CHANGE: apps must call init().';

    it('passes with a ! and a last paragraph that starts with the keyword', () => {
      assert.deepEqual(titleProblems('feat(map)!: x', note), []);
      assert.deepEqual(titleProblems('feat(map)!: x', note.replaceAll('\n', '\r\n')), []);
      assert.deepEqual(
        titleProblems('feat(map)!: x', 'BREAKING-CHANGE: apps must call init().\n'),
        [],
      );
    });

    it('fails with a ! and no note', () => {
      const problems = titleProblems('feat(map)!: x', null);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /needs a last paragraph starting with `BREAKING CHANGE:`/);
    });

    it('fails with a note and no !', () => {
      const problems = titleProblems('feat(map): x', note);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /needs a `!`/);
    });

    it('fails when another paragraph follows the note', () => {
      const problems = titleProblems('feat(map)!: x', `${note}\n\nMore text.`);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /must be the description's last paragraph/);
    });
  });
});
