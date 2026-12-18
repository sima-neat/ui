import generated from './tokens.generated.css' with { loader: 'text' };
import {
  composite,
  contrastRatio,
  relativeLuminance,
  hexToOklch,
  isInSrgbGamut,
  mixOklab,
} from './color';
import {
  buildColorScale,
  buildNeutralSurfaceScale,
  buildSurfaceScale,
  type ColorScale,
} from './color-scale';
import {
  along,
  CONTRAST_RULES,
  MIN_CHIP_FILL_CONTRAST,
  MIN_CONTRAST,
  MIN_FILL_CONTRAST,
  MIN_NON_TEXT_CONTRAST,
} from './contrast-rules';
import {
  NEAT_DANGER_BASE,
  NEAT_HIGHLIGHT_BASE,
  NEAT_PRIMARY_BASE,
  NEAT_SERIES_TEAL_BASE,
  NEAT_WARN_BASE,
  SIMA_PALETTE,
} from './palette';
import { buildSpartanThemeCss, SPEECH_TINT_SHARE, VIDEO_FROST_BRIGHTNESS } from './spartan-theme';
import { NEAT_DARK_CLASS } from './theme.service';

type Declarations = Map<string, string>;

/** Splits a flat stylesheet into its rules: selector -> declarations (property -> value). */
function parseRules(css: string): Map<string, Declarations> {
  const rules = new Map<string, Declarations>();
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selector, body] of withoutComments.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const declarations: Declarations = new Map();
    for (const [, property, value] of body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) {
      declarations.set(property, value.trim());
    }
    rules.set(selector.trim(), declarations);
  }
  return rules;
}

const rules = parseRules(buildSpartanThemeCss(NEAT_DARK_CLASS));
const DARK_SELECTOR = `:root.${NEAT_DARK_CLASS}`;
const schemes = { light: rules.get(':root')!, dark: rules.get(DARK_SELECTOR)! };

/**
 * Colored text that sits directly on the page's surfaces rather than on its own fill. Warning is
 * a fill-only color (amber with dark text); its text is `neat-warning-text`.
 */
const COLORED_TEXT = [
  'muted-foreground',
  'primary',
  'destructive',
  'success',
  'info',
  'highlight',
  'neat-warning-text',
];
/** The surfaces text sits on. */
const TEXT_SURFACES = ['background', 'card', 'popover', 'muted'];
/**
 * Status colors are also text on a tint of themselves (badges, alerts, soft buttons such as helm's
 * destructive button: `bg-destructive/10`, `dark:bg-destructive/20`), composited over these surfaces.
 */
const STATUS_TEXT = ['destructive', 'success', 'info', 'highlight'];
const TINTS = {
  light: { alpha: 0.1, over: ['background'] },
  dark: { alpha: 0.2, over: ['background', 'card'] },
} as const;
/**
 * Muted text also sits on the hover and selection fill: a hovered or selected list row keeps its
 * muted cells.
 */
const MUTED_ON_FILLS = ['accent', 'neat-chip-neutral'];
/** Each tinted tone's own color, the scale base its row tint is mixed from. */
const ROW_TINT_BASES = {
  success: SIMA_PALETTE.green,
  warning: NEAT_WARN_BASE,
  danger: NEAT_DANGER_BASE,
  info: SIMA_PALETTE.blue,
  highlight: NEAT_HIGHLIGHT_BASE,
} as const;
/** How much of its tone a row tint holds, mixed in OKLab over the content background. */
const ROW_TINT_SHARES = { light: 0.1, dark: 0.14 } as const;
/** The text a toned row carries: body text and muted text. */
const TEXT_ON_ROW_TINTS = ['foreground', 'muted-foreground'];
/**
 * A soft badge's text on its fill, each tone's row-tint accent: the tone's own color, warning's
 * text color where its own is a fill. The accents are opaque, so the pair is the same on the page,
 * a card and a dialog (where dark `--muted` and `--secondary` are the card's own color). A tinted
 * callout's text is the same color per tone, so its pairs on the callout tints reuse this table.
 */
const SOFT_BADGE_TEXT = {
  success: 'success',
  warning: 'neat-warning-text',
  danger: 'destructive',
  info: 'info',
  highlight: 'highlight',
} as const;
/**
 * The light tokens of 0.8.0, in order. Light mode keeps them exactly; what later releases add to
 * light (the highlight tone, the row tints) comes on top.
 */
const LIGHT_0_8_0 = {
  background: '#ffffff',
  foreground: '#010f0e',
  card: '#ffffff',
  'card-foreground': '#010f0e',
  popover: '#ffffff',
  'popover-foreground': '#010f0e',
  primary: '#b3541b',
  'primary-foreground': '#ffffff',
  'primary-hover': '#91400b',
  secondary: '#e8e9eb',
  'secondary-foreground': '#010f0e',
  muted: '#f3f4f5',
  'muted-foreground': '#4c5858',
  accent: '#e8e9eb',
  'accent-foreground': '#010f0e',
  destructive: '#ab2a22',
  'destructive-foreground': '#ffffff',
  success: '#0a692f',
  'success-foreground': '#ffffff',
  warning: '#e9a23b',
  'warning-foreground': '#010f0e',
  info: '#346498',
  'info-foreground': '#ffffff',
  border: '#cdd0d2',
  input: '#687272',
  ring: '#d26728',
  'chart-1': '#477fbc',
  'chart-2': '#837ab5',
  'chart-3': '#d26728',
  'chart-4': '#2a8c9a',
  'chart-5': '#214974',
  sidebar: '#ffffff',
  'sidebar-foreground': '#010f0e',
  'sidebar-primary': '#b3541b',
  'sidebar-primary-foreground': '#ffffff',
  'sidebar-accent': '#e8e9eb',
  'sidebar-accent-foreground': '#010f0e',
  'sidebar-border': '#cdd0d2',
  'sidebar-ring': '#d26728',
  'neat-video-scrim': '#010f0e99',
  'neat-video-scrim-foreground': '#ffffff',
};
/** Surface tokens of the dark scheme, which are grays of the neutral scale. */
const DARK_SURFACES = [
  'background',
  'card',
  'popover',
  'secondary',
  'muted',
  'muted-foreground',
  'accent',
  'border',
  'input',
  'sidebar',
  'sidebar-accent',
  'sidebar-border',
];
/** Hover fills (kit extensions) keep the resting fill's text color. */
const HOVER_FILLS = { 'primary-hover': 'primary-foreground' } as const;
/** Surfaces a hover or selection fill (`--accent`) sits on. */
const FILL_SURFACES = ['background', 'card', 'popover'];
/**
 * Non-text colors that identify a control or its state (WCAG 1.4.11): form-control boundaries
 * and focus indicators. They sit wherever text does, so they are measured on the text surfaces.
 */
