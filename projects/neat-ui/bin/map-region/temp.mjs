// The command's temporary folders, and the one way it deletes anything: a folder it made itself
// with `mkdtemp` in this run, whole. Every other path is refused before anything is removed, so no
// argument, variable or result of a search can make the command delete a file of the user's.
import { lstatSync, realpathSync, rmSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, realpath, rm } from 'node:fs/promises';
import { basename, isAbsolute, join } from 'node:path';

/** What every folder the command makes starts with, so a stray one is recognizable. */
export const TEMP_PREFIX = 'neat-map-region-';

/** The folders this run made, by their real path. */
const created = new Set();

/**
 * Makes a fresh, empty folder inside `parent` (made too if missing) and returns its real path,
 * which `removeTempDir` later accepts.
 */
export async function makeTempDir(parent) {
  await mkdir(parent, { recursive: true });
  const dir = await realpath(await mkdtemp(join(parent, TEMP_PREFIX)));
  created.add(dir);
  return dir;
}

/**
 * Whether `dir` is a folder this run made with `makeTempDir`: an absolute path, as it returned it,
 * whose name starts with `TEMP_PREFIX`. A pure check on the string, for the guard and its tests.
 */
export function isOwnTempDir(dir) {
  return (
    typeof dir === 'string' &&
    isAbsolute(dir) &&
    created.has(dir) &&
    basename(dir).startsWith(TEMP_PREFIX)
  );
}

/**
 * Removes a folder `makeTempDir` made, with everything in it. Refuses any other path, and one that
 * is no longer the folder it was (replaced by a link, say), before removing anything.
 */
export async function removeTempDir(dir) {
  if (!isOwnTempDir(dir)) {
    throw new Error(`refusing to remove ${String(dir)}: not a folder this run made`);
  }
  const stats = await lstat(dir).catch(() => null);
  if (stats === null) {
    created.delete(dir);
    return;
  }
  if (!stats.isDirectory() || (await realpath(dir)) !== dir) {
    throw new Error(`refusing to remove ${dir}: it is no longer the folder this run made`);
  }
  await rm(dir, { recursive: true, force: true });
  created.delete(dir);
}

/**
 * Removes every folder this run made and still has, at once, for an exit on Ctrl-C. The same check
 * as `removeTempDir` stands before each; a folder that fails it is left.
 */
export function removeTempDirsSync() {
  for (const dir of [...created]) {
    if (!isOwnTempDir(dir)) continue;
    const stats = lstatSync(dir, { throwIfNoEntry: false });
    if (stats === undefined || !stats.isDirectory() || realpathSync(dir) !== dir) continue;
    rmSync(dir, { recursive: true, force: true });
    created.delete(dir);
  }
}
