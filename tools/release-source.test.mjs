import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { sourceProblem } from './release-source.mjs';

const REPO = 'sima-neat/ui';
const pr = (change) => ({
  baseRef: 'main',
  headRef: 'develop',
  headRepo: REPO,
  baseRepo: REPO,
  ...change,
});

describe('sourceProblem', () => {
  it('passes develop of this repository into main', () => {
    assert.equal(sourceProblem(pr({})), null);
  });

  it('refuses another branch, naming develop', () => {
    const problem = sourceProblem(pr({ headRef: 'feat/x' }));
    assert.match(problem, /`develop`/);
    assert.match(problem, /`feat\/x`/);
  });

  it('refuses develop of a fork', () => {
    assert.match(sourceProblem(pr({ headRepo: 'someone/ui' })), /`someone\/ui`/);
  });

  it('refuses a head repository that is gone', () => {
    assert.notEqual(sourceProblem(pr({ headRepo: null })), null);
  });

  it('leaves a pull request into another branch alone', () => {
    assert.equal(sourceProblem(pr({ baseRef: 'develop', headRef: 'feat/x' })), null);
  });
});
