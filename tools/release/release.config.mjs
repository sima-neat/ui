// semantic-release's configuration for the kit, the one place the release is set up: the release
// workflow runs semantic-release with it (`--extends`), and the release PR's preview runs its
// plugins with it (`preview.mjs`). Which commit makes which release is `rules.mjs`, which the PR
// title check reads too.
//
// The plugins are named, since semantic-release's default set includes `@semantic-release/npm`,
// which would publish and edit `package.json`: the version lives in the tag, and `publish.yml`
// publishes once the GitHub release exists. Nothing is committed back.
import { NOTE_KEYWORDS, RELEASE_RULES } from './rules.mjs';

const PRESET = {
  preset: 'conventionalcommits',
  parserOpts: { noteKeywords: NOTE_KEYWORDS },
};

export default {
  branches: ['main'],
  tagFormat: 'v${version}',
  repositoryUrl: 'https://github.com/sima-neat/ui.git',
  plugins: [
    ['@semantic-release/commit-analyzer', { ...PRESET, releaseRules: RELEASE_RULES }],
    ['@semantic-release/release-notes-generator', PRESET],
    [
      '@semantic-release/github',
      {
        // No comments or labels on the released pull requests and no issue for a failed release:
        // the comments would notify every author on each release, and a failure shows as a
        // failed run.
        successCommentCondition: false,
        failCommentCondition: false,
        releasedLabels: false,
      },
    ],
  ],
};
