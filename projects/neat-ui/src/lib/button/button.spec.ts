import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { composite, contrastRatio, hexToOklch, oklchToHex } from '../theme/color';
import { MIN_FILL_CONTRAST, MIN_NON_TEXT_CONTRAST } from '../theme/contrast-rules';
import { spartanThemeTokens } from '../theme/spartan-theme';
import type { NeatColorScheme } from '../theme/theme.service';
import { NeatTooltip } from '../tooltip/tooltip';
import { NeatButton, type NeatButtonSize, type NeatButtonVariant } from './button';

const VARIANTS: NeatButtonVariant[] = [
  'primary',
  'secondary',
  'outlined',
  'text',
  'danger',
  'danger-text',
  'success',
];
const SCHEMES: NeatColorScheme[] = ['light', 'dark'];
/** The surfaces a button sits on: the page and a card. */
const SURFACES = ['background', 'card'] as const;
type Surface = (typeof SURFACES)[number];

/** Classes that tell helm's variants apart, so each kit variant is seen to use the right one. */
const HELM_VARIANT_MARKERS: Record<NeatButtonVariant, string[]> = {
  primary: ['bg-primary', 'text-primary-foreground'],
  secondary: ['bg-secondary', 'text-secondary-foreground'],
  // Helm's ghost is its outline without the border, fill and shadow.
  outlined: [
    'border-border',
    'bg-background',
    'dark:bg-input/30',
    'shadow-xs',
    'hover:text-foreground',
    'aria-expanded:bg-muted',
  ],
  text: ['hover:text-foreground', 'aria-expanded:bg-muted'],
  // A solid fill in the status color, like success; helm's destructive (a tint) only supplies the
  // base classes that the fill replaces.
  danger: ['bg-destructive', 'dark:bg-destructive', 'text-destructive-foreground'],
  // Helm's ghost, as the text variant is, in the danger color.
  'danger-text': ['aria-expanded:bg-muted', 'text-destructive'],
  // A solid fill in the status color, which helm has no variant for: it starts from default's.
  success: ['bg-success', 'text-success-foreground'],
};

@Component({
  imports: [NeatButton],
  template: `
    <button
      neatButton
      type="button"
      class="host-class"
      [class.bound-class]="bound()"
      [variant]="variant()"
      [size]="size()"
      [iconOnly]="iconOnly()"
      [rounded]="rounded()"
      [wrap]="wrap()"
      [stacked]="stacked()"
      [disabled]="disabled()"
      [pressed]="pressed()"
      [attr.aria-disabled]="held() || null"
      (click)="clicks = clicks + 1"
    >
      Label
    </button>
  `,
})
class ButtonHost {
  readonly variant = signal<NeatButtonVariant>('primary');
  readonly size = signal<NeatButtonSize>('medium');
  readonly iconOnly = signal(false);
  readonly rounded = signal(false);
  readonly wrap = signal(false);
  readonly stacked = signal(false);
  readonly disabled = signal(false);
  readonly pressed = signal<boolean | undefined>(undefined);
  readonly held = signal(false);
  readonly bound = signal(true);
  clicks = 0;
}

/** A held main action with a tooltip, as Streaming's slot panel has it. */
@Component({
  imports: [NeatButton, NeatTooltip],
  template: `
    <button
      neatButton
      type="button"
      aria-disabled="true"
      neatTooltip="Waiting for the source change to finish"
    >
      Start
    </button>
  `,
})
class HeldTooltipHost {}

@Component({ template: '' })
class EmptyPage {}

@Component({
  imports: [NeatButton, RouterLink, RouterLinkActive],
  template: `<a neatButton variant="text" routerLink="/here" routerLinkActive="is-active">Here</a>`,
})
class LinkHost {}

/** Lets helm's class manager (a MutationObserver plus effects) catch up with a change. */
async function settle(fixture: { whenStable(): Promise<unknown> }): Promise<void> {
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
}

async function renderButton(setup: (host: ButtonHost) => void = () => undefined) {
  const fixture = TestBed.createComponent(ButtonHost);
  setup(fixture.componentInstance);
  await settle(fixture);
  const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
  return { fixture, host: fixture.componentInstance, button };
}

async function classesOf(variant: NeatButtonVariant, pressed?: boolean): Promise<string[]> {
  const { button } = await renderButton((host) => {
    host.variant.set(variant);
    host.pressed.set(pressed);
  });
  return [...button.classList];
}

// Contrast: the button's color utilities resolved against the emitted theme tokens.

type Tokens = Readonly<Record<string, string>>;
interface ButtonState {
  scheme: NeatColorScheme;
  hover: boolean;
}

