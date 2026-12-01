import { TestBed } from '@angular/core/testing';
import { ɵELAPSED_CLOCK } from '@sima/neat-ui';
import { CHAT_CLOCK } from './chat-clock';
import { steppedFrames } from './chat.testing';
import { NeatChatOrb } from './orb';

describe('NeatChatOrb', () => {
  let clock: ReturnType<typeof steppedFrames>;

  beforeEach(() => {
    clock = steppedFrames();
    TestBed.configureTestingModule({
      providers: [
        { provide: CHAT_CLOCK, useValue: clock },
        { provide: ɵELAPSED_CLOCK, useValue: clock },
      ],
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
});
