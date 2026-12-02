import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ARC_RADIUS, arcPath, GAUGE_VIEW, gaugeShare } from './arc';
import type { NeatGaugeFinish } from './finish';
import { FinishMotion } from './finish-motion';
import { NeatGauge, type NeatGaugeResultColor } from './gauge';
import type { NeatGaugeZones } from './zones';
import css from './gauge.css' with { loader: 'text' };

@Component({
  imports: [NeatGauge],
  template: `
    <neat-gauge
      [value]="value()"
      [min]="min()"
      [max]="max()"
      [unit]="unit()"
      label="Reply speed"
      [showLabel]="showLabel()"
      [digits]="digits()"
      [zones]="zones()"
      [easing]="'linear'"
      [result]="result()"
      [finish]="finish()"
      [resultLabel]="resultLabel()"
      [resultColor]="resultColor()"
    />
  `,
})
class GaugeHost {
  readonly value = signal<number | null>(42);
  readonly min = signal(0);
  readonly max = signal(60);
  readonly unit = signal('tokens/s');
  readonly showLabel = signal(false);
  readonly digits = signal(0);
  readonly zones = signal<NeatGaugeZones | null>(null);
  readonly result = signal<number | null>(null);
  readonly finish = signal<NeatGaugeFinish>('thin-lap');
  readonly resultLabel = signal('');
  readonly resultColor = signal<NeatGaugeResultColor>('line');
}

/** The attributes a meter has and a gauge without a valid value leaves out. */
const ARIA_VALUES = ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];

/**
 * What the reading over the drawing says, unless it is hidden: its result label while it shows,
 * its figure and its unit, each a box of its own that a screen reader reads apart.
 */
function reading(gauge: HTMLElement): string | null {
  const element = gauge.querySelector('.reading');
  if (!element || element.getAttribute('aria-hidden') === 'true') return null;
  return [...element.children]
    .filter(
      (child) => child.getAttribute('aria-hidden') !== 'true' && !child.hasAttribute('hidden'),
    )
    .map((child) => child.textContent?.trim())
    .join(' ');
}

/** `matchMedia` answering the reduced-motion query as told. */
function stubReducedMotion(reduce: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: reduce, media: query })),
  );
}

