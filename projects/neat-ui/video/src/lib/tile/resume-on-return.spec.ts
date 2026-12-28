import { resumeOnReturn } from './resume-on-return';

/** A ResizeObserver that reports only when a test says so. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(target: Element): void {
    this.observed.push(target);
  }

  disconnect(): void {
    this.observed.length = 0;
    this.disconnected = true;
  }

  /** The browser's first observation of a rendered element with a size, as after it comes back. */
  report(width: number, height: number): void {
    if (this.observed.length === 0) return;
    const entry = { target: this.observed[0], contentRect: { width, height } };
    this.callback([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

/*
 * jsdom plays no media and does not pause an element removed from the document, so the specs
 * dispatch the `pause` event a browser fires then (Chromium and Firefox both fire it while the
 * element is still out of the document, a task or two after the removal). The removal and the
 * return are real DOM moves.
 */
describe('resumeOnReturn', () => {
  let parent: HTMLElement;
  let video: HTMLVideoElement;
  let play: ReturnType<typeof vi.fn<() => void>>;
  let stop: () => void;

  const observers = () => FakeResizeObserver.instances;

  function leave(): void {
    video.remove();
    video.dispatchEvent(new Event('pause'));
  }

  function comeBack(): void {
    parent.append(video);
  }

  beforeEach(() => {
    FakeResizeObserver.instances = [];
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    parent = document.createElement('div');
    document.body.append(parent);
    video = document.createElement('video');
    parent.append(video);
    play = vi.fn<() => void>();
    stop = resumeOnReturn(video, play);
  });

  afterEach(() => {
    stop();
    parent.remove();
    vi.unstubAllGlobals();
  });

  it('plays the video again once it is back in the document with a size', () => {
    leave();
    expect(play, 'not while it is out of the document').not.toHaveBeenCalled();
    expect(observers()).toHaveLength(1);
    expect(observers()[0].observed).toStrictEqual([video]);

    comeBack();
    observers()[0].report(640, 480);

    expect(play).toHaveBeenCalledOnce();
    expect(observers()[0].disconnected, 'the observer goes once it has done its work').toBe(true);
  });

  it('watches nothing while the video stays in the document', () => {
    expect(observers()).toHaveLength(0);
  });

  it('leaves a pause made while the video is in the document alone, as the user’s', () => {
    video.dispatchEvent(new Event('pause'));

    expect(observers()).toHaveLength(0);
    expect(play).not.toHaveBeenCalled();
  });

  it('makes one observer for several pauses while out of the document', () => {
    leave();
    video.dispatchEvent(new Event('pause'));

    expect(observers()).toHaveLength(1);
  });

  it('waits again after a second removal', () => {
    leave();
    comeBack();
    observers()[0].report(640, 480);
    leave();
    comeBack();
    observers()[1].report(640, 480);

    expect(play).toHaveBeenCalledTimes(2);
  });

  it('does not play on a report that comes while the video is still out of the document', () => {
    leave();
    observers()[0].report(0, 0);

    expect(play).not.toHaveBeenCalled();
    expect(observers()[0].disconnected).toBe(false);
  });

  it('plays nothing and watches nothing once stopped', () => {
    leave();
    stop();
    comeBack();

    expect(observers()[0].disconnected).toBe(true);
    video.remove();
    video.dispatchEvent(new Event('pause'));
    expect(observers(), 'the pause listener is gone').toHaveLength(1);
    expect(play).not.toHaveBeenCalled();
  });
});