/** Non-color utilities sharing the `bg-` and `text-` prefixes; anything else unknown fails. */
const NON_COLOR_VALUES = { bg: ['clip-padding'], text: ['xs', 'sm', 'balance'] };
const COLOR_MIX = /^\[color-mix\(in_oklch,var\(--([\w-]+)\),var\(--([\w-]+)\)_(\d+)%\)\]$/;
const TOKEN_COLOR = /^([a-z-]+?)(?:\/(\d+))?$/;
/** The variant chains the cascade below models. */
const MODELED_VARIANTS = ['', 'dark', 'hover', 'dark:hover'];
/**
 * States the contrast test does not cover, each one helm's button or the kit's uses today: an open
 * menu (`aria-expanded`), keyboard focus, pressing, and forced colors, where the browser replaces
 * the theme's colors with the user's system colors. A color class carrying one is skipped.
 */
const UNCOVERED_STATES = ['aria-expanded', 'focus-visible', 'active', 'forced-colors'];
/**
 * Variants that only scope a class to a child or an attribute, such as helm's
 * `[&_neat-icon:not([class*='text-'])]:text-[length:…]`. Skipped too, unless they mention dark or
 * hover (`not-dark:`, `[.neat-dark_&]:`), which would change the cascade the test models.
 */
const SCOPING_VARIANT = /^(\[|not-|has-)/;

/** A class as its variants and utility, split at the colons outside brackets. */
function variantsOf(name: string): { variants: string[]; utility: string } {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === '[') depth++;
    else if (name[i] === ']') depth--;
    else if (name[i] === ':' && depth === 0) {
      parts.push(name.slice(start, i));
      start = i + 1;
    }
  }
  return { variants: parts, utility: name.slice(start) };
}

/**
 * Fails on a `bg-` or `text-` class whose variants the cascade below does not know, such as
 * `hover:dark:`, `group-hover:` or `not-dark:`, so a helm update cannot slip a color past the
 * contrast test.
 */
function assertModeledVariants(classes: string[]): void {
  for (const name of classes) {
    const { variants, utility } = variantsOf(name);
    if (!/^(bg|text)-/.test(utility)) continue;
    const fail = () => {
      throw new Error(`Unknown variants on "${name}": teach the contrast test about them`);
    };
    let uncovered = false;
    const chain: string[] = [];
    for (const variant of variants) {
      if (variant === 'dark' || variant === 'hover') {
        chain.push(variant);
      } else if (UNCOVERED_STATES.includes(variant)) {
        uncovered = true;
      } else if (SCOPING_VARIANT.test(variant) && !/dark|hover/.test(variant)) {
        uncovered = true;
      } else {
        fail();
      }
    }
    if (!uncovered && !MODELED_VARIANTS.includes(chain.join(':'))) {
      fail();
    }
  }
}

/**
 * The value of the `bg-` or `text-` utility that wins in a state, by Tailwind's cascade for the
 * variants buttons use: `hover:` selectors outrank `dark:` (whose `:where(.neat-dark *)` adds no
 * specificity) and `dark:hover:` comes last. Undefined when no utility sets the property.
 */
function winningValue(
  classes: string[],
  property: 'bg' | 'text',
  { scheme, hover }: ButtonState,
): string | undefined {
  assertModeledVariants(classes);
  const dark = scheme === 'dark';
  const prefixes = [dark && hover && 'dark:hover:', hover && 'hover:', dark && 'dark:', ''].filter(
    (prefix): prefix is string => prefix !== false,
  );
  for (const prefix of prefixes) {
    const values = classes
      .filter((name) => name.startsWith(`${prefix}${property}-`))
      .map((name) => name.slice(prefix.length + property.length + 1))
      .filter((value) => !NON_COLOR_VALUES[property].includes(value));
    if (values.length) {
      return values[values.length - 1];
    }
  }
  return undefined;
}

/** CSS `color-mix(in oklch, a, b weight)` for opaque colors, interpolating hue the short way. */
function mixOklch(a: string, b: string, weightOfB: number): string {
  const [from, to] = [hexToOklch(a), hexToOklch(b)];
  // A hue is powerless on an achromatic color (white, for example): the other color's applies.
  const ACHROMATIC = 1e-4;
  const fromHue = from.c < ACHROMATIC ? to.h : from.h;
  const toHue = to.c < ACHROMATIC ? from.h : to.h;
  const hueStep = ((((toHue - fromHue) % 360) + 540) % 360) - 180;
  const mix = (x: number, y: number) => x + (y - x) * weightOfB;
  return oklchToHex({
    l: mix(from.l, to.l),
    c: mix(from.c, to.c),
    h: fromHue + hueStep * weightOfB,
  });
}

