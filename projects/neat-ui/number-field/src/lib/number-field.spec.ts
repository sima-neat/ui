import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
  contrastRatio,
  type NeatColorScheme,
  type NeatFieldWidth,
  ɵINPUT_CLASSES as INPUT_CLASSES,
} from '@sima-palette/ui';
import helmAddon from '../../../src/lib/ui/input-group/src/lib/hlm-input-group-addon.ts?source' with {
  loader: 'text',
};
import helmInput from '../../../src/lib/ui/input-group/src/lib/hlm-input-group-input.ts?source' with {
  loader: 'text',
};
import helmText from '../../../src/lib/ui/input-group/src/lib/hlm-input-group-text.ts?source' with {
  loader: 'text',
};
import helmGroup from '../../../src/lib/ui/input-group/src/lib/hlm-input-group.ts?source' with {
  loader: 'text',
};
import { MIN_NON_TEXT_CONTRAST } from '../../../src/lib/theme/contrast-rules';
import { spartanThemeTokens } from '../../../src/lib/theme/spartan-theme';
import { stateColor } from '../../../src/lib/theme/state-colors';
import {
  classSet,
  helmCvaBase,
  helmCvaVariant,
  helmHostClasses,
  takenFromHelm,
} from '../../../src/lib/typography/helm-classes.testing';
import { INPUT_GROUP_HELM_CLASSES, NeatNumberField } from './number-field';

const SCHEMES: NeatColorScheme[] = ['light', 'dark'];
const SURFACES = ['background', 'card'] as const;
/** The input inside the group has the focus; the group draws its focus look then. */
const CONTROL_FOCUSED = 'has-[[data-slot=input-group-control]:focus-visible]';
/** What the variants on the frame's color classes mean for the states modeled here. */
const FRAME_VOCABULARY = {
  dark: 'dark',
  [CONTROL_FOCUSED]: 'focus',
  'has-[[data-slot][data-matches-spartan-invalid=true]]': false,
  'in-data-[slot=combobox-content]': false,
  'focus-within': 'focus',
};

@Component({
  imports: [NeatNumberField],
  template: `
    <neat-number-field
      label="Page"
      [value]="value()"
      [accept]="accept()"
      [width]="width()"
      (commit)="commits.push($event)"
    >
      <span neatNumberFieldSuffix>of 9</span>
    </neat-number-field>
  `,
})
class FieldHost {
  readonly value = signal(3);
  readonly width = signal<NeatFieldWidth>('fill');
  readonly accept = signal<(n: number) => boolean>(() => true);
  readonly commits: number[] = [];
}

@Component({
  imports: [NeatNumberField],
  template: `<neat-number-field label="Draw on channel" [value]="2" />`,
})
class PlainHost {}

@Component({
  imports: [NeatNumberField],
  template: `
    <neat-number-field
      label="Frames per second"
      [value]="value()"
      [step]="step()"
      [min]="min()"
      [max]="max()"
      [unit]="unit()"
      [width]="width()"
      [showLabel]="showLabel()"
      [disabled]="disabled()"
      [accept]="accept()"
      (commit)="commits.push($event)"
    />
  `,
})
class StepsHost {
  readonly value = signal<number | null>(16);
  readonly step = signal<number | null>(5);
  readonly min = signal<number | null>(1);
  readonly max = signal<number | null>(null);
  readonly unit = signal('');
  readonly width = signal<NeatFieldWidth>('fill');
  readonly showLabel = signal(true);
  readonly disabled = signal(false);
  readonly accept = signal<(n: number) => boolean>(() => true);
  readonly commits: number[] = [];
}

