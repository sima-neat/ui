/*
 * Pictures of the showcase's examples for the Markdown docs: each example's live area, in light
 * and in dark, as WebP under `docs/images/<topic>/<example>.<scheme>.webp`, and for an example
 * marked `@animated` an animation of it as well, `<example>.<scheme>.animated.webp`. An example
 * marked `@unpictured` gets neither.
 *
 *   npm run docs:capture                         build the showcase, then capture every example
 *   npm run docs:capture -- --topic button,bev   only these topics
 *   npm run docs:capture -- --gallery            only the README gallery's pictures (`@gallery`)
 *   npm run docs:capture -- --only animations    only the animations (or `stills`)
 *   node tools/docs-capture.mjs --help           the options, without building first
 *
 * How it works: it serves the built showcase (`dist/showcase/browser`) on a local port and opens
 * each example in Chrome through Playwright, at a fixed viewport and pixel ratio and with reduced
 * motion, so every run frames the examples alike. The scheme comes from the kit's stored choice
 * (`neat-ui:color-scheme`), as a user's would. An example is taken on its capture route
 * (`/capture/<topic>/<example>`), a page load of its own in the showcase's capture app: its live
 * area alone, the one its card shows it in, outside the shell and 900 CSS px wide inside its border
 * (1800 px at the pixel ratio of 2), which the tool checks before each picture. So a picture of the
 * area alone is exactly 1800 px wide unless trimmed narrower, and nothing around an example on a
 * docs page (the rail, the page, the card) moves its picture, as 0.46's narrower rail once did,
 * widening every picture by 8 px. A page example (`@page`) is the showcase's content area on its
 * own route (`/demo/<topic>/<example>`), in the shell, which is its subject. The topics come from
 * the showcase's own `topics.ts`, their examples from docs:emit and their addresses from
 * `docs-routes.ts`, so the list cannot drift from the routes. Hand-made topics (the theme's tokens)
 * have no examples and are left out.
 *
 * An example whose content opens in an overlay (a popover, a tooltip, a dialog, a toast) says what
 * to do first in its class doc, `@capture click <selector>` or `@capture hover <selector>`, which
 * docs:emit checks: the tool clicks every element the selector matches in the example (or hovers
 * the first) and pictures the example with what opened beside it, or what opened alone when it is
 * modal or far from it (`pictureFrame`).
 *
 * Every example is taken in a browser context of its own, on Playwright's fake clock, held from the
 * start (`openContext`): the page's timers, frames and CSS animations move only as the tool moves
 * the clock (`advance`), and what the page loads finishes on the real clock in between. Each starts
 * alike: its timers' time from 0, the date at `CLOCK_START` in UTC, `Math.random` from a fixed
 * seed, fresh storage. So an example that changes on a timer (a reply that streams in) is pictured
 * at the same moment in every run and in both schemes: the settle time after it appears
 * (`--settle`), or the moment its `@still <seconds>s` names, both counted from the example's
 * construction; timers that start only after a load (a chunk, a grammar) are not pinned to the
 * clock. With `@capture` or `@play`, that moment is when it is acted on, and the picture follows
 * once the action has settled; a `@play wait` waits on the fake clock too. A `<video>` plays on the
 * browser's own clock; one of a streamed canvas (the showcase's test patterns) is pictured once it
 * shows the canvas's last paint (`videosCaughtUp`). A map's tiles are parsed in
 * MapLibre's worker on the real clock, so a map is pictured once it is no longer `aria-busy`, the
 * fake clock stepping a frame at a time until then (`LOADING`).
 *
 * Chrome encodes the WebP (a canvas's `toBlob`), so there is no image library to install. The
 * live area's rounded corners are cut out of the picture, transparent, so it sits on GitHub's page
 * in either theme without the showcase's card around it.
 *
 * An animation (`@animated`, for an example whose point is motion: a live chart, the bird's-eye
 * view) is taken in a context of its own, without reduced motion, on the same fake clock: after the
 * example settles, the clock is stepped one frame at a time (`animation`), and the page's CSS
 * animations with it, so every frame is the same time apart whatever a screenshot costs. Each frame
 * is cut to the still's framing in Chrome, losslessly (PNG), and sharp (libwebp) joins the frames
 * into a lossless animated WebP at its slowest, smallest setting: the kit's flat colors and sharp
 * edges come out smaller lossless than lossy, and with no artifacts. Moving blur is the exception
 * (the message box's glows: 2.7 MB lossless, 400 kB lossy), so an example tagged `@animated lossy`
 * is encoded lossy (`animationEncoding`). The animation is taken at the stills' pixel ratio, so the
 * docs show both at one width. Media that plays on the browser's own clock (a `<video>`) is not
 * stepped.
 *
 * It never fails over sizes: past the budget (per picture, per animation and in all) it warns,
 * since a picture a little over is better than none. Nor does it delete: a picture under
 * `docs/images` that no example produced (its example was renamed or removed) is listed for you
 * to delete.
 */
