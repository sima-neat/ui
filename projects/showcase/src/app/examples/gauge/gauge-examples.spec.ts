import { TestBed } from '@angular/core/testing';
import { NeatGauge } from '@sima-palette/ui/gauge';
import { ReplySpeed } from './1-reply-speed.example';
import { WithZones } from './2-with-zones.example';
import { Measurement } from './3-measurement.example';
import { REPLY_SPEEDS } from './data';
import { MEASURED_AVERAGE, MEASURED_SPEEDS, READING_MS } from './measurement-data';

/** An element's accessible name from its content: its text less what assistive technology skips. */
function nameOf(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent?.trim() ?? '';
}

describe('the gauge examples', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the reply speed in a chart card and takes a new reading each second', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const fixture = TestBed.createComponent(ReplySpeed);
    await fixture.whenStable();
    const gauge: HTMLElement = fixture.nativeElement.querySelector('neat-chart-card neat-gauge');

    expect(gauge.getAttribute('aria-valuetext')).toBe(`${REPLY_SPEEDS[0]} tokens/s of 60`);
    vi.advanceTimersByTime(1000);
    await fixture.whenStable();
    expect(gauge.getAttribute('aria-valuenow')).toBe(String(REPLY_SPEEDS[1]));
    fixture.destroy();
  });

  it('shows three temperatures, below the zones, in warning and in danger', async () => {
    const fixture = TestBed.createComponent(WithZones);
    await fixture.whenStable();
    const gauges = [...(fixture.nativeElement as HTMLElement).querySelectorAll('neat-gauge')];

    expect(gauges.map((gauge) => gauge.getAttribute('aria-valuetext'))).toEqual([
      '62 °C of 110',
      '91 °C of 110, warning',
      '104 °C of 110, danger',
    ]);
    expect(gauges.map((gauge) => gauge.querySelector('.label')?.textContent?.trim())).toEqual([
      'A65 temperature',
      'EV74 temperature',
      'MLA temperature',
    ]);
  });

  it('measures for a while, then shows the average as its result, and measures again', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const fixture = TestBed.createComponent(Measurement);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const gauge = host.querySelector('neat-gauge')!;
    const measuring = `${MEASURED_SPEEDS[0].toFixed(1)} tokens/s of 40.0`;

    expect(gauge.getAttribute('aria-valuetext')).toBe(measuring);
    vi.advanceTimersByTime(READING_MS);
    await fixture.whenStable();
    expect(gauge.getAttribute('aria-valuenow')).toBe(String(MEASURED_SPEEDS[1]));

    vi.advanceTimersByTime(MEASURED_SPEEDS.length * READING_MS);
    await fixture.whenStable();
    expect(gauge.getAttribute('aria-valuetext')).toBe(
      `${MEASURED_AVERAGE.toFixed(1)} tokens/s avg. of 40.0`,
    );

    const again = [...host.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Measure again',
    );
    again!.click();
    await fixture.whenStable();
    expect(gauge.getAttribute('aria-valuetext')).toBe(measuring);
    fixture.destroy();
  });

  it('closes the result with the motion the reader picks, thin-lap first', async () => {
    const fixture = TestBed.createComponent(Measurement);
    await fixture.whenStable();
    const gauge = fixture.debugElement.query((el) => el.componentInstance instanceof NeatGauge)
      .componentInstance as NeatGauge;
    const radios = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]'),
    ];

    expect(gauge.finish()).toBe('thin-lap');
    expect(radios.map(nameOf)).toEqual(['Settle', 'Thin', 'Lap', 'Thin lap']);
    radios[2].click();
    await fixture.whenStable();
    expect(gauge.finish()).toBe('lap');
    fixture.destroy();
  });
});
