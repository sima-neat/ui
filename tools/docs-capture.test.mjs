import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULTS,
  animationEncoding,
  browserArgs,
  budgetWarnings,
  cursorAt,
  examplesToCapture,
  playTimeline,
  fileFor,
  parseArgs,
  pictureFrame,
  pictureAreaProblem,
  picturePath,
  REAL_CLOCK_PARTS,
  runJobs,
  serve,
  stalePictures,
  topicsToCapture,
  trimToContent,
  usesRealClock,
} from './docs-capture.mjs';

describe('browserArgs', () => {
  it('launches Chrome with the fake media flags, a fake voice file and a fake camera file', () => {
    assert.deepEqual(browserArgs('/tmp/fake-voice-x/voice.wav', '/tmp/fake-camera-x/camera.y4m'), [
      '--autoplay-policy=no-user-gesture-required',
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      '--use-file-for-fake-audio-capture=/tmp/fake-voice-x/voice.wav',
      '--use-file-for-fake-video-capture=/tmp/fake-camera-x/camera.y4m',
    ]);
  });
});

describe('parseArgs', () => {
  it('takes the defaults without arguments', () => {
    const options = parseArgs([]);
    assert.equal(options.out, DEFAULTS.out);
    assert.equal(options.topics, null);
    assert.equal(options.gallery, false);
    assert.equal(options.only, 'all');
    assert.equal(options.help, false);
  });

  it('reads the topics, the folders, the channel and the settle time', () => {
    const options = parseArgs([
      '--topic',
      'button,bev',
      '--out',
      'x',
      '--dist',
      'y',
      '--channel',
      'chromium',
      '--settle',
      '0',
    ]);
    assert.deepEqual(options.topics, ['button', 'bev']);
    assert.equal(options.out, 'x');
    assert.equal(options.dist, 'y');
    assert.equal(options.channel, 'chromium');
    assert.equal(options.settleMs, 0);
    assert.equal(parseArgs(['--gallery']).gallery, true);
    assert.equal(parseArgs(['--only', 'animations']).only, 'animations');
    assert.equal(parseArgs(['--only', 'stills']).only, 'stills');
  });

  it('takes how many examples run at once, 6 by default, a whole number from 1', () => {
    assert.equal(parseArgs([]).jobs, 6);
    assert.equal(parseArgs(['--jobs', '1']).jobs, 1);
    assert.equal(parseArgs(['--jobs', '8']).jobs, 8);
    for (const bad of ['0', '-2', '1.5', 'many']) {
      assert.throws(() => parseArgs(['--jobs', bad]), /--jobs takes a whole number from 1/);
    }
  });

  it('refuses an unknown option, a missing value and a settle time that is no number', () => {
    assert.throws(() => parseArgs(['--nope']), /unknown option --nope/);
    assert.throws(() => parseArgs(['--out']), /--out needs a value/);
    assert.throws(() => parseArgs(['--out', '--topic', 'a']), /--out needs a value/);
    assert.throws(() => parseArgs(['--settle', 'soon']), /--settle takes a number/);
    assert.throws(() => parseArgs(['--only', 'videos']), /--only takes all, stills, animations/);
  });
});

describe('topicsToCapture', () => {
  const load = async () => ({ entries: [], examples: [] });
  const groups = [
    {
      id: 'theme',
      topics: [
        { id: 'tokens', page: class {} },
        { id: 'icons', load },
      ],
    },
    { id: 'components', categories: [{ id: 'actions', topics: [{ id: 'button', load }] }] },
  ];
  // As the showcase places them: a group's own topics, or its categories' topics.
  const placed = (group) =>
    group.topics
      ? group.topics.map((topic) => ({ topic, path: `/${group.id}/${topic.id}` }))
      : group.categories.flatMap((category) =>
          category.topics.map((topic) => ({
            topic,
            path: `/${group.id}/${category.id}/${topic.id}`,
          })),
        );

  it('lists every topic with examples in rail order, leaving hand-made pages out', () => {
    assert.deepEqual(topicsToCapture(groups, placed), ['icons', 'button']);
  });

  it('keeps only the topics asked for, and refuses one that has no examples', () => {
    assert.deepEqual(topicsToCapture(groups, placed, ['button']), ['button']);
    assert.throws(() => topicsToCapture(groups, placed, ['tokens', 'nope']), /tokens, nope/);
  });

  it('reads the showcase’s own topics', async () => {
    const [{ GROUPS }, { placedTopics }] = await Promise.all([
      import('../projects/showcase/src/app/docs/topics.ts'),
      import('../projects/showcase/src/app/docs/docs-routes.ts'),
    ]);
    const topics = topicsToCapture(GROUPS, placedTopics);
    assert.ok(topics.includes('button'));
    assert.ok(!topics.includes('tokens'), 'the tokens page has no examples');
  });
});