async function render(setup: (host: FieldHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(FieldHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const input = root.querySelector('input') as HTMLInputElement;
  return { fixture, host: fixture.componentInstance, root, input };
}

async function renderSteps(setup: (host: StepsHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(StepsHost);
  setup(fixture.componentInstance);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const input = root.querySelector('input') as HTMLInputElement;
  const box = input.parentElement as HTMLElement;
  const [decrease, increase] = Array.from(root.querySelectorAll('button'));
  const field = root.querySelector('neat-number-field') as HTMLElement;
  return { fixture, host: fixture.componentInstance, root, field, input, box, decrease, increase };
}

/** The user types `text` into the field. */
function type(input: HTMLInputElement, text: string): void {
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
const enter = (input: HTMLInputElement) =>
  input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
const blur = (input: HTMLInputElement) => input.dispatchEvent(new FocusEvent('blur'));
/** Presses `key` in the input; returns the event, to read whether its default was prevented. */
function press(input: HTMLInputElement, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  input.dispatchEvent(event);
  return event;
}

describe('NeatNumberField', () => {
  it('names its input by its label and shows the value', async () => {
    const { input } = await render();

    expect(input.getAttribute('aria-label')).toBe('Page');
    // Its label points at it, so a click on the label text focuses the field.
    expect(input.labels?.length).toBe(1);
    expect(input.value).toBe('3');
  });

  it('shows the label before the input and projects the suffix after it', async () => {
    const { root } = await render();

    const label = root.querySelector('label') as HTMLElement;
    const input = root.querySelector('input') as HTMLElement;
    const suffix = root.querySelector('[neatNumberFieldSuffix]') as HTMLElement;
    expect(label.textContent?.trim()).toBe('Page');
    expect(suffix.textContent).toBe('of 9');
    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(label, input)).toBe(true);
    expect(follows(input, suffix)).toBe(true);
  });

  it('has no suffix slot content to show when none is given', async () => {
    const fixture = TestBed.createComponent(PlainHost);
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent.trim()).toBe('Draw on channel');
  });

  it('is a small numeric kit input', async () => {
    const { input } = await render();

    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.dataset['slot']).toBe('input');
    expect(input.classList).toContain('h-8');
    // The kit's small text field, class for class, as `neatInput` draws it.
    expect([...input.classList].sort()).toEqual(INPUT_CLASSES.small.split(' ').sort());
  });

  it('commits an accepted whole number on Enter', async () => {
    const { input, host } = await render();

    type(input, '7');
    enter(input);

    expect(host.commits).toEqual([7]);
  });

  it('commits an accepted whole number on blur', async () => {
    const { input, host } = await render();

    type(input, ' 5 ');
    blur(input);

    expect(host.commits).toEqual([5]);
  });

  it('commits a number equal to the current value, so the owner can pin a choice it already shows', async () => {
    const { input, host } = await render();

    type(input, '3');
    enter(input);

    expect(host.commits).toEqual([3]);
  });

  it('commits once for Enter followed by the blur that comes with leaving the field', async () => {
    const { input, host } = await render();

    type(input, '4');
    enter(input);
    blur(input);

    expect(host.commits).toEqual([4]);
  });

  it('shows the number as the owner will read it', async () => {
    const { input } = await render();

    type(input, '007');
    enter(input);

    expect(input.value).toBe('7');
  });

  it.each(['4x', '', '   ', '-1', '1.5', '1e3', '99999999999999999999'])(
    'puts the value back for %j and commits nothing',
    async (text) => {
      const { input, host } = await render();

      type(input, text);
      enter(input);
      expect(input.value).toBe('3');

      type(input, text);
      blur(input);
      expect(input.value).toBe('3');

      expect(host.commits).toEqual([]);
    },
  );

  it('puts the value back for a number accept() refuses, and passes accept the number', async () => {
    const asked: number[] = [];
    const { input, host } = await render((h) =>
      h.accept.set((n) => {
        asked.push(n);
        return n >= 1 && n <= 9;
      }),
    );

    type(input, '12');
    enter(input);
    expect(input.value).toBe('3');
    type(input, '0');
    blur(input);
    expect(input.value).toBe('3');
    type(input, '9');
    enter(input);

    // Asked while typed too, to mark a refused number invalid; only ever with the typed number.
    expect([...new Set(asked)]).toEqual([12, 0, 9]);
    expect(host.commits).toEqual([9]);
  });

  it('does not commit on blur when nothing was typed, so tabbing through pins nothing', async () => {
    const { input, host } = await render();

    blur(input);

    expect(host.commits).toEqual([]);
  });

  it('commits the shown value on Enter without typing', async () => {
    const { input, host } = await render();

    enter(input);

    expect(host.commits).toEqual([3]);
  });

  it('follows the value, dropping what was typed but not committed', async () => {
    const { fixture, host, input } = await render();

    type(input, '8');
    host.value.set(5);
    await fixture.whenStable();
    expect(input.value).toBe('5');
    blur(input);

    expect(host.commits).toEqual([]);
  });

  it('NeatNumberField.focus() focuses and selects the input', async () => {
    const { fixture, input } = await render();
    const field = fixture.debugElement.query(By.directive(NeatNumberField))
      .componentInstance as NeatNumberField;

    field.focus();

    expect(document.activeElement).toBe(input);
    // All of it, so the number the user types replaces the one shown.
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]);
  });

  it('without step has no buttons and no spinbutton role, the input drawing its own box', async () => {
    const { root, input } = await render();

    expect(root.querySelectorAll('button').length).toBe(0);
    expect(input.getAttribute('role')).toBeNull();
    expect(input.getAttribute('aria-valuenow')).toBeNull();
    expect(input.hasAttribute('placeholder')).toBe(false);
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect((input.parentElement as HTMLElement).hasAttribute('data-framed')).toBe(false);
  });

  it('NeatNumberField.reset() shows value again after the owner refused a commit', async () => {
    const { fixture, input, host } = await renderSteps((h) => h.value.set(30));
    const field = fixture.debugElement.query(By.directive(NeatNumberField))
      .componentInstance as NeatNumberField;

    // The owner refuses 500 and keeps 30: value does not change, so the field shows 500.
    type(input, '500');
    enter(input);
    await fixture.whenStable();
    expect(host.commits).toEqual([500]);
    expect(input.value).toBe('500');

    field.reset();
    await fixture.whenStable();

    expect(input.value).toBe('30');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('NeatNumberField.reset() drops a draft and its aria-invalid', async () => {
    const { fixture, input, host } = await renderSteps((h) => h.value.set(30));
    const field = fixture.debugElement.query(By.directive(NeatNumberField))
      .componentInstance as NeatNumberField;

    type(input, '0');
    await fixture.whenStable();
    expect(input.getAttribute('aria-invalid')).toBe('true');

    field.reset();
    await fixture.whenStable();
    blur(input);

    expect(input.value).toBe('30');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    // Nothing typed any more, so leaving the field commits nothing.
    expect(host.commits).toEqual([]);
  });

  describe('with steps', () => {
    it('puts − first and + last in the box, pointer-only and named after the label', async () => {
      const { box, input, decrease, increase } = await renderSteps();

      expect(box.hasAttribute('data-framed')).toBe(true);
      // Each in an addon of the group: − in the first, + in the last.
      expect(box.firstElementChild?.firstElementChild).toBe(decrease);
      expect(box.lastElementChild?.firstElementChild).toBe(increase);
      expect(
        decrease.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      for (const button of [decrease, increase]) {
        expect(button.type).toBe('button');
        expect(button.getAttribute('tabindex')).toBe('-1');
        expect(button.querySelector('neat-icon')).not.toBeNull();
      }
      expect(decrease.getAttribute('aria-label')).toBe('Decrease Frames per second');
      expect(increase.getAttribute('aria-label')).toBe('Increase Frames per second');
    });

    it('labels the input alone: the label holds its text, the box with the steps sits beside it', async () => {
      const { root, input, decrease } = await renderSteps();

      const label = root.querySelector('label') as HTMLLabelElement;
      expect(label.children.length).toBe(0);
      expect(label.textContent?.trim()).toBe('Frames per second');
      expect(label.control).toBe(input);
      expect(input.labels?.length).toBe(1);
      expect(decrease.labels?.length ?? 0).toBe(0);
    });

    it('draws the field’s look on the box, and none on the input inside it', async () => {
      const { box, input } = await renderSteps();

      for (const name of [
        'border',
        'border-input',
        'rounded-md',
        'h-8',
        `${CONTROL_FOCUSED}:ring-3`,
      ])
        expect(box.classList, name).toContain(name);
      for (const name of ['border', 'rounded-md', 'h-8', 'shadow-xs'])
        expect(input.classList, name).not.toContain(name);
      expect(box.classList).toContain('box');
    });

    it('makes the input a spinbutton with its value, bounds and value text', async () => {
      const { input } = await renderSteps((h) => h.unit.set('fps'));

      expect(input.getAttribute('role')).toBe('spinbutton');
      expect(input.getAttribute('aria-valuenow')).toBe('16');
      expect(input.getAttribute('aria-valuemin')).toBe('1');
      expect(input.hasAttribute('aria-valuemax')).toBe(false);
      expect(input.getAttribute('aria-valuetext')).toBe('16 fps');
    });

    it('names the value bound by max', async () => {
      const { input } = await renderSteps((h) => h.max.set(30));

      expect(input.getAttribute('aria-valuemax')).toBe('30');
    });

    it('+ commits the value plus the step, and the field shows it', async () => {
      const { input, increase, host } = await renderSteps();

      increase.click();

      expect(host.commits).toEqual([21]);
      expect(input.value).toBe('21');
    });

    it('− is held to min: on 3 it commits 1', async () => {
      const { decrease, host } = await renderSteps((h) => h.value.set(3));

      decrease.click();

      expect(host.commits).toEqual([1]);
    });

    it('− at min is aria-disabled, not disabled, and commits nothing', async () => {
      const { decrease, increase, host } = await renderSteps((h) => h.value.set(1));

      expect(decrease.getAttribute('aria-disabled')).toBe('true');
      expect(decrease.disabled).toBe(false);
      expect(increase.getAttribute('aria-disabled')).toBeNull();
      decrease.click();

      expect(host.commits).toEqual([]);
    });

    it('+ is held to max: on 28 it commits 30, and on 30 it is disabled', async () => {
      const { fixture, increase, host } = await renderSteps((h) => {
        h.max.set(30);
        h.value.set(28);
      });

      increase.click();
      expect(host.commits).toEqual([30]);

      host.value.set(30);
      await fixture.whenStable();
      expect(increase.getAttribute('aria-disabled')).toBe('true');
      increase.click();
      expect(host.commits).toEqual([30]);
    });

    it('steps from a typed number, whose bound it follows: value 1, min 1, "40" typed, − commits 35', async () => {
      const { fixture, input, decrease, host } = await renderSteps((h) => h.value.set(1));
      expect(decrease.getAttribute('aria-disabled')).toBe('true');

      type(input, '40');
      await fixture.whenStable();
      expect(decrease.getAttribute('aria-disabled')).toBeNull();
      decrease.click();

      expect(host.commits).toEqual([35]);
    });

    it('ArrowDown steps from a typed number though value is at min', async () => {
      const { input, host } = await renderSteps((h) => h.value.set(1));

      type(input, '40');
      press(input, 'ArrowDown');

      expect(host.commits).toEqual([35]);
    });

    it('+ is off once the typed number is at max, though value is below it', async () => {
      const { fixture, input, increase, host } = await renderSteps((h) => h.max.set(30));
      expect(increase.getAttribute('aria-disabled')).toBeNull();

      type(input, '30');
      await fixture.whenStable();
      expect(increase.getAttribute('aria-disabled')).toBe('true');
      increase.click();
      press(input, 'ArrowUp');

      expect(host.commits).toEqual([]);
    });

    it('takes no step accept() refuses', async () => {
      const { increase, host } = await renderSteps((h) => h.accept.set((n) => n % 2 === 0));

      increase.click();

      expect(host.commits).toEqual([]);
    });

    it('keeps the focus where it is on a press of a button', async () => {
      const { increase } = await renderSteps();
      const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

      increase.dispatchEvent(down);

      expect(down.defaultPrevented).toBe(true);
    });

    it('ArrowUp and ArrowDown step and commit as the buttons do, without moving the caret', async () => {
      const { fixture, input, host } = await renderSteps();

      const up = press(input, 'ArrowUp');
      expect(up.defaultPrevented).toBe(true);
      expect(host.commits).toEqual([21]);

      host.value.set(21);
      await fixture.whenStable();
      const down = press(input, 'ArrowDown');
      expect(down.defaultPrevented).toBe(true);
      expect(host.commits).toEqual([21, 16]);
    });

    it('the arrow keys step from what was typed when it is whole digits, else from the value', async () => {
      const { input, host } = await renderSteps();

      type(input, '40');
      press(input, 'ArrowUp');
      expect(host.commits).toEqual([45]);

      type(input, 'abc');
      press(input, 'ArrowDown');
      expect(host.commits).toEqual([45, 11]);
    });

    it('the arrow keys do nothing at the bounds, as the buttons', async () => {
      const { fixture, input, host } = await renderSteps((h) => h.value.set(1));

      press(input, 'ArrowDown');
      expect(host.commits).toEqual([]);

      host.max.set(30);
      host.value.set(30);
      await fixture.whenStable();
      press(input, 'ArrowUp');
      expect(host.commits).toEqual([]);
    });

    it.each([
      { side: 'above max', value: 40, off: '+', key: 'ArrowUp', back: 30 },
      { side: 'below min', value: 0, off: '−', key: 'ArrowDown', back: 5 },
    ])(
      'with value $side, $off is off and the other step commits a number within the bounds',
      async ({ value, off, key, back }) => {
        const { input, decrease, increase, host } = await renderSteps((h) => {
          h.max.set(30);
          h.value.set(value);
        });
        const [stalled, open] = off === '+' ? [increase, decrease] : [decrease, increase];

        expect(stalled.getAttribute('aria-disabled')).toBe('true');
        expect(open.getAttribute('aria-disabled')).toBeNull();
        stalled.click();
        press(input, key);
        expect(host.commits).toEqual([]);
        expect(input.value).toBe(String(value));

        open.click();
        expect(host.commits).toEqual([back]);
      },
    );

    it.each([
      ['0', 'below min'],
      ['abc', 'not a number'],
      ['7', 'refused by accept'],
    ])(
      'marks %j (%s) aria-invalid while typed; Enter puts the value back and clears it',
      async (text) => {
        const { fixture, input, host } = await renderSteps((h) => h.accept.set((n) => n !== 7));

        type(input, text);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe('true');

        enter(input);
        await fixture.whenStable();
        expect(input.value).toBe('16');
        expect(input.getAttribute('aria-invalid')).toBeNull();
        expect(host.commits).toEqual([]);
      },
    );

    it('leaving a field typed invalid puts the value back and clears aria-invalid', async () => {
      const { fixture, input, host } = await renderSteps();

      type(input, '0');
      await fixture.whenStable();
      blur(input);
      await fixture.whenStable();

      expect(input.value).toBe('16');
      expect(input.getAttribute('aria-invalid')).toBeNull();
      expect(host.commits).toEqual([]);
    });

    it('does not mark a number it will take, nor an emptied field', async () => {
      const { fixture, input } = await renderSteps();

      type(input, '25');
      await fixture.whenStable();
      expect(input.getAttribute('aria-invalid')).toBeNull();

      type(input, '');
      await fixture.whenStable();
      expect(input.getAttribute('aria-invalid')).toBeNull();
    });

    it('puts back a typed number above max', async () => {
      const { input, host } = await renderSteps((h) => h.max.set(30));

      type(input, '31');
      enter(input);

      expect(input.value).toBe('16');
      expect(host.commits).toEqual([]);
    });

    describe('without a value', () => {
      it('shows the empty field with "–", no value now and both steps disabled', async () => {
        const { input, decrease, increase } = await renderSteps((h) => {
          h.value.set(null);
          h.unit.set('fps');
        });

        expect(input.value).toBe('');
        expect(input.placeholder).toBe('–');
        expect(input.hasAttribute('aria-valuenow')).toBe(false);
        expect(input.hasAttribute('aria-valuetext')).toBe(false);
        expect(decrease.getAttribute('aria-disabled')).toBe('true');
        expect(increase.getAttribute('aria-disabled')).toBe('true');
      });

      it('steps nothing by button or arrow key', async () => {
        const { input, decrease, increase, host } = await renderSteps((h) => h.value.set(null));

        decrease.click();
        increase.click();
        press(input, 'ArrowUp');
        press(input, 'ArrowDown');

        expect(host.commits).toEqual([]);
      });

      it('steps from a typed number', async () => {
        const { fixture, input, increase, host } = await renderSteps((h) => h.value.set(null));

        type(input, '12');
        await fixture.whenStable();
        increase.click();

        expect(host.commits).toEqual([17]);
      });

      it('still commits a typed number on Enter', async () => {
        const { input, host } = await renderSteps((h) => h.value.set(null));

        type(input, '12');
        enter(input);

        expect(host.commits).toEqual([12]);
      });

      it('puts the empty field back for what it will not take', async () => {
        const { input, host } = await renderSteps((h) => h.value.set(null));

        type(input, 'abc');
        enter(input);

        expect(input.value).toBe('');
        expect(host.commits).toEqual([]);
      });
    });

    it('disabled turns off the input and both buttons, and nothing commits', async () => {
      const { input, decrease, increase, host } = await renderSteps((h) => h.disabled.set(true));

      expect(input.disabled).toBe(true);
      expect(decrease.disabled).toBe(true);
      expect(increase.disabled).toBe(true);
      decrease.click();
      increase.click();

      expect(host.commits).toEqual([]);
    });

    it('a disabled field marks its buttons disabled only, so they are not dimmed twice', async () => {
      const { decrease, increase } = await renderSteps((h) => h.disabled.set(true));

      for (const button of [decrease, increase]) {
        expect(button.disabled).toBe(true);
        expect(button.hasAttribute('aria-disabled')).toBe(false);
      }
    });

    it('a number typed above max steps from value: + commits value plus a step, held to max', async () => {
      const { fixture, input, increase, decrease, host } = await renderSteps((h) => {
        h.max.set(30);
        h.value.set(16);
      });

      type(input, '500');
      await fixture.whenStable();
      increase.click();
      expect(host.commits).toEqual([21]);

      type(input, '500');
      await fixture.whenStable();
      decrease.click();
      expect(host.commits).toEqual([21, 11]);
    });

    it('a number typed below min steps from value: − commits value minus a step, held to min', async () => {
      const { fixture, input, decrease, host } = await renderSteps((h) => h.value.set(4));

      type(input, '0');
      await fixture.whenStable();
      decrease.click();

      expect(host.commits).toEqual([1]);
    });

    it('a press on the unit or the box focuses the input; a press on a step button does not', async () => {
      const { fixture, root, box, input, decrease } = await renderSteps((h) => h.unit.set('fps'));
      document.body.appendChild(root);
      const press = (target: Element) => {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event;
      };

      const onUnit = press(root.querySelector('.unit') as Element);
      expect(onUnit.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(input);

      input.blur();
      press(box);
      expect(document.activeElement).toBe(input);

      input.blur();
      expect(press(decrease).defaultPrevented).toBe(true);
      expect(document.activeElement).not.toBe(input);

      expect(press(input).defaultPrevented).toBe(false);
      fixture.destroy();
      root.remove();
    });

    it('showLabel false hides the label text, which still names the input', async () => {
      const { root, input } = await renderSteps((h) => h.showLabel.set(false));

      expect(root.textContent?.trim()).toBe('');
      expect(root.querySelector('label')).toBeNull();
      expect(input.getAttribute('aria-label')).toBe('Frames per second');
    });

    it('puts the unit inside the box, after the input and before +', async () => {
      const { box, input, increase } = await renderSteps((h) => h.unit.set('fps'));

      const unit = box.querySelector('.unit') as HTMLElement;
      expect(unit.textContent?.trim()).toBe('fps');
      expect(input.nextElementSibling).toBe(unit);
      expect(unit.nextElementSibling?.firstElementChild).toBe(increase);
    });
  });

  it('without steps puts a unit inside the box after the input, and describes the input by it', async () => {
    const { root, input, box } = await renderSteps((h) => {
      h.step.set(null);
      h.unit.set('fps');
    });

    expect(root.querySelectorAll('button').length).toBe(0);
    expect(box.hasAttribute('data-framed')).toBe(true);
    const unit = box.querySelector('.unit') as HTMLElement;
    expect(input.nextElementSibling).toBe(unit);
    expect(box.lastElementChild).toBe(unit);
    expect(input.getAttribute('aria-describedby')).toBe(unit.id);
    expect(input.getAttribute('role')).toBeNull();
  });
  describe('on Spartan’s input-group', () => {
    const classes = (element: Element) => [...element.classList];
    const helm = (list: string) => list.split(/\s+/).filter(Boolean);

    it('draws its frame as helm’s group: an addon at each end for the steps, the unit as its text, the input as its control', async () => {
      const { box, input, decrease, increase } = await renderSteps((h) => h.unit.set('fps'));

      expect(box.dataset['slot']).toBe('input-group');
      expect(classes(box)).toEqual(
        expect.arrayContaining(['group/input-group', 'flex', 'items-center']),
      );
      const [start, end] = [decrease.parentElement!, increase.parentElement!];
      for (const [addon, align] of [
        [start, 'inline-start'],
        [end, 'inline-end'],
      ] as const) {
        expect(addon.dataset['slot']).toBe('input-group-addon');
        expect(addon.dataset['align']).toBe(align);
        expect(classes(addon)).toEqual(
          expect.arrayContaining(helm(INPUT_GROUP_HELM_CLASSES.addon[align])),
        );
      }
      const unit = box.querySelector('.unit') as HTMLElement;
      expect(classes(unit)).toEqual(expect.arrayContaining(helm(INPUT_GROUP_HELM_CLASSES.text)));
      expect(input.dataset['slot']).toBe('input-group-control');
      expect(classes(input)).toEqual(
        expect.arrayContaining([
          'border-0',
          'bg-transparent',
          'shadow-none',
          'focus-visible:ring-0',
        ]),
      );
    });

    it('helm drift: the copied class strings are helm’s input-group classes, less the block addons', () => {
      const copy = (text: string) => classSet(helm(text));
      expect(copy(INPUT_GROUP_HELM_CLASSES.group)).toEqual(
        takenFromHelm(helmHostClasses(helmGroup)),
      );
      // The field has steps at the ends of its row only: helm's two block aligns are left out.
      const aligns = ['inline-start', 'inline-end', 'block-start', 'block-end'];
      const inline = ['inline-start', 'inline-end'].flatMap((a) => helmCvaVariant(helmAddon, a));
      const blockOnly = ['block-start', 'block-end']
        .flatMap((a) => helmCvaVariant(helmAddon, a))
        .filter((name) => !inline.includes(name));
      expect(
        copy(
          [
            INPUT_GROUP_HELM_CLASSES.addonBase,
            INPUT_GROUP_HELM_CLASSES.addon['inline-start'],
            INPUT_GROUP_HELM_CLASSES.addon['inline-end'],
          ].join(' '),
        ),
      ).toEqual(
        takenFromHelm(
          [
            ...helmCvaBase(helmAddon),
            ...aligns.flatMap((align) => helmCvaVariant(helmAddon, align)),
          ],
          { departures: blockOnly },
        ),
      );
      expect(copy(INPUT_GROUP_HELM_CLASSES.input)).toEqual(
        takenFromHelm(helmHostClasses(helmInput)),
      );
      expect(copy(INPUT_GROUP_HELM_CLASSES.text)).toEqual(takenFromHelm(helmHostClasses(helmText)));
    });

    it('keeps the input’s two fixes on the frame: the full ring color and no dark fill', async () => {
      const { box } = await renderSteps();

      expect(classes(box)).toContain(`${CONTROL_FOCUSED}:ring-ring`);
      expect(classes(box)).not.toContain(`${CONTROL_FOCUSED}:ring-ring/50`);
      expect(classes(box)).toContain('dark:bg-transparent');
      expect(classes(box)).not.toContain('dark:bg-input/30');
    });

    it('a disabled field tells the group, whose addons and unit fade with the input', async () => {
      const { fixture, host, box, input, decrease } = await renderSteps((h) => h.unit.set('fps'));
      const fade = 'group-data-[disabled=true]/input-group:opacity-50';
      expect(box.hasAttribute('data-disabled')).toBe(false);

      host.disabled.set(true);
      await fixture.whenStable();

      expect(box.dataset['disabled']).toBe('true');
      expect(classes(decrease.parentElement!)).toContain(fade);
      expect(classes(box.querySelector('.unit')!)).toContain(fade);
      expect(classes(input)).toContain('disabled:opacity-50');
    });

    it('a disabled field’s frame and addons show the not-allowed cursor, not the addons’ text cursor', async () => {
      const { box, decrease, increase } = await renderSteps((h) => h.disabled.set(true));

      expect(classes(box)).toContain('data-[disabled=true]:cursor-not-allowed');
      for (const button of [decrease, increase]) {
        const addon = button.parentElement!;
        expect(classes(addon)).toContain('cursor-text');
        expect(classes(addon)).toContain(
          'group-data-[disabled=true]/input-group:cursor-not-allowed',
        );
      }
    });

    describe('contrast, from the emitted theme tokens', () => {
      for (const scheme of SCHEMES) {
        const tokens = spartanThemeTokens(scheme);
        const on = (...states: string[]) => (scheme === 'dark' ? ['dark', ...states] : states);
        const q = (on: string[]) => ({ tokens, vocabulary: FRAME_VOCABULARY, on });

        it(`${scheme}: the frame's border and focus ring reach ${MIN_NON_TEXT_CONTRAST}:1 against background and card, and it has no fill`, async () => {
          const { box } = await renderSteps();
          const frame = classes(box);
          for (const surface of SURFACES) {
            const under = tokens[surface];
            expect(stateColor(frame, 'bg', q(on()), under), `${scheme} fill`).toBe(under);
            for (const state of [on(), on('focus')]) {
              const border = stateColor(frame, 'border', q(state), under);
              expect(
                contrastRatio(border, under),
                `${scheme}, [${state.join(', ')}] border on --${surface}: ${border}`,
              ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
            }
            const ring = stateColor(frame, 'ring', q(on('focus')), under);
            expect(
              contrastRatio(ring, under),
              `${scheme}, ring on --${surface}: ${ring}`,
            ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
          }
        });
      }
    });
  });

  describe('width', () => {
    const classes = (element: Element) => [...element.classList];

    it('fills its container by default: the field, and its box the room the label and suffix leave', async () => {
      const plain = await render();
      const host = plain.root.querySelector('neat-number-field') as HTMLElement;
      expect(classes(host)).toEqual(expect.arrayContaining(['w-full', 'min-w-0']));
      expect(classes(plain.input.parentElement!)).toContain('w-full');

      const steps = await renderSteps((h) => h.unit.set('fps'));
      expect(classes(steps.field)).toContain('w-full');
      expect(classes(steps.box)).toContain('w-full');
      expect(classes(steps.box)).not.toContain('w-fit');
    });

    it('content: sized to its number and unit, the field as wide as its parts', async () => {
      const steps = await renderSteps((h) => {
        h.unit.set('fps');
        h.width.set('content');
      });
      expect(classes(steps.field)).toEqual(expect.arrayContaining(['w-fit', 'flex-none']));
      expect(classes(steps.field)).not.toContain('w-full');
      expect(classes(steps.box)).toContain('w-fit');
      expect(classes(steps.box)).not.toContain('w-full');
      expect(steps.field.dataset['width']).toBe('content');
    });

    it('content without a frame: room for a page or channel number, 3rem', async () => {
      const plain = await render((h) => h.width.set('content'));
      const host = plain.root.querySelector('neat-number-field') as HTMLElement;
      expect(classes(host)).toContain('w-fit');
      expect(classes(plain.input.parentElement!)).toContain('w-12');
      expect(classes(plain.input.parentElement!)).not.toContain('w-full');
    });
  });
});
