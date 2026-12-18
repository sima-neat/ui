// Checks that a pull request's title is a Conventional Commit, since a PR into `develop` is
// squash-merged: the commit takes the PR's title as its title and the PR's description as its
// body, and semantic-release reads the release from those. For a breaking change that is a `!` in
// the title and a last paragraph of the description that starts with `BREAKING CHANGE: `. The
// commit parser finds a note on any line, not only at a paragraph's start, in any case and after
// spaces, `*` or `|`, and takes everything after it as part of the note, so a note line anywhere
// needs the `!`, and the first one must lie in the last paragraph.
//
// The parser also ends a message at a line that starts and ends with `-` (`---`), and a note at a
// `#` reference on a line after its first, so a note can lose text that the release notes then
// leave out. Rather than copy those rules, the check parses the message with the parser the
// release notes use, set up as the release notes generator sets it up, and compares the note it
// finds with the note as written. That is why the check lives here and runs after `npm ci`.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CommitParser } from 'conventional-commits-parser';
import releaseConfig from './release.config.mjs';
import { NOTE_KEYWORDS, TYPES } from './rules.mjs';

const NOTES_PLUGIN = '@semantic-release/release-notes-generator';

/**
 * The parser the release notes generator makes (`generateNotes` in its `index.js`): GitHub's
 * reference words and issue prefixes from its host table, then the preset's parser options, then
 * the plugin's own. The host table is not in the package's exports, so it is read by its path.
 */
async function releaseNotesParser() {
  const [, options] = releaseConfig.plugins.find(
    (plugin) => Array.isArray(plugin) && plugin[0] === NOTES_PLUGIN,
  );
  const { default: loadPreset } = await import(`conventional-changelog-${options.preset}`);
  const hostsUrl = new URL('lib/hosts-config.js', import.meta.resolve(NOTES_PLUGIN));
  const { referenceActions, issuePrefixes } = (await import(hostsUrl)).default.github;
  const preset = await loadPreset(options.presetConfig);
  return new CommitParser({
    referenceActions,
    issuePrefixes,
    ...preset.parser,
    ...options.parserOpts,
  });
}

const parser = await releaseNotesParser();

const TITLE = /^([A-Za-z]+)(\([^()\s][^()]*\))?(!)?: (\S.*)$/;
const TYPE_LIST = Object.keys(TYPES)
  .map((type) => `\`${type}\``)
  .join(', ');
const EXAMPLE = 'feat(map): routes with waypoints';

/** A blank line, which may hold spaces or tabs, separates paragraphs. */
const PARAGRAPH_BREAK = /\r?\n[ \t]*\r?\n/;
/**
 * A line that starts a breaking-change note: the pattern conventional-commits-parser tests each
 * line of a message with (`getNotesRegex` in its `regex.js`), so the check and the release agree.
 */
const NOTE_LINE = new RegExp(`^[\\s|*]*(?:${NOTE_KEYWORDS.join('|')})[:\\s]+`, 'i');

/** Whether any line of a paragraph starts a breaking-change note. */
const hasNote = (paragraph) => paragraph.split('\n').some((line) => NOTE_LINE.test(line));

/** Text with every run of white space made one space, trimmed. */
const squeezed = (text) => text.split(/\s+/).filter(Boolean).join(' ');

/**
 * The text of the note as written: the last paragraph from its first note line on, without the
 * keywords that start note lines.
 */
const writtenNote = (paragraph) => {
  const lines = paragraph.split('\n');
  const first = lines.findIndex((line) => NOTE_LINE.test(line));
  return squeezed(
    lines
      .slice(first)
      .map((line) => line.replace(NOTE_LINE, ''))
      .join('\n'),
  );
};

/** The text of the notes the release notes would show for a commit of this title and body. */
const parsedNote = (title, body) =>
  squeezed(
    parser
      .parse(`${title}\n\n${body.replaceAll('\r\n', '\n')}`)
      .notes.map((note) => note.text)
      .join('\n'),
  );

/** The paragraphs of a description, trimmed, with no empty ones. */
const paragraphs = (body) =>
  (body ?? '')
    .replaceAll('\r\n', '\n')
    .split(PARAGRAPH_BREAK)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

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
  const firstNote = all.findIndex(hasNote);
  if (bang && firstNote < 0) {
    return [
      'A title with `!` marks a breaking change, so the description needs a last paragraph starting with `BREAKING CHANGE:` that tells apps what to change.',
    ];
  }
  if (bang && firstNote !== all.length - 1) {
    return [
      "The `BREAKING CHANGE:` paragraph must be the description's last paragraph, since everything after it counts as part of the note. Move it to the end.",
    ];
  }
  if (bang) {
    const shown = parsedNote(title, body);
    if (shown !== writtenNote(all.at(-1))) {
      return [
        `The release notes would show the \`BREAKING CHANGE:\` paragraph as "${shown}", not all of it. The commit parser ends the message at a line that starts and ends with \`-\` (such as \`---\`), anywhere in the description, and ends the note at a \`#\` reference (\`#7\`, or a color such as \`#ff0000\`) on a line after its first. Reword or remove such lines.`,
      ];
    }
  }
  if (!bang && firstNote >= 0) {
    return [
      'The description has a line that starts with `BREAKING CHANGE` (in any case), which marks a breaking change, so the title needs a `!` before the colon, for example `feat(map)!: summary`. Or reword that line if the change is not breaking.',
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
