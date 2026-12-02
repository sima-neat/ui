import { TestBed } from '@angular/core/testing';
import { EdgeColors } from './1-edge-colors.example';

/** jsdom has no ResizeObserver; this spec checks what the example draws, not sizes. */
class NoopResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

describe('the legend examples', () => {
  beforeEach(() => vi.stubGlobal('ResizeObserver', NoopResizeObserver));
  afterEach(() => vi.unstubAllGlobals());

  it('key the diagram in its own legend, a swatch or a line sample before each label', async () => {
    const fixture = TestBed.createComponent(EdgeColors);
    await fixture.whenStable();
    const diagram = (fixture.nativeElement as HTMLElement).querySelector('neat-diagram')!;
    const list = diagram.querySelector('.legend ul[aria-label="Legend"]')!;
    const items = Array.from(list.querySelectorAll('li'));

    expect(items.map((li) => li.textContent?.trim())).toEqual([
      'image',
      'results',
      'on request',
      'not run here',
      'control',
    ]);
    // A series without a line is a swatch; any other entry is a sample of its line.
    expect(items.map((li) => li.querySelector('neat-series-swatch') !== null)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(items.map((li) => li.querySelector('.sample')?.getAttribute('data-line'))).toEqual([
      undefined,
      undefined,
      'dashed',
      'ghost',
      'solid',
    ]);
    // Each line the legend names is one the drawing draws.
    const lines = Array.from(diagram.querySelectorAll('g.edge'), (g) =>
      g.getAttribute('data-line'),
    );
    expect(new Set(lines)).toEqual(new Set(['solid', 'dashed', 'ghost']));
  });
});