/** A utility value as an opaque color over `under`. */
function resolveColor(value: string, tokens: Tokens, under: string): string {
  const mixed = COLOR_MIX.exec(value);
  if (mixed) {
    return mixOklch(token(tokens, mixed[1]), token(tokens, mixed[2]), Number(mixed[3]) / 100);
  }
  const [, name, alpha] = TOKEN_COLOR.exec(value) ?? [];
  if (!name || !(name in tokens)) {
    throw new Error(`Unknown color utility value "${value}": teach the contrast test about it`);
  }
  return alpha ? composite(tokens[name], Number(alpha) / 100, under) : tokens[name];
}

function token(tokens: Tokens, name: string): string {
  if (!(name in tokens)) throw new Error(`No theme token --${name}`);
  return tokens[name];
}

/** The fill (composited over the surface) and text color of a button with `classes`. */
function colorsOf(classes: string[], state: ButtonState, surface: Surface) {
  const tokens = spartanThemeTokens(state.scheme);
  const under = tokens[surface];
  const bg = winningValue(classes, 'bg', state);
  const text = winningValue(classes, 'text', state);
  return {
    fill: bg === undefined ? under : resolveColor(bg, tokens, under),
    // Without a text utility the button inherits the surface's text color.
    text:
      text === undefined
        ? tokens[`${surface === 'card' ? 'card-' : ''}foreground`]
        : resolveColor(text, tokens, under),
  };
}

// Focus ring: helm draws it on keyboard focus as a box-shadow ring (`focus-visible:ring-3`) around
// the button's border, so the ring is the part of the indicator next to the surface.

/** The width utility that draws the ring; its color comes from a `ring-<color>` utility. */
const FOCUS_RING_WIDTH = 'focus-visible:ring-3';
/** The variant chains the focus-ring lookup models. */
const MODELED_RING_VARIANTS = ['focus-visible', 'dark:focus-visible'];
/** Rings for a failed form validation, not for focus; skipped. */
const INVALID_STATE = 'data-[matches-spartan-invalid=true]';

/**
 * The `ring-` color value a focused button shows, by the same cascade as `winningValue`:
 * `dark:focus-visible:` comes after `focus-visible:`. Fails on a `ring-` color with variants it
 * does not model, so a helm update cannot slip a ring color past the test.
 */
function focusRingValue(classes: string[], scheme: NeatColorScheme): string {
  for (const name of classes) {
    const { variants, utility } = variantsOf(name);
    const value = /^ring-(.+)$/.exec(utility)?.[1];
    if (value === undefined || /^\d+$/.test(value) || variants.includes(INVALID_STATE)) continue;
    if (!MODELED_RING_VARIANTS.includes(variants.join(':'))) {
      throw new Error(`Unknown variants on "${name}": teach the focus-ring test about them`);
    }
  }
  const prefixes =
    scheme === 'dark' ? ['dark:focus-visible:', 'focus-visible:'] : ['focus-visible:'];
  for (const prefix of prefixes) {
    const values = classes
      .filter((name) => name.startsWith(`${prefix}ring-`))
      .map((name) => name.slice(prefix.length + 'ring-'.length))
      .filter((value) => !/^\d+$/.test(value));
    if (values.length) {
      return values[values.length - 1];
    }
  }
  throw new Error('No focus ring color');
}

describe('the contrast test itself', () => {
  it.each([
    'hover:dark:bg-accent',
    'dark:dark:text-foreground',
    'group-hover:bg-accent',
    'not-dark:bg-accent',
    'has-[:hover]:bg-accent',
    '[.neat-dark_&]:bg-accent',
    '[&:hover]:text-foreground',
    'data-[state=open]:bg-accent',
  ])('refuses a color class with variants it does not model: %s', (name) => {
    expect(() => winningValue([name], 'bg', { scheme: 'dark', hover: true })).toThrow(
      /Unknown variants/,
    );
  });

  it.each(['ring-ring', 'hover:ring-ring', 'focus:ring-ring', 'focus-visible:dark:ring-ring'])(
    'refuses a ring color with variants it does not model: %s',
    (name) => {
      expect(() => focusRingValue([name, 'focus-visible:ring-ring'], 'dark')).toThrow(
        /Unknown variants/,
      );
    },
  );

  it('finds the focused ring color, the dark one in dark, and skips widths and invalid rings', () => {
    const classes = [
      'focus-visible:ring-3',
      'focus-visible:ring-ring/50',
      'dark:focus-visible:ring-destructive',
      `${INVALID_STATE}:ring-destructive/20`,
    ];
    expect(focusRingValue(classes, 'light')).toBe('ring/50');
    expect(focusRingValue(classes, 'dark')).toBe('destructive');
  });

  it('ignores color classes for states it does not cover', () => {
    const classes = [
      'bg-primary',
      'aria-expanded:bg-muted',
      'dark:focus-visible:bg-ring',
      "[&_neat-icon:not([class*='text-'])]:text-[length:--spacing(4)]",
    ];
    expect(winningValue(classes, 'bg', { scheme: 'dark', hover: true })).toBe('primary');
  });
});

