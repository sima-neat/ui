import { arcPath, ARC_RADIUS } from './arc';
import { finishFrame, OUTER_RADIUS, THIN_WIDTH, TRACK_WIDTH, type FinishFrame } from './finish';
import { FinishMotion, type FinishTargets } from './finish-motion';

const SVG = 'http://www.w3.org/2000/svg';

/** A clock the spec steps: `frame(ms)` moves time on and runs the frames requested before. */
function steppedFrames() {
  let now = 1000;
  let next = 1;
  let queued = new Map<number, () => void>();
  return {
    now: () => now,
    request(callback: () => void) {
      queued.set(next, callback);
      return next++;
    },
    cancel(handle: number) {
      queued.delete(handle);
    },
    frame(ms = 16) {
      now += ms;
      const due = queued;
      queued = new Map();
      for (const callback of due.values()) callback();
    },
    pending: () => queued.size > 0,
  };
}

/** A document whose `hidden` the spec sets, with its visibility listeners. */
function visibleDocument() {
  const listeners = new Set<() => void>();
  const fake = {
    hidden: false,
    addEventListener: (type: string, listener: () => void) => {
      if (type === 'visibilitychange') listeners.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      if (type === 'visibilitychange') listeners.delete(listener);
    },
    setHidden(hidden: boolean) {
      fake.hidden = hidden;
      for (const listener of listeners) listener();
    },
    listeners,
  };
  return fake;
}

/** The elements as the gauge's template renders them, and an engine over them. */
function setup({ reduced = false } = {}) {
  const clock = steppedFrames();
  const doc = visibleDocument();
  const path = () => document.createElementNS(SVG, 'path');
  const targets: FinishTargets = {
    track: path(),
    value: path(),
    sweep: path(),
    reading: document.createElement('div'),
    label: document.createElement('div'),
    host: document.createElement('div'),
  };
  const engine = new FinishMotion(
    { clock, document: doc as unknown as Document, reduced: () => reduced },
    targets,
  );
  return { clock, doc, targets, engine };
}

type Setup = ReturnType<typeof setup>;

/** What the targets show, read back as numbers where they are numbers. */
function shown({ targets }: Setup) {
  return {
    track: targets.track.getAttribute('d'),
    trackWidth: Number(targets.track.getAttribute('stroke-width')),
    value: targets.value.getAttribute('d'),
    valueWidth: Number(targets.value.getAttribute('stroke-width')),
    sweep: targets.sweep.getAttribute('d'),
    sweepWidth: Number(targets.sweep.getAttribute('stroke-width')),
    sweepOpacity: Number(targets.sweep.getAttribute('opacity')),
    scale: Number(/scale\(([^)]*)\)/.exec(targets.reading.style.transform)?.[1]),
    translate: /translate\(-50%, -50%\)/.test(targets.reading.style.transform),
    label: Number(targets.label.style.opacity),
    colored: targets.host.hasAttribute('data-result-shown'),
  };
}

/** Expects the targets to show `f`, as `finishFrame` gives it. */
function expectFrame(t: Setup, f: FinishFrame) {
  const s = shown(t);
  expect(s.track).toBe(arcPath(0, 1, f.radius));
  expect(s.trackWidth).toBeCloseTo(f.width, 3);
  expect(s.value).toBe(arcPath(0, f.arc, f.radius));
  expect(s.valueWidth).toBeCloseTo(f.width, 3);
  expect(s.sweep).toBe(f.sweep ? arcPath(f.sweep.from, f.sweep.to, f.radius) : '');
  if (f.sweep) {
    expect(s.sweepWidth).toBeCloseTo(f.width + 1, 3);
    expect(s.sweepOpacity).toBeCloseTo(f.sweep.opacity, 3);
  } else {
    expect(s.sweepOpacity).toBe(0);
  }
  expect(s.translate).toBe(true);
  expect(s.scale).toBeCloseTo(f.scale, 3);
  expect(s.label).toBeCloseTo(f.label, 3);
  expect(s.colored).toBe(f.colored);
}

/** Expects the measuring look but for the track's width, which `measure` eases. */
function expectMeasuring(t: Setup) {
  const s = shown(t);
  expect(s.sweep).toBe('');
  expect(s.sweepOpacity).toBe(0);
  expect(s.translate).toBe(true);
  expect(s.scale).toBe(1);
  expect(s.label).toBe(0);
  expect(s.colored).toBe(false);
}