describe('pictureAreaProblem', () => {
  it('passes a live area 900 px wide inside its border, and names one that is not', () => {
    assert.equal(pictureAreaProblem('/capture/button/variants', { width: 900, height: 664 }), null);
    assert.match(
      pictureAreaProblem('/capture/button/variants', { width: 898, height: 664 }),
      /^\/capture\/button\/variants: the live area is 898 CSS px wide inside its border, not 900/,
    );
  });

  it('names a live area with no height inside its border', () => {
    assert.match(
      pictureAreaProblem('/capture/diagram/filling-its-card', { width: 900, height: 0 }),
      /^\/capture\/diagram\/filling-its-card: the live area has no height inside its border/,
    );
  });
});

describe('examplesToCapture', () => {
  const paths = {
    capturePath: (topic, example) => `/capture/${topic}/${example}`,
    demoPath: (topic, example) => `/demo/${topic}/${example}`,
  };

  it('takes an example on its capture route, a page example on its own, in the topic’s order', () => {
    const examples = [
      { id: 'basics', component: 'Basics', capture: { action: 'hover', target: 'button' } },
      { id: 'whole', component: 'Whole', page: true },
      { id: 'app', title: "The showcase's shell" },
    ];
    assert.deepEqual(examplesToCapture('shell', examples, paths), [
      { ...examples[0], path: '/capture/shell/basics' },
      { ...examples[1], path: '/demo/shell/whole' },
    ]);
  });

  it('reads the showcase’s own addresses', async () => {
    const { capturePath, demoPath } =
      await import('../projects/showcase/src/app/docs/docs-routes.ts');
    const pathOf = (topic, example) =>
      examplesToCapture(topic, [example], { capturePath, demoPath })[0].path;
    assert.equal(
      pathOf('button', { id: 'variants', component: 'Variants' }),
      '/capture/button/variants',
    );
    assert.equal(
      pathOf('page', { id: 'details', component: 'Details', page: true }),
      '/demo/page/details',
    );
  });
});

describe('budgetWarnings', () => {
  const budget = { pictureBytes: 100, animationBytes: 3000, totalBytes: 250 };

  it('says nothing within the budget', () => {
    assert.deepEqual(budgetWarnings([{ path: 'a', bytes: 100 }], budget), []);
  });

  it('names each picture over it, biggest first, then the total', () => {
    const warnings = budgetWarnings(
      [
        { path: 'a', bytes: 2048 },
        { path: 'b', bytes: 50 },
        { path: 'c', bytes: 4096 },
      ],
      budget,
    );
    assert.equal(warnings.length, 3);
    assert.match(warnings[0], /^c is 4 kB/);
    assert.match(warnings[1], /^a is 2 kB/);
    assert.match(warnings[2], /6 kB in all/);
  });

  it('holds an animation to its own budget', () => {
    const warnings = budgetWarnings(
      [
        { path: 'a', bytes: 2048, animated: true },
        { path: 'b', bytes: 4096, animated: true },
      ],
      { ...budget, totalBytes: 10_000 },
    );
    assert.deepEqual(warnings, ['b is 4 kB, over 3 kB']);
  });
});

describe('trimToContent', () => {
  const area = { x: 100, y: 200, width: 900, height: 300, radius: 9 };
  const inset = { border: 1, padding: 16 };

  it('cuts a wide area down to what its example draws, with the padding around it', () => {
    const controls = { x: 117, y: 217, width: 200, height: 32 };
    assert.deepEqual(trimToContent(area, controls, inset), {
      x: 101,
      y: 201,
      width: 232,
      height: 64,
      radius: 8,
    });
  });

  it('trims every side, for content in the middle of its area', () => {
    const centered = { x: 400, y: 300, width: 100, height: 40 };
    assert.deepEqual(trimToContent(area, centered, inset), {
      x: 384,
      y: 284,
      width: 132,
      height: 72,
      radius: 8,
    });
  });

  it('never leaves the area inside its border, and keeps it all without content', () => {
    const spilling = { x: 50, y: 150, width: 2000, height: 1000 };
    const inner = { x: 101, y: 201, width: 898, height: 298, radius: 8 };
    assert.deepEqual(trimToContent(area, spilling, inset), inner);
    assert.deepEqual(trimToContent(area, null, inset), inner);
    assert.deepEqual(trimToContent(area, null), { ...area });
  });
});

