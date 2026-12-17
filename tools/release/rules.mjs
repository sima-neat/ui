// The release rules, stated once: which commit types make which release. The semantic-release
// configuration and the PR title check both read this file, so they cannot disagree. It has no
// dependencies, so the check runs without `npm ci`.
//
// The kit is below 1.0, so a breaking change makes a minor release, not a major one.

/** Each commit type and the release it makes (`null`: none). `revert` is the preset's default. */
export const TYPES = {
  feat: 'minor',
  fix: 'patch',
  perf: 'patch',
  revert: 'patch',
  docs: null,
  test: null,
  ci: null,
  chore: null,
  refactor: null,
  build: null,
  style: null,
};

/** commit-analyzer's `releaseRules`: the rest is the conventionalcommits preset's default. */
export const RELEASE_RULES = [{ breaking: true, release: 'minor' }];

/** The keywords that start a breaking-change note in a commit message. */
export const NOTE_KEYWORDS = ['BREAKING CHANGE', 'BREAKING-CHANGE'];
