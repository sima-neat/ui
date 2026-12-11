// The map's frame budget: `neat-map` in each look (`full`, `quiet`) flown along the bench's
// 20 s path on its map page (`/#/map`), with Chrome's CPU at full speed and slowed 4× (CDP's
// `Emulation.setCPUThrottlingRate`; on a board the CPU is the board's own, so only full speed). A
// run passes when its frames are smooth, the bench's tier: p95 within 1.25 refresh intervals and
// at most 5 % dropped.
//
// It builds nothing: run `npm run bench:build` first. It serves `dist/bench/browser`, opens the
// installed Google Chrome headed (headless Chrome rasterizes in software and paces frames its own
// way, so its numbers say nothing of a person's), gives each run a page of its own, and writes the
// results as JSON to `--out` and as a Markdown table beside it (`.md`).
//
//   node projects/bench/harness/map-budget.mjs --out <file.json> [--only <name>]
//
// On the board, the harness starts a Chromium there and drives it through a tunnel, as
// `npm run bench:run` does, with the same options (`npm run bench:run -- --help`: `--target remote
// --ssh <user@board> --remote-display bare`, `--remote-*`, `--browser-flags`, `--viewport`,
// `--dpr`) and the bench served from this laptop through a reverse tunnel, which only the map's
// first load and its tiles' reads cross: the frames are measured after the map is idle. Take the
// board with `devkit-lock` first. `--serve board` does not work yet: its copy refuses the spaces in
// the glyph folders' names and its static server answers no byte ranges.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, UsageError } from './args.mjs';
import { openBrowser } from './browser.mjs';
import { runCleanups } from './cleanup.mjs';
import { startRemote } from './remote.mjs';
import { serveDist } from './serve.mjs';
import { interruptHandler } from './signals.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

const BASEMAPS = ['full', 'quiet'];
const THROTTLES = [1, 4];
/** The longest a run may take: the map's first load, the warm-up and ten seconds, slowed. */
const RUN_TIMEOUT_MS = 120_000;

/** Every run of the budget: a name, the page's query and the CPU throttle (only 1 on a board). */
export function mapMatrix({ board = false } = {}) {
  const runs = BASEMAPS.map((basemap) => ({ name: `basemap ${basemap}`, query: { basemap } }));
  return (board ? [1] : THROTTLES).flatMap((throttle) => runs.map((run) => ({ ...run, throttle })));
}

/** The page's address for a run's query. */
export function runUrl(base, query) {
  return `${base}#/map?${new URLSearchParams(query)}`;
}

/** Whether a run held the budget: its frames smooth. */
export function passes(result) {
  return result.tier === 'smooth';
}

/** The results as a Markdown table, a row a run. */
export function mapTable(rows) {
  const ms = (value) => value.toFixed(1);
  const head = [
    'Run',
    'CPU',
    'Hz',
    'fps',
    'p50 ms',
    'p95 ms',
    'p99 ms',
    'worst ms',
    'dropped %',
    'script p95 ms',
    'script worst ms',
    'Verdict',
  ];
  const line = (cells) => `| ${cells.join(' | ')} |`;
  return [
    line(head),
    line(head.map(() => '---')),
    ...rows.map(({ name, throttle, result }) =>
      line([
        name,
        `${throttle}×`,
        String(result.hz),
        ms(result.frames.fps),
        ms(result.frames.p50),
        ms(result.frames.p95),
        ms(result.frames.p99),
        ms(result.frames.worst),
        ms(result.frames.droppedPct),
        ms(result.script.p95),
        ms(result.script.worst),
        `${result.tier}, ${passes(result) ? 'pass' : 'fail'}`,
      ]),
    ),
  ].join('\n');
}

/** What `argv` leaves for the harness's own options once the budget's `--out` and `--only` are taken. */
export function splitArgs(argv) {
  const own = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out' || argv[i] === '--only') {
      own[argv[i].slice(2)] = argv[i + 1];
      i += 1;
    } else rest.push(argv[i]);
  }
  return { own, rest };
}

