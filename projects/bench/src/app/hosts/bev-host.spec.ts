import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NeatBev } from '@sima-palette/ui/bev';
import { By } from '@angular/platform-browser';
import { NO_FRAMES } from '../measure/frame-measurement';
import { BEV_MEASURE_MS, BEV_WARMUP_MS, BevHost, loadSize } from './bev-host';

describe('BevHost', () => {
  it('feeds the view the load at 20 Hz', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(() => ({ observe: vi.fn(), disconnect: vi.fn() })),
    );
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(BevHost);
    fixture.detectChanges();
    TestBed.tick();
    const view = fixture.debugElement.query(By.directive(NeatBev)).componentInstance as NeatBev;
    const first = view.frame();
    expect(first?.objects).toHaveLength(100);
    vi.advanceTimersByTime(50);
    fixture.detectChanges();
    expect(view.frame()).not.toBe(first);
    fixture.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("takes the load's size from the query, the budget's where it says none or nonsense", () => {
    const query = (values: Record<string, string>) => ({
      get: (name: string) => values[name] ?? null,
    });
    expect(loadSize(query({}))).toEqual({ objects: 100, points: 30_000 });
    expect(loadSize(query({ points: '0', objects: '400' }))).toEqual({ objects: 400, points: 0 });
    expect(loadSize(query({ points: '-1', objects: 'many' }))).toEqual({
      objects: 100,
      points: 30_000,
    });
  });

  it('says so when too few frames come to measure by', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(() => ({ observe: vi.fn(), disconnect: vi.fn() })),
    );
    // Frames that never come, as in a browser without a display.
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(BevHost);
    fixture.detectChanges();
    TestBed.tick();
    vi.advanceTimersByTime(BEV_WARMUP_MS + BEV_MEASURE_MS);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.bev-result')?.textContent).toBe(
      NO_FRAMES,
    );
    expect(window.benchBev).toBeUndefined();
    fixture.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('warms up for two seconds and measures for ten', () => {
    expect([BEV_WARMUP_MS, BEV_MEASURE_MS]).toEqual([2000, 10_000]);
  });
});
