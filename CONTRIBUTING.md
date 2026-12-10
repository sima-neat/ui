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

## Release

A release is a version bump, merged into `main` through a pull request, and a tag on the merge
commit. The tag's workflow (`.github/workflows/publish.yml`) builds the kit again, stages it on
npm as `@sima-palette/ui`, where a maintainer approves it, and makes a GitHub release that carries
the same tarball. Apps install the
kit from npm; they never build it. `main` on github.com/sima-neat/ui is protected: no direct push
and no force push; a change goes in through a pull request that a code owner approves, merged as a
merge commit. Tags are not protected.

1. On a release branch (`release/<version>`), bump `version` in `projects/neat-ui/package.json`,
   then run `npm run docs:emit`: it writes the new version into
   `projects/showcase/src/app/docs/generated/kit-version.ts`, which the showcase's top bar shows,
   and `npm run test:tools` fails while the two differ. The bump and that file go into the release
   commit together (step 4). The root `package.json` stays at `0.0.0`: it is the workspace, not the
   package.
2. Run `npm test -- --watch=false && npm run lint && npm run test:tools`, then `npm run pack`. It
   builds the kit and its stylesheet, runs `check:dist` and writes
   `dist/neat-ui/sima-palette-ui-<version>.tgz`, to inspect: the workflow builds and publishes its
   own. List it with `tar -tzf`: it holds one FESM bundle per entry point
   (`fesm2022/sima-palette-ui.mjs` and `fesm2022/sima-palette-ui-<name>.mjs`), the types,
   `styles/neat-ui.css`, `styles/neat-ui.tailwind.css`, `assets/favicon.svg`, `LICENSE` and
   `THIRD-PARTY-NOTICES.md`.
3. Retake the pictures, `npm run docs:capture`, then `npm run docs:pages`, and commit what
   changed.
4. Commit the bump as `Release neat-ui <version>`.
5. Push the branch, open a pull request into `main`, have a code owner approve it, and merge it
   with a merge commit.
6. Tag the merge commit and push the tag:

   ```bash
   git switch main && git pull --ff-only
   git tag v<version>
   git push origin v<version>
   ```

7. The tag's workflow runs the checks again, stages `@sima-palette/ui@<version>` on npm through
   npm's trusted publishing, with no token, and creates the GitHub release with the tarball. The
   trusted publisher may only stage: the version goes live once a maintainer of the npm package
   approves it, on the package's page on npmjs.com or with `npm stage approve <stage-id>` (the id
   from `npm stage list @sima-palette/ui`), with two-factor authentication. A pre-release (a
   version with a `-`, such as `0.50.0-next.1`) goes to the dist-tag `next`, so a plain
   `npm install @sima-palette/ui` never picks it. The workflow fails if the tag does not name
   the package's version. A version npm has already is not staged again: the run attaches the
   tarball npm serves to the release instead. Once the run has passed, the Pages workflow
   (`.github/workflows/pages.yml`) deploys the release's showcase to
   <https://sima-neat.github.io/ui/>, before the approval on npm; a pre-release deploys nothing.
   It runs as `main` has it and deploys the highest release tag without a `-` that `main`
   contains, so a tag on code that never went through a pull request is not deployed; "Run
   workflow" on `main` deploys it again.
8. Once it is approved, in each app, `npm install @sima-palette/ui@<version>` and commit the
   manifest and the lockfile.

To try a kit change in an app before it is released, run `npm run build` here and, in the app,
`npm install <neat-ui>/dist/neat-ui --no-save --install-links`, which installs the build as a
packed package without writing it into the app's manifest. An app's branch that should hold an
unreleased kit for a while takes the kit branch's dev build instead: every push to a branch but
`main` packs the kit (`.github/workflows/dev-build.yml`) as `<version>-dev.<commit>` and puts it
on a rolling GitHub pre-release of that branch, `dev-<branch>` (a `/` as `-`), which the app
installs by its address, and installs again for a newer push:

```bash
npm install https://github.com/sima-neat/ui/releases/download/dev-<branch>/sima-palette-ui-dev.tgz
```

Deleting the branch deletes its pre-release. The app moves to a released version before its own
branch is merged.

### The first release, 0.49.0

npm sets up a trusted publisher only for a package that exists, so the first version is published
by hand, once, before its tag is pushed, in this order:

1. Steps 1 to 5 above: the bump and `docs:emit`, the checks, the pictures, the release commit, and
   the pull request, approved and merged.
2. On `main` at the merge commit (`git switch main && git pull --ff-only`), check that `origin` is
   github.com/sima-neat/ui (`git remote -v`), then run `npm ci` and `npm run pack`.
3. `npm login`, with an account that may publish in the `sima-palette` npm organization.
4. `npm publish dist/neat-ui/sima-palette-ui-0.49.0.tgz --access public`, with the one-time
   password when npm asks for it (or `--otp <code>`).
5. On npmjs.com, the package `@sima-palette/ui`'s Settings, Trusted publisher, GitHub Actions:
   organization `sima-neat`, repository `ui`, workflow file `publish.yml`, environment `npm`, and
   neither "Allow npm publish" nor "Allow npm dist-tag", so the workflow may only stage.
6. In the same settings, publishing access: "Require two-factor authentication and disallow
   tokens".
7. Tag the merge commit and push the tag: `git tag v0.49.0`, then `git push origin v0.49.0`. The
   tag's run finds 0.49.0 on npm, skips the publish and makes the GitHub release with the tarball
   npm serves.

The first trusted publish is therefore the next release, and a wrong trusted-publisher setting
shows only then. A pre-release (`0.49.1-next.1`, say) tests it earlier without touching `latest`.
Once a release has been published by the workflow, delete this section.
