// The release rules, stated once: which commit types make which release. The semantic-release
// configuration and the PR title check both read this file, so they cannot disagree. It has no
// dependencies, so the check runs without `npm ci`.
//
// The kit is below 1.0, so a breaking change makes a minor release, not a major one.

/** Each commit type and the release it makes (`null`: none). */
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

/**
 * commit-analyzer's `releaseRules`, checked before its defaults (which cover `feat`, `fix` and
 * `perf`). A breaking change makes a minor release. A `revert:` title makes a patch: the default
 * rule counts a commit as a revert only by the line "This reverts commit <sha>.", which `git
 * revert` writes but a squashed PR's description (GitHub writes "Reverts sima-neat/ui#7") lacks.
 * Where both match, the higher release wins, so a breaking revert is still a minor.
 */
export const RELEASE_RULES = [
  { breaking: true, release: 'minor' },
  { type: 'revert', release: 'patch' },
];

/** The keywords that start a breaking-change note in a commit message. */
export const NOTE_KEYWORDS = ['BREAKING CHANGE', 'BREAKING-CHANGE'];
