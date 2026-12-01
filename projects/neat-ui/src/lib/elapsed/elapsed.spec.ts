import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ELAPSED_CLOCK, NeatElapsed } from './elapsed';
import elapsedStyles from './elapsed.css' with { loader: 'text' };
import { contrastRatio } from '../theme/color';
import { spartanThemeTokens } from '../theme/spartan-theme';

/** A frame clock the spec steps by hand. */
function steppedClock() {
  let now = 5000;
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
    set(ms: number) {
      now = ms;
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

@Component({
  imports: [NeatElapsed],
  template: `<neat-elapsed
    [since]="since()"
    [value]="value()"
    [digits]="digits()"
    [showUnit]="showUnit()"
  />`,
})
class Host {
  readonly since = signal<number | null>(null);
  readonly value = signal<number | null>(null);
  readonly digits = signal(2);
  readonly showUnit = signal(true);
}

describe('NeatElapsed', () => {
  let clock: ReturnType<typeof steppedClock>;

  beforeEach(() => {
    clock = steppedClock();
    TestBed.configureTestingModule({ providers: [{ provide: ELAPSED_CLOCK, useValue: clock }] });
  });

  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = (fixture.nativeElement as HTMLElement).querySelector('neat-elapsed')!;
    return { fixture, host: fixture.componentInstance, element: element as HTMLElement };
  };

  it('shows – with neither since nor value', async () => {
    const { element } = await render();
    expect(element.textContent).toBe('–');
    expect(element.hasAttribute('data-counting')).toBe(false);
  });

  it('counts from since once a frame', async () => {
    const { fixture, host, element } = await render();
    host.since.set(clock.now());
    await fixture.whenStable();
    clock.set(host.since()! + 1234);
    clock.frame(0);
    expect(element.textContent).toBe('1.23 s');
    expect(element.hasAttribute('data-counting')).toBe(true);
  });

  it('shows value and stops counting', async () => {
    const { fixture, host, element } = await render();
    host.since.set(clock.now());
    await fixture.whenStable();
    host.value.set(0.618);
    await fixture.whenStable();
    expect(element.textContent).toBe('0.62 s');
    expect(element.hasAttribute('data-counting')).toBe(false);
    clock.frame(500);
    expect(element.textContent).toBe('0.62 s');
    expect(clock.pending()).toBe(false);
  });

  it('requests no frames while settled or empty', async () => {
    const { fixture, host } = await render();
    expect(clock.pending()).toBe(false);
    host.value.set(1);
    await fixture.whenStable();
    expect(clock.pending()).toBe(false);
  });

  it('cancels its frame when destroyed', async () => {
    const { fixture, host } = await render();
    host.since.set(clock.now());
    await fixture.whenStable();
    expect(clock.pending()).toBe(true);
    fixture.destroy();
    expect(clock.pending()).toBe(false);
  });

  it('requests no frame while the page is hidden and resumes when it shows again', async () => {
    const { fixture, host, element } = await render();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    host.since.set(clock.now());
    await fixture.whenStable();
    expect(clock.pending()).toBe(false);

    clock.set(host.since()! + 2000);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    clock.frame(0);
    expect(element.textContent).toBe('2.00 s');
    hidden.mockRestore();
  });

  it('digits sets the decimals', async () => {
    const { fixture, host, element } = await render();
    host.digits.set(1);
    host.value.set(0.618);
    await fixture.whenStable();
    expect(element.textContent).toBe('0.6 s');
  });

  it('counts a value that is not a finite number of at least 0 as none', async () => {
    const { fixture, host, element } = await render();
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, -0.12]) {
      host.value.set(value);
      await fixture.whenStable();
      expect(element.textContent, String(value)).toBe('–');
      expect(element.querySelector('.unit'), String(value)).toBeNull();
    }

    // As none, it leaves a running count counting.
    host.since.set(clock.now());
    host.value.set(Number.NaN);
    await fixture.whenStable();
    clock.set(host.since()! + 500);
    clock.frame(0);
    expect(element.textContent).toBe('0.50 s');
    expect(element.hasAttribute('data-counting')).toBe(true);
  });

  it('counts a since that is not a finite number as none', async () => {
    const { fixture, host, element } = await render();
    for (const since of [Number.NaN, Number.NEGATIVE_INFINITY]) {
      host.since.set(since);
      await fixture.whenStable();
      expect(element.textContent, String(since)).toBe('–');
      expect(element.hasAttribute('data-counting'), String(since)).toBe(false);
      expect(clock.pending(), String(since)).toBe(false);
    }
  });

  it('never counts below 0, for a since still ahead of the clock', async () => {
    const { fixture, host, element } = await render();
    host.since.set(clock.now() + 1000);
    await fixture.whenStable();
    expect(element.textContent).toBe('0.00 s');
  });

  it('leaves its unit out with showUnit false, for a chart card that draws the unit', async () => {
    const { fixture, host, element } = await render();
    host.showUnit.set(false);
    host.value.set(0.618);
    await fixture.whenStable();
    expect(element.textContent).toBe('0.62');
    expect(element.querySelector('.unit')).toBeNull();
  });

  it('is muted while it counts, in a color that reads at 4.5:1 on the page and a card', () => {
    expect(elapsedStyles).toMatch(
      /:host\(\[data-counting\]\)\s*\{\s*color: var\(--muted-foreground\);/,
    );
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of ['background', 'card']) {
        expect(
          contrastRatio(tokens['muted-foreground'], tokens[surface]),
          `${scheme}: --muted-foreground on --${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
