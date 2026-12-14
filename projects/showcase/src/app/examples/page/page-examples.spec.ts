import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NeatViewport } from '@sima-palette/ui';
import { App } from '../../app';
import { appConfig } from '../../app.config';

/** jsdom has no ResizeObserver; these specs check what the pages declare, not sizes. */
class NoopResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

describe('the page examples, each routed on a page of its own', () => {
  let fixture: ComponentFixture<App>;
  let router: Router;

  const root = (): HTMLElement => fixture.nativeElement;
  const content = (): HTMLElement => root().querySelector('neat-shell main.content') as HTMLElement;
  const open = async (path: string): Promise<void> => {
    await router.navigateByUrl(path);
    await fixture.whenStable();
  };
  const links = (): HTMLAnchorElement[] =>
    Array.from(content().querySelectorAll<HTMLAnchorElement>('neat-page nav[neatPageNav] a'));
  const openLink = (): (string | undefined)[] =>
    links()
      .filter((link) => link.getAttribute('aria-current') === 'page')
      .map((link) => link.textContent?.trim());

  function start(providers: unknown[] = []): void {
    TestBed.configureTestingModule({ providers: [...appConfig.providers, ...providers] });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(App);
  }

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', NoopResizeObserver);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    // jsdom has no Element.scrollTo, which neat-page calls to follow a fragment link.
    Element.prototype.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (Element.prototype as Partial<Element>).scrollTo;
  });

  it('link their views in a page nav, the open one marked', async () => {
    start();
    await open('/demo/page/overview');

    const nav = content().querySelector('neat-page nav[neatPageNav]');
    expect(nav?.getAttribute('aria-label')).toBe('Page example');
    expect(Array.from(nav?.querySelectorAll('h2') ?? [], (h) => h.textContent?.trim())).toEqual([
      'Views',
      'Details',
    ]);
    expect(links().map((link) => link.getAttribute('href'))).toEqual([
      '/demo/page/overview',
      '/demo/page/details',
      '/demo/page/details/network',
      '/demo/page/details/storage',
    ]);
    expect(openLink()).toEqual(['Overview']);
    expect(nav?.querySelector('input[type="search"]')?.getAttribute('aria-label')).toBe(
      'Filter views',
    );

    await open('/demo/page/details');
    expect(openLink()).toEqual(['Details']);

    await open('/demo/page/details/network');
    expect(openLink()).toEqual(['Network']);
    expect(content().querySelector('.showcase-section h2')?.textContent).toBe('Details');
  });

  it('put the page’s tool in the top bar, and keep its state in the page', async () => {
    start();
    await open('/demo/page/overview');
    const tool = (): HTMLButtonElement | null =>
      root().querySelector<HTMLButtonElement>('header [aria-label="Page tools"] button');
    const sections = (): number => content().querySelectorAll('section h3').length;

    expect(content().querySelector('button')).toBeNull();
    expect(tool()?.textContent?.trim()).toBe('Fewer sections');
    expect(sections()).toBe(20);

    tool()!.click();
    await fixture.whenStable();

    expect(tool()?.textContent?.trim()).toBe('More sections');
    expect(sections()).toBe(3);
  });

  it('say whether the screen is narrow, as the kit’s viewport does', async () => {
    const narrow = signal(false);
    start([{ provide: NeatViewport, useValue: { narrow } }]);
    await open('/demo/page/overview');
    const line = (): string | undefined =>
      content().querySelector('.showcase-muted')?.textContent?.trim();

    expect(line()).toBe('The screen is wide.');

    narrow.set(true);
    await fixture.whenStable();

    expect(line()).toBe('The screen is narrow, below 48rem.');
  });

  it('reach the edges with no inset and nothing to scroll in the full-bleed example', async () => {
    start();
    await open('/demo/page/full-bleed');

    const body = content().querySelector('neat-page .body') as HTMLElement;
    expect(body.dataset['padding']).toBe('none');
    expect(body.dataset['scroll']).toBe('none');
    expect(content().querySelectorAll('.tile')).toHaveLength(6);
  });

  it('follow the contents and the links back to them as navigations within the example’s route', async () => {
    start();
    await open('/demo/page/links-to-sections');
    const link = (text: string) =>
      Array.from(content().querySelectorAll('a')).find(
        (a) => a.textContent?.trim() === text,
      ) as HTMLAnchorElement;

    expect(link('Run').getAttribute('href')).toBe('#run');
    expect(content().querySelector('h2#run')).not.toBeNull();

    link('Run').click();
    await fixture.whenStable();
    expect(router.url).toBe('/demo/page/links-to-sections#run');

    link('Back to the contents').click();
    await fixture.whenStable();
    expect(router.url).toBe('/demo/page/links-to-sections#contents');
  });
});
