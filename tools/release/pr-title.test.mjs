import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { titleProblems } from './pr-title.mjs';
import { TYPES } from './rules.mjs';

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
    for (const title of [
      'Map routes',
      'Feat: x',
      'feat(map) : x',
      'feat: ',
      'fixup! fix: x',
      'feat!(map): x',
      'feat(): x',
    ]) {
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

    it('counts a line of spaces or tabs as a blank line between paragraphs', () => {
      assert.deepEqual(titleProblems('feat!: a', 'Text.\n \nBREAKING CHANGE: x'), []);
      assert.deepEqual(titleProblems('feat!: a', 'Text.\r\n\t\r\nBREAKING CHANGE: x'), []);
    });

    it('passes a note that starts on a later line of the last paragraph', () => {
      assert.deepEqual(titleProblems('feat!: a', 'Text.\nBREAKING CHANGE: x'), []);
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

    it('fails with a note on any line of the description and no !', () => {
      for (const body of [
        'Text\nBREAKING CHANGE: x',
        'Text.\n\nBREAKING-CHANGE: x',
        'BREAKING CHANGE: x\n\nMore text.',
      ]) {
        const problems = titleProblems('fix: a', body);
        assert.equal(problems.length, 1, body);
        assert.match(problems[0], /needs a `!`/, body);
      }
    });

    it('finds a note as the commit parser does: any case, after a bullet, without a colon', () => {
      for (const body of [
        'Text.\n\nbreaking change: x',
        'Text.\n\nBreaking-Change: x',
        'Text.\n\n* BREAKING CHANGE: x',
        'Text.\n\n  | BREAKING CHANGE: x',
        'Text.\n\nBREAKING CHANGE x',
        'Text.\n\nBreaking change in the API.',
      ]) {
        const problems = titleProblems('fix: a', body);
        assert.equal(problems.length, 1, body);
        assert.match(problems[0], /needs a `!`/, body);
        assert.deepEqual(titleProblems('fix!: a', body), [], body);
      }
    });

    it('takes no other line for a note', () => {
      for (const body of [
        'This is a BREAKING CHANGE: x',
        'BREAKING CHANGES: x',
        'BREAKING CHANGE',
        '- BREAKING CHANGE: x',
      ]) {
        assert.deepEqual(titleProblems('fix: a', body), [], body);
      }
    });

    it('passes a note of several lines, which the release notes show whole', () => {
      const body = 'Text.\n\nBREAKING CHANGE: apps must y\nand call init() first.';
      assert.deepEqual(titleProblems('feat(map)!: x', body), []);
      assert.deepEqual(titleProblems('feat(map)!: x', body.replaceAll('\n', '\r\n')), []);
    });

    it('fails when a line of dashes before the note ends the message for the parser', () => {
      for (const body of [
        'Text\n\n---\n\nBREAKING CHANGE: apps must y',
        'Text\n-- a line in dashes --\n\nBREAKING CHANGE: apps must y',
      ]) {
        const problems = titleProblems('feat(map)!: x', body);
        assert.equal(problems.length, 1, body);
        assert.match(problems[0], /would show the `BREAKING CHANGE:` paragraph as "x"/, body);
      }
    });

    it('fails when a # reference on a later line of the note ends it', () => {
      for (const body of [
        'BREAKING CHANGE: apps must y\nsee #7 for more\nand this line',
        'BREAKING CHANGE: apps must y\nuse #ff0000 now\nand this line',
        'BREAKING CHANGE: apps must y\nCloses #7',
      ]) {
        const problems = titleProblems('feat(map)!: x', body);
        assert.equal(problems.length, 1, body);
        assert.match(problems[0], /would show the `BREAKING CHANGE:` paragraph as "apps must y"/);
      }
    });

    it('fails when another paragraph follows the note', () => {
      const problems = titleProblems('feat(map)!: x', `${note}\n\nMore text.`);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /must be the description's last paragraph/);
    });

    it("fails when the first note is not in the description's last paragraph", () => {
      const body = 'Text\nBREAKING CHANGE: a\n\nMore text.\n\nBREAKING CHANGE: b';
      const problems = titleProblems('feat!: x', body);
      assert.equal(problems.length, 1);
      assert.match(problems[0], /must be the description's last paragraph/);
    });
  });
});