const NON_TEXT = ['input', 'ring', 'sidebar-ring'];
/**
 * Translucent fills drawn over video rather than the theme's surfaces. Their text is measured over
 * the video extremes in a test of its own, not on the fill alone.
 */
const OVER_VIDEO = ['neat-video-scrim'];

/** The steps of a color scale, lightest to darkest. */
const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
const SURFACE_SCALES = { light: buildSurfaceScale(), dark: buildNeutralSurfaceScale() };
const HUES: Record<'blue' | 'purple' | 'orange' | 'teal', ColorScale> = {
  blue: buildColorScale(SIMA_PALETTE.blue),
  purple: buildColorScale(NEAT_HIGHLIGHT_BASE),
  orange: buildColorScale(NEAT_PRIMARY_BASE),
  teal: buildColorScale(NEAT_SERIES_TEAL_BASE),
};
/** The series' hues in order: series 1–4 are their line steps. */
const SERIES_HUES = ['blue', 'purple', 'orange', 'teal'] as const;

/**
 * The index into SCALE_STEPS of a scale's line step: the first step along the scheme's color walk
 * that reaches 3:1 on every text background, found here step by step rather than with the theme's
 * own `firstReadable`, so the spec does not repeat the code it checks.
 */
function lineStepIndex(scale: ColorScale, scheme: keyof typeof schemes): number {
  const { colorWalk, textBackgrounds } = CONTRAST_RULES[scheme];
  const surface = SURFACE_SCALES[scheme];
  for (const step of colorWalk) {
    if (
      textBackgrounds.every(
        (background) => contrastRatio(scale[step], surface[background]) >= MIN_NON_TEXT_CONTRAST,
      )
    ) {
      return SCALE_STEPS.indexOf(step);
    }
  }
  throw new Error(`No step of ${colorWalk.join(', ')} reaches ${MIN_NON_TEXT_CONTRAST}:1`);
}

/** The series values of a scheme as the spec states them: `offset` places down SCALE_STEPS from the line step. */
const seriesValue = (
  scheme: keyof typeof schemes,
  hue: (typeof SERIES_HUES)[number],
  offset = 0,
) => {
  const scale = HUES[hue];
  return scale[SCALE_STEPS[lineStepIndex(scale, scheme) + offset]].toLowerCase();
};

const SERIES_VALUES = {
  light: ['#477fbc', '#837ab5', '#d26728', '#2a8c9a', '#214974', '#afa6e2', '#f4a076', '#75acea'],
  dark: ['#75acea', '#afa6e2', '#e28250', '#55a3af', '#477fbc', '#d5d0fc', '#ffbd9c', '#b2d6ff'],
};

interface TextPair {
  label: string;
  foreground: string;
  background: string;
}

/**
 * Every text/background pair a scheme emits: each `--x-foreground` on `--x`, colored text on
 * every surface, and status text on its own tint.
 */
function textPairs(scheme: keyof typeof schemes): TextPair[] {
  const tokens = schemes[scheme];
  const pair = (foreground: string, background: string): TextPair => ({
    label: `${scheme}: --${foreground} on --${background}`,
    foreground: tokens.get(`--${foreground}`)!,
    background: tokens.get(`--${background}`)!,
  });
  const fillOf = (name: string) => name.replace(/-foreground$/, '');
  const ownFills = [...tokens.keys()]
    .map((name) => name.replace(/^--/, ''))
    .filter((name) => name.endsWith('-foreground') && tokens.has(`--${fillOf(name)}`))
    .filter((name) => !OVER_VIDEO.includes(fillOf(name)))
    .map((name) => pair(name, fillOf(name)));
  const onSurfaces = COLORED_TEXT.flatMap((text) =>
    TEXT_SURFACES.map((surface) => pair(text, surface)),
  );
  const { alpha, over } = TINTS[scheme];
  const onTints = STATUS_TEXT.flatMap((text) =>
    over.map((surface) => {
      const color = tokens.get(`--${text}`)!;
      return {
        label: `${scheme}: --${text} on --${text}/${alpha * 100} over --${surface}`,
        foreground: color,
        background: composite(color, alpha, tokens.get(`--${surface}`)!),
      };
    }),
  );
  const onHoverFills = Object.entries(HOVER_FILLS).map(([fill, text]) => pair(text, fill));
  const mutedOnFills = MUTED_ON_FILLS.map((fill) => pair('muted-foreground', fill));
  const onSoftBadges = Object.entries(SOFT_BADGE_TEXT).map(([tone, text]) =>
    pair(text, `neat-tint-${tone}-accent`),
  );
  // A callout's heading and text, and its icon, in the tone on the tone's own (lighter) tint.
  const onCalloutTints = Object.entries(SOFT_BADGE_TEXT).map(([tone, text]) =>
    pair(text, `neat-tint-${tone}`),
  );
  const onRowTints = Object.keys(ROW_TINT_BASES).flatMap((tone) =>
    [`neat-tint-${tone}`, `neat-tint-${tone}-accent`].flatMap((tint) =>
      TEXT_ON_ROW_TINTS.map((text) => pair(text, tint)),
    ),
  );
  return [
    pair('foreground', 'background'),
    ...ownFills,
    ...onHoverFills,
    ...mutedOnFills,
    ...onSurfaces,
    ...onTints,
    ...onRowTints,
    ...onCalloutTints,
    ...onSoftBadges,
  ];
}