import { createReadStream } from 'node:fs';
import { mkdir, readdir, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { byteRange } from './byte-range.mjs';
import { pictureFile } from './docs-pages.mjs';
import { writeFakeCamera } from './fake-camera.mjs';
import { fakeMediaFlags, writeFakeVoice } from './fake-voice.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

export const DEFAULTS = {
  dist: 'dist/showcase/browser',
  out: 'docs/images',
  /**
   * Room around an example's fixed width for what it opens; a page example's page at a desktop's
   * width.
   */
  viewport: { width: 1280, height: 900 },
  /** Sharp on a high-density screen; GitHub scales the picture down to its column. */
  dpr: 2,
  /** WebP quality, 0 to 1. */
  quality: 0.85,
  /**
   * How long an example runs on the fake clock before its picture is taken, from its
   * construction, so live data has arrived, unless its `@still` says otherwise.
   */
  settleMs: 1200,
  /** An animation's length and frames per second; it loops. */
  animation: { ms: 4000, fps: 10 },
  channel: 'chrome',
  /** What to take: `all`, `stills` or `animations`. */
  only: 'all',
  /**
   * How many examples are taken at once, each in a browser context of its own (`runJobs`); those
   * that depend on the real clock (`usesRealClock`) are taken one at a time after the rest. 6 was
   * the knee on an 8-core laptop (2026-12-13, the whole capture): 1 took 1057 s, 2 784, 4 693, 6
   * 634, 8 626, 12 614 with the maps, videos and chat alone; with only the chat alone, 6 took
   * 494 s, and with only push-to-talk alone about 330 s; its peak memory was about 4 GB over what
   * was in use before. At 12, a scripted
   * animation came out with its frames merged differently, as at 6 now and then: the steps' CSS
   * transitions run on the browser's clock between the tool's steps.
   */
  jobs: 6,
  /** Warn past these: one picture, one animation, and all of them together. */
  budget: {
    pictureBytes: 150 * 1024,
    animationBytes: 400 * 1024,
    totalBytes: 40 * 1024 * 1024,
  },
};

/** What `--only` takes. */
/** The quality of an animation tagged `@animated lossy`. */
const LOSSY_QUALITY = 85;

/**
 * How an animation's frames are joined, by sharp (libwebp): losslessly at its slowest, smallest
 * setting, or, for an example tagged `@animated lossy`, lossy at `LOSSY_QUALITY` with its
 * transparent corners kept whole. Each frame shows for `step` ms, and the animation loops.
 */
export function animationEncoding(animation, step, frames) {
  const encoding = animation?.lossy
    ? { quality: LOSSY_QUALITY, alphaQuality: 100, smartSubsample: true }
    : { lossless: true };
  return { ...encoding, effort: 6, minSize: true, loop: 0, delay: Array(frames).fill(step) };
}

export const TAKES = ['all', 'stills', 'animations'];

export const SCHEMES = ['light', 'dark'];

/** How long an action of `@capture` may wait for its target. */
const ACT_TIMEOUT_MS = 5000;

/**
 * The fake clock's time when an example's page opens, the same in every run, so a date or a time
 * an example shows is too (the contexts are in UTC and US English).
 */
const CLOCK_START = Date.UTC(2026, 0, 1, 12);
/** The seed of every capture page's `Math.random`, so a figure drawn at random is the same. */
const RANDOM_SEED = 0x5eed;
/**
 * How far the fake clock moves at a time while an example's page loads, and while the example
 * runs. Loading moves it by nothing: `runFor(0)` fires the timers already due, which is all Angular
 * needs to render, so every example appears at the very moment the clock was set to and a still
 * shows the same instant in every run (a step of 1 ms let it appear a millisecond or two apart,
 * enough to tip a figure counted in hundredths).
 */
const LOAD_STEP_MS = 0;
const RUN_STEP_MS = 100;
/** How long, on the real clock, a page may take to load what it asks for or to show its example. */
const LOAD_TIMEOUT_MS = 30_000;
/**
 * Parts that finish drawing off the fake clock and say so until they have: a map, whose worker
 * parses its tiles in real time, is `aria-busy` until MapLibre has drawn them, and the camera
 * dialog's preview until the fake camera, which starts in real time, gives its first frame. A still
 * waits for them, the clock stepping a frame at a time (`FRAME_MS`) so they can draw what arrived.
 */
const LOADING = 'neat-map[aria-busy="true"], neat-chat-camera-dialog [aria-busy="true"]';
const FRAME_MS = 16;
/**
 * How long, on the real clock, the videos of a streamed canvas (the showcase's test patterns) must
 * present no new frame before a still (`videosCaughtUp`).
 */
const VIDEO_QUIET_MS = 200;
/** Requests that stay open as long as the page does (a video's media, a stream): not waited for. */
const STREAMS = new Set(['media', 'eventsource', 'websocket']);

/** The kit's stored color scheme (ThemeService). */
export const SCHEME_KEY = 'neat-ui:color-scheme';

/**
 * What is pictured: an example's live area on its capture route (trimmed to what the example
 * draws), or a page example's content area in the shell (whole).
 */
const LIVE_AREA = 'app-live-area';
const PAGE_AREA = 'main.content';

/** The live area's width inside its border on a capture route, in CSS px (`live-area.css`). */
export const PICTURE_WIDTH = 900;

/**
 * Why the live area at `path`, `width` by `height` CSS px inside its border, cannot be pictured: it
 * is not `PICTURE_WIDTH` wide, so its pictures would not be the docs' width, or it has no height,
 * so there is nothing to picture (what holds it gave it none). Null when it can.
 */
export function pictureAreaProblem(path, { width, height }) {
  if (Math.abs(width - PICTURE_WIDTH) >= 0.01) {
    return (
      `${path}: the live area is ${width} CSS px wide inside its border, not ${PICTURE_WIDTH}; ` +
      "live-area.css states the pictures' width"
    );
  }
  if (height <= 0) return `${path}: the live area has no height inside its border`;
  return null;
}

const HELP = `Usage: node tools/docs-capture.mjs [options]

Captures every example of the built showcase in light and dark as WebP under docs/images,
and animates the examples marked @animated. Each example is taken alone on its capture route
(/capture/<topic>/<example>), 900 CSS px wide inside its border, so a picture of it alone is
1800 px wide unless trimmed narrower; a page example on its own route in the shell. Build the
showcase first (npm run docs:capture does both).

  --topic <ids>      only these topics, comma-separated (button,bev)
  --gallery          only the examples marked @gallery, the README gallery's pictures
  --only <what>      stills or animations (the @animated examples'); both by default
  --out <dir>        where the pictures go (${DEFAULTS.out})
  --dist <dir>       the built showcase (${DEFAULTS.dist})
  --channel <name>   Playwright's browser channel (${DEFAULTS.channel}: the installed Google
                     Chrome; chromium after \`npx playwright install chromium\`)
  --settle <ms>      how long each example runs on the fake clock before its picture,
                     unless its @still says (${DEFAULTS.settleMs})
  --jobs <n>         how many examples are taken at once (${DEFAULTS.jobs}); those of
                     push-to-talk, which records in real time, one at a time after
  --help             this text`;

/** The options from the command line's arguments; throws with the reason for one it cannot read. */
export function parseArgs(argv) {
  const options = { ...DEFAULTS, topics: null, gallery: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const value = () => {
      const next = argv[++i];
      if (next === undefined || next.startsWith('--')) throw new Error(`${arg} needs a value`);
      return next;
    };
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--topic') options.topics = value().split(',').filter(Boolean);
    else if (arg === '--gallery') options.gallery = true;
    else if (arg === '--only') {
      options.only = value();
      if (!TAKES.includes(options.only)) throw new Error(`--only takes ${TAKES.join(', ')}`);
    } else if (arg === '--out') options.out = value();
    else if (arg === '--dist') options.dist = value();
    else if (arg === '--channel') options.channel = value();
    else if (arg === '--settle') {
      const ms = Number(value());
      if (!Number.isFinite(ms) || ms < 0) throw new Error('--settle takes a number of ms');
      options.settleMs = ms;
    } else if (arg === '--jobs') {
      const jobs = Number(value());
      if (!Number.isInteger(jobs) || jobs < 1)
        throw new Error('--jobs takes a whole number from 1');
      options.jobs = jobs;
    } else throw new Error(`unknown option ${arg} (--help lists them)`);
  }
  return options;
}

/**
 * The ids of the topics to capture, in rail order: every topic generated from the kit (`load`), or
 * those `only` names. Throws for a name in `only` that is no such topic.
 */
export function topicsToCapture(groups, placedTopics, only = null) {
  const all = groups
    .flatMap(placedTopics)
    .filter(({ topic }) => topic.load)
    .map(({ topic }) => topic.id);
  if (!only) return all;
  const unknown = only.filter((id) => !all.includes(id));
  if (unknown.length) throw new Error(`no such topic with examples: ${unknown.join(', ')}`);
  return all.filter((id) => only.includes(id));
}

/**
 * A topic's examples as docs:emit reads them, in the topic's order, each with the address it is
 * pictured at (`path`): its capture route (`capturePath`), or a page example's (`@page`) own route
 * (`demoPath`). An example with no component (the showcase's shell, code only) has no picture.
 */
export function examplesToCapture(topic, examples, { capturePath, demoPath }) {
  return examples
    .filter((example) => example.component)
    .map((example) => ({
      ...example,
      path: example.page ? demoPath(topic, example.id) : capturePath(topic, example.id),
    }));
}

/**
 * Where an example's picture goes, relative to the output folder, or its animation's: the names
 * docs:pages and the README's gallery read (`pictureFile` in `docs-pages.mjs`).
 */
export const picturePath = (topic, example, scheme, animated = false) =>
  pictureFile(`${topic}/${example}`, scheme, animated);

/**
 * The warnings for pictures past the budget (an animation's, `animated`, is its own), biggest
 * first, then one for the total.
 */
export function budgetWarnings(pictures, budget = DEFAULTS.budget) {
  const kb = (bytes) => `${Math.round(bytes / 1024)} kB`;
  const limit = ({ animated }) => (animated ? budget.animationBytes : budget.pictureBytes);
  const warnings = [...pictures]
    .filter((picture) => picture.bytes > limit(picture))
    .sort((a, b) => b.bytes - a.bytes)
    .map((picture) => `${picture.path} is ${kb(picture.bytes)}, over ${kb(limit(picture))}`);
  const total = pictures.reduce((sum, { bytes }) => sum + bytes, 0);
  if (total > budget.totalBytes) {
    warnings.push(`the pictures are ${kb(total)} in all, over ${kb(budget.totalBytes)}`);
  }
  return warnings;
}

/** The smallest box around `rects`. */
const union = (rects) => {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.width));
  const bottom = Math.max(...rects.map((r) => r.y + r.height));
  return { x, y, width: right - x, height: bottom - y };
};