describe('NeatButton', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: EmptyPage }])],
    });
  });

  it.each(VARIANTS)('maps variant %s onto its helm variant classes', async (variant) => {
    const classes = await classesOf(variant);

    expect(classes).toEqual(expect.arrayContaining(HELM_VARIANT_MARKERS[variant]));
    for (const other of VARIANTS.filter((name) => name !== variant)) {
      const foreign = HELM_VARIANT_MARKERS[other].filter(
        (marker) => !HELM_VARIANT_MARKERS[variant].includes(marker),
      );
      expect(
        classes.filter((name) => foreign.includes(name)),
        `${variant} vs ${other}`,
      ).toEqual([]);
    }
  });

  it.each<[NeatButtonSize, boolean, string[]]>([
    ['small', false, ['h-8']],
    ['medium', false, ['h-9']],
    ['large', false, ['h-10']],
    ['small', true, ['size-8']],
    ['medium', true, ['size-9']],
    ['large', true, ['size-10']],
  ])('maps size %s (iconOnly %s) onto helm sizes', async (size, iconOnly, expected) => {
    const { button } = await renderButton((host) => {
      host.size.set(size);
      host.iconOnly.set(iconOnly);
    });

    expect([...button.classList]).toEqual(expect.arrayContaining(expected));
  });

  it('touch size gives a 48 px square when iconOnly, 48 px min height otherwise (by class)', async () => {
    const { fixture, host, button } = await renderButton((host) => host.size.set('touch'));

    expect([...button.classList]).toEqual(
      expect.arrayContaining(['h-auto', 'min-h-12', 'min-w-12']),
    );
    expect(button.classList).not.toContain('h-10');

    host.iconOnly.set(true);
    await settle(fixture);

    expect(button.classList).toContain('size-12');
    expect(button.classList).not.toContain('size-10');
    expect(button.classList).not.toContain('min-h-12');
  });

  it.each<[NeatButtonSize, string, string]>([
    ['small', 'h-8', 'min-h-8'],
    ['medium', 'h-9', 'min-h-9'],
    ['large', 'h-10', 'min-h-10'],
    ['touch', 'h-10', 'min-h-12'],
  ])(
    'wrap lets a %s button’s label take more lines, the button growing from its one-line %s',
    async (size, height, minHeight) => {
      const { fixture, host, button } = await renderButton((host) => host.size.set(size));
      expect(button.classList).toContain('whitespace-nowrap');
      expect(button.classList).not.toContain('min-h-8');

      host.wrap.set(true);
      await settle(fixture);

      // The one-line height becomes the least one; the label wraps, even inside a word longer
      // than the line, and reads from the start; the button is never wider than its container.
      expect(button.classList).not.toContain(height);
      expect([...button.classList]).toEqual(
        expect.arrayContaining([
          'h-auto',
          minHeight,
          'py-1',
          'whitespace-normal',
          'wrap-anywhere',
          'text-start',
          'justify-start',
          'max-w-full',
        ]),
      );
      expect(button.classList).not.toContain('whitespace-nowrap');
      expect(button.classList).not.toContain('justify-center');
    },
  );

  it('wrap leaves an icon-only button as it is: an icon has no lines', async () => {
    const { button } = await renderButton((host) => {
      host.iconOnly.set(true);
      host.wrap.set(true);
    });

    expect(button.classList).toContain('size-9');
    expect(button.classList).toContain('whitespace-nowrap');
    expect(button.classList).not.toContain('h-auto');
  });

  it('stacked leaves an icon-only button as it is: an icon alone keeps its square', async () => {
    const { button } = await renderButton((host) => {
      host.iconOnly.set(true);
      host.stacked.set(true);
    });

    expect(button.classList).toContain('size-9');
    expect(button.classList).not.toContain('flex-col');
    expect(button.classList).not.toContain('p-0');
    expect(button.classList).not.toContain('h-auto');
  });

  it.each<NeatButtonSize>(['small', 'medium', 'large', 'touch'])(
    'stacked puts a %s button’s content in a column, edge to edge: a picture above its caption',
    async (size) => {
      const { button } = await renderButton((host) => {
        host.size.set(size);
        host.wrap.set(true);
        host.stacked.set(true);
      });

      expect([...button.classList]).toEqual(
        expect.arrayContaining([
          'flex-col',
          'items-stretch',
          'justify-start',
          'gap-0',
          'p-0',
          'overflow-hidden',
          'h-auto',
        ]),
      );
      // Its content touches the edges, so no padding of the size or of wrap is left.
      expect([...button.classList].filter((name) => /^(p[xy]?|gap)-(?!0$)/.test(name))).toEqual([]);
      expect(button.classList).not.toContain('items-center');
    },
  );

  it('stacked without wrap keeps its caption on one line, the column growing with its content', async () => {
    const { button } = await renderButton((host) => {
      host.size.set('small');
      host.stacked.set(true);
    });

    expect([...button.classList]).toEqual(
      expect.arrayContaining(['flex-col', 'items-stretch', 'p-0', 'overflow-hidden', 'h-auto']),
    );
    // One line, as a button without wrap: the label neither wraps nor caps the button's width,
    // and no least height of wrap's is set.
    expect(button.classList).toContain('whitespace-nowrap');
    expect(button.classList).not.toContain('whitespace-normal');
    expect(button.classList).not.toContain('max-w-full');
    expect(button.classList).not.toContain('min-h-8');
    expect(button.classList).not.toContain('h-8');
  });

  it('rounded makes the button a pill (a circle when iconOnly)', async () => {
    const { fixture, host, button } = await renderButton();
    expect(button.classList).not.toContain('rounded-full');

    host.rounded.set(true);
    await settle(fixture);

    expect(button.classList).toContain('rounded-full');
    expect(button.classList).not.toContain('rounded-md');
  });

  it('keeps classes the host sets via class="…" and [class.x] alongside its own', async () => {
    const { fixture, host, button } = await renderButton();
    expect([...button.classList]).toEqual(
      expect.arrayContaining(['host-class', 'bound-class', 'bg-primary']),
    );

    host.bound.set(false);
    await settle(fixture);
    expect(button.classList).not.toContain('bound-class');
    expect([...button.classList]).toEqual(expect.arrayContaining(['host-class', 'bg-primary']));

    host.variant.set('secondary');
    host.bound.set(true);
    await settle(fixture);
    expect([...button.classList]).toEqual(
      expect.arrayContaining(['host-class', 'bound-class', 'bg-secondary']),
    );
    expect(button.classList).not.toContain('bg-primary');
  });

  it('keeps routerLinkActive classes on an anchor[neatButton]', async () => {
    const router = TestBed.inject(Router);
    const fixture = TestBed.createComponent(LinkHost);
    const anchor: HTMLAnchorElement = fixture.nativeElement.querySelector('a');
    await settle(fixture);
    expect(anchor.classList).not.toContain('is-active');

    await router.navigateByUrl('/here');
    await settle(fixture);
    expect(anchor.classList).toContain('is-active');
    expect(anchor.classList).toContain('hover:text-foreground');

    await router.navigateByUrl('/elsewhere');
    await settle(fixture);
    expect(anchor.classList).not.toContain('is-active');
    expect(anchor.classList).toContain('hover:text-foreground');
  });

  it('disabled reaches the native button and blocks clicks', async () => {
    const { fixture, host, button } = await renderButton((host) => host.disabled.set(true));

    expect(button.disabled).toBe(true);
    expect(button.hasAttribute('data-disabled')).toBe(true);
    button.click();
    expect(host.clicks).toBe(0);

    host.disabled.set(false);
    await settle(fixture);
    button.click();
    expect(host.clicks).toBe(1);
  });

  it.each(VARIANTS)(
    '%s: aria-disabled dims the button as disabled does and keeps the focus and the pointer',
    async (variant) => {
      const { fixture, host, button } = await renderButton((host) => host.variant.set(variant));
      const classes = [...button.classList];
      // The disabled dimming, with a not-allowed cursor in place of helm's pointer-events-none:
      // the pointer must still reach a held button, for its hover and its tooltip.
      expect(classes).toEqual(expect.arrayContaining(['data-disabled:opacity-50']));
      expect(classes).toEqual(
        expect.arrayContaining(['aria-disabled:opacity-50', 'aria-disabled:cursor-not-allowed']),
      );
      expect(classes.filter((name) => /^aria-disabled:pointer-events/.test(name))).toEqual([]);

      host.held.set(true);
      await settle(fixture);
      expect(button.getAttribute('aria-disabled')).toBe('true');
      expect(button.disabled).toBe(false);
      expect(button.hasAttribute('data-disabled')).toBe(false);
      expect(button.hasAttribute('tabindex')).toBe(false);
      button.focus();
      expect(document.activeElement).toBe(button);
    },
  );

  it('leaves a held button’s presses to its handler, which ignores them while it waits', async () => {
    const { fixture, host, button } = await renderButton((host) => host.held.set(true));

    // The kit only styles aria-disabled: a pointer click reaches the handler, as Enter and Space
    // do, so the handler is the guard.
    button.click();
    await settle(fixture);
    expect(host.clicks).toBe(1);
  });

  it('opens a tooltip on a held button on hover, as on any button', async () => {
    const fixture = TestBed.createComponent(HeldTooltipHost);
    await settle(fixture);
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
    vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
    button.getBoundingClientRect = () => new DOMRect(472, 368, 80, 32);

    try {
      button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
      // The tooltip opens after a zero delay, then renders its text.
      await settle(fixture);
      await fixture.whenStable();

      const tooltip = document.querySelector('[role="tooltip"]');
      expect(tooltip?.textContent?.trim()).toBe('Waiting for the source change to finish');
    } finally {
      vi.restoreAllMocks();
      document
        .querySelectorAll('.cdk-overlay-container')
        .forEach((container) => container.remove());
    }
  });

  it.each(VARIANTS)(
    '%s: text reaches 4.5:1 on its background at rest and on hover, in both schemes, over background and card',
    async (variant) => {
      const classes = await classesOf(variant);

      for (const scheme of SCHEMES) {
        for (const hover of [false, true]) {
          for (const surface of SURFACES) {
            const { fill, text } = colorsOf(classes, { scheme, hover }, surface);
            const label = `${variant}, ${scheme}, ${hover ? 'hover' : 'rest'}, over ${surface}: ${text} on ${fill}`;
            expect(contrastRatio(text, fill), label).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    },
  );

  it.each(VARIANTS)(
    `%s: the focus ring reaches ${MIN_NON_TEXT_CONTRAST}:1 against background and card, in both schemes`,
    async (variant) => {
      const classes = await classesOf(variant);
      expect(classes).toContain(FOCUS_RING_WIDTH);

      for (const scheme of SCHEMES) {
        const tokens = spartanThemeTokens(scheme);
        const value = focusRingValue(classes, scheme);
        for (const surface of SURFACES) {
          const ring = resolveColor(value, tokens, tokens[surface]);
          const label = `${variant}, ${scheme}, ring-${value} on --${surface}: ${ring} vs ${tokens[surface]}`;
          expect(contrastRatio(ring, tokens[surface]), label).toBeGreaterThanOrEqual(
            MIN_NON_TEXT_CONTRAST,
          );
        }
      }
    },
  );

  it('pressed sets aria-pressed from the input and leaves the attribute off when undefined', async () => {
    const { fixture, host, button } = await renderButton();
    expect(button.hasAttribute('aria-pressed')).toBe(false);

    host.pressed.set(true);
    await settle(fixture);
    expect(button.getAttribute('aria-pressed')).toBe('true');

    host.pressed.set(false);
    await settle(fixture);
    expect(button.getAttribute('aria-pressed')).toBe('false');

    host.pressed.set(undefined);
    await settle(fixture);
    expect(button.hasAttribute('aria-pressed')).toBe(false);
  });

  it.each(VARIANTS)(
    '%s: a button that is not pressed looks the same as one without the input',
    async (variant) => {
      expect(await classesOf(variant, false)).toEqual(await classesOf(variant));
    },
  );

  /**
   * Primary is a solid fill already, so in dark no fill is 3:1 from it and from the surface at
   * once. Its fill (#E28250) has a relative luminance of 0.33; a fill 3:1 from it must be darker
   * than 0.076 (or lighter than 1.08, which does not exist), while one 3:1 from the dark
   * background (0.010) must be lighter than 0.13, and from the card (0.024) than 0.17. So dark
   * primary is exempt from the rule against the resting fill (the pressed fill reaches 2.78:1);
   * light primary keeps it (3.9:1). A toggle belongs on one of the other variants; primary still
   * shows the pressed look and is held to the surface and text rules below.
   *
   * Success is a solid fill too, and in neither scheme is there a fill 3:1 from it and from the
   * surface: in light its fill (#0A692F, luminance 0.10) needs a near black one (below 0.001) to be
   * 3:1 from it, and the pressed fill, the page's inverse, reaches 2.86:1; in dark its fill
   * (#7DC88D) is light and the pressed fill, white, reaches 2.0:1. It is exempt from the rule
   * against the resting fill in both, and is held to the surface and text rules below.
   *
   * Danger is a solid fill too, and likewise has no fill 3:1 from it and from the surface in
   * either scheme: in light its fill (#AB2A22, luminance 0.104) needs one darker than 0.0013 to be
   * 3:1 from it, and the pressed fill, the page's inverse (#010F0E, 0.0038), reaches 2.87:1; in
   * dark its fill (#F48577, 0.373) would need one darker than 0.091 (lighter than 1.2 does not
   * exist) but a fill 3:1 from the dark background (0.010) must be lighter than 0.13, and the
   * pressed fill, white, reaches 2.48:1. It is exempt from the rule against the resting fill in
   * both, and is held to the surface and text rules below. A toggle belongs on another variant.
   */
  const SCHEMES_SEPARABLE_FROM_REST = (variant: NeatButtonVariant): NeatColorScheme[] =>
    variant === 'primary'
      ? ['light']
      : variant === 'success' || variant === 'danger'
        ? []
        : SCHEMES;

  it.each(VARIANTS)(
    `%s: pressed text reaches 4.5:1 and the fill ${MIN_NON_TEXT_CONTRAST}:1 against the surface, at rest and on hover, in both schemes`,
    async (variant) => {
      const pressed = await classesOf(variant, true);

      for (const scheme of SCHEMES) {
        for (const surface of SURFACES) {
          const under = spartanThemeTokens(scheme)[surface];
          for (const hover of [false, true]) {
            const { fill, text } = colorsOf(pressed, { scheme, hover }, surface);
            const label = `${variant}, ${scheme}, pressed ${hover ? 'hover' : 'rest'}, over ${surface}`;
            expect(
              contrastRatio(text, fill),
              `${label}: text ${text} on ${fill}`,
            ).toBeGreaterThanOrEqual(4.5);
            expect(
              contrastRatio(fill, under),
              `${label}: fill ${fill} vs surface ${under}`,
            ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
          }
        }
      }
    },
  );

  it.each(VARIANTS)(
    `%s: the pressed fill is ${MIN_NON_TEXT_CONTRAST}:1 from the resting fill, in both schemes (primary: light only, success and danger: neither), at rest and on hover`,
    async (variant) => {
      const rest = await classesOf(variant);
      const pressed = await classesOf(variant, true);

      for (const scheme of SCHEMES_SEPARABLE_FROM_REST(variant)) {
        for (const surface of SURFACES) {
          const resting = colorsOf(rest, { scheme, hover: false }, surface).fill;
          for (const hover of [false, true]) {
            const { fill } = colorsOf(pressed, { scheme, hover }, surface);
            expect(
              contrastRatio(fill, resting),
              `${variant}, ${scheme}, pressed ${hover ? 'hover' : 'rest'}, over ${surface}: ${fill} vs rest ${resting}`,
            ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
          }
        }
      }
    },
  );

  it.each(VARIANTS)(
    '%s: pressed and disabled is dimmed to 75%%, less than the others, its text still 4.5:1',
    async (variant) => {
      const { fixture, host, button } = await renderButton((host) => {
        host.variant.set(variant);
        host.disabled.set(true);
      });
      // Not pressed: helm's half opacity, as any disabled button.
      expect(button.classList).toContain('data-disabled:opacity-50');
      expect(button.classList).not.toContain('data-disabled:opacity-75');

      host.pressed.set(true);
      await settle(fixture);
      expect(button.hasAttribute('data-disabled')).toBe(true);
      // 75% replaces the dimming (tailwind-merge drops the conflicting class): still a disabled
      // look, and apart from the half-dimmed buttons beside it.
      const classes = [...button.classList];
      const dimmed = classes.filter((name) => name.startsWith('data-disabled:opacity-'));
      expect(dimmed).toEqual(['data-disabled:opacity-75']);
      // The element's opacity blends its fill and its text with the surface alike.
      const opacity = 0.75;
      for (const scheme of SCHEMES) {
        for (const surface of SURFACES) {
          const under = spartanThemeTokens(scheme)[surface];
          const { fill, text } = colorsOf(classes, { scheme, hover: false }, surface);
          const [shownFill, shownText] = [fill, text].map((c) => composite(c, opacity, under));
          expect(
            contrastRatio(shownText, shownFill),
            `${variant}, ${scheme}, over ${surface}: ${shownText} on ${shownFill}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
      // Still out of reach: no pointer, no Tab stop.
      expect(button.disabled).toBe(true);
      expect(button.classList).toContain('data-disabled:pointer-events-none');
    },
  );

  it.each(VARIANTS)(
    '%s: pressed shows in forced colors as the system highlight, hovered too, which a theme fill cannot',
    async (variant) => {
      const pressed = await classesOf(variant, true);
      expect(pressed).toEqual(
        expect.arrayContaining([
          'forced-colors:bg-[Highlight]',
          'forced-colors:text-[HighlightText]',
          // The pressed look's own hover classes outrank the plain ones above.
          'forced-colors:hover:bg-[Highlight]',
          'forced-colors:hover:text-[HighlightText]',
        ]),
      );
      // Only the pressed look: a button that is not pressed keeps the browser's forced colors.
      expect(
        (await classesOf(variant, false)).some((name) => name.startsWith('forced-colors:')),
      ).toBe(false);
    },
  );

  it('danger-text has the text variant’s shape in the danger color: no fill or border at rest, red text', async () => {
    const dangerText = await classesOf('danger-text');
    const text = await classesOf('text');

    expect(dangerText.filter((name) => /^(border|shadow)/.test(name))).toEqual(
      text.filter((name) => /^(border|shadow)/.test(name)),
    );
    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const { fill, text: color } = colorsOf(dangerText, { scheme, hover: false }, surface);
        expect(fill, `${scheme}, over ${surface}: no fill`).toBe(tokens[surface]);
        expect(color, `${scheme}, over ${surface}: the danger color`).toBe(tokens['destructive']);
      }
    }
  });

  it('danger-text hovers quietly, as the text variant does, keeping its red label; it focuses with the red ring', async () => {
    const dangerText = await classesOf('danger-text');
    const text = await classesOf('text');

    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const hovered = colorsOf(dangerText, { scheme, hover: true }, surface);
        const label = `${scheme}, hover over ${surface}`;
        expect(hovered.fill, `${label}: the text variant's fill`).toBe(
          colorsOf(text, { scheme, hover: true }, surface).fill,
        );
        expect(hovered.text, `${label}: the danger color`).toBe(tokens['destructive']);
        // About 5.6:1 in light and 5.5:1 in dark: red on the gray hover fill.
        expect(
          contrastRatio(hovered.text, hovered.fill),
          `${label}: ${hovered.text} on ${hovered.fill}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
      expect(focusRingValue(dangerText, scheme), scheme).toBe('destructive');
    }
  });

  it('danger-text keeps its text contrast while focused: focus draws only the ring', async () => {
    // The contrast tests above skip focus-visible color classes; with none for the fill or the
    // text, a focused button shows its rest or hover colors, which they hold to 4.5:1.
    const classes = await classesOf('danger-text');
    expect(classes.filter((name) => /^(dark:)?focus-visible:(bg|text)-/.test(name))).toEqual([]);
  });

  it('danger is a solid fill in the danger color with its foreground, in both schemes, never helm’s tint', async () => {
    const danger = await classesOf('danger');

    // Helm's destructive is a 10% tint (20% in dark) that hovers to 20% (30%); none may survive.
    expect(
      danger.filter((name) =>
        /^((dark:)?(hover:)?bg-destructive\/(10|20|30)|text-destructive)$/.test(name),
      ),
    ).toEqual([]);
    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const { fill, text } = colorsOf(danger, { scheme, hover: false }, surface);
        expect(fill, `${scheme}, over ${surface}: the danger color`).toBe(tokens['destructive']);
        expect(text, `${scheme}, over ${surface}: its foreground`).toBe(
          tokens['destructive-foreground'],
        );
      }
    }
  });

  it('danger hovers to 90% of its fill and focuses with the danger ring', async () => {
    const danger = await classesOf('danger');

    expect(danger).toContain('hover:bg-destructive/90');
    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const { fill, text } = colorsOf(danger, { scheme, hover: true }, surface);
        expect(fill, `${scheme}, hover over ${surface}`).toBe(
          composite(tokens['destructive'], 0.9, tokens[surface]),
        );
        expect(text, `${scheme}, hover over ${surface}: the foreground stays`).toBe(
          tokens['destructive-foreground'],
        );
      }
      expect(focusRingValue(danger, scheme), scheme).toBe('destructive');
    }
  });

  it('success is a solid fill in the success color with its foreground, in both schemes', async () => {
    const success = await classesOf('success');

    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const { fill, text } = colorsOf(success, { scheme, hover: false }, surface);
        expect(fill, `${scheme}, over ${surface}: the success color`).toBe(tokens['success']);
        expect(text, `${scheme}, over ${surface}: its foreground`).toBe(
          tokens['success-foreground'],
        );
      }
    }
  });

  it('success hovers to 90% of its fill and focuses with the ring color, as primary does', async () => {
    const success = await classesOf('success');

    expect(success).toContain('hover:bg-success/90');
    expect(success).not.toContain('hover:bg-primary/80');
    for (const scheme of SCHEMES) {
      const tokens = spartanThemeTokens(scheme);
      for (const surface of SURFACES) {
        const { fill, text } = colorsOf(success, { scheme, hover: true }, surface);
        expect(fill, `${scheme}, hover over ${surface}`).toBe(
          composite(tokens['success'], 0.9, tokens[surface]),
        );
        expect(text, `${scheme}, hover over ${surface}: the foreground stays`).toBe(
          tokens['success-foreground'],
        );
      }
      expect(focusRingValue(success, scheme), scheme).toBe('ring');
    }
  });

  it.each<NeatButtonVariant>(['outlined', 'text', 'danger-text'])(
    `%s: the hover fill differs from background and from card by a contrast ratio of at least ${MIN_FILL_CONTRAST}`,
    async (variant) => {
      const classes = await classesOf(variant);

      for (const scheme of SCHEMES) {
        const tokens = spartanThemeTokens(scheme);
        for (const surface of SURFACES) {
          const { fill } = colorsOf(classes, { scheme, hover: true }, surface);
          const label = `${variant}, ${scheme}, hover on --${surface}: ${fill} vs ${tokens[surface]}`;
          expect(contrastRatio(fill, tokens[surface]), label).toBeGreaterThanOrEqual(
            MIN_FILL_CONTRAST,
          );
        }
      }
    },
  );
});