describe('pictureFrame', () => {
  const viewport = { width: 1000, height: 800 };
  const area = { x: 100, y: 200, width: 400, height: 100, radius: 8 };
  const frame = (surfaces, modal = false, at = area) =>
    pictureFrame({ area: at, surfaces, modal, viewport });

  it('takes the area alone when nothing opened', () => {
    assert.deepEqual(frame([]), {
      clip: { x: 100, y: 200, width: 400, height: 100 },
      shapes: [{ x: 0, y: 0, width: 400, height: 100, radius: 8 }],
    });
  });

  it('takes the area with a panel that opens beside it, drawing only the two', () => {
    const panel = { x: 40, y: 304, width: 200, height: 150, radius: 6 };
    assert.deepEqual(frame([panel]), {
      clip: { x: 40, y: 200, width: 460, height: 254 },
      shapes: [
        { x: 60, y: 0, width: 400, height: 100, radius: 8 },
        { x: 0, y: 104, width: 200, height: 150, radius: 6 },
      ],
    });
  });

  it('takes a modal, or what opened away from the area, alone', () => {
    const dialog = { x: 300, y: 250, width: 400, height: 300, radius: 12 };
    assert.deepEqual(frame([dialog], true), {
      clip: { x: 300, y: 250, width: 400, height: 300 },
      shapes: [{ x: 0, y: 0, width: 400, height: 300, radius: 12 }],
    });
    const toasts = [
      { x: 700, y: 600, width: 280, height: 60, radius: 6 },
      { x: 700, y: 670, width: 280, height: 110, radius: 6 },
    ];
    assert.deepEqual(frame(toasts), {
      clip: { x: 700, y: 600, width: 280, height: 180 },
      shapes: [
        { x: 0, y: 0, width: 280, height: 60, radius: 6 },
        { x: 0, y: 70, width: 280, height: 110, radius: 6 },
      ],
    });
  });

  it('keeps the clip inside the viewport, on whole pixels', () => {
    const tall = { x: -0.5, y: 700.4, width: 400.2, height: 300, radius: 0 };
    assert.deepEqual(frame([], false, tall).clip, { x: 0, y: 700, width: 400, height: 100 });
  });
});

describe('picturePath and stalePictures', () => {
  it('puts a picture under its topic, named by its example and scheme', () => {
    assert.equal(picturePath('bev', 'round', 'dark'), 'bev/round.dark.webp');
    assert.equal(picturePath('bev', 'round', 'dark', true), 'bev/round.dark.animated.webp');
  });

  it('lists the pictures no example made, and nothing that is not a picture', () => {
    const existing = ['bev/round.dark.webp', 'bev/gone.light.webp', 'README.md', 'a/b.webp'];
    assert.deepEqual(stalePictures(existing, ['bev/round.dark.webp']), [
      'a/b.webp',
      'bev/gone.light.webp',
    ]);
  });
});

describe('fileFor', () => {
  const root = '/srv/app';

  it('serves a file by its path and an address without an extension as the app', () => {
    assert.equal(fileFor(root, '/main-ABC.js'), '/srv/app/main-ABC.js');
    assert.equal(fileFor(root, '/media/font.woff2?v=1'), '/srv/app/media/font.woff2');
    assert.equal(fileFor(root, '/components/actions/button'), '/srv/app/index.html');
    assert.equal(fileFor(root, '/'), '/srv/app/index.html');
  });

  it('refuses a path that leaves the folder, and one it cannot decode', () => {
    assert.equal(fileFor(root, '/../etc/passwd.txt'), null);
    assert.equal(fileFor(root, '/%2e%2e/secret.js'), null);
    assert.equal(fileFor(root, '/%E0%A4%A.js'), null);
  });
});