/** Whether `a` and `b` overlap once `a` is grown by `reach` on every side. */
const near = (a, b, reach) =>
  b.x < a.x + a.width + reach &&
  a.x - reach < b.x + b.width &&
  b.y < a.y + a.height + reach &&
  a.y - reach < b.y + b.height;

/**
 * The part of an example's live `area` its picture shows: the `content` (the box around what the
 * example draws) with the area's own `padding` around it, inside the area's `border`, which the
 * picture leaves out so that no edge of it is cut in half. A wide area whose example draws a row of
 * small controls becomes a picture of the controls, not of an empty strip. No content (nothing
 * measured) keeps the whole area, inside its border.
 */
export function trimToContent(area, content, { border = 0, padding = 0 } = {}) {
  const inner = {
    x: area.x + border,
    y: area.y + border,
    right: area.x + area.width - border,
    bottom: area.y + area.height - border,
  };
  const box = content
    ? {
        x: Math.max(inner.x, content.x - padding),
        y: Math.max(inner.y, content.y - padding),
        right: Math.min(inner.right, content.x + content.width + padding),
        bottom: Math.min(inner.bottom, content.y + content.height + padding),
      }
    : inner;
  return {
    x: box.x,
    y: box.y,
    width: Math.max(0, box.right - box.x),
    height: Math.max(0, box.bottom - box.y),
    radius: Math.max(0, area.radius - border),
  };
}

/**
 * Where the picture of an example opened by `@capture` is taken (`clip`, CSS px of the viewport,
 * kept inside it) and what of it is drawn (`shapes`, rounded boxes relative to the clip; the rest
 * is transparent): the example's `area` with the overlay's `surfaces` when they open beside it (a
 * popover, a tooltip, a select's list, which touch their trigger); the surfaces alone when they
 * are `modal` (a dialog, over a dimmed page) or open away from it (toasts in the screen's corner);
 * the area alone when nothing opened. So the picture holds the example and what it opened, never
 * the page around them.
 */
export function pictureFrame({ area, surfaces, modal, viewport, reach = 32 }) {
  let shapes = [area];
  if (surfaces.length) {
    shapes = !modal && near(area, union(surfaces), reach) ? [area, ...surfaces] : surfaces;
  }
  const frame = union(shapes);
  const x = Math.max(0, Math.floor(frame.x));
  const y = Math.max(0, Math.floor(frame.y));
  const right = Math.min(viewport.width, Math.ceil(frame.x + frame.width));
  const bottom = Math.min(viewport.height, Math.ceil(frame.y + frame.height));
  return {
    clip: { x, y, width: right - x, height: bottom - y },
    shapes: shapes.map(({ x: sx, y: sy, width, height, radius }) => ({
      x: sx - x,
      y: sy - y,
      width,
      height,
      radius,
    })),
  };
}

// --- scripts (`@play`) ---------------------------------------------------------------------------

/** How long the cursor takes to reach a step's target, and how long a step holds after it acts. */
export const PLAY_TIMING = { moveMs: 600, holdMs: 700, pressMs: 150, tailMs: 1000 };

/**
 * When each step of a script happens, in ms from the animation's start: a hover or a click moves
 * the cursor from `start` to its target, acts on `arrive` and holds until `end`; a wait holds for
 * its time. `total` leaves `tailMs` after the last step, so the end state shows before the loop.
 */
export function playTimeline(steps, timing = PLAY_TIMING) {
  let at = 0;
  const timeline = steps.map((step) => {
    if (step.action === 'wait') {
      const entry = { ...step, start: at, arrive: at, end: at + step.ms };
      at = entry.end;
      return entry;
    }
    const entry = {
      ...step,
      start: at,
      arrive: at + timing.moveMs,
      end: at + timing.moveMs + timing.holdMs,
    };
    at = entry.end;
    return entry;
  });
  return { steps: timeline, total: at + timing.tailMs };
}

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Where the cursor is at `t` ms: at `from` until the first move, gliding (eased) to each target
 * while its step moves, then resting there. `points[i]` is step i's target point, null for a
 * wait. Pressed for `pressMs` after a click acts.
 */
export function cursorAt(timeline, points, from, t, timing = PLAY_TIMING) {
  let position = from;
  let pressed = false;
  timeline.steps.forEach((step, i) => {
    const point = points[i];
    if (!point || t < step.start) return;
    if (t < step.arrive) {
      const k = easeInOut((t - step.start) / (step.arrive - step.start));
      position = {
        x: position.x + (point.x - position.x) * k,
        y: position.y + (point.y - position.y) * k,
      };
    } else {
      position = point;
      if (step.action === 'click' && t < step.arrive + timing.pressMs) pressed = true;
    }
  });
  return { ...position, pressed };
}

/** The pictures in `existing` (paths relative to the output folder) that this run did not make. */
export function stalePictures(existing, made) {
  const madeSet = new Set(made);
  return existing.filter((path) => path.endsWith('.webp') && !madeSet.has(path)).sort();
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * The file under `root` that serves `urlPath`, or null for one outside it. The showcase routes
 * by path, so an address with no file extension is the app's `index.html`.
 */
export function fileFor(root, urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  } catch {
    return null;
  }
  if (!extname(path)) return join(root, 'index.html');
  const file = resolve(root, `.${path.startsWith('/') ? path : `/${path}`}`);
  return file.startsWith(root + sep) ? file : null;
}

