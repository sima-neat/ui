import {
  buildColorScale,
  buildNeutralSurfaceScale,
  buildSurfaceScale,
  fitToSrgb,
  type ColorScale,
  type ColorStep,
  type SurfaceScale,
} from './color-scale';
import { composite, contrastRatio, hexToOklch, mixOklab, oklchToHex, withAlpha } from './color';
import {
  along,
  CONTRAST_RULES,
  firstReadable,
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
import type { NeatColorScheme } from './theme.service';
import type { NeatTone } from './tone';

/** Spartan's corner radius; its preset derives the sm to 4xl radii from it. */
const RADIUS = '0.5rem';

/** Surface steps for the roles that carry no contrast rule of their own, per scheme. */
interface SurfaceRoles {
  /** Cards and popovers: the content background in light, the raised surface in dark. */
  readonly raised: ColorStep;
  /** Subdued areas that still carry (muted) text, so one of the scheme's text backgrounds. */
  readonly muted: ColorStep;
  readonly secondary: ColorStep;
  /**
   * Hover and selection fills: they must stay visible on the content background and on raised
   * surfaces (cards, popovers), so in dark it is a step above the raised surface.
   */
  readonly accent: ColorStep;
  /** Dividers and card outlines: decoration, so no contrast rule (form controls use `--input`). */
  readonly border: ColorStep;
}

const SURFACE_ROLES: Record<NeatColorScheme, SurfaceRoles> = {
  light: { raised: 0, muted: 50, secondary: 100, accent: 100, border: 200 },
  dark: { raised: 900, muted: 900, secondary: 900, accent: 800, border: 800 },
};
/**
 * Each scheme's surfaces: the brand ramp in light; in dark, the neutral ramp, so the dark page is a
 * near-black gray rather than a step towards the palette text's teal.
 */
const SURFACES: Record<NeatColorScheme, SurfaceScale> = {
  light: buildSurfaceScale(),
  dark: buildNeutralSurfaceScale(),
};
/**
 * How much of the video a video tile's scrim (its bars, a stopped frame) covers. Its text must
 * reach 4.5:1 over white video, the worst case for light text, which needs at least 0.57.
 */
const VIDEO_SCRIM_ALPHA = 0.6;
/**
 * The dim over a picture the viewfinder reads (a picture motion of the chat transcript): black at
 * 35 %, as in the mockup it was chosen from, the same in both schemes since a picture is.
 */
const PICTURE_DIM = withAlpha('#000000', 0.35);
/**
 * The CSS `brightness()` of a stopped tile's frosted last frame, the same in both schemes like the
 * video itself. The filter multiplies the sRGB channels, so a white frame (the worst case, since
 * blur averages) becomes gray (b, b, b), and the white text on it needs that gray's relative
 * luminance at most 0.1833 for 4.5:1: b up to about 0.46, so 0.45. It is a token, not a literal in
 * the tile's stylesheet, so the theme spec can hold it to that claim.
 */
export const VIDEO_FROST_BRIGHTNESS = 0.45;
/**
 * The video the live dot is held to under the scrim: black and mid gray. A red is darker than light
 * video, and past mid gray no red reaches the non-text minimum on the scrim and on a white page at
 * once; there the badge's word ("Live") carries the state.
 */
const LIVE_VIDEO = ['#000000', '#808080'] as const;
/** The danger steps searched for the live red, from the base outwards, lighter first. */
const LIVE_WALK = [500, 400, 600, 300, 700] as const;
/** How many of the series Spartan's `--chart-N` tokens alias: its parts draw with five. */
const SPARTAN_CHART_COUNT = 5;

/** The tones that tint a row; a neutral row is untinted. */
type TintedTone = Exclude<NeatTone, 'neutral'>;
/** How much of its tone a row tint holds, mixed in OKLab over the content background. */
const ROW_TINT_SHARE: Record<NeatColorScheme, number> = { light: 0.1, dark: 0.14 };
/**
 * The step by which a row tint's hover and selection fill takes more of its tone than the tint,
 * from the tint's share on, until it shows on the tint (MIN_FILL_CONTRAST). Fine enough that each
 * tone gets about the least that shows, as a plain row's `--accent` does on the page.
 */
const ROW_TINT_ACCENT_STEP = 0.02;

/**
 * The neutral badge's fill (`--neat-chip-neutral`) is mixed from the accent step toward the next
 * step away from the background: dark `--muted` is the card's own step, so a badge on it vanished
 * on a card, and the accent step alone vanishes on a hovered or selected list row, whose fill is
 * `--accent`.
 */
const NEUTRAL_CHIP_STEPS: Record<NeatColorScheme, readonly [from: ColorStep, to: ColorStep]> = {
  light: [100, 200],
  dark: [800, 700],
};
/** How finely the neutral badge's share of the step past `--accent` is searched, least first. */
const NEUTRAL_CHIP_SHARE_STEP = 0.1;
/**
 * How much of its tone a callout's border holds, mixed in OKLab over `--border`: the border is
 * the tone mixed toward the plain border color, so it reads as a tinted edge of the card, not as
 * a stripe.
 */
const CALLOUT_BORDER_SHARE = 0.5;
/** How finely the share of `--foreground` in warning's text color is searched, least first. */
const WARNING_TEXT_STEP = 0.05;

/**
 * Dark segmented track: this share of the accent step over the card step. The accent step alone
 * (`--accent`) leaves no room for a lighter thumb that the primary label still reads on, and the
 * card step is too faint on a card (1.0:1). At this share the track shows on both the page and
 * a card (MIN_FILL_CONTRAST).
 */
const SEGMENTED_DARK_TRACK_SHARE = 0.8;
/** How finely the dark thumb's share of the step above the track is searched, lightest first. */
const SEGMENTED_THUMB_STEP = 0.05;

const scales = {
  primary: buildColorScale(NEAT_PRIMARY_BASE),
  destructive: buildColorScale(NEAT_DANGER_BASE),
  success: buildColorScale(SIMA_PALETTE.green),
  warning: buildColorScale(NEAT_WARN_BASE),
  info: buildColorScale(SIMA_PALETTE.blue),
  highlight: buildColorScale(NEAT_HIGHLIGHT_BASE),
};
/** The chart series' fourth hue, which is not a status color. */
const SERIES_TEAL = buildColorScale(NEAT_SERIES_TEAL_BASE);
/** The steps of a color scale, lightest to darkest. */
const SCALE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
/** How many places a series' darker or lighter shade sits from its hue's line step. */
const SERIES_SHADE_OFFSET = 2;
/** Where the heatmap ramp (a blue scale) starts and ends, per scheme: the low end is the fill that shows on the page. */
const HEAT_STEPS: Record<NeatColorScheme, { low: keyof ColorScale; high: keyof ColorScale }> = {
  light: { low: 100, high: 800 },
  dark: { low: 900, high: 300 },
};
/** Each tinted tone's scale; its base (step 500), the tone's own color, is what tints a row. */
const TONE_SCALES: Record<TintedTone, ColorScale> = {
  success: scales.success,
  warning: scales.warning,
  danger: scales.destructive,
  info: scales.info,
  highlight: scales.highlight,
};

/** CSS custom property name (without `--`) to `#RRGGBB` (`#RRGGBBAA` if translucent), for one scheme. */
type SpartanTokens = Record<string, string>;

/**
 * The tokens `buildSpartanThemeCss` emits for one scheme. Internal: specs measure components
 * against these values (tokens.generated.css is checked to match them).
 */
export function spartanThemeTokens(scheme: NeatColorScheme): SpartanTokens {
  const rules = CONTRAST_RULES[scheme];
  const roles = SURFACE_ROLES[scheme];
  const surface = SURFACES[scheme];
  const textBackgrounds = rules.textBackgrounds.map((step) => surface[step]);
  const onColor = surface[rules.onColor];
  const text = surface[rules.text];

  /**
   * A color that is both text on the page (`text-primary`) and a fill under `onColor`
   * (`bg-primary text-primary-foreground`): the first step readable in both roles.
   */
  const asTextAndFill = [onColor, ...textBackgrounds];
  /**
   * Status colors other than warning are also text on a tint of themselves (see `tint` in the
   * contrast rules).
   */
  const withOwnTint = (color: string) => [
    ...asTextAndFill,
    ...rules.tint.over.map((step) => composite(color, rules.tint.alpha, surface[step])),
  ];
  const status = (scale: ColorScale) =>
    scale[rules.colorWalk[firstReadable(scale, rules.colorWalk, withOwnTint)]];
  const accent = surface[roles.accent];
  /**
   * Muted text is also read on the hover and selection fill: a hovered or selected list row keeps
   * its muted cells. In dark that fill is the lightest surface text sits on.
   */
  const mutedText =
    surface[
      rules.surfaceWalk[firstReadable(surface, rules.surfaceWalk, [...textBackgrounds, accent])]
    ];
  /**
   * Form-control boundaries (`--input`) and focus rings (`--ring`) identify a control and its
   * state, so they take the non-text minimum wherever text sits: the first gray step, and the first
   * primary step, of the scheme's walks that reach it.
   */
  const nonText = <S extends number>(scale: Record<S, string>, walk: readonly S[]) =>
    scale[walk[firstReadable(scale, walk, textBackgrounds, MIN_NON_TEXT_CONTRAST)]];
  const input = nonText(surface, rules.surfaceWalk);
  const ring = nonText(scales.primary, rules.colorWalk);

  const primaryIndex = firstReadable(scales.primary, rules.colorWalk, asTextAndFill);
  const primary = scales.primary[rules.colorWalk[primaryIndex]];
  /** One step further from the background, so text on the fill gains contrast on hover. */
  const primaryHover = scales.primary[along(rules.colorWalk, primaryIndex, 1)];
  const background = surface[rules.background];
  const raised = surface[roles.raised];
  const border = surface[roles.border];
  const tints = rowTints(ROW_TINT_SHARE[scheme], background);
  const charts = chartTokens(scheme, status(scales.destructive));
  const chipNeutral = neutralChipFill(scheme, surface, [raised, background], accent);
  /**
   * A quiet fill that shows on a card as well as on the page: the muted surface in light; in dark
   * the muted surface is the card's own color, so the neutral chip's fill, which is chosen to show
   * on cards and the page.
   */
  const quiet = scheme === 'dark' ? chipNeutral : surface[roles.muted];

  return {
    background,
    foreground: text,
    card: raised,
    'card-foreground': text,
    popover: raised,
    'popover-foreground': text,
    primary,
    'primary-foreground': onColor,
    // Spartan has no hover colors; helm's `bg-primary/80` takes white text below 4.5:1.
    'primary-hover': primaryHover,
    secondary: surface[roles.secondary],
    'secondary-foreground': text,
    muted: surface[roles.muted],
    'muted-foreground': mutedText,
    accent,
    'accent-foreground': text,
    // Spartan has no -foreground for destructive and no success, warning or info: kit extensions.
    destructive: status(scales.destructive),
    'destructive-foreground': onColor,
    success: status(scales.success),
    'success-foreground': onColor,
    // Warning is a fill only, in both schemes: the scale's base with the scheme's darkest surface
    // on it (the palette text in light, the near-black in dark; about 9:1). Derived like the
    // others, as text on the page, it darkened to brown under white text. It is not readable as
    // text on the page or on its own tint; warning-colored text is `neat-warning-text`.
    warning: scales.warning[500],
    'warning-foreground': surface[950],
    info: status(scales.info),
    'info-foreground': onColor,
    // A distinct state that is none of the statuses (the badge's `highlight`), derived like
    // them from the brand purple's hue.
    highlight: status(scales.highlight),
    'highlight-foreground': onColor,
    border,
    input,
    ring,
    // Spartan's parts that draw charts read these: the kit's first series, so one palette.
    ...Object.fromEntries(
      Array.from({ length: SPARTAN_CHART_COUNT }, (_, i) => [
        `chart-${i + 1}`,
        charts[`neat-series-${i + 1}`],
      ]),
    ),
    // The sidebar is the shell's rail: it sits on the content background.
    sidebar: background,
    'sidebar-foreground': text,
    'sidebar-primary': primary,
    'sidebar-primary-foreground': onColor,
    'sidebar-accent': accent,
    'sidebar-accent-foreground': text,
    'sidebar-border': border,
    'sidebar-ring': ring,
    // Video tiles: a scrim over the video for bar text and stopped frames. Video looks the same in
    // both schemes, so the scrim is the palette text color with light text in both, whatever the
    // dark scheme's surfaces are.
    'neat-video-scrim': withAlpha(SIMA_PALETTE.text, VIDEO_SCRIM_ALPHA),
    'neat-video-scrim-foreground': SIMA_PALETTE.white,
    'neat-video-frost-brightness': String(VIDEO_FROST_BRIGHTNESS),
    // A tile's own fill, where there is no picture (before the first frame, the letterbox): quiet,
    // so tiles side by side stand apart from the page or card under them in both schemes.
    'neat-video-surface': quiet,
    'neat-live': liveToken(),
    'neat-picture-dim': PICTURE_DIM,
    // The bright head of the message box's comet glow: white in both schemes, as in the mockup it
    // was chosen from. It is a light passing along the edge, not text, so it holds no contrast.
    'neat-glow-head': SIMA_PALETTE.white,
    'neat-speech-tint': mixOklab(primary, SPEECH_TINT_SHARE[scheme], background),
    'neat-question-fill': questionFill(primary, scheme),
    ...segmentedTokens(scheme, surface, primary),
    ...tints,
    ...calloutBorders(
      {
        success: status(scales.success),
        warning: scales.warning[500],
        danger: status(scales.destructive),
        info: status(scales.info),
        highlight: status(scales.highlight),
      },
      border,
    ),
    'neat-chip-neutral': chipNeutral,
    // An empty track or a quiet stretch inside a card (score bars, label timeline).
    'neat-track': quiet,
    'neat-gauge-track': gaugeTrack(scheme, surface, charts['neat-line'], [background, raised]),
    'neat-warning-text': warningText(charts['neat-line-warning'], text, [
      tints['neat-tint-warning'],
      tints['neat-tint-warning-accent'],
    ]),
    ...charts,
    ...codeTokens(scheme, surface[roles.muted], mutedText),
    ...mapTokens(scheme, {
      surface,
      roles,
      mutedText,
      foreground: text,
      primary,
      success: status(scales.success),
      seriesOne: charts['neat-series-1'],
    }),
  };
}

/**
 * The kinds of code text the code block colors, each a token `--neat-code-<kind>`, and the scale
 * its color comes from. Six hues, so neighbors in code stand apart: purple keywords, green
 * strings, orange constants (numbers among them), teal types, blue functions, red tags. A property
 * is the function's blue two steps further from the background, and a comment is muted text.
 */
const CODE_SCALES = {
  keyword: scales.highlight,
  string: scales.success,
  constant: scales.primary,
  type: SERIES_TEAL,
  function: scales.info,
  tag: scales.destructive,
} as const;
/** How many places a property's blue sits past the function's along the color walk. */
const CODE_PROPERTY_OFFSET = 2;
/**
 * How much of the primary the tint behind the sentence being read aloud (`--neat-speech-tint`)
 * holds, mixed in OKLab over the background: bright enough to find at a glance, as the voice moves
 * on, in both schemes, with the reply's text still reading at 4.5:1 on it.
 */
export const SPEECH_TINT_SHARE: Record<NeatColorScheme, number> = { light: 0.3, dark: 0.4 };

/**
 * The fill behind a question in the transcript (`--neat-question-fill`): helm's `tinted` bubble,
 * `oklch(from var(--primary) L calc(c*0.4) h)`, made here from the scheme's primary so the theme
 * spec can hold the text to it, and brought into sRGB by lowering its chroma alone, so its
 * lightness and hue stay helm's (light's is out of sRGB). Unlike the muted fill, it shows on a card
 * in dark as on the page.
 */
const QUESTION_FILL = {
  /** Helm's lightness per scheme. */
  lightness: { light: 0.93, dark: 0.3 } satisfies Record<NeatColorScheme, number>,
  /** How much of the primary's chroma it keeps. */
  chroma: 0.4,
};

function questionFill(primary: string, scheme: NeatColorScheme): string {
  const { c, h } = hexToOklch(primary);
  const fill = { l: QUESTION_FILL.lightness[scheme], c: c * QUESTION_FILL.chroma, h };
  return oklchToHex(fitToSrgb(fill));
}

/**
 * How much of the highlight hue the code block's mark tint (`--neat-code-mark`) holds, mixed in
 * OKLab over the block's fill: enough to stand out from the fill as a marker, not so much that the
 * code colors must move far from the background to read on it.
 */
const CODE_MARK_SHARE: Record<NeatColorScheme, number> = { light: 0.3, dark: 0.25 };

/**
 * The code block's colors: its mark tint (`--neat-code-mark`), the highlight hue over the block's
 * fill (`--muted`), and the kinds of code text (`--neat-code-keyword` and the rest), for each
 * kind's scale the first step of the scheme's color walk that reads at 4.5:1 on the fill and on
 * the mark tint, since marked code keeps its colors. Comments are `--muted-foreground`, which
 * reads on both too.
 */
function codeTokens(scheme: NeatColorScheme, fill: string, mutedText: string): SpartanTokens {
  const walk = CONTRAST_RULES[scheme].colorWalk;
  const mark = mixOklab(scales.highlight[500], CODE_MARK_SHARE[scheme], fill);
  const readable = (scale: ColorScale) => firstReadable(scale, walk, [fill, mark]);
  const colors = Object.fromEntries(
    Object.entries(CODE_SCALES).map(([kind, scale]) => [kind, scale[walk[readable(scale)]]]),
  );
  const blue = CODE_SCALES.function;
  return {
    'neat-code-keyword': colors['keyword'],
    'neat-code-string': colors['string'],
    'neat-code-comment': mutedText,
    'neat-code-constant': colors['constant'],
    'neat-code-type': colors['type'],
    'neat-code-function': colors['function'],
    'neat-code-property': blue[along(walk, readable(blue), CODE_PROPERTY_OFFSET)],
    'neat-code-tag': colors['tag'],
    'neat-code-mark': mark,
  };
}

/**
 * How much of each color the base map's palette mixes in, in OKLab over the ground named at the
 * use, per scheme (light, dark). The areas', water's, buildings' and roads' shares are 1.8 times
 * those of the 2026-12-11 map experiment's palette (the buildings' as far as their source color
 * goes), so the `full` look reads as a city map; `quiet` stays calm (`QUIET_SHARE` in the map).
 */
/** Land with a cast of the border (light) or the hover fill (dark): residential, school, sand. */
const MAP_LAND_ALT_SHARE: Record<NeatColorScheme, number> = { light: 0.45, dark: 0.63 };
/** Parks and woods are a tint of the success color over the land, light enough not to read as status. */
const MAP_GREEN_SHARE = 0.22;
/**
 * Water is series 1 over white in light and over the land in dark. Light stops at 0.85, short of
 * 1.8 times its first share: past it, no step of the info blue reads at 4.5:1 on the water.
 */
const MAP_WATER_SHARE: Record<NeatColorScheme, number> = { light: 0.85, dark: 0.45 };
/** Buildings are the border (light) or the hover fill (dark), whole. */
const MAP_BUILDING_SHARE: Record<NeatColorScheme, number> = { light: 1, dark: 1 };
/** A building's outline is muted text mixed into the border (light) or the hover fill (dark), faint. */
const MAP_BUILDING_LINE_SHARE: Record<NeatColorScheme, number> = { light: 0.63, dark: 0.54 };
/** Major roads are the primary over white (light) or the land (dark): the strongest road, still tinted. */
const MAP_ROAD_MAJOR_SHARE: Record<NeatColorScheme, number> = { light: 0.72, dark: 0.9 };
/** Medium roads are a paler primary than the major roads, so the two classes stand apart. */
const MAP_ROAD_MEDIUM_SHARE: Record<NeatColorScheme, number> = { light: 0.32, dark: 0.5 };
/** Paths are faint muted text over the land: they show, but never compete with roads. */
const MAP_PATH_SHARE: Record<NeatColorScheme, number> = { light: 0.28, dark: 0.25 };
/** Rails are muted text over the land, stronger than paths, so a line of track reads as one. */
const MAP_RAIL_SHARE: Record<NeatColorScheme, number> = { light: 0.55, dark: 0.4 };
/**
 * Trees (the extras' single trees, tree rows and hedges) are the success color over the land,
 * clearly stronger than a park's green, so a crown shows on a park too.
 */
const MAP_TREE_SHARE: Record<NeatColorScheme, number> = { light: 0.72, dark: 0.63 };
/**
 * The hillshade's shadow darkens the land: muted text over it in light, the page background over it
 * in dark, where muted text is lighter than the land and would brighten it. Light stops where the
 * muted label still reads at 4.5:1 on a fully shaded slope (0.3 failed it by a little); dark has no
 * such limit, since the background only raises the label's contrast, so it is set to show.
 */
const MAP_HILLSHADE_SHADOW_SHARE: Record<NeatColorScheme, number> = { light: 0.22, dark: 0.8 };
/**
 * The hillshade's highlight lightens the land: white in light, the road's surface step in dark,
 * both over the land. A label still reads at 4.5:1 on a fully lit slope, as on a shaded one (the
 * theme spec holds both); in dark, where the labels are light, a stronger highlight is what would
 * take that from them.
 */
const MAP_HILLSHADE_HIGHLIGHT_SHARE: Record<NeatColorScheme, number> = { light: 0.6, dark: 0.4 };
/**
 * The hillshade's accent is the shadow's own color, fainter: it darkens the land the same way, by
 * about half the shadow's share, so the steepest faces stand apart from a plain shaded slope.
 */
const MAP_HILLSHADE_ACCENT_SHARE: Record<NeatColorScheme, number> = { light: 0.11, dark: 0.4 };

/**
 * A route's driven part, a gray that stands apart from the route ahead and still carries the
 * direction marks (white in light, the background in dark) at 3:1: in dark the muted text over the
 * road, in light the muted text a little toward the text, since a gray as light as the muted text
 * is as light as the primary's step and would not stand apart from it.
 */
const MAP_ROUTE_DRIVEN_SHARE: Record<NeatColorScheme, number> = { light: 0.35, dark: 0.45 };
/**
 * An alternative route: the route's color mixed toward the muted text, so it reads as the same
 * kind of line, quieter, and still at 3:1 on the land.
 */
const MAP_ROUTE_ALTERNATIVE_SHARE: Record<NeatColorScheme, number> = { light: 0.55, dark: 0.55 };

/** What the base map's colors are made from, the theme's own scales and roles. */
interface MapSources {
  readonly surface: SurfaceScale;
  readonly roles: SurfaceRoles;
  readonly mutedText: string;
  readonly foreground: string;
  readonly primary: string;
  readonly success: string;
  /** Series 1, which the water is made from. */
  readonly seriesOne: string;
}

/**
 * The base map's colors (`--neat-map-*`), which the map's style reads at runtime. Quiet by design:
 * the land is the muted surface and everything else a faint mix over it, so data drawn on the map
 * stands out. Light draws its roads white over the land; dark has no white to spare, so its roads
 * are the surface step one lighter than the accent (`--accent` is step 800 there, so 700), with
 * the page background as casing. Labels are the text colors, on a halo of the land, so they read
 * on every ground; water's label is the first step of the info blue, along the scheme's color walk,
 * that reads at 4.5:1 on the water.
 */
function mapTokens(scheme: NeatColorScheme, from: MapSources): SpartanTokens {
  const { surface, roles, mutedText, foreground, primary, success, seriesOne } = from;
  const light = scheme === 'light';
  const background = surface[CONTRAST_RULES[scheme].background];
  const border = surface[roles.border];
  const accent = surface[roles.accent];
  const land = surface[roles.muted];
  const white = surface[0];
  const over = light ? white : land;
  const shade = light ? mutedText : background;
  const water = mixOklab(seriesOne, MAP_WATER_SHARE[scheme], over);
  const walk = CONTRAST_RULES[scheme].colorWalk;
  const road = light ? white : surface[shifted(roles.accent, -1)];
  const roadMajor = mixOklab(primary, MAP_ROAD_MAJOR_SHARE[scheme], over);
  return {
    'neat-map-land': land,
    'neat-map-land-alt': mixOklab(light ? border : accent, MAP_LAND_ALT_SHARE[scheme], land),
    'neat-map-green': mixOklab(success, MAP_GREEN_SHARE, land),
    'neat-map-water': water,
    'neat-map-building': mixOklab(light ? border : accent, MAP_BUILDING_SHARE[scheme], land),
    'neat-map-building-line': mixOklab(
      mutedText,
      MAP_BUILDING_LINE_SHARE[scheme],
      light ? border : accent,
    ),
    'neat-map-road': road,
    'neat-map-road-casing': light ? border : background,
    'neat-map-road-major': roadMajor,
    'neat-map-road-medium': mixOklab(primary, MAP_ROAD_MEDIUM_SHARE[scheme], over),
    'neat-map-path': mixOklab(mutedText, MAP_PATH_SHARE[scheme], land),
    'neat-map-rail': mixOklab(mutedText, MAP_RAIL_SHARE[scheme], land),
    'neat-map-boundary': mutedText,
    'neat-map-tree': mixOklab(success, MAP_TREE_SHARE[scheme], land),
    // Fences and walls (the extras' barriers) are the muted text itself, stronger than a building's
    // outline, so a wall along a building reads as its own line.
    'neat-map-barrier': mutedText,
    'neat-map-hillshade-shadow': mixOklab(shade, MAP_HILLSHADE_SHADOW_SHARE[scheme], land),
    'neat-map-hillshade-highlight': mixOklab(
      light ? white : surface[shifted(roles.accent, -1)],
      MAP_HILLSHADE_HIGHLIGHT_SHARE[scheme],
      land,
    ),
    'neat-map-hillshade-accent': mixOklab(shade, MAP_HILLSHADE_ACCENT_SHARE[scheme], land),
    'neat-map-label': foreground,
    'neat-map-label-muted': mutedText,
    'neat-map-label-water': scales.info[walk[firstReadable(scales.info, walk, [water])]],
    'neat-map-label-halo': land,
    ...routeTokens(scheme, { land, road, roadMajor, mutedText, foreground, background, white }),
  };
}

/**
 * A route's colors (`--neat-map-route*`, `--neat-map-waypoint*`), the app's data on the map and not
 * the base map's, so `quiet` does not pale them. The route is the first step of the primary that
 * reads at 3:1 on the land and a road. A major road is drawn in the primary's hue too, so no step
 * reads on it in dark: the casing sets the route off it, the first darker step that reads at 3:1 on
 * the major road and the route in light, the page's background in dark; the driven part a gray
 * (`MAP_ROUTE_DRIVEN_SHARE`); an alternative the route grayed (`MAP_ROUTE_ALTERNATIVE_SHARE`). A
 * waypoint's number is white in light and the background in dark, its mark the first step from the
 * route's on that the number reads on at 4.5:1; the number's color also draws the direction marks.
 */
function routeTokens(
  scheme: NeatColorScheme,
  from: {
    readonly land: string;
    readonly road: string;
    readonly roadMajor: string;
    readonly mutedText: string;
    readonly foreground: string;
    readonly background: string;
    readonly white: string;
  },
): SpartanTokens {
  const { land, road, roadMajor, mutedText, foreground, background, white } = from;
  const light = scheme === 'light';
  const walk = CONTRAST_RULES[scheme].colorWalk;
  const at = firstReadable(scales.primary, walk, [land, road], 3);
  const route = scales.primary[walk[at]];
  // Light: the first darker step that sets the route off a major road (the primary's hue too).
  const darker = walk.slice(at + 1);
  const fromRoute = walk.slice(at);
  const text = light ? white : background;
  const casing = light
    ? scales.primary[darker[firstReadable(scales.primary, darker, [roadMajor, route], 3)]]
    : background;
  return {
    'neat-map-route': route,
    'neat-map-route-casing': casing,
    'neat-map-route-driven': light
      ? mixOklab(foreground, MAP_ROUTE_DRIVEN_SHARE.light, mutedText)
      : mixOklab(mutedText, MAP_ROUTE_DRIVEN_SHARE.dark, road),
    'neat-map-route-alternative': mixOklab(route, MAP_ROUTE_ALTERNATIVE_SHARE[scheme], mutedText),
    'neat-map-waypoint':
      scales.primary[fromRoute[firstReadable(scales.primary, fromRoute, [text])]],
    'neat-map-waypoint-text': text,
  };
}

/**
 * The live dot's red (`--neat-live`): a mark on the page and on a badge over video, where
 * `--destructive`, a text color, is too dark on the scrim. The danger step nearest the base that
 * reaches the non-text minimum on both schemes' text backgrounds and on the scrim over LIVE_VIDEO,
 * so it is one red in both schemes, as video looks the same in either.
 */
function liveToken(): string {
  const backgrounds = [
    ...(['light', 'dark'] as const).flatMap((scheme) =>
      CONTRAST_RULES[scheme].textBackgrounds.map((step) => SURFACES[scheme][step]),
    ),
    ...LIVE_VIDEO.map((video) => composite(SIMA_PALETTE.text, VIDEO_SCRIM_ALPHA, video)),
  ];
  const danger = scales.destructive;
  return danger[LIVE_WALK[firstReadable(danger, LIVE_WALK, backgrounds, MIN_NON_TEXT_CONTRAST)]];
}

/**
 * The surface steps searched for the gauge's track, from the background outwards: light `--muted`
 * (50) is too faint on white, and dark `--muted` (900) is the card's own color.
 */
const GAUGE_TRACK_WALK: Record<NeatColorScheme, readonly ColorStep[]> = {
  light: [50, 100, 200, 300, 400],
  dark: [900, 800, 700, 600, 500],
};

/**
 * The gauge's track (`--neat-gauge-track`), under the value's arc: the first surface step from the
 * background outwards that shows on the page and a card (MIN_FILL_CONTRAST), being decoration,
 * with the arc (`line`) at the non-text minimum on it, since the arc is the value.
 */
function gaugeTrack(
  scheme: NeatColorScheme,
  surface: SurfaceScale,
  line: string,
  under: readonly string[],
): string {
  const walk = GAUGE_TRACK_WALK[scheme];
  const step = walk.find(
    (candidate) =>
      under.every((color) => contrastRatio(surface[candidate], color) >= MIN_FILL_CONTRAST) &&
      contrastRatio(line, surface[candidate]) >= MIN_NON_TEXT_CONTRAST,
  );
  if (step === undefined) throw new Error('No gauge track the arc reads on');
  return surface[step];
}

/**
 * How far the dark thumb's hairline edge stands from the track: the fill alone is about 1.1:1 from
 * it, so the edge carries the thumb's outline.
 */
const SEGMENTED_EDGE_CONTRAST = 1.5;

/**
 * The segmented control's track, its raised thumb (which the chosen `--primary` label sits on) and
 * the thumb's hairline edge. Light: the accent step, white and a faint gray edge that the shadow
 * backs. Dark: the thumb is lighter than the track, as on iOS, but only as light as keeps the
 * primary label at the text minimum on it, a mix of the next step up over the accent step, which
 * leaves the fill about 1.1:1 from the track; so the edge is the first gray step further up that
 * reaches SEGMENTED_EDGE_CONTRAST on the track, and a shadow would not show there.
 */
function segmentedTokens(scheme: NeatColorScheme, surface: SurfaceScale, primary: string) {
  if (scheme === 'light') {
    return {
      'neat-segmented-track': surface[100],
      'neat-segmented-thumb': surface[0],
      'neat-segmented-thumb-edge': surface[200],
    };
  }
  const track = mixOklab(surface[800], SEGMENTED_DARK_TRACK_SHARE, surface[900]);
  const shares = Array.from(
    { length: Math.round(1 / SEGMENTED_THUMB_STEP) },
    (_, i) => 1 - i * SEGMENTED_THUMB_STEP,
  );
  const thumbs = shares.map((share) => mixOklab(surface[700], share, surface[800]));
  const thumb = thumbs.find((color) => contrastRatio(primary, color) >= MIN_CONTRAST);
  if (thumb === undefined) throw new Error('No dark thumb the primary label reads on');
  const edgeWalk = [700, 600, 500] as const;
  const edge =
    surface[edgeWalk[firstReadable(surface, edgeWalk, [track], SEGMENTED_EDGE_CONTRAST)]];
  return {
    'neat-segmented-track': track,
    'neat-segmented-thumb': thumb,
    'neat-segmented-thumb-edge': edge,
  };
}

/**
 * The step of `scale` that is a line or a mark on the page: the first along the scheme's color
 * walk that reaches the non-text minimum on every text background. Series, lines and heat colors
 * are shapes, not text, so they take 3:1 (WCAG 1.4.11) and not 4.5:1.
 */
function lineStep(scale: ColorScale, scheme: NeatColorScheme): keyof ColorScale {
  const rules = CONTRAST_RULES[scheme];
  const surface = SURFACES[scheme];
  const backgrounds = rules.textBackgrounds.map((step) => surface[step]);
  return rules.colorWalk[firstReadable(scale, rules.colorWalk, backgrounds, MIN_NON_TEXT_CONTRAST)];
}

/**
 * The step `offset` places down SCALE_STEPS (towards 950) from `step`; negative is lighter. A step
 * SCALE_STEPS does not list (0, white) has no neighbors there, and throws.
 */
function shifted(step: ColorStep, offset: number): keyof ColorScale {
  const index = SCALE_STEPS.findIndex((candidate) => candidate === step);
  const shiftedStep = index < 0 ? undefined : SCALE_STEPS[index + offset];
  if (shiftedStep === undefined) throw new Error(`No step ${offset} places from ${step}`);
  return shiftedStep;
}

/**
 * The tokens a chart draws with: eight series colors, the single-metric and threshold lines, and
 * the heatmap ramp's ends (`danger` is the theme's own `--destructive`). Series 1 to 4 are four hues (blue, purple, orange, teal) at their line
 * step, and 5 to 8 are the "darker and lighter shade" set of the colors mockup: blue two steps
 * darker, then purple, orange and blue two steps lighter. Green, amber and red are left out on
 * purpose: they mean status, and a series in one of them would read as a state.
 *
 * Light series 6 to 8 reach only about 2.1 to 2.4:1 on white. They are kept (the palette was
 * chosen by eye): the lighter shades sit below 3:1 on light surfaces and are used as stacked
 * fills whose values the legend carries as text. The theme spec pins the shortfall.
 */
function chartTokens(scheme: NeatColorScheme, danger: string): SpartanTokens {
  /** The palette blue's scale: `info` is its status use, so the scale is shared, not rebuilt. */
  const blue = scales.info;
  const hues = [blue, scales.highlight, scales.primary, SERIES_TEAL];
  const lines = hues.map((scale) => lineStep(scale, scheme));
  const series = [
    ...hues.map((scale, i) => scale[lines[i]]),
    blue[shifted(lines[0], SERIES_SHADE_OFFSET)],
    ...[1, 2, 0].map((i) => hues[i][shifted(lines[i], -SERIES_SHADE_OFFSET)]),
  ];
  const heat = HEAT_STEPS[scheme];
  return {
    ...Object.fromEntries(series.map((color, i) => [`neat-series-${i + 1}`, color])),
    'neat-line': series[0],
    // `--warning` is a fill (2.2:1 on white), too faint for a line.
    'neat-line-warning': scales.warning[lineStep(scales.warning, scheme)],
    'neat-line-danger': danger,
    'neat-heat-low': blue[heat.low],
    'neat-heat-high': blue[heat.high],
  };
}

/**
 * A select-list row's tint for each tone that has one, and its hover and selection fill
 * (`-accent`): the tone's own color mixed in OKLab over the content background, by `share` for
 * the tint and by as much more as it takes to show on the tint for the accent. The tints are opaque
 * and mixed over `--background`, so a toned list belongs on the content background.
 */
function rowTints(share: number, background: string): SpartanTokens {
  return Object.fromEntries(
    Object.entries(TONE_SCALES).flatMap(([tone, scale]) => {
      const base = scale[500];
      const tint = mixOklab(base, share, background);
      return [
        [`neat-tint-${tone}`, tint],
        [`neat-tint-${tone}-accent`, tintAccent(base, share, tint, background)],
      ];
    }),
  );
}

/**
 * A callout's border per tinted tone (`--neat-callout-border-<tone>`): the tone's color mixed
 * toward `--border` by CALLOUT_BORDER_SHARE, opaque so it reads the same on the page, a card and
 * a dialog. The callout's tint and words carry the tone; the border only sets the box apart as
 * `--border` does for a card.
 */
function calloutBorders(colors: Record<TintedTone, string>, border: string): SpartanTokens {
  return Object.fromEntries(
    Object.entries(colors).map(([tone, color]) => [
      `neat-callout-border-${tone}`,
      mixOklab(color, CALLOUT_BORDER_SHARE, border),
    ]),
  );
}

/** The first mix of `base`, a step at a time above `share`, that shows on `tint`. */
function tintAccent(base: string, share: number, tint: string, background: string): string {
  const steps = Math.floor((1 - share) / ROW_TINT_ACCENT_STEP);
  for (let step = 1; step <= steps; step++) {
    const accent = mixOklab(base, share + step * ROW_TINT_ACCENT_STEP, background);
    if (contrastRatio(accent, tint) >= MIN_FILL_CONTRAST) return accent;
  }
  throw new Error(`No mix of ${base} over ${background} shows on its tint ${tint}`);
}

/**
 * The neutral badge's fill: the least mix of the step past `--accent` over the accent step that
 * shows on the card and the page (MIN_CHIP_FILL_CONTRAST) and on a hovered or selected row's
 * `--accent` (MIN_FILL_CONTRAST). Muted text sits on it; the theme spec holds that to 4.5:1.
 */
function neutralChipFill(
  scheme: NeatColorScheme,
  surface: SurfaceScale,
  surfaces: readonly string[],
  accent: string,
): string {
  const [from, to] = NEUTRAL_CHIP_STEPS[scheme].map((step) => surface[step]);
  const steps = Math.round(1 / NEUTRAL_CHIP_SHARE_STEP);
  for (let step = 1; step <= steps; step++) {
    const fill = mixOklab(to, step * NEUTRAL_CHIP_SHARE_STEP, from);
    const shows =
      surfaces.every((under) => contrastRatio(fill, under) >= MIN_CHIP_FILL_CONTRAST) &&
      contrastRatio(fill, accent) >= MIN_FILL_CONTRAST;
    if (shows) return fill;
  }
  throw new Error(`No mix of ${to} over ${from} shows on the card, the page and --accent`);
}

/**
 * Warning-colored text (a soft warning badge's), which `--warning`, a fill, cannot be: the
 * warning line mixed toward `--foreground` by the least share that reads on the warning tints.
 * Dark's line already does, so there it is the line itself; light's needs some of the text color.
 */
function warningText(line: string, foreground: string, tints: readonly string[]): string {
  for (let step = 0; step * WARNING_TEXT_STEP <= 1; step++) {
    const color = mixOklab(foreground, step * WARNING_TEXT_STEP, line);
    if (tints.every((tint) => contrastRatio(color, tint) >= MIN_CONTRAST)) return color;
  }
  throw new Error(`No mix of ${line} toward ${foreground} reads on the warning tints`);
}

/** A rule with one declaration per line, hex in lower case, as Prettier formats CSS. */
function cssRule(selector: string, declarations: [property: string, value: string][]): string {
  const lines = declarations.map(([property, value]) => `  ${property}: ${value.toLowerCase()};`);
  return `${selector} {\n${lines.join('\n')}\n}`;
}

const customProperties = (tokens: SpartanTokens): [string, string][] =>
  Object.entries(tokens).map(([name, value]) => [`--${name}`, value]);

/**
 * The kit's colors as Spartan's CSS variables plus the kit extensions: light on `:root`, dark on
 * `:root.<darkClass>`, the class ThemeService puts on `<html>`. `npm run theme:emit` writes it to
 * tokens.generated.css, which the kit stylesheet compiles in, so color literals stay in `theme/`.
 */
export function buildSpartanThemeCss(darkClass: string): string {
  const light = customProperties(spartanThemeTokens('light'));
  const dark = customProperties(spartanThemeTokens('dark'));
  const rules = [
    '/* Generated by `npm run theme:emit` from src/lib/theme/*.ts. Do not edit. */',
    cssRule(':root', [['color-scheme', 'light'], ['--radius', RADIUS], ...light]),
    cssRule(`:root.${darkClass}`, [['color-scheme', 'dark'], ...dark]),
  ];
  return `${rules.join('\n\n')}\n`;
}