describe('serve', () => {
  it('serves the app’s files and its index for a route, and nothing else', async () => {
    const root = await mkdtemp(join(tmpdir(), 'docs-capture-'));
    try {
      await mkdir(join(root, 'media'));
      await writeFile(join(root, 'index.html'), '<app-root></app-root>');
      await writeFile(join(root, 'media', 'main.js'), 'run()');
      await writeFile(join(root, 'media', 'worker.mjs'), 'work()');
      const server = await serve(root);
      try {
        const get = (path) => fetch(`${server.url}${path}`);
        const route = await get('/components/actions/button');
        assert.equal(route.status, 200);
        assert.equal(await route.text(), '<app-root></app-root>');
        const script = await get('/media/main.js');
        assert.equal(script.headers.get('content-type'), 'text/javascript; charset=utf-8');
        assert.equal(await script.text(), 'run()');
        const worker = await get('/media/worker.mjs?v=1');
        assert.equal(
          worker.headers.get('content-type'),
          'text/javascript; charset=utf-8',
          'a module worker, as the map starts, refuses any other type',
        );
        assert.equal((await get('/missing.js')).status, 404);
        assert.equal((await get('/media')).status, 200, 'a folder name is a route');
        assert.equal(script.headers.get('accept-ranges'), 'bytes');
        const part = await fetch(`${server.url}/media/main.js`, {
          headers: { range: 'bytes=1-3' },
        });
        assert.equal(part.status, 206, 'a range, as a .pmtiles reader asks');
        assert.equal(part.headers.get('content-range'), 'bytes 1-3/5');
        assert.equal(await part.text(), 'un(');
        const past = await fetch(`${server.url}/media/main.js`, { headers: { range: 'bytes=9-' } });
        assert.equal(past.status, 416);
        assert.equal(past.headers.get('content-range'), 'bytes */5');
      } finally {
        await server.close();
      }
    } finally {
      await rm(root, { recursive: true });
    }
  });
});

describe('playTimeline and cursorAt', () => {
  const timing = { moveMs: 100, holdMs: 200, pressMs: 50, tailMs: 400 };
  const steps = [
    { action: 'hover', target: '.a' },
    { action: 'wait', ms: 300 },
    { action: 'click', target: '.b' },
  ];
  const timeline = playTimeline(steps, timing);

  it('moves, acts and holds each step in turn, then leaves the tail', () => {
    assert.deepEqual(
      timeline.steps.map(({ start, arrive, end }) => [start, arrive, end]),
      [
        [0, 100, 300],
        [300, 300, 600],
        [600, 700, 900],
      ],
    );
    assert.equal(timeline.total, 1300);
    assert.equal(playTimeline([], timing).total, 400);
  });

  it('glides the cursor to each target, rests there, and presses on a click', () => {
    const points = [{ x: 100, y: 0 }, null, { x: 100, y: 100 }];
    const from = { x: 0, y: 0 };
    assert.deepEqual(cursorAt(timeline, points, from, 0, timing), { x: 0, y: 0, pressed: false });
    assert.deepEqual(cursorAt(timeline, points, from, 50, timing), { x: 50, y: 0, pressed: false });
    assert.deepEqual(cursorAt(timeline, points, from, 500, timing), {
      x: 100,
      y: 0,
      pressed: false,
    });
    assert.deepEqual(cursorAt(timeline, points, from, 720, timing), {
      x: 100,
      y: 100,
      pressed: true,
    });
    assert.deepEqual(cursorAt(timeline, points, from, 800, timing), {
      x: 100,
      y: 100,
      pressed: false,
    });
  });

  it('keeps the cursor where it was for a step whose target matched nothing', () => {
    assert.deepEqual(
      cursorAt(timeline, [{ x: 100, y: 0 }, null, null], { x: 0, y: 0 }, 800, timing),
      {
        x: 100,
        y: 0,
        pressed: false,
      },
    );
  });
});

describe('animationEncoding', () => {
  it('joins the frames losslessly at the slowest, smallest setting by default', () => {
    assert.deepEqual(animationEncoding(undefined, 100, 3), {
      lossless: true,
      effort: 6,
      minSize: true,
      loop: 0,
      delay: [100, 100, 100],
    });
  });

  it('encodes an animation that asks for it lossy, at quality 85 with its alpha kept whole', () => {
    assert.deepEqual(animationEncoding({ lossy: true }, 50, 2), {
      quality: 85,
      alphaQuality: 100,
      smartSubsample: true,
      effort: 6,
      minSize: true,
      loop: 0,
      delay: [50, 50],
    });
  });
});