/** Serves the built app in `root` on a free local port; resolves with its URL and `close()`. */
export function serve(root) {
  const base = resolve(root);
  const server = createServer(async (request, response) => {
    const file = fileFor(base, request.url ?? '/');
    const stats = file && (await stat(file).catch(() => null));
    if (!stats?.isFile()) {
      response.writeHead(404).end();
      return;
    }
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    const range = byteRange(request.headers.range, stats.size);
    if (range === 'unsatisfiable') {
      response.writeHead(416, { 'content-range': `bytes */${stats.size}` }).end();
      return;
    }
    if (range) {
      response.writeHead(206, {
        'content-type': type,
        'content-range': `bytes ${range.start}-${range.end}/${stats.size}`,
        'content-length': range.end - range.start + 1,
      });
      createReadStream(file, range).pipe(response);
      return;
    }
    response.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes' });
    createReadStream(file).pipe(response);
  });
  return new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      done({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise((closed) => server.close(closed)),
      });
    });
  });
}

/** Every file under `dir`, as paths relative to it; none when it does not exist. */
async function filesUnder(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'));
}

/**
 * In the page: the PNG (base64) as WebP (base64), cut to `crop` (CSS px of the PNG; all of it when
 * null) and drawn only inside `shapes` (rounded boxes in CSS px of the crop), the rest transparent.
 * Runs in Chrome, whose canvas encodes WebP; `type` `image/png` keeps an animation's frame
 * lossless for sharp.
 */
async function encodeInPage({ png, crop, shapes, dpr, quality, type = 'image/webp', cursor }) {
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const cut = crop
    ? {
        x: Math.round(crop.x * dpr),
        y: Math.round(crop.y * dpr),
        width: Math.round(crop.width * dpr),
        height: Math.round(crop.height * dpr),
      }
    : { x: 0, y: 0, width: image.width, height: image.height };
  const canvas = new OffscreenCanvas(cut.width, cut.height);
  const context = canvas.getContext('2d');
  context.beginPath();
  for (const { x, y, width, height, radius } of shapes) {
    context.roundRect(x * dpr, y * dpr, width * dpr, height * dpr, radius * dpr);
  }
  context.save();
  context.clip();
  context.drawImage(image, -cut.x, -cut.y);
  context.restore();
  if (cursor) {
    // The pointer as systems draw it, its tip on the point, dark with a light rim, a little
    // smaller while pressed.
    const scale = dpr * 1.25 * (cursor.pressed ? 0.85 : 1);
    context.save();
    context.translate(cursor.x * dpr, cursor.y * dpr);
    context.scale(scale, scale);
    const arrow = new Path2D('M0 0 L0 16 L4.2 12.3 L7 18.6 L9.6 17.5 L6.9 11.3 L12 11.3 Z');
    context.lineJoin = 'round';
    context.lineWidth = 1.6;
    context.strokeStyle = 'white';
    context.fillStyle = 'black';
    context.stroke(arrow);
    context.fill(arrow);
    context.restore();
  }
  const blob = await canvas.convertToBlob({ type, quality });
  if (blob.type !== type) throw new Error(`the browser encoded ${blob.type}, not ${type}`);
  const out = new Uint8Array(await blob.arrayBuffer());
  let text = '';
  for (let i = 0; i < out.length; i += 0x8000) {
    text += String.fromCharCode(...out.subarray(i, i + 0x8000));
  }
  if (type !== 'image/png') return btoa(text);
  // A frame also says the box of what it draws, so the frames can be cut to what any of them shows.
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue;
      if (x < x0) x0 = x;
      if (x >= x1) x1 = x + 1;
      if (y < y0) y0 = y;
      if (y >= y1) y1 = y + 1;
    }
  }
  return {
    png: btoa(text),
    box: x1 > x0 ? { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } : null,
  };
}

/**
 * In the page: the box of `selector`'s first match with its corner radius, the surfaces of the
 * open overlay (in the CDK's panes, as every overlay of the kit is: each outermost element with a
 * background, so a stack of toasts is its toasts and not the gaps between them), and whether a
 * modal's backdrop is showing. Hidden parts (the toasts' announcer) are too small to count.
 */
function framingInPage({ selector, trim }) {
  const shape = (element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
    return { x, y, width, height, radius };
  };
  const clear = (color) => {
    const c = color.replace(/\s+/g, '');
    return c === 'transparent' || /,0\)$|\/0\)$/.test(c);
  };
  // A surface has a fill, or a border or a ring of its own.
  const painted = (element) => {
    const style = getComputedStyle(element);
    const bordered = parseFloat(style.borderTopWidth) > 0 && !clear(style.borderTopColor);
    const filled = !clear(style.backgroundColor) || style.backgroundImage !== 'none';
    return filled || bordered || ring(element) > 0;
  };
  // A ring (Tailwind's `ring`, the kit's panels' edge) is a box-shadow with no offset and no blur,
  // drawn outside the box: the surface grows by its spread so the picture keeps it.
  const ring = (element) => {
    const shadows = getComputedStyle(element).boxShadow.split(/,(?![^(]*\))/);
    const spreads = shadows.map((shadow) => {
      const px = shadow.match(/(-?[\d.]+)px/g)?.map(parseFloat) ?? [];
      return px.length === 4 && px[0] === 0 && px[1] === 0 && px[2] === 0 ? px[3] : 0;
    });
    return Math.max(0, ...spreads);
  };
  const surface = (element) => {
    const { x, y, width, height, radius } = shape(element);
    const r = ring(element);
    return { x: x - r, y: y - r, width: width + 2 * r, height: height + 2 * r, radius: radius + r };
  };
  const surfaces = [];
  const visit = (element) => {
    if (painted(element)) surfaces.push(surface(element));
    else for (const child of element.children) visit(child);
  };
  for (const pane of document.querySelectorAll('.cdk-overlay-pane')) visit(pane);

  // What the example draws: its text, its painted boxes and its drawings (a canvas, an SVG, a
  // video), each taken whole, and nothing hidden (a visually hidden live region is 1 px).
  const target = document.querySelector(selector);
  const DRAWN = new Set(['svg', 'canvas', 'img', 'video', 'input', 'select', 'textarea', 'button']);
  const drawn = [];
  const add = (r) => r.width > 1 && r.height > 1 && drawn.push(r);
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        if (!child.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(child);
        add(range.getBoundingClientRect());
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        const style = getComputedStyle(child);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
          continue;
        }
        const r = child.getBoundingClientRect();
        // A box with no size of its own (`display: contents`, a host of absolutely placed
        // parts) can still hold what is drawn; one that clips to nothing (visually hidden) cannot.
        const empty = r.width <= 1 || r.height <= 1;
        if (empty && style.overflow !== 'visible') continue;
        if (!empty && (DRAWN.has(child.localName) || painted(child))) {
          add(surface(child));
          // An SVG may draw past its own box (overflow visible, as the diagram's edges that loop
          // round a block): its shapes are measured too.
          if (child.localName === 'svg') {
            const shapes = 'path, line, polyline, polygon, rect, circle, ellipse, text';
            for (const shape of child.querySelectorAll(shapes)) add(shape.getBoundingClientRect());
          }
        } else walk(child);
      }
    }
  };
  if (trim) walk(target);
  const content = drawn.length
    ? (() => {
        const x = Math.min(...drawn.map((r) => r.x));
        const y = Math.min(...drawn.map((r) => r.y));
        const right = Math.max(...drawn.map((r) => r.x + r.width));
        const bottom = Math.max(...drawn.map((r) => r.y + r.height));
        return { x, y, width: right - x, height: bottom - y };
      })()
    : null;
  const style = getComputedStyle(target);
  return {
    area: shape(target),
    content,
    inset: trim
      ? {
          border: parseFloat(style.borderTopWidth) || 0,
          padding: parseFloat(style.paddingTop) || 0,
        }
      : { border: 0, padding: 0 },
    surfaces: surfaces.filter(({ width, height }) => width > 8 && height > 8),
    modal: Boolean(document.querySelector('.cdk-overlay-backdrop-showing')),
  };
}