describe('FinishMotion', () => {
  it('plays a motion as finishFrame gives it, and requests no frame once it is done', () => {
    const t = setup();
    t.engine.show('lap', 0.6);
    t.clock.frame(0);
    expectFrame(t, finishFrame('lap', 0, 0.6));
    t.clock.frame(600);
    expectFrame(t, finishFrame('lap', 600, 0.6));
    expect(t.engine.arc).toBe(finishFrame('lap', 600, 0.6).arc);
    t.clock.frame(615);
    expectFrame(t, finishFrame('lap', 1215, 0.6));
    expect(shown(t).colored).toBe(true);
    t.clock.frame(2000);
    expectFrame(t, finishFrame('lap', Infinity, 0.6));
    expect(t.clock.pending()).toBe(false);
  });

  it('thins the track toward its outer edge in a thinning motion', () => {
    const t = setup();
    t.engine.show('thin-lap', 0.5);
    t.clock.frame(400);
    expectFrame(t, finishFrame('thin-lap', 400, 0.5));
    t.clock.frame(2000);
    const rest = finishFrame('thin-lap', Infinity, 0.5);
    expect(rest.width).toBe(THIN_WIDTH);
    expectFrame(t, rest);
    expect(shown(t).track).toBe(arcPath(0, 1, OUTER_RADIUS - THIN_WIDTH / 2));
  });

  describe('a result again while a motion runs', () => {
    it('restarts from the arc, the width and the scale it shows', () => {
      const t = setup();
      t.engine.show('thin', 0.8);
      t.clock.frame(700);
      const before = shown(t);
      expect(before.trackWidth).toBeLessThan(TRACK_WIDTH);
      expect(before.scale).toBeGreaterThan(1);
      expect(before.label).toBeGreaterThan(0);
      const arc = t.engine.arc;
      t.engine.show('thin', arc);
      // At once, before any frame: what showed, so nothing jumps.
      const after = shown(t);
      expect(after.trackWidth).toBeCloseTo(before.trackWidth, 3);
      expect(after.scale).toBeCloseTo(before.scale, 3);
      expect(after.label).toBeCloseTo(before.label, 3);
      expect(after.colored).toBe(true);
      expect(after.value).toBe(before.value);
      expect(after.track).toBe(before.track);
      // The width never thickens back toward the measuring look, nor the scale shrinks back.
      for (let ms = 16; ms < 1200; ms += 16) {
        t.clock.frame(16);
        const s = shown(t);
        expect(s.trackWidth).toBeLessThanOrEqual(before.trackWidth + 1e-9);
        expect(s.scale).toBeGreaterThanOrEqual(before.scale - 1e-9);
        expect(s.label).toBeGreaterThanOrEqual(before.label - 1e-9);
        expect(s.colored).toBe(true);
      }
      t.clock.frame(2000);
      expectFrame(t, finishFrame('thin', Infinity, arc));
      expect(t.clock.pending()).toBe(false);
    });

    it('restarts a lap at 300 ms from the drained share it shows', () => {
      const t = setup();
      t.engine.show('lap', 0.6);
      t.clock.frame(300);
      const arc = t.engine.arc;
      expect(arc).toBeCloseTo(finishFrame('lap', 300, 0.6).arc, 9);
      t.engine.show('lap', arc);
      expect(shown(t).value).toBe(arcPath(0, arc, ARC_RADIUS));
      t.clock.frame(100);
      expectFrame(t, finishFrame('lap', 100, arc));
      t.clock.frame(3000);
      expectFrame(t, finishFrame('lap', Infinity, arc));
    });

    it('eases a width or a scale the new motion does not go toward back to its own', () => {
      const t = setup();
      t.engine.show('thin', 0.5);
      t.clock.frame(3000);
      expect(shown(t).trackWidth).toBe(THIN_WIDTH);
      expect(shown(t).scale).toBeCloseTo(1.1, 3);
      t.engine.show('settle', 0);
      expect(shown(t).trackWidth).toBe(THIN_WIDTH);
      expect(shown(t).scale).toBeCloseTo(1.1, 3);
      expect(shown(t).label).toBe(1);
      t.clock.frame(150);
      expect(shown(t).trackWidth).toBeGreaterThan(THIN_WIDTH);
      expect(shown(t).trackWidth).toBeLessThan(TRACK_WIDTH);
      expect(shown(t).scale).toBeLessThan(1.1);
      expect(shown(t).scale).toBeGreaterThan(1);
      t.clock.frame(150);
      expect(shown(t).trackWidth).toBe(TRACK_WIDTH);
      expect(shown(t).scale).toBe(1);
      // settle never colors: a color carried over goes.
      expect(shown(t).colored).toBe(false);
      t.clock.frame(1000);
      expectFrame(t, finishFrame('settle', Infinity, 0));
    });
  });

  it('back to measuring clears the result at once and thickens the track over 300 ms', () => {
    const t = setup();
    t.engine.show('thin-lap', 0.7);
    t.clock.frame(1000);
    const width = shown(t).trackWidth;
    expect(shown(t).sweep).not.toBe('');
    t.engine.measure();
    expectMeasuring(t);
    expect(shown(t).trackWidth).toBeCloseTo(width, 3);
    expect(shown(t).valueWidth).toBe(TRACK_WIDTH);
    t.clock.frame(150);
    const half = width + (TRACK_WIDTH - width) * (1 - 0.5 ** 3);
    expect(shown(t).trackWidth).toBeCloseTo(half, 3);
    expect(shown(t).track).toBe(arcPath(0, 1, OUTER_RADIUS - half / 2));
    expectMeasuring(t);
    t.clock.frame(150);
    expect(shown(t).trackWidth).toBe(TRACK_WIDTH);
    expect(shown(t).track).toBe(arcPath(0, 1, ARC_RADIUS));
    expect(t.clock.pending()).toBe(false);
  });

  it('a result while the track thickens back starts from the width it shows', () => {
    const t = setup();
    t.engine.show('thin-lap', 0.7);
    t.clock.frame(3000);
    t.engine.measure();
    t.clock.frame(150);
    const width = shown(t).trackWidth;
    expect(width).toBeGreaterThan(THIN_WIDTH);
    expect(width).toBeLessThan(TRACK_WIDTH);

    t.engine.show('thin-lap', 0.4);
    // At once, before any frame: the width that showed, not the whole track.
    expect(shown(t).trackWidth).toBeCloseTo(width, 3);
    expect(shown(t).track).toBe(arcPath(0, 1, OUTER_RADIUS - shown(t).trackWidth / 2));
    // It thins on from there, never thickening back toward the whole track.
    let last = width;
    for (let ms = 16; ms < 1200; ms += 16) {
      t.clock.frame(16);
      const now = shown(t).trackWidth;
      expect(now).toBeLessThanOrEqual(last + 1e-9);
      last = now;
    }
    t.clock.frame(2000);
    expectFrame(t, finishFrame('thin-lap', Infinity, 0.4));
    expect(t.clock.pending()).toBe(false);
  });

  it('measuring with the track already whole requests no frame', () => {
    const t = setup();
    t.engine.show('lap', 0.5);
    t.clock.frame(5000);
    t.engine.measure();
    expectMeasuring(t);
    expect(shown(t).trackWidth).toBe(TRACK_WIDTH);
    expect(t.clock.pending()).toBe(false);
  });

  it('runs no frame while the page is hidden, and shows the moment back in view', () => {
    const t = setup();
    t.doc.setHidden(true);
    t.engine.show('thin-lap', 0.6);
    expect(t.clock.pending()).toBe(false);
    t.clock.frame(300);
    t.doc.setHidden(false);
    expect(t.clock.pending()).toBe(true);
    t.clock.frame(0);
    expectFrame(t, finishFrame('thin-lap', 300, 0.6));
    t.doc.setHidden(true);
    t.clock.frame(16);
    expect(t.clock.pending()).toBe(false);
    t.clock.frame(5000);
    t.doc.setHidden(false);
    t.clock.frame(16);
    expectFrame(t, finishFrame('thin-lap', Infinity, 0.6));
    expect(t.clock.pending()).toBe(false);
  });

  it('under reduced motion shows the rest state and the measuring look at once', () => {
    const t = setup({ reduced: true });
    t.engine.show('thin-lap', 0.6);
    expectFrame(t, finishFrame('thin-lap', Infinity, 0.6));
    expect(t.clock.pending()).toBe(false);
    t.engine.measure();
    expectMeasuring(t);
    expect(shown(t).trackWidth).toBe(TRACK_WIDTH);
    expect(shown(t).track).toBe(arcPath(0, 1, ARC_RADIUS));
    expect(t.clock.pending()).toBe(false);
  });

  it('destroy cancels the waiting frame and stops following the page', () => {
    const t = setup();
    t.engine.show('settle', 0.4);
    expect(t.clock.pending()).toBe(true);
    t.engine.destroy();
    expect(t.clock.pending()).toBe(false);
    expect(t.doc.listeners.size).toBe(0);
  });
});
