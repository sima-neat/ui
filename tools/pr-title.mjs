// Checks that a pull request's title is a Conventional Commit, since a PR into `develop` is
// squash-merged: the commit takes the PR's title as its title and the PR's description as its
// body, and semantic-release reads the release from those. For a breaking change that is a `!` in
// the title and a last paragraph of the description that starts with `BREAKING CHANGE: `.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { NOTE_KEYWORDS, TYPES } from './release/rules.mjs';

const TITLE = /^([A-Za-z]+)(\([^()\s][^()]*\))?(!)?: (\S.*)$/;
const TYPE_LIST = Object.keys(TYPES)
  .map((type) => `\`${type}\``)
  .join(', ');
const EXAMPLE = 'feat(map): routes with waypoints';

/** The paragraphs of a description, trimmed, with no empty ones. */
const paragraphs = (body) =>
  (body ?? '')
    .replaceAll('\r\n', '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

const startsNote = (paragraph) =>
  NOTE_KEYWORDS.some((keyword) => paragraph.startsWith(`${keyword}: `));

/**
 * What is wrong with a PR's title and description, one sentence per problem, each saying how to
 * fix it. Empty when both are fine.
 */
export function titleProblems(title, body) {
  const match = TITLE.exec(title);
  if (!match) {
    return [
      `The title "${title}" is not a Conventional Commit. Write it as \`type(scope): summary\`, with the scope optional, a lowercase type and a summary after a colon and a space, for example \`${EXAMPLE}\`.`,
    ];
  }
  const [, type, , bang] = match;
  if (!Object.hasOwn(TYPES, type)) {
    return [`The type \`${type}\` is not allowed. Use one of ${TYPE_LIST}, in lowercase.`];
  }

  const all = paragraphs(body);
  const notes = all.filter(startsNote);
  const lastIsNote = all.length > 0 && startsNote(all[all.length - 1]);
  if (bang && notes.length === 0) {
    return [
      'A title with `!` marks a breaking change, so the description needs a last paragraph starting with `BREAKING CHANGE:` that tells apps what to change.',
    ];
  }
  if (bang && !lastIsNote) {
    return [
      "The `BREAKING CHANGE:` paragraph must be the description's last paragraph, since everything after it counts as part of the note. Move it to the end.",
    ];
  }
  if (!bang && notes.length > 0) {
    return [
      'The description has a `BREAKING CHANGE:` paragraph, so the title needs a `!` before the colon, for example `feat(map)!: summary`. Or remove the paragraph if the change is not breaking.',
    ];
  }
  return [];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const problems = titleProblems(pr.title, pr.body);
  for (const problem of problems) console.log(`::error::${problem}`);
  if (problems.length > 0) {
    console.log(
      `\nA PR title is \`type(scope): summary\`, such as \`${EXAMPLE}\`. Allowed types: ${TYPE_LIST}.\n` +
        'A breaking change adds `!` to the title and ends the description with a paragraph that starts with `BREAKING CHANGE: `.',
    );
    process.exit(1);
  }
}
