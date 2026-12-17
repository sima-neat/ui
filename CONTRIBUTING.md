# Contributing to neat-ui

How to work on the kit itself: what is where, how to run it, the rules that matter most, and how
to add a component and cut a release. [AGENTS.md](AGENTS.md) is the complete guide, with every rule
and its reason; this page is the way in, and links there for the details.

## What is where

| Folder              | What it holds                                                                        |
| ------------------- | ------------------------------------------------------------------------------------ |
| `projects/neat-ui`  | The kit, published as `@sima-palette/ui`: one primary entry point, one per component |
| `projects/showcase` | The kit's docs app: every topic's examples, live, with their code and the API        |
| `projects/bench`    | The rendering bench, which measures how much diagram a machine draws. Never shipped  |
| `tools`             | The repo's scripts: docs generation, pictures, checks                                |
| `docs`              | The [writing guide](docs/writing.md), the [glossary](docs/glossary.md), the pictures |

The kit's primary entry point (`@sima-palette/ui`) holds what the shell and every page need. Every
other component has its own entry point (`@sima-palette/ui/dialog`, `@sima-palette/ui/charts`, …),
so an app's main bundle carries only what its shell imports. AGENTS.md lists them all under
[What this repo is](AGENTS.md#what-this-repo-is).

## Run it

You need Node 24 (see `.node-version`).

```bash
npm ci
npm start                     # the showcase, at http://localhost:4200
npm test -- --watch=false     # unit tests for the kit, the showcase and the bench
npm run lint                  # ESLint and Stylelint
npm run test:tools            # the repo tools' tests, and the docs and README checks
npm run build                 # the kit, into dist/neat-ui
```

The showcase is where you see a change: each topic shows its examples in light and dark. The
[Commands](AGENTS.md#commands) table in AGENTS.md lists the rest.

## The rules that matter most

Each of these is in [Rules](AGENTS.md#rules) with its reason and its escape hatch.

- **Reuse what the kit has.** If nothing fits, propose a kit change instead of building around it.
- **Style only through theme tokens and component inputs.** No color literals outside the theme
  folders, no deep selectors, no `!important`.
- **Entry points depend one way.** A secondary entry imports the primary by its package name;
  the primary never imports a secondary one.
- **Never edit the vendored Spartan code** in `projects/neat-ui/src/lib/ui/`. It only changes
  through `npm run helm:add`. See [How the kit is built on Spartan](AGENTS.md#how-the-kit-is-built-on-spartan).
- **Every public part has a doc comment and an example.** The docs are generated from them, and
  `npm run docs:emit -- --check` fails without them.
- **Write as [docs/writing.md](docs/writing.md) says, with the [glossary](docs/glossary.md)'s
  names.** American English; `npm run test:tools` catches the British spellings.

## Add a component

1. Create its entry point, `projects/neat-ui/<name>/`, as the existing ones are, and register it
   in the places [AGENTS.md lists](AGENTS.md#what-this-repo-is) ("To add an entry point").
2. Start from Spartan: build the component on its brain primitive and its helm component where
   either exists, then move it toward the kit's look through tokens. A component of the kit's own
   says why Spartan's does not fit ([how](AGENTS.md#how-the-kit-is-built-on-spartan)).
3. Give every public part, input, model and output a doc comment.
4. Add a topic for it in `projects/showcase/src/app/docs/topics.ts`, and examples in
   `projects/showcase/src/app/examples/<topic>/`, one `*.example.ts` each with its template in
   the `*.example.html` beside it (`templateUrl`). The class doc is the example's caption.
5. Run `npm run docs:emit` and `npm run docs:pages`, then look at the topic in the showcase in both
   themes.
6. If an example makes a good picture for the README's gallery, mark it `@gallery` (one per
   topic), then run `npm run docs:capture -- --gallery` and `npm run docs:gallery`.

## Docs and pictures

- `npm run docs:emit` writes the showcase's docs from the kit's source and the examples. The
  output is committed; never edit it.
- `npm run docs:capture` builds the showcase and takes a picture of each example, light and dark,
  into `docs/images`. `-- --gallery` takes only the README gallery's pictures. An example whose
  content opens in an overlay says what to click with `@capture click <selector>`. An example
  whose point is motion (a live chart) is marked `@animated`, and is also taken as an animation,
  which the docs show in its picture's place; `-- --only animations` takes only those.
- `npm run docs:pages` writes the Markdown docs, `docs/README.md` and a page per topic, from the
  same sources as the showcase. Never edit them; their check runs in `npm run test:tools`.
- `npm run docs:gallery` writes the README's gallery from the `@gallery` examples. Its check runs
  in `npm run test:tools`.

## Before a pull request

Run lint, the tests and the three builds; CI runs the same.

```bash
npm run lint
npm test -- --watch=false
npm run test:tools
npm run build && npm run check:dist
npm run build:showcase
npm run bench:build
```

### The pull request's title

Every change reaches `develop` as a pull request that is squash-merged, so the PR's title becomes
the commit's title and its description the commit's body. Releases are made from those commits:
the title decides whether a change releases, and which version. Write it as a Conventional Commit,
`type(scope): summary`, with the scope optional:

| Type                                                        | What it releases |
| ----------------------------------------------------------- | ---------------- |
| `feat`                                                      | a minor version  |
| `fix`, `perf`, `revert`                                     | a patch version  |
| `docs`, `test`, `ci`, `chore`, `refactor`, `build`, `style` | nothing          |

Lowercase type, then a colon and a space, then the summary. The scope names the part, such as the
entry point (`map`, `charts`). Examples:

- `feat(map): routes with waypoints`
- `fix(charts): the readout stays inside the card`

A breaking change, one an app must change its code for, is marked twice. Put a `!` before the
colon, `feat(map)!: pick a route by its line`, and end the description with a paragraph that
starts with `BREAKING CHANGE:` and says what an app must change. The paragraph goes into the
release notes; the rest of the description does not. Below version 1.0, a breaking change releases
a minor version, not a major one.

The check `pr-title` (`.github/workflows/pr-title.yml`, rule in `tools/release/pr-title.mjs`) fails
while the title is not in this form, or while the `!` and a `BREAKING CHANGE:` note do not go
together. semantic-release counts a line that starts with `BREAKING CHANGE:` as a note wherever it
stands, and everything after it as part of the note, so the check also fails a note that does not
start in the description's last paragraph. And it fails a note the release notes would cut short:
the commit parser ends the message at a line that starts and ends with `-` (such as `---`), and the
note at a `#` reference (`#7`, a color such as `#ff0000`) on a line after its first. Editing the
title or the description runs it again. It is a required check on `develop`, so a PR cannot merge
until it passes.

Do not edit the commit message in GitHub's squash dialog: the check reads the PR, not the dialog,
so an edit there skips it. Edit the PR's title or description instead.

## Release

A release is a pull request from `develop` into `main`. Merging it makes semantic-release read the
commits since the last release, pick the version from their types (above), tag the merge commit
`v<version>` and create the GitHub release with its notes. Nothing is committed for it: no file in
the repo changes. That release then starts the publish workflow
(`.github/workflows/publish.yml`), which builds the kit again, stages it on npm as
`@sima-palette/ui`, where a maintainer approves it, and attaches the same tarball to the release.
Apps install the kit from npm; they never build it. `main` and `develop` on github.com/sima-neat/ui
are protected: no direct push and no force push; a change goes in through a pull request that a
code owner approves, squashed into `develop` and merged into `main` as a merge commit.

To release:

1. Make sure `develop` holds what the release should. Run `npm run pack` on it to inspect the
   package: it builds the kit and its stylesheet, runs `check:dist` and writes
   `dist/neat-ui/sima-palette-ui-<version>.tgz`, which has the placeholder version below. List it
   with `tar -tzf`: it holds one FESM bundle per entry point (`fesm2022/sima-palette-ui.mjs` and
   `fesm2022/sima-palette-ui-<name>.mjs`), the types, `styles/neat-ui.css`,
   `styles/neat-ui.tailwind.css`, `assets/favicon.svg`, `LICENSE` and `THIRD-PARTY-NOTICES.md`.
2. Retake the pictures with `npm run docs:capture`, then `npm run docs:pages`, and merge what
   changed as a `docs:` pull request into `develop`. A `docs:` change releases nothing by itself.
3. Open a pull request from `develop` into `main`, and have a code owner approve it. Only
   `develop` may go into `main`: the check `release-source` fails any other branch, and it is
   required on `main`. Why: every merge into `main` releases, and a branch merged straight into it
   would skip the title check. The rulesets require `pr-title` on `develop` and `release-source` on
   `main` without requiring a branch to be up to date before merging: `develop` never holds
   `main`'s merge commits, so it is always behind `main`.
4. Read the comment the `preview` job of `release-preview.yml` leaves on the pull request (and its
   run's summary). It shows the version and the notes the merge will release, from the same
   configuration the release uses, and says so when the merge would release nothing. It updates
   when you push to `develop`. Merged PRs cannot be edited, so if the version or the notes are not
   what you mean, hold the release and merge a follow-up PR into `develop` (a `fix:` or `revert:`
   PR, say) whose title says what the release should hold.
5. Merge it with a merge commit. The workflow `.github/workflows/release.yml` runs on the push to
   `main`, as the GitHub App `neat-ui-release`, and creates the tag and the release. The app's key
   lives in the repository's `release` environment, which only `main` may deploy to. A push whose
   commits release nothing (only `docs:`, `test:`, and the like) makes no release.
6. The release starts the publish workflow, which runs the checks again and stages
   `@sima-palette/ui@<version>` on npm through npm's trusted publishing, with no token. The
   trusted publisher may only stage: the version goes live once a maintainer of the npm package
   approves it, on the package's page on npmjs.com or with `npm stage approve <stage-id>` (the id
   from `npm stage list @sima-palette/ui`), with two-factor authentication. A version npm has
   already is not staged again: the run attaches the tarball npm serves to the release instead.
   Once the run has passed, the Pages workflow (`.github/workflows/pages.yml`) deploys the
   release's showcase to <https://sima-neat.github.io/ui/>, before the approval on npm. It runs as
   `main` has it and deploys the highest release tag without a `-` that `main` contains; "Run
   workflow" on `main` deploys it again.
7. Once it is approved, in each app, `npm install @sima-palette/ui@<version>` and commit the
   manifest and the lockfile.

The GitHub releases are the changelog; the repo has no `CHANGELOG.md`.

### When a release goes wrong

- **The release run fails after pushing its tag.** semantic-release pushes the tag `v<version>`
  together with every other tag it fetched, so a dev build that re-creates its `dev-<branch>` tag
  meanwhile can fail the push after `v<version>` has reached the repository, before the GitHub
  release exists. The run's last step then names the tag. A re-run alone would release nothing,
  since it takes the tag for the last release: a repository admin deletes the tag first,
  `git push origin :refs/tags/v<version>`, then re-runs the failed run, which releases the same
  version. Merge nothing into `main` until it has. That way holds only while no later run of the
  release workflow has started: runs on `main` queue, and the next one starts once the failed one
  ends, takes the tag for the last release and releases from there (a re-run of the failed run
  then releases nothing, since its commit is behind `main`). If one has started, keep the tag and
  have an admin create its release by hand, with the notes of the release PR's preview comment:
  `gh release create v<version> --verify-tag --title v<version> --notes-file <notes.md>`. That
  starts the publish workflow as any release does.
- **The publish run fails.** Re-run it from the Actions tab; it can be repeated. A version npm
  already has is not staged again: the run attaches the tarball npm serves to the release instead.
  A version staged and still waiting for its approval is refused by npm, so a re-run fails until
  a maintainer approves it.
- **A release is broken.** A released version is not changed or taken back: the next release fixes
  it, from a `fix:` or `revert:` PR into `develop` and a release PR as usual.

### Where the version comes from

The version is the git tag. `projects/neat-ui/package.json` holds the placeholder
`0.0.0-development`, and so does the showcase's generated `kit-version.ts`, so nothing in a release
commits a version. Each build sets the real one first: `node tools/set-kit-version.mjs --tag
v<version>` writes it into the working copy's `package.json` and into `kit-version.ts` with
`docs:emit`'s own renderer, so the package and the showcase's top bar agree. The publish and Pages
workflows do this from the release's tag; never commit its result. Tags `v*` are protected by a
ruleset: only the `neat-ui-release` app and repository admins may create, move or delete one, since
a tag publishes. For the same reason the `npm` environment, which the publish workflow stages
through, takes only a run on a `v*` tag.

semantic-release lives in `tools/release/`, a package of its own with its own lockfile and exact
versions, so it is no dependency of the kit or the workspace. `npm ci --prefix tools/release &&
npm test --prefix tools/release` runs its tests. The type list is in `tools/release/rules.mjs`,
which the release and the title check both read.

### A pre-release

A pre-release is made by hand, by a repository admin, since only admins and the release app may
create a `v*` tag. It is a GitHub release marked pre-release, whose version is the one the release
PR's preview shows plus `-next.<n>`:

```bash
gh release create v<version>-next.<n> --prerelease --target develop
```

The publish workflow stages it under the dist-tag `next`, so a plain `npm install
@sima-palette/ui` never picks it. It is not part of the automatic releases, and Pages deploys
nothing for it. The tag must be `v<semver>`: the publish workflow does not run for a tag without
the `v`, and fails for any other.

### Trying a change in an app

To try a kit change in an app before it is released, run `npm run build` here and, in the app,
`npm install <neat-ui>/dist/neat-ui --no-save --install-links`, which installs the build as a
packed package without writing it into the app's manifest. An app's branch that should hold an
unreleased kit for a while takes the kit branch's dev build instead: every push to a branch but
`main` packs the kit (`.github/workflows/dev-build.yml`) as `<version>-dev.g<commit>`, where
`<version>` is the newest release tag and `<commit>` the commit's first 8 characters, and puts it on
a rolling GitHub pre-release of that branch, `dev-<branch>` (a `/` as `-`), which the app installs
by its address, and installs again for a newer push:

```bash
npm install https://github.com/sima-neat/ui/releases/download/dev-<branch>/sima-palette-ui-dev.tgz
```

Deleting the branch deletes its pre-release. The app moves to a released version before its own
branch is merged.

### The package's settings on npm

For whoever maintains `@sima-palette/ui` on npmjs.com. On the package's Settings page:

- **Trusted publisher:** GitHub Actions, organization `sima-neat`, repository `ui`, workflow file
  `publish.yml`, environment `npm`, and neither "Allow npm publish" nor "Allow npm dist-tag", so the
  workflow may only stage.
- **Publishing access:** "Require two-factor authentication and disallow tokens".

npm expires a trusted publisher that no publish has validated within 48 hours, so after a long gap
between releases the next staging can fail with E401. Create the trusted publisher again with the
same values.
