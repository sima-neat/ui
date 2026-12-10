/*
 * A page for every address of the showcase on GitHub Pages, so each one answers 200.
 *
 *   node tools/pages-routes.mjs [<root>]   write them into <root>/dist/showcase/browser
 *
 * Pages serves files and nothing else: an address the showcase routes (a topic's page) is no file,
 * so Pages answers it with `404.html` and the status 404. A copy of the build's `index.html` as
 * `404.html` makes such an address show its page all the same, but link checkers, link previews and
 * search engines take the status at its word. So each address the showcase routes gets the same
 * copy as `<address>.html`, which Pages serves for `<address>` with the status 200, and `404.html`
 * stays for the rest: a page example's own page (`/demo/<topic>/<example>`, which only its card
 * links to), an address with a query, a mistyped one, which the app sends to Getting started.
 *
 * The addresses are the docs' routes, read from `<root>`'s `topics.ts` through `docs-routes.ts`,
 * and the showcase's own pages (`SHOWCASE_PAGES`). `<root>` is the release the Pages workflow
 * builds, which may be older than this file: the workflow runs it as `main` has it, beside a
 * worktree of the release (`.github/workflows/pages.yml`).
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

/** Where the showcase's build puts the files a browser loads, below a checkout's root. */
export const BUILT = 'dist/showcase/browser';

/**
 * The showcase's own pages, in no group: the Quick start, the Tutorial and the search's page
 * (`app.routes.ts`, which its imports keep from being loaded here, so this tool's spec holds the
 * list to that file's routes).
 */
export const SHOWCASE_PAGES = ['getting-started', 'getting-started/tutorial', 'search'];

/** An address as the routes write it: segments of lower-case letters, digits and hyphens. */
const ADDRESS = /^[a-z0-9-]+(\/[a-z0-9-]+)*$/;

/**
 * Every address the showcase routes to a page of its own, without the leading slash: its own
 * pages, then each group's and each category's route (which go on to their first topic) and every
 * topic's page. A page example's route is left out: which examples are pages is known only once a
 * topic's examples module loads, which needs the app.
 */
export async function pagePaths(root = ROOT) {
  const docs = join(root, 'projects/showcase/src/app/docs');
  const [{ GROUPS }, { docsRoutes }] = await Promise.all([
    import(pathToFileURL(join(docs, 'topics.ts')).href),
    import(pathToFileURL(join(docs, 'docs-routes.ts')).href),
  ]);
  const docsPages = docsRoutes(GROUPS)
    .filter((route) => !route.loadChildren)
    .map((route) => route.path);
  return [...SHOWCASE_PAGES, ...docsPages];
}

/**
 * Writes the build's `index.html` as `<path>.html` for each path, and as `404.html`, into the
 * built folder `dist`. Throws, before it writes anything, for a folder without `index.html`, a
 * path that is no address (so nothing lands outside `dist`) and one that a file of the build
 * already has.
 */
export function writePages(dist, paths) {
  const index = join(dist, 'index.html');
  if (!existsSync(index)) throw new Error(`${dist} has no index.html: build the showcase first`);
  const bad = paths.filter((path) => !ADDRESS.test(path));
  if (bad.length)
    throw new Error(`not an address: ${bad.map((p) => JSON.stringify(p)).join(', ')}`);
  const taken = paths.filter((path) => existsSync(join(dist, `${path}.html`)));
  if (taken.length)
    throw new Error(`the build already has ${taken.map((p) => `${p}.html`).join(', ')}`);
  for (const path of paths) {
    const page = join(dist, `${path}.html`);
    mkdirSync(dirname(page), { recursive: true });
    copyFileSync(index, page);
  }
  copyFileSync(index, join(dist, '404.html'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(process.argv[2] ?? ROOT);
  const paths = await pagePaths(root);
  writePages(join(root, BUILT), paths);
  console.log(`Wrote ${paths.length} pages and 404.html into ${join(root, BUILT)}.`);
}
