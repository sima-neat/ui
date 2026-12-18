// Checks that a pull request into `main` comes from `develop` of this repository. Every merge into
// `main` releases, and a branch merged straight into `main` would skip the PR title check on
// `develop` and leave `develop` behind `main`.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * What is wrong with where a pull request comes from, as a sentence saying how to fix it, or null.
 * Only a pull request into `main` is held to the rule. A head repository that is gone (a deleted
 * fork) is `null`.
 */
export function sourceProblem({ baseRef, headRef, headRepo, baseRepo }) {
  if (baseRef !== 'main') return null;
  if (headRepo === baseRepo && headRef === 'develop') return null;
  const repo =
    headRepo === baseRepo
      ? ''
      : headRepo
        ? ` of \`${headRepo}\``
        : ' of a repository that no longer exists';
  const source = `\`${headRef}\`${repo}`;
  return (
    `A pull request into \`main\` must come from \`develop\` of \`${baseRepo}\`, since every merge into \`main\` makes a release; this one comes from ${source}. ` +
    'Merge the change into `develop` through a pull request of its own, then open the release pull request from `develop`.'
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { pull_request: pr } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const problem = sourceProblem({
    baseRef: pr.base.ref,
    headRef: pr.head.ref,
    headRepo: pr.head.repo?.full_name ?? null,
    baseRepo: pr.base.repo.full_name,
  });
  if (problem) {
    console.log(`::error::${problem}`);
    process.exit(1);
  }
}