/**
 * Does what the example's `@capture` says inside `scope`: clicks every element the selector
 * matches, in order (each of a toast example's buttons), or hovers the first. Says so when it
 * matches nothing, and the picture is taken as the example is.
 */
async function act(scope, capture, log) {
  const targets = scope.locator(capture.target);
  const count = await targets.count();
  if (!count) {
    log(`  warning: @capture ${capture.action} ${capture.target} matches nothing`);
    return;
  }
  // A target that cannot take the action (covered by a modal the first click opened, disabled)
  // is said once, and the picture shows what the actions so far opened.
  try {
    if (capture.action === 'hover') await targets.first().hover({ timeout: ACT_TIMEOUT_MS });
    else for (let i = 0; i < count; i++) await targets.nth(i).click({ timeout: ACT_TIMEOUT_MS });
  } catch (error) {
    log(`  warning: @capture ${capture.action} ${capture.target}: ${error.message.split('\n')[0]}`);
  }
}

/**
 * A function that resolves once the page has loaded what it asked for (every request but a
 * stream's, which stays open) and its fonts, on the real clock, while the fake clock stands still.
 * It throws, naming them, for requests still open after `LOAD_TIMEOUT_MS`: a request that never
 * finishes would otherwise hold up every later wait.
 */
function loadsSettled(page) {
  const open = new Set();
  page.on('request', (request) => {
    if (!STREAMS.has(request.resourceType())) open.add(request);
  });
  const done = (request) => open.delete(request);
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  return async () => {
    const until = Date.now() + LOAD_TIMEOUT_MS;
    while (open.size) {
      if (Date.now() > until) {
        const urls = [...open].map((request) => request.url()).join(', ');
        throw new Error(`requests still open after ${LOAD_TIMEOUT_MS / 1000} s: ${urls}`);
      }
      await new Promise((wake) => setTimeout(wake, 5));
    }
    await page.evaluate(() => document.fonts.ready);
  };
}