async function render(setup: (host: GaugeHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(GaugeHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const gauge: HTMLElement = fixture.nativeElement.querySelector('neat-gauge');
  const valueArc = () => gauge.querySelector('path.value')?.getAttribute('d') ?? null;
  const figure = () => gauge.querySelector('.figure')?.textContent?.trim();
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  return { fixture, host: fixture.componentInstance, gauge, valueArc, figure, settle };
}

describe('NeatGauge', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is a meter named by its label, with its range, its value and the value in words', async () => {
    const { gauge } = await render();

    expect(gauge.getAttribute('role')).toBe('meter');
    expect(gauge.getAttribute('aria-label')).toBe('Reply speed');
    expect(gauge.getAttribute('aria-valuemin')).toBe('0');
    expect(gauge.getAttribute('aria-valuemax')).toBe('60');
    expect(gauge.getAttribute('aria-valuenow')).toBe('42');
    expect(gauge.getAttribute('aria-valuetext')).toBe('42 tokens/s of 60');
  });

  it('words the value with its digits, and without a unit when it has none', async () => {
    const { gauge, host, settle } = await render((h) => {
      h.value.set(41.66);
      h.digits.set(1);
    });

    expect(gauge.getAttribute('aria-valuetext')).toBe('41.7 tokens/s of 60.0');
    host.unit.set('');
    await settle();
    expect(gauge.getAttribute('aria-valuetext')).toBe('41.7 of 60.0');
  });

  it('adds the zone to the words while the value is in one', async () => {
    const { gauge, host, settle } = await render((h) => {
      h.min.set(0);
      h.max.set(110);
      h.unit.set('°C');
      h.zones.set({ warning: 85, danger: 100 });
      h.value.set(62);
    });

    expect(gauge.getAttribute('aria-valuetext')).toBe('62 °C of 110');
    host.value.set(85);
    await settle();
    expect(gauge.getAttribute('aria-valuetext')).toBe('85 °C of 110, warning');
    host.value.set(104);
    await settle();
    expect(gauge.getAttribute('aria-valuetext')).toBe('104 °C of 110, danger');
  });

  it('is no meter while there is no value, or one that is no number: a group named by its label, its "–" readable', async () => {
    const { gauge, host, valueArc, figure, settle } = await render((h) => h.value.set(null));
    const notAMeter = () => {
      // ARIA 1.2 requires aria-valuenow on a meter, so without a value the host is a group.
      expect(gauge.getAttribute('role')).toBe('group');
      expect(gauge.getAttribute('aria-label')).toBe('Reply speed');
      for (const name of ARIA_VALUES) expect(gauge.hasAttribute(name), name).toBe(false);
      expect(figure()).toBe('–');
      // The range, which the meter said in aria-valuemin and -max, is read with the figure.
      expect(reading(gauge)).toBe('– tokens/s of 60');
      expect(valueArc()).toBeNull();
    };

    notAMeter();
    // The track is drawn, so an empty gauge still shows its range.
    expect(gauge.querySelector('path.track')?.getAttribute('d')).toBe(arcPath(0, 1, ARC_RADIUS));

    host.value.set(Number.NaN);
    await settle();
    notAMeter();
    host.value.set(Infinity);
    await settle();
    notAMeter();

    // A value again: a meter with all of its values, the reading hidden as the words say it.
    host.value.set(12);
    await settle();
    expect(gauge.getAttribute('role')).toBe('meter');
    expect(gauge.getAttribute('aria-valuenow')).toBe('12');
    expect(gauge.getAttribute('aria-valuetext')).toBe('12 tokens/s of 60');
    expect(gauge.querySelector('.reading')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('holds a value outside the range to it on the arc and in aria-valuenow, and says the value itself', async () => {
    stubReducedMotion(true);
    const { gauge, host, valueArc, figure, settle } = await render((h) => h.value.set(75));

    expect(gauge.getAttribute('aria-valuenow')).toBe('60');
    expect(gauge.getAttribute('aria-valuetext')).toBe('75 tokens/s of 60');
    expect(figure()).toBe('75');
    expect(valueArc()).toBe(arcPath(0, 1, ARC_RADIUS));

    // Below min, the arc is empty and draws nothing (a round cap would draw a dot).
    host.value.set(-3);
    await settle();
    expect(gauge.getAttribute('aria-valuenow')).toBe('0');
    expect(gauge.getAttribute('aria-valuetext')).toBe('-3 tokens/s of 60');
    expect(valueArc()).toBeNull();
  });

  it('draws no arc and no zones for a range that is none, is no meter then, and says so once in dev mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { gauge, host, valueArc, figure, settle } = await render((h) => {
      h.min.set(60);
      h.max.set(60);
      h.zones.set({ warning: 40 });
    });

    expect(valueArc()).toBeNull();
    expect(gauge.querySelector('path.value')).toBeNull();
    expect(gauge.querySelectorAll('[data-zone]')).toHaveLength(0);
    expect(gauge.getAttribute('role')).toBe('group');
    expect(gauge.getAttribute('aria-label')).toBe('Reply speed');
    for (const name of ARIA_VALUES) expect(gauge.hasAttribute(name), name).toBe(false);
    // The value is still read, from the figure and its unit.
    expect(figure()).toBe('42');
    expect(reading(gauge)).toBe('42 tokens/s');

    host.value.set(43);
    host.max.set(0);
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('neat-gauge');

    // A range again: a meter, with the arc and all of its values.
    host.max.set(120);
    host.min.set(0);
    await settle();
    expect(gauge.getAttribute('role')).toBe('meter');
    expect(gauge.getAttribute('aria-valuemin')).toBe('0');
    expect(gauge.getAttribute('aria-valuemax')).toBe('120');
    expect(gauge.getAttribute('aria-valuenow')).toBe('43');
    expect(gauge.getAttribute('aria-valuetext')).toBe('43 tokens/s of 120, warning');
    expect(valueArc()).toBe(arcPath(0, gaugeShare(43, 0, 120)!, ARC_RADIUS));
  });

  it('says nothing broken while the range is no number: no "NaN", its ends "–"', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { gauge } = await render((h) => h.min.set(Number.NaN));

    expect(gauge.getAttribute('role')).toBe('group');
    expect(reading(gauge)).toBe('42 tokens/s');
    expect([...gauge.querySelectorAll('.end')].map((end) => end.textContent?.trim())).toEqual([
      '–',
      '60',
    ]);
    expect(gauge.textContent).not.toContain('NaN');
  });

  it("words the range with the value's digits, in the ends and in the words", async () => {
    const { gauge } = await render((h) => {
      h.unit.set('V');
      h.max.set(0.1 + 0.2);
      h.value.set(0.2);
      h.digits.set(2);
    });

    expect(gauge.getAttribute('aria-valuetext')).toBe('0.20 V of 0.30');
    expect([...gauge.querySelectorAll('.end')].map((end) => end.textContent?.trim())).toEqual([
      '0.00',
      '0.30',
    ]);
  });

  it("colors the value arc by its zone, with no zone arcs: --neat-line, then the threshold lines' tokens", async () => {
    stubReducedMotion(true);
    const { gauge, host, settle } = await render((h) => {
      h.max.set(110);
      h.zones.set({ warning: 85, danger: 100 });
      h.value.set(84);
    });
    const zoneOfArc = () => gauge.querySelector('path.value')?.getAttribute('data-zone') ?? null;

    expect(gauge.querySelectorAll('path.zone')).toHaveLength(0);
    expect(zoneOfArc()).toBeNull();
    host.value.set(85);
    await settle();
    expect(zoneOfArc()).toBe('warning');
    host.value.set(100);
    await settle();
    expect(zoneOfArc()).toBe('danger');
    host.value.set(140);
    await settle();
    expect(zoneOfArc()).toBe('danger');
    host.zones.set(null);
    await settle();
    expect(zoneOfArc()).toBeNull();

    // The draining arc of the result phase is colored as the value arc.
    expect(css).toMatch(
      /\.value\[data-zone='warning'\],\s*\.drain\[data-zone='warning'\]\s*\{[^}]*stroke: var\(--neat-line-warning\)/,
    );
    expect(css).toMatch(
      /\.value\[data-zone='danger'\],\s*\.drain\[data-zone='danger'\]\s*\{[^}]*stroke: var\(--neat-line-danger\)/,
    );
    expect(css).not.toContain('.zone');
    expect(css).toMatch(/\.track\s*\{[^}]*stroke: var\(--neat-gauge-track\)/);
    expect(css).toMatch(/\.value,\s*\.drain\s*\{[^}]*stroke: var\(--neat-line\)/);
  });

  it("turns the arc's color where its head crosses a threshold while it eases, once, and ends on the target's zone", async () => {
    stubReducedMotion(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { gauge, host, settle } = await render((h) => {
      h.zones.set({ warning: 30, danger: 50 });
      h.value.set(0);
    });
    const zoneOfArc = () => gauge.querySelector('path.value')?.getAttribute('data-zone') ?? null;

    host.value.set(60);
    await settle();
    const seen: (string | null)[] = [];
    for (let i = 0; i < 20; i++) {
      await vi.advanceTimersByTimeAsync(25);
      await settle();
      const zone = zoneOfArc();
      if (seen.at(-1) !== zone) seen.push(zone);
    }
    // Each zone once, in order: no flicker back across a threshold.
    expect(seen).toEqual([null, 'warning', 'danger']);
    // The words say the target's zone at once, ahead of the arc.
    expect(gauge.getAttribute('aria-valuetext')).toContain('danger');
  });

  it("colors the arc by the words' zone when a zone starts above max, once settled", async () => {
    stubReducedMotion(true);
    const { gauge, settle } = await render((h) => {
      h.max.set(60);
      h.zones.set({ danger: 70 });
      h.value.set(80);
    });
    await settle();

    expect(gauge.getAttribute('aria-valuetext')).toBe('80 tokens/s of 60, danger');
    expect(gauge.querySelector('path.value')?.getAttribute('data-zone')).toBe('danger');
    expect(gauge.querySelector('path.value')?.getAttribute('d')).toBe(arcPath(0, 1, ARC_RADIUS));
  });

  it('colors the arc at once under reduced motion', async () => {
    stubReducedMotion(true);
    const { gauge, host, settle } = await render((h) => {
      h.zones.set({ warning: 30, danger: 50 });
      h.value.set(10);
    });

    host.value.set(55);
    await settle();
    expect(gauge.querySelector('path.value')?.getAttribute('data-zone')).toBe('danger');
  });

  it('shows the figure with its digits, in tabular digits, the unit beside it and the range below', async () => {
    stubReducedMotion(true);
    const { gauge, figure } = await render((h) => {
      h.value.set(12.34);
      h.digits.set(1);
    });

    expect(figure()).toBe('12.3');
    expect(gauge.querySelector('.unit')?.textContent?.trim()).toBe('tokens/s');
    expect([...gauge.querySelectorAll('.end')].map((end) => end.textContent?.trim())).toEqual([
      '0.0',
      '60.0',
    ]);
    // The drawing and the figure are hidden: the meter says all of it in words.
    expect(gauge.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    // Tabular digits, so a moving figure keeps its width, as the kit's eased number does.
    expect(css).toMatch(/\.figure\s*\{[^}]*font-variant-numeric: tabular-nums/);
  });

  it('shows the label as a title only with showLabel', async () => {
    const { gauge, host, settle } = await render();

    expect(gauge.querySelector('.label')).toBeNull();
    host.showLabel.set(true);
    await settle();
    expect(gauge.querySelector('.label')?.textContent?.trim()).toBe('Reply speed');
  });

  it('keeps the proportions of its drawing', async () => {
    const { gauge } = await render();
    const dial = gauge.querySelector<HTMLElement>('.dial')!;

    expect(gauge.querySelector('svg')?.getAttribute('viewBox')).toBe(
      `0 0 ${GAUGE_VIEW.width} ${GAUGE_VIEW.height}`,
    );
    expect(dial.style.aspectRatio.replace(/\s/g, '')).toBe(
      `${GAUGE_VIEW.width}/${GAUGE_VIEW.height}`,
    );
  });

  it('moves the arc and the figure to a new value by its easing, and lands on it', async () => {
    stubReducedMotion(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { host, valueArc, figure, settle } = await render((h) => h.value.set(0));
    expect(valueArc()).toBeNull();

    host.value.set(60);
    await settle();
    await vi.advanceTimersByTimeAsync(200);
    await settle();
    const midway = Number(figure());
    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(60);
    // The arc is on its way too: drawn, and short of the full sweep.
    expect(valueArc()).toMatch(/^M /);
    expect(valueArc()).not.toBe(arcPath(0, 1, ARC_RADIUS));

    await vi.advanceTimersByTimeAsync(400);
    await settle();
    expect(figure()).toBe('60');
    expect(valueArc()).toBe(arcPath(0, 1, ARC_RADIUS));
  });

  it('jumps to a new value under reduced motion, the arc and the figure alike', async () => {
    stubReducedMotion(true);
    const { host, valueArc, figure, settle } = await render((h) => h.value.set(10));

    host.value.set(30);
    await settle();
    expect(figure()).toBe('30');
    expect(valueArc()).toBe(arcPath(0, 0.5, ARC_RADIUS));
  });

  it('sweeps a first value up from min: the arc and the figure start there and ease to it', async () => {
    stubReducedMotion(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { host, valueArc, figure, settle } = await render((h) => h.value.set(18));
    const sweepsUp = async () => {
      expect(figure()).toBe('0');
      expect(valueArc()).toBeNull();
      await vi.advanceTimersByTimeAsync(200);
      await settle();
      expect(Number(figure())).toBeGreaterThan(0);
      expect(Number(figure())).toBeLessThan(18);
      expect(valueArc()).toMatch(/^M /);
      await vi.advanceTimersByTimeAsync(400);
      await settle();
      expect(figure()).toBe('18');
      expect(valueArc()).toBe(arcPath(0, 18 / 60, ARC_RADIUS));
    };

    // Its first render.
    await settle();
    await sweepsUp();

    // From no value to a value again.
    host.value.set(null);
    await settle();
    expect(figure()).toBe('–');
    host.value.set(18);
    await settle();
    await sweepsUp();
  });

  it('sweeps up from a min that is not 0', async () => {
    stubReducedMotion(false);
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { figure, settle } = await render((h) => {
      h.min.set(10);
      h.max.set(50);
      h.value.set(18);
    });
    await settle();
    expect(figure()).toBe('10');
    await vi.advanceTimersByTimeAsync(600);
    await settle();
    expect(figure()).toBe('18');
  });

  describe('the result phase', () => {
    /** A gauge as GenAI Studio's: 18 tokens/s of 40, its figure to a tenth, settled. */
    async function measured(setup: (host: GaugeHost) => void = () => undefined) {
      const rendered = await render((h) => {
        h.max.set(40);
        h.digits.set(1);
        h.value.set(18);
        setup(h);
      });
      await rendered.settle();
      await vi.advanceTimersByTimeAsync(600);
      await rendered.settle();
      const { gauge } = rendered;
      /** The value arc the closing motion draws, while it shows. */
      const drain = () => {
        const path = gauge.querySelector('path.drain');
        return path?.getAttribute('visibility') === 'hidden'
          ? null
          : (path?.getAttribute('d') ?? null);
      };
      const label = () => gauge.querySelector<HTMLElement>('.result-label')!;
      return { ...rendered, drain, label };
    }

    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
      });
    });

    it('starts with the closing motion from the share the arc shows, the figure easing to the result and the label above it', async () => {
      stubReducedMotion(false);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { gauge, host, figure, valueArc, label, settle } = await measured();
      expect(label().hidden).toBe(true);

      host.result.set(21.5);
      host.resultLabel.set('avg.');
      await settle();
      expect(show).toHaveBeenCalledTimes(1);
      expect(show.mock.calls[0][0]).toBe('thin-lap');
      expect(show.mock.calls[0][1]).toBeCloseTo(18 / 40, 9);
      // The engine draws the value arc now; the measuring one is gone.
      expect(valueArc()).toBeNull();

      await vi.advanceTimersByTimeAsync(200);
      await settle();
      expect(Number(figure())).toBeGreaterThan(18);
      expect(Number(figure())).toBeLessThan(21.5);
      await vi.advanceTimersByTimeAsync(2000);
      await settle();
      expect(figure()).toBe('21.5');

      expect(gauge.getAttribute('role')).toBe('meter');
      expect(gauge.getAttribute('aria-valuenow')).toBe('21.5');
      expect(gauge.getAttribute('aria-valuetext')).toBe('21.5 tokens/s avg. of 40.0');
      expect(label().hidden).toBe(false);
      expect(label().textContent?.trim()).toBe('avg.');
      expect(label().getAttribute('aria-hidden')).toBe('true');

      // The label is live; empty, it is left out, of the reading and of the words.
      host.resultLabel.set('');
      await settle();
      expect(label().hidden).toBe(true);
      expect(gauge.getAttribute('aria-valuetext')).toBe('21.5 tokens/s of 40.0');
    });

    it('drains from the arc it showed when the result comes in the same change as value going to null', async () => {
      stubReducedMotion(false);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { host, figure, drain, settle } = await measured();

      host.value.set(null);
      host.result.set(21.5);
      await settle();
      expect(show).toHaveBeenCalledTimes(1);
      expect(show.mock.calls[0][1]).toBeCloseTo(18 / 40, 9);
      // The drain starts where the arc stood, and the figure eases from 18 to the result.
      expect((show.mock.contexts[0] as FinishMotion).arc).toBeCloseTo(18 / 40, 2);
      expect(drain()).toBeTruthy();
      await vi.advanceTimersByTimeAsync(200);
      await settle();
      expect(Number(figure())).toBeGreaterThan(18);
      expect(Number(figure())).toBeLessThan(21.5);
    });

    it('lets value move neither the arc nor the figure while the result shows', async () => {
      stubReducedMotion(false);
      // Two gauges given the same result at the same moment; only the first one's value moves.
      const moved = await measured();
      const twin = await measured();
      const drawn = (gauge: HTMLElement) =>
        [...gauge.querySelectorAll('path')].map((path) => path.getAttribute('d'));
      const sameAsTwin = () => {
        expect(moved.valueArc()).toBeNull();
        expect(drawn(moved.gauge)).toEqual(drawn(twin.gauge));
        expect(moved.figure()).toBe(twin.figure());
      };
      for (const gauge of [moved, twin]) gauge.host.result.set(21.5);
      await moved.settle();
      await twin.settle();
      await vi.advanceTimersByTimeAsync(100);

      moved.host.value.set(30);
      await moved.settle();
      for (const ms of [50, 150, 300]) {
        await vi.advanceTimersByTimeAsync(ms);
        await moved.settle();
        await twin.settle();
        sameAsTwin();
      }
      await vi.advanceTimersByTimeAsync(2000);
      await moved.settle();
      await twin.settle();
      sameAsTwin();
      expect(moved.figure()).toBe('21.5');
    });

    it('measures again from min: the arc and the figure sweep up to the value from there', async () => {
      stubReducedMotion(false);
      const { host, figure, valueArc, settle } = await measured();
      host.result.set(21.5);
      await settle();
      await vi.advanceTimersByTimeAsync(2000);
      await settle();
      expect(figure()).toBe('21.5');

      host.result.set(null);
      await settle();
      expect(figure()).toBe('0.0');
      expect(valueArc()).toBeNull();
      await vi.advanceTimersByTimeAsync(200);
      await settle();
      expect(Number(figure())).toBeGreaterThan(0);
      expect(Number(figure())).toBeLessThan(18);
      expect(valueArc()).toMatch(/^M /);
      await vi.advanceTimersByTimeAsync(400);
      await settle();
      expect(figure()).toBe('18.0');
      expect(valueArc()).toBe(arcPath(0, 18 / 40, ARC_RADIUS));
    });

    it('drains from the share of a range that does not start at 0', async () => {
      stubReducedMotion(false);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { host, settle } = await measured((h) => {
        h.min.set(10);
        h.max.set(50);
      });

      host.result.set(21.5);
      await settle();
      expect(show.mock.calls[0][1]).toBeCloseTo((18 - 10) / 40, 9);
    });

    it('shows again from the arc it shows for a new result, with the finish read then', async () => {
      stubReducedMotion(false);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { host, figure, settle } = await measured();
      host.result.set(21.5);
      await settle();
      await vi.advanceTimersByTimeAsync(300);
      await settle();

      // `finish` waits for the next result.
      host.finish.set('settle');
      await settle();
      expect(show).toHaveBeenCalledTimes(1);

      const arc = (show.mock.contexts[0] as FinishMotion).arc;
      host.result.set(25);
      await settle();
      expect(show).toHaveBeenCalledTimes(2);
      expect(show.mock.calls[1]).toEqual(['settle', arc]);
      await vi.advanceTimersByTimeAsync(2000);
      await settle();
      expect(figure()).toBe('25.0');
    });

    it('measures again when the result goes: the label leaves and the arc follows value with its own path', async () => {
      stubReducedMotion(true);
      const measure = vi.spyOn(FinishMotion.prototype, 'measure');
      const { gauge, host, figure, valueArc, drain, label, settle } = await measured();
      host.result.set(21.5);
      host.resultLabel.set('avg.');
      await settle();
      expect(label().hidden).toBe(false);
      expect(gauge.hasAttribute('data-result-shown')).toBe(true);

      host.result.set(null);
      await settle();
      expect(measure).toHaveBeenCalledTimes(1);
      expect(label().hidden).toBe(true);
      expect(gauge.hasAttribute('data-result-shown')).toBe(false);
      // The value arc is the gauge's own again, at the value, though the value did not change.
      expect(valueArc()).toBe(arcPath(0, 18 / 40, ARC_RADIUS));
      expect(gauge.querySelector('path.value')?.getAttribute('stroke-width')).toBe('14');
      expect(drain()).toBeNull();
      expect(figure()).toBe('18.0');
      expect(gauge.getAttribute('aria-valuetext')).toBe('18.0 tokens/s of 40.0');

      host.value.set(30);
      await settle();
      expect(valueArc()).toBe(arcPath(0, 30 / 40, ARC_RADIUS));
      expect(measure).toHaveBeenCalledTimes(1);
    });

    it('counts a result that is no finite number as none', async () => {
      stubReducedMotion(true);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { gauge, host, figure, valueArc, settle } = await measured();

      for (const result of [Number.NaN, Infinity]) {
        host.result.set(result);
        await settle();
        expect(show).not.toHaveBeenCalled();
        expect(figure()).toBe('18.0');
        expect(valueArc()).toBe(arcPath(0, 18 / 40, ARC_RADIUS));
        expect(gauge.getAttribute('aria-valuetext')).toBe('18.0 tokens/s of 40.0');
      }
    });

    it('lets a screen reader read the result label while it is no meter', async () => {
      stubReducedMotion(true);
      vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const { gauge, host, label, settle } = await measured((h) => h.min.set(40));
      expect(gauge.getAttribute('role')).toBe('group');

      host.result.set(21.5);
      host.resultLabel.set('avg.');
      await settle();
      expect(gauge.getAttribute('role')).toBe('group');
      expect(label().hasAttribute('aria-hidden')).toBe(false);
      expect(reading(gauge)).toBe('avg. 21.5 tokens/s');
    });

    it('holds a result above max in aria-valuenow and says it as given', async () => {
      stubReducedMotion(true);
      const { gauge, host, figure, settle } = await measured((h) => h.digits.set(0));

      host.result.set(75);
      host.resultLabel.set('avg.');
      await settle();
      expect(gauge.getAttribute('aria-valuenow')).toBe('40');
      expect(gauge.getAttribute('aria-valuetext')).toBe('75 tokens/s avg. of 40');
      expect(figure()).toBe('75');
    });

    it('shows its end state at once under reduced motion, and starts from 0 with no value shown', async () => {
      stubReducedMotion(true);
      const show = vi.spyOn(FinishMotion.prototype, 'show');
      const { gauge, host, figure, drain, settle } = await measured((h) => h.value.set(null));

      host.result.set(21.5);
      await settle();
      expect(show.mock.calls[0][1]).toBe(0);
      expect(figure()).toBe('21.5');
      // thin-lap's rest: drained, the track thin, the result in its color.
      expect(drain()).toBe('');
      expect(gauge.querySelector('path.track')?.getAttribute('stroke-width')).toBe('3');
      expect(gauge.hasAttribute('data-result-shown')).toBe(true);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('names its result color on the host, and the zone of the result rather than the value', async () => {
      stubReducedMotion(true);
      const { gauge, host, settle } = await measured((h) => {
        h.zones.set({ warning: 20, danger: 30 });
        h.value.set(35);
      });
      expect(gauge.getAttribute('data-result-color')).toBe('line');
      expect(gauge.hasAttribute('data-result-zone')).toBe(false);

      host.result.set(25);
      await settle();
      expect(gauge.getAttribute('data-result-zone')).toBe('warning');
      expect(gauge.getAttribute('aria-valuetext')).toBe('25.0 tokens/s of 40.0, warning');
      host.result.set(12);
      await settle();
      expect(gauge.hasAttribute('data-result-zone')).toBe(false);
      expect(gauge.getAttribute('aria-valuetext')).toBe('12.0 tokens/s of 40.0');

      host.resultColor.set('primary');
      await settle();
      expect(gauge.getAttribute('data-result-color')).toBe('primary');
      host.resultColor.set(3);
      await settle();
      expect(gauge.getAttribute('data-result-color')).toBe('3');
    });

    it('colors the sweep, and the figure while the result shows, by tokens', () => {
      const rule = (selector: string) =>
        new RegExp(
          `${selector.replace(/[[\]().']/g, '\\$&')}\\s*\\{[^}]*--gauge-result-color: var\\(([^)]*)\\)`,
        );
      const token = (selector: string) => rule(selector).exec(css)?.[1];

      expect(token(":host([data-result-color='line'])")).toBe('--neat-line');
      expect(token(":host([data-result-color='line'][data-result-zone='warning'])")).toBe(
        '--neat-line-warning',
      );
      expect(token(":host([data-result-color='line'][data-result-zone='danger'])")).toBe(
        '--neat-line-danger',
      );
      expect(token(":host([data-result-color='primary'])")).toBe('--primary');
      for (const n of [1, 2, 3, 4, 5]) {
        expect(token(`:host([data-result-color='${n}'])`)).toBe(`--neat-series-${n}`);
      }
      // Light series 6 to 8 are below 3:1 on the page: no result color.
      for (const n of [6, 7, 8]) expect(css).not.toContain(`--neat-series-${n}`);
      expect(css).toMatch(/\.sweep\s*\{[^}]*stroke: var\(--gauge-result-color\)/);
      // The figure is large text; the label is small, so it stays muted, which reads at 4.5:1.
      expect(css).toMatch(
        /:host\(\[data-result-shown\]\) \.figure\s*\{[^}]*color: var\(--gauge-result-color\)/,
      );
      expect(css).toMatch(/\.result-label\s*\{[^}]*color: var\(--muted-foreground\)/);
      expect(css).not.toMatch(/result-label[^{]*\{[^}]*--gauge-result-color/);
    });

    it('draws its strokes at widths the closing motion can change: attributes, not CSS', async () => {
      const { gauge } = await measured();

      expect(css).not.toContain('stroke-width');
      for (const name of ['track', 'value', 'drain']) {
        expect(gauge.querySelector(`path.${name}`)?.getAttribute('stroke-width'), name).toBe('14');
      }
      expect(gauge.querySelector('path.sweep')).not.toBeNull();
      expect(css).toMatch(
        /\.track,\s*\.value,\s*\.drain,\s*\.sweep\s*\{[^}]*stroke-linecap: round/,
      );
    });

    it('stops its closing motion once destroyed mid-motion', async () => {
      stubReducedMotion(false);
      const destroy = vi.spyOn(FinishMotion.prototype, 'destroy');
      const { fixture, gauge, host, settle } = await measured();
      host.result.set(21.5);
      await settle();
      await vi.advanceTimersByTimeAsync(100);
      const paths = [...gauge.querySelectorAll('path')];
      const drawn = () => paths.map((path) => path.getAttribute('d'));
      const before = drawn();

      fixture.destroy();
      expect(destroy).toHaveBeenCalledTimes(1);
      // The motion was far from done, yet no frame draws any more.
      await vi.advanceTimersByTimeAsync(1000);
      expect(drawn()).toEqual(before);
    });
  });
});
