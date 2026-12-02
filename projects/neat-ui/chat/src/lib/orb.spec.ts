import { TestBed } from '@angular/core/testing';
import { ɵELAPSED_CLOCK } from '@sima-palette/ui';
import { steppedFrames } from './chat.testing';
import { NeatChatOrb } from './orb';
import orbStyles from './orb.css' with { loader: 'text' };

describe('NeatChatOrb', () => {
  let clock: ReturnType<typeof steppedFrames>;

  beforeEach(() => {
    clock = steppedFrames();
    TestBed.configureTestingModule({
      providers: [{ provide: ɵELAPSED_CLOCK, useValue: clock }],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(NeatChatOrb);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  it('counts from its creation in hundredths', () => {
    const { element } = render();
    const figure = () => element.querySelector('neat-elapsed')!.textContent;
    expect(figure()).toBe('0.00 s');
    clock.frame(420);
    expect(figure()).toBe('0.42 s');
    expect(element.querySelector('.clock')!.textContent).toContain('to the first word');
  });

  it('stops its frames when destroyed', () => {
    const { fixture } = render();
    expect(clock.pending()).toBe(true);
    fixture.destroy();
    expect(clock.pending()).toBe(false);
  });

  it('the orb and clock are hidden from assistive technology', () => {
    const { element } = render();
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelector('.orb')).not.toBeNull();
  });

  it('leaves the figure its own look: muted while it counts, as every elapsed figure is', () => {
    const { element } = render();
    expect(element.querySelector('neat-elapsed')!.hasAttribute('data-counting')).toBe(true);
    // Nothing in the orb's sheet reaches into the figure or sets the clock's figure a color.
    expect(orbStyles).not.toMatch(/neat-elapsed/);
    expect(orbStyles).not.toMatch(/\.figure\s*\{[^}]*\bcolor:/);
  });
});