describe('buildSpartanThemeCss', () => {
  it('puts light values on :root and dark values on :root.neat-dark', () => {
    expect([...rules.keys()]).toEqual([':root', DARK_SELECTOR]);
    expect(schemes.light.get('color-scheme')).toBe('light');
    expect(schemes.dark.get('color-scheme')).toBe('dark');
    expect(schemes.light.get('--background')).toBe(buildSurfaceScale()[0].toLowerCase());
    expect(schemes.dark.get('--background')).toBe(buildNeutralSurfaceScale()[950].toLowerCase());
    // Dark redefines every color, so nothing from light leaks into it; only the radius is shared.
    const lightColors = [...schemes.light.keys()].filter((name) => name !== '--radius');
    expect([...schemes.dark.keys()]).toEqual(lightColors);
  });

  it('keeps every light token of 0.8.0 exactly, in order', () => {
    const before = Object.keys(LIGHT_0_8_0);
    const light = [...schemes.light.entries()]
      .filter(([name]) => before.includes(name.replace(/^--/, '')))
      .map(([name, value]) => [name.replace(/^--/, ''), value]);
    expect(Object.fromEntries(light)).toEqual(LIGHT_0_8_0);
    expect(light.map(([name]) => name)).toEqual(before);
  });

  it('draws the dark surfaces in neutral near-black grays: page #101010, raised #1e1e1e, hover and borders #2e2e2e', () => {
    const dark = schemes.dark;
    expect(dark.get('--background')).toBe('#101010');
    for (const name of ['--card', '--popover', '--secondary', '--muted']) {
      expect(dark.get(name), name).toBe('#1e1e1e');
    }
    for (const name of ['--accent', '--border', '--sidebar-accent', '--sidebar-border']) {
      expect(dark.get(name), name).toBe('#2e2e2e');
    }
    expect(dark.get('--muted-foreground')).toBe('#b3b3b3');
    expect(dark.get('--input')).toBe('#929292');
    // Text on a colored fill is the page's near-black too, not the palette's dark teal.
    for (const name of ['--primary-foreground', '--success-foreground', '--warning-foreground']) {
      expect(dark.get(name), name).toBe('#101010');
    }
    for (const name of DARK_SURFACES) {
      const hex = dark.get(`--${name}`)!;
      expect(hex.slice(1, 3) === hex.slice(3, 5) && hex.slice(3, 5) === hex.slice(5, 7), name).toBe(
        true,
      );
    }
  });

  it('mixes each tone’s row tint in OKLab over the content background: 10% in light, 14% in dark', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const [tone, base] of Object.entries(ROW_TINT_BASES)) {
        expect(tokens.get(`--neat-tint-${tone}`), `${scheme}: ${tone}`).toBe(
          mixOklab(base, ROW_TINT_SHARES[scheme], tokens.get('--background')!).toLowerCase(),
        );
      }
      // Neutral is the untinted row: it has no tint of its own.
      expect(tokens.has('--neat-tint-neutral'), scheme).toBe(false);
    }
  });

  it('mixes each tinted tone’s callout border half way from its color toward --border, opaque', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const own: Record<string, string> = {
        success: tokens.get('--success')!,
        warning: tokens.get('--warning')!,
        danger: tokens.get('--destructive')!,
        info: tokens.get('--info')!,
        highlight: tokens.get('--highlight')!,
      };
      for (const [tone, color] of Object.entries(own)) {
        const border = tokens.get(`--neat-callout-border-${tone}`)!;
        expect(border, `${scheme}: ${tone}`).toBe(
          mixOklab(color, 0.5, tokens.get('--border')!).toLowerCase(),
        );
        expect(border).toMatch(/^#[0-9a-f]{6}$/);
      }
      expect(tokens.has('--neat-callout-border-neutral'), scheme).toBe(false);
    }
  });

  it('mixes every row tint opaque, so a soft badge or a toned row reads the same on the page, a card and a dialog', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const tone of Object.keys(ROW_TINT_BASES)) {
        for (const name of [`--neat-tint-${tone}`, `--neat-tint-${tone}-accent`]) {
          expect(tokens.get(name), `${scheme}: ${name}`).toMatch(/^#[0-9a-f]{6}$/);
        }
      }
    }
  });

  it(`gives each row tint a hover and selection fill of more of its tone, visible on the tint (${MIN_FILL_CONTRAST}:1)`, () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const tone of Object.keys(ROW_TINT_BASES)) {
        const tint = tokens.get(`--neat-tint-${tone}`)!;
        const accent = tokens.get(`--neat-tint-${tone}-accent`)!;
        const background = tokens.get('--background')!;
        expect(contrastRatio(accent, tint), `${scheme}: ${tone}`).toBeGreaterThanOrEqual(
          MIN_FILL_CONTRAST,
        );
        // More of the tone: further from the background than the resting tint.
        expect(contrastRatio(accent, background), `${scheme}: ${tone}`).toBeGreaterThan(
          contrastRatio(tint, background),
        );
      }
    }
  });

  it('uses the same primary steps as the contrast rules: light #b3541b, dark #e28250', () => {
    expect(schemes.light.get('--primary')).toBe('#b3541b');
    expect(schemes.dark.get('--primary')).toBe('#e28250');
  });

  it('every foreground/background pair it emits reaches 4.5:1 in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const pairs = textPairs(scheme);
      const labels = pairs.map((pair) => pair.label);
      // The kit extensions and the tints take part, so a missing one cannot pass silently.
      for (const fill of ['primary', 'destructive', 'success', 'warning', 'info', 'highlight']) {
        expect(labels).toContain(`${scheme}: --${fill}-foreground on --${fill}`);
      }
      expect(labels).toContain(`${scheme}: --primary-foreground on --primary-hover`);
      expect(labels).toContain(`${scheme}: --muted-foreground on --accent`);
      expect(labels).toContain(`${scheme}: --muted-foreground on --neat-chip-neutral`);
      expect(labels).toContain(`${scheme}: --neat-warning-text on --card`);
      for (const tone of Object.keys(ROW_TINT_BASES)) {
        for (const text of TEXT_ON_ROW_TINTS) {
          expect(labels).toContain(`${scheme}: --${text} on --neat-tint-${tone}`);
          expect(labels).toContain(`${scheme}: --${text} on --neat-tint-${tone}-accent`);
        }
      }
      for (const [tone, text] of Object.entries(SOFT_BADGE_TEXT)) {
        expect(labels).toContain(`${scheme}: --${text} on --neat-tint-${tone}-accent`);
      }
      expect(labels.filter((label) => label.includes('/'))).toHaveLength(
        STATUS_TEXT.length * TINTS[scheme].over.length,
      );
      for (const { label, foreground, background } of pairs) {
        expect(contrastRatio(foreground, background), label).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('warning is #e9a23b in both schemes, with the scheme’s darkest surface as text (#010f0e, #101010), at least 4.5:1', () => {
    const text = { light: '#010f0e', dark: '#101010' };
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      expect(tokens.get('--warning'), scheme).toBe('#e9a23b');
      expect(tokens.get('--warning-foreground'), scheme).toBe(text[scheme]);
      expect(
        contrastRatio(tokens.get('--warning-foreground')!, tokens.get('--warning')!),
        scheme,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it(`mixes the neutral chip's fill a step further from the background than --accent, as little as shows on --card and --background (${MIN_CHIP_FILL_CONTRAST}:1) and on --accent (${MIN_FILL_CONTRAST}:1): light #d8dadc, dark #383838`, () => {
    // Dark --muted is the card's own #1e1e1e, so a neutral chip on --muted vanished on a card; the
    // accent step alone would vanish on a hovered or selected list row, whose fill is --accent.
    const steps = { light: [100, 200], dark: [800, 700] } as const;
    const shareStep = 0.1;
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const [from, to] = steps[scheme].map((step) => SURFACE_SCALES[scheme][step]);
      expect(from.toLowerCase(), `${scheme}: mixed from the accent step`).toBe(
        tokens.get('--accent'),
      );
      const shows = (color: string) =>
        ['--card', '--background'].every(
          (surface) => contrastRatio(color, tokens.get(surface)!) >= MIN_CHIP_FILL_CONTRAST,
        ) && contrastRatio(color, tokens.get('--accent')!) >= MIN_FILL_CONTRAST;
      const shares = Array.from({ length: 1 / shareStep }, (_, i) => (i + 1) * shareStep);
      const share = shares.find((candidate) => shows(mixOklab(to, candidate, from)));
      expect(share, scheme).toBeDefined();
      expect(tokens.get('--neat-chip-neutral'), scheme).toBe(
        mixOklab(to, share!, from).toLowerCase(),
      );
    }
    expect(schemes.light.get('--neat-chip-neutral')).toBe('#d8dadc');
    expect(schemes.dark.get('--neat-chip-neutral')).toBe('#383838');
  });

  it('gives empty tracks and quiet stretches a fill that shows on a card: --muted in light, the neutral chip fill in dark', () => {
    expect(schemes.light.get('--neat-track')).toBe(schemes.light.get('--muted'));
    expect(schemes.dark.get('--neat-track')).toBe(schemes.dark.get('--neat-chip-neutral'));
    expect(
      contrastRatio(schemes.dark.get('--neat-track')!, schemes.dark.get('--card')!),
    ).toBeGreaterThanOrEqual(MIN_CHIP_FILL_CONTRAST);
  });

  it(`gives the gauge's track the first surface step out from the background that shows on --background and --card (${MIN_FILL_CONTRAST}:1) with the value's arc (--neat-line) at ${MIN_NON_TEXT_CONTRAST}:1 on it: light #e8e9eb, dark #2e2e2e`, () => {
    // Dark --muted is the card's own color, so a track in it vanished on a card; light --muted is
    // too faint on white (1.1:1). The track is decoration, the arc over it is the value.
    const walks = {
      light: [50, 100, 200, 300, 400],
      dark: [900, 800, 700, 600, 500],
    } as const;
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const line = tokens.get('--neat-line')!;
      const surfaces = ['--background', '--card'].map((name) => tokens.get(name)!);
      const fits = (color: string) =>
        surfaces.every((surface) => contrastRatio(color, surface) >= MIN_FILL_CONTRAST) &&
        contrastRatio(line, color) >= MIN_NON_TEXT_CONTRAST;
      const step = walks[scheme].find((candidate) => fits(SURFACE_SCALES[scheme][candidate]));
      expect(step, scheme).toBeDefined();
      const track = tokens.get('--neat-gauge-track')!;
      expect(track, scheme).toBe(SURFACE_SCALES[scheme][step!].toLowerCase());
      // The arc reads as the value on the track, on the page and on a card.
      for (const under of [track, ...surfaces]) {
        expect(
          contrastRatio(line, under),
          `${scheme}: --neat-line on ${under}`,
        ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
      }
      // The arc takes its zone's color, so those read on the track, on the page and on a card.
      for (const zone of ['--neat-line-warning', '--neat-line-danger']) {
        for (const surface of [track, ...surfaces]) {
          expect(
            contrastRatio(tokens.get(zone)!, surface),
            `${scheme}: ${zone} on ${surface}`,
          ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
        }
      }
    }
    expect(schemes.light.get('--neat-gauge-track')).toBe('#e8e9eb');
    expect(schemes.dark.get('--neat-gauge-track')).toBe('#2e2e2e');
  });

  it(`holds the gauge's result colors to ${MIN_NON_TEXT_CONTRAST}:1 on the page, a card and the gauge track, in both schemes: the line and its zones, the primary and series 1 to 5`, () => {
    // The sweep is a graphic over the gauge track, and the figure in the result color is large
    // text on the page or a card, so 3:1 holds for both. The figure is 17cqw at weight 600, which
    // reaches 24 px (large text at any weight) from a gauge width of about 140 px; the result's
    // small label stays --muted-foreground. Series 6 to 8 are not offered: in light they are
    // below 3:1 on the page (the series shortfall pinned below).
    const RESULT_COLORS = [
      '--neat-line',
      '--neat-line-warning',
      '--neat-line-danger',
      '--primary',
      ...[1, 2, 3, 4, 5].map((n) => `--neat-series-${n}`),
    ];
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const color of RESULT_COLORS) {
        for (const surface of ['--background', '--card', '--neat-gauge-track']) {
          expect(
            contrastRatio(tokens.get(color)!, tokens.get(surface)!),
            `${scheme}: ${color} on ${surface}`,
          ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
        }
      }
    }
  });

  it('gives a video tile a fill of its own that shows on the page and on a card: --muted in light, as the tile had, the neutral chip fill in dark', () => {
    expect(schemes.light.get('--neat-video-surface')).toBe(schemes.light.get('--muted'));
    expect(schemes.dark.get('--neat-video-surface')).toBe(schemes.dark.get('--neat-chip-neutral'));
    // Dark --muted is the card's own color, so a tile on a card vanished in it.
    expect(schemes.dark.get('--muted')).toBe(schemes.dark.get('--card'));
    for (const surface of ['--card', '--background']) {
      expect(
        contrastRatio(schemes.dark.get('--neat-video-surface')!, schemes.dark.get(surface)!),
        surface,
      ).toBeGreaterThanOrEqual(MIN_CHIP_FILL_CONTRAST);
    }
  });

  it('gives warning a text color: its line mixed toward --foreground by the least 5% step that reads at 4.5:1 on the warning tints', () => {
    const shareStep = 0.05;
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const line = tokens.get('--neat-line-warning')!;
      const foreground = tokens.get('--foreground')!;
      const tints = ['--neat-tint-warning', '--neat-tint-warning-accent'].map((name) =>
        tokens.get(name)!,
      );
      const reads = (color: string) => tints.every((tint) => contrastRatio(color, tint) >= 4.5);
      const shares = Array.from({ length: 1 / shareStep + 1 }, (_, i) => i * shareStep);
      const share = shares.find((candidate) => reads(mixOklab(foreground, candidate, line)));
      expect(share, scheme).toBeDefined();
      expect(tokens.get('--neat-warning-text'), scheme).toBe(
        mixOklab(foreground, share!, line).toLowerCase(),
      );
    }
    // Dark's line already reads on its tints, so dark's text is the line itself.
    expect(schemes.dark.get('--neat-warning-text')).toBe(schemes.dark.get('--neat-line-warning'));
  });

  it('steps the primary hover one place further from the background than the primary', () => {
    // Stated as a relation, so it holds for any NEAT_PRIMARY_BASE the theme checkpoint picks.
    const scale = buildColorScale(NEAT_PRIMARY_BASE);
    for (const scheme of ['light', 'dark'] as const) {
      const walk = CONTRAST_RULES[scheme].colorWalk;
      const primary = schemes[scheme].get('--primary');
      const index = walk.findIndex((step) => scale[step].toLowerCase() === primary);
      expect(index, `${scheme}: --primary is a step of the walk`).toBeGreaterThanOrEqual(0);
      expect(schemes[scheme].get('--primary-hover'), scheme).toBe(
        scale[along(walk, index, 1)].toLowerCase(),
      );
    }
  });

  it('keeps the hover and selection fill (--accent) visible on every surface it sits on', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const surface of FILL_SURFACES) {
        const ratio = contrastRatio(tokens.get('--accent')!, tokens.get(`--${surface}`)!);
        expect(ratio, `${scheme}: --accent on --${surface}`).toBeGreaterThanOrEqual(
          MIN_FILL_CONTRAST,
        );
      }
    }
  });

  it(`form-control boundaries and focus rings reach ${MIN_NON_TEXT_CONTRAST}:1 on every surface text sits on`, () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const name of NON_TEXT) {
        for (const surface of TEXT_SURFACES) {
          const ratio = contrastRatio(tokens.get(`--${name}`)!, tokens.get(`--${surface}`)!);
          expect(ratio, `${scheme}: --${name} on --${surface}`).toBeGreaterThanOrEqual(
            MIN_NON_TEXT_CONTRAST,
          );
        }
      }
    }
  });

  it('makes the video scrim of the palette text color in both schemes: video looks the same in either', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(schemes[scheme].get('--neat-video-scrim')!.slice(0, 7), scheme).toBe(
        SIMA_PALETTE.text.toLowerCase(),
      );
    }
  });

  it('keeps text on the video scrim readable over any video, from black to white', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const scrim = tokens.get('--neat-video-scrim')!;
      const text = tokens.get('--neat-video-scrim-foreground')!;
      expect(scrim, `${scheme}: the scrim is #rrggbbaa`).toMatch(/^#[0-9a-f]{8}$/);
      const color = scrim.slice(0, 7);
      const alpha = parseInt(scrim.slice(7), 16) / 255;
      expect(alpha, `${scheme}: the scrim lets the video show through`).toBeLessThan(1);
      // The scrim's text is light, so white video is the worst case; black is checked as well so
      // a dark text color could not pass.
      for (const video of ['#000000', '#ffffff']) {
        const ratio = contrastRatio(text, composite(color, alpha, video));
        expect(ratio, `${scheme}: scrim text over ${video}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('holds the quiet note on an empty video tile to 4.5:1 in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      expect(
        contrastRatio(tokens.get('--muted-foreground')!, tokens.get('--neat-video-surface')!),
        scheme,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('dims a stopped tile’s frame so white text reads even over a frame that was white', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const brightness = Number(schemes[scheme].get('--neat-video-frost-brightness'));
      expect(brightness, `${scheme}: a number from 0 to 1`).toBeGreaterThan(0);
      expect(brightness).toBeLessThanOrEqual(1);
      expect(brightness, `${scheme}: the same stated value in both`).toBe(VIDEO_FROST_BRIGHTNESS);
      // The filter multiplies the sRGB channels, so white becomes the gray (b, b, b).
      const channel = Math.round(brightness * 255)
        .toString(16)
        .padStart(2, '0');
      const frame = `#${channel}${channel}${channel}`;
      expect(
        contrastRatio(schemes[scheme].get('--neat-video-scrim-foreground')!, frame),
        `${scheme}: white text over a white frame at brightness ${brightness}`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives the live dot a red that reads at 3:1 on the page and on the video scrim, over black to mid-gray video', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const live = tokens.get('--neat-live')!;
      const scrim = tokens.get('--neat-video-scrim')!;
      const alpha = parseInt(scrim.slice(7), 16) / 255;
      const surface = SURFACE_SCALES[scheme];
      for (const step of CONTRAST_RULES[scheme].textBackgrounds) {
        expect(
          contrastRatio(live, surface[step]),
          `${scheme}: on surface ${step}`,
        ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
      }
      // A red is darker than light video: past mid gray no red reaches 3:1 on the scrim and on a
      // white page at once, so the badge's word ("Live") carries the state there.
      for (const video of ['#000000', '#808080']) {
        const backdrop = composite(scrim.slice(0, 7), alpha, video);
        expect(
          contrastRatio(live, backdrop),
          `${scheme}: on the scrim over ${video}`,
        ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
      }
    }
    // Light `--destructive` does not, on the scrim: the reason the dot has a token of its own.
    const scrim = schemes.light.get('--neat-video-scrim')!;
    const alpha = parseInt(scrim.slice(7), 16) / 255;
    expect(
      contrastRatio(
        schemes.light.get('--destructive')!,
        composite(scrim.slice(0, 7), alpha, '#808080'),
      ),
    ).toBeLessThan(MIN_NON_TEXT_CONTRAST);
  });

  it("emits the glow's bright head, white in both schemes as in the mockup it was chosen from", () => {
    expect(schemes.light.get('--neat-glow-head')).toBe('#ffffff');
    expect(schemes.dark.get('--neat-glow-head')).toBe('#ffffff');
  });

  it(`tints the sentence being read aloud with the primary over the background, standing apart from it (${MIN_FILL_CONTRAST}:1) with the reply's text reading on it at 4.5:1`, () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const tint = tokens.get('--neat-speech-tint')!;
      const background = tokens.get('--background')!;
      expect(contrastRatio(tint, background), scheme).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
      expect(contrastRatio(tokens.get('--foreground')!, tint), scheme).toBeGreaterThanOrEqual(4.5);
      // A reply can sit on a card: the tint is the primary at the same share over the card.
      const onCard = mixOklab(
        tokens.get('--primary')!,
        SPEECH_TINT_SHARE[scheme],
        tokens.get('--card')!,
      );
      expect(
        contrastRatio(tokens.get('--foreground')!, onCard),
        `${scheme} on a card`,
      ).toBeGreaterThanOrEqual(4.5);
      // Brighter than the 14 % it was mixed at before, which was too dim in both schemes.
      const before = mixOklab(tokens.get('--primary')!, 0.14, background);
      expect(contrastRatio(tint, background), scheme).toBeGreaterThan(
        contrastRatio(before, background) * 1.1,
      );
    }
  });

  it(`fills a question as helm's tinted bubble does, standing apart from the page and a card (${MIN_FILL_CONTRAST}:1) with the text reading on it at 4.5:1`, () => {
    // Helm's recipe, `oklch(from var(--primary) L calc(c*0.4) h)`: the primary's hue at 40 % of
    // its chroma, at lightness 0.93 in light and 0.3 in dark, brought into sRGB by its chroma.
    const lightness = { light: 0.93, dark: 0.3 };
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const fill = tokens.get('--neat-question-fill')!;
      const primary = hexToOklch(tokens.get('--primary')!);
      const made = hexToOklch(fill);
      expect(made.l, scheme).toBeCloseTo(lightness[scheme], 2);
      // A hex color's 8-bit channels move a pale color's hue by a degree or two.
      expect(Math.abs(made.h - primary.h), scheme).toBeLessThan(3);
      // Helm's chroma, or as much of it as sRGB holds at that lightness and hue (light's is out).
      const asked = primary.c * 0.4;
      const fits = isInSrgbGamut({ l: lightness[scheme], c: asked, h: primary.h });
      if (fits) expect(made.c, scheme).toBeCloseTo(asked, 2);
      else {
        expect(made.c, scheme).toBeLessThan(asked);
        const more = { l: lightness[scheme], c: made.c + 0.005, h: primary.h };
        expect(isInSrgbGamut(more), scheme).toBe(false);
      }
      for (const surface of ['--background', '--card']) {
        expect(
          contrastRatio(fill, tokens.get(surface)!),
          `${scheme} ${surface}`,
        ).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
      }
      expect(contrastRatio(tokens.get('--foreground')!, fill), scheme).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('--neat-picture-dim is the same in both schemes', () => {
    // Black at 35 % over a picture being read (the viewfinder), which looks the same in both.
    expect(schemes.light.get('--neat-picture-dim')).toBe('#00000059');
    expect(schemes.dark.get('--neat-picture-dim')).toBe(schemes.light.get('--neat-picture-dim'));
  });

  it('takes the live red from the danger scale, the same in both schemes, as video is', () => {
    const danger = buildColorScale(NEAT_DANGER_BASE);
    expect(schemes.light.get('--neat-live')).toBe(danger[400].toLowerCase());
    expect(schemes.dark.get('--neat-live')).toBe(schemes.light.get('--neat-live'));
  });

  it("Spartan's --chart-1 to --chart-5 are the first five series, in both schemes", () => {
    for (const scheme of Object.values(schemes)) {
      for (const n of [1, 2, 3, 4, 5]) {
        expect(scheme.get(`--chart-${n}`)).toBe(scheme.get(`--neat-series-${n}`));
      }
    }
  });

  it('series 1–4 are the first step of blue, purple, orange and teal that reaches 3:1 on every text background, in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const { textBackgrounds } = CONTRAST_RULES[scheme];
      SERIES_HUES.forEach((hue, i) => {
        const value = schemes[scheme].get(`--neat-series-${i + 1}`);
        expect(value, `${scheme}: ${hue}`).toBe(seriesValue(scheme, hue));
        for (const background of textBackgrounds) {
          const ratio = contrastRatio(value!, SURFACE_SCALES[scheme][background]);
          expect(
            ratio,
            `${scheme}: series ${i + 1} on surface ${background}`,
          ).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
        }
      });
    }
  });

  it('series 5 is blue two steps darker than series 1; series 6–8 are purple, orange and blue two steps lighter than their line steps', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      expect(tokens.get('--neat-series-5'), scheme).toBe(seriesValue(scheme, 'blue', 2));
      expect(tokens.get('--neat-series-6'), scheme).toBe(seriesValue(scheme, 'purple', -2));
      expect(tokens.get('--neat-series-7'), scheme).toBe(seriesValue(scheme, 'orange', -2));
      expect(tokens.get('--neat-series-8'), scheme).toBe(seriesValue(scheme, 'blue', -2));
    }
  });

  it('series values: light #477fbc #837ab5 #d26728 #2a8c9a #214974 #afa6e2 #f4a076 #75acea; dark #75acea #afa6e2 #e28250 #55a3af #477fbc #d5d0fc #ffbd9c #b2d6ff', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const values = SERIES_VALUES[scheme].map((_, i) =>
        schemes[scheme].get(`--neat-series-${i + 1}`),
      );
      expect(values, scheme).toEqual(SERIES_VALUES[scheme]);
    }
  });

  it('pins the known shortfall: light series 6–8 are the lighter shades, below 3:1 on white (2.2, 2.1 and 2.4:1), and every other series reaches 3:1', () => {
    // Deliberate, chosen by eye: the lighter shades are stacked fills whose values the legend
    // carries as text. A change to this must be as deliberate, so this test names the shortfall.
    const below = (scheme: keyof typeof schemes) =>
      SERIES_VALUES[scheme]
        .map((_, i) => i + 1)
        .filter(
          (n) =>
            contrastRatio(
              schemes[scheme].get(`--neat-series-${n}`)!,
              schemes[scheme].get('--background')!,
            ) < MIN_NON_TEXT_CONTRAST,
        );
    expect(below('light')).toEqual([6, 7, 8]);
    expect(below('dark')).toEqual([]);
    const ratios = [6, 7, 8].map((n) =>
      contrastRatio(schemes.light.get(`--neat-series-${n}`)!, schemes.light.get('--background')!),
    );
    expect(ratios.map((ratio) => ratio.toFixed(1))).toEqual(['2.2', '2.1', '2.4']);
  });

  it('neat-line is series 1, neat-line-danger is --destructive, and neat-line-warning reaches 3:1 on every text background', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      expect(tokens.get('--neat-line'), scheme).toBe(tokens.get('--neat-series-1'));
      expect(tokens.get('--neat-line-danger'), scheme).toBe(tokens.get('--destructive'));
      for (const background of CONTRAST_RULES[scheme].textBackgrounds) {
        const ratio = contrastRatio(
          tokens.get('--neat-line-warning')!,
          SURFACE_SCALES[scheme][background],
        );
        expect(ratio, `${scheme}: warning line on surface ${background}`).toBeGreaterThanOrEqual(
          MIN_NON_TEXT_CONTRAST,
        );
      }
    }
    // The first step of the warning scale that does, which --warning (a fill, 2.2:1 on white) is not.
    expect(schemes.light.get('--neat-line-warning')).toBe('#9d6812');
    expect(schemes.dark.get('--neat-line-warning')).toBe('#f2b35f');
  });

  it('neat-line-warning and neat-line-danger reach 4.5:1 as text on --background and --card, which is how the heatmap writes a row end', () => {
    // neat-line itself is line strength (4.2:1 on white), so the heatmap writes a default end in
    // --foreground; only these two line tokens are used as text.
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      for (const line of ['neat-line-warning', 'neat-line-danger']) {
        for (const surface of ['background', 'card']) {
          expect(
            contrastRatio(tokens.get(`--${line}`)!, tokens.get(`--${surface}`)!),
            `${scheme}: ${line} on --${surface}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it(`neat-heat-low shows on --background and --card (${MIN_FILL_CONTRAST}:1) and neat-heat-high reaches ${MIN_NON_TEXT_CONTRAST}:1 on neat-heat-low, in both schemes`, () => {
    const blue = HUES.blue;
    const ends = { light: [100, 800], dark: [900, 300] } as const;
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const low = tokens.get('--neat-heat-low')!;
      const high = tokens.get('--neat-heat-high')!;
      expect(low, scheme).toBe(blue[ends[scheme][0]].toLowerCase());
      expect(high, scheme).toBe(blue[ends[scheme][1]].toLowerCase());
      for (const surface of ['background', 'card']) {
        expect(
          contrastRatio(low, tokens.get(`--${surface}`)!),
          `${scheme}: low on --${surface}`,
        ).toBeGreaterThanOrEqual(MIN_FILL_CONTRAST);
      }
      expect(contrastRatio(high, low), scheme).toBeGreaterThanOrEqual(MIN_NON_TEXT_CONTRAST);
    }
  });

  it('gives each kind of code text a color that reads at 4.5:1 on the code block’s --muted fill and on its mark tint, comments in --muted-foreground', () => {
    const kinds = [
      'keyword',
      'string',
      'comment',
      'constant',
      'type',
      'function',
      'property',
      'tag',
    ];
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const code = [...tokens.keys()].filter(
        (name) => name.startsWith('--neat-code-') && name !== '--neat-code-mark',
      );
      expect(code, scheme).toEqual(kinds.map((kind) => `--neat-code-${kind}`));
      expect(tokens.get('--neat-code-comment'), scheme).toBe(tokens.get('--muted-foreground'));
      for (const name of code) {
        for (const fill of ['--muted', '--neat-code-mark']) {
          expect(
            contrastRatio(tokens.get(name)!, tokens.get(fill)!),
            `${scheme}: ${name} on ${fill}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it(`gives the code block a mark tint that shows on its --muted fill (${MIN_FILL_CONTRAST}:1), on which marked text reads at 4.5:1, and dims the rest to --muted-foreground, which reads at 4.5:1 on the fill`, () => {
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const mark = tokens.get('--neat-code-mark')!;
      expect(contrastRatio(mark, tokens.get('--muted')!), scheme).toBeGreaterThanOrEqual(
        MIN_FILL_CONTRAST,
      );
      expect(contrastRatio(tokens.get('--foreground')!, mark), scheme).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens.get('--muted-foreground')!, tokens.get('--muted')!),
        scheme,
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('code colors: light #4b456e #0a692f #4c5858 #91400b #0e5e69 #214974 #041f3b #ab2a22, mark #d8d7ed; dark #afa6e2 #7dc88d #b3b3b3 #f4a076 #7cbcc7 #75acea #b2d6ff #f48577, mark #3a3947', () => {
    const values = (scheme: keyof typeof schemes) =>
      [...schemes[scheme].entries()]
        .filter(([name]) => name.startsWith('--neat-code-'))
        .map(([, value]) => value);
    expect(values('light')).toEqual([
      '#4b456e',
      '#0a692f',
      '#4c5858',
      '#91400b',
      '#0e5e69',
      '#214974',
      '#041f3b',
      '#ab2a22',
      '#d8d7ed',
    ]);
    expect(values('dark')).toEqual([
      '#afa6e2',
      '#7dc88d',
      '#b3b3b3',
      '#f4a076',
      '#7cbcc7',
      '#75acea',
      '#b2d6ff',
      '#f48577',
      '#3a3947',
    ]);
  });

  it("makes the map's labels readable on its land and water, its road, trees and barriers show on the land, and its halo the land", () => {
    const MAP_TOKENS = [
      'land',
      'land-alt',
      'green',
      'water',
      'building',
      'building-line',
      'road',
      'road-casing',
      'road-major',
      'road-medium',
      'path',
      'rail',
      'boundary',
      'tree',
      'barrier',
      'hillshade-shadow',
      'hillshade-highlight',
      'hillshade-accent',
      'label',
      'label-muted',
      'label-water',
      'label-halo',
      'route',
      'route-casing',
      'route-driven',
      'route-alternative',
      'waypoint',
      'waypoint-text',
    ];
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = schemes[scheme];
      const map = (name: string) => tokens.get(`--neat-map-${name}`)!;
      for (const name of MAP_TOKENS) expect(map(name), `${scheme}: ${name}`).toBeDefined();
      for (const label of ['label', 'label-muted']) {
        // A label can sit on a fully shaded or lit slope as well as on a ground.
        for (const ground of [
          'land',
          'land-alt',
          'green',
          'hillshade-shadow',
          'hillshade-highlight',
        ]) {
          expect(
            contrastRatio(map(label), map(ground)),
            `${scheme}: ${label} on ${ground}`,
          ).toBeGreaterThanOrEqual(MIN_CONTRAST);
        }
      }
      expect(
        contrastRatio(map('label-water'), map('water')),
        `${scheme}: label-water on water`,
      ).toBeGreaterThanOrEqual(MIN_CONTRAST);
      // The shadow darkens the land and the highlight lightens it, in both schemes.
      const luminance = ['hillshade-shadow', 'hillshade-accent', 'land', 'hillshade-highlight'].map(
        (name) => relativeLuminance(map(name)),
      );
      for (let i = 1; i < luminance.length; i++) {
        expect(luminance[i], `${scheme}: luminance step ${i}`).toBeGreaterThan(luminance[i - 1]);
      }
      // A route reads on the land and a road, and through its casing on a major road; its
      // alternative on the land, a waypoint's number on its mark, a passed one's (drawn in the
      // label's color) on the driven part's fill, and the direction marks (drawn in the casing's
      // color) on the route ahead and driven; the driven part stands apart from the part ahead.
      for (const name of ['route', 'route-casing', 'route-alternative', 'waypoint']) {
        const hex = map(name);
        const red = Number.parseInt(hex.slice(1, 3), 16);
        const blue = Number.parseInt(hex.slice(5, 7), 16);
        expect(blue, `${scheme}: ${name} uses the blue palette`).toBeGreaterThan(red);
      }
      expect(map('waypoint'), scheme).toBe(map('route'));
      const routeFloors: [string, string, number][] = [
        ['route', 'land', 3],
        ['route', 'road', 3],
        ['route-casing', 'road-major', 3],
        ['route', 'route-casing', 3],
        ['route-alternative', 'land', 3],
        ['waypoint-text', 'waypoint', MIN_CONTRAST],
        ['label', 'route-driven', MIN_CONTRAST],
        ['route-casing', 'route-driven', 3],
        ['route', 'route-driven', 1.5],
      ];
      for (const [line, ground, floor] of routeFloors) {
        expect(
          contrastRatio(map(line), map(ground)),
          `${scheme}: ${line} on ${ground}`,
        ).toBeGreaterThanOrEqual(floor);
      }
      expect(map('label-halo'), scheme).toBe(map('land'));
      expect(
        contrastRatio(map('road-major'), map('land')),
        `${scheme}: road-major on land`,
      ).toBeGreaterThanOrEqual(1.5);
      // The extras: a tree's crown shows clearly on the land and still on a park, a fence or a
      // wall on the land as a line does, apart from a building's outline.
      const floors: [string, string, number][] = [
        ['tree', 'land', 1.8],
        ['tree', 'green', 1.5],
        ['barrier', 'land', 3.5],
        ['barrier', 'building-line', 1.6],
      ];
      for (const [line, ground, floor] of floors) {
        expect(
          contrastRatio(map(line), map(ground)),
          `${scheme}: ${line} on ${ground}`,
        ).toBeGreaterThanOrEqual(floor);
      }
    }
  });

  it('tokens.generated.css matches buildSpartanThemeCss (run `npm run theme:emit` on failure)', () => {
    expect(generated).toBe(buildSpartanThemeCss(NEAT_DARK_CLASS));
  });
});