const log = (line) => console.error(`[map ${new Date().toISOString().slice(11, 19)}] ${line}`);

/** Runs the matrix (or the runs whose name holds `only`) and writes the results. */
async function main(argv, cleanups) {
  const { own, rest } = splitArgs(argv);
  if (!own.out) {
    throw new UsageError(
      'Usage: map-budget.mjs --out <file.json> [--only <name>] [--target remote --ssh <user@board> ' +
        '--remote-display bare] [bench:run options]',
    );
  }
  const options = parseArgs(['--machine', 'map-budget', ...rest]);
  const board = options.target.kind === 'remote';
  if (options.target.kind === 'cdp' && !options.url) {
    throw new UsageError(
      '--target cdp:<endpoint> needs --url: where the browser there loads the bench',
    );
  }
  const matrix = mapMatrix({ board }).filter((run) => !own.only || run.name.includes(own.only));
  if (matrix.length === 0) throw new UsageError(`no run's name holds "${own.only}"`);

  const dist = resolve(REPO, options.dist);
  let base = options.url;
  let target = options.target;
  if (!base || board) {
    const server = options.serve || options.url ? null : await serveDist(dist);
    if (server) {
      cleanups.push(() => server.close());
      log(`serving ${dist} at ${server.url}`);
      base = server.url;
    }
    if (board) {
      const remote = await startRemote({
        ssh: options.ssh,
        runId: Date.now().toString(36),
        remote: options.remote,
        headless: options.headless || !options.remote.display,
        browserFlags: options.browserFlags,
        serve: options.serve && { bind: options.serve.bind, dist },
        serverPort: server?.port,
        log,
        cleanups,
      });
      target = { kind: 'cdp', endpoint: remote.endpoint };
      base = options.url ?? remote.pageBase;
      log(`the browser loads the bench from ${base}`);
    }
  }
  const browser = await openBrowser({
    target,
    headless: options.headless,
    viewport: options.viewport,
    dpr: options.dpr,
    channel: board ? undefined : 'chrome',
    browserFlags: options.browserFlags,
  });
  cleanups.push(() => browser.close());

  const rows = [];
  for (const run of matrix) {
    const session = await browser.session();
    try {
      if (!board) {
        const cdp = await session.context.newCDPSession(session.page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: run.throttle });
      }
      await session.page.goto(runUrl(base, run.query));
      const handle = await session.page.waitForFunction(() => window.benchMap, null, {
        timeout: RUN_TIMEOUT_MS,
      });
      const result = await handle.jsonValue();
      rows.push({ ...run, result });
      log(`${run.name} at ${run.throttle}×: ${result.tier}, ${passes(result) ? 'pass' : 'fail'}`);
    } finally {
      await session.release();
    }
  }
  const facts = await browser.facts();
  const out = resolve(own.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `${JSON.stringify(
      {
        browser: facts.version,
        gpu: facts.gpu.featureStatus,
        mode: browser.mode,
        target: options.target.kind,
        ssh: options.ssh,
        runs: rows,
      },
      null,
      2,
    )}\n`,
  );
  writeFileSync(out.replace(/\.json$/, '') + '.md', `${mapTable(rows)}\n`);
  log(`wrote ${out}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const cleanups = [];
  let cleaned = null;
  const cleanup = () => (cleaned ??= runCleanups(cleanups, log));
  const onSignal = interruptHandler({
    log,
    teardown: cleanup,
    exit: (status) => process.exit(status),
  });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => onSignal(signal));
  let code = 0;
  try {
    await main(process.argv.slice(2), cleanups);
  } catch (error) {
    console.error(error instanceof UsageError ? error.message : error);
    code = error instanceof UsageError ? 2 : 1;
  } finally {
    if ((await cleanup()) > 0 && code === 0) code = 1;
  }
  process.exit(code);
}