describe('usesRealClock', () => {
  it('takes an example that shows a part the list names, push-to-talk', () => {
    assert.deepEqual(REAL_CLOCK_PARTS, ['@sima-palette/ui/chat#NeatPushToTalk']);
    assert.equal(
      usesRealClock({
        shows: ['@sima-palette/ui#NeatButton', '@sima-palette/ui/chat#NeatPushToTalk'],
      }),
      true,
    );
  });

  it("leaves every other example to the fake clock, the chat's other parts too", () => {
    assert.equal(usesRealClock({ shows: ['@sima-palette/ui#NeatButton'] }), false);
    assert.equal(usesRealClock({ shows: ['@sima-palette/ui/map#NeatMap'] }), false, 'measured');
    assert.equal(
      usesRealClock({ shows: ['@sima-palette/ui/chat#NeatMessageBox'] }),
      false,
      'measured',
    );
    assert.equal(usesRealClock({ shows: ['@sima-palette/ui/chat#NeatPushToTalkX'] }), false);
    assert.equal(usesRealClock({ shows: [] }), false);
    assert.equal(usesRealClock({}), false);
  });
});

describe('runJobs', () => {
  /** A job of `label` that takes `ms` and tells `log` when it starts and ends. */
  const job = (name, { label = 'a', ms = 5, alone = false, log, fail = false }) => ({
    label,
    example: { name, alone },
    run: async () => {
      log.push(`start ${name}`);
      await new Promise((resolve) => setTimeout(resolve, ms));
      log.push(`end ${name}`);
      if (fail) throw new Error(`${name} failed`);
      return name;
    },
  });
  const alone = (j) => j.example.alone;

  it('gives the results in the jobs’ order, whatever order they finish in', async () => {
    const log = [];
    const jobs = [
      job('slow', { ms: 30, log }),
      job('quick', { ms: 1, log }),
      job('mid', { ms: 10, log }),
    ];
    assert.deepEqual(await runJobs(jobs, { width: 3, alone }), ['slow', 'quick', 'mid']);
    assert.equal(log.indexOf('end quick') < log.indexOf('end slow'), true, 'they ran at once');
  });

  it('runs at most `width` at once', async () => {
    const log = [];
    let running = 0;
    let most = 0;
    const jobs = Array.from({ length: 9 }, (_, i) => ({
      label: 'a',
      example: {},
      run: async () => {
        most = Math.max(most, ++running);
        await new Promise((resolve) => setTimeout(resolve, 3 + (i % 3)));
        running--;
        log.push(i);
        return i;
      },
    }));
    assert.deepEqual(
      await runJobs(jobs, { width: 3, alone: () => false }),
      [0, 1, 2, 3, 4, 5, 6, 7, 8],
    );
    assert.equal(most, 3);
    const one = await runJobs(jobs, { width: 1, alone: () => false });
    assert.equal(one.length, 9);
  });

  it('runs the jobs `alone` picks after all the others, one at a time', async () => {
    const log = [];
    const jobs = [
      job('map 1', { alone: true, log }),
      job('button', { log }),
      job('map 2', { alone: true, log }),
      job('slider', { log, ms: 20 }),
    ];
    assert.deepEqual(await runJobs(jobs, { width: 4, alone }), [
      'map 1',
      'button',
      'map 2',
      'slider',
    ]);
    assert.deepEqual(log.slice(-4), ['start map 1', 'end map 1', 'start map 2', 'end map 2']);
  });

  it('tells when the last job of a label is done, with the label’s count', async () => {
    const log = [];
    const told = [];
    const jobs = [
      job('1', { label: 'light button', log }),
      job('2', { label: 'light button', log, ms: 15 }),
      job('3', { label: 'dark button', log }),
    ];
    await runJobs(jobs, { width: 2, alone, done: (label, count) => told.push([label, count]) });
    assert.deepEqual(told.sort(), [
      ['dark button', 1],
      ['light button', 2],
    ]);
  });

  it('starts no job after one fails, and rejects with that one’s error', async () => {
    const log = [];
    const jobs = [
      job('bad', { log, fail: true, ms: 1 }),
      job('later', { log, ms: 1 }),
      job('last', { log, ms: 1, alone: true }),
    ];
    await assert.rejects(runJobs(jobs, { width: 1, alone }), /bad failed/);
    assert.deepEqual(log, ['start bad', 'end bad']);
  });
});
