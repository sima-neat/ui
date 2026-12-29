# AGENTS.md

Guidance for anyone (human or agent) working in this repository or building an app on
`@sima-palette/ui`. The rules below come with their reasons; if a reason does not apply to your
situation, the escape hatch says what to do instead of working around the rule. Everything you write
for people to read (docs, doc comments, examples, this file) follows
[docs/writing.md](docs/writing.md) and calls things by their names in
[docs/glossary.md](docs/glossary.md). [CONTRIBUTING.md](CONTRIBUTING.md) is the way in for people;
it links here for the details, so a rule lives here once.

## What this repo is

`neat-ui` is the shared SiMa.ai look and component set for Neat applications (Neat Insight first,
demo apps later). Its value is that every app looks and behaves the same and that a change to the
look happens in one place. Every rule here protects that.

- `projects/neat-ui`: the library, with one primary and several secondary entry points, each with
  its own public API file:
  - `@sima-palette/ui` (the primary): what the shell and every page need: theme, `NeatIcon`,
    `NeatShell` with `NeatRailItem` and `NeatRailDivider` (an item of its rail and the line between
    groups of items, for the app's items at its bottom), `NeatBoardItem` (`neat-board-item`, the
    kit's one rail block for the board an app works with, below), `NeatPageToolbar`, `NeatPage` with
    its page nav (`NeatPageNav`, with `NeatPageNavGroup` and `NeatPageNavLink`) and its aside's
    parts (`NeatAsideToggle`, `NeatAsidePanel`, `NeatAsideTitle`, `NeatAsideHeading`,
    `NeatAsideActions`), `neatAsideOpen` (a page's panel state, closed on a narrow screen) and
    `NeatViewport` (the kit's one answer to "is this screen narrow", below 48rem), `NeatCode`,
    `KioskService`, `NeatButton`, `NeatInlineButton`, `NeatBreadcrumbs` (`neat-breadcrumbs`, the
    kit's one breadcrumb: a `nav` named by `label`, each crumb but the last an inline button whose
    index `go` emits, the last the location with its detail muted; on Spartan's breadcrumb look, its
    classes copied from helm behind a drift spec: earlier crumbs muted and dark on hover, a chevron
    `next` icon between crumbs, the last in the text color; the file browser and the diagram's level
    bar use it), `NeatTooltip`, `NeatNote`, `NeatSearch` (`neat-search`, the kit's one search field:
    a search glyph, a clear button and Escape to clear, always, and an optional `status` line
    announced politely; four looks, `filled` by default, `outlined`, `underlined` and `raised`, and
    a `large` size for a search page; the page nav's and the file browser's filters are it; it fills
    its container, or with `width="content"` is as wide as its input), `NeatFieldWidth` (`fill` or
    `content`, the one `width` every field part takes: `neatInput`, `neat-number-field`,
    `neat-select` and `neat-search` fill their container by default, as helm's fields do
    (`w-full min-w-0`, the same on all four), and are as wide as what they hold with `content`, for
    a toolbar or a heading's row; one name and one default on all four, so that no field part sizes
    itself differently from another; an app sizes a field otherwise through its own layout),
    `NeatShortcut` (`neat-shortcut`, the kit's one look for a keyboard shortcut: its `keys`, named
    as `aria-keyshortcuts` names them plus `Mod`, which is ⌘ on a Mac and Ctrl elsewhere, each a
    `kbd` hidden from assistive technology, with the keys in visually hidden words, "Control K"; the
    platform check is its own, and the search palette's trigger shows its keys with it,
    `aria-hidden` there since the trigger's `aria-keyshortcuts` names them), `NeatLiveDot` (a
    red dot for something live, still or, with `pulse`, beating with a ring that grows out of it;
    its red is `--neat-live`, not `--destructive`, held to 3:1 on the page and on the video scrim
    over black to mid-gray video, so a "Live" badge over a picture can use it),
    `NeatLiveBadge` (`neat-live-badge`, a badge in the badge's shape and type that says what a
    picture is, "Live" led by the pulsing live dot with `live`, or what shows instead with a still
    gray dot of the same size, on the video scrim with `onPicture` and muted on an empty frame; the
    app places it, in a tile's `neatTileOverlay` layer or its own frame's corner),
    `NeatSeriesSwatch` (a series' color as a small square beside a label outside the drawing that
    uses it: the charts' legends and readouts, the diagram's legend, an app's chip; in the primary
    so the diagram shows it without the charts' d3, and still exported by `charts`, where apps
    imported it first), `NeatSwatch` (the same square for any color: a class's color in a legend,
    the bird's-eye view's readout; it holds the swatch's one look, which `NeatSeriesSwatch` shares
    by taking its sheet), `neatSecondsAgo` (the kit's one relative-time style, "just now",
    "12 s ago", "3 min ago") and `neatDuration` (its one style for a length of time beside it,
    "42 s", "5 min 07 s", "2 h 05 min", "3 d 04 h": each unit cut to whole units as a clock does,
    the second always two digits, and "–" for anything not a finite number of at least 0; with
    `{ tenths: true }` (`NeatDurationOptions`), "34.4 s" under a minute, for a run's length),
    `NeatStale` (`[neatStale]`: what its host shows is stale, faded to 0.55 and gray, with no
    transition; the words beside it say why), `NeatProse` (`[neatProse]`: long-form text in
    Spartan's typography, its blocks 1.5rem apart with none before the first, `h1` to `h4`,
    paragraphs, bulleted lists, quotes and inline code as the typography directives draw them,
    `h5`, `h6` and numbered lists the kit's, links underlined in medium weight and their text's
    color, `kbd` as a key; its styles are the kit stylesheet's, below), the typography directives
    (`h1[neatH1]` to `h4[neatH4]`, `p[neatP]`, `p[neatLead]`, `[neatLarge]`, `small[neatSmall]`,
    `p[neatMuted]`, `blockquote[neatBlockquote]` and `ul[neatUl]`, collected in `NEAT_TYPOGRAPHY`:
    Spartan's typography on single elements, each binding helm's class constant for its element
    with a `[class]` host binding, the headings' copied less helm's `scroll-m-20`, since
    `neat-page` owns where a fragment link stops; inline code is `code[neatCode]`, and a heading,
    the lead and small print bring no space above them, which the page sets) and
    `provideNeatTitles(appName)` (the document's title, `<appName> · <route title>`, or the app name
    alone on an untitled route).
    `NeatExpand` (`[neatExpand]`, `exportAs: 'neatExpand'`) shows its host over the whole browser
    window, or over a region of it (below), and puts it back: `expanded` is a model, with `open()`,
    `close()` and `toggle()`. It covers the window, not the screen (the Fullscreen API is deferred
    until needed). The host is lifted into the top layer as a `manual` popover, not an `auto` one:
    an auto popover's light dismiss closes it on a click in an overlay opened from inside it (a
    select's list, a dialog), and a host that covers the window leaves nothing outside to click.
    Escape inside it closes it unless a control handled the key first, Tab stays inside it, the
    focus goes in when it opens from outside and goes back when it closes. Its look is
    `lib/expand/expand.css` in the kit stylesheet, only while `:popover-open`: what places and sizes
    the host (position, inset, top, left, width, height, the minimum and maximum sizes,
    `aspect-ratio`, margin, and `transform`, `translate`, `scale` and `rotate`, each `none`)
    `!important`, the one place the kit uses it, since an expanded host is not the app's to place or
    size, as an element in the browser's own top layer is not, and any rule of the app's or of the
    host's component (a `:host` rule, a class, a class inside another, an id) would otherwise
    contest it by specificity and order, and a higher kit specificity would only cover the case it
    was raised for; so every size limit and transform the host has in its place is lifted, over the
    window and a region, and a host the app capped there still fills what it covers. The corners and
    the outline stay weak, and the fill, text color and overflow in the base layer, so a host's own
    win and a plain element still covers the page. It adds no padding: the video tile measures its
    content box, and a padding would shrink it under the tile's layers, which fill the padding box.
    Without the Popover API the state changes and the host stays in place. Its `region`
    (`NeatExpandRegion`) is what it covers: `window` (the default, all of the above), `content` (the
    shell's content area: the rail and the top bar stay usable, a rail item navigates and the page
    goes with its host; the aside is covered), `body` (the page's body, the aside and the page nav
    beside it), `aside` (the page's aside as it shows, beside the body or over it) or an element the
    app names. The shell and the page provide their areas to what is inside them
    (`SHELL_CONTENT_AREA`, `PAGE_BODY_AREA`, `PAGE_ASIDE_AREA` in `lib/expand/expand-area.ts`,
    internal), so a routed page in the shell's outlet and content projected into `neat-page` find
    them through the element injectors. Outside a shell or a page, `content` and `body` cover the
    window, `aside` does outside a page's open aside (the aside is rendered only while open), and so
    does an element that is the host or inside it; each is said once in the app in dev mode. For a
    region the host is still in the top layer (Escape, Tab and the focus as for the window), placed
    over the region's border box by `lib/expand/region-tracker.ts`, a unit outside Angular: a
    `ResizeObserver` on the region and on every element around it (an ancestor that resizes moves a
    region of a fixed size, as the rail moves a card), the window's `resize` and one capturing
    `scroll` listener, coalesced to one measurement a frame, write `--neat-expand-top`, `-left`,
    `-width` and `-height` on the host only when they change, and `expand.css`'s rule for
    `[data-neat-expand-region]` (important as the window's geometry, an attribute stronger and after
    it, so it wins over the window's rule for what both set; `inset: auto`) places the host from
    them. Why custom properties and not inline `top` and `width`: those are the app's own on its
    element, and would be lost when the host goes back. The host takes the region's corner radius,
    read once, so it fits a card. Since what is beside a region stays usable, the focus can leave
    the host; a capturing `focusin` listener on the document then moves it into the host whenever it
    lands on an element of the region outside the host, which is covered and could not be seen (WCAG
    2.4.11). A region that leaves the document (a `MutationObserver` on the document) or shows
    nothing (`display: none`, no width or no height; `visibility: hidden` keeps its box) closes the
    host, and the host does not open over one; the focus goes back as on a close, and also when the
    host itself goes from the page while expanded. An element that holds the host and takes its size
    from it shrinks once the host leaves its place, so such a region needs a size of its own. In
    kiosk mode the content area and the body are what shows of them, so `content` is the window. The
    video tile carries it as a host directive (its `expanded` and `region` forwarded, so an app
    never adds `neatExpand` to a tile, which Angular refuses in dev mode), and its `expandControl`
    adds a button for it.
    **The kit's Expand button** is one internal part beside it, `neat-expand-button`
    (`lib/expand/expand-button.ts`, exported as `ɵNeatExpandButton` for the entries), which the
    video tile, the diagram and the chat's pictures use, each placing it in its own corner: the
    small secondary icon button, driving the nearest `NeatExpand` around it, "Expand" (or "Expand
    <label>", its `label` input) with the `expand-window` icon and "Close" with `close` while
    expanded; a click focuses it first (Safari's click does not), so the focus stays on it as it
    becomes Close and comes back to it on closing. It has one rule for when it shows, in
    `expand-button.css` in the kit stylesheet, since it reads the expandable host, an element of the
    app's or another component's host: shown while the pointer is over that host (the nearest:
    `neat-expand-button:not([data-neat-expand]:not(:hover) *)`, every `NeatExpand` host carrying
    `data-neat-expand`, so a tile in an expandable card shows its button only under the pointer
    itself), while expanded and while the button has the keyboard's focus; hidden, it fades only and
    still takes a click and the focus.
    `neatEased` (a number signal that eases to each new value in 400 ms, ease-in-out cubic by
    default, and follows at once under reduced motion or after no value) and `NeatEasedNumber`
    (that figure in tabular digits, "–" while there is none) are the kit's one way a live figure
    moves. Their `easing` is a catalog name (`NEAT_EASINGS`: `ease-in-out`, `ease-out`, `ease-in`,
    `linear`), so every app moves the same way; a custom function only where no name fits. The
    curve may be switched while a value moves, and the last frame always shows the target exactly.
    `NeatElapsed` (`neat-elapsed`, an elapsed figure) is the figure for a time still running: it
    counts the seconds since its `since` (milliseconds on the frame clock, `performance.now()`)
    once a frame, outside change detection and only when its text changes, muted, until its
    `value` (seconds) is set, which it shows in the text color and stops on; `value` wins, and with
    neither it shows "–", without its unit. A `value` that is not a finite number of at least 0
    counts as none, as does a `since` that is not finite, and a count never goes below 0, as the
    gauge and `neatDuration` say "–" for what they cannot show. Its `digits` default to 2, and
    `showUnit` false leaves its " s" out where what holds it draws the unit: a chart card, which
    shows it as its value (`neatChartCardValue`) in the card's own value and unit look, so no page
    styles the figure. A changing number is not motion, so reduced motion keeps the count. The
    chat's waiting orb counts through it, muted while it counts as everywhere, and
    `ɵELAPSED_CLOCK` is the clock a spec steps.
    `neatThemeColors` (the theme's tokens as `NeatRgb`, sRGB from 0 to 1, read again when the
    scheme changes) and `neatResolveColor` (any CSS color, resolved on a 1×1 canvas) are for code
    that draws outside CSS (three.js, a canvas), which takes colors as numbers: any CSS color a
    token or an app holds, resolved by the browser, so the kit has no color parser of its own.
    `neatStoredSignal(key, initial, parse)` is a signal kept in localStorage as JSON, the app's
    `parse` judging what it reads back; storage that refuses never throws.
    Public API is
    `projects/neat-ui/src/public-api.ts`.
  - one secondary entry point per other component, `@sima-palette/ui/<name>`: `switch`, `slider`,
    `segmented`, `tabs`, `popover`, `bubble` (`NeatBubble`, `neat-bubble`: a speech bubble with a
    tail that points at its `anchor` (`NeatBubbleAnchor`, an element or several), on the popover's
    panel surface, shown while it has one; it prefers its `side` and takes another where that has
    no room, follows its anchor as boxes scroll and hides while the anchor is out of view; it is
    drawn in the CDK overlay and its `id` is for an `aria-describedby`; the code block's notes use
    it), `confirm`, `input` (`NeatInput`, the text field, filling its container or, with
    `width="content"`, as wide as the browser makes an input), `number-field` (`NeatNumberField`,
    one whole number committed on Enter or on leaving the field; with `step`, the input is a
    spinbutton with − and + inside its box, the kit's `minus` and `plus` icons, pointer-only buttons
    that commit at once, held to `min` and `max` and `aria-disabled` at or past a bound or with no
    number shown (typed, if whole digits within the bounds, else `value`; null is shown as "–");
    `reset()` shows `value` again for an owner that refused a committed number; `unit` is text inside the box
    after the number, `neatNumberFieldSuffix` content follows the box, and `showLabel` false leaves
    the label the input's name only; the label holds only its text, so the steps are not inside it;
    with steps or a unit its box is helm's `input-group`, the group, an addon at each end for − and
    +, the unit as the group's text and the input as its control, copied behind a drift spec with
    the input's full focus ring, no dark fill and the not-allowed cursor while disabled, without
    helm's `group` roles, since the input is the one control, and with the kit's own step buttons,
    since helm's ghost hover does not show; it fills its container, the box taking what the label
    and suffix leave, the number and unit in the middle between the steps, or with `width="content"`
    is as wide as its number and unit, as 0.43 drew it), `line-list`,
    `select`
    (`NeatSelect`, a labeled listbox combobox, its label shown above it with `showLabel` or, with
    `labelPosition="inline"`, before it on its row; `describedBy` names the element that describes it,
    on its trigger as the slider's goes on its thumb; it fills its container, or with
    `width="content"` is as wide as its choice, helm's own trigger held to the room it has),
    `progress` (`NeatProgress`, a bar or, with a `heading`, a titled readout, which the progress
    toast renders through), `drop-zone` (`NeatDropZone`, files by drop or by the system's chooser),
    `dialog` (`NeatDialog`, the general modal dialog, with `neat-dialog-body` and
    `neat-dialog-actions`) and `empty` (`NeatEmpty`, `neat-empty`: Spartan's empty state taken as it
    is, for a large area where no part of the app is shown, such as a tile grid with every tile
    hidden: an optional `icon`, a required `heading` as a real heading at `headingLevel` (3 by
    default), the content as its description and elements marked `neatEmptyActions` as its actions;
    the video tile's "No signal" is its own `notice`, not an empty state),
    `grid` (`NeatGrid`, `neat-grid`: lays its children out in columns and rows, by areas, shares
    and fixed tracks, and arranges them anew from widths of its own (`layouts`); `NeatGridCell`
    names a child for an area; how it lays out is under "How the grid lays out" below),
    `toast` (`NeatToasts` and `neat-toast-host`), `search-palette` (`NeatSearchPalette`,
    `neat-search-palette`: a search over the whole app, its trigger for the top bar
    (`neatTopbarEnd`) with Ctrl K, ⌘K on a Mac, and the palette it opens, the CDK's own `Dialog`
    anchored near the top so it does not jump as the results change; the app's `search` function
    gives `NeatSearchGroup`s of `NeatSearchItem`s, each a link the palette opens through the router,
    and the field is a `neat-search` as a combobox over their listbox; its backdrop is helm's
    dialog backdrop, copied behind a drift spec as the dialog's and the confirm's are), `select-list` (`NeatSelectList`, a listbox of rows
    in columns, with the `neatColumn` templates that lay them out and `NeatSelectListGroup` for
    rows under headings) and `file-browser`
    (`NeatFileBrowser`, a tree's breadcrumb, count, filter and rows, built on `select-list`
    and the primary's `NeatSearch` and `NeatBreadcrumbs`; `NeatFileNode` is its tree), `badge`
    (`NeatBadge`, `neat-badge`: a short status or fact in a small pill, Spartan's badge in the
    kit's tones, and `NeatBadgeButton`, the same as a button; their `NeatTone` is the primary's,
    since a select list's `rowTone` takes the same tones; `variant` (`NeatBadgeVariant`) is `soft`
    by default, the tone's color on its `--neat-tint-<tone>-accent`, or `solid`, the tone's status
    fill, for the rare badge that must stand out (a video tile's notice); a soft badge belongs on a
    card or the page, not on a toned list row, whose selected fill is the same tint, so a toned
    row's badge is solid; warning's soft text is `--neat-warning-text`, and neutral is muted text on
    `--neat-chip-neutral` in both, a gray that shows on the card, the page and a hovered or
    selected row's `--accent` in both schemes; how it is built on helm's badge is under "How the
    kit is built on Spartan" below), `status-chip` (`NeatStatusChip`, `NeatStatusChipButton` and
    `NeatStatusChipVariant`, the badge's old names, deprecated in 0.44 and kept for one release:
    they keep 0.43's colors and default, `solid` still their default and `tinted` the badge's
    `soft`, while their shape is the badge's, a 20 px pill with helm's focus ring on the button),
    `details` (`NeatDetails`, the
    key/value list of an aside; `--neat-details-term-width` on an ancestor lines several up, and
    a term wider than a fixed column breaks inside the word),
    `code-block` (`NeatCodeBlock`, `neat-code-block`: code on the muted fill as written, `wrap` or
    `scroll` for a long line, with `copy`, what the code is, a Copy button named after it,
    `language` to color it in the theme's code colors, `lineNumbers` for a gutter of numbers,
    `marks` (`NeatCodeMark`) to set lines and parts of lines apart and dim the rest, and `steps`
    (`NeatCodeStep`) with the `step` model and `stepControls` to walk through it, and
    `ng-template[neatCodeNote]` (`NeatCodeNote`, with its `NeatCodeNoteContext`) for a note in a
    bubble beside the step's marks or a hovered mark;
    `provideNeatCodeLanguages` (with its `NeatCodeLanguages`) adds languages; and
    `NeatCopyButton`, that button alone, for text shown some other way. An app that colors its code
    itself puts its spans inside the element, shown in place of the block's own lines, `code`
    staying what is copied; the showcase's snippets do this with the generator's runs. How it
    colors and marks code is under "How the code block colors code" below. The clipboard needs a
    secure context, and the button says when it could not copy. Not helm's `code-block`: its Copy
    button is an unnamed icon that hides until hover and ignores a refused clipboard, and its
    dynamic icon fails adoption),
    `table` (`NeatTable`, Spartan's table look on a plain `table` (helm's per-element classes as
    `:where` rules on the app's own `thead`, `tr`, `th`, `td` and `caption`, held by a drift spec):
    a rule under every row, a row filling under the pointer or while selected
    (`data-state="selected"`), 2.5rem medium-weight headings, a row heading's too; and
    `NeatNumeric`, which end-aligns a column's figures on one line with tabular digits, and
    `NeatFigure`, the same without the end alignment, for a cell with something after its figure; a
    table that gives up columns when its container is narrow says so itself, since the kit does not
    know the container),
    `field` (`NeatField`, a control under its visible name with
    a hint and an error, laid out as Spartan's vertical field (its gap, its label, its description
    and its error, copied from helm behind drift specs; the inputs stay plain, tied to no Angular
    form), and `NeatErrorNote`, a failure said in place, in helm's field error look), `collapsible`
    (`NeatCollapsible`, a section a labeled button opens and closes, with a summary while closed; its
    `variant` is `section` or, for a note under a field, `note`, the same disclosure in the note's
    small muted text with `tone`'s dot and a `triggerId` for the field's `aria-describedby`),
    `callout` (`NeatCallout`, a note on a tint of its tone with an icon, a heading and actions, and
    `plainText` for the body in the text color),
    `card` (`NeatCard`, a card on Spartan's helm card with an optional `title` (a heading at
    `headingLevel`, 3 by default; `region` makes the card a landmark named by it, opt-in as the
    callout's; `--neat-card-header-min-height` is for the kit's own presets, a chart card's chip,
    not for apps), a `subtitle`, the elements marked `neatCardActions` at the header's end, one
    marked `neatCardTitle` in place of the title's text (a button) and those marked
    `neatCardFooter` in its footer; the content takes the height the card has left, so an image can
    fill an untitled card; the attributes are the card's own selectors, no import),
    `level-meter` (`NeatLevelMeter`, a live audio level as a bar of segments), `gauge`
    (`NeatGauge`, `neat-gauge`: a live value within a range as a ¾ arc, the figure and its `unit`
    inside, `min` and `max` below, optional `zones` (`NeatGaugeZones`, where warning and danger
    start) whose colors the value arc takes, a result phase for a measurement with an end
    (`result`, the label above it, `resultLabel`, such as "avg.", the closing motion `finish`, a
    `NeatGaugeFinish` of `NEAT_GAUGE_FINISHES`, and `resultColor`, a `NeatGaugeResultColor`, for
    the sweep and the figure), a `meter` named by `label` while it has a valid value and a `group`
    otherwise; how it is drawn is under "How the gauge is drawn" below), `markdown`
    (`NeatMarkdown`, `neat-markdown`: Markdown, as a model writes its replies, drawn in the kit's
    prose with its code block and table look, never as HTML; `streaming` for a text that grows,
    `motion` for how its newest text appears, a `NeatTextMotion` of `NEAT_TEXT_MOTIONS`,
    `cloudWords` for how many words the word cloud floats, `cloudBox` (a `NeatCloudBox`, default
    `NEAT_CLOUD_BOX`) for where, and `speech` (a `NeatSpeech`, its audio a buffer or
    `NeatSpeechSamples`) with `speakingMotion` (a `NeatSpeakingMotion` of `NEAT_SPEAKING_MOTIONS`)
    for the sentence being read aloud; and `neatSpeakable`, the sentences read aloud speaks, each a
    `NeatSpeakableSentence` with its range in the text, read as `NeatSpeakableOptions` say),
    `stream` (`neatStreamPost`, a streamed reply to a POST as its `data:` lines' JSON, with
    `NeatStreamError`, and `NeatEventStream`, an app server's typed server-sent events), `chat` (a
    conversation with a model: `NeatChatTranscript`, `neat-chat-transcript`, on helm's message and
    helm's bubble (the question in helm's `tinted` bubble at the end, the reply its `ghost`, without
    a box, across the width, no avatar), drawn from the app's `NeatChatMessage`s with
    `ng-template[neatChatMessageFooter]` and `ng-template[neatChatErrorActions]`, its replies'
    `textMotion` (with `cloudWords` and `cloudBox`), passed to `neat-markdown`, its questions'
    `pictureMotion` (a `NeatPictureMotion` of `NEAT_PICTURE_MOTIONS`) with `pictureFlight` and
    `pictureScale`, its replies' `speech` with `speakingMotion`, its messages' suggestions
    (`suggestions` with `suggestionsStay`, `suggestionsLayout`, `suggestionsLabel` and
    `suggestionsSize`, the transcript's `suggestionsActive` and `suggestionChosen`, a
    `NeatSuggestionPick`), and `emptyTitle` and `emptyHint`
    before the first message;
    `NeatMessageBox`, `neat-message-box`, the message box with pictures (`pictureFromFile`), Send
    and Stop, Stop reading aloud while the app reads a reply aloud (`speaking`, `stopSpeaking`), its
    `glow` (a `NeatMessageBoxGlow`, one of `NEAT_MESSAGE_BOX_GLOWS` or `none`), `camera` (a Camera
    button and its dialog), `talk` (push-to-talk beside Send, with `recording`, `transcribing`,
    `listeningMotion` and `recorded`) and its suggestions above the text (`suggestions` with
    `suggestionsLabel`, `suggestionsDisabled`, `suggestionsLayout`, `suggestionsSize`,
    `suggestionsStay` and `suggestionChosen`); and `NeatPushToTalk`, `neat-push-to-talk`, the
    button held or tapped to ask by voice, alone or in the box, with `recording`, `transcribing`,
    `disabled`, `maxSeconds`, `recorded` and its `listeningMotion` (a `NeatListeningMotion` of
    `NEAT_LISTENING_MOTIONS`);
    and `NeatSuggestions`, `neat-suggestions`, a group of suggestions (`NeatSuggestion`: a
    label, a value of the app's, an optional image and description) with `suggestions`, `layout`
    (a `NeatSuggestionsLayout`; `auto` tiles when any has an image, else a row; a column only when
    asked for), `chosen`, `disabled`, `label`, `size` and `suggestionChosen`, which
    the transcript and the message box draw and an app can use on its own;
    how they are drawn is under "How the chat parts are drawn" below) and `charts` (live
    metric charts, drawn as SVG but for the heatmap, the score bars and the label timeline, which are
    HTML: `NeatSparkline`, `NeatTimeChart`,
    `NeatStackedChart` and `NeatHeatmap`, `NeatChartCard`, the card they sit on, with
    `NeatChartCardValue` for a value that moves, `NeatScoreBars`
    (a classifier's scores as labeled bars, with `NeatScore` and `neatLabelColor`, the one rule
    that colors a label like the bars do), `NeatLabelTimeline` (the classifier's recent results
    as colored runs over a time axis, with `NeatLabelRun`, colored by the same rule, and
    `NeatTimelineMotion`, `step` or `smooth` for whether it scrolls between updates) and the
    primary's `NeatSeriesSwatch` again; with `diagram` and `bev`, the only code that imports d3),
    `bev` (`NeatBev`, `neat-bev`: a bird's-eye view around a vehicle, with its model types
    `NeatBevFrame`, `NeatBevObject`, `NeatBevPoints`, `NeatBevLine`, `NeatBevGrid`, `NeatBevLayer`,
    `NeatBevSpoke`, `NeatBevShape`, `NeatBevBounds`, `NeatBevOverflow`, `NeatBevGuides`,
    `NeatBevObjectId`, `NeatBevPick` and `NeatBevPoint`; how it draws is under "How the bird's-eye
    view is drawn" below), `map` (`NeatMap`, `neat-map`: a map of the world in the kit's look, a
    base map that MapLibre draws from vector tiles in the theme's colors, with the app's data over
    it, as the bird's-eye view draws it; `NeatMapMarkerTemplate` (`ng-template[neatMapMarker]`)
    for its markers; its types `NeatMapTiles`, `NeatMapBasemap`, `NeatMapBasemapLabels`,
    `NeatMapBuildings`, `NeatMapBounds`, `NeatMapWheel`, `NeatMapPosition`, `NeatMapFrame`,
    `NeatMapObject`, `NeatMapObjectId`, `NeatMapPoints`, `NeatMapLine`, `NeatMapGrid`, `NeatMapLayer`,
    `NeatMapGeometry`, `NeatMapFeature`, `NeatMapFeatureCollection`, `NeatMapMarker`, `NeatMapPin`,
    `NeatMapPinShape`, `NeatMapPinStyle`, `NeatMapPicture`,
    `NeatMapModels`, `NeatMapRoute`, `NeatMapRouteId`, `NeatMapWaypoint` and `NeatMapPick`; and
    `NEAT_MAP_OPENFREEMAP`, OpenFreeMap's address, and `NEAT_MAP_SEDAN`, the sedan's; tilted, it
    is a 3D view; how it draws is under "How the map is drawn" below), `diagram`
    (hand-placed diagrams: their model, `NeatDiagramView` (`neat-diagram`) with its templates,
    its legend's `NeatDiagramLegendItem`, its own Fit button's `NeatDiagramFitControl` and its
    Expand button (`expandControl`, with `NeatExpand`'s `expanded` and `region` forwarded as the
    video tile does), `NeatDiagramLegend` (`neat-diagram-legend`, the legend
    on its own, deprecated in 0.49 and kept for one release), `NeatDiagramMessages`
    (`neat-diagram-messages`) with its `NeatDiagramRateCard` (`neat-diagram-rate-card`) and
    `NeatDiagramAnimationSettings` (`neat-diagram-animation-settings`), `NeatDiagramFigureCard`
    (`neat-diagram-figure-card`, a note's count or time), `neatDrillDownLevel`, `neatBatchTimes` and
    `neatParseMessageSettings`; how it draws is under "How the diagram is drawn" below),
    each exporting that component and its types; `lucide`, which has no component: its public API
    is `export * from 'lucide'`, every glyph of Lucide for `neat-icon`'s `name` (the icon rule is
    under "The kit's icons" below); and
    `video`: the video tile, the tile grid and what they need (overlay drawing, metadata sync, the
    overlay palette), and the region-of-interest editor with its swatch and `neatRoiNames`, which
    sit in the tile's overlay layer. The `pose-estimation` overlay draws a person (COCO names) and
    a hand (MediaPipe's 21 snake-case landmarks, `wrist` to `pinky_tip`) from one message: the
    two name sets are disjoint, so one link list serves both. Its `showBoxes` setting turns the
    box and label plate off, and `objects` rows (as for detections) style a pose by its `label`.
    The overlays word a confidence in one place (`withConfidence` in `overlays/draw-context.ts`):
    "car (87%)", or the label alone when the confidence is missing or not a finite number. Every
    overlay's label sits on the one label plate (`drawLabelPlate`), its text in the class color,
    and the plate stays inside the overlay's top, left and right edges. A box's label (a
    detection's, a segment's, a track's, a pose's) stands just above the box's top edge on screen,
    at its left edge in the picture (`boxLabelAnchor`, then `drawBoxLabels`), and an overlay draws
    its labels after all of its boxes and masks, so none of them crosses a label; where boxes
    overlap, a later label covers an earlier one.
    A detection may carry `oriented_bbox` (`[cx, cy, width, height, angle]`, the center and size in
    video pixels, the angle in radians turning the box clockwise on screen): the overlay then draws
    that rotated box as one closed path through its four corners, mapped as every point is, so a
    mirrored or flipped tile turns it the other way by itself, and `bbox` stays its upright extent,
    which the region filter reads. Anything but five finite numbers falls back to `bbox`. Its label
    stands upright at the box's corner topmost on screen (on a flipped tile, the lowest in the
    frame), its plate above the corner (of two corners equally high, the one with the smaller x in
    video pixels, so a box at angle 0 labels at its top-left as an upright box does, and on a
    mirrored tile the same frame corner anchors it). The classification list is laid out in CSS
    pixels from the picture's top-left corner on screen (its top edge on a flipped tile too, the
    rows going down), so its rows never overlap on a small tile.
    `NeatVideoTile`'s `mirror` shows the picture as in a mirror (a selfie view), and its
    `flipVertical` turns it top to bottom; the two together turn it 180°. The video flips by the
    stylesheet (`data-mirrored`, `data-flipped`, each a `transform`, with one rule for both) and
    every overlay's geometry flips in the one mapping strategies read (`orientLetterbox`, so a
    rectangle's width or height goes negative; an RLE mask, an image that a negative size does not
    flip, is drawn through a context turned by the scales' signs), while text stays upright:
    mirrored, it is right-aligned at its anchor and a label plate ends at its anchor; flipped, a
    box's label still stands above the box as it shows, and a joint's name above its joint.
    `videoBox`, the bar, the no-video note and the `neatTileOverlay` layer are not flipped
    (projected content reads `mirror` and `flipVertical` from the app), and the region-of-interest
    editor follows neither. Its
    `frameListener` (a `NeatTileFrameListener`) is called once per presented frame, outside
    Angular, after drawing, with a `NeatTileFrame`: the frame's `now` and the `messages` the
    overlay drew, each with a `held` flag; keep it cheap and write a signal only when a value
    changes. A listener that throws is logged once and the frames keep drawing.
    A source with `frames` (`NeatEncodedFrames`, its encoded frames, JPEG) is drawn by the tile on a
    canvas of its own beside the `video` element: the frames canvas (`canvas.frames`, its backing
    store the picture's own size, set only when that changes), shown in place of the video while the
    host has `data-frames`, with the same `object-fit`, letterbox, `videoBox`, stopped frost,
    `mirror` and `flipVertical` (the stylesheet's rules name `:is(.video, .frames)`), `notice` and
    expand control, and the overlay drawn over it as over a stream. A frame scheduler
    (`frame-scheduler.ts`, beside the frame loop) holds the frames until they are due, decodes the
    newest due one at a time with `createImageBitmap`, and draws it, all outside Angular. A source
    with both a `stream` and `frames` plays its stream, and the tile says so once in dev mode. A
    frame that does not decode is skipped, said once per tile; a draw that throws is an uncaught
    error. `frameStats` runs in frames mode too, its `video` describing the frames canvas
    (`NeatFrameStats`).
    `exactOverlays` (off by default) puts a stream's picture on that same frames canvas, so the
    picture and its overlays change in one main-thread commit. Why: the browser composites the
    `<video>` apart from the overlay canvas, which the main thread draws in the video frame
    callback, so the overlays can reach the screen a refresh (17 ms at 60 Hz) after their frame, two
    under load. In recordings of a headless compositor's output (Chrome on sway, one 15 fps tile, 1x
    and 4x CPU, with and without a busy main thread), a box was one frame behind for 28 to 38 % of
    the time without it and for less than 1 % with it. The frame handler copies the video with
    `drawImage` before it draws the overlays (`copyPicture`). The canvas covers the video under
    `data-exact`, not `data-frames`, which hides the video: the video stays rendered under it, since
    a browser may stop delivering frames for a video that is not (Chrome goes on even with
    `display: none`; others are unchecked). Whatever used the canvas empties it when it ends (a run
    of encoded frames, a stream, the input turned off), so no old picture covers a stream. Why
    opt-in: it costs a copy per frame on the main thread, and the picture then waits for that
    thread, where the video alone plays on while the page is blocked. It changes nothing for encoded
    frames, which draw together with their overlays already.
    `barHeight` (a signal beside `videoBox`) is the bar's laid-out height in CSS pixels, 0 without a
    bar, for content in the `neatTileOverlay` layer that keeps clear of it.
    `expandControl` puts the kit's Expand button (`ɵNeatExpandButton`, below) in the tile's
    top-left corner, which shows the tile over its `region`, the whole window by default
    (`NeatExpand`, which every tile carries): "Expand <label>" in place, "Close" expanded. The
    tile's ResizeObserver resizes its canvas for the new size, so the overlays follow.
    `notice` is what keeps the stream from showing as it should ("No signal", "Inference stopped"),
    with or without bars: without video it takes the no-video note's place, an icon above the words
    with no card, muted on the empty tile and white on a stopped tile's frosted frame; while video
    plays it is a solid `neat-badge` of `noticeTone` (`warning` by default) in the picture's
    top-right corner, placed by `videoBox`. Why an input and not a part an app projects: the tile
    owns its no-video note, so one input decides which of the two shows, and the look stays the
    tile's. Content an app places on the picture itself follows `videoBox`.
    `colorOf(type, item)` (a `NeatOverlayType` and a `NeatOverlayIdentity`, the item's `id` and
    `label`) is the color the overlay draws an item in, for a swatch in a list beside the tile: a
    track by its id, a pose by its label's style row or else its id, the other types by their
    label's style row or else its class color, which every tile and bird's-eye view of the page
    shares (track and pose colors are the tile's own). It is null until the overlay has drawn the
    item, and again once its color is taken back. It reads the allocator's signals (the page's
    for classes, the tile's for tracks and poses) and `settings`, which move only when a color is
    given or taken back, never per frame, so a template or a `computed` that calls it follows, and
    asking records no draw. The rule each type colors by is stated once (`item-colors.ts`), for the
    strategies' drawing and for `colorOf`. `neat-bev`'s `colorOf(label)` is the same for the view.
    And `insight` (`neatInsightChannel`, one Insight channel's video and metadata over WebRTC as a
    tile's source, with its `notice`, `failure`, `videoDelayMs` and `stats`; how it connects is
    under "How an Insight channel connects" below).
    Public API is `projects/neat-ui/<name>/src/public-api.ts`; its
    code lives in `projects/neat-ui/<name>/src/lib/`.
    Why one entry per component: an app's main bundle carries only the entries its shell imports,
    and a lazy route can keep a component (video's canvas, frame-loop and overlay code most of all)
    out of the main bundle only if it is a different import.
  - To add an entry point: create `projects/neat-ui/<name>/` with `ng-package.json` and
    `src/public-api.ts` as the existing ones have, add its path to `tsconfig.json` and to
    `projects/bench/tsconfig.app.json` (below), and add its selectors to `SECONDARY_ENTRIES` in
    `tools/check-dist.mjs` and its public API to the list in `src/public-api.spec.ts`.
    `npm run test:tools` fails until the table matches the entry folders and the bench has the path;
    the lint direction rules and the stylesheet's `@source` glob find a new entry by themselves. The
    stylesheet's scan skips `video`, which styles itself with component CSS only: a Tailwind utility
    in video code needs that exclusion lifted in `neat-ui.tailwind.css`, with the reason there.
    The docs need their part too: a topic for the entry's parts in
    `projects/showcase/src/app/docs/topics.ts`, its examples folder (below), and
    `npm run docs:emit`.
- `projects/showcase`: the component gallery, which is the kit's docs (below).
- `projects/bench`: the rendering bench, an app that measures the diagram's drawing and is never
  published (below).

**The showcase is the kit's docs, generated from the kit's source and its own examples.**
`npm run docs:emit` reads the public API of every entry point (selectors, inputs, outputs, models,
types, defaults, doc comments) with the TypeScript compiler API, and every `*.example.ts` under
`projects/showcase/src/app/examples/<topic>/`, and writes typed modules into
`projects/showcase/src/app/docs/generated/`. They are committed, as `tokens.generated.css` is, so a
change to the public API or to an example shows in review as a diff and a fresh checkout needs no
pre-step; never edit them. Why generated: hand-written docs drift from the code. Here the API panel
is the doc comment, and the snippet under an example is the files that render it. One of them,
`kit-version.ts`, is generated from the package manifest (`projects/neat-ui/package.json`'s
`version`, which the showcase's top bar shows). That version is the placeholder `0.0.0-development`
in the repo, since a release's version lives in its git tag and nothing commits it; each build sets
the real one with `tools/set-kit-version.mjs`, which writes it into the package's manifest and into
`kit-version.ts` with `docs:emit`'s own renderer (`tools/kit-version.mjs`), as CONTRIBUTING.md's
"Where the version comes from" says.

- A topic is one page, `/<group>/<topic>`, or `/<group>/<category>/<topic>` in a group with
  categories: its examples, each live with its code, and the API panel of its parts beside them.
  The groups, the categories, the topics, each topic's parts (each part in exactly one topic), its
  lead parts (the ones the body introduces) and its lazy loader are `docs/topics.ts`, written by
  hand. A topic with `fit: true` gets a Fit button in the top bar that calls `fit()` on each of
  its examples that has one.
- **The rail has four items: Getting started, Theme, Layout and Components.** Getting started is
  the showcase's own, in no group, with two sub-pages in the rail: the Quick start
  (`/getting-started`, `pages/getting-started.page.ts`), how an app starts on the kit, its snippets
  held to the kit by its spec (the package's name, the stylesheet's export, the favicon the
  package ships, each part imported from its entry), and its note for coding agents held to the package README's rules for an app; and
  the Tutorial (`/getting-started/tutorial`, `pages/tutorial/`), for someone following by hand,
  from installing Node.js to a small streams app, each step ending with a picture of what it shows
  (`public/tutorial/<step>.webp`). The tutorial's code is real files, a folder per step under
  `pages/tutorial/steps/`, each holding the files its step involves as they stand after it (the
  unchanged ones its code needs included), so the build type-checks every step and the page's spec
  renders the app as the steps leave it; `docs:emit` writes them into
  `docs/generated/tutorial.ts`, showing a file only where it differs from an earlier step. A change
  to a step is a change to its files, then `docs:emit`, and a new picture where it shows
  differently. A group is a rail item, navigated as the kit says an app
  is (below): Theme's and Layout's few topics (`topics`) are its `children` in the rail;
  Components' categories (`categories`: Actions, Forms, Status, Data, Charts, Diagram, Video) are
  its `children`, and each category's topics are the page nav (`nav[neatPageNav]`, with a filter)
  of its pages, the API panel still the page's aside. `/<group>` goes to its first topic and
  `/components/<category>` to the category's first, the routes the rail's links need; an address
  that changed has no redirect, and only the catch-all, to Getting started, takes an unknown one.
  Why categories and not more rail items: a rail item per category read as an area of an app when
  the categories are only filing, so a new component topic goes under a category and a new
  category is a sub-page of Components, never a rail item. A category lists its topics alphabetically by
  label (`docs.spec.ts` holds it), so a reader finds a part by its name; a new topic goes in at its
  place. Topic ids are unique across groups
  (`docs.spec.ts`), since an id is also the examples folder and the `/demo/<id>` path. Escape
  hatch: a fifth rail item is a change to this rule, raised with the maintainer, not a new group in
  `topics.ts`.
  **The docs' search** is the kit's search palette in the top bar (`app.ts`, through
  `neatTopbarEnd`; Ctrl K from any page) and the `/search?q=` page of every result
  (`pages/search.page.ts`, a route with no rail item, so the rail keeps its four). Both read
  `search/docs-search.ts`: the topics and Getting started from `topics.ts` at once, and the parts,
  their members and the examples from `docs/generated/search-index.ts` once it loads (`docs:emit`
  writes it: each with the first sentence of its doc or caption, about 150 kB, loaded on the first
  search), each placed on its topic's page at `#api-<Name>` or `#example-<id>`. The matching (a
  name first, then other words) is `search/match.ts`, which the icon finder shares.
  A topic that is no part's docs (the theme's tokens, the icon finder) is hand-made: `page` (a
  lazy component) instead of `load`, with no parts, no examples module and no inputs, so it
  belongs to a group's own `topics`, not to a category.
- An example is a standalone component in `examples/<topic>/<id>.example.ts` (a numeric prefix
  orders the examples and is not part of the id). Its class doc is its caption: prose shown above
  it and left out of the snippet. Its title is the class name in words (`CPUUsage` is "CPU usage"),
  and the kit parts it imports are the "Shows" links. Its template is its own file beside it,
  `<id>.example.html` with the same prefix (`templateUrl`), never an inline `template`. Why: apps
  and their coding agents copy the examples, so they have the layout an Angular app starts with
  (`ng new` makes `app.ts` and `app.html`). The template, the data files it imports and the
  stylesheets it names (`styleUrl`) must be files of the topic folder, and are shown as further
  files of the snippet, in that order after the example's own file. It is real code: built,
  linted, and given a spec where it has behavior.
  A caption names only what an app can import: a code span or an identifier-shaped word in it
  that names something the kit declares but does not export (or a `ɵ` name) is a doc problem, as
  in a part's doc comment. The showcase's own `app.ts` is one more example of the `shell` topic
  (`SHELL_EXTRA` in `tools/docs-emit.mjs`), shown as code only because the page already sits in
  it, with its template `app.html`; it needs a class doc like any example, and counts once the
  topic has an examples folder.
- How the docs show an example is said by bare tags at the end of its class doc, each alone on
  its line: `@unpadded`, its live area without the inset, for an example that fills it to its
  edges (the diagram's Filling its card), and `@page`, a route of its own at
  `/demo/<topic>/<example>` that its card links to, for an example that needs the whole page (its
  own toolbar, page nav, panel or shell, which a docs page keeps for itself), and `@gallery`, the
  one example of its topic whose picture stands for the topic in the README's gallery (a second
  in a topic is a doc problem; a topic with no example that makes a good picture has none and is
  named under its section instead), and `@animated`, an example whose point is motion (a live
  chart, the bird's-eye view, the live dot's pulse), which the Markdown docs and the README's
  gallery show as an animation, its still picture kept for a reader who asked for reduced motion;
  it does not go with `@capture` (a doc problem), and an example that moves only when a reader
  acts on it (a slider) is not one; and `@unpictured`, an example the Markdown docs show with its
  caption and code but no picture, for one whose point is what a widget reports to the app and
  takes from it (the "From the app" examples, the bird's-eye view's Interaction), which a picture
  cannot show and which the showcase runs, and for one whose picture would depend on an online
  service (the map's OpenFreeMap tiles), which the pictures must not; the capture skips it, and it
  takes no `@gallery`,
  `@animated` or `@capture` (a doc problem). Why per example: how
  an example shows is a fact of that example, beside the code that needs it, so no stylesheet
  outweighs the card's padding and no topic sends examples that fit a card off to a page. Any
  other tag, or text after one of these, is a doc problem. Escape hatch: a new way to show an
  example is a new tag (`EXAMPLE_OPTIONS` in `tools/docs-emit.mjs`, `DocsExample`, the example
  card), never a rule in an example's stylesheet that reaches into the card.
  One tag takes words: `@capture click <selector>` or `@capture hover <selector>`, for an example
  whose content opens in an overlay (a popover, a tooltip, a dialog, a toast, an open select). The
  page ignores it; the docs' pictures (below) click every element of the example the CSS selector
  matches, or hover the first, and show what opened: beside the example, or alone when it is modal
  or opened away from it. `docs:emit` checks its action and that it is one line; a selector that
  matches nothing is a warning of the capture, which then pictures the example as it is.
  An example the docs picture by driving it takes a script instead: `@play hover <selector>`,
  `@play click <selector>` (either with `at <x>%,<y>%` of the target's box before the selector)
  and `@play wait <ms>`, one step a tag, in order. Its still shows the state the script leaves
  (an open section, a crosshair, the last tooltip), framed with what it opened as for `@capture`
  (each example is taken on a page of its own, so only its own overlays are framed; the two do
  not go together, a doc problem), and with `@animated` the
  animation shows the script run: a drawn cursor glides to each target, then hovers or clicks it.
  `@hide <selector>`
  names the example's controls that only drive it for the reader (the slider under a progress
  bar, a "Next value" button): the pictures leave them out (no opacity, so the script still
  drives them) and draw no cursor. Why: hover and click behavior is the point of a tooltip or a
  collapsible, so the cursor shows it; a progress bar's slider is not, so the bar moves alone.
  `@animated` takes a length and a rate where the defaults do not suit (`@animated 8s 20fps`, the
  messaging pipeline, whose dots jump at 10 frames a second); a script runs as long as its steps
  take. `@animated lossy` encodes it lossy (below), for motion that lossless encoding makes
  several times too large.
  `@still <seconds>s` is the moment a still is taken, for an example that changes on a timer (a
  reply that streams in, then pauses): how long it runs on the pictures' fake clock (below),
  counted from the example's construction, more than 0 and at most 20 s, and 1.2 s (the settle
  time) without it (`@still 4.3s`, the streaming reply whole in its pause). Timers that start only
  after a load (a chunk, a grammar) are not pinned to the clock. With `@capture` or `@play` it is
  how long the example runs before it is acted on; the still follows once the action has settled.
  Pick a moment well inside the state meant, read from the example's timers, not on its edge. It
  takes no `@unpictured` (a doc problem), and the animation keeps its own settle time.
- `npm run docs:emit -- --check` (which `npm run test:tools` runs, so CI does) fails on a stale,
  missing or extra module and on doc problems: a part or an own input, model or output without a
  doc, an example without a caption or with a tag that is not one of its options, a caption naming
  a name the kit does not export.
  `docs:emit -- --watch` keeps the modules live while editing; `npm start` writes them once first.
  `docs/docs.spec.ts` fails a public export in no topic or in two, a component, directive,
  service or function of a topic that none of its examples shows, and a topic page that does not
  render in jsdom with its examples and API panel.
- **The examples' pictures** for the Markdown docs come from `npm run docs:capture`
  (`tools/docs-capture.mjs`): it builds the showcase, serves it and, in Chrome through Playwright,
  takes each example's live area in light and dark as WebP,
  `docs/images/<topic>/<example>.<scheme>.webp`. It takes an example on its capture route,
  `/capture/<topic>/<example>` (`captureRoutes` in `docs/docs-routes.ts`): the example alone in
  its live area (`docs/live-area.ts`, the same component its card shows it in), 900 CSS px wide
  inside its border, 1800 px at the pixel ratio of 2, which `live-area.css` states once and the
  tool checks before each picture. Why: taken on the docs page, a picture's width was what the
  rail, the page and the card left, and 0.46's narrower rail widened every picture by 8 px; on the
  capture route the docs page's layout no longer moves a picture. The capture routes are an app of
  their own with no shell (`capture/capture-root.ts` and `capture.config.ts`), which `main.ts`
  bootstraps for a `/capture/` address, since only the tool opens one, by a full load. A page
  example (`@page`) is its content area on its `/demo/` route, in the shell, which is its subject.
  Every example is taken in a browser context of its own, on Playwright's fake clock, held from
  the start: the page's timers, frames and CSS animations move only as the tool moves them, what
  the page loads finishes on the real clock in between, and every example starts alike (its
  timers' time from 0, the date fixed in UTC, `Math.random` seeded, fresh storage). So an example
  that changes on a timer is pictured at the same moment in every run and both schemes, its settle
  time or its `@still` after its construction; a `<video>` alone plays on the browser's clock.
  The showcase's test patterns are canvases painted on the fake clock and streamed to the video in
  real time, which drops a frame that comes within a thirtieth of a second of the last, so a still
  waits until each such video shows its canvas's last paint (the canvas marked as changed until a
  new frame comes, then no new frame for 200 ms): its video stills are the same in every run but
  for a track's trail, which the overlay builds from the frames that reached it. A map's tiles are
  parsed in MapLibre's worker on the real clock, so a map is pictured once it is no longer
  `aria-busy`, the fake clock stepping a frame at a time until then, and so is the camera dialog
  once its preview is no longer busy; the example then runs its settle time again, so what
  the end of loading starts (Take fading in) ends too. Chrome's fake camera shows the showcase's
  shelf picture (`tools/fake-camera.mjs`, a Y4M frame), not its moving test pattern. Since each
  example has a context and a clock of its own, the tool takes several at once (`--jobs`, 6 by
  default, the knee on an 8-core laptop: the whole capture from 1057 s to about 330 s, about 4 GB
  of memory at its peak), the light and dark schemes together, and push-to-talk's examples alone
  after the rest (`REAL_CLOCK_PARTS`), since it records the fake microphone in real time, which
  load stretches. Which examples go alone was measured, not assumed: taken beside others, the
  maps' and the chat parts' stills came out byte for byte the same, the video tiles' the same as
  alone but for a trail, and the chat parts' other animations differ only as two runs alone do. A new part goes on the list when
  its pictures beside others differ by more than between two runs alone.
  A map reads its `.pmtiles` file by range requests, which the tool's server answers. Fixed viewport and pixel
  ratio, reduced motion, the corners transparent; Chrome's canvas encodes, so there is no image
  library for the stills. An `@animated` example is also taken as an animation,
  `<example>.<scheme>.animated.webp`: 4 s at 10 frames a second, at the stills' pixel ratio and
  framing, in a context without reduced motion on the same fake clock (stepped a frame at a time
  once the example has settled, the page's CSS animations with it), each frame cut losslessly in
  Chrome and the frames joined by sharp (libwebp), lossless at its slowest, smallest setting. Why
  lossless: the kit's flat colors and sharp edges come out smaller lossless than lossy at that
  setting (the bird's-eye view: about 260 kB against 1 MB from Chrome's lossy encoder), with no
  artifacts; Chrome's own lossless encoder is a fast one, larger than its lossy. The exception is
  moving blur, which lossless encoding stores almost frame by frame: the message box's glows came to
  2.7 MB lossless and 400 kB lossy at quality 85, which looks the same at the docs' size, so such an
  example takes `@animated lossy` (quality 85, its transparent corners kept whole). A `<video>`
  plays on the browser's clock, not the fake one, so a video's frames come as the page shows them; a
  video frame callback is given the fake clock's time, as Playwright gives `requestAnimationFrame`,
  since the tile measures a stall between the two (it blurred for a frame every 1.8 s before). A
  scripted animation (`@play`, `@hide`) is framed anew each frame over the whole viewport, the
  example's part and its open overlays, and cut to their union, so a section that opens or a tooltip
  past the example stays in the picture; the cursor is drawn onto the frame, above every overlay.
  The trim measures an SVG's shapes as well as its box, since a drawing may run past it (the
  diagram's loops). It warns past its size budget (150 kB a picture, 400 kB an animation, 40 MB in
  all) and never fails for it, and it lists the pictures no example makes any more rather than
  deleting them. `-- --gallery` takes only the `@gallery` examples, and `-- --only stills` or
  `-- --only animations` only the one kind. Pictures are committed (the docs pages and the README's
  gallery show them) and retaken at a release, not on every change: a picture is a few dozen kB, an
  animation a few hundred, that git keeps forever. It is not run in CI.
- **The Markdown docs** are written by `npm run docs:pages` (`tools/docs-pages.mjs`):
  `docs/README.md`, the index, and `docs/<group>/<topic>.md` for each topic generated from the kit
  (a hand-made one, the theme's tokens, has none). A page is the writing guide's page shape: the
  lead part's first paragraph, a picture, the import (without the deprecated parts, which are no
  parts to start using and are named only in the API), each example (caption, picture, code folded
  in `<details>`), then each part's API (kind, entry, selector, doc, inputs, models, outputs and the
  rest, a part's name linked to the page that documents it). It shows an example's picture only
  when `docs/images` has it, so a new example never waits for a capture, and its animation in the
  picture's place when that is taken too: a `<picture>` whose first sources give the still to a
  reader who asked for reduced motion (`pictureSources`, which the gallery's cells share). The
  pages are generated: never edit them, and Prettier leaves them alone (`.prettierignore`);
  `npm run test:tools` fails when they are stale, and a page of a topic that is gone is removed
  (only a `.md` file directly in a group's folder, `removablePage`).
- **The README's gallery** is written by `npm run docs:gallery` (`tools/readme-gallery.mjs`)
  between its two markers, from `topics.ts` (a group's own topics or each category as a section,
  Charts, Diagram and Video first, `LEAD`, then the rest in rail order) and the `@gallery` examples, each picture light and dark in a `<picture>` and linked to
  its topic's docs page. `npm run test:tools` fails when it is stale or a pick has no picture. The
  README's quick start repeats the Getting started page's snippets, and that page's spec
  holds them to it.
- **Links stay whole:** `tools/markdown-links.mjs`, in `npm run test:tools`, fails a relative link
  or picture in README.md, CONTRIBUTING.md, AGENTS.md or `docs/` that names no file, or an
  `#anchor` that names no heading of its Markdown file (anchors as GitHub makes them).
- `provideNeatUi` and `provideNeatTitles` configure an app once, in its `app.config.ts`, and
  `NeatToastHost` is rendered once, in its root template, so no example can show them without
  faking their use (a second host would show every toast twice); `docs.spec.ts` names them as
  exempt from the rule that a function or a component has an example.

**The toast host is rendered by the app, once, beside the shell.** `<neat-toast-host />` goes next
to `<neat-shell>` in the app's root template (as the showcase's `app.ts` does); `NeatToasts` shows
nothing without it. Why not in the shell: the shell is the primary entry, which cannot import a
secondary one, and an app that shows no toasts should not carry them. The host renders in the CDK
overlay layer, not where it stands, so a modal dialog's `aria-hidden` on the page does not silence
it and it can sit above a dialog (each new toast brings the stack to the front). Two layers: the
visible stack (`aria-hidden`, takes no pointer events) and a never-re-shown, visually hidden
`aria-live` region that announces each toast once.

**The entry points depend one way.** A secondary entry may import the primary and other secondary
entries only through the package name (`from '@sima-palette/ui'`, `from '@sima-palette/ui/input'`),
never by a relative path across the boundary; the primary never imports from a secondary entry. Why:
ng-packagr builds the primary first and gives each secondary the built package, so a relative path
would copy the primary into the entry's bundle, and an import the other way is a cycle. Two tools
guard the two halves: ESLint (`no-restricted-imports` in `projects/neat-ui/eslint.config.js`, run by
`npm run lint`) fails a relative import from entry code out to a `src` folder or another entry, and
any import of an entry (relative or `@sima-palette/ui/<name>`) in the primary; `npm run check:dist`
fails a build that lacks an entry's FESM, or whose primary bundle contains a selector of a secondary
entry (`neat-video-tile`, `neat-segmented`, ...), which catches entry code that reached the primary
some other way. Specs are not packaged but stay under the rule, except for what they cannot do
without and may import by relative path: `src/lib/theme/` (the helpers the primary does not export),
`src/lib/ui/` (the vendored helm source their drift checks read as text) and
`src/lib/typography/helm-classes.testing.ts` (what reads helm's classes from that text, and the way
a drift check compares them: the kit's set is helm's less named departures and plus named additions,
so a class helm adds and one it drops both fail; the checks written or rewritten for 0.44 do this,
and any new or touched one follows the pattern, while older ones still check only that each copied
string is in helm, until their part is next touched), and `planetiler/neat-map-extras.yml` (the
map's extras profile, which the map's style spec reads as text to hold the kinds it draws to it).
The primary's `public-api.spec.ts`, which compares it with every entry, is the one file that imports
entries by relative path. A new export goes into the entry point that owns its code, and only what
an app or the showcase needs is exported: a helper that only the kit's own code uses stays internal.

**d3 belongs to three entries, each to its own packages.** `charts` imports `d3-scale` and
`d3-shape`, `diagram` and `bev` import `d3-zoom` and `d3-selection` (each by its exact name, no deep
paths; both pan and zoom with them), and nothing else imports d3. ESLint (`@typescript-eslint/no-restricted-imports` in the root
`eslint.config.js`, which the kit's and the showcase's configs both take) fails any other import of
`d3` or `d3-*`; `tools/lint-boundaries.test.mjs` runs the real configs over sample code to prove it
fires and that the entry-direction rules above still do. Why: d3 reaches an app's bundle only
through the entry its lazy route imports, and the apps draw through the kit's components, never
through d3. The diagram's rate card and figure card draw their history with `NeatSparkline`,
imported from `charts` by package name as any entry may: in a production build only a page that
uses one of the two carries `charts` and its two d3 packages (about 16 kB minified); an unoptimized
build loads the whole entry.
Licenses: `d3-scale`, `d3-shape`, `d3-zoom` and `d3-selection` are ISC licensed runtime
`dependencies` of the package, listed in `allowedNonPeerDependencies`; what `d3-zoom` brings with it
is ISC too (`d3-dispatch`, `d3-drag`, `d3-interpolate`, `d3-timer`, `d3-transition`) but for
`d3-ease`, which is BSD-3-Clause. A new d3 package is a new dependency: check its license and its
own dependencies' before adding it here and to the rule.

**marked belongs to the markdown entry.** `markdown` lexes Markdown with `marked` (an exact version,
in `allowedNonPeerDependencies`) and draws it with the kit's own templates; nothing else imports it.
ESLint (`MARKED` in the root `eslint.config.js`) fails an import of `marked` outside
`projects/neat-ui/markdown/`, and `tools/lint-boundaries.test.mjs` proves the rule fires. Why: it
reaches an app's bundle only on a page that shows Markdown. License: `marked` is MIT and has no
dependencies of its own. A change of its version is reviewed like a dependency added: its license,
its dependencies, and the Markdown specs, which pin how blocks and half-finished marks lex.

**MapLibre, pmtiles and three belong to the map entry.** `map` draws with `maplibre-gl`, reads a
`.pmtiles` file with `pmtiles` and draws its 3D view with `three` (exact versions, in
`allowedNonPeerDependencies`); nothing else imports any of them, and no MapLibre or three type is
part of the entry's public API. ESLint (`MAPLIBRE` in the root `eslint.config.js`, which also
catches `three/addons/*` and `three/examples/jsm/*`) fails an import of any of them outside
`projects/neat-ui/map/`, and inside it (`THREE_TYPES_ONLY`) a static import of three but `import
type`, its specs and fakes (`*.spec.ts`, `*.testing.ts`) aside; `tools/lint-boundaries.test.mjs`
proves the rules fire. `npm run check:dist` fails a built module or type declaration of any other
entry that names one, a static import of three in the map's own module, and the map's own type
declarations when they import `maplibre-gl`, `three` or GeoJSON's types: the engine and its token
(`map-engine-token.ts`) stay out of `map.ts`, whose declarations the published types hold, so an app
compiles without any of these packages. Why: MapLibre is about 1.1 MB minified, and it reaches an
app's bundle only on a page that shows a map; and since no app touches MapLibre, the kit can update
or replace it alone. three is loaded only when a map is first tilted (the dynamic `import()`s of
`three-modules.ts`), so it reaches an app's bundle as a lazy chunk. Licenses: `maplibre-gl` and
`pmtiles` are BSD-3-Clause, and `pmtiles`' one dependency, `fflate`, is MIT. The map region command
(below) also imports `@jsquash/webp` (Apache-2.0; the libwebp it compiles to WebAssembly is
BSD-3-Clause), whose one dependency, `wasm-feature-detect`, is Apache-2.0; no entry imports it, and
`npm run check:dist` fails one that names it. It is installed with the package, not bundled, so it
brings its own license. `three` is MIT and has
no dependencies; `@types/three` (MIT) is a root dev dependency, and its own dependencies are dev
only: `@dimforge/rapier3d-compat` (Apache-2.0), `@tweenjs/tween.js`, `@types/stats.js`,
`@types/webxr`, `fflate` and `meshoptimizer` (all MIT). The package also carries the Kenney sedan,
`assets/neat-map/models/sedan.glb` (Car Kit 3.1, CC0), made by `tools/map-model.mjs` from the
original with its texture references removed, and its `License.txt`; `npm run check:dist` fails a
package without both. It carries the extras' Planetiler profile too,
`planetiler/neat-map-extras.yml` (outside `assets/`, so an app that copies the map's folder does not
serve it), and `npm run check:dist` fails a package without it. What `maplibre-gl` brings with it is
MIT, ISC, BSD-2-Clause or BSD-3-Clause, but for `@maplibre/mlt`, which is MIT OR Apache-2.0. The
package carries a copy of MapLibre's worker (below, under "How the map is drawn"), and with it the
code of the packages MapLibre bundles into the worker, so THIRD-PARTY-NOTICES.md holds MapLibre's
license and each of theirs. `npm run notices` (`tools/maplibre-notices.mjs`) writes theirs from the
installed packages; `npm run test:tools` fails when they are stale, and when MapLibre's worker
imports a package the tool's list lacks (it walks the worker's imports in MapLibre's source). A
change of any of their versions is reviewed like a dependency added: its licenses, its
dependencies', the map's specs, and for MapLibre `npm run notices` and the tool's list checked
again, since a version can bundle other packages.

**The rendering bench (`projects/bench`) is measured, never published.** It finds how much diagram
(blocks, edges, notes, moving dots) a machine draws smoothly, with the kit's renderer and with
ngx-vflow under the same load, on a laptop and on the Modalix board (its design notes are kept
outside the repo). Its dev dependencies sit in the root `package.json`, the workspace's one
manifest, and never in `projects/neat-ui/package.json`, the published one. Licenses, all bench-only but Playwright, which the docs' capture tool uses too
(above): `ngx-vflow` MIT, `d3-drag` ISC (vflow's peer),
`@types/d3-drag` MIT, `playwright` and the `playwright-core` it wraps Apache-2.0, `source-map`
BSD-3-Clause; and the capture tool's own `sharp`, Apache-2.0, whose prebuilt libvips binaries
(`@img/sharp-libvips-*`, which bring libwebp) are LGPL-3.0-or-later, held to the same rules
below though no bench code uses it. ESLint (`BENCH_ONLY` in the root `eslint.config.js`) fails an
import of any of them
outside `projects/bench/`, where `d3-drag` is the one d3 package allowed, and `npm run check:dist`
fails a built package that names one. ESLint catches static imports only; a dynamic `import()`
is covered by `check:dist` alone. Why: apps install the kit, never the bench's tools. The capture
tool is a `.mjs` file under `tools/`, outside the ESLint rule, and never part of the package.
**The release tools (`tools/release/`) are dev-only too,** a package of their own with its own
lockfile and exact versions, installed only in CI (the release, preview and PR title workflows
and the release tests), never a dependency of the workspace or the kit; its dependencies, `npm`
(Artistic-2.0) among them, never reach the package or an app.
**The diagram's bench seam is an agreed exception** to exporting only what an app needs.
`projects/neat-ui/diagram/src/bench-seam.ts` re-exports, for the bench alone, the internals it
needs to draw the kit's picture with vflow and put the kit's own dot layer over it: `drawLevel`
(the routes, end markers and colors), `placeNotes`, `levelExtent`, `fitTransform` and `ZOOM_LIMITS` (the
same notes and the same start), the messaging layer's context token and its types, `DOT_FRAME_PROBE`
and `MAX_DOTS`. Why not public: a testing entry would be a promise to every app, and bench copies
of the routing or the painter would measure different code. It is not in `public-api.ts`, so
ng-packagr never ships it. Only `projects/bench/tsconfig.app.json` declares its alias,
`@bench/diagram-seam`, beside a copy of the workspace's entry paths (a tsconfig's own `paths`
replace those it extends; `tools/bench-tsconfig.test.mjs` keeps the two in step). ESLint (`SEAM`
in the root config) fails an import of it outside `projects/bench/`, and a relative one inside;
`npm run check:dist` fails a package that names the file or exports a name the seam exports. A new
name in it is a new reach into the kit: add one only for what the bench measures, saying why in
the seam's header.
**The bench's BEV page** (`/#/bev`, `hosts/bev-host.ts`) measures `neat-bev` under its budget
(100 objects, 30,000 points, 4 lines and a 128 × 128 grid at 20 Hz, `synth/bev-load.ts`;
`?objects=` and `?points=` change it): after a 2 s warm-up it records 10 s of frames and each
frame's script in its animation-frame callbacks (`measure/callback-timer.ts`, which wraps
`requestAnimationFrame`, so it reaches into nothing of the kit's), shown on the page and as
`window.benchBev`. It is not part of the ladders. Measure in a browser with a display and a GPU:
headless Chrome rasterizes the canvas in software, and with a GPU but no display it gets about one
frame a second.
**The bench's chat page** (`/#/chat`, `hosts/chat-host.ts`) measures the chat parts' motions
under their budget: a transcript and a message box as an app has them, a question with the shelf
picture, its reply waiting for `wait` ms (1300) and then streaming 500 pieces at 50 a second
(`synth/chat-load.ts`, the mockup's tokenizer over a seeded corpus; `reply=code` streams a
paragraph and a Python block of about 400 pieces instead), in the `text`, `picture` and `glow` the
query names (`reply=mockup` streams the moments mockup's two sentences). After the 2 s warm-up it
measures the waiting phase and the streaming phase apart (the frames, each frame's script, the
long frames), shown on the page and as `window.benchChat`; `measure=0` loops for watching. With
`listen` (a listening motion) the box first records 3 s through push-to-talk, transcribes for
300 ms and lets the heard question arrive for 1.5 s, measured as the listening and heard phases,
and the page decodes the recording (`recorded`); with `speak` (a speaking motion) the reply is
read aloud as it streams, each complete sentence of `neatSpeakable` at 55 ms a character with a pretend voice, and
3 s of the speech after the reply is the speaking phase. `npm run bench:build`, then
`node projects/bench/harness/chat-budget.mjs --out <file.json>` runs every variant with Chrome's
CPU at full speed and slowed 4× (CDP's `Emulation.setCPUThrottlingRate`) in the installed Google
Chrome, headed, with Chrome's fake camera and a fake microphone playing a fake voice
(`tools/fake-voice.mjs`: `--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream`,
`--use-file-for-fake-audio-capture`) and autoplay allowed; a run passes when every phase it has is
smooth, and a listening run only when its recording decodes to within 300 ms of 3 s. It is not
part of the ladders.
**The bench's map page** (`/#/map`, `hosts/map-host.ts`) measures `neat-map` flown along
`MAP_FLIGHT` (`synth/map-flight.ts`): a fixed 20 s path over the showcase's area (a pan at zoom 16
to 17, a zoom out to 14 and in to 18, a full turn of the bearing and a tilt to 60° and back, at
once), its four view models written once per frame, over the showcase's tiles (`showcase.pmtiles`
and the `neat-map` folder come from the showcase's and the kit's own files through the bench's
`angular.json` assets, no second copy). It first waits until the map is idle (a canvas, no
`aria-busy`), so the tiles' first load is not measured, then, like the BEV page, warms up for 2 s on
the flight's first pose, and from the end of the warm-up flies the flight once while it records
those 20 s of frames (`MAP_MEASURE_MS`, the flight's length) and each frame's script
(`measure/frame-measurement.ts`, which the BEV page shares), shown on the page and as
`window.benchMap` with its tier. A page that cannot measure (the map never idle, too few frames)
publishes `{ error }` there instead, and the harness records that run as failed with the reason,
goes on, and writes its files in any case. `?basemap=` picks the look. `?tilt=<degrees>` (0 to 60)
holds the pitch at that tilt at every pose instead of the flight's own, and `benchMap` names it.
`?terrain=1` draws the showcase's terrain (`showcase-terrain.pmtiles`, served beside the tiles from
the showcase's own folder), its mesh while tilted, and `benchMap` says so (`terrain`); with
`?slope=1` beside it the objects stand tilted to its slope (`terrain.objects` `slope`, `slope` in
`benchMap`). With `?route=1` the map also draws the bench's route
(`synth/map-route.ts`: a seeded serpentine of 400 points, about 4 km, over the load's area), its
progress moving at 20 m/s and given anew with the load's frames at 20 Hz, its path the same array,
and `benchMap` says so (`route`, `moving`); with `?route=still` it is given as often with its
progress held, so its line is drawn but never recolored (`still`). With
`?objects=` or `?points=` (the other at the budget's) the map also draws a data load over the
flight's area from the start of the measurement (`synth/map-load.ts`, the BEV load in geographic
coordinates: 100 objects driving about, with ids and bearings, and 30,000 radar returns as a
`Float64Array` of longitude, latitude pairs jittered in place, seeded, a new `NeatMapFrame` at 20 Hz
from a timer outside Angular), so the cost of the data is the difference from the same look without
it; a page with neither query draws the base map alone. `npm run bench:build`, then `node
projects/bench/harness/map-budget.mjs --out <file.json>` runs `full`, `quiet`, `full + load` (the
budget's size), `full + load, tilted 60` (the same load with `tilt=60`, where the 3D view draws),
`full + load, tilted 60, terrain` (the same with `terrain=1`, so the terrain's cost is the
difference) and `full + load, tilted 60, terrain, slope` (the same with `slope=1`, the slope's
cost), `full + load + route` and `full + load, tilted 60, terrain + route` (the load runs with
`route=1`, a route's cost: its progress moved with every update) and the same two `+ still route`
(`route=still`, the line's cost alone) at full CPU and slowed 4× in the installed Google Chrome, headed; with `--target
remote --ssh <user@board> --remote-display bare` (the options of `bench:run`) it drives a Chromium
on the board instead, at the board's own speed, the bench served from the laptop through the reverse
tunnel (`--serve board` fails for now: its copy refuses the spaces in the glyph folders' names and
its python server answers no byte ranges). It is not part of the ladders. Run files go to
`projects/bench/results/`, which is gitignored; each campaign's summary is published as a page. **A
board campaign is one command shape:** `npm run bench:build`, then `npm run bench:run -- --target
remote --ssh <user@board> --remote-display bare --serve board --trace ...` (ladder E, the soak, in
its own untraced campaign). Only `bare` runs heal themselves: the board's guard puts LightDM back
even when the laptop is gone, while a run without it (a `--remote-display :0` run, `--serve board`
alone) is cleaned up by the laptop's stop and nothing else. The harness's specs are `npm run
test:tools`; the ones that run board scripts need GNU/Linux and skip elsewhere.

Operations live where the code is, not here: the harness headers (`harness/remote.mjs`,
`board-x.mjs`, `board-teardown.mjs`, `board-server.mjs`, `signals.mjs`, `trace-check.mjs`,
`campaign.mjs`) and `npm run bench:run -- --help` for the board, the guard, Ctrl-C, the serve
rules and the trace check; the page's own headers (`src/app/run/`, `synth/`, `hosts/`) for the
auto mode, the seeded load and the fairness check; `src/app/results/` for the results view and
the verdict rule; `projects/bench/VALIDATION.md` for the numbers, the rulings and the other checks.

**How the grid lays out.** `grid` places an app's parts side by side (cards on a dashboard,
gauges in a side panel), and arranges them anew from widths of the grid itself, never the window's.

- **Its inputs are one arrangement** (`NeatGridArrangement`): `columns` and `rows`, `areas` and the
  gaps. A track (`NeatGridTracks`) is a number of equal tracks, or a list of tracks, each a number
  (a share, written `minmax(0, <n>fr)`, so a cell shrinks with its track instead of pushing the
  grid wider than its container), a `rem` or `px` length or `'auto'`; nothing else (no
  `minmax()`, no `repeat()`), so every app writes a grid the same way. Without `columns` the grid
  has as many equal columns as its areas are wide, or one; without `rows` each row takes its
  content's height. Areas are the one way a cell spans tracks: a name written in neighboring
  places, a rectangle. The gaps are steps of the spacing scale, `0`, `2`, `3`, `4` or `6`
  (`NeatGridGap`, `var(--neat-space-<n>)`), 3 by default; `rowGap` and `columnGap` replace `gap`
  for one axis. The grid owns the space between its cells and nothing around itself, so nested
  grids add nothing up and the page, the panel or the card keeps its inset.
- **`layouts` are the other arrangements** (`NeatGridLayout`), each from a `minWidth` (`rem` or
  `px`; one unit for all of a grid's layouts, since they are ordered at 16 px a rem). The one with
  the largest `minWidth` the grid reaches applies over the grid's own inputs, never several layered.
  One that sets any of `columns`, `rows` and `areas` sets the shape anew (what it leaves of the
  three takes the defaults, not the grid's own values, since columns of one shape and areas of
  another would not fit); a gap it leaves out is the grid's own.
- **Cells a layout leaves out.** In an arrangement with areas, a named cell (`neatGridCell`) whose
  name its areas do not use is `display: none`, so a narrow arrangement can drop a part. An
  arrangement without areas hides nothing. A name no arrangement uses is said once in dev mode,
  read from the grid's children on the page after a render (dev mode only), not from a content
  query, which misses a cell an app's own part re-projects into the grid or one in an
  `ng-container`. Two cells of one name both take its area.
- **It is CSS, not measuring** (`grid-styles.ts`, pure; `adopted-sheet.ts`, the browser part). The
  arrangements become one stylesheet per grid, each arrangement in a width range of its own (the
  grid's below the smallest `minWidth`, each layout up to the next one's), so no rule undoes
  another's: a hidden cell needs no rule to show it again, which `revert` could not do for a
  component's own `display`. The host is a named `inline-size` container (`neat-grid-<id>`, with
  `data-neat-grid="<id>"`, the id from a count the grid keeps), the CSS grid is its `.cells`
  element (a container query matches the container's descendants, never the container), and every
  selector is scoped to `[data-neat-grid="<id>"] > .cells` and its own children, so a grid in
  another grid's cell follows its own width and the outer grid's rules never reach its cells. The
  sheet is a constructed `CSSStyleSheet` in `document.adoptedStyleSheets`, written after render
  only when its text changes and removed when the grid goes. Why container queries: they follow
  the grid's own room (a side panel, a card, another grid's cell) with no first frame drawn at the
  wrong width, no `ResizeObserver` and no change detection; a media query reads the window, which
  says nothing about the room a panel gives. The rules name the areas, never the cells (a cell
  takes the area of its name; with areas, a named cell of any other name is hidden), so they hold
  for every cell on the page and the sheet does not change as cells come and go. The cost: an
  `inline-size` container takes no width from its content, so the host fills its container's
  width as a block does (`width: 100%`, `min-width: 0`), also as a flex item, where it would
  otherwise be 0 wide; an app that wants it narrower gives it a width. For the same reason a grid
  inside another grid's cell needs a track with a share or a length: in an `'auto'` track beside
  shares it comes to nothing.
- **Values are refused, not escaped.** A track, a gap, a `minWidth` or an area name outside the
  rules above (an area name is an identifier and no word CSS reserves there: `auto`, `span`,
  `default` and the CSS-wide keywords, in any case; each problem names its arrangement, `grid` or
  `layout <minWidth>`), rows of areas of different lengths, an area that is no rectangle,
  `columns` that do not match the areas, two layouts at one `minWidth`: each is said once in dev
  mode, and in production too the grid shows its children in one column, in order, rather than a
  broken arrangement. Nothing but numbers, `rem`, `px`, `auto` and identifiers reaches the
  stylesheet, so an app's value cannot inject a rule.

**How the charts are drawn.** Every chart in `charts` but the heatmap is an SVG with
`viewBox="0 0 600 100"`, `preserveAspectRatio="none"` and `overflow: visible`, so it fills
whatever box its host has, and its strokes carry `vector-effect: non-scaling-stroke`, so a
stretched box does not thicken them. What must not stretch (labels, the newest point's dot, the
crosshair, the readout) is an HTML overlay positioned in percent of the box, so nothing measures
the chart. Colors are named in `line-token.ts`, the one place a tone or a series index becomes a
token (the reference line's `--muted-foreground`, `REFERENCE_TOKEN` in `time-chart.ts`, and the
heatmap's `color-mix` in `fillOf` aside), and reach the CSS as a custom property the stroke or
fill reads (`--series`, `--level`, `--tone`, `--cell`, `--sparkline-stroke`), so a variant (a
tone) is stated once. A series' swatch is the primary's `NeatSeriesSwatch` (its `index` from 0,
through `seriesToken`, the kit's one rule from a series to its token, which the primary keeps
beside the swatch and shares with `charts` and `diagram` as `ɵseriesToken`, and its custom
property's name for code that resolves colors itself as `ɵseriesTokenName`; `line-token.ts`
re-exports it), which the legends and readouts render and an app shows beside its own labels (a
run's chip), so a label outside the chart matches its line by the same rule and its look is
stated once. The paths come from `charts/src/lib/geometry.ts` (d3-shape's `line` and
`area`, and d3-scale's linear scale for y, clamped): samples sit where their times put them, or
evenly when a time is missing, and a missing sample (`null`) breaks the line instead of dropping
to zero. A lone sample draws no line and no area; the time chart's newest-point dot, an HTML
overlay at `linePaths().last`, is the only dot, so a lone sample shows as that. The time chart's
readout words its relative time with `neatSecondsAgo` from the primary, the kit's one
relative-time style; its x axis ("−8 min · −4 min · now") is axis notation, not prose, and stays
short for that reason. Its `axis` input (`NeatChartAxis`) picks what that axis, the readout and
the accessible name count: `recent` (the default) back from the newest sample, `elapsed` forward
from the first ("0 s · 17 s · 33.9 s", "at 17 s", "over 33.9 s"), for a run read from its start.
Both wordings come from one code path (`timeAxis`, `whenText` and `chartName` take the axis), so
they cannot drift apart. Its plot is a tab stop whose readout the arrow keys, Home, End and Escape
drive; each key press, and only a key press, is repeated in a polite live region, since a pointer
move announced on every pixel would be noise. A chart with a live region (the time chart, the
stacked chart, the heatmap and the label timeline) is `position: relative` on its host, without a
z-index (`chart-frame.css`, and the timeline's own sheet): the host is the containing block of its
own absolutely positioned parts, so the visually hidden live region cannot reach past a page's
scroll body, which is not positioned, and a readout that hangs below its plot still paints over the
next card.

The charts that read out what lies under the pointer (the time chart, the stacked chart, the heatmap
and the label timeline) share one cursor, `ReadoutCursor` in `charts/src/lib/readout.ts`: the
pointer-versus-keys rule, Escape (a readout that is there to close, else it belongs to whatever
holds the chart), focus, blur and the announce rule live there once, and each chart tells it only
what its cells are (a sample for the time-based charts, a row and column for the heatmap, a run for
the timeline, whose strip is its tab stop). The frame the plots share (heights, grid, time axis,
accessible name) is `frame.ts`, and their styles are `chart-frame.css` (host, head, axis),
`readout.css` (the readout, which the timeline shares without the rest of the frame) and `plot.css`
(the drawn box), which a component lists before its own in `styleUrls`. The stacked chart's bands
are `stackedPaths` (bottom first; a sample where any band is missing breaks the whole stack, since a
partial sum was never measured, and for the same reason a sample of "Other", the sum of the series
folded beyond eight, is null where any folded value is), at 0.85 opacity with a hairline in
`--neat-surface`; its legend carries each band's value and share as text, because eight colors
alone are not enough. The heatmap is an HTML grid, not an SVG: a cell is a `<span>` whose `--cell`
is a `color-mix` of `--neat-heat-low` and `--neat-heat-high` by the value's place in the domain
(transparent when empty), its rows are columns of time from `heatmap-columns.ts` (at most 48, one
per sampling interval while the history is short, so a pause stays visible, and a poll that comes
late leaves no empty column), and its grid is one tab stop with a cell cursor. The geometry is
internal; only the components and their types are exported.

`NeatChartCard` is the one card for a metric (the overview cards, the Power tiles, a run view's
tiles): heading, `[neatChartCardChip]`, value with unit, caption, then the chart. The value is
`value`'s text or, for a figure that moves (a `neat-elapsed` with `[showUnit]="false"`), the
content marked `[neatChartCardValue]` (`NeatChartCardValue`, a directive the card finds by content
query, which is why it is imported where the chip's attribute is not), in the same look with
`unit` after it; a card without a chart is a figure's card, as a page's times are. It is a preset of
`NeatCard` (`card`): the heading stands in the card's title (a button when selectable, through
`neatCardTitle`; no heading role and no region, so its accessibility tree is what it was before),
the chip is its header actions, the rest its content. The frame, the `--card` fill and
`--neat-surface` (for the charts' label halos) are the card's, in one place; the chart card adds
the selected look. The card has no `overflow`, `z-index`, `isolation` or `transform`: a
readout can hang below its plot, and a card that clipped it or made a stacking context would let
the next card paint over it. A `selectable` card's heading is a button
with `aria-current` and a click anywhere on the card emits `activate` too, its chart's plot
included: the readout follows the pointer without a click, and the plot is most of the card. Only
a control in the content (a button, a link, a form field) keeps its click; the plot's keys move the
readout and choose nothing. A chart in a card can drop its value labels (`[valueLabels]="false"`):
the grid and level lines, the time axis and the readout stay.
A time chart's `size="fill"` is labeled as `medium` and takes the height its host is given: the
host is a flex column and the plot takes what the title, legend and axis leave, never under
medium's 6 rem. The app gives the host that height (a grid item its row stretches), so it needs no
`::ng-deep` to make the plot grow.

**How the gauge is drawn.** `gauge` is a part of the kit's own (Spartan 1.8 has no gauge) and
imports no d3. One SVG, its viewBox 200 × 162 (`gauge/src/lib/arc.ts`, the one place its geometry is
stated): the gauge track at radius 80, 14 wide with round caps, turning 270° clockwise from 225°
(bottom left, 0° up) to 135° (bottom right); the value arc over it from the start to the value's
share of the gauge track. The host fills its width and the dial keeps the viewBox's proportions
(`aspect-ratio`, bound from the geometry), so the drawing scales evenly, its strokes with it, and
nothing is stretched. The figure (`NeatEasedNumber`, given the result while there is one, else the
value as the arc follows it, so it rises from `min` with the arc and eases to the result while the
value arc drains) and its unit are HTML over the drawing at the track's center, and the range's ends
a row under the track's ends, their text in container units of the host's width (`container-type:
inline-size`: 17cqw for the figure, the unit and the ends no smaller than `--neat-text-xs`), so the
host has no width of its own in a row or a centered column. Colors: the gauge track
`--neat-gauge-track` (the first surface step out from the background that shows on the page and a
card, with `--neat-line` at 3:1 on it, held by the theme spec), the value arc `--neat-line`, or with
`zones` the color of the zone it has reached. The value arc and the figure ease the value as given,
by `easing`, and a first value, one after none and the value after a result rise from `min` (the
value arc and the figure ease to `min` for a render, then to the value), as a dial does; the arc
holds it to the range for its geometry alone (`gaugeShare`), so its color reads the eased value
before that: it turns where the arc's end crosses a threshold and never shows a zone the arc has not
reached. The eased value moves one way between targets and lands on the target, so the color turns
once per threshold and does not flicker, under reduced motion it follows the target at once, and
once the arc has settled it names the same zone as the words, also for a zone that starts past
`max`. The colors are `--neat-line-warning` from the warning start and `--neat-line-danger` from the
danger start (a `data-zone` on the arc, the CSS the one place that names the tokens; the theme spec
holds both to 3:1 on the track, the page and a card). No zone is drawn outside the arc: the
thresholds are not shown ahead of the value, and the words, which follow the target, add ", warning"
or ", danger". What the gauge does with what it cannot draw: no value or one that is no finite
number gives no value arc and "–"; a value outside the range is held to it on the arc and in
`aria-valuenow`, while the figure and `aria-valuetext` say it as given; a range with `min` not below
`max` draws no value arc and is said once per gauge in dev mode (`console.warn`); an empty value arc
draws no path, since a round cap would draw a dot. ARIA 1.2 requires `aria-valuenow` on a `meter`,
so the host is one only while it has a value and a range: otherwise it is a `group` named by
`label`, with no `aria-value*`, and its figure and unit are read as they show, followed by the range
as the meter's words end ("– tokens/s of 60", visually hidden) while it has one; an end that is no
finite number shows "–", never "NaN". The range's ends and the "of" in the words take the figure's
`digits`, so a computed end (0.1 + 0.2) reads as "0.30", not as its floating-point digits.

**The gauge's result phase.** A gauge that measures something with an end (a reply's speed) shows
its result: while `result` is a finite number, the gauge is in its result phase. The value arc
drains to `min` from where it stood, the figure eases to the result, `resultLabel` fades in above
it (positioned, so it takes no room and the figure never moves), and a closing motion marks the
moment. `value` moves nothing meanwhile; `result` back to null measures again. The closing motion
is `finish` (`NeatGaugeFinish`), read when a result comes, so a change applies to the next one.
`NEAT_GAUGE_FINISHES` lists the four from the quietest:

- `settle` drains the value arc over 700 ms and fades the label in; nothing else moves.
- `thin` also thins the gauge track from 14 to 3 units, its outer edge staying where it was, and
  grows the figure and its unit to 1.1 as the figure takes the result color.
- `lap` drains faster, then runs the sweep once around the gauge track, its head speeding up to the
  end and its tail running in after it, into a pop of the figure (up past its size and back to
  1.04), where the figure takes the result color and the label shows.
- `thin-lap`, the default, does what `lap` does while the gauge track thins, with two
  differences: its label fades in early, from 200 to 600 ms as `thin`'s does, and its sweep takes
  470 ms where `lap`'s takes 420.

The motions are a function of time (`gauge/src/lib/finish.ts`: what every part shows a given time
after the result came, no Angular, no DOM). An engine (`finish-motion.ts`) plays them on the kit's
frame loop (`ɵFrameLoop`), outside change detection: one frame at a time while something moves,
none while the page is hidden, and back in view a frame shows the clock's moment. It writes only
attributes (the paths' `d`, `stroke-width` and `opacity`, the host's `data-result-shown`) and the
reading's and the label's inline `transform` and `opacity`. The draining value arc is a path of its
own; the value arc that measures is a new element each time the gauge measures, so it never keeps
what the motion drew. A new result during the phase plays the motion again from what shows (the
arc, the track's width, the figure's size, the label), so nothing jumps back. Measuring again
drops the sweep, the size, the label and the color at once, the gauge track thickens back over
300 ms from the width it has, and the value rises from `min`. A gauge destroyed mid-motion stops
its frames.

Colors: `resultColor` (`NeatGaugeResultColor`) is the sweep's color and the figure's once the
motion colors it (`settle` never does): `line` (the default) is `--neat-line`, or with `zones` the
color of the zone the result is in; `primary` is `--primary`; 1 to 5 are `--neat-series-1` to `-5`.
The theme spec holds each to 3:1 on the page, a card and the gauge track in both schemes: the sweep
is a graphic, and the figure is large text once the gauge is about 140 px wide, where it reaches
24 px. Series 6 to 8 are left out, below 3:1 on the light page. The label is small text, so it
stays `--muted-foreground`. The draining value arc keeps the zone color it had when the result
came. `gauge.css` is the one place that names the tokens, from the host's `data-result-color` and
`data-result-zone`. Under reduced motion the result phase shows its end state at once and runs no
frames. The words: while the result shows, the meter's value is the result, with the label after
the unit ("21.5 tokens/s avg. of 40"), and the zone the result is in.

**How the diagram is drawn.** `diagram` draws diagrams the app places by hand (no automatic
layout, no editing): the app places every node, the kit routes the edges between them and draws
the whole in the kit's look.

- **The model** (`model.ts`) is plain data an app may recompute on every poll. A `NeatDiagramSet`
  is an overview and its drill-down levels, each a `NeatDiagram` of nodes, edges and notes.
  Coordinates are diagram units (px at zoom 1), and a node's `x` and `y` are relative to its
  `parent`. A node's `role` is `group` (holds nodes, behind the edges, its title a size above a
  block's label), `block` (a card), `band` (a cable or a bus) or `bracket` (a brace under a row of
  siblings); its `look` is `default`, `accent`, `dashed`, `ghost` (a part not running) or `muted`.
  Its `badges` (`NeatDiagramBadge`) are the kit's badges, soft; `chips`, their old name, is
  deprecated and drawn only while a node has no `badges`, so a node given both shows its `badges`
  (`badgesOf` in `model.ts`, which the drawing and the hidden list share). Its `stale` (a block's
  or a bracket's diagnostics stopped) gives the whole card the look of `[neatStale]`, the primary's
  `ɵSTALE_CLASSES` applied to the card, so the label, badges and the app's content gray out
  together, with no transition, and the hidden list adds "stale"; the app says why in its content.
  **Where a part runs is said by a badge in one convention**, documented here rather than enforced,
  so every demo reads alike: the hardware decoder `HW` in `success`, `EV74` in `highlight`, `MLA` in
  `info`, `A65` in `neutral`. An edge's `series` is 1 to 8, the charts' `--neat-series-1` to `-8`
  (counted from 1, unlike `NeatSeriesSwatch`'s index from 0, and converted in one place,
  `seriesIndex` in `drawing.ts`); unset, or on a `ghost` line, it is muted. Its `line` is `solid`,
  `dashed` or `ghost`, its end markers `none`, `arrow` or `dot` (unset: none at the start, an arrow at the
  end), and its `label` a small mono chip at `labelAt` along it. A note is anchored to its `edges`
  (the mean of their points at `along`, 0.5 unset) or to an `anchor` point, placed at `x`/`y` or
  moved `dx`/`dy` from the anchor, and joined to it by a dotted leader that meets the box's nearest
  point, or its center with `leaderTo: 'center'`. A node's, an edge's and a note's `data` is the
  app's and never read. A part whose ids name nothing (an edge's end, a node's parent, a block's
  `opens`, a note's edge) is left out and named once in dev mode; the diagram never throws for it.
- **The drawing:** `neat-diagram` is a `figure` named by its `label`. Groups and bands are
  positioned HTML behind one SVG of edges; blocks, brackets, edge labels and notes are HTML in front
  of it; one container holds them all, which is what pan and zoom move. Every part is keyed by its
  id, so an equal diagram recomputed on every poll changes nothing in the DOM and a moved node is
  the same element, moved. The routing (port sides and order so fans do not cross, Z routes sharing
  a corridor spread apart, stubs when the target lies behind) is the Autoware demo's, ported with
  its specs, plus one rule of the kit's: an edge whose ports face each other between boxes that
  overlap across runs straight, both ports at one coordinate in the overlap (the spread port's of an
  end with several on its side, so a fan keeps its order) and clear of both boxes' rounded corners,
  instead of a Z with bends a few units apart; edges that share a loop (a U between sides facing
  one way, or a route behind its source between facing sides) are drawn as parallel offsets of one
  another (`spreadLoops`, `LOOP_STEP` apart): a U's ports turn round at its target so they nest and
  the outer one turns higher, and a route behind takes the longer stub at one end and the shorter
  at the other, as an offset staircase does. Where the kit's routing is not what an app wants, an
  edge says it itself: `fromAt` and `toAt` pin its ends along their sides (0 to 1), `via` gives the
  corners it runs through (the kit then spreads no corridor or loop for it, and the label, end markers,
  hover and messages follow those points), and `labelSide` (`on`, `above`, `below`, `left`,
  `right`) with `labelOffset` places its label beside the line, the dots' covers following the
  label's box; an edge between a group and a node inside it runs
  inside the group, from the group's border nearest the node (the group's own `outSide` and `inSide`
  are for the nodes around it). An edge end goes on the side its edge's `fromSide` or `toSide`
  names, else its node's `outSide` or `inSide`, else the side facing the other end; the route and
  the label follow it (an end inside a group stays on the group's border). An edge's color comes
  from `lineColor` in `drawing.ts`, through `seriesIndex` and the kit's `seriesToken`, and each
  line look is stated once in `lines.css`, which the edges and the legend's samples both read. A
  visually hidden list after the drawing says the level's nodes (label, detail, badges) and edges
  ("Camera to Decode, image") in words.
- **The app gives it its size.** The host has no height of its own (what it draws is positioned
  inside it), so without one from the app it is zero high and shows nothing; it fits its level
  once it has a size, so a hidden tab is fine. Give it a bounded box: a height, an
  `aspect-ratio` with a `max-height` (the showcase's), or a grid cell. It takes the wheel and touch
  over that box (`touch-action: none`), so it should not be a long stretch of a scrolling page,
  where it would catch the wheel meant for the page.
- **The app's content comes in through templates, one per kind, each given its part as
  `$implicit`:** `ng-template[neatDiagramBlock]` (a block's body below its label),
  `ng-template[neatDiagramNote]` (a note's content) and `ng-template[neatDiagramEdgeTooltip]` (the tooltip
  of the edge under a mouse or a pen). The app matches parts inside the template, by id or by `data`
  (`@if (note.id === 'rate') { … }`): one template per kind rather than one per id keeps the
  diagram's input plain data. A bracket renders the block template too, after its label and detail
  (the stage's live time over a row of blocks); `node.role` tells the two apart. A block's body sits
  in its card below the label, and the card keeps the size the node gives it, so the app sizes `h`
  (and `w`) for the body it renders. A block the template renders nothing for keeps its card as it
  is, a note it renders nothing for is not drawn (nor its leader; without the template no note is),
  and an edge it renders nothing for shows no tooltip. The tooltip sits by the pointer in the popover's
  colors, kept inside the box, and is hidden from assistive technology, so it must hold nothing a
  reader needs that the hidden list or a note does not say.
- **Focus:** by `highlight`, `'none'` by default, a block or an edge under the pointer, or a block
  whose open button has the keyboard's focus (`:focus-visible`; a press that focuses it does not
  count), stays as it is with what it is joined to (a block's edges, an edge's ends, the notes on
  those edges) while the rest but the groups fades to 0.25 (`hover.ts`). `'edges'` lets only an
  edge do this, `'all'` a block too. Why none: dimming everything on every pass of the pointer is
  noise unless the drawing is read by its links; an app opts in where it is (the Autoware demo
  limited it to links). The edge's tooltip does not depend on it. A note anchored by `anchor` alone
  belongs to no edge, so it is never in focus with one and fades whenever anything is in focus.
  Touch and a drag put nothing in focus.
- **An opening block's border** is one 2px primary border with no box-shadow ring, and its padding
  gives up the 1px, so the content stays put. Why: a 1px border with a 1px ring round it
  rasterizes as two lines that drift apart under a fractional zoom. Do not add a ring to show
  "opens"; if a look needs one, draw it with the border.
- **An example's drawing box** is sized for the drawing, not for a phone: 4:3 up to `40rem` (2:1
  up to `30rem` for a wide drawing: the drill-down's level, the Counts and times row), kept in each
  example's own stylesheet because that is part of its copyable snippet. Why a cap at all: a
  narrow box must not stand tall and empty around a drawing its width shrinks.
- **Levels and the path:** a block whose `opens` names a level is a button ("Open Stages") that
  opens it, and a level may open further levels. `[(level)]` is the path of open levels, `[]` for
  the overview, which an app can bind to its route. A path is followed while each id names a level a
  block of the level before opens; one that leads further nowhere (a stale route) is cut there and
  the model set to it (`levels.ts`). So an app renders the diagram once its data is there: the path
  is checked against the diagram it is given, and a routed path is cut while a placeholder diagram
  is shown. While a level is open the level bar, at the start of the top row over the drawing
  (below), unscaled and first in the tab order, has a back button (an outlined small `neatButton`
  with the registry's `previous` icon, named "Overview" or after the level before, by the block
  that opens it) and the path as `neat-breadcrumbs`, each crumb named by the block that opens its
  level and the last, where the user is, followed by that block's detail, muted; a fit leaves the
  top row's height free above the level (and fits again when the path wraps). A pressed control
  that leaves with what it did (an open button, the last crumb, Fit in `auto`) leaves the focus on
  the box, and a part the keyboard focuses is panned into view (the box clips with
  `overflow: clip` and never scrolls). `neatDrillDownLevel(diagram, blockId)` places the level a
  block opens from a diagram that holds the block's insides, as the demo does: the block as the
  group, what it holds inside as placed, the nodes it exchanges edges with in a column left
  (senders) and right (receivers), at the demo's sizes; an app may use it or place a level by hand
  (the drill-down example, `examples/drill-down/`, uses it, from a copy of the pipeline that has
  the Detector's steps).
- **Pan, zoom and fit** (`zoom.ts`, d3-zoom on the box): drag, wheel, pinch and double-click; the
  box is a tab stop whose arrow keys pan 48 px, `+`/`=` and `-` zoom 1.25× about its center and `0`
  fits; zoom 0.2 to 3. It fits its level to its box by itself (on its first size, a resize, a new
  extent or level, a new height of the top row or the legend) until the user pans or zooms, as
  the demo does (a press that moves 3 px or less is a click, not a pan). Its `fit()`, for an app's
  Fit button, fits again, over 250 ms or at once under reduced motion, and hands the view back to
  fitting by itself; a new level, and expanding or closing, fit at once and hand it back too
  (`fitAnew`), since a pan and zoom made for one size mean nothing at the other. The zoom tells
  the diagram when the view stops and starts fitting by itself (`onFollow`, only on a change, back
  in Angular's zone), which the diagram keeps as its `following` signal. An edge's hit path stays
  12 px wide on screen at any zoom.
- **The diagram's own buttons** sit at the end of the top row, in the drawing's top-right corner,
  Fit first and Expand at the corner, after the level bar in the tab order. Fit is a small
  secondary icon button (`fit-all`, "Fit", with a tooltip); Expand is the kit's Expand button
  (`ɵNeatExpandButton`, as the video tile's and the chat's pictures'), named "Expand" alone, not
  "Expand <label>" as on the tile: a diagram's `label` describes it ("The chat pipeline"), which
  reads badly after "Expand", and the buttons sit inside the figure it names. `fitControl`
  (`NeatDiagramFitControl`): `none` (the default) draws no button, the app's own on `fit()` still
  working; `always` draws Fit at all times; `auto` draws it only while the view does not fit by
  itself (`following` false), shown while the pointer is over the drawing or the keyboard's focus
  is anywhere inside it (`:host(:hover)`, `:host(:focus-visible)`,
  `:host(:has(:focus-visible))`), so it shows after a pan by the keys; a press focuses the box but
  shows nothing, so a drag's Fit goes when the pointer leaves. Phones are secondary: `auto` has no
  touch rule of its own. `expandControl` draws Expand, which shows by the Expand button's own rule
  and is Close while expanded; Escape closes too (`NeatExpand`'s own). The diagram carries
  `NeatExpand` as a host directive, as the tile does, so an app never adds `neatExpand` to it. A
  button that waits to be shown fades only: hidden, it still takes a click and the focus. **The
  top row spans the box** (`.top-row` in `diagram.css`): the level bar at its start takes what the
  buttons leave and wraps its path within it, never under them. It is the zoom's top inset
  (`setTopInset`) only while it holds something shown at all times (the level bar, Fit with
  `always`, Close); a button that waits to be shown (Expand at rest, Fit in `auto`) lies over the
  drawing and keeps no room, as the tile's does.
- **The legend is part of the diagram.** `neat-diagram`'s `legend` (`NeatDiagramLegendItem[]`:
  `series?`, `line?`, `label`; none while empty, the default) is drawn by the diagram as the demo's
  legend chip, a list named "Legend", over the drawing in its bottom-left corner, outside the
  zoomed content so it keeps its size, wrapping its items within the box; it holds no control and
  takes no pointer, so a drag over it pans. A fit leaves its height free below the level, as it
  leaves the level bar's above (`setBottomInset` beside `setTopInset` in `zoom.ts`), so where the
  box has room for the top row and the legend beside the level the legend covers none of it, and a
  part the keyboard focuses is panned out from under it. What lies over the drawing is placed
  together in `diagram.css`, each along its edge: the top row (the level bar and the buttons) at
  the top, the legend bottom left. A series without a `line` shows the kit's `NeatSeriesSwatch`
  (from the primary, so no d3 comes with it); any other item shows a short sample of its line
  (solid when unset) drawn by the edges' own rules in the color its edges take, muted for a ghost,
  without a series or for a series not 1 to 8. One internal component draws the list
  (`legend.ts`), for the diagram and for `neat-diagram-legend`, the legend on its own outside the
  diagram, which is deprecated in 0.49 and kept for one release, so there stays one way to show a
  diagram's legend. Why inside: a legend keys the drawing it sits on, and an app that placed it by
  hand had to keep it clear of the level bar and could not keep the fit clear of it.
- **The messages** (`messages/`): `neat-diagram-messages`, projected into `neat-diagram`, draws the
  messages an app feeds by id: `push(edgeId, bytes, atMs?)` per message (`atMs` on the
  `performance.now()` clock) and `stageMs(nodeId, stage, ms)` for the stage times. A message on a
  drawn edge is a dot along it, radius by bytes, travel time by the edge's length at `speed`
  (`NeatDiagramMessageSettings { speed, size, every, steps }`, the demo's 270 units/s, every Nth
  message with `every`), in its edge's color or the series `colors` names. `steps` (keyed by edge
  id, `NeatDiagramMessageStep { from, stage, shares? }`) are edges inside a block no message feeds:
  a dot arriving at a step's start goes on once the stage's time has passed, along the chain, and
  a message places at most `MAX_CHAIN` (32) dots in all, so steps that loop or fan out cannot grow
  without bound. `passive` (edge ids, fed edges and steps alike) names the edges whose messages
  start no steps. `rate(edgeId)` is a signal of messages and bytes per second and a 60 s history
  (`rate(edgeIds)` of several edges their sum: rates added, histories added second by second from
  the newest, so an edge that began later adds nothing before its first second; the same signal
  for the same ids, and `neat-diagram-rate-card` shows the sum like any rate), refreshed at 12 Hz
  while something reads it. A push counts on any edge of any level, drawn or not, so a level opens
  with its numbers; the step edges count only while their level is drawn and the page is visible, as
  their dots place them. An id that is no edge of the diagram is ignored, which keeps the rates'
  memory bounded by the diagram. The performance rules: one canvas over the drawing, sized to the
  layer's own box at the device pixel ratio, sprites per color, edge shapes sampled once per layout
  and mapped to the screen once per pan or zoom, nothing allocated and no signal written per dot or
  per frame, at most `MAX_DOTS` (16 384) dots with the oldest dropped, frames only while a visible
  dot moves (messages that get no dot, see `every`, run none) and never while the page is hidden.
  Dots go behind the blocks, notes and edge labels (a label's measured border box with its own
  corner, as the edge's line goes under it); at an end on a block a dot runs on a radius into it,
  so it comes out of and goes into the block whole instead of popping at the port; they fade with
  the hover (`--diagram-dim`), scale with the zoom and recolor with the scheme (`neatThemeColors`);
  under reduced motion each message is a brief mark at its edge's end. `neat-diagram-rate-card`
  (`label`, `rate` the signal's value, `stageMs?`, `showBytes`, a `[neatRateCardThumbnails]` slot
  the app lays out) is the demo's card for a note's content: the label, whole msg/s, MB/s in
  hundredths from units of 10 kB, and a `NeatSparkline` of the history, or a step's stage time in ms
  to a tenth in place of the MB/s and the sparkline; `showBytes` false leaves the MB/s out for an
  app that pushes no sizes; it draws no box, the note does. `neat-diagram-animation-settings` is the
  demo's Animation popover (an icon button, `neat-popover` with `neat-slider`s for speed 50 to 1000,
  dot size 0.5 to 2 and messages per dot 1 to 10, a reset to its `defaults`; dots always go on
  through the steps) over a two-way `settings` model; it keeps nothing. Its `defaults` are
  `NEAT_DIAGRAM_MESSAGE_DEFAULTS` unless the app gives its own starting settings (the messaging
  example's calmer dots), so a reset returns to where the app started. An app that remembers the
  choice per browser makes the model a `neatStoredSignal` with those defaults as its initial value
  and `neatParseMessageSettings` (clamps, rounds and defaults what an older version stored, to the
  same defaults when given them) as its parse. The layer reaches the diagram only through an
  internal context token (the drawn level's edges, the covers, the focus, the transform and a hook
  for its changes), so a benchmark can provide it over another renderer, with an internal per-frame
  probe; neither is public. **Feeding it:** call `push` straight from the transport's handler (a
  timer, a WebSocket message, a poll's reply) per message, with no signal and no batching of your
  own: it is cheap, safe outside the zone and safe to call from anywhere, and a push for a level not
  drawn only counts; an unknown id is ignored. To spread a batch that arrived together, pass each
  message's time from `neatBatchTimes(offsetsMs, arrivalMs)` (the messages' own times from the
  first, at most 200 ms apart, from the batch's `performance.now()`) as its `atMs`; call `stageMs`
  whenever a stage's time changes. A burst (10 000 pushes in one tick, or what piles up while a tab
  is hidden, when pushes only count) costs the cap's worth of dots, not the burst's; do not sample
  or drop messages in the app to protect the page. The messaging example (`examples/messaging/`) is
  the reference feed, and its Burst button, 400 messages (about three seconds of its traffic), is
  the check of the tab-back case.
- **The figure card** (`neat-diagram-figure-card`: `label`, `value`, `digits`, `unit`, `caption`,
  `history`) is the note's card for a figure that is not a rate, such as a count or a time: the
  label, the value in `NeatEasedNumber` (eased, tabular, "–" while there is none) with its unit,
  the caption's words at the end of that line, and a `NeatSparkline` of the history when it has
  one, named by the label and worded in the value's digits and unit. It draws no box, the note does.
  **The rate card takes the figure card's sheet (`figure-card.css`) before its own**, so the label,
  the figures' line and the figures are stated once and every note reads alike; its own sheet
  adds only the stage line. Why not a preset of the figure card, as the chart card is of the card:
  the rate card's line holds two figures (msg/s and MB/s) and a step's stage line takes its
  sparkline's place, so the figure card would need inputs that only the rate card uses. The
  Counts and times example (`examples/diagram/`) shows a count and a time.
- What stays internal: the routing, the port layout, the notes' placement and measurement, the fit
  maths, the pan and zoom, the hover, the level path, and the messaging layer's models, canvas,
  context token and frame probe (the bench reaches some of these through its seam, above).

**What entries share goes through the primary under a `ɵ` prefix.** The vendored helm code
(`lib/ui/`, with its `hlm` class-merging util) and the shell's `IN_PAGE_TOOLBAR` token are internal,
yet the secondary entries need them, and an entry sees the primary only through its public API. So
the primary exports `ɵhlm`, `ɵlistVariants`, `ɵIN_PAGE_TOOLBAR` and `ɵFIELD_LABEL_CLASSES` (helm's
label and field gap, which `select` and `field` share so that their fields line up; the rest of the
field's helm strings are the `field` entry's own), `ɵINPUT_CLASSES` and `ɵINPUT_HELM_CLASSES` (the
text field's look, which `input` shares with the primary's `NeatSearch`, and `ɵINPUT_HELM_CLASSES`
the number field's input inside its group), `ɵFIELD_WIDTH_CLASSES` (each `NeatFieldWidth` as the
class the field parts put on their outer element, which `input`, `number-field` and `select` share
with `NeatSearch`), `ɵCOLLAPSIBLE_CLASSES` (the collapsible section's look, which `collapsible`
shares with the page nav on a narrow screen), `ɵSTALE_CLASSES` (the stale look, which `diagram`
gives a node's card), `ɵTONE_DOT_COLORS` (the color each tone's dot takes, which the rail item and
`collapsible`'s status dot share), `ɵOverlayFocus` and `ɵPANEL_SURFACE_CLASSES` and
`ɵPOPOVER_HELM_CLASSES` (the Tab-order rules and surface of a panel in the overlay, which
`neat-popover` shares with the shell's collapsed-rail menu, and the surface with `neat-bubble`; the
second is the helm popover's own classes, which the popover's drift spec reads), `ɵtabbable` and
`ɵtabbableAfter` (whether Tab stops at an element and where Tab goes from one, which `OverlayFocus`
shares with `chat`'s suggestions, the transcript's and the message box's),
`ɵBROWSER_CLOCK`, its type `ɵFrameClock` and `ɵreducedMotion` (the browser's frame clock and the
reduced-motion check, which `charts`' label timeline, the `markdown` and `chat` motions and the
`gauge`'s closing motion share with `neatEased`), `ɵFrameLoop` and its host's type `ɵFrameLoopHost`
(the motions' frames: one at a time while something moves, none while the page is hidden, starting
again back in view, which the `markdown` text motions, the `chat` picture reading, listening and
speaking motions and the `gauge`'s closing motion share), `ɵELAPSED_CLOCK` (the clock `neat-elapsed`
counts by, the browser's unless a spec provides one that it steps by hand; the `chat` orb reads its
start from it so it and its figure agree, and the chat's specs step it),
`ɵSEPARATOR_HELM_CLASSES` (helm's own `hlmSeparatorClass`, which the popover's divider shares with
the rail's and the toolbar's, each merging its own classes over it with `hlm`; the vertical and
horizontal variants need `data-vertical` or `data-horizontal` on the host, which brain's separator
does not write, so each divider sets its own), `ɵREADOUT_CLASSES` (the readout's look, which
`charts` shares with `bev` and `map`; its surface is held to the panel surface's), `ɵReadoutBox`
(the readout of the object under the pointer, its lines written and its box placed beside the
object outside change detection, which `bev` and `map` share), `ɵobjectIndex` (the object an id
names, by its `id` or else its index, the first of an id that repeats, which `bev` and `map` share
for the id an app sets in `hovered`), `ɵrgbCss` (a resolved theme color, `NeatRgb`, as CSS `rgb()`
in whole bytes with an optional alpha, which `bev`, the diagram's message dots and `map` hand to a
canvas or to MapLibre), `ɵbadgeClasses` and
`ɵbadgeButtonClasses` (the badge's look by tone and variant, and the badge button's, which `badge`
shares with the status chip's deprecated aliases; in the primary so that the primary's live badge
can take it too), `ɵNeatExpandButton` (`neat-expand-button`, the kit's one Expand button for a part
with `NeatExpand`, which the video tile, the diagram and the chat's pictures share; see
`NeatExpand` above), and the page's class colors, which `video`'s overlays share with `bev` and
`map`: `ɵNeatOverlayColors`, `ɵcreateColorAllocator`, `ɵresolveColor`, `ɵheldColor` (a color
read back for `colorOf`), the identity palette (`ɵOVERLAY_PALETTE`, `ɵOVERLAY_NEUTRAL_COLOR`, in
`lib/theme/identity-palette.ts`), the style-row lookup (`ɵclassStyles`, `ɵstyleFor`), and a
label's color, line and width over them (`ɵLabelColors`, with `ɵLabelLook`, `ɵLabelRow`,
`ɵdashOf` and the fill and line constants `ɵOBJECT_FILL_ALPHA`, `ɵGRID_ALPHA` and
`ɵLINE_WIDTH`, which `bev` and `map` share). `video` re-exports the class colors, the palette and
the style-row lookup to its own code under their old names. They moved to the primary because `bev`
imported from `video` pulled the tile's component into a page with a view and no tile. Angular's
convention for private API. They are not for apps, may change in any release, and no app file may
import a `ɵ` name. A shared internal that a second entry needs is exported the same way, never by a
relative path. `lib/ui/` itself stays where `helm:add` writes it.

**A copy of helm's classes is named `*_HELM_CLASSES`** (`BADGE_HELM_CLASSES`, `FIELD_HELM_CLASSES`,
`BREADCRUMB_HELM_CLASSES`, `ɵSEPARATOR_HELM_CLASSES`), and a kit string that departs from helm's
or adds to them is named after its part alone. Why: a reader sees at the name which strings a helm
update may change, and the drift spec beside each copy holds it to the vendored file both ways
(`helm-classes.testing.ts`, above; an older spec that only checks each string is in helm moves to
that when its part is next touched). **Helm's icon sizes reach `neat-icon` as its `[size]`**, never
through helm's selector: helm sizes an icon with `[&>neat-icon]:text-[length:--spacing(N)]`, which
`neat-icon` ignores, since it draws at its `size` (20 by default). So a part that takes a helm icon
rule passes helm's size in pixels, `--spacing(N)` being `4 × N`: the breadcrumb's chevron 14
(`--spacing(3.5)`), the callout's icon 16 (`--spacing(4)`), the empty state's 24 (`--spacing(6)`),
and an icon an app puts in a badge 12 (`--spacing(3)`), as the badge's doc says.

**How the bird's-eye view is drawn.** `bev` draws what a vehicle sees around it (`neat-bev`),
for driving demos such as the FastBEV one.

- Coordinates are the vehicle's own frame in meters, x forward and y to the left (nuScenes, ROS
  REP 103), forward up on the screen; angles are radians counter-clockwise from x, so a detector's
  yaw or a calibration's angles go in unchanged. A grid's `cells` are row-major in screen order:
  row 0 forward, column 0 left.
- What it draws comes from `frame` (objects as rotated boxes with a heading line, point sets as
  `Float32Array` x,y pairs, polylines, polygons as lines with `fill`, grids) and from inputs that
  change rarely: `background` and `foreground` (`NeatBevLayer`: lines, polygons and points the app
  draws under or over the data, such as a map's lanes, a camera's field of view or a zone; there is
  no sensor type of the view's own), `spokes` (a number spaced from straight ahead, or a list of
  angles each with an optional origin), `range`, `shape` (`round`, the circle of `range` with rings,
  as a radar; `rect`, the rectangle `bounds` with a grid, ±`range` without), `outline` (the shape's
  edge), `overflow` (`clip` cuts the data and the guides at the shape; `visible` lets them run on
  over the box), `guides` (`over` or `under` the data), `interactive` (`zoom` is its deprecated old
  name, kept for one release) and `styles`. The shape is fitted into the box with a 12 px inset and
  sets the scale; the host takes its proportions (`aspect-ratio`) unless the app gives it a height.
  Give a new `frame` object for each moment and a new grid `cells` array for new cells: the view
  redraws on a new frame and repaints a grid only for a new array.
- Labels take their colors from the page's class colors (`ɵNeatOverlayColors`), the allocator
  the video tiles use, so a class has one color in every tile and in the view; `styles` takes the
  overlays' class rows (`NeatOverlayClassStyle`), so the same rows give the same look in both. The
  plot's own parts follow the theme (`--muted-foreground`, `--foreground`, `--neat-surface` for the
  labels' halo), read through `neatThemeColors`. The guides and the outline are the foreground,
  see-through (`GUIDE_ALPHA`, `OUTLINE_ALPHA` in `colors.ts`): over the data they darken (dark:
  lighten) what they cross, so they read as on top; an opaque line as light as `--border` read as
  a gap in a fill, the guides seeming under it.
- Drawing (`bev-canvas.ts`, outside change detection, at the next animation frame after a change,
  never while the page is hidden or before the box has a size): what changes only with the size,
  view, theme or inputs goes into two cached layers, one under the data (`background`, then the
  guides when they go under) and one over it (the guides when they go over: rings or grid lines,
  spokes, the outline; then `foreground`; and always the guides' labels), each drawn only when it
  holds something. A static layer's polygons are see-through tints without a backing (over the
  data it must not hide it), its points small squares, one path a label; it is redrawn with the
  cached layers (on a zoom too), so a dense cloud belongs in the frame. Between them a frame draws its grids (small canvases per grid, scaled without
  smoothing) and filled lines as areas: every area's backing, opaque in `--neat-surface` (a grid's
  as far as each cell's value goes), then every area's tint in its label's color at `GRID_ALPHA`,
  so an area covers what lies under it, guides under the data included, still looks see-through
  over the surface, and overlapping areas still blend; a label's filled lines are one path, each
  polygon wound the same way, filled once by the nonzero rule, so pieces of one area (a road
  network from a map) join without darker seams. Filled lines have no outline. Then the lines, points and objects without allocating per item, clipped to the shape as the
  view shows it (zoom included) unless overflow is visible; the vehicle goes on top.
  Points are squares of whole device pixels written into a buffer that covers only the shape's
  rectangle within the box (the box with `visible`), kept in memory (`willReadFrequently`) and
  put over the plot once per frame: one canvas call per point, or one path of them all, cost
  several times as much to rasterize (the bench's BEV page, above). Objects are drawn a label at a
  time, one path for a label's boxes and one for their headings. Ring and grid steps widen until
  their labels sit at least 44 px apart; labels are drawn unclipped, ring labels halfway between
  forward and left (towards the box's middle once the vehicle is panned out of it), grid labels
  along the shape's left and top edges or the box's.
- Pan and zoom (`zoom.ts`, d3-zoom on the host, as the diagram's), only while `interactive` is on
  (off by default; `BevZoom` is made when it turns on and destroyed, listeners and all, when it
  turns off): wheel, pinch, drag and double-click zoom the whole view, the shape with it, within
  `zoomExtent` (relative to the default view, `[1, 4]` by default, always taking in 1; a min below 1
  zooms out beyond the default), and pan only within what the default view shows (the shape's
  rectangle with `clip`, the box with `visible`) and `panBounds` (meters) when given: a smaller
  `range` with wider `panBounds` starts zoomed in and still reaches further out. Every wheel over
  the host is prevented, at the zoom's limits too, where d3-zoom alone lets the page scroll. The
  host is then a tab stop whose arrows pan, `+`/`=` and `-` zoom about the box's center and `0`
  resets; a "Reset view" button shows while the view is zoomed or panned. The kit stores nothing.
- Interaction (the rule "A widget tells the app what happens on it"): `hovered`, a model of the
  outlined object's id (an object's `id`, or its index without one), set by the pointer while it
  is over the view (null when it leaves) and by the app otherwise, changing only when another
  object comes under the pointer; `activated`, a click or tap that is no drag (`NeatBevPick`: the
  object or null, its id, the point in meters, the event; the reset button's clicks excluded);
  `pointerMove`, a mouse or pen's point in meters once a frame when it changed, null on leaving.
  An object the app hovers is outlined and read out only where the view shows it. `colorOf(label)`
  is the color the view draws a label in (its row in `styles`, else its class color), null until
  the page has drawn the label, for a swatch in the app's list; it follows as the tile's
  `colorOf` does.
- The readout: a mouse or pen hovering an object, or a finger tapping it, outlines it and shows the
  kit's readout beside it (`ɵReadoutBox`, in `ɵREADOUT_CLASSES`): a swatch and its label, its
  distance (`readout.ts`), the app's `text`. It is filled and placed by the frames, straight in the
  DOM, and re-tested at the pointer every frame, only within the shape unless overflow is visible.
  The host is a figure named by `label`, with a visually hidden summary of the counts per label on
  the shape (`summary.ts`: "within 60 m", or a rectangle's edges), rewritten at most once a second.

**How the map is drawn.** `map` draws a base map with MapLibre GL JS, from vector tiles, in the
theme's colors, and the app's data over it (`neat-map`). Why MapLibre: raster tiles cannot take the
kit's colors, and labels (placement, collision, text along a road), smooth zoom between tile levels
and a style language are where a renderer's years go.

- **The tile source is the app's.** `tiles` has no default source (it is null), so each app decides
  on purpose whether it depends on a service and whether it works offline: `NEAT_MAP_OPENFREEMAP`
  (OpenFreeMap's planet, online, a free service with no guarantees, built to zoom 14), another
  TileJSON address, or the address of a `.pmtiles` file. A `.pmtiles` file is one static file read
  with HTTP range requests, so the app's static assets host it with no tile server, and its server
  must answer range requests. A relative address resolves against `document.baseURI`, so it holds
  under a sub-path (the showcase on Pages). Every source follows the OpenMapTiles schema, so one
  style draws them all. The showcase's own tiles are `projects/showcase/public/map/`, a 2.5 MB cut
  of 2 km × 2 km of a city, zoom 12 to 16, and its extras (below), named neutrally
  (`showcase.pmtiles`, `showcase-extras.pmtiles`), as the examples speak of "the showcase's area"
  and "the loop" and name no place; its README says how they were made, with the flag the 3D
  buildings need (below). A map with `basemap` `none` reads no tile, so it needs none (its style
  does not even read `tiles`, nor change with them); one in `full` or `quiet` without tiles draws
  as `none` does (`drawnBasemap`: the background, the pictures and the data, credited as `none`
  is), said once in dev mode. Why optional (decided 2026-12-28, with the base pictures; before, it
  was required): a map of pictures alone reads no tile, and a required input it never read made
  every such app pass a dummy.
- **A malformed address counts as not given.** Every address the map takes (`tiles`, `extras`,
  `terrain.tiles`, `assets`, a model in `models`, a picture's `src`) is resolved against
  `document.baseURI` in one place, `resolveAddress` (`address.ts`), which gives the parser's words
  instead of throwing for one `new URL` refuses (`http://[`); `NeatMap`'s `address` says it once in
  dev mode, naming the input and the address, and takes it as not given: `tiles` as none (the map
  draws as `none`), `extras` as null, terrain with such tiles as no terrain (nothing drawn or
  credited), `assets` as its default `neat-map/` (the glyphs, the worker and the navigation
  chevron's model), a label's model as none (a box), and a picture as not drawn, a `load` failure
  for `pictureFailed` whose message is the parser's (said once per index). The resolved addresses
  are computeds of their own (`tilesAddress`, `extrasAddress`, `terrainGiven`, `assetsAddress`,
  `modelAddresses`, and `pictureEntries`' `href`), and `tileSource`, `terrainSource` and `tilesUrl`
  take an address already resolved. Where the document's base is no base for a relative address (an
  `about:blank` frame, `baseless`), the warning names the base, not the address; and where not even
  the default assets folder resolves, the map has no worker and no fonts, so it cannot draw: said
  once, the figure shows its note as without WebGL, and nothing is tried again (`make`). Why that
  and not a guess: no address would serve, and a map that tried would fail in MapLibre instead,
  unsaid. Why (decided 2026-12-29, after a review): `new URL` threw inside the computeds and effects
  that read these inputs, so one bad picture address lost the whole style, its valid sibling
  pictures with it, and `pictureFailed` never fired; one rule for every address keeps an app's typo
  from taking the map down.
- **The extras** are the details the OpenMapTiles schema leaves out: single trees, tree rows,
  hedges, fences and walls. They come from tiles of their own, `extras` (null by default, so a map
  without them fetches nothing), cut with the kit's Planetiler profile,
  `projects/neat-ui/planetiler/neat-map-extras.yml`: one layer, `extras`, from zoom 15, each feature
  with its `kind`; hedges, fences and walls are read as lines, and a hedge mapped as an area
  (`area=yes`, a wide one) as one, `hedge_area`, filled in the tree color under the hedge lines; a
  fence or a wall mapped as an area is left out. The profile's `examples` are its tests, which
  `planetiler verify` runs: by hand after a change to the profile, since Planetiler is no dependency
  of the repo and no CI runs it. The style's spec holds the kinds it draws (`EXTRAS_KINDS`) to the
  kinds the profile's features give and its examples test. Why a second tile source and not one
  merged file: the extras then go with any base tiles, OpenFreeMap's too, and need no tool beyond
  Planetiler. `full` and `quiet` draw them over the areas and under the roads (a road and the
  vehicles on it stay clear where crowns reach over it): hedges, fences and walls, then tree rows (a
  band about 3 m wide) and trees (a circle about 2 m in radius), growing with the ground
  (`groundSize`, doubling with each zoom; the meters hold at 49° latitude and grow toward the
  equator) and lying flat on a tilted map, in `--neat-map-tree` and `--neat-map-barrier`. The
  extras' tiles count for `aria-busy` as the base map's do. `NeatMap`'s doc holds the how-to for an
  app's own tiles (the map region command, below). The showcase's extras are
  `showcase-extras.pmtiles`, 80 kB.
- **The base pictures** (`pictures`, a list of `NeatMapPicture`: a `src` and north-up `bounds` each)
  are the app's own images as the base, such as aerial or satellite photos or a site's plan: for
  each an image source and a raster layer, in the list's order, the first lowest, in every look. In
  `full` and `quiet` `mapStyle` puts them right after the base map's areas (`areas`: land use,
  parks, water and waterways, the flat buildings and their outlines, and the hillshade), so they lie
  under the extras, the roads, paths, rails and boundaries, the labels and the buildings in 3D: a
  photo with the streets and names over it, the usual satellite view. With `none` they lie just over
  the background and are the whole base, files the app serves, with no tiles read (and none needed).
  The app's data lies over them in every look. Why over the areas (decided 2026-12-28; first they
  lay under everything of the base map): the areas are opaque fills, so in `full` and `quiet` they
  hid most of a photo. Why the hillshade under them: a photo shows the ground's own light and shade,
  a hillshade over it would shade it twice, and under them it still shades the land around them. Why
  a list: an app lays several, such as a sharper photo of a detail over a wider one. Each is one
  image MapLibre loads whole, one WebGL texture: a side over the GPU's maximum texture size draws
  nothing or black, with no error MapLibre reports, and 4096 px a side is safe on nearly every GPU.
  So a large photo cut into a tile pyramid is not a list of pictures but would be an input of its
  own. Why in the style and not a source the engine adds as it adds a grid's: the pictures change
  rarely, so a new style's diff replaces a picture's source only when its address or bounds change,
  a scheme switch leaves them, and they are base sources like the tiles, so they count for
  `aria-busy` with no busy logic of their own: the figure is busy until every one is loaded and
  drawn. A picture that fails to load (a 404, a refused CORS request, an image that does not decode)
  ends its load too: MapLibre counts the source as loaded and fires `error` with its `sourceId`, but
  draws no frame for it, so the engine asks for one (`triggerRepaint`) on an error of a base source
  while busy, or a still map would stay busy. Every picture the map does not draw is told by the
  output `pictureFailed` (`NeatMapPictureFailure`: the app's own picture object, its index, the
  reason, `load`, `bounds` or `id`, and a message for a log), beside the dev-mode warnings, which
  reach a developer and never the app's user. A `load` failure comes from the engine's
  `onBaseSourceError` (each error MapLibre reports for a source that is not the app's data's, with
  its id) and is matched to a picture by its source's name (`pictureId`), so an error of the tiles'
  or the terrain's sources never is one, and only while that source is the one the last style
  applied made for the picture as `pictures` holds it now (`appliedPictures`): a picture replaced
  while no style can be made (the theme's colors unresolved) keeps its old source under the same
  name, whose error is not the new picture's. `bounds` and `id` come from `pictureEntries`, the
  pictures as the map takes them, and are told after the render the change makes
  (`afterNextRender`), not inside the effect that found them, only if `pictures` still holds them
  then (an app's effect may mend a picture in the same pass), at their index then, and never once
  the map is destroyed. Each failure is told once per picture key (its id, or its index without one,
  its `src` and its bounds) while a picture of that key stays in the list: a scheme or look switch,
  or MapLibre telling the same error again for a style built anew, tells nothing again, and a new
  `src` or new bounds that fail again are told. Why one output for every reason (decided
  2026-12-28): an app learns of every picture its user does not see from one place, and can say so,
  try another address or drop the picture. A picture is named (`pictureId`, from `PICTURE`) after
  its optional `id`, `picture:<id>`, or else after its index, `picture-<index>`; the two prefixes
  keep an app's id, whatever it holds, from any other source's or layer's name. A new style's diff
  (MapLibre's `setStyle` with `diff`, which runs `diff` of `@maplibre/maplibre-gl-style-spec`) keeps
  a source whose description is the same: an id-named picture moved in the list only has its layer
  removed and added at its new place, and the image source keeps its image (its tile is reloaded
  from the image it holds, with no request). So a picture with an id keeps its image as it moves or
  others come and go; one without gets a new name when its index changes, so a new source, and
  MapLibre loads it again, as it does any picture whose `src` or bounds change; until it is drawn
  its rectangle shows what lies under it. Why ids optional (decided 2026-12-28): the kit knows the
  frame's objects the same way, by their `id` or else their index (`ɵobjectIndex`), and a list of
  one, the usual case, or one the app never reorders, needs none. A second picture with an id
  already given is drawn as nothing, said once per map and id in dev mode, as a repeated route id is
  left out. Each address resolves against `document.baseURI` as the tiles' does. Their layers have
  no fade, so the frame that ends `aria-busy` shows them whole, and `docs:capture`, which waits for
  that, takes them whole. A picture whose bounds MapLibre cannot place (`boundsProblem` in
  `mercator.ts`, the check a grid's image takes too) draws nothing and is said once per map and
  index in dev mode; the others still draw, each under its own name, so a picture's source stays
  when one before it is drawn as nothing. The check holds finite edges, west below east, south below
  north, the latitudes within the projection's, at most 360° of longitude (the kit's own limit, not
  MapLibre's), and a size MapLibre can place: it keeps an image in the one tile around its middle
  (`getCoordinatesCenterTileID`), at the deepest zoom whose tiles are as large as the image's longer
  side in Web Mercator, and throws for a zoom past its deepest, 25 (`CanonicalTileID`). So that side
  must be more than 2⁻²⁶ of the world (`imageTileZoom`), 0.597 m at the equator and less by the
  cosine of the latitude elsewhere; a spec holds the check to MapLibre's own `ImageSource`. MapLibre
  also throws for a middle longitude off the world, so the kit lays every image's corners
  (`boundsCoordinates`) a whole number of worlds east or west until the middle is at -180 or more
  and below 180 (`boundsOnWorld`): the same place on the globe, so 175 to 185 draws as -185 to -175
  and 530 to 545 as 170 to 185. The worlds are counted in degrees and checked on MapLibre's terms,
  the middle in Web Mercator, as the two round apart within about 1e-13° of ±180: one more world
  where that middle is still off, and `boundsProblem` refuses what is off the world on every copy (a
  fuzz against MapLibre's rule found none placeable there). Why lay them, not refuse them (decided
  2026-12-28; first such bounds were refused): an app's rectangle across the antimeridian is as
  valid one way as the other, and only MapLibre's choice of tile made one of them fail. A grid whose
  bounds fail the check is dropped before the engine, whose `setCoordinates` would throw out of the
  frame. The map credits nothing for the pictures: the app gives their sources' credits in
  `attribution`. MapLibre places an image linearly in Web Mercator between its corners, so a picture
  must be north up with rows along parallels; it is exact with rows evenly spaced in Web Mercator,
  and one whose rows are evenly spaced in latitude is off in its middle by about
  `tan φ · L² / (8 · 6378 km)` for a height `L` (0.1 m over 2 km and 0.6 m over 5 km at 49°). A
  photo in UTM or a national grid is reprojected to Web Mercator first, whatever its size;
  `NeatMapPicture`'s doc says it for apps. The showcase's base picture, `showcase-picture.webp` (177
  kB), is its own tiles drawn by `tools/map-picture.mjs` (which its README says how to run, and
  whose test holds the examples' `AREA_PICTURE` and the README's numbers to it).
- **The map region command** (`npx neat-map-region`, the package's `bin` entry) cuts an app's own
  tiles in one call: for shapes (`--box` in degrees, `--around` a point with a width and height in
  meters, or a named region of `bin/map-regions.json`, the map areas of nuScenes, each with the
  source of its extent), it finds the smallest Geofabrik extract holding each shape in Geofabrik's
  index, downloads each once into its cache (`~/.cache/neat-map-region`, checked against the
  `.md5`), or takes the `--osm` files whose header bounds hold them; per extract it writes the
  shapes as one Osmosis `.poly` and runs Planetiler twice with `--polygon` (which sets the bounds
  too), the base map with the showcase's flags and the extras with the kit's profile from zoom 15;
  and it prints what the app sets (`panBounds`, a center, the zooms). Why one command: the two runs
  must agree on area and flags, and an app should not need to know them. Shapes of different
  extracts go into one file by the command's own PMTiles writer (`pmtiles` has none), tile beside
  tile: shapes close enough to share a tile at `--minzoom` are cut from one extract holding them
  all, or refused before anything runs (a shape counts the tiles it comes within the `.poly` file's
  rounding of, 1e-7°, so two meeting on a tile edge are found there, whichever side the rounding
  and floating point put the edge), and the merge refuses a tile two cuts hold, since a vector
  tile cut from one extract lacks the other's ground. `--terrain`, opt-in (without it nothing of
  Mapterhorn is asked and no file written), adds `<name>-terrain.pmtiles`: `terrain.mjs` reads
  Mapterhorn's list of archives and reads the shapes' tiles (Terrarium WebP, by byte ranges, never
  a whole archive; the planet to zoom 12, area archives above, which end at 13 to 18) up to
  `--terrain-maxzoom` (13 to 17, 15 by default), logging the count and size before reading and each
  shape's last zoom. It smooths their heights by a Gaussian of `--terrain-smooth` meters on the
  ground (0 to 50, 5 by default; `smooth.mjs`), or copies them byte for byte with 0. Why smooth by
  default: Mapterhorn's heights carry details a few meters across (platforms, curbs, retaining
  walls), which a tilted map's mesh shows as bumps, so a line on a plain slope (a tram's tracks)
  wobbled; finer meshes and coarser tiles were tried, and only a blur took the bumps out and kept
  the land's shape. Each tile is blurred with a margin of its neighbors' heights, so no seam shows
  between tiles, holding three rows of a zoom decoded at a time; a place with no height (beyond
  the cut) is left out of the blur rather than taken as 0, and the heights are rounded to 0.1 m,
  as the blur's fractions cost file size (the showcase's: 2.1 MB smoothed, 1.9 MB as read). The
  tiles are decoded and encoded (lossless, `method` 4) by libwebp compiled to WebAssembly,
  `@jsquash/webp` (`webp.mjs`, imported only for a smoothing, its `.wasm` files read from the
  package by path, which Node needs). The file is written in the temporary folder like the others,
  so a failed read leaves nothing in `--out`; the command prints `terrain` for the app and the
  credit, "Terrain: Mapterhorn" (`https://mapterhorn.com/attribution`). Its parts are small units in
  `projects/neat-ui/bin/map-region/` (arguments, geometry, `.poly`, extract choice, the `.osm.pbf`
  header, downloads, Planetiler, the PMTiles reader and writer, the merge, the terrain, its
  smoothing, the WebP codec), plain Node ESM with `pmtiles` and `@jsquash/webp` its dependencies,
  which `npm run check:dist` lets it import (no app bundles it) and
  whose files and manifest entry it requires in the package. It deletes nothing but folders it made
  with `mkdtemp` in that run (`temp.mjs`, the guard). Its tests are `tools/map-region-*.test.mjs` in
  `npm run test:tools`: Planetiler is a stub that records its arguments and writes a small archive,
  Geofabrik a fake `fetch`, and the writer's archives are read back with `pmtiles`; no test
  downloads anything or runs Planetiler. The terrain's tests that smooth use real WebP tiles of
  64 px (`terrariumTile`), the others text standing in for a tile, which names where it came from.
- **The style is generated, not written** (`map-style.ts`, a function of its input alone): from the
  scheme's map colors and the look (`basemap`) to a MapLibre style over the OpenMapTiles layers. Its
  units: the land, areas (green, water, other land use), buildings, roads in two layers each (a
  casing under a fill), paths, rail, boundaries and labels. Road widths follow OSM Carto
  (`road-widths.ts`, about 21 px for a main road at zoom 18): a road starts as a thin line about
  where the tiles start carrying it (a main road from zoom 5) and has its casing from zoom 12 or
  later (`CASED_FROM`), as Carto draws roads without one below that. Every road layer has round
  caps, since OSM ways meet end to end and square caps leave a wedge where two meet at an angle;
  dashed paths have square caps. Roads and railways are drawn by how they cross (OpenMapTiles'
  `brunnel`): tunnels under everything on the ground, a tunnel's casing dashed with butt caps and
  a railway in a tunnel dashed, then the surface, then bridges over all of it, so a street crosses
  the tunnel beneath it and a bridge the street beneath it, as OSM Carto layers them (it draws a
  tunnel's fill lighter too, which would need a color mixed in the style; the dashed edge says it).
  A busway is drawn as a minor street, a guided busway and a race track as a service road; ferries
  are not drawn. It draws no icons and no road shields. The labels are a set of their own
  (`basemapLabels`, `NeatMapBasemapLabels`): `all`, `major` (no names of medium and minor roads,
  of places below a town or of points of interest; water, countries and states keep theirs) or
  `none`, and `auto`, the default, is `major` in `quiet` and `all` otherwise, so the look and the
  labels are chosen apart (full colors with the major labels, say); `neat-map` resolves `auto`
  (`basemapLabelSet`) and `mapStyle` takes the set. `quiet` draws its fills and lines in their
  colors mixed 0.58 of the way toward the land (`QUIET_MIXED`, `QUIET_SHARE`: between
  `full` and `quiet` as they were before the palette was made 1.8 times stronger; mixed by
  `neat-map` before it makes the style). Why mixed and not half transparent: the round caps of a
  road's segments overlap where they meet, and a half transparent road showed a darker bead at every
  join. `none` is the land's color with no tile source, so it fetches no tile. The base pictures
  lie over the areas and under the roads in `full` and `quiet`, and just over the land in `none`.
- **The colors are the theme's** `--neat-map-*` tokens (`mapTokens` in `spartan-theme.ts`): land,
  land-alt, green, water, building, building-line, road, road-casing, road-major, road-medium, path,
  rail, boundary, tree, barrier, label, label-muted, label-water and label-halo. The land is the
  muted surface and the rest faint mixes over it, so the app's data stands out. The theme spec holds
  the labels to 4.5:1 on the grounds they sit on and the halo to the land's color. The map reads
  them with `neatThemeColors` and hands them to MapLibre through `ɵrgbCss`, again when the scheme
  changes: the style is replaced once per switch, with no color literal outside the theme.
- **The engine** (`map-engine.ts`) is the one unit that holds MapLibre and the pmtiles reader. It
  knows no Angular and runs outside change detection; `neat-map` makes it after its first render,
  hands it the style and binds the view to it. The `pmtiles` protocol is registered and MapLibre's
  worker address set once per page, with MapLibre's version as `v` as MapLibre's own default has
  it, so a cached older worker never pairs with a newer main bundle; a later map that asks for
  another worker address is said once in dev mode, and the first one stays. The figure is
  `aria-busy` from the map's start and from each load of a style built from scratch, of the base
  map's tiles or of the pictures, until they are loaded and a frame has drawn them (MapLibre's
  `render` or `idle` with the style and every base source loaded, a failed one counting as
  loaded; on an error of a base source the engine asks for that frame). The app's data and grids
  never make it busy: each `setData` is a load in MapLibre, and counting them turned `aria-busy`
  and change detection on and off with every frame, or kept it on under a steady stream, where
  `idle` never comes.
  The view is four models (`center`, `zoom`, `bearing` and `pitch`); a move of the user's writes
  each model it changed once per animation frame, back in Angular's zone, and an app's write equal
  to what shows moves nothing, so the two cannot feed each other. A value the camera cannot take is
  held to what it can, as MapLibre holds it, while the model keeps what the app wrote.
- **Still by default.** `interactive` turns on MapLibre's pan, zoom, turn and tilt and its keys: the
  arrows pan, `+` and `-` zoom, and Shift with the arrows turns and tilts. There is no `0` to reset
  as in the bird's-eye view and the diagram; an app resets by setting the models. `wheel`
  (`NeatMapWheel`) is `capture` by default: every wheel turn zooms the map, as the bird's-eye view
  and the diagram take the wheel (it was `ctrl` until 2026-12-12, when the kit's three were made
  alike). `ctrl` is MapLibre's cooperative gestures, for a map in a long page: a plain wheel scrolls
  the page and Ctrl or ⌘ with the wheel zooms, and on a touch screen two fingers move the map. The
  north button (`northControl`, `NeatMapNorthControl`: `auto` by default, while the map is turned
  more than half a degree, `always` or `none`) is the map's one control of its own, a small
  secondary icon button in its top right corner with the kit's `north` icon, a needle turned back by
  the map's bearing so it points north as the map shows it. A press, or `turnNorth()`, turns the map
  to north over 250 ms (at once under reduced motion), its tilt kept, as a move of the kit's, no
  gesture of the user's, so it changes nothing of `followState`; while the camera follows an object
  the follow step plays the turn frame by frame, since its next move would cut off a MapLibre ease.
  A still map has none, and neither has a map that turns with a followed object it tracks (`follow`
  with `followBearing`). The keyboard's tab stop is MapLibre's canvas, named by `label`, since
  MapLibre listens for keys there; the kit draws the focus ring on the host.
- **The map's assets are the kit's, in one folder,** the package's `assets/neat-map`, which an app
  copies to `neat-map/` in its build's assets, where `assets` looks by default, as the showcase's
  `angular.json` does; `NeatMap`'s doc says how. It holds the label fonts, Noto Sans Regular,
  Italic and Bold as MapLibre glyph files in `glyphs/` (SIL Open Font License, its text beside
  them, written by `tools/map-glyphs.mjs`), so a map on the app's own tiles needs no network at
  all. And it holds MapLibre's worker, `maplibre-gl-worker.mjs`. Why the kit ships the worker:
  MapLibre 6 starts it from a file of its own, which it looks for beside its module, and an app's
  build bundles MapLibre into a chunk and serves no such file; an app that copied it from
  `node_modules/maplibre-gl` would depend on MapLibre, which the kit keeps to itself. The worker is
  never committed: `npm run build` copies the installed one in (`tools/copy-into-package.mjs`), so
  it is always of the MapLibre the map's module was built with, and `npm run check:dist` fails a
  package whose worker is missing or not byte for byte the installed one.
- **The attribution** in the map's corner credits what the map shows. In `full` and `quiet` it is
  "© OpenStreetMap contributors" (the data's license, ODbL), linked to OpenStreetMap's copyright
  page, and "© OpenMapTiles" (the schema's, CC-BY), linked to its site, then "OpenFreeMap" with
  OpenFreeMap's tiles; then, in every look, the terrain's credit while `terrain` is set and the
  app's own in `attribution`. With `none` (or no `tiles`) no tile is drawn, so the tiles' three
  credits are left out, and the corner shows nothing while nothing else is credited. Why (decided
  2026-12-27, with the picture; before, the tiles' credits stayed in every look): a map that draws
  the app's pictures and no tile would credit data it does not show, beside the pictures' own
  credits. An app that shows OpenStreetMap data on a `none` map so credits it itself, so the corner
  shows each credit once: the map's own are one list (`mapCredits`, each text and link) that the
  template shows and `appCredits` reads, and an entry of `attribution` that says what a credit shown
  before it says, one of the map's own shown now or an earlier entry, is left out. Two say the same
  where they are equal after trimming, folding each run of whitespace (no-break spaces included, as
  the kit's own credits join "©" by one) to one space, and ignoring case. Why (decided 2026-12-28):
  such an app switched to `full` showed "© OpenStreetMap contributors" twice. Each "©" is joined to
  its name by a no-break space, so a narrow map never ends a line on it. It is the kit's own
  element, not MapLibre's control, so it takes the kit's look.
- **Without WebGL** (an old browser, a board without GPU support, jsdom) MapLibre cannot make the
  map: `neat-map` catches it and the figure says "This browser cannot draw the map." instead, and
  nothing is tried again. The showcase's example specs run in jsdom and see that note.
- **The app's data draws over the base map** in every look, `none` included, as the bird's-eye view
  draws it, in degrees: `frame` (objects, points, lines and grids, what is there now) over
  everything (on a tilted map but for the labels, as 3D below says), and two layers that change rarely, `background` over the base map's areas and roads
  and under its labels, so a lane reads under the street names, and `foreground` over everything.
  Positions are `lat` and `lon` (WGS84), and a coordinate list is a `Float64Array` of longitude,
  latitude pairs (`lonLat`), GeoJSON's order, 64-bit since a 32-bit float holds a longitude near 8°
  to only about 0.1 m. Headings are `bearing`, degrees clockwise from north, and sizes are meters.
  Each type has the bird's-eye view's fields where the view has them, and its doc says what differs.
  A layer also takes GeoJSON (`NeatMapFeatureCollection`), a feature's `label` property picking its
  color. The kit declares those GeoJSON types itself, so an app needs no type package, and no type
  of MapLibre's or of the `geojson` package reaches the entry's declarations (`npm run check:dist`
  fails one that imports from them, by a statement, an inline `import()` type or a reference).
- **Colors and lines are the bird's-eye view's:** a label's color is the page's class color
  (`ɵLabelColors` over `ɵNeatOverlayColors`) unless a `styles` row sets it, so a class has one color
  on the map, in the view and in every tile. Objects fill at `ɵOBJECT_FILL_ALPHA`, polygons and
  grids at `ɵGRID_ALPHA`, and lines are `ɵLINE_WIDTH` wide unless the row says otherwise. A color
  reaches MapLibre as `rgb()` of the numbers the page resolved it to (`ɵrgbCss`), since MapLibre
  parses fewer notations than the browser (`oklch()`, `color-mix()`). The class colors are the same
  in both schemes, so a scheme switch sets no data again. Two differences from the view, each said
  in its doc: a label's polygons that overlap show darker, since MapLibre fills each feature on its
  own and a union in code would cost much for little, and a dash is measured in line widths, so a
  wider row dashes in longer steps.
- **How the data reaches MapLibre:** `features.ts` makes GeoJSON features of it, each carrying its
  label's color, width and dash as properties, which the map's own layers (`data-layers.ts`: areas,
  lines and points for the background and the foreground, areas and lines for the frame) read with
  `get` expressions; how opaque a fill is belongs to the layer, never to the color. The frame's
  points and objects are no GeoJSON (below). The frame's sources keep MapLibre's default `maxzoom`:
  at 14 geojson-vt rounds to 0.2 m, up to 0.7 px off at zoom 18. `mapStyle` places the parts in the
  base map's style. An object's rectangle comes from a local east-north approximation at its
  latitude (`footprint.ts`), latitudes held to Web Mercator's ±85.051129 (`mercator.ts`, the one
  place the limit is stated, with the conversion to Web Mercator and the longitude nearest a
  reference) and longitudes continuous across the antimeridian, never a jump across the world. A
  position that is no finite number is left out (an object with it, a line or a polygon left too
  short drawn as nothing), as the markers, the extent and the summary leave it out, since MapLibre
  would take it as NaN. A grid is an image, a pixel per cell (`grid-image.ts`), on an image source
  over its bounds. A grid whose cells do not fill it, whose bounds MapLibre cannot place
  (`boundsProblem`: off the world, or too small) or whose label's color does not resolve to numbers
  draws nothing and is said in dev mode once per map, label and
  kind of problem (`say-once.ts`), never thrown for. `MapData` (`map-data.ts`) sets each source at
  most once an animation frame, and only for a part whose input changed: a new object, new style
  rows, or a label whose class color changed under it, as the view draws again. A source that was
  empty and stays empty is not set again, and a grid keeps its image (no new texture) while its
  `cells` are the same array, its size and its color the same, and a grid whose image is the same
  and whose bounds alone moved (an occupancy grid following a vehicle) is moved with one
  `setCoordinates`, no new texture, so a live frame costs its GeoJSON and its points' upload and
  nothing more.
- **The frame's points are no GeoJSON:** a MapLibre custom layer (`points-layer.ts`, the map's one
  raw WebGL, with its specs on a fake context, `webgl.testing.ts`) draws them straight from their
  arrays, since a live frame of many points through a GeoJSON source cost a copy to MapLibre's
  worker, a new tiling there and the tiles' way back on every update (on the bench's map page,
  30,000 points at 20 Hz kept MapLibre's worker 81 % busy and, with the CPU slowed 4×, the main
  thread full). `MapData` hands the engine each set with its label's color as numbers (`setPoints`;
  a set whose color does not resolve to numbers is left out and said in dev mode, as a grid of it
  is), and the layer converts the positions once per update to Web Mercator relative to the first
  finite one, as 32-bit floats in an array kept across updates (it grows where an update needs more,
  so a live frame of as many points allocates none), a longitude taken on that one's side of the
  antimeridian; the next frame uploads them in one buffer and draws each set with one call. The
  camera's matrix is moved to that origin in 64-bit floats on the CPU, so a dot keeps its place at
  zoom 18, and onto the copy of the world nearest the camera: on a flat map the points are drawn on
  that one copy, while the rest of the frame, GeoJSON, repeats on every copy MapLibre shows (draped
  over the terrain's mesh, below, each tile draws them on its own copy, so they show on every copy
  there). The dots look as MapLibre's circle layer drew them: 2.5 CSS px in radius at the pixel
  ratio the map draws at (the device's, unless MapLibre lowers it to keep a large canvas within
  `maxCanvasSize`; read from the drawing buffer and the canvas's CSS width), round, the edge fading
  over the outer device pixel, scaled with the map under a tilt. The engine adds the layer after
  every style load or diff where it is not in the style (no style MapLibre builds holds a custom
  layer, and a lost context removes it) just over the frame's lines (`FRAME_LAST`), the objects'
  layer just over it, moves either back there where it is not, and otherwise leaves them, so a
  scheme switch neither moves them nor uploads again. On a lost context MapLibre prints a
  `console.warn` for every custom layer, that it cannot be restored; nothing keeps it from doing so,
  and the engine adds the layer again once the restored style loads. `onAdd` builds the program and
  changes no state MapLibre tracks; added again to the same context it keeps its program and buffer,
  and after a lost one it builds both anew. A program that does not build is said through `onError`,
  never thrown. The background's and the foreground's points stay GeoJSON: they change rarely.
  Points have no hit test, as before.
- **The frame's objects are no GeoJSON either:** a second custom layer (`objects-layer.ts`) draws
  their fills, outlines, headings and the hover outline straight from the frame, as the GeoJSON
  layers drew them before 2026-12-12 (the fill at `OBJECT_FILL_ALPHA`, the outline in its label's
  width and dash, measured in its widths, solid with round caps and joins, dashed with butt ends,
  the heading solid, the hover outline `HIGHLIGHT_EXTRA`, 2 px, wider). Why: MapLibre tiles GeoJSON
  in its worker, a frame or two after `setData`, and hands the tiles back one at a time, so a
  camera that followed an object ran ahead of it (the car shook while the map turned, which draws
  every frame), and an object across a tile edge was drawn for a frame with one tile new and the
  other old. Drawn here, an object moves in the frame the camera does, whole; the follow step moves
  the camera at once (`MapEngine.follow`). A line is one instanced quad per segment, lying on the
  ground as MapLibre's lines do (its width in pixels at the map's center, so a tilt foreshortens it
  as it did), and its fragment shader keeps what lies within half the width of the segment or dash,
  its edge fading over a screen pixel (`fwidth`). It uses vertex arrays of its own, made in its
  first `render` (MapLibre unbinds its own before a custom layer and sets its state again after
  `render`, not after `onAdd`), and builds its programs with the points' (`webgl-program.ts`).
  `MapData` hands it and the 3D layer one list (`setObjects`, `MapObject`), an object whose
  footprint is not all finite or whose label's color does not resolve to numbers left out, said in
  dev mode as for points. While the 3D layer draws the objects, it draws their headings and the
  hover outline only (`setFootprintsShown`).
- **Routes** (`routes`, `NeatMapRoute`) are drawn in a navigation app's look: the app gives each
  path (the kit computes no route), its `progress` in meters on the ground and its `waypoints`. A
  route that is not an `alternative` is a cased line, the driven part gray (`--neat-map-route-driven`)
  and the rest `--neat-map-route`, drawn by a custom layer (`route-lines-layer.ts`, one instanced
  quad per segment, as the objects' lines) just under `ROUTE_MARKS`, over the base map's roads and
  under its labels (`ROUTES_LAST`, the empty layer the labels go over on a flat map), draped over
  the terrain while tilted. Each segment carries the share of the line's Web Mercator length at its
  ends, and the split is a uniform, so a new `progress` on the same `lonLat` array uploads nothing:
  the geometry is uploaded only when a path, the routes' order or their set changes. Why not
  MapLibre's `line-gradient`: moving its step rebuilt the color ramp of every tile in JavaScript on
  each update and, on terrain, redrew every draped tile, about 4 fps at 4× slower CPU on the bench's
  map page (`?route=1`), where the layer costs nothing measurable. `routes.ts` measures a path once
  per `lonLat` array (ground meters by great circles, Mercator lengths) and turns meters into that
  share, longitudes kept continuous across the antimeridian. The routes' paths are also one GeoJSON
  source (`PATHS_SOURCE`) for the direction marks along them (`ROUTE_MARKS`, a symbol layer of the
  kit's own image, `route-mark.ts`, a signed distance field computed per pixel and added with
  `addImage` after every style the engine loads anew, in the casing's color, from zoom 15). The
  alternatives are a quieter, narrower line pair of MapLibre's under every route, with no marks,
  progress or waypoints. The waypoints (`waypointFeatures`) are one source and four layers, the
  style's last, flat and tilted (`WAYPOINT_LAYERS`: names under the marks, so no name hides one,
  then circle marks ringed in the casing's color, their center dots and the stops' numbers in the
  kit's bold, which always show): the first is the start, the last the end, those between stops
  numbered by their index; a `passed` one is gray, its number and dot in the label's color, which
  the theme spec holds to 4.5:1 on the gray. A click names a waypoint by its marks, else a route by
  its line (within half its drawn width and 4 px), else an alternative (`MapEngine.hitRoute`).
  `fit()` frames the routes with the rest of the data, and the summary adds them ("; 2 routes, 3
  stops").
- **Interaction** (the rule "A widget tells the app what happens on it") is the bird's-eye view's.
  `hovered` is a model of the outlined object's id (its `id`, else its index), set by a mouse or pen
  while it is over the map, null when it leaves, and by the app otherwise. `activated` reports a
  click or tap that is no drag (`NeatMapPick`: the object or null, its id, the route and its
  waypoint or null, the position and the event; an object wins over a route under it). `pointerMove` is a mouse or pen's position once a frame when it changed, also when the map
  moves under a still pointer, and null when it leaves. The hit test (`MapEngine.hit`) takes the
  object right under the point, else the topmost within 4 px, the view's tolerance: each footprint's
  corners projected with MapLibre's `project`, its hull tested (`hitFootprint` in `box-hit.ts`). The
  pointer acts on the object under it, even where an id repeats; an id the app sets that repeats
  names the first object (`ɵobjectIndex`). The outline is the object's outline drawn again 2 px
  wider by the objects' layer. A finger reads out by tapping: the tap's place then stands for the
  pointer, so the map goes on reading out what lies under it, until Escape, the app's own write to
  `hovered` (a row tapped in a list beside it) or a mouse or pen that comes and leaves, as in the
  view. `colorOf(label)` is the view's. A still map does all of this.
- **The readout and the summary** are the view's parts: the readout (`ɵReadoutBox`, in
  `ɵREADOUT_CLASSES`) beside the object, its swatch, label and `text`, placed through
  `MapEngine.project` and tested again at the pointer every frame; and a visually hidden summary, "3
  car, 1 bus in view" (`summary.ts`), of the objects whose centers lie in the rectangle of
  longitudes and latitudes around what shows, at most once a second.
- **Markers** (`markers`, `ng-template[neatMapMarker]`): the app's content, rendered once per id in
  a `ViewContainerRef` and moved into an element of the kit's (`div.neat-map-marker`) that a
  MapLibre `Marker` places with its middle at the position (`markers.ts`). A marker given anew with
  the same id keeps its view and moves. MapLibre puts markers inside the element the map listens on,
  so the map's pointer handling leaves events on a marker to the app (`onMarker`). A marker stops
  only the keys MapLibre's keyboard handler acts on (the arrows, `+`, `=` and `-`) and
  double-clicks: a button in it does not pan or zoom the map, and the page's shortcuts (Ctrl K)
  still hear their keys. A drag that starts on a marker still pans.
- **Pins** (`pins`, `NeatMapPin`) use the same geographic placement as markers. Each pin carries a
  label, an optional image or icon, a shape, a fill style and a color. Either shape can be solid
  or outlined. The pointer or dot is on the coordinate.
  Camera depth sets their stacking in a tilted view and screen height sets it in a flat view. Tab
  order follows the app's list. An interactive pin is a button with a pointer cursor and reports
  `pinActivated`; `pinHovered` also reports informational pins. A drag across a pin keeps the
  map's grabbing cursor. The app supplies selection and visibility through the list.
- **Navigation chevron** (`navigationChevron`, `NeatMapNavigationChevron`) gives the vehicle's
  position, compass bearing and optional screen size. One orange and white mesh, in
  `models/navigation-chevron.glb`, draws at all pitches in its own depth-tested layer. The layer
  corrects for perspective to keep the longest projected span at the requested size (38 CSS px
  by default). It shares the map's lazy three.js load and draws independently of frame objects and
  their hit tests. Pass a pose or `null` at creation to request a multisampled canvas.
- **From a vehicle's frame** (`from-bev.ts`): two pure functions turn what the bird's-eye view
  takes (meters around a vehicle, x forward, y to the left, yaw radians counter-clockwise) into the
  map's, for a vehicle at a `NeatMapPose` (its position and compass bearing):
  `neatMapObjectsFromBev` its objects (each placed, its bearing the pose's less its yaw, its id,
  label, text and size kept, so a view and a map bound to one `hovered` outline the same object),
  and `neatMapTransformFromBev` the affine transform itself (`NeatMapTransform`, `[a, b, c, d, e,
f]` as a canvas's and `DOMMatrix`'s), for whatever else an app places, composed with its own
  first where it needs. Both are the footprints' local east-north approximation
  (`localTransform` in `footprint.ts`, the one place it is stated), under a centimeter off within
  a few hundred meters, so the adapter's objects and their outlines agree. Why an adapter and not
  inputs on the map (decided 2026-12-13): inputs would make the map know one "ego" vehicle, add a
  second way to feed objects, and not reach a second car; the app gives the result to `frame` and
  merges several vehicles itself. Why objects only: the map shows where things are, and point
  clouds, occupancy grids and the like belong in a view of their own (as a driving stack's 3D
  viewport), so `NeatMapGrid` keeps north-up `bounds`. The view's types are imported as types only,
  so none of its code (d3) reaches a page with a map. The map topic's "Vehicle frame" example draws
  the two side by side.
- **Follow and fit:** `follow`, a model of an object's id, centers the camera on that object with
  each frame, keeping the zoom, the pitch and, without `followBearing`, the bearing, and the view
  models follow. While the frame lacks the object the camera stays and `follow` keeps the id.
  `follow` is the app's intent and no move of the user's clears it; what the camera does about it is
  `followState` (`NeatMapFollowState`), a model: `tracking` (centered, and turned with the object
  under `followBearing`), `centered` (still centered, but the user turned the map, so it no longer
  turns with the object) or `paused` (the user panned away, or `fit()` framed the data). Why a
  second model and not `follow` set to null, as before 2026-12-12: a null could not tell "nothing to
  follow" from "the user panned away", and the app's intent was lost. The engine tells the user's
  gestures from MapLibre's events (`onGesture`: `dragstart` and the arrow keys without Shift are a
  pan, `rotatestart` a turn); a zoom or a tilt keeps tracking, and while the camera keeps the object
  in the middle the wheel and a pinch zoom about the map's center (`setZoomAroundCenter`, MapLibre's
  `around: 'center'`), so a zoom does not move the object away to be pulled back. A new id starts at
  `tracking`. While the state is not `tracking`, the map shows its follow button beside the north
  button (`followControl`: `auto` or `none`): "Back to <id>" with the kit's `recenter` icon while
  `paused`, "Turn with <id>" with its `heading` icon while `centered`; a press sets `tracking`, and
  the app may set it too. The follow step sets only the center, and the bearing while it turns with
  the object, so a zoom, a tilt or a turn of the user's in the same frame is kept. The camera moves
  at once (`MapEngine.follow`, a `jumpTo`), in the frame the objects' layers draw the object, so the
  two move together; it moves no more to where it last sent it until the engine tells a view (a
  still pointer's ticks would send it there twice). `fit()` frames all the data (the frame, the
  layers and the markers, `extent.ts`) with a tenth of the map's smaller side around it, over 250 ms
  on the diagram's curve or at once under reduced motion, turned and tilted as it is. A single
  position is centered at the zoom the map has, nothing to frame moves nothing, and a fit pauses
  following (`followState` `paused`).
- **3D, while tilted.** At `pitch` above 0 the map is a 3D view, and at 0 nothing of it is drawn or
  loaded. Its parts are units of the entry: `scene-geometry.ts` (an object's size, its matrix and
  its box's corners, in Web Mercator relative to an origin), `box-hit.ts` (the hit test),
  `model-template.ts` (a glTF file as one merged, position-only geometry, with its edges, loaded
  once per map for each address, by each map's own store) and `objects-3d-layer.ts` (the custom
  layer that draws them). Why three.js, in MapLibre's own WebGL context as a custom layer: the
  objects then sit in the map's depth and camera, so a building stands in front of a car behind it,
  with no second canvas to keep in step; the layer makes one `WebGLRenderer` on the context with
  `autoClear` off, and per frame resets its state, sets the viewport to the drawing buffer and
  renders, never resizing MapLibre's canvas. Why lazy: three.js and the glTF loader are a dynamic
  import on the first tilt (`three-modules.ts`), once per page, so a flat map and an app that never
  tilts carry none of it. Until it and a model are there, the objects stay as the 2D layers draw
  them, a model that is still loading is a box, and one that fails stays a box, said once in dev
  mode. If three.js cannot make its renderer on the context (it needs WebGL 2, which MapLibre needs
  as well), that is said once and the objects stay as their 2D layers draw and hit them: the engine
  hides those only while the 3D layer can draw (its `drawable`, true once its `onAdd` made a
  renderer). Once made, the 3D layer stays on the map; flat, it draws nothing and runs nothing of
  three.js's, so a tilt again makes and uploads nothing. Why kept: removed at pitch 0, each crossing
  of it built a renderer anew, compiling three.js's programs again, and in the middle of MapLibre's
  frame, where three.js's first state (`CULL_FACE` on) went past MapLibre's cache of it.
  **Sizes:** `length` and `width` are the object's own; a box without `height` is 1.5 m tall, one
  default for every label (a car's height), and a model without `height` keeps its own proportion of
  height to length. With `height` a model is stretched to all three, as the Autoware demo fits its
  vehicles. A `height` that is no finite number above 0 counts as none, said once a label in dev
  mode, so an object drawn on a flat map never vanishes on a tilted one. A model stands y up with
  its front toward +z, as glTF has it, and the template stands it up, x forward.
  **Elevation:** an object stands with its bottom at its `elevation` (`SceneObject`, meters), 0
  without one, turned into Mercator units by MapLibre's own scale for heights, not by the one its
  size takes: MapLibre draws the terrain's mesh and takes a custom layer's z by the Earth's mean
  radius at the view's center (`heightPerMeter` in `mercator.ts`, held to MapLibre's
  `MercatorCoordinate` by its spec), while sizes are true ground meters (`mercatorPerMeter`, the
  equatorial circumference Web Mercator is defined by), 0.11 % apart. Measured as its size, a car
  on ground 500 m up (250 m at the Terrain example's exaggeration of 2) stood 0.55 m in it. The 3D
  layer reads the scale at the view's center each frame and converts its objects again when it
  changes while one stands off 0 m. The engine gives it one
  only while MapLibre holds terrain (`standObjects`): the terrain's elevation at the object's
  position, `map.queryTerrainElevation`, which has the exaggeration in it, 0 where MapLibre has none
  and for a position that is no finite number. It asks again for every update, when the terrain
  changes (on, off, a new exaggeration) and when a tile of the terrain's source loads (MapLibre's
  `sourcedata` with a tile), so an object rises with the ground under it as the tiles come, and
  once the map settles after a move (MapLibre's `idle`): a zoom changes which of the terrain's tiles
  MapLibre draws, and so the ground, with no tile loading, and an object of a frame that does not
  change would float or sink by a meter or two. Without terrain the 3D layer gets the objects as
  they are and nothing is asked. By default (`NeatMapTerrain.objects` `level`) an object stands
  level at the height of its center's ground: on a slope one end sinks into it. With `slope` the
  engine (`setObjectsOnSlope`, `slopeUnder`) asks four points instead, half the object's length
  ahead and behind and half its width to its left and right (`objectPoint` in `footprint.ts`, the
  footprint's own east-north offsets), and gives it a `pitch` and `roll` from their differences
  over its length and width and an elevation that is their mean, so it rests on a crest or over a
  hollow rather than floating or sinking at its middle; a point with no elevation takes the
  middle's, so a missing tile does not tip it. `objectMatrix` turns it by the pitch about its
  left-right axis, then the roll about its front-back axis, the middle of its bottom on the
  ground. A lookup took about 1 µs in Chrome; on the bench's map page (`slope=1`, 100 objects at
  20 Hz, tilted 60° over the terrain) `slope` changed nothing at full CPU and cost about 1 fps
  slowed 4× (36 to 35). Why opt-in: four lookups instead of one on every update, for a look that matters only
  close up on steep ground. The box corners follow the matrix, so the hit test finds an object
  where it stands.
  **The look** is the demo's: faces in the label's color at 0.22 opacity, unlit, double-sided and
  with no depth write, edges in the label's color where faces meet at more than 30°, and the hovered
  object's faces at 0.45. The model's own colors are not used, only the label's, so a class has one
  color on the map, in the view and in every tile; the sedan is Kenney's Car Kit (CC0), shipped in
  the map's assets as `models/sedan.glb` with its license. No label has a model by default, `car`
  included: `models` names each, and `NEAT_MAP_SEDAN` (`neat-map:models/sedan.glb`) is the sedan, an
  address the map resolves in its assets folder (`assets`), any other against the document. Why no
  default: an app may draw anything, the kit may ship more models, and apps bring their own, so no
  label is special. The objects' footprints on the ground are hidden while they are drawn in 3D;
  their headings and the hover outline stay on the ground. Going flat, the objects' layer draws the
  footprints again in the next frame, so nothing is handed over.
  **The hit test** is against the boxes as they stand on the screen: the object's box corners are
  projected and the one under the pointer, else the topmost within 4 px, is taken, as in 2D. A model
  is picked by its box, not its triangles.
  **Buildings:** the base map's flat `building` fill and line are hidden and a `building-3d`
  `fill-extrusion` shows in `full` and `quiet` (never in `none`, which has no source), from the
  tiles' `render_height` and `render_min_height`, in `--neat-map-building`, opaque by default or at
  0.8 opacity with `buildings` set to `see-through` (`NeatMapBuildings`, `BUILDING_OPACITY`: a named
  choice, not a number, so apps pick from the same two looks; solid hides what is behind a building,
  see-through lets a vehicle or detection behind it show faintly), less the outlines OpenMapTiles
  marks `hide_3d` (the tiles hold their parts too, and both standing, the walls in one another
  flicker), as OpenMapTiles' own styles leave them out. Planetiler marks an outline only when
  OpenStreetMap ties it to its parts by a relation, which most buildings lack, unless it runs with
  `--building_hide_outlines_with_parts` (an outline its parts cover more than half of): the
  showcase's tiles are cut with it, and `NeatMap`'s doc tells apps to cut theirs so. It goes over
  the base map's roads and over the frame's flat layers, under the base map's labels, the 3D objects
  and the foreground. Why that order: MapLibre draws layers in order and a flat layer tests no
  depth, so a flat layer after the buildings would paint over a building standing in front of it;
  everything on the ground lies under them, and the objects are three.js's, hidden behind a
  building by depth. The labels are the exception: MapLibre hides no label behind a building
  either, and under the buildings a label was cut by every building in front of it, so the tilt
  moves them over the buildings (`labelsAfter` in `map-style.ts`, applied by `tiltedStyle` to a
  given style and by the engine's `placeLabels` when the tilt flips), which puts them over the
  frame's flat layers too while tilted; flat, they stay under the frame, as before.
  `followBearing` on a tilted map drives along in 3D behind the followed object.
- **Terrain, opt-in.** `terrain` (`NeatMapTerrain`: `tiles` and `exaggeration`) is null by default,
  and then the map is as without it: no `terrain` source, no hillshade layer, nothing fetched, no
  call to MapLibre's `setTerrain`. Set, the style gets a `raster-dem` source named `terrain`
  (`terrainSource` in `tiles.ts`: Terrarium encoding and 512 px tiles only; a relative address
  resolves against `document.baseURI`, as `extras`' does) and, in `full` and `quiet` (never `none`),
  a `hillshade` layer under the water, on a flat map and a tilted one alike, reading a second
  `raster-dem` source of the same tiles, `hillshade` (`HILLSHADE_SOURCE`). Why two: MapLibre warns
  of a hillshade that reads the mesh's source, reloads that source each time the mesh comes on (on
  every tilt from flat) and shades from the mesh's coarser tiles; the second source costs a tile
  manager of its own while tilted, its range requests going through the same archive. Its colors are
  the theme's `--neat-map-hillshade-shadow`, `-highlight` and `-accent` (`MAP_TOKENS`, so `quiet`
  mixes them toward the land as the other fills). The mesh, the relief itself, shows only while the
  map is tilted, as the 3D buildings do: the engine calls `map.setTerrain` when the tilt flips, the
  exaggeration changes or the style gains the source (`MapEngine.setTerrain`, `syncTerrain`), never
  otherwise. A style given while tilted with terrain on carries the style's `terrain` key, so a
  scheme's diff keeps it and sets nothing again, and no paint transition (`DRAPED_TRANSITION`):
  MapLibre draws the layers it drapes into its terrain tiles once per change of the style, so colors
  that eased to a new scheme stayed in the tiles as the easing began, the ground in the old scheme
  under buildings in the new. While the mesh shows, the frame's points and objects lie on it: their
  custom layers implement `renderToTerrainTile`, so MapLibre draws them into its terrain tiles, the
  textures it drapes over the mesh, and no longer calls their `render` (`isRenderedToTexture` in
  MapLibre's `render_to_texture.ts`). A layer draws a tile in its matrix (`tileMatrix` in
  `terrain-tile.ts`: Mercator relative to the layer's origin to the tile's clip space, on the tile's
  copy of the world, so a tile's texture does not depend on the camera), a line as wide on the
  ground as on a flat map (its width is in Mercator already) and a dot as many of the tile's pixels
  across as its CSS px take at the map's zoom (`tilePixelsPerCssPixel`). The points draw a tile in a
  viewport more than half a dot larger on every side, the matrix shrunk to the tile's share of it
  (`tileMatrix`'s clip scale): WebGL drops a point whose center lies outside the clip volume, which
  would leave half a dot at every seam. Each update (`setPoints`, `setObjects`, `setHighlight`,
  `setFootprintsShown`) changes the layer's `terrainTileRevision` before it asks for a frame, so
  MapLibre draws the tiles again; a zoom alone redraws them once the map stops moving, as MapLibre
  redraws its own layers' tiles. So a draped dot is a disc lying on the ground, not one facing the
  camera as on a flat map: the tilt squashes it, flatter the farther it is, and a tile nearer the
  camera, enlarged by the perspective, shows its dots larger; on a slope, which the exaggeration
  steepens, the texture stretches along the slope, so a dot there is longer up the slope than across
  it, as the roads under it are. The 3D objects are no texture: they stand on the mesh at its
  elevation (the 3D bullet above). `exaggeration` is 1 by default, held to 0 to 5, and a value that
  is no finite number counts as 1 (`terrainExaggeration`). The elevation tiles of both sources count
  for `aria-busy` as base sources. While `terrain` is set the map credits them in its corner as the
  other credits, in every look, `none` included: "Terrain: Mapterhorn", its space a no-break
  space, linked to `https://mapterhorn.com/attribution` (`TERRAIN_CREDIT` in `tiles.ts`, which the
  style's source carries too), whatever the tiles, since those of `NEAT_MAP_MAPTERHORN` and the
  map region command are Mapterhorn's; an app with elevation from elsewhere credits it in
  `attribution`, as `NeatMapTerrain.tiles` says. `NEAT_MAP_MAPTERHORN` is Mapterhorn's TileJSON, a free
  online service with no guarantees, on `NEAT_MAP_OPENFREEMAP`'s terms, which the showcase and its
  pictures never use.

**How the code block colors code.** `code-block` colors code with Shiki, a TextMate-grammar
highlighter, when a block's `language` names one of its languages; with `language` null (the
default) the code is plain.

- **What loads when.** Nothing of Shiki is in the entry's static code. The first block on a page
  with a `language` loads, through dynamic `import()`s, Shiki's tokenizer (`@shikijs/primitive`,
  with `@shikijs/vscode-textmate`) and its pure-JavaScript regular expression engine
  (`@shikijs/engine-javascript`, with `oniguruma-to-es`; no WebAssembly), about 117 kB minified
  (38 kB gzipped) together, and that language's grammar from `@shikijs/langs` (Python 70 kB, 9 kB
  gzipped; C++ with the C, GLSL and regular expression grammars it embeds 870 kB, 64 kB gzipped).
  Each is kept for the page (`highlighter.ts`), so a second Python block loads nothing and a page
  with Python only never loads C++. Until they are there the block shows the code plain, in the
  same lines. Shiki's JavaScript engine gave the same tokens as its Oniguruma (WebAssembly) engine
  for every default language when it was chosen. Each default grammar is a chunk of every app's
  build that uses the entry, loaded only when shown, so the default set stays small.
- **When a block colors.** Only once it comes near the view (`near-view.ts`: an
  `IntersectionObserver` with half the view's height as margin around the window, and around every
  box that scrolls the block where the browser supports `scrollMargin` (Chromium, and Firefox since
  157), since a kit page scrolls its own body; elsewhere a block there colors as it enters the view;
  without an observer, at once), and one block at a time, each tokenizing in a task of its own, in
  order (`turns.ts`); its lines stay plain until then, and once colored it stays so. Why: all blocks
  resolve from one grammar load, so they tokenized in one render pass, and a page of many blocks
  froze for the sum of them (half a second for the showcase's code block topic). Once colored, a
  block colors new `code` at once, without a turn: the turns are for many blocks coloring at once,
  and a preview whose code changes often must not flicker plain. A new language takes a turn again
  (plain until then), so a page that switches the language of many blocks does not freeze. A grammar
  that throws on a block's code leaves it plain and is said once in dev mode. Every line is
  tokenized to its end however long it takes (`tokenizeTimeLimit: 0`): with Shiki's 500 ms limit, a
  line that a cold grammar's first use of its regular expressions made slow (C++'s second line on a
  slow or busy CPU) stayed plain from where it stopped, since a block does not tokenize again. The
  limit bounded each line, never a block's total time or a single match. A line of 5 000 characters
  or more is shown plain instead (`tokenizeMaxLineLength`), the lines around it colored, since a
  streamed reply's block tokenizes its whole code again on every piece; lower than VS Code's 20 000,
  as the board's CPU is several times slower and a line that long is not read by its colors.
- **The languages:** Python, C++, C, shell, JSON, YAML, CMake, TypeScript, JavaScript, HTML, CSS,
  Markdown, Dockerfile and Go, under each grammar's Shiki name and aliases (`languages.ts`, held to
  the grammars by its spec). `provideNeatCodeLanguages({ name: () => import('@shikijs/langs/<id>') })`
  adds others in any `providers` (app, route or component), each place on top of the one around it
  (a factory over the token's value one injector up). A name no table has, or a grammar that does
  not load, leaves the code plain and is said once in dev mode; a failed grammar is tried again by
  the next block.
- **The colors are the theme's.** The theme emits eight tokens, `--neat-code-keyword`, `-string`,
  `-comment`, `-constant` (numbers among them), `-type`, `-function`, `-property` (keys and
  attributes too) and `-tag`, each the first step of its scale that reads at 4.5:1 on the block's
  `--muted` fill in both schemes (`codeTokens` in `spartan-theme.ts`, held by the theme spec);
  operators and punctuation keep the text color. Shiki gets a theme of the kit's own
  (`code-theme.ts`) whose colors are the kinds' names, which Shiki hands back as written: a token's
  kind is a `data-kind` attribute, and `code-block.css` is the one place a kind becomes its token.
  No color of a Shiki theme reaches the page. An app's own spans can take the same tokens.
- **The lines:** one element per line (`.line`), the line's runs as spans in it and its line break
  last, so the text of the block is the code as given (a last empty line after a final break is not
  shown). The line numbers are a CSS counter in `::before`, with empty alternative text, so a
  selection, Copy and a screen reader leave them out; a wrapped line hangs clear of the gutter.
  Copy always copies `code` unchanged.
- **Marks** (`marks.ts`): a `NeatCodeMark` names lines (`{ lines: [4, 6] }`, `{ line: 9 }`) or a
  part of a line (`{ line, text }`, the first occurrence, or `{ line, from, to }`, columns for text
  that repeats), counted from 1 as people read them and as `lineNumbers` numbers them, both ends
  included. A marked line is `.line[data-marked]`, a band in `--neat-code-mark` reaching into the
  code box's padding; a marked part is a `mark` element with a rounded patch in the same tint.
  `dim` (on by default while there are marks) turns the rest to `--muted-foreground` without its
  code colors, while marked code keeps them. The theme picks the tint (the highlight hue over
  `--muted`, `CODE_MARK_SHARE`) and then each code color as the first step that reads at 4.5:1 on
  both the fill and the tint, and holds `--foreground` and `--muted-foreground` to 4.5:1 on it. A
  mark that names no line or text throws in dev mode and is left out in production, checked
  against the plain text of the lines for every step at once. The app's projected spans get no
  marks. Marks change no text, so Copy and a selection read the code as given.
- **Steps:** `steps` (each a `NeatCodeStep`: `marks` and an optional `label`) replaces `marks`
  while it is not empty, and `step` (a `model()`, from 0) is the step shown, kept to the steps
  there are without writing the model. Every mark of every step is an element from the start: a
  line is cut at every column any step's marks start or end at, so a step change only toggles
  `data-on` (and `role="none"` on the marks not shown, which are no marks to a screen reader) and
  the colors fade with `--neat-transition-duration`, none under reduced motion. Shown marks that
  touch join square (`data-join`). With steps the host is a tab stop (`role="group"`, "Code in
  steps") whose left and right arrows step, except on the code box itself, which keeps them for
  scrolling; `stepControls` adds Previous and Next (`aria-disabled` at the ends, so the focus
  stays) and the position. A visually hidden polite live region says "Step 2 of 5: Open the camera". After
  each change of the marks shown, `scroll.ts` scrolls the code box, never the page, to show the
  first mark, smoothly unless reduced motion is on. The block's grid row takes what a height or
  `max-height` on the host leaves, so the code box scrolls inside a bounded block.
- **Notes** (`note.ts`): an `ng-template[neatCodeNote]` inside the block is shown in a
  `NeatBubble` (`@sima-palette/ui/bubble`, imported by package name), given the step or the mark as
  the app wrote it and its index. It is projected into a slot of its own after the code
  (`select="[neatCodeNote]"`), so it never counts as the app's own spans. Its `neatCodeNote` input
  takes the steps or marks only to type the template's variable (`ngTemplateContextGuard`). With
  steps the bubble shows the shown step's note beside its shown marks, a marked line by its whole
  line (the code box for a step without marks), and moves with the step. With marks, each mark
  carries `data-mark` (its index; a marked line's is on the `.line` element, so the whole band is
  the hover target, not just its text) and its first element is a tab stop (`first` and `bandFirst`
  in `marks.ts`), and its note shows while a mouse or pen is over the mark or the bubble (150 ms
  after both are left), while it has the keyboard's focus, or after a tap or click; Escape and a
  press outside the marks and the bubble put it away, and Escape keeps it away until the pointer or
  the focus comes back to the mark. The mark the note shows for points at the bubble with
  `aria-describedby`.
- **The boundary:** ESLint (`SHIKI` in the root `eslint.config.js`) fails any static import of
  `shiki` or `@shikijs/*` outside the code-block entry, and in it any but `import type`; a dynamic
  `import()`, how an app adds a grammar, is not an import ESLint sees. `npm run check:dist` fails a
  static import or export of Shiki in any built module or type declaration, a Shiki specifier in a
  file of another entry, and a TextMate grammar (`scopeName`) inside a module.
- **Licenses:** the three `@shikijs` packages the kit depends on (exact versions, in
  `allowedNonPeerDependencies`) and what they bring (`@shikijs/types`, `@shikijs/vscode-textmate`,
  `oniguruma-to-es`, `oniguruma-parser`, `regex`, `regex-recursion`, `regex-utilities`) are MIT.
  The default grammars are MIT (most from VS Code, CMake's from `twxs/vs.language.cmake`) but YAML's
  (`textmate/yaml.tmbundle`), whose license grants every use without conditions. C++'s grammar
  embeds GLSL's (`polym0rph/GLSL.tmbundle`, 3.7 kB, for raw strings marked `glsl`), which states
  no license; it ships in the C++ chunk. A new default language needs its grammar's license (Shiki's
  `tm-grammars` lists each source and license) and those of the grammars it embeds checked first.

**How an Insight channel connects.** `insight` is the kit's one WebRTC client of Neat Insight:
`neatInsightChannel(channel, { offer, videoBufferMs, log })` returns a `NeatInsightChannel`, a
`NeatTileSource` (imported from `video` by package name, as a type only) with `notice`, `failure`,
`frames`, `videoDelayMs`, `stats`, `videoBufferSupported` and `close()`. Why an entry of its own: `video` knows nothing about how a stream
arrives, and an app that does not watch Insight carries none of this.

- It is made in an injection context and closes its connection when that context is destroyed
  (`DestroyRef`), or earlier on `close()`, which also drops the destroy hook. It connects at once:
  the tile has no "start" call, it only reads `stream` and listens to `onMetadata`. A channel
  opened later (once a setting is read) is made in `runInInjectionContext` with the component's
  injector, and the one it replaces is closed.
- The offer address: Insight's own route, `/api/channels/{channel}/offer`, by default, for a page
  Insight serves. Insight refuses an offer from a page of another origin (its cross-origin
  protection answers 403 `cross_origin`), so an app with its own server relays it, and `offer`
  names the relay (the demos' `/api/offer?channel=N`): a string is posted to as it is, a function
  gets the channel. The body is `{type, sdp}` and the answer the same, errors in Insight's
  `{error: {code, message, hint}}`, which the relays pass on.
- The connection is Insight's own viewer's: a recvonly video transceiver and the `metadata` data
  channel (ordered, `maxRetransmits: 0`), the offer posted without waiting for ICE gathering, the
  answer applied. `videoBufferMs` sets the receiver's `jitterBufferTarget` where the browser has it
  (not Firefox), and a value the browser refuses is left alone;
  given as a signal it is followed on the open connection (an effect in the channel's injection
  context) and on every one that replaces it, so a setting changes it without reconnecting. A failed post or a `failed` or
  `closed` connection is tried again after 1, 2, 5, then every 10 s, the count reset once a
  connection is `connected`; a connection that decodes no new frame for 5 s (`framesDecoded` in
  `getStats`, checked once a second) or stays `disconnected` that long is made anew, since after a
  source restart the decoder can wait for a keyframe forever. `videoDelayMs` is the jitter buffer's
  delay per emitted frame over the last second, null without a connected peer or new frames.
  `stats` (`NeatInsightVideoStats`) comes from the same once-a-second sample while connected: the
  codec as the browser names it (`H264`, from the codec report the inbound report names), the frame
  size and rate, and the bitrate from the bytes received since the last sample; null without a
  connected peer. The words around it (an app's status line) are the app's.
- **A channel Insight sends as JPEG frames** arrives on the `jpeg` data channel (ordered,
  `maxPacketLifeTime: 300`, array buffers), as chunks of whole frames; the protocol's home is
  insight-next's `docs/contracts.md`, "What a viewer's connection carries", and `jpeg-chunks.ts`
  reads it. The connection's first chunk makes it a frames connection: `frames` (a
  `Signal<NeatEncodedFrames | null>`) gets a new run, as a new stream is a new `MediaStream`, and is
  null wherever `stream` is dropped. A connection plays one or the other, never both: a track that
  came with the answer is withdrawn (`stream` goes null) when the first chunk arrives, and a track
  that comes later is not reported, also against an upstream Insight that answers the video with a
  sendonly m-line. Each whole frame goes to the run's listeners with `presentAt`, its arrival plus
  `videoBufferMs` as it is then, in every browser (a change applies to frames that arrive after
  it); a listener that throws is reported with `reportError` and does not take the frame from the
  ones after it. The stall rule belongs to a stream: a frames connection needs no decoder, so
  silence rebuilds nothing, and only 5 s of "disconnected" does. The server closes the `jpeg`
  channel when a send fails, and that close, once frames arrived and unless the connection's own,
  is a retry ("frames channel closed"), after the same delays; before the first chunk it is none,
  so a server that closes a label it does not know cannot loop an H.264 connection, and the stall
  rule rebuilds one that never brings frames. For frames, `videoDelayMs` is the mean hold over the
  last second, and `stats` says "JPEG", the size of the latest whole frame from its JPEG header
  (null before the first), the whole frames per second, and the bitrate of every chunk received,
  those of frames that never complete included.
- `videoBufferSupported` is a signal: true where the browser has `jitterBufferTarget` (checked
  once), and while `frames` is set, which the kit holds itself in every browser. It was a plain
  boolean before 0.41 and is breaking for an app that read it as one.
- `log`, when given, is told each step (connecting, answered, track, frames (the first chunk), a
  connection state, a retry with its reason and delay, a failure, closed), outside Angular, for an app's debug log; the kit
  itself writes nothing to the console.
- What the answers mean, one table for both servers (Insight's route and a relay):
  - A 4xx is final: no retry, and `failure` (and so `notice`) says why: "Codec not supported by this
    browser" for a 415 (`codec_unsupported`), else the answer's `message` as it is (Insight's
    `no_such_channel`, `invalid_offer`, `offer_too_large`, `cross_origin`, a relay's
    `invalid_request`), else "Connection failed: HTTP <status>". A browser without
    `RTCPeerConnection` (jsdom in the specs) fails at once with "This browser has no WebRTC".
  - Anything else is retried, and `notice` says why where the answer does: `no_video` "Waiting for
    video", `codec_changed` "Video format changed", `negotiation_failed` "Could not connect",
    `too_many_viewers` "Too many viewers" (a channel at its viewer limit; a place frees up when a
    viewer leaves), the relay's `insight_unreachable` "Insight not reachable", and the same words when no answer came
    at all (`fetch` rejected) or a 502, 503 or 504 came without a code (a proxy whose server is
    down). Other codes, a 5xx without one, and an answer that is not an answer say nothing:
    `notice` is null and the tile shows its own no-video note. A track arriving clears it.
- The raw browser part (`RTCPeerConnection`, `fetch`, the timers) is `insight-connection.ts`, a
  function of plain callbacks that knows no Angular; `neatInsightChannel` runs it outside the zone
  and writes its reports into signals, so the health check's timer causes no change detection. Its
  specs drive fakes of `RTCPeerConnection` and `fetch` (`insight-connection.testing.ts`) under fake
  timers: no test makes a real connection.

**How the chat parts are drawn.** `markdown`, `stream` and `chat` are the parts of a
conversation with a model (GenAI Studio first). Their design: the conversation is plain data the app
owns, the kit draws it.

- **The transcript is helm's message and helm's bubble** (helm's `message` and `bubble`, brain has
  none; helm's bubble is not the kit's `NeatBubble`), their classes copied into
  `chat/src/lib/transcript-classes.ts` behind a drift spec that holds each string to its helm file
  both ways. A message is helm's message (`data-slot`, `data-align`, the question at the end) with
  no avatar; its content holds one helm bubble and the app's footer, helm's message footer. The
  question is helm's `tinted` bubble, its pictures and its text inside it, and the reply is helm's
  `ghost`. The kit's changes, each named in the drift spec: the base text size, not helm's
  `text-sm`, since the replies are the kit's prose, whose leading is set for it, and the question
  reads at the reply's size; the tinted fill is `--neat-question-fill`, helm's
  `oklch(from var(--primary) …)` recipe made as a token (lightness 0.93 light, 0.3 dark, 40 % of the
  primary's chroma, brought into sRGB), so the theme spec holds the text to it, and unlike `muted`
  it shows on a dark card; no `overflow-hidden` on a helm bubble's content, since a picture's
  reading reaches past the question's box (the viewfinder's label, the patches flying to the orb)
  and the orb's landing glow past the reply's; the reply's bubble and content are `w-full`, not
  `w-fit`, so a reply takes the row's width; no hover looks, helm's for a bubble that is a button or
  a link, since neither message is one; and the footer's items wrap and keep apart. A picture is
  capped at the question's widest (80 % of the row, less its content's padding and border), so its
  frame, and the reading laid over it, stay the picture's own size.
- **A streamed reply is data that grows.** The app writes a reply's whole text so far into its
  message, once for each piece that arrives (a new message object, the same `id`). `neat-markdown`
  keeps the blocks it has read (`markdown/src/lib/blocks.ts`): blocks before the last two are
  finished and reused by identity while the text keeps its beginning, so their elements stay, and
  only the last two are read again (two, since the block before the last can still change, as a
  list does when its next item starts after a blank line). So the work per piece grows with those
  two blocks, not with the reply: flat for paragraphs, and as long as the list for a reply that is
  one long list or table, which is read whole since its numbering and looseness depend on all of
  it. A text that is no continuation of the last is read whole. A spec streams a corpus of
  reply-shaped Markdown character by character and holds it to the blocks of a whole read.
- **Half-finished Markdown is closed ahead while streaming** (`close-ahead.ts`): an open fence on
  any line (in a list item or a quote too) gets its closing fence at its indentation, and shows
  without its language while the fence's line is still being written; in the last paragraph, a
  code span, `**`, `*`, `__` or `_` gets its closing mark, a link with half an address shows its text, a
  lone mark at the very end waits. So nothing reflows when the closing mark comes. Markdown that
  resolves only later (a table's header row before its separator) shows as a paragraph first and
  changes once.
- **No HTML from the text.** Blocks and runs render through templates that call themselves (no
  wrapper element, since prose styles its flow by child selectors); raw HTML is text, an image its
  alt text in brackets, a link a link only to an absolute `http:` or `https:` address, in a new tab.
  `marked` is the markdown entry's alone (ESLint's `MARKED` rule).
- **The transcript follows the reply** (`follow-scroll.ts`, outside change detection): while the
  reader is within 48 px of the end it stays there as the text grows; a scroll up away from the end
  lets go and shows Latest, which goes back and follows again. Growth, a clamp and its own scroll
  never let go, since none moves the box up. It is a `log` that is not live, and a polite region
  says "Reply finished:" and the reply's beginning once a reply goes from waiting or streaming to
  done, so a screen reader hears no tokens. The region is `live-region.ts`, which the message box
  has too: each announcement is a new element in it, so the same words said twice ("4 suggestions"
  for the next question) are heard twice.
- **A group of suggestions is the kit's buttons in a layout of its own.** `neat-suggestions`
  draws each suggestion as a `NeatButton`, `outlined` (an outline shows on a card in both themes,
  where `secondary`'s fill is the card's own color in dark) and `small` unless `size` (the
  message's and the box's `suggestionsSize`) asks for another of the kit's sizes, `touch` for a
  48 px target, with `wrap`, and as tiles `stacked`; its stylesheet lays out the group (a row that
  wraps, a column, a grid of tiles at most 9rem and at most half the row wide, so a phone's row
  takes two side by side (two of 116 px in a 240 px row, an app's at a 320 px screen) and no row
  stretches one picture across it, at least 7rem, one tile in a row narrower than two of those
  (232 px); a grid counts its columns by their widest size, so 9rem alone gave rows under 19rem
  a single column. The tiles take the row's width whatever sizes the group (an end-aligned item,
  a flex row, an inline block would size it by its content, and the halves would count against
  that), their empty columns collapsing (`auto-fit`), and under a visitor's message the transcript
  lines them up at the end (`justify-content`, in its own stylesheet, which knows the side), but
  a box around the group that is itself sized by its content leaves them one column (the class doc
  says to give it a width); a
  placeholder square for a tile
  without an image, a tint of `--muted-foreground` over the tile's own fill, since no opaque token
  stands apart from the outlined tile at rest, hovered and pressed in both themes) and never the
  buttons. `auto` picks tiles when any suggestion has an image, else a row, each button as wide as
  its label and a label wider than the place wrapping inside its button; a column is only ever the
  app's choice (`layout`), so the group stays compact, above all in the message box. A button's
  name is its label (a tile's image takes it as its alternative text, its caption hidden), so a
  voice command says what it shows; a suggestion's `description` (what a number or a picture
  stands for) is the button's description, a `hidden` element outside the button that
  `aria-describedby` names, so it is said after the label and never shown, text and tile alike.
  The group's name is `label`, "Suggestions" when it is empty or not given, which the transcript
  and the box pass on as they have it. The group shows and emits: which suggestion is chosen
  (`chosen`, the kit's pressed look; a suggestion given twice marks its first button) and whether
  it takes taps (`disabled`) are its user's, so "one answer" and "stays active" are the
  transcript's and the message box's rules, below, and an app's when it uses the group alone. What
  the group does itself is keep the keyboard's focus: a button disabled under it would drop the
  focus to the page, so it goes on where Tab goes (`keepSuggestionFocus`, below), the one-answer
  pattern of an app included. "Suggestion" is the feature's word throughout, since "reply" is the
  model's message (the glossary).
- **A message's suggestions are the transcript's, not the footer's.** A message's `suggestions`
  show under it, after the app's footer, once it is `done` or `stopped`, as a `neat-suggestions`
  group (`data-slot="message-suggestions"`, so it takes the message's side), laid out by the
  message's `suggestionsLayout`, sized by its `suggestionsSize` and named by its `suggestionsLabel`
  ("Suggestions" by default; the message above is the visible question, so the name is not shown).
  Why built in rather than left to the footer slot: every app would write the same rules, and the
  rules are the hard part. A group takes one answer: a tap marks the suggestion chosen and the
  group takes no more taps, unless the message has `suggestionsStay` (a "Show more"), which marks
  nothing, also when it comes after a tap. A later message, of either role, ends a group too, since
  the conversation has moved on. `suggestionsActive`, a function of the message returning true,
  false or undefined, overrules both rules for any message; undefined keeps them. A function rather
  than a set of ids, since one line covers ids (`(m) => open().get(m.id)`) and a rule by the
  message's content as well, and the signals it reads are followed like any other the transcript
  reads. `suggestionChosen` hands over a `NeatSuggestionPick` (the message and the suggestion), a
  named type as the kit's other picks are (`NeatMapPick`). The chosen suggestion is kept by message
  id and its place among the suggestions, so it survives new copies of the messages, and is dropped
  when the message's labels or images change (its values are the app's and not compared), when the
  message is seen waiting or streaming again (a reply asked again is a new question and comes back
  active) or when it goes; a new question therefore needs a new message id, new labels or images,
  or the reply asked again. A group that stops taking taps while the keyboard's focus is on it
  would leave the focus on a disabled button, which the browser drops to the page's body: the
  focus goes on where Tab would go from it (`ɵtabbableAfter`, shared with `OverlayFocus`), the
  message box in the usual layout, or to the log when nothing follows. A suggestion that goes while
  it has the keyboard's focus (the app takes the suggestions away, or a new set has no button
  there) would take the focus with it: it goes to what followed the group, noted before the
  suggestions are drawn. The group runs the same hand-on for its own buttons, and the transcript's
  covers the group that goes and the log; whichever runs first moves the focus, and the other finds
  it moved on. Only the keyboard's focus (`:focus-visible`): a finger or a mouse also focuses the
  button it taps, and the message box focused after a tap would open a phone's keyboard, the typing
  the suggestion was there to save. That test is the browser's heuristic: a screen reader's browse
  mode and voice control tap as a pointer does, so the focus is left alone, and those tools keep
  their own place. Suggestions are announced by their number, after the group's name when the
  message gives one ("Which car: 4 suggestions"; after "Reply finished:" when they come with it),
  once when they appear taking taps and once when a group starts taking taps again (the app's
  `suggestionsActive` turning it on, a later message gone); groups that do so in the same render
  are each said, in the conversation's order. The announcing runs when the messages change and
  when the groups do. The conversation the transcript is first drawn with announces nothing, no
  finished reply either; one that arrives after a first render without messages (loaded
  asynchronously) announces the suggestions taking taps, its last message's unless
  `suggestionsActive` says otherwise, and no finished reply. What the group, the transcript and the
  box share (when two sets of suggestions are the same, the words "Which car: 3 suggestions", and
  the focus handed on) is `suggestion-groups.ts`.
- **The message box's suggestions are the same group above its text.** `suggestions` show at the top
  of the box's card, inside its edge, above the pictures and the text, so the glow runs round them
  and the box as one, and the box keeps its geometry; the group lays itself out
  (`suggestionsLayout`, `suggestionsSize`), under a heading in the muted small type of a hint when
  `suggestionsLabel` gives one. The heading names the group and is hidden from assistive
  technology, so it is said once. The rules are the transcript's, with no message to hang them on:
  one answer unless `suggestionsStay`; the chosen one kept by its place while the app gives the
  same array, and forgotten when it gives another (the same labels included: a new array is a new
  question) or `suggestionsStay` changes (a `linkedSignal` on both). Identity rather than labels,
  since an app asking the same question again ("Yes", "No") would otherwise find it answered, and
  clearing first does not help when it clears and asks in one handler: the input sees only the
  last value. The same array given again (a constant) keeps its choice; to ask again, an app gives
  a new array (`[...questions]`). `suggestionsDisabled`, and the box's `disabled`, stop taps. While
  the board works they keep taking taps, since a tap's effect is the app's and need not be a
  question; an app that sends them as questions clears or disables them. The keyboard's focus goes
  on as in the transcript, to the text in the usual box (to a picture's Remove when the draft has
  pictures, as Tab goes; to Picture when the box is disabled), also when the app clears the
  suggestions in answer to the tap. Suggestions are announced in the box's own live region, named
  by the heading when there is one, when they come taking taps (a new array) and when they start
  taking taps again (`disabled` or `suggestionsDisabled` turned off), as the transcript's are; not
  those it is first drawn with.
- **The message box's glow** is two gradients behind its card that show on its 2px edge, their
  angle a registered custom property (`--neat-glow-angle`, in `chat/src/lib/glow.css`, which the kit
  stylesheet imports, since an encapsulated sheet must not register a global), its pace
  `--neat-glow-turn` (`glowTurnMs`). The four glows are the mockup GenAI Studio chose them from,
  in CSS alone, keyed on the host's `data-glow` and `data-activity`: the comet (`--neat-series-2`,
  `--primary` and `--neat-glow-head`, white in both schemes) turns every 1.6 s while `waiting` and
  once per `glowTurnMs` × 0.6 while `streaming`; the ring (a conic gradient of the series colors,
  its copy blurred into a halo), the aurora (the series colors along the edge, their blurred light
  below the box drifting) and the sheen (the series colors along the edge, a band of light crossing
  the card) breathe while `waiting` and turn, drift or sweep once per `glowTurnMs` while
  `streaming`. The steady comet is no gradient: the comet's colors as 24 dashes along the edge
  (`glow/steady-comet.ts`: SVG rects in the template, `pathLength` 1000, one dash offset they
  inherit, run by the Web Animations API in a linear lap at 600 px/s), a sharp copy and a blurred
  one, so its head and its tail keep one speed and one length in pixels all the way round, from
  the question to the end of the reply; a turning gradient's tail stretched near the corners. The
  box shows its text area's focus by its edge in `--ring`, as a text field's border.
- **Motion** (the spec's "Motion"; every variant has a still fallback):
  - **The pieces.** While a `motion` is set and the text streams, `neat-markdown` learns which
    characters of the shown prose each write adds (`motion/arrivals.ts`, a `TextArrivals` over the
    live blocks, so its cost is bounded by them) and renders them as pieces, template spans that
    carry their arrival (`span.piece[data-token][data-from]`, `motion/shown.ts`); code blocks,
    tables and inline code grow plainly. A piece moves for its motion's `--neat-motion-ms` and then
    settles into plain text. A text that is no continuation of the one before shows whole and
    plain, and a motion changed while the text streams moves only what comes after the change; a
    reply the transcript first sees mid-stream shows whole.
  - **Four motions are CSS** keyed on the host's `data-motion`: plain (the thin caret), focus,
    token flash and drop-in (a word's letters one after another). **Three have an engine** (`motion/engine.ts`),
    made after a render while the text streams and destroyed when the motion changes, or once the
    text has stopped streaming and nothing of it moves, its layer (canvas or cloud) going with it,
    so a finished reply keeps no engine; outside change detection on the kit's frame clock
    (`ɵFrameClock`), with no frames while the page is hidden or nothing moves, and nothing for text
    that came while it was hidden. A text written anew starts the pieces' count again, and an
    engine then drops what still moves of the old text (particles, flights): decrypt (glyph
    noise that resolves from the start, with a tail of noise to the end of the next line, the text
    under the noise only visually hidden, so assistive technology reads it), reverse
    explosion (a canvas band over the newest line, its particles in typed arrays, sized from a
    `ResizeObserver` at the device pixel ratio) and word cloud (`cloudWords` common words
    orbiting inside a box, one flying into place with each piece). The cloud's box is the app's
    (`cloudBox`, a `NeatCloudBox`: `width` in pixels or `'full'`, `height`, and the offsets `x`
    and `y` of its center from where the newest piece starts and the bottom of its line;
    `NEAT_CLOUD_BOX`, 240 by 64 at 30 and 26, is the extent the cloud had before the box). The box
    as a whole stays 30 px inside the reply's sides (a wider one is cut to fit, and `'full'` spans
    the reply and stands still sideways, `x` ignored), steps down with the newest line (no clamp
    at the bottom: the room below is reserved) and is read once per piece; a negative size counts
    as 0 and one that is no number is the default's. A word orbits inside it on an ellipse of its
    own share of the box's half sizes (26/70 to 1, the old orbits' proportions), its 4 px wobble
    taken off the height, so none leaves it. An engine writes only text,
    attributes and inline `transform`, `opacity` and `font-size`, into elements the template
    rendered empty for it. Reverse explosion and word cloud keep 4.5rem of room below the text
    while it streams, easing away over 0.4 s once it ends; the word cloud's room grows to the
    box's reach below the line (`y` plus half its height, as `--neat-cloud-room`), so a tall box
    does not make the page jump when it appears.
  - **The orb and clock** (`neat-chat-orb`, internal) replace a waiting reply's "…": an orb in the
    series colors that turns once a second, and the seconds to the first word, written once a
    frame outside change detection.
  - **The picture motions** (`picture-reading.ts`, internal): from the moment a reply is first seen
    waiting until soon after its first word, each picture of its question has a reading laid over
    it in its frame (square tiles of whole pixels, about 140 to a picture, the edge cutting the
    last ones; coming into focus, a beam and patches, or a viewfinder; one frame loop outside
    change detection). The frame is the picture's own size, so a reading covers the picture alone.
    The real wait is not known, so the reading sweeps in rounds at the mockup's rate (all tiles in
    1.3 s, a rest, again), and finishes in 0.3 s after the first word (`reading-pace.ts`); then it
    fades out and the plain picture shows. The viewfinder's label, the region's top left in the
    picture's own pixels, is a child of its brackets and moves with them. With `pictureFlight`,
    9 px patches of the picture fly into the reply's orb in any picture motion. Each picture has
    Expand, which shows it whole over the transcript, not the window: the picture's frame is a
    `NeatExpand` whose `region` is the transcript's own element (the host is moved into the top
    layer over its box and follows it). The picture fills the frame on the page's background, its
    proportions kept; its button is the kit's Expand button (`ɵNeatExpandButton`, "Expand
    <picture's name>"), which becomes Close while expanded and keeps the focus, and Escape closes
    too, the focus going back to the button. The log is not inert: `NeatExpand` keeps Tab inside
    and moves a focus that lands on a covered control into the frame. The picture's reading is
    left out while it is expanded (its frames stop) and starts again on closing, and a picture whose
    message goes (a new chat) closes with it, the focus going to the log.
  - **Before the first message** the log shows the kit's `no-messages` icon, large and muted, over
    `emptyTitle` and the app's `emptyHint`.
  - **Under reduced motion** no piece, engine or reading is made: the text is plain, the pictures
    stay as they are, the orb stands still while its clock counts, and each glow shows its colors
    still at its waiting opacity. CSS animates only inside
    `@media (prefers-reduced-motion: no-preference)`, and code checks `ɵreducedMotion()` first.
- **Voice** (`chat/src/lib/voice/`): the microphone is `MicRecorder`, a unit with no Angular (its
  browser APIs given as `MicDeps`, faked in `media.testing.ts`): it makes the AudioContext before
  it asks, so the press's user activation lets it run, records with MediaRecorder (Opus in WebM
  first), reads the level as the RMS of an analyzer's window from -50 to 0 dBFS, and on every end
  stops every track and closes the context, so the browser's indicator goes off. A stop while the
  browser still asks records nothing; a track that ends (unplugged) cancels as "No microphone".
  `neat-push-to-talk` holds or taps by one rule (a release later than 300 ms after the press ends
  a hold), names itself by its state and says a problem in place (`media-problem.ts`, the camera's
  words beside the microphone's). The camera dialog (`camera/`, internal) asks for 1280 × 720,
  shows the preview unmirrored (`aria-busy` until its first frame, which Take waits for), takes the frame as a JPEG and stops the camera however it closes.
  **The listening motions** are engines outside change detection on the shared frame loop
  (`ɵFrameLoop`), made while recording and dropped once nothing moves (`listening.ts`): in the
  message box, a ring round push-to-talk's button that swells with the level (`ring.ts`) and a
  waveform on a canvas over the text area, which goes see-through but keeps its size and its place
  in the accessibility tree and stays collapsed while `transcribing`; and the radial (a canvas of
  56 bars round the button, folding in on release). Canvases are sized by `SizedCanvas` (a
  `ResizeObserver` at the device pixel ratio). Under reduced motion none moves: push-to-talk says
  "Recording 3 s" beside its button. **A heard question** always arrives deciphered (`heard.ts`,
  internal): its letters come out of glyphs, two more every 30 ms with ten glyphs ahead of them, the
  bubble its whole size from the first frame; under reduced motion it shows plain.
- **Speaking** (`markdown/src/lib/speech/`): a sentence's range is in the reply's Markdown source,
  so it stays put while the text grows and a block before it resolves. `neatSpeakable` and the
  highlights read the text through one map (`readable.ts`): the shown prose and inline code, each
  character with its source offset; the DOM walk (`readable-dom.ts`) reads the same text from the
  rendered nodes, leaving out code blocks, tables, everything `aria-hidden` and what the template
  marks `data-unread` (a picture's alternative text, the checkbox glyphs, raw HTML). The speaking
  motions are drawn with the CSS Custom Highlight API (`highlights.ts`, two highlights shared by
  every instance, each adding and removing only its own ranges: the sentence on `--neat-speech-tint`
  and the reply after it muted), styled by `speech.css` in the kit stylesheet, since a
  `::highlight()` names the document's registry: no element changes, so nothing reflows. The
  equalizer stands in a 1.5rem gutter at the reply's inline end, kept with or without speech,
  beside the sentence's first line. The transcript's waveform motion
  adds a strip under the reply (`speech-strip.ts`, a canvas of 90 peaks and a playhead, its peaks
  and colors read once per speech), growing in and out over 0.2 s. Frames run while a sentence is
  said and the page is visible; back in view the highlight is where the clock says.
- **The helpers** carry no Angular but a signal or two: `neatStreamPost` reads the answer's own body
  reader, so aborting it reaches the connection at once, and ends quietly when its signal aborts;
  `NeatEventStream` stays disconnected where there is no `EventSource` (a page rendered on a
  server).

## How the kit is built on Spartan

The components come from Spartan UI: `@spartan-ng/brain` (headless primitives, an npm dependency)
and helm (Spartan's styled layer, generated into the repo). Apps see neither.

- **A new part starts from Spartan.** Before building one, look in both of Spartan's catalogs at
  the kit's pinned version: brain's primitives (the folders of `@spartan-ng/brain`) and helm's
  components (the folders under `src/generators/ui/libs` of `@spartan-ng/cli` at that version,
  the generator `helm:add` runs). Where one fits, build on it: brain for the behavior, helm's
  classes for the look, vendored with `helm:add` and wrapped as below, then moved toward the kit's
  look through the theme's tokens and the wrapper's table. Helm counts where brain has nothing:
  many helm components (`alert`, `badge`, `kbd`, `separator`, `table`) are classes only, which
  is all such a part needs, so "brain has none" is a reason only when helm has none either. Why:
  Spartan's recipe gives every part the same proportions, spacing, states and focus rings, so
  parts built on it read as one set; a part drawn from scratch drifts from them however carefully
  it is made. Escape hatch: a part of the kit's own, or one that sets Spartan's behavior or look
  aside, says why where the part is described (here, or in its source's header): what Spartan's
  version lacks or gets wrong for the kit. Some parts predate this rule and have no such reason;
  they are being reviewed one by one, so do not take them as precedent.
- **Public API is `neat-*` only**: components, directives and kit types. Why: no library API
  reaching apps is what keeps a later library swap a kit-only change. Never export brain or helm
  symbols, or re-export a third-party component.
- **Vendored helm lives in `projects/neat-ui/src/lib/ui/`: internal, never exported, never
  hand-edited.** Why: it stays exactly as generated, so an update is a regeneration and a reviewed
  diff, not a three-way merge. It enters only through `npm run helm:add -- <name>` (generate, then
  `tools/adopt-helm.mjs`). To update, bump `@spartan-ng/brain` (exact version; `helm:add` runs the
  Spartan CLI of the same version), delete `lib/ui/<name>`, re-add it and review the diff.
  `npm run check:dist` fails a build that still imports the helm alias. A helm component that
  binds a dynamic icon name (`<ng-icon [name]="…">`, as `spinner` and `code-block` do) fails
  adoption on purpose, since the tool maps only static names: when the first one is needed, extend
  `tools/adopt-helm.mjs` to map the glyphs the binding can take (with a test in
  `tools/adopt-helm.test.mjs`), so it still enters as a regeneration; never patch it by hand.
  A helm folder no kit file imports, which drift specs read only as text, is left out of the kit
  stylesheet's scan (`@source not` in `neat-ui.tailwind.css`): the kit's own tables hold the
  classes it copied, and scanning the folder compiled helm's unused classes into every app's
  stylesheet. `tools/stylesheet-sources.test.mjs` holds that list to the imports, so a folder
  added for a drift spec goes on it and one a kit file starts to import comes off it.
- **A `neat-*` wrapper is the brain primitive as host directive plus helm's style constants as
  data**, with one table mapping kit vocabulary to Spartan's (see `lib/button/button.ts`). Never put
  a helm directive behind a public host directive: Angular cannot re-expose inputs of a host
  directive's own host directives (NG2017) and requires every host directive of a public directive
  to be exported (NG3001). Bind the classes with Angular's `[class]` host binding, not helm's
  `classes()`, which rewrites `className` and can drop an app's `[class.x]` binding. Where helm
  keeps its classes inline rather than as constants, the wrapper copies them verbatim into a
  table labeled with the helm file, and its spec reads that file as text
  (`import src from '…/hlm-x.ts?source' with { loader: 'text' }`) and checks each copied string is
  still there, so a helm update that changes them fails until the wrapper is reviewed.
  `NeatDialog` follows the same pattern as `NeatConfirm` (brain's dialog service, helm's dialog
  classes copied into a table behind a drift spec). Brain reads "may this close" once, when the
  dialog opens, so `NeatDialog` opens it with closing switched off and closes it on Escape and the
  backdrop itself while `NeatDialogRef.dismissible()`, which `setDismissible` changes at any time.
  Both modals stop a handled Escape at the dialog (the CDK's `keydownEvents`, then
  `stopPropagation`), so `document` and `window` shortcuts never see it behind a modal.
  The toast is not helm's `sonner`: that is Spartan's stacked, swiped, hover-expanded toaster
  (about 100 kB of brain source, no third-party library), and none of its model is needed by what
  the kit's toasts do (a column of at most three, fixed lifetimes, progress that updates). The
  toast host lands in every app's main bundle, so the kit's own, a small component on the CDK
  overlay, is the cheaper fit.
  `NeatSelect` and `NeatProgress` use brain's directives in their own template instead of as host
  directives, each for a stated reason:
  - Brain's select finds its options by content query, which only sees what is written inside its
    element in the template that uses it; options rendered by a wrapper's own template are not
    content of the wrapper's host element. `NeatSelect` also handles Escape itself before the CDK's
    overlay dispatcher can: an open list closes and the key stops there, so a dialog around the
    select stays open.
  - Brain's progress throws for a value outside its range, so the kit's own input, held to the
    range, feeds it.

  `NeatDropZone` hosts no brain primitive because brain has none for files: it is a native `button`
  plus a hidden file input, with its own drag handling, over the kit's tokens.

  `NeatCollapsible` hosts brain's collapsible (its `open` is brain's `expanded` under the kit's
  name), with brain's trigger and content directives in its template. Brain only makes closed
  content `inert`, so the kit hides it (`data-closed:hidden`, the one class helm's collapsible
  has, stated by the kit through the preset's variant, so no helm is vendored for it), and when it
  closes with the focus inside, it moves the focus to its trigger before the content turns inert,
  which would drop the focus to the page. Its `headingLevel` puts the trigger in a heading, for
  sections that are part of an outline (the disclosure pattern's button inside a heading).
  Elements marked `neatCollapsibleEnd` sit at the end of the trigger's row, outside the button and
  its heading, for the section's own controls (the docs' file choice and Copy over an example's
  code): a control inside the trigger would be a button in a button. The row wraps, so they drop
  to a line of their own before they take the room of the label and summary (the trigger's width is
  both in full, so a long summary wraps them before it truncates), and a close that removes the
  one with the focus (shown only while open) puts the focus on the trigger, as for the content.
  `NeatCallout` is helm's alert (classes only, brain has none) in the kit's tones: a bordered
  card with the icon in a column of its own beside the heading and text. Helm's `hlmAlert` sets
  `role="alert"`, so the kit copies its classes into a table behind a drift spec instead and keeps
  the role the app's. The icon is a column of the host's grid and the content (heading, body,
  actions) is one element in the next column, so helm's own icon selectors lay it out. Its
  heading is a real heading (`role="heading"`, `headingLevel`, 3 by default), and with `region`
  (a landmark, which needs a heading to be named and takes no role without one) or `announce` (a
  live role) the callout is labeled by it; the role and the label are the callout's, so an app's
  notice never builds its own around it. Each tone but neutral is a tint (`--neat-tint-<tone>`,
  the select list's row tint), a border (`--neat-callout-border-<tone>`, the tone mixed toward
  `--border`) and the tone's text color, which the heading, the icon and the body take (warning's
  is `--neat-warning-text`, since its own color is a fill); the theme spec holds that text to 4.5:1
  on the tint in both schemes. Neutral is helm's default: the card's fill, `--border` and the
  card's text, its body muted. `plainText` sets the body in `--foreground`, the heading and icon
  keeping the tone: a short notice reads well in the tone's color, a paragraph does not. The tints
  are opaque mixes over `--background`, so on a raised surface (a dialog, a popover) a tinted
  callout is the page's color mixed, not the surface's.

  `NeatBadge` and `NeatBadgeButton` are helm's badge, which is classes only (brain has none), drawn
  from `ɵbadgeClasses` in the primary (`lib/badge/badge-classes.ts`): helm's base, copied because
  helm keeps it inline, with a drift spec that holds the badge to helm's base both ways, and the
  tones in place of helm's variants, whose `secondary` is the card's own color in dark and
  vanishes on a card. The kit changes the base in four places, each for a failure seen in Chrome
  or the spec: it is `inline-block` while it holds no icon, since helm's `inline-flex` cannot end
  its text in an ellipsis and its `justify-center` cut the start of a text too long for its
  column (`max-w-full truncate` keeps it within what holds it); its line fills the box inside the
  border (`py-0 leading-4.5`) and it is `align-middle`, so the text sits centered as in the flex
  row; it may shrink (`shrink` for helm's `shrink-0`), so in a crowded row it cuts its text as the
  status chip did rather than run past the row, while the badge button keeps `shrink-0`, so a
  control's name is never cut; and the button's focus ring is full `--ring` where helm's is half
  of it, below 3:1. An icon in a badge is the app's `neat-icon` at `[size]="12"`, helm's
  `--spacing(3)`, before the words.

  `NeatLevelMeter` hosts no brain primitive (brain has none); it is the kit's own bar of 28
  segments over -50…0 dBFS, lit in the theme's status colors (`--success`, `--warning`,
  `--destructive`) and dark in `--border` (`--muted` would vanish on a dark card, whose fill it
  is). Its `sample` is a function, not a value: the meter calls it once per animation frame while
  it is set and the meter is rendered, and writes each segment's fill straight to the DOM,
  outside change detection (the per-frame rule below), so a level the app polls and a Web Audio
  analyzer both feed it without a signal write per frame. It calls the function on its own, so an
  app passes an arrow-function property, never a method, which returns null rather than throw
  when its source is gone (a throw repeats every frame). A rendered meter samples even when
  hidden, so an app renders it only while there is a level (`@if`). It is `aria-hidden`; the app
  says the state in text.

  `NeatSelectList` and `NeatFileBrowser` own their behavior too. Brain has no listbox on its own
  (its select's list lives in a popover, and `command` is a palette), so the list owns its roles
  and keys as `NeatSegmented` does: a `listbox` that holds the focus and names the selected row in
  `aria-activedescendant`, with selection following focus. Its checked mode (`checkable`) is the
  WAI-ARIA multi-select listbox: the listbox is `aria-multiselectable`, a checked row is
  `aria-selected`, Space checks the row the keyboard is on, and the selected row becomes that row
  only (drawn by `data-active`, not by `aria-selected`). Its box is drawn from the theme's tokens,
  not brain's checkbox (a thousand-file folder would be a thousand brain components), and is
  `aria-hidden` and no tab stop, since the row says whether it is checked. `checkBlocked` gives
  the reason a row's box cannot change now (a cap): the box is dimmed and Space and a click on it
  do nothing, while the row still takes the keys, a click and Enter. Its option keeps
  `aria-selected` and is `aria-disabled`: selecting is checking here, so an enabled option would
  promise a check that Space silently refuses, and `aria-disabled` blocks no events while the row
  stays the active descendant. The reason describes it (`aria-describedby` to a `hidden` element
  in the row, so it is not part of the row's name) and is the box's tooltip; any reason but null
  blocks. The pointer has a file manager's gestures in checked mode, each checking only rows the
  box could: a click on the selected row toggles its box (a row with no box, or a blocked one, is
  activated instead, so a folder still opens), Ctrl or Cmd-click toggles and selects without
  activating, Shift-click checks the rows from the anchor (the row last clicked or toggled, else
  the selected row) to the clicked one and selects it, and Ctrl or Cmd+A checks every row. They
  only ever check: a row with no box or a blocked one is skipped and nothing is unchecked. The
  blocks are those of the moment the gesture starts, so an app whose cap is its `checkBlocked`
  must clamp `checked` too. `activateOn="double-click"` (type `NeatActivateOn`) makes a click only
  select and a double click tell `activated`, as a file manager opens a folder; Enter tells it in
  both. A second, separate click on the
  selected checkable row checks it in both modes (so a file in the browser's manage mode checks on a
  second click); the second click of a double click (`event.detail >= 2`) never does, so a double
  click on a row not yet selected only selects and activates it. A double click on the already
  selected checkable row toggles it once, with its first click. The box, Space and Ctrl-click also
  check. The second
  press of any double click on a row is kept from selecting the row's text. The list reveals the
  selected row by scrolling its own area only (never `scrollIntoView`, which also scrolls the page
  and every other ancestor, even from below the fold). The file browser needs nothing more: a Ctrl
  or Shift-click on a folder highlights it and opens nothing.
  A column's `hideBelow` is judged against the list's own width, which a ResizeObserver
  watches only while some column has one. The header line, the listbox and each row are lines of one
  grid (each spans every track on `grid-cols-subgrid`), so a content-sized column
  (`width="max-content"`) fits the widest of its heading and its cells, and `align="end"` puts both
  at the column's end. The header sits inside the scrolling area, sticky at its top and filled with
  `--neat-surface`; the area's top scroll padding is the header's height, so a row scrolled into
  view stops below it. The focus ring is the outline of a pseudo-element over the area, since the
  sticky header paints over an outline of the area itself. `groups` (with `groupOf`) puts the rows
  under headings, each group a `role="group"` named by its heading and, like its heading, a line of
  the grid. A heading is a `--muted` band from edge to edge of the area (the rows' negative
  margins), its text on the cells' inset. In dark, `--muted` is the card, dialog and popover surface
  itself, so the band shows only on the page there (in light it shows on every surface); the
  heading's type still sets it apart. The keys move over the rows as shown, which a row's
  `data-index` numbers, never onto a heading, and a group's first row brings its heading into view
  with it, as the last row does the empty groups after it. An item of a group the app did not list,
  or a group listed twice, throws in dev mode; in production the item shows after the groups under
  no heading, set off from the last group by a rule (an empty strip between two border lines, not a
  band, which would run into a muted last heading), and the first listing stands: never a row
  dropped or shown twice, since a silently missing row (a device) is the worse failure. A row's
  `rowTone` tints it with the tone its badge has (theme tokens `--neat-tint-<tone>` and, for
  hover and selection, `--neat-tint-<tone>-accent`); each row takes exactly one set of fills, so no
  class has to outweigh another, and the tints are opaque mixes over `--background`, so a toned list
  sits on the page, not on a card. The file browser reuses the list for its rows, since a folder row
  is a row that Enter or a double click also opens (`activated`, with `activateOn="double-click"`;
  a single click only highlights a folder, and a chevron button, no tab stop, ends a folder row for
  a pointer's single-click open), and its `manage` mode is the list's
  checked mode (a file's path is its key); what differs is the browser's, not the list's: an arrow
  key onto a folder highlights it without changing `selected` (which is a file's path), and
  Backspace, which the list has no use for, is handled on the list's host. A checked list adds no
  hint of its own: the multi-selectable listbox says what checking is. A node's `tag` is a neutral
  `neat-badge`, the kit's one look for a fact beside a value, and an `unavailable` node is
  grayed but usable (so not `disabled`, which in the kit means "cannot be used"). The browser says
  nothing of its own that an app cannot replace (`labels`), and its tree helpers are the helpers of
  the media browser it was extracted from (`file-tree.ts`, not exported). `filter` is a model so
  that an app can show a note about its folder (how many files it left out) only while no filter is
  active; the kit never hides a file itself.

  A listbox's options have presentational children, so a button in a row is not strictly valid
  ARIA. The compromise is deliberate and holds only as long as the row's controls are pointer
  conveniences: a cell button that is a tab stop needs an `aria-label` naming its row; if every
  row's controls must be keyboard-reachable on their own, the list should become a grid.

  Three wrappers own their behavior instead of hosting a brain primitive, each for a stated reason:
  - `NeatSwitch` is a native `button` with `role="switch"`: brain's switch is a component that
    renders its own button, so it cannot be a host directive.
  - `NeatSegmented` owns its radios (roles, roving tabindex, arrow keys): brain's toggle item
    re-writes `aria-pressed` on every change, which contradicts the radio roles.
    It is drawn as an iOS-style switch: a track (`--neat-segmented-track`) with a raised thumb
    (`--neat-segmented-thumb`) that slides under the chosen label, which is semibold in `--primary`,
    and a divider between two unchosen neighbors. The options are equal-width grid columns, so the
    thumb is pure CSS from two custom properties on the group (`--neat-segmented-count` and
    `--neat-segmented-index`), never measured. The control is 32 px tall (28 px segments in a 2 px
    inset), the height of the small buttons, icon buttons and pills beside it in a toolbar. It sizes to its widest label times the count and
    fills at most its container (`max-w-full`): in a narrower one the columns shrink together
    (`auto-cols-fr`) and each label ends in an ellipsis, its accessible name still whole. A flex row
    never squeezes it (`shrink-0`): a crowded row moves or wraps it, or its other items give way, as
    a toolbar's title does. In dark the thumb is only as light as keeps the primary label 4.5:1 on
    it, so it stands about 1.1:1 from the track and a hairline ring (`--neat-segmented-thumb-edge`,
    1.5:1 from the track) outlines it. Each label is stacked with an invisible `aria-hidden`
    semibold copy, so the control does not resize as the choice moves.
  - `NeatPopoverTrigger` owns its ARIA and its click (`NeatPopover` itself hosts brain's popover):
    brain's trigger names the panel in `aria-controls` while it is closed, when no element has
    that id.

  `NeatTabs` renders a panel element for every tab, so each trigger's `aria-controls` names an
  element that exists; only the open tab's holds its template, and the others are empty and
  `hidden`, unless `keepViews` is set: then a tab that has been open keeps its view in its hidden
  panel, for parts with state or motion such as gauges and charts. The tabs opened are tracked by
  `value` whether or not `keepViews` is on, and a tab that leaves the set is forgotten. Brain's ids
  come from the keys alone, so the kit's keys are a count over
  the page's tabs, never a tab's `value`: a value with spaces ("Board 1") would be an invalid id. A
  key stays with its value, not with the tab's place or its `neat-tab`, so a tab that changes places,
  or that an app's poll gives a new object, keeps its ids and its view shown.
  A disabled tab is never open: when `value` names one, the first enabled tab is open, as when it
  names none, and `value` stays the app's. Focus in the tabs, on a tab or in its view, goes to the
  tab that opens, whoever opened it. That is decided once the tabs are drawn, from where the focus
  then is, so what the app focused meanwhile keeps it. An app that
  wants its user to stay on a tab (a device that went away) leaves it enabled and says so inside it.
  The tab list is the kit's own, on CDK's `FocusKeyManager`, not brain's `BrnTabsList`: brain's
  reads the open tab at its first key press only and then keeps a place of its own, so after a click
  or a new `value` the arrow keys went on from the wrong tab. The kit's moves from the tab that has
  the focus.
  The tab list sits in a strip that scrolls sideways (`overflow-x-auto`) when the tabs do not fit
  their container, as in an aside: the tabs neither wrap nor push the page sideways, and the
  strip, not the page, moves to show the open tab.
  Inside a `neat-popover`'s panel, a menu's items are `button[neatPopoverItem]`, full-width rows
  with the text at the start and no gap to the next row, and `hr[neatPopoverDivider]` (a plain `hr`
  with Spartan's separator classes and `role="separator"`, so it sets a menu's groups apart for
  assistive technology) sets groups of rows apart. The panel's padding and gap are one number,
  `--neat-popover-inset`, which the rows reach back across to the panel's edges (a negative
  inline margin, the same inset as padding), so the hover fill is a band edge to edge and the
  number is stated once. A row is a plain button, not a `neatButton`: its look is the item's, and
  a button's classes would compete with it. Hover and keyboard focus fill it with `--accent`
  (focus adds the `--ring` inside the row); a disabled row is `--muted-foreground` with no fill
  and, being a disabled button, no tab stop. The panel puts focus on its first _enabled_ control
  and carries Tab from its first and last enabled ones, because CDK's `isTabbable` counts a
  disabled button. An app has no stylesheet of its own to say any of this, and the look is the
  kit's.

- **Customize in this order: theme tokens, then wrapper inputs and classes, never helm.** Tokens
  come from `lib/theme/*.ts`; `npm run theme:emit` regenerates `tokens.generated.css`, and the theme
  spec checks the contrast of every text pair it emits. A wrapper overrides a helm class only where
  its spec shows a failure (the button's hover states are the example), with the reason in a comment.
- **Class strings are literals**, never built at runtime. Why: Tailwind finds the classes the kit
  stylesheet needs by reading the kit's sources; a computed class name is silently missing.
- **Apps need no Tailwind.** The kit ships its compiled stylesheet (`styles/neat-ui.css`), which
  contains exactly the utilities the kit's sources use; utility classes in app templates are not
  part of the kit's API.
- **The favicon is the kit's.** The package ships `assets/favicon.svg`, the SiMa.ai mark as the
  shell's logo draws it, without the ™ (the logo's spec holds the two to the same shapes), and an
  app copies it in its build's assets and links it in its `index.html` (Getting started's fourth
  step); `npm run check:dist` fails a package without it. Why: the browser tab is part of the look
  every app shares, and Angular's own icon stayed in every app while each was left to replace it.
- **Long-form text is styled by the kit stylesheet, under `neatProse`.** `lib/prose/prose.css` is a
  stylesheet of the kit's own that the compiled stylesheet imports, not a component's: the text it
  styles is the app's (another template's, or `[innerHTML]`), which encapsulated styles cannot
  reach, and a directive has no styles. Its rules sit in the `components` layer under `:where()`,
  below the kit's utilities and every unlayered style. They reach only the prose's flow: the host,
  its quotes, the items of its lists and of the lists inside them, and the links, code and keys in
  their text. So a kit part placed in it keeps its own look, and nothing outside a `neatProse`
  host changes. Its `h1` to `h4`, paragraphs, bulleted lists, quotes and inline code are Spartan's
  typography: the classes of helm's `hlmH1` to `hlmH4`, `hlmP`, `hlmUl`, `hlmBlockquote` and
  `hlmCode` as `@apply` rules (the headings less helm's `scroll-m-20`, as the directives, since
  `neat-page` owns where a fragment link stops), the same classes the typography directives bind,
  so prose and a page set element by element show no seam; the spec reads the vendored files and
  holds each rule to them. Helm states the space between blocks on each element (a paragraph unless
  first, a quote, a list above and below); prose states it once, as its flow's 1.5rem gap before
  every block but the first, so a container's edges stay free (a chat bubble, a card). Spartan has
  no `h5`, `h6`, numbered list, list item, link or table, so those keep the kit's rules, and blocks
  inside a list item stay `--neat-space-3` apart. Inline code and a key have one look each, the
  utilities `neat-code` (Spartan's inline code, wrapping anywhere) and `neat-key` there, which
  `NeatCode` and `NeatShortcut` put on their elements and prose applies to a plain `code` and `kbd`;
  keys stay the kit's, Spartan's typography having none. A link takes no color of its own, so it
  holds its text's contrast on any surface (a callout's tint, a dialog), and its underline sets it
  apart (WCAG 1.4.1). The spec tests which elements each rule reaches. `neat-markdown` keeps
  `neatProse` on its host rather than typography directives on its elements: Spartan has none
  for `h5`, `h6`, `ol`, `li`, links or tables, so a reply would be half directives and half prose
  with the same look either way. Escape hatch: what the flow does not cover is a change to
  prose.css and its spec, never an app's own prose styles; a table is `neatTable`'s.
- **A button that waits without losing the focus is `aria-disabled`, not `disabled`.** `NeatButton`
  dims `[attr.aria-disabled]="true"` as helm dims a disabled button, with a not-allowed cursor,
  while the button stays focusable and keeps its pointer events, so a tooltip saying why it waits
  still opens on hover; a `disabled` button drops the focus, which a dialog's focus trap then
  cannot take back. The kit only styles it: a click, Enter and Space all still fire `click`, so
  the handler ignores presses while it waits.
- **`NeatButton` has seven variants: `primary`, `secondary`, `outlined`, `text`, `danger`,
  `danger-text` and `success`.** `success` is a solid `--success` fill under `--success-foreground`
  for the action that starts something (Start recording), hovering to 90% of the fill and focusing
  with the ring color as `primary` does. `danger` is its counterpart, a solid `--destructive` fill
  under `--destructive-foreground` for the action that stops or discards (Stop recording), hovering
  to 90% and focusing with its red ring; the quiet red, for a destructive action among text
  buttons, is `danger-text`. `button.spec` holds the text of both to 4.5:1 at rest and on hover in
  both schemes. Each variant's contrast is pinned there, so a new one is added to the spec's
  variant list first.
- **The kit's icons are outlines, except `play`, `pause` and `stop`, which are filled.** Why: media
  controls are solid by convention, and a filled glyph reads at the sizes a transport is drawn at.
  `lib/icon/icon-registry.ts` makes them through `filled(...)` (`fill: currentColor` on each shape);
  no other glyph is filled, so do not use it to emphasize one. `spinner` is the one glyph that
  moves: `icon.css` turns it once a second, and only for a user who has not asked for reduced
  motion (otherwise it is a still glyph), so an app's busy control never animates it itself and
  says that it waits in text or state (`aria-busy`), since the icon is decorative.
- **An icon takes a name of the kit's set first; a glyph from `@sima-palette/ui/lucide` only where
  no name fits; Lucide is never imported from its own package, nor `@lucide/angular`.** Why: the
  names say what an icon means and are swapped in one place (`icon-registry.ts`), and every app
  importing the library itself would make the kit's choice of it a promise to every app. A glyph
  from the `lucide` entry is the escape hatch (`<neat-icon [name]="Rocket" />` with
  `import { Rocket } from '@sima-palette/ui/lucide'`): `NeatIconGlyph`, a drawing, which has no
  `data-icon` and so no spinner turn, and which only the glyphs an app imports bundle (the
  entry is side-effect free). The rail takes the same: a page's `icon` (`NeatNavItem.icon`) is a
  name or a glyph, and an app's rail item holds a `neat-icon` of either; `home` is the name for an
  app's start page. If a glyph is wanted in more than one place, or means something in
  the app, add a name to the registry instead. The entry's `export *` is the one place the kit
  re-exports a package whole: the docs show it as one part named `lucide`, not one per glyph.
  The showcase's icon finder (Theme › Icon finder, `pages/icon-finder/`) lists both, the kit's
  names first, found by name or by Lucide's tags, each with its usage and, for a glyph a kit name
  draws, that name to take instead. Which glyph a name draws is internal: `docs:emit` reads it from
  `icon-registry.ts` into `docs/generated/icon-glyphs.ts` rather than the kit exporting it. The
  tags come from `lucide-static` (ISC, pinned to `lucide`'s version), the showcase's one dev
  dependency of its own: ESLint (`SHOWCASE_ONLY` in the root `eslint.config.js`) fails an import
  of it outside `projects/showcase/`, and `npm run check:dist` fails a package that names it.
- **A toggle button binds `pressed`, never `aria-pressed`.** `NeatButton` owns the attribute (a
  host binding that is absent while `pressed` is undefined) and gives the pressed look with it, so
  an `[attr.aria-pressed]` on a `neatButton` is overwritten. The look is the inverse of the page
  (`foreground` fill, `background` text) and is 3:1 from the surface in both themes and from the
  resting fill of every variant but `primary`, `success` and `danger`, whose solid fills leave no
  room: put toggles on the others. A name that stays the same while the state changes is a
  toggle's; a button whose label changes with the state is not one, so leave `pressed` unset.
  Pressed and `disabled` (a choice kept once it can no longer change, a selected place whose pin
  is hidden) is dimmed to 75%, not helm's 50%: it still reads as disabled, stands out from the
  half-dimmed buttons beside it, and keeps its text at 4.5:1 (helm's 50% brought it to 3.7:1 in
  light). In forced colors, where the browser replaces the theme's fills, the pressed look is the
  system's `Highlight` and `HighlightText`, hovered too: the look's `hover:` classes outrank a
  plain `forced-colors:` one, so the hover has its own.
- **A button whose label may be long binds `wrap`; a picture above its caption binds `stacked`.
  No part overrides a `neatButton`'s geometry in its own stylesheet.** Helm's button is one line at
  a fixed height (`whitespace-nowrap`, `h-*`), a centered row with padding. `wrap` makes the size's
  height its least one (`min-h-*`, stated per size beside it in `SIZES`), wraps the label even
  inside a long word, starts it at the inline start and caps the button at its container's width;
  it does nothing with `iconOnly`. `stacked` lays the content out as a column, edge to edge (no
  padding, no gap, `overflow-hidden` so the rounded corners clip a picture), and the content's own
  elements set their spacing; it too does nothing with `iconOnly`. Why inputs: a label an app or a
  model writes has no known length (suggestions), and a part that restyled the button's box in
  its own stylesheet would bypass the tokens and the sizes, and break with the next helm update.
- **`NeatSlider` takes `describedBy`, an element id, for notes about the slider; it lands on the
  thumb, with `aria-disabled` mirrored there.** Why: brain puts `aria-disabled` on the root and
  assistive technology moves focus to the thumb, so a description or a disabled state on the root
  is never announced.
- **Tooltips never open on touch** (brain's design: a tap would also trigger the control). A tooltip
  repeats the control's accessible name; never put information only in a tooltip. `neatTooltip`
  takes a string only: its type shows brain's `TemplateRef` too (the host-directive alias keeps the
  primitive's input type), but templates are not part of the kit's API.

## Rules

**Reuse what the kit offers.**
Why: each component carries the theme, accessibility and behavior decisions already made. A
re-implementation drifts from them and from every other app.
Escape hatch: if nothing fits, go to the next rule.

**If nothing fits, stop and propose a kit change instead of working around it.**
A kit change is a new component or a new input on an existing one. Why: a workaround in one app is
invisible to the others and hardens into a divergent fork; a kit change is reviewed once and
benefits every app. Escape hatch: write the proposal (what you need, why existing components fall
short, the API you would like) and raise it with the maintainer before building; do not ship the
workaround in the meantime.

**Style only through theme tokens and component inputs.**
Why: tokens are what make light/dark and later rebranding work. Overrides (deep selectors,
`!important`, hard-coded sizes or colors) silently break in one theme or after a Spartan update.
The kit's own `expand.css` is the one place the kit uses `!important`, for an expanded host's
geometry, which is not the app's to size (see `NeatExpand` above).
The tokens are the theme's colors (Spartan's variables such as `--primary`, `--muted-foreground`,
`--border`), `--radius`, and a short layout set from Tailwind's scale, defined once in the kit
stylesheet: `--neat-space-2`, `--neat-space-3`, `--neat-space-4`, `--neat-space-6` (0.5, 0.75, 1
and 1.5rem, for gaps and insets), `--neat-text-xs`, `--neat-text-sm`, `--neat-text-base` (0.75,
0.875 and 1rem), `--neat-aside-width` (22rem, the width of a page's aside) and `--neat-surface`
(the fill of the surface a component sits on, for a part that covers what scrolls under it:
`--background`, set to `--popover` by a dialog panel and a popover, and to its fill by an app's own
surface such as a card). Charts draw with `--neat-series-1` to `--neat-series-8` (four hues, blue,
purple, orange and teal, then a darker blue and the lighter purple, orange and blue; Spartan's
`--chart-1` to `--chart-5` alias the first five, for Spartan parts that use them), `--neat-line`
(a single metric's line), `--neat-line-warning` and `--neat-line-danger` (threshold lines), and
`--neat-heat-low` and `--neat-heat-high` (the ends of the heatmap ramp), and a gauge's track
`--neat-gauge-track`. Code takes `--neat-code-keyword`, `-string`, `-comment`, `-constant`, `-type`,
`-function`, `-property` and `-tag`, each held to 4.5:1 on `--muted`, the code block's fill, and on
`--neat-code-mark`, the tint behind a mark. `--neat-speech-tint` is the tint behind the sentence
being read aloud, the primary over `--background` (30 % light, 40 % dark), with `--foreground` held
to 4.5:1 on it. `--neat-question-fill` is the fill behind a question in the transcript, helm's
tinted bubble made from the primary, standing apart from the page and a card with `--foreground`
held to 4.5:1 on it. `--neat-glow-head` is the message box comet's bright head, white in both
schemes. `--neat-picture-dim` is the dim over a picture the viewfinder reads, black at 35 % in both
schemes, as a picture is the same in both. `--neat-live` is the live dot's red, one value in both
schemes since it also sits on video. `--neat-video-surface` is a video tile's own fill where there
is no picture: `--muted` in light, and in dark, where `--muted` is the card's own color and tiles on
a card vanished in it, the neutral badge's gray. Green, amber and red are left out of the series so
that they keep meaning status. Light series 6 to 8 are below 3:1 on white: use them as fills whose
values the legend carries as text. Page insets come from `neat-page` (`padding="page"` by default,
`padding="none"` for full-bleed content such as a video grid), never from a page's own stylesheet.
Escape hatch: if a look cannot be reached through tokens and inputs, that is a kit gap. Treat it as
a proposal under the previous rule, not as a reason to override.

**No color literals outside the theme directories: `projects/neat-ui/src/lib/theme/`, and
`projects/neat-ui/video/src/lib/theme/` for the video overlay palette.**
No hex, `rgb()`, `rgba()`, `hsl()` or `hsla()` anywhere else, in CSS, TypeScript or templates.
Why: the palette is fixed and lives in the theme so both themes stay coherent. Stylelint enforces
this for stylesheets (`npm run lint`). Escape hatch: if you need a color that is not a token, add a
token in the theme directory through a kit change; never inline the value.
The only exception: official brand-asset SVGs (the SiMa.ai logo, and the favicon made from it) keep
their own `fill` attributes.

**A component is the containing block of its own absolutely positioned parts.**
A part positioned `absolute` (a visually hidden label or live region, an overlay, a readout) has a
positioned box of its component around it: the host, or the scrolling box inside the component
that the part scrolls with (the select list's area, the shell's nav). Why: a clipping ancestor
clips only the descendants whose containing block lies inside it, and a page's scroll body
(neat-page's) is not positioned. A part whose containing block falls back to the viewport escapes
every scroll body and, below the fold, makes the whole document scroll. Use `position: relative`
without a z-index, so the box makes no stacking context and a part that hangs out of it (a
readout below its plot) still paints over its neighbors. Escape hatch: a part that must leave its
component (a popover, a tooltip, a toast) goes through the CDK overlay, never through a
positioned ancestor of the app's.

**Component styles live in a `.css` file next to the component, referenced with `styleUrl`.**
Why: Stylelint reads only stylesheets, so a style written inline in the decorator (`styles:`)
escapes the color-literal rules above without anyone noticing. ESLint rejects inline styles
(`component-max-inline-declarations`); the kit's templates may stay inline (an example's may not,
above). Escape hatch: none; a component that needs no styles simply has no stylesheet.

**Pages fill the shell's content area and own at most one scroll context.**
Why: nested scroll containers and hard-coded heights break on other screen sizes and in kiosk mode,
where the shell's size is not yours to know. Do not measure or hard-code the shell's size. The
supported other scroll contexts are the page's aside and its page nav (below). Escape hatch:
if a page needs another independently scrolling region (for example a log pane beside a form), raise
it as a kit change so the layout is a supported component, not an ad hoc one. The shell fills the
viewport, or the bounded box it is placed in (its `max-height` is 100% of the parent, which does
nothing at the root); that is for a demo or an embedded frame, not a way for a page to size the
shell.

**Navigation is the rail and the page nav; tabs are not navigation.**
Pages are the rail's items (`navItems`); a page's sub-pages are its item's `children`; more than a
few sub-pages (about six), groups of them or a level below a sub-page are the page nav
(`nav[neatPageNav]`). Never route-linked tabs: `neat-tabs` is for views inside one page that are
not addresses (a dialog's sections, say). The package README's "Using the kit in an app" states
this rule for apps, and the showcase follows it. Why: an app's coding agent copies what the kit
shows, and two ways to navigate (tabs on some pages, the rail on others) drift into as many as
there are apps; one model also lets the kit keep each level reachable on every screen and to a
screen reader. `NeatPageTabs` and `NeatPageTab` were removed in 0.26.0 for this: a page's
route-linked views are its rail item's `children`, or links in its page nav. Escape hatch: a
level the three do not cover is a change to this rule, raised with the maintainer, never a row of
links an app draws itself.

**The rail is the app's, the top bar is the page's.**
Why: a colleague's review found that page tools running straight into the app's controls (the
board, System Info, the theme) did not read as the page's. `neat-shell` says which is which by
place, so every app reads the same way.

- The rail is Spartan's sidebar layout: a column at the start of the shell, 16rem expanded and
  3rem collapsed (`RailState` remembers the choice in localStorage). It holds the header (the
  logo, the app name and `appDetail`, the short line under it such as a version; collapsed, the
  logo alone; it is not a control), then the navigation with the pages (`navItems`) as helm's menu
  rows, then the footer: a divider, the app's items (elements marked `neatRailEnd`), the kit's
  theme item and last the rail's own control. The navigation scrolls, collapsed and expanded, so a
  long list of pages never pushes the footer out. The tab order is the rail's (pages, the app's
  items, the theme, the rail's control), then the top bar, then the content. Rail items are
  actions whose label says what a click does, never toggles: the theme item is "Dark theme" with
  the moon while light and "Light theme" with the sun while dark. The header is not interactive:
  Spartan's header is a team switcher, and an app has one brand, so it has nothing to switch.
- **The rail's control is the footer's last row on a wide screen.** It is a rail item, "Show
  labels" while the rail is collapsed and "Collapse" while it is expanded (the `rail-expand` and
  `rail-collapse` glyphs), as in 0.45. The rail's edge strip toggles it too on a click, for a
  pointer only: it is `aria-hidden`, has the control's name as its `title`, and is no tab stop,
  since the footer's row is the keyboard's way. Why at the rail's bottom and not in the top bar,
  where Spartan's layout puts its trigger: the top bar is the page's, and a control of the rail
  there read as one of the page's tools; at the bottom it stays where 0.45 had it. The wide top bar
  starts with the page title.
- **On a phone the rail is a drawer.** Below 48rem (`NeatViewport`) there is no rail column. The
  top bar's trigger, "Show navigation" (`aria-haspopup="dialog"`), its first control and the one
  way to the drawer, opens brain's sheet from the left, 18rem, modal and named by the app name,
  holding the header, the pages and the footer as expanded, without the rail's control, since
  there is nothing to collapse. The focus starts on the current page's link, Tab stays inside, and
  Escape (stopped at the drawer, unless a control inside handled it first) and the scrim close it,
  the focus going back to the trigger; Back closes it too (the CDK's dialog closes on a history
  step). A followed link closes it; a button (the theme item, the board) leaves it open, since its
  action may want the drawer or open a dialog over it. Opening it never writes the remembered wide
  choice. While it is closed the app's items are not on the screen. Why a drawer and not a narrow
  rail: a phone has no room for a column beside the page, and a sheet over it is the pattern people
  know.
- **Crossing the breakpoint hands the focus to the control that takes the place of the one that
  went.** A screen that turns wide closes the drawer: a focus in it or on the trigger goes to the
  rail's control. A screen that turns narrow removes the rail: a focus in it goes to the trigger. A
  focus elsewhere stays where it is.
- **The look is helm's sidebar and sheet classes, copied, not helm's components.** The classes are
  in `sidebar-classes.ts` behind drift specs that hold them to the vendored files. Why not the
  components: helm's `HlmSidebarService` writes a cookie, listens for a global Ctrl or ⌘+B that
  fires while the user types, and runs its own 768 px `matchMedia`, a second breakpoint beside
  `NeatViewport`'s; and its container is `fixed`, which escapes a bounded shell. The width change
  and the drawer's slide move only under `prefers-reduced-motion: no-preference`.
- **Level 2, a page's sub-pages, are its item's `children`** (`NeatNavChild`: a `label` and an
  absolute `path`, no icon). Why: the rail is the one place pages are navigated, and sub-pages
  there keep a page's views reachable without a second row of tabs. They unfold under the item
  only while its page is active and the rail shows its labels (expanded, or in the drawer on a
  phone), so the rail does not grow with every page's sub-pages. The open one is the child
  whose `path` is a prefix of the route (query and fragment ignored), so a deeper route keeps it
  open; a child whose `path` equals its page's (Stats' Live at `/stats`) matches exactly. The open
  child carries `aria-current="page"` and the page's item then does not: it keeps its label at
  weight 500 with no fill, so one row alone looks current. The item's link goes to its own `path`:
  the app routes that to the first child or gives the first child the page's path; the kit does not
  redirect. The child row is `neatRailItem`'s `data-child` variant, stated once in `rail-item.css`.
  The top bar's title is the open child's label with the page's label beside it, muted; on a route
  deeper than the child with its own route `title` it is that title beside "page › child".
  Collapsed, the active page's sub-page list stays rendered with its rows hidden (helm's
  `group-data-[collapsible=icon]:hidden` on each row, `display: none`, so no tab stop) and the list
  `aria-hidden`, and its items hidden too. The list itself is the line under the page's icon
  (`COLLAPSED_LINE_CLASSES`, only while collapsed): a vertical segment 12 px tall and 4 px thick
  with round ends, 4 px below the icon's fill, centered under the icon, in `--sidebar-border`,
  whatever the number of sub-pages; its border (which cannot round its ends) and padding are off. It
  marks the page whose sub-pages are open (a named departure from helm's `menu-sub`, which hides the
  list). The kit's walk of the Tab order (`OverlayFocus`, which the collapsed rail's menu uses to go
  on past its item) skips an element the browser does not draw, as Tab does, so Tab from the menu's
  last link passes the hidden rows. Deeper levels are not the rail's: more than a few sub-pages,
  groups or nesting belong in the page nav (`nav[neatPageNav]`, below).
- **Collapsed, a page with `children` stays a link; hover and keyboard focus show their menu.** The
  collapsed rail has no room for sub-pages, so a menu beside the rail offers the choice among them,
  but only as a companion: a press (click, tap, Enter, Space) navigates to the page's `path`, as on
  any rail item (the app's routes decide which sub-page shows), with a link's modified clicks, and
  puts the menu away if it is up. Why: a menu that a click opened and left up was a nuisance, and
  the rail can be expanded where there is no hover (touch), so a tap shows no menu. A mouse or pen
  hovering shows it and it closes a short delay after the pointer leaves the item and the menu;
  keyboard focus on the item (`:focus-visible`, as the tooltip shows on focus) shows it, Tab from the
  item goes to the first link, Tab from the last link closes the menu and goes on from the item,
  Shift+Tab from the first returns to the item, Escape closes it and leaves focus on the item, and
  focus leaving both closes it. The menu is a `group` named by its heading, the page's label, with
  one link per child, the open one `aria-current="page"`; the item `aria-controls` it while it is
  shown and has no `aria-haspopup`/`aria-expanded` (a press opens nothing) and no tooltip, since the
  heading says the label. `aria-describedby`, the tooltip's way, would hold the links as text. It is
  `RailMenu` (`rail-menu.ts`) on CDK's overlay: brain's popover opens below its trigger, not beside
  the rail. Its focus rules (`OverlayFocus`) and its panel surface (`PANEL_SURFACE_CLASSES`) are the
  ones `neat-popover` uses, one place for each, exported `ɵ` for the popover's entry (the primary
  may not import a secondary entry, so what both need lives in the primary); its rows are the
  rail's own `data-child` rows.
- An app's item is a `button[neatRailItem]` or `a[neatRailItem]` with a `label`, the look and
  behavior the page links have (they are rail items too): the content is the icon (a
  `neat-icon`, drawn at 16 px whatever its `size`, as helm's menu rows draw theirs, so an app sets
  none), the label shows beside it while the rail is expanded, and while it is collapsed
  stays as visually hidden text (the item's name) and shows as a tooltip on the right.
- An item with a state (a board, a connection) says it with `tone` (a `NeatTone`: a 0.5rem dot on
  the icon's corner, ringed in the surface it sits on, the rail's or the hover and current-page
  fill), `text` (the visible first line, the label by default) and `detail` (a smaller second line
  in the tone's color, muted for success, neutral or no tone), as the board item of the shell
  topic's Rail items example and the device items after it, one per other tone, do.
  An item with a `detail` is a two-line row, 48 px high. Both lines ellipsize and hide with the
  label while the rail is collapsed. `label` stays the tooltip and the name, so the app writes the
  whole sentence there, the state the dot alone shows included ("DevKit, 192.168.100.2, connected").
  Why not composed by the kit: brain's tooltip takes its text from the template only. While the
  lines say other than `label`, they are `aria-hidden` and the label is visually hidden text beside
  them, so the name still comes from the content: a kit `aria-label` binding would remove one the
  app sets. So `label` must contain the visible `text` and `detail` as they read: the name is all
  assistive technology gets, and someone who speaks what they see ("click DevKit") must find it
  there (WCAG 2.5.3, label in name). Each tone's dot color is `TONE_DOT_COLORS` in the theme
  (`ɵTONE_DOT_COLORS`, which a dot reads as `--neat-tone-dot`) and its detail color is stated once
  in `rail-item.css`; the spec holds the detail text to 4.5:1 and the dot to 3:1 on `--sidebar` and
  `--sidebar-accent` in both schemes.
- **The board itself is the kit's `neat-board-item`**, in the end slot with `neatRailEnd` as any
  item (its host is a positioned block, the containing block of its live region; its one button is
  the tab stop): inputs `name`, `address`, `connection` (`NeatBoardConnection`: loading
  "Loading…", not-selected "Not selected", not-checked "Not checked", checking "Checking…",
  connecting "Connecting…", connected "Connected" and unreachable "Not reachable", each with its
  tone), an optional `reason` and an app `status` (`NeatBoardStatus`, words and a tone) that
  outranks the connection whenever it is set; output `activated`. It composes the rail item's
  inputs by one rule, so no app words them: the second line is the status, else the address while
  connected, else the connection's words; the dot is the status's tone, else the connection's; the
  label is "name, address, connection(: reason), status", empty parts left out. A visually hidden
  `role="status"` region says the label politely when it changes, nothing on the first render and
  nothing for an equal value, so no app builds its own. It is a button, never a link: it opens the
  app's dialog (`aria-haspopup="dialog"`), and an app with a Board page lists that page among its
  pages, its dialog linking there. The device items after the board stay rail items.
- Visible text the inputs cannot say goes in an element marked `neatRailItemLabel` inside the item,
  which takes the label's place; `label` stays the tooltip, so it should say at least as much, and
  an `aria-label` the app sets wins as the name. The kit ellipsizes only the label's own line: the
  lines of such a flex column are the app's elements, so each one ellipsizes itself
  (`min-width: 0`, `overflow: hidden`, `white-space: nowrap`, `text-overflow: ellipsis`). An item
  has no pressed state, and the rail's selection fill means only "the current page"
  (`aria-current="page"`). A link followed on a phone closes the drawer; a button leaves it open.
  The item's look is `rail-item.css`, once.
- `<hr neatRailEnd neatRailDivider />` between an app's items sets groups apart (below a board
  block, for example): Spartan's separator, horizontal, 1px of `--sidebar-border`, half a step from
  the items around it, decorative (`role="none"`). The shell draws the line above the whole group
  with the same element, so the line exists once. An app's rail content draws nothing of its own but
  what goes inside an item.
- The top bar holds the page title (on a phone the drawer's trigger before it, the title
  truncating, and the app name visually hidden text there, since the drawer shows the brand),
  then at its right the page's tools
  (`*neatPageToolbar`, below), elements marked `neatTopbarEnd` (kept for an app that needs one),
  the kiosk button (the one app control there: it changes how the page is shown), and last, at the
  right edge above the aside, the page's aside toggle, in a cell of its own set apart by
  a divider. The page title is the label of the nav item the route belongs to, else the route's
  own `title` (a page with no rail item), else none.

**A page's toolbar goes through `*neatPageToolbar`, its aside toggle through
`neat-aside-toggle`, its page nav through `nav[neatPageNav]`, its aside through
`[neatPageAside]`.**
Why: the shell owns the top bar and kiosk mode, and `neat-page` owns the page's layout; a page that
builds its own bar, row of views or panel duplicates both and breaks in one of them. Views do not
belong in the toolbar: it sits at the right end of the top bar, so its left edge moves with the
number of tools and a switch in it moves too.

- `<div *neatPageToolbar>…</div>` (an `ng-container` where the page has dividers: the tools are the
  row's items, and a `div` makes one item of them) anywhere in a page's template renders that
  content in the top bar, at its right end just before the end slot and the kiosk button, while the
  page exists. In kiosk mode it floats beside the exit control and fades with it. The content stays
  the page's (bindings, injection), but its view is re-created on entering and leaving kiosk mode,
  so keep its state (values, open menus) in the page, never in components inside the toolbar. Groups
  of tools are set apart by `<hr neatPageToolbarDivider />` between them
  (`NeatPageToolbarDivider`, primary): Spartan's separator, vertical and decorative (`role="none"`),
  1px of `--border`, the row's
  height less `--neat-space-3` at top and bottom, so it reads the same in the top bar, the kiosk bar
  and a phone's second row.
  The region gives up width first and scrolls sideways rather than push the end slot out, so keep
  a toolbar narrow enough to fit at the screen sizes the app supports. One toolbar at a time; a
  second throws in dev mode. On a narrow screen (below 48rem) the shell wraps its top bar into two
  rows: the trigger, the page title, the end slot, the kiosk button and the aside toggle share the
  first (the end slot has a zero basis and grows, so a long pill truncates inside it instead of
  wrapping onto a row of its own; the toggle is the row's last item), and the toolbar takes the
  whole last row (the host's `data-narrow` says which). A page without tools keeps the wide bar's
  height. The markup order is unchanged, so the tab order runs toolbar, end slot, kiosk button,
  toggle. Kit 0.12.2's rule that the toggle leads the tools on a phone is gone with the toggle's
  place in the first row, where it stays in view and the visual order is the tab order.
- `<nav neatPageNav aria-label="Components" [groups]="groups" filterLabel="Filter">` as a direct
  child of `neat-page` is the page nav, the third level of navigation after the rail's
  pages and their `children`: for more than a few of a page's links, links in groups, or a level
  below a sub-page. Data, not content: `groups` (`NeatPageNavGroup`, an optional heading `label`
  and its `items`, each `NeatPageNavLink` a `label` and an absolute `path`) and an optional
  `filterLabel`, which adds a `NeatSearch` at its top that keeps the links whose label holds what
  was typed (ignoring case) and a group's heading while any of its links is kept, and says
  "Nothing matches" when none is. The open link is the one whose `path` the route is under, query
  and fragment ignored, the longest such path winning; it carries `aria-current="page"` and has
  the rail's current-page look in the page's tokens (accent fill and weight 500), the other links
  muted until hovered. The landmark's name is the app's `aria-label` (a nav without a name throws
  in dev mode). On a wide screen the page draws it as the body's start column,
  15rem, as high as the page and scrolling on its own with every `scroll` mode, the filter sticky
  at its top, the aside at the other end; on a narrow screen it is a closed section above the
  body, with `NeatCollapsible`'s look (the primary cannot import the collapsible entry, so the look
  is shared from the primary as `ɵCOLLAPSIBLE_CLASSES` and brain's collapsible is the behavior),
  the landmark's name as its label and the open link as its summary; opened, its list scrolls
  inside it up to the page's height, and choosing a link closes it with the focus on its button.
  It scrolls only its own box to show the open link whenever a navigation leaves it out of view,
  never with `scrollIntoView`, which also scrolls the page and every other ancestor. `neat-page`
  says which layout with a `data-nav="beside" | "above"` attribute on its host (the list's own
  host says `data-layout="column" | "collapsible"`), from `NeatViewport`. Why a kit part: the
  showcase's own topic list, which it replaced, proved the pattern, and a list each app draws
  itself would drift in look, scrolling and accessibility.
- Elements marked `neatPageAside` inside `neat-page` form a right-hand panel shown while
  `aside="open"`: `--neat-aside-width` wide (unless `asideWidth` says otherwise, below), inset and
  scrolling on its own, with the body narrowing beside it and keeping its own `scroll` setting.
  Closed, the panel is removed from the DOM, but projected content is still instantiated: gate
  expensive content (an inspector with a live preview) with an `@if` of your own.
  On a narrow screen (`NeatViewport.narrow`, below 48rem, stated once there) the panel floats
  over the right of the page instead, at most the page's width, and the body keeps the whole
  width; `neat-page` says which with a `data-aside="beside" | "overlay"` attribute on its host,
  and its CSS reacts to that, never to a second `@media` with the breakpoint. No scrim, no Escape:
  the top bar's toggle closes it. Why: a phone has no room for a column beside the body.
  `neatAsideOpen(remembered, remember)` (in an injection context) is the state a page that
  remembers its panel should bind: wide, it is the remembered choice; narrow, a transient flag
  that starts closed and is reset each time the screen becomes narrow, so a phone's opening and
  closing never overwrites the choice made on a wide screen. A page that opens its panel by
  itself (a row selected) calls `set(true)`, which floats it over the body on a phone.
  Tests that need a screen width provide
  `{ provide: NeatViewport, useValue: { narrow: signal(true) } }`;
  nothing but `NeatViewport` calls `matchMedia` for the breakpoint.
- Beside the body (wide screens only; a phone's panel keeps its fixed width and has no handle) the
  panel is resizable. `[(asideWidth)]` is its width in pixels, `null` for the default; the kit
  stores nothing, so an app that wants the width kept binds the model to its own storage. The
  handle is a `role="separator"` on the panel's inline-start edge (`aria-valuemin`, `-max`, `-now`
  and `-valuetext` in pixels, "Resize side panel"): dragging it with a pointer shows the width
  live and writes the model on release; ArrowLeft widens and ArrowRight narrows by 16 px, Home and
  End go to the bounds, a double click resets to `null`. The bounds, stated once in `page.ts`, are
  18rem and the page's width less 20rem (so the body keeps 20rem; no other cap, and on a page too
  small for both the minimum wins). Until the page is measured there is no maximum, and the CSS
  falls back to the page's own width. A width outside
  them is shown clamped and the model left alone, and the panel is re-clamped when the page is
  resized (a `ResizeObserver` on the page, only while the panel is open), so a remembered width
  returns with a wider window. The handle's look (an 8 px hit area, the `col-resize` cursor, a
  line on hover, focus and drag) is the page's stylesheet, not the app's. The handle assumes a
  right-hand panel: right-to-left layouts are not supported.
- The panel opens and closes with `<neat-aside-toggle [(open)]="asideOpen" />`, declared in the
  page's template beside `*neatPageToolbar`, never inside it (that throws in dev mode). It renders
  nothing where it is declared: its button is a template the shell draws at the top bar's right
  edge after the kiosk button (on a phone, the first row's last item; in kiosk mode, after the
  page's tools in the floating bar), the way the toolbar reaches the top bar, and it leaves with
  the page. One at a time; a second throws in dev mode. It is the one look for that button on
  every page, drawn as the kiosk button beside it (a large, round, text, icon-only `neatButton`,
  "Side panel" unless `label` says otherwise); the page owns `open` and remembers it where it
  likes. Inside the panel,
  `neatAsidePanel` stacks the parts one gap apart, `neatAsideTitle` and `neatAsideHeading` are the
  panel's title and section headings, `neatAsideActions` a row of buttons and `code[neatCode]` a
  URL or path in running text. A page's panel styles nothing of this itself.
- **A link to a section is a fragment, and `neat-page` follows it; an app turns nothing on.**
  Why: the router's `anchorScrolling` scrolls the window, which never scrolls in a kit app, so
  each app wrote its own handler. A navigation whose URL has a fragment (a `routerLink` with
  `fragment`, a shared link, back and forward) scrolls the page's own box that holds the element
  of that id, the body or the aside, once the page has rendered (`page/fragment.ts`). It scrolls
  that box alone, never with `scrollIntoView`, which would scroll the page's clipped boxes too.
  The element stops at the box's inset (the body's and the aside's `scroll-padding-top` are their
  padding), or as far below it as its own `scroll-margin-top` says. It glides for a link on the page and jumps
  as the page opens at a fragment or under reduced motion. A plain `href="#id"` inside the page
  becomes such a navigation (it would otherwise resolve against the document's base and leave the
  page), except with `HashLocationStrategy`, where it is a route. A link to the fragment the URL
  has scrolls again (the router's `NavigationSkipped`). An element of a nested `neat-page` is that
  page's, and one that arrives after the page has rendered is not waited for. The showcase's
  `#example-<id>` and `#api-<Name>` anchors go through it; the docs page only opens the panel and
  focuses the part's heading.

**Raw browser APIs used for performance stay isolated, outside change detection, with tests.**
Why: canvas, requestAnimationFrame, observers and similar code is fast because it bypasses Angular;
spread through components it makes change detection unpredictable and bugs hard to reproduce.
Keep it in a small, separate unit that runs outside the Angular zone/signals graph, exposes a narrow
interface, and has its own tests. Escape hatch: if the isolation costs too much for a case, say so
in the PR and agree the exception before merging.

**A widget tells the app what happens on it: `model()` for state, `output()` for events.**
State the app may also set (what is hovered, what is selected) is a `model()`, so the app can bind
it both ways and drive the widget from outside (a row hovered in a list outlines the item in the
view). Events are `output()`s carrying the widget's own item and a position in the widget's own
units (meters, a time, a cell), not a DOM event alone. An item is named by an id the app gives,
stable across updates, not by an index into data that changes. Listeners that run outside change
detection hand events back inside Angular's zone (`NgZone.run`), so an app's handler runs as any
other; continuous events (a pointer moving) at most once per animation frame, and only when they
changed. Every widget that gets them gets a showcase example in which another component (a card)
shows the state and drives it. Why: an app reacts to the widget without reaching into it, and
every widget does it the same way. `neat-bev` has `hovered`, `activated` and `pointerMove`. The
time chart, the stacked chart and the label timeline name a moment (ms) in `hovered`, so charts
bound to one signal share a crosshair (each shows its nearest sample, or the run covering the
moment), and the heatmap names a cell (`NeatHeatmapCell`: row key and time); their `activated`
reports a click or Enter (`NeatSamplePick`, `NeatHeatmapPick`, `NeatRunPick`). The charts share
it through `charts/readout.ts`: the cursor's `own` (pointer or keys) and `outside` (the app's),
and `linkHovered`, which writes `hovered` only from the chart's own cursor, so charts bound
together never answer each other. The diagram's `hovered` is the part in focus
(`NeatDiagramPart`: a block or an edge by id), the pointer's or the keyboard's, or the app's while
they are on none, shown as `highlight` allows; its `activated` reports a click on a block or an
edge (`NeatDiagramPick`).

**Write for people first, in American English, as [docs/writing.md](docs/writing.md) says.**
The README, the docs, the showcase's text, doc comments and example descriptions open with what a
person needs (what it is, a picture, the shortest example, when to use it) and keep every detail,
rule and reason below it or one link away: layered, not trimmed. Why: many who read the kit work
without an agent, and an agent loses nothing when the detail stays. `npm run test:tools` fails on
the British spellings the repo used to have (`tools/spelling.mjs`); HTML's `aria-labelledby` and the
deprecated aliases `neatLabelColour` and the diagram messages' `colours` are the only exceptions.

**Call each thing by its name in [docs/glossary.md](docs/glossary.md); add a new term there before
using it.** This holds for prose, doc comments, example captions, test names and commit messages,
and for new public names, which take the glossary's word (a diagram's `group`, not a frame). Where
the wider UI world has an established name (card, dialog, tooltip), it wins over one of our own.
Name the thing, not its shape: "the block" or "the object", and "box" only for a rectangle. Why: one
name per thing lets a reader, or an agent, find every place that talks about it, and a second name
reads as a second thing (the diagram's "tip" was both a tooltip and an end marker). Escape hatch: a
thing the glossary lacks gets its entry in the same change that first names it.

**Every public part has a doc comment, and appears in the docs.**
Why: the docs are generated from the comments, so an undocumented part is an empty entry, and a
part missing from the docs will be reinvented. Every public part and every own input, model and
output has a doc comment; the docs show it as Markdown, of which they know paragraphs, fenced code
(`@if` and `@for` inside a fence stay intact), one level of `-` lists, `**strong**` and code spans.
A code span that is exactly a public part's name (`NeatTone`), or `Name.member`, becomes a link; one
naming a kit identifier that is not public (a private constant) fails `docs:emit -- --check`, since
no reader could follow it. The tags are `@deprecated <what to use instead>`, `@internal` (leaves a
member out, as a template directive's `template`) and, in a class's doc, `@input <name> <text>` and
`@output <name> <text>` for what it forwards from a primitive it hosts, which has no declaration of
its own to carry a comment. Every public part has a docs entry, and every component, directive,
service and function also has an example (types, interfaces and consts need only their entry in
the API panel); the examples are how both themes are checked by eye. Escape hatch: none for the docs
entry; the example rule names its exemptions in `docs.spec.ts` (`BELONGS_TO_THE_APP`), for parts
only an app's root can use. Code that is not exported needs no entry.

## Commands

Node 24 is required (`.node-version`; Angular 22 supports `^22.22.3 || ^24.15.0`, we pin 24).

| Command                  | What it does                                                                    |
| ------------------------ | ------------------------------------------------------------------------------- |
| `npm start`              | Showcase dev server (after one `docs:emit`)                                     |
| `npm test`               | Unit tests for all projects (`npm test -- --watch=false` runs once and exits)   |
| `npm run lint`           | ESLint (angular-eslint) and Stylelint                                           |
| `npm run build`          | Build the library, its stylesheet, LICENSE and notices into `dist/neat-ui`      |
| `npm run check:dist`     | Check the built package (entry points, stylesheet, no helm or bench imports)    |
| `npm run test:tools`     | Tests for the repo tools (`tools/*.test.mjs`)                                   |
| `npm run theme:emit`     | Regenerate `lib/theme/tokens.generated.css` from the theme sources              |
| `npm run docs:emit`      | Regenerate the docs (`-- --check` only checks, `-- --watch` follows)            |
| `npm run docs:capture`   | Build the showcase and picture its examples into `docs/images` (`-- --help`)    |
| `npm run docs:pages`     | Write the Markdown docs in `docs/` from the kit and its examples (`-- --check`) |
| `npm run docs:gallery`   | Write the README's gallery from the `@gallery` examples (`-- --check` checks)   |
| `npm run helm:add`       | Add a Spartan helm component to `lib/ui/` (`-- <name>`), the only way in        |
| `npm run notices`        | Write the notices of what MapLibre's worker bundles (`-- --check` checks)       |
| `npm run build:showcase` | Build the showcase app                                                          |
| `npm run bench`          | Rendering bench dev server, on port 4300                                        |
| `npm run bench:build`    | Build the bench for measuring (production, source maps, named chunks, commit)   |
| `npm run bench:run`      | The bench's harness (`projects/bench/harness/run.mjs`; `-- --help` for usage)   |
| `npm run pack`           | Pack `dist/neat-ui/sima-palette-ui-<version>.tgz` to inspect; CI packs its own  |

Run lint, tests and the three builds (library, showcase, bench) before opening a PR; CI runs the
same.

A PR's title is a Conventional Commit, `type(scope): summary`, since the squash merge makes it the
commit's title and releases are made from it; the `pr-title` check enforces it. The types, the
`!` and the `BREAKING CHANGE:` paragraph are in CONTRIBUTING.md's "The pull request's title".

The specs run in jsdom. What it lacks of a browser that specs need everywhere is filled in once,
in `projects/neat-ui/src/jsdom.testing.ts` (every test target's `setupFiles`): a ResizeObserver
that never reports. A spec whose part needs a size stands in its own observer with
`vi.stubGlobal`, which replaces that one for the spec; no spec stubs the no-op again. The test
targets name vitest's `default` reporter, since under an agent vitest picks its `minimal` one,
which hides the console of passing tests: an error a passing spec logs then shows in an agent's run
as it does in CI, so fix it rather than let it pile up.

## Quality bar

This is a prototype held to production standards of cleanliness, structure and tests, without
overengineering: no abstraction without a second use or a stated reason, no speculative
configurability. When a quick fix and a clean fix differ, take the clean one or stop and raise it.