/** In every document: `Math.random` from a fixed seed (mulberry32), the same numbers every run. */
function seedRandomInPage(seed) {
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A browser context for one example, in one scheme, and its page, on Playwright's fake clock,
 * which stills and animations share. A context of its own gives every example the same start: its
 * timers' and frames' time (`performance.now()`) from 0, the date at `CLOCK_START`, `Math.random`
 * from `RANDOM_SEED`, and storage holding only the scheme. The clock is held from the start: the
 * page's timers, frames and CSS animations move only as `clock` moves them (`step`, `advance`), so
 * the example is pictured at the same moment in every run and both schemes. Close the context
 * after the example.
 */
async function openContext(browser, { scheme, reducedMotion, options, log }) {
  const context = await browser.newContext({
    viewport: options.viewport,
    deviceScaleFactor: options.dpr,
    reducedMotion,
    colorScheme: scheme,
    timezoneId: 'UTC',
    locale: 'en-US',
  });
  await context.addInitScript(
    ([schemeKey, scheme]) => localStorage.setItem(schemeKey, scheme),
    [SCHEME_KEY, scheme],
  );
  await context.addInitScript(seedRandomInPage, RANDOM_SEED);
  // Playwright's clock fakes performance.now() and requestAnimationFrame's time, not the time a
  // video frame callback is given, which stays the browser's own. Code that measures one against
  // the other (the video tile's stall check) would see the two clocks drift apart and call a
  // playing stream stopped, so the callback is given the fake clock's time too.
  await context.addInitScript(() => {
    const request = HTMLVideoElement.prototype.requestVideoFrameCallback;
    if (!request) return;
    HTMLVideoElement.prototype.requestVideoFrameCallback = function (callback) {
      return request.call(this, (_, metadata) => callback(performance.now(), metadata));
    };
  });
  // `pauseAt` alone installs the clock held, before any page: each document starts at
  // `CLOCK_START` with its ticks at 0. An `install` first would let the clock run on the real
  // clock until the pause, by however long that took.
  await context.clock.pauseAt(CLOCK_START);
  const page = await context.newPage();
  const pageError = (error) => log(`  page error: ${error.message}`);
  page.on('pageerror', pageError);
  const idle = loadsSettled(page);

  /**
   * Moves the fake clock on by `by` ms (0 fires the timers already due), and the page's CSS
   * animations with it, which run on the browser's own clock otherwise; first, what the page loads
   * (a chunk, a grammar, a picture) finishes on the real clock. An error a timer throws is the
   * page's, said as the page-error listener says it.
   */
  const step = async (by) => {
    await idle();
    try {
      await page.clock.runFor(by);
    } catch (error) {
      pageError(error);
    }
    await page.evaluate(stepAnimationsInPage, by);
  };
  /** Moves the fake clock on by `ms`, `by` at a time (`step`). */
  const advance = async (ms, by = RUN_STEP_MS) => {
    for (let left = ms; left > 0; left -= by) await step(Math.min(by, left));
  };
  const loading = async () => (await page.locator(LOADING).count()) > 0;
  /**
   * Steps the clock a frame at a time while a part is still loading (`LOADING`), then, if one was,
   * for the settle time again, so what its end starts ends too (the camera dialog's Take fades in
   * as the first frame enables it): an example is pictured as long after its parts are drawn as
   * after its construction, however long they took on the real clock.
   */
  const drawn = async () => {
    const until = Date.now() + LOAD_TIMEOUT_MS;
    while (await loading()) {
      while (await loading()) {
        if (Date.now() > until) {
          throw new Error(`still loading after ${LOAD_TIMEOUT_MS / 1000} s: ${LOADING}`);
        }
        await step(FRAME_MS);
      }
      await advance(options.settleMs);
    }
    await videosCaughtUp(page);
  };
  return { context, page, clock: { step, advance, drawn } };
}

/**
 * In the page: how many frames the videos of a streamed canvas have presented in all, or null
 * without such a video. With `touch`, each of their canvases is first marked as changed, one of
 * its pixels put back as it is, so its stream captures it again as it stands.
 */
function canvasVideoFramesInPage(touch) {
  const videos = [...document.querySelectorAll('video')].filter(
    (video) =>
      video.srcObject instanceof MediaStream &&
      video.srcObject.getVideoTracks().some((track) => 'canvas' in track),
  );
  if (!videos.length) return null;
  if (touch) {
    for (const video of videos) {
      for (const { canvas } of video.srcObject.getVideoTracks()) {
        const context = canvas?.getContext('2d');
        context?.putImageData(context.getImageData(0, 0, 1, 1), 0, 0);
      }
    }
  }
  return videos.reduce((sum, video) => sum + video.getVideoPlaybackQuality().totalVideoFrames, 0);
}

/**
 * Resolves once the videos of a streamed canvas show their canvas as it is. The canvas is painted
 * on the fake clock, many times in a moment of real time, and its stream drops a frame that comes
 * within a thirtieth of a real second of the last, so the last paint often never reached the video
 * and which one a still showed was chance. Now that the held clock paints nothing, each canvas is
 * marked as changed, again every `VIDEO_QUIET_MS` until a new frame has come, and the videos are
 * waited for until they present no new one for `VIDEO_QUIET_MS` on the real clock.
 */
async function videosCaughtUp(page) {
  const until = Date.now() + LOAD_TIMEOUT_MS;
  const before = await page.evaluate(canvasVideoFramesInPage, true);
  if (before === null) return;
  let frames = before;
  for (;;) {
    await new Promise((wake) => setTimeout(wake, VIDEO_QUIET_MS));
    const now = await page.evaluate(canvasVideoFramesInPage, frames === before);
    if (now === frames && now > before) return;
    if (Date.now() > until) {
      throw new Error(`the videos did not show their canvas within ${LOAD_TIMEOUT_MS / 1000} s`);
    }
    frames = now;
  }
}

/** Runs `use` on a page of a context of its own (`openContext`), and closes the context after. */
async function inContext(browser, settings, use) {
  const { context, page, clock } = await openContext(browser, settings);
  try {
    return await use(page, clock);
  } finally {
    await context.close();
  }
}

/**
 * The kit parts whose examples are taken alone, since what they show depends on the real clock in
 * a way load changes: push-to-talk records Chrome's fake microphone in real time, so its animation
 * shows another level for each frame as load stretches the real time between frames. Measured, not
 * assumed (2026-12-13, the pictures of a run beside others against two runs alone): push-to-talk's
 * animation differed beside others in 10 % of its pixels, against 5 % between two runs alone; every
 * still of the chat parts came out byte for byte the same, the camera dialog's too since the
 * capture waits for its first frame, and their other animations within a fraction of a percent;
 * the maps byte for byte the same (their tiles are parsed on the real clock, but the capture waits
 * for them), and the video tiles' and the region editor's stills the same as alone but for a
 * track's trail, a few pixels longer or shorter (the capture waits for each video to show its
 * canvas's last paint), so all of them are taken with the rest. A part goes
 * here when its examples' pictures differ beside others by more than between two runs alone.
 */
export const REAL_CLOCK_PARTS = ['@sima-palette/ui/chat#NeatPushToTalk'];

/** Whether an example shows a part of `REAL_CLOCK_PARTS`, by the kit parts it imports. */
export function usesRealClock(example) {
  return (example.shows ?? []).some((shown) => REAL_CLOCK_PARTS.includes(shown));
}

/**
 * Runs `jobs` (`{ label, example, run }`) and resolves with their results in their order: up to
 * `width` at once, then those `alone` picks one at a time, with nothing else running. Each job is
 * an example in a browser context of its own on its own fake clock, so how many run beside it
 * changes nothing it shows. `done(label, count)` is told when the last job of a label is done,
 * with the label's number of jobs. The first job to fail stops the others from starting, and its
 * error is what the call rejects with.
 */
export async function runJobs(jobs, { width, alone, done = () => {} }) {
  const results = new Array(jobs.length);
  const left = new Map();
  for (const { label } of jobs) left.set(label, (left.get(label) ?? 0) + 1);
  const totals = new Map(left);
  let failed = null;
  const take = async (index) => {
    const job = jobs[index];
    results[index] = await job.run();
    const remaining = left.get(job.label) - 1;
    left.set(job.label, remaining);
    if (remaining === 0) done(job.label, totals.get(job.label));
  };
  const indices = jobs.map((_, index) => index);
  const pooled = indices.filter((index) => !alone(jobs[index]));
  let next = 0;
  const worker = async () => {
    while (next < pooled.length && !failed) {
      const index = pooled[next++];
      try {
        await take(index);
      } catch (error) {
        failed ??= error;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(width, pooled.length) }, worker));
  if (failed) throw failed;
  for (const index of indices.filter((index) => alone(jobs[index]))) await take(index);
  return results;
}

/**
 * Opens an example at its address (`examplesToCapture`) and resolves with what to picture once the
 * example has rendered: its live area, trimmed to what the example draws, or a page example's
 * content area, whole. The page loads on the real clock while the fake clock fires only the timers
 * already due (`LOAD_STEP_MS`), since Angular renders on a timer, so the example appears at the
 * same fake moment in every run. Throws when a live area is not the pictures' width or has no
 * height (`pictureAreaProblem`), which no picture of it would show.
 */
async function openExample(page, clock, url, example) {
  const selector = example.page ? PAGE_AREA : LIVE_AREA;
  const area = page.locator(selector).first();
  // Rendered, not just there: a live area's bindings applied (its `data-width`, which its fixed
  // width keys on) and the example inside it, or a page example's own component in the shell's
  // content area. Under the held clock, Angular's first render and the one that binds the host can
  // be a timer apart.
  const rendered = page.locator(
    example.page ? `${PAGE_AREA} > router-outlet + *` : `${LIVE_AREA}[data-width='picture'] > *`,
  );
  await page.goto(`${url}${example.path}`);
  const until = Date.now() + LOAD_TIMEOUT_MS;
  while (!(await rendered.count())) {
    if (Date.now() > until) throw new Error(`${example.path}: the example did not appear`);
    await clock.step(LOAD_STEP_MS);
  }
  if (!example.page) {
    const inside = await area.evaluate((element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const across = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
      const down = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      return { width: box.width - across, height: box.height - down };
    });
    const problem = pictureAreaProblem(example.path, inside);
    if (problem) throw new Error(problem);
  }
  return { selector, trim: !example.page };
}

/**
 * The part of an example's area its picture shows, as `crop` (CSS px of the area's screenshot)
 * and the rounded `shape` drawn inside it: the area trimmed to what the example draws (`trim`),
 * or the whole area. A still and its animation are framed alike.
 */
async function areaFrame(page, area, selector, trim) {
  const box = await area.boundingBox();
  const framed = await page.evaluate(framingInPage, { selector, trim });
  const part = trimToContent(framed.area, framed.content, framed.inset);
  return {
    crop: { x: part.x - box.x, y: part.y - box.y, width: part.width, height: part.height },
    shape: { x: 0, y: 0, width: part.width, height: part.height, radius: part.radius },
  };
}

/**
 * In the page: makes the example's controls that `@hide` names invisible but still there, so the
 * script still drives them and the framing leaves them out (it skips what has no opacity).
 */
function hideInPage({ selector, hide }) {
  for (const element of document.querySelector(selector)?.querySelectorAll(hide) ?? []) {
    // At once: a transition would hold the control half-visible under the paused clock.
    element.style.transition = 'none';
    element.style.opacity = '0';
  }
}

/**
 * The viewport point a step acts on: its target's first match in the example (`scope`), at `at`
 * percent of its box, its middle by default; null, said once, when it matches nothing.
 */
async function targetPoint(scope, step, log) {
  const box = await scope.locator(step.target).first().boundingBox();
  if (!box) {
    log(`  warning: @play ${step.action} ${step.target} matches nothing`);
    return null;
  }
  const { x = 50, y = 50 } = step.at ?? {};
  return { x: box.x + (box.width * x) / 100, y: box.y + (box.height * y) / 100 };
}

/**
 * Runs a script for a still, on the fake clock: each step acts and holds, a wait waits. Leaves the
 * end state.
 */
async function playThrough(page, clock, scope, steps, log) {
  for (const step of steps) {
    if (step.action === 'wait') {
      await clock.advance(step.ms);
      continue;
    }
    const point = await targetPoint(scope, step, log);
    if (!point) continue;
    await page.mouse.move(point.x, point.y, { steps: 4 });
    if (step.action === 'click') await page.mouse.click(point.x, point.y);
    await clock.advance(PLAY_TIMING.holdMs);
  }
}

/** In the page: pauses every CSS animation and moves it on by `ms`, as the fake clock moves. */
function stepAnimationsInPage(ms) {
  for (const animation of document.getAnimations()) {
    animation.pause();
    animation.currentTime = Number(animation.currentTime ?? 0) + ms;
  }
}

/**
 * The jobs that picture one scheme of every topic (`runJobs`), each resolving with the picture it
 * wrote.
 */
function stillJobs(browser, run) {
  const { scheme, url, topics, options, encoder, log } = run;
  const settings = { scheme, reducedMotion: 'reduce', options, log };
  const write = async (topic, example, png, crop, shapes) => {
    const webp = await encoder.evaluate(encodeInPage, {
      png: png.toString('base64'),
      crop,
      shapes,
      dpr: options.dpr,
      quality: options.quality,
    });
    const path = picturePath(topic, example, scheme);
    const file = join(options.out, path);
    await mkdir(join(options.out, topic), { recursive: true });
    const bytes = Buffer.from(webp, 'base64');
    await writeFile(file, bytes);
    return { path, bytes: bytes.length };
  };

  // An example's picture: its area, or with `@capture` what it opens, framed by `pictureFrame`.
  // A live area is trimmed to what its example draws; a page example's content area is the page.
  // The example runs on its own for its `@still` (the settle time without one), then is acted on
  // and settles again, or is pictured.
  const take = async (topic, example, page, clock) => {
    const { selector, trim } = await openExample(page, clock, url, example);
    const area = page.locator(selector).first();
    const { capture } = example;
    const scripted = Boolean(example.play || example.hide);
    const still = example.still === undefined ? options.settleMs : Math.round(example.still * 1000);
    const framing = async () => {
      const framed = await page.evaluate(framingInPage, { selector, trim });
      return { ...framed, area: trimToContent(framed.area, framed.content, framed.inset) };
    };
    if (scripted) {
      // The state its script leaves, framed with what it opened, as for `@capture`.
      await area.evaluate((element) => element.scrollIntoView({ block: 'center' }));
      await clock.advance(still);
      if (example.hide) await page.evaluate(hideInPage, { selector, hide: example.hide });
      if (example.play) {
        await playThrough(page, clock, area, example.play, log);
        await clock.advance(options.settleMs);
      }
      await clock.drawn();
      const { clip, shapes } = pictureFrame({ ...(await framing()), viewport: options.viewport });
      return write(topic.id, example.id, await page.screenshot({ clip }), null, shapes);
    }
    if (!capture) {
      // The area alone, whole even when it is taller than the viewport, then cut to its part.
      await area.scrollIntoViewIfNeeded();
      await clock.advance(still);
      await clock.drawn();
      const { crop, shape } = await areaFrame(page, area, selector, trim);
      return write(topic.id, example.id, await area.screenshot(), crop, [shape]);
    }
    // In the middle of the viewport, so what it opens has room on every side.
    await area.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    await clock.advance(still);
    await act(area, capture, log);
    await clock.advance(options.settleMs);
    await clock.drawn();
    const { clip, shapes } = pictureFrame({ ...(await framing()), viewport: options.viewport });
    return write(topic.id, example.id, await page.screenshot({ clip }), null, shapes);
  };

  return topics.flatMap((topic) =>
    topic.examples.map((example) => ({
      label: `${scheme} ${topic.id}`,
      example,
      run: () => inContext(browser, settings, (page, clock) => take(topic, example, page, clock)),
    })),
  );
}

/**
 * The jobs that animate one scheme of every `@animated` example of `topics` (`runJobs`), each
 * resolving with the animation it wrote. The examples run as they would for a reader, without
 * reduced motion, on the fake clock (`openContext`): each settles, then is stepped a frame at a
 * time.
 */
async function animationJobs(browser, run) {
  const { scheme, url, topics, options, encoder, log } = run;
  const { default: sharp } = await import('sharp');
  const settings = { scheme, reducedMotion: 'no-preference', options, log };

  // Frames as PNG with the box of what each draws: of the area, cut to its part, or for a script
  // of a clip around the part, drawn only in the part and the overlays open at that frame, with
  // the cursor on top unless the script drives hidden controls.
  const animate = async (topic, example, page, clock) => {
    const scripted = Boolean(example.play || example.hide);
    const fps = example.animation?.fps ?? options.animation.fps;
    const step = Math.round(1000 / fps);
    const timeline = playTimeline(example.play ?? []);
    const seconds = example.animation?.seconds;
    const ms = Math.max(
      seconds ? seconds * 1000 : scripted ? 0 : options.animation.ms,
      scripted ? timeline.total : 0,
    );
    const count = Math.max(1, Math.round(ms / step));

    const { selector, trim } = await openExample(page, clock, url, example);
    const area = page.locator(selector).first();
    if (scripted) await area.evaluate((element) => element.scrollIntoView({ block: 'center' }));
    else await area.scrollIntoViewIfNeeded();
    await clock.advance(options.settleMs);
    await clock.drawn();
    if (example.hide) await page.evaluate(hideInPage, { selector, hide: example.hide });
    const { crop, shape } = await areaFrame(page, area, selector, trim);
    // A script's frames are the whole viewport, each drawn only in the example's part and the
    // overlays open at that moment, both measured again every frame (a section that opens grows
    // the part, a tooltip may open past it); the frames are cut to their union at the end.
    const clip = { x: 0, y: 0, width: options.viewport.width, height: options.viewport.height };
    const points = [];
    let from = null;
    const done = new Set();
    const frames = [];
    for (let i = 0; i < count; i++) {
      const t = i * step;
      let shot;
      let cursor = null;
      let shapes = [shape];
      let cut = crop;
      if (scripted) {
        // Each step's target is found as its move starts, so it follows what earlier steps moved.
        for (const [index, entry] of timeline.steps.entries()) {
          if (entry.action === 'wait' || points[index] !== undefined || t < entry.start) continue;
          points[index] = await targetPoint(area, entry, log);
          from ??= points[index] && { x: points[index].x + 40, y: points[index].y + 56 };
        }
        const at = from ? cursorAt(timeline, points, from, t) : null;
        if (at && !example.hide) await page.mouse.move(at.x, at.y);
        for (const [index, entry] of timeline.steps.entries()) {
          if (entry.action === 'wait' || done.has(index) || t < entry.arrive) continue;
          done.add(index);
          const point = points[index];
          if (!point) continue;
          if (entry.action === 'click') await page.mouse.click(point.x, point.y);
          else await page.mouse.move(point.x, point.y);
        }
        const framed = await page.evaluate(framingInPage, { selector, trim });
        shapes = [trimToContent(framed.area, framed.content, framed.inset), ...framed.surfaces];
        cut = null;
        cursor = at && !example.hide ? at : null;
        shot = await page.screenshot({ clip });
      } else {
        shot = await area.screenshot();
      }
      const frame = await encoder.evaluate(encodeInPage, {
        png: shot.toString('base64'),
        crop: cut,
        shapes,
        dpr: options.dpr,
        type: 'image/png',
        cursor,
      });
      frames.push({ png: Buffer.from(frame.png, 'base64'), box: frame.box });
      await clock.advance(step, step);
    }
    // Every frame cut to the box around what any of them draws.
    const boxes = frames.map((frame) => frame.box).filter(Boolean);
    const whole = boxes.length ? union(boxes) : null;
    const pngs = await Promise.all(
      frames.map(({ png }) =>
        whole
          ? sharp(png)
              .extract({ left: whole.x, top: whole.y, width: whole.width, height: whole.height })
              .png()
              .toBuffer()
          : png,
      ),
    );
    const bytes = await sharp(pngs, { join: { animated: true } })
      .webp(animationEncoding(example.animation, step, pngs.length))
      .toBuffer();
    const path = picturePath(topic.id, example.id, scheme, true);
    await mkdir(join(options.out, topic.id), { recursive: true });
    await writeFile(join(options.out, path), bytes);
    return { path, bytes: bytes.length, animated: true };
  };

  return topics.flatMap((topic) =>
    topic.examples.map((example) => ({
      label: `${scheme} ${topic.id}, animated`,
      example,
      run: () =>
        inContext(browser, settings, (page, clock) => animate(topic, example, page, clock)),
    })),
  );
}

/** Each topic's examples as docs:emit reads them (their tags: `capture`, `gallery`), by topic. */
async function readExamples() {
  const { extractExamples } = await import('./docs-emit.mjs');
  return new Map(extractExamples(ROOT).topics.map(({ topic, examples }) => [topic, examples]));
}

/**
 * Chrome's flags for the capture: autoplay without a gesture (the video tiles), and a fake
 * microphone that plays `voice` and a fake camera that shows `camera`, so push-to-talk records and
 * the camera dialog shows the same frame in every run.
 */
export function browserArgs(voice, camera) {
  return ['--autoplay-policy=no-user-gesture-required', ...fakeMediaFlags(voice, camera)];
}

/** The picture the fake camera shows: the shelf the chat's examples ask about. */
const CAMERA_PICTURE = join(ROOT, 'projects/showcase/public/examples/shelf.webp');

/** The whole run: serve, capture both schemes, then report the budget and stale pictures. */
export async function capture(options, log = console.log) {
  const [{ GROUPS }, { capturePath, demoPath, placedTopics }, { chromium }] = await Promise.all([
    import(pathToFileURL(join(ROOT, 'projects/showcase/src/app/docs/topics.ts')).href),
    import(pathToFileURL(join(ROOT, 'projects/showcase/src/app/docs/docs-routes.ts')).href),
    import('playwright'),
  ]);
  const examplesOf = await readExamples();
  const pictured = (example) => !example.unpictured && (!options.gallery || example.gallery);
  // Each topic with the examples it pictures, and the same for the animations.
  const withExamples = (topics, has) =>
    topics
      .map((topic) => ({ ...topic, examples: topic.examples.filter(has) }))
      .filter(({ examples }) => examples.length);
  const topics = withExamples(
    topicsToCapture(GROUPS, placedTopics, options.topics).map((id) => ({
      id,
      examples: examplesToCapture(id, examplesOf.get(id) ?? [], { capturePath, demoPath }),
    })),
    pictured,
  );
  const dist = resolve(ROOT, options.dist);
  if (!(await stat(join(dist, 'index.html')).catch(() => null))) {
    throw new Error(`no built showcase in ${options.dist}: run npm run build:showcase first`);
  }
  const out = resolve(ROOT, options.out);
  const server = await serve(dist);
  const browser = await chromium.launch({
    channel: options.channel,
    args: browserArgs(await writeFakeVoice(), await writeFakeCamera(CAMERA_PICTURE)),
  });
  try {
    const encoder = await browser.newPage();
    log(`Capturing ${topics.length} topics from ${server.url}`);
    const jobs = [];
    for (const scheme of SCHEMES) {
      const run = { scheme, url: server.url, topics, encoder, log, options: { ...options, out } };
      if (options.only !== 'animations') jobs.push(...stillJobs(browser, run));
      if (options.only !== 'stills') {
        const animated = withExamples(topics, (example) => example.animated);
        jobs.push(...(await animationJobs(browser, { ...run, topics: animated })));
      }
    }
    const started = Date.now();
    const pictures = await runJobs(jobs, {
      width: options.jobs,
      alone: (job) => usesRealClock(job.example),
      done: (label, count) => log(`  ${label}: ${count}`),
    });
    log(`Took ${Math.round((Date.now() - started) / 1000)} s, ${options.jobs} at once`);
    const total = pictures.reduce((sum, { bytes }) => sum + bytes, 0);
    const animated = pictures.filter((picture) => picture.animated).length;
    log(
      `Wrote ${pictures.length - animated} pictures and ${animated} animations, ` +
        `${Math.round(total / 1024)} kB, to ${options.out}`,
    );
    for (const warning of budgetWarnings(pictures, options.budget)) log(`warning: ${warning}`);
    // Only a whole run knows every picture; a part of one would call the rest stale.
    if (!options.topics && !options.gallery && options.only === 'all') {
      const stale = stalePictures(
        await filesUnder(out),
        pictures.map(({ path }) => path),
      );
      if (stale.length) {
        log(`No example makes these any more; delete them if their examples are gone:`);
        for (const path of stale) log(`  ${options.out}/${path}`);
      }
    }
    return pictures;
  } finally {
    await browser.close();
    await server.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  if (options.help) {
    console.log(HELP);
  } else {
    capture(options).catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
  }
}
