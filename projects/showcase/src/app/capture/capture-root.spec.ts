import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { capturePath, placedTopics } from '../docs/docs-routes';
import { GROUPS } from '../docs/topics';
import { CaptureRoot } from './capture-root';
import { captureConfig } from './capture.config';

/** jsdom has no ResizeObserver; the examples' sizes are not what these specs check. */
class NoopResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}

/** Each generated topic, which has examples. */
const topics = GROUPS.flatMap(placedTopics).flatMap(({ topic }) =>
  topic.load ? [{ id: topic.id, load: topic.load }] : [],
);

describe('the capture app', () => {
  let fixture: ComponentFixture<CaptureRoot>;
  let router: Router;
  const root = (): HTMLElement => fixture.nativeElement;

  async function navigate(path: string): Promise<void> {
    await router.navigateByUrl(path);
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', NoopResizeObserver);
    // jsdom has no canvas, and says so on the console; charts and the video tile draw on one.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({ providers: captureConfig.providers });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(CaptureRoot);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('shows an example alone at the pictures’ width, with no shell, and one toast host', async () => {
    await navigate('/capture/button/variants');

    expect(root().querySelector('neat-shell')).toBeNull();
    const area = root().querySelector('app-capture-page > app-live-area') as HTMLElement;
    expect(area.getAttribute('data-width')).toBe('picture');
    expect(area.querySelector('button[neatButton]')).not.toBeNull();
    expect(root().querySelectorAll('neat-toast-host')).toHaveLength(1);
    expect(document.title).toBe('neat-ui showcase · Variants');
  });

  it('has no route but the capture routes', async () => {
    await expect(router.navigateByUrl('/getting-started')).rejects.toThrow(/Cannot match/);
    // A page example is a page in the shell, so it has no capture route.
    await expect(router.navigateByUrl('/capture/page/details')).rejects.toThrow(/Cannot match/);
  });

  // The smoke test: every example its card renders also renders alone on its capture route, as
  // the docs' pictures take it.
  it.each(topics.map(({ id, load }) => [id, load] as const))(
    'renders each example of %s alone on its capture route',
    async (topic, load) => {
      const examples = (await load()).examples.filter(
        (example) => example.component && !example.page,
      );
      for (const example of examples) {
        await navigate(capturePath(topic, example.id));

        expect(
          root().querySelector('app-capture-page > app-live-area')?.childElementCount,
          `${example.id} did not render on its capture route`,
        ).toBeGreaterThan(0);
      }
    },
  );
});
