# Glossary

The kit's name for each thing you see, what it is, and where the code names it. Use these names in
the docs, the showcase, doc comments and commit messages, and in conversations about the kit, so
that what you read is what you type.

The last column, "Others say", lists words people use for the same thing. They are not wrong in a
conversation, but the docs and the code don't use them.

**Use the glossary's name. Add a new term here before you use it.** Why: one name per thing lets a
reader, or an agent, find every place that talks about it, and a second name makes it look like a
second thing. Where the wider UI world has an established name (card, dialog, tooltip), that name
wins over a name of our own.

## The kit and its docs

| Name          | What it is                                                                                  | In the code                  | Others say              |
| ------------- | ------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------- |
| the kit       | `@sima-palette/ui`: the shared look and components of Neat apps                             | `projects/neat-ui`           | the library, neat-ui    |
| app           | a Neat application built on the kit (Neat Insight, a demo)                                  |                              | application, consumer   |
| host          | the computer a Modalix board works with, whatever it is                                     |                              | laptop, PC, workstation |
| entry point   | one importable part of the kit: the primary or a secondary one                              | `@sima-palette/ui/<name>`    | sub-package, module     |
| the showcase  | the kit's docs app: each topic's examples, live, with their code and API                    | `projects/showcase`          | the demo, the docs app  |
| topic         | one page of the showcase: a component and its parts                                         | `docs/topics.ts`             |                         |
| example       | a live, copyable use of a part on a topic's page                                            | `*.example.ts`               | demo, sample            |
| live area     | the box an example runs in: on its card, and alone on its capture route                     | `app-live-area`              | preview, frame          |
| capture route | an example alone in its live area, at a fixed width and outside the shell, for its pictures | `/capture/<topic>/<example>` |                         |
| token         | a named theme value (a color, a space, a size)                                              | `--primary`, `--neat-*`      | variable (in prose)     |

## The shell and the page

| Name          | What it is                                                                                                                              | In the code                                  | Others say                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------- |
| shell         | the app's frame: the rail, the top bar and the page's area                                                                              | `neat-shell`, `NeatShell`                    | layout, frame                                 |
| rail          | the sidebar of the app's pages at the start of the shell: its header with the app's brand, the pages, and a footer with the app's items | `navItems`, `neatRailItem`                   | sidebar (helm's classes may say it), side nav |
| drawer        | the rail on a phone, opened from the top bar over the page                                                                              | `NeatShell`, "Show navigation"               | menu, hamburger menu                          |
| rail item     | one entry of the rail: a page, or one of the app's own items (a board)                                                                  | `NeatRailItem`, `[neatRailItem]`             | nav item, menu item                           |
| sub-page      | a page's own views, unfolded under its rail item                                                                                        | `children` (`NeatNavChild`)                  | child page, tab                               |
| board item    | the rail block for the board an app works with: its name, address and connection, a button that opens the app's dialog                  | `NeatBoardItem`, `neat-board-item`           | device item, connection chip                  |
| rail control  | the rail's own last row on a wide screen, which collapses it or shows its labels                                                        | "Show labels", "Collapse"                    | collapse button, sidebar trigger              |
| rail divider  | the line between groups of the app's rail items                                                                                         | `NeatRailDivider`                            | separator                                     |
| top bar       | the bar across the top of the shell: the page title, then the tools (on a phone the drawer's trigger first)                             | `topbar` (`neatTopbarEnd`)                   | header, app bar                               |
| app detail    | the short line under the app name in the rail's header, such as the version                                                             | `appDetail`                                  | subtitle, tagline                             |
| page toolbar  | the page's own tools, at the right end of the top bar                                                                                   | `*neatPageToolbar`, `NeatPageToolbarDivider` | actions, top bar (for the tools alone)        |
| kiosk mode    | the page alone, full screen, its tools floating                                                                                         | `KioskService`                               | full screen                                   |
| page          | what a route shows in the shell                                                                                                         | `neat-page`, `NeatPage`                      | view, screen                                  |
| content area  | the shell's part below the top bar and beside the rail, where the page shows                                                            | `main.content`, region `content`             | main area, viewport                           |
| body          | a page's own column, beside its page nav and its aside, which scrolls                                                                   | `.body`, region `body`                       | main column                                   |
| page nav      | a page's list of links, beside its body (or above it on a phone)                                                                        | `nav[neatPageNav]`, `NeatPageNav`            | side list, sidebar                            |
| aside         | the column on a page's right, for an inspector or details; its toggle's visible name is "Side panel"                                    | `[neatPageAside]`, `NeatAsidePanel`          | side panel, inspector                         |
| aside toggle  | the button at the top bar's right edge that opens and closes the aside                                                                  | `neat-aside-toggle`                          | panel button                                  |
| prose         | long-form text on a page (help, an explanation, a README), in Spartan's typography                                                      | `[neatProse]`, `NeatProse`                   | rich text, article                            |
| typography    | Spartan's look for one text element (a heading, a paragraph, a list, a quote), set by its directive                                     | `h2[neatH2]`, `NEAT_TYPOGRAPHY`              | text styles, type scale                       |
| expand        | to show an element over the whole browser window or a region of it, and put it back; not the screen                                     | `[neatExpand]`, `NeatExpand`                 | full screen, maximize, lightbox               |
| region        | what an expanded element covers: the window, the shell's content area, the page's body, the page's aside or an element                  | `region`, `NeatExpandRegion`                 | target, area, zone                            |
| Expand button | the kit's one button that expands a part and, as Close, puts it back: the video tile's, the diagram's and a chat picture's              | `expandControl`, `neat-expand-button`        | expand control, maximize button               |

## Components

| Name              | What it is                                                                                   | In the code                                | Others say                             |
| ----------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------ | -------------------------------------- |
| button            | an action; seven variants                                                                    | `NeatButton`, `[neatButton]`               |                                        |
| inline button     | a button inside running text                                                                 | `NeatInlineButton`                         | link button                            |
| card              | a raised surface with an optional title, actions and footer                                  | `neat-card`, `NeatCard`                    | panel, tile, box                       |
| chart card        | the card for one metric: heading, badge, value, caption, chart                               | `NeatChartCard`                            | metric tile                            |
| callout           | a notice on a tint of its tone, with an icon, a heading and actions                          | `neat-callout`, `NeatCallout`              | banner, alert, info box                |
| empty state       | what a large area shows when no part of the app is on it; not the video tile's no-video note | `neat-empty`, `NeatEmpty`                  | placeholder, blank slate               |
| note              | a short muted remark under a control or a heading                                            | `[neatNote]`, `NeatNote`                   | hint, help text                        |
| error note        | a failure said in place                                                                      | `NeatErrorNote`                            | error message                          |
| dialog            | a modal window                                                                               | `NeatDialog`                               | modal, popup                           |
| confirm           | a dialog that asks for a yes or no                                                           | `NeatConfirm`                              | alert                                  |
| popover           | a panel that opens from a trigger and holds controls or a menu                               | `neat-popover`, `NeatPopover`              | dropdown, flyout                       |
| tooltip           | the short text shown while hovering or focusing a control                                    | `[neatTooltip]`                            | tip, hint                              |
| bubble            | a speech bubble that points at what it explains, in the popover's colors; not helm's bubble  | `neat-bubble`, `NeatBubble`                | speech bubble, coach mark, annotation  |
| shortcut          | a keyboard shortcut's keys, each drawn as a key, in words for a screen reader                | `neat-shortcut`, `NeatShortcut`            | hotkey, key hint, keyboard hint, kbd   |
| toast             | a short message that appears and goes by itself                                              | `NeatToasts`, `neat-toast-host`            | snackbar, notification                 |
| tabs              | views inside one page that are not addresses                                                 | `neat-tabs`, `NeatTabs`                    |                                        |
| select            | a labeled list that opens to pick one value                                                  | `neat-select`, `NeatSelect`                | dropdown, combo box                    |
| select list       | a list of rows in columns that holds the focus; one row selected, or rows checked            | `neat-select-list`                         | table, list view                       |
| file browser      | a folder tree's breadcrumbs, filter and rows                                                 | `neat-file-browser`                        | file picker                            |
| number field      | one whole number, committed on Enter or on leaving the field; steps are its − and +          | `neat-number-field`, `NeatNumberField`     | number input, spin box, stepper        |
| search field      | a field that filters what a page shows, with a clear button and a status line                | `neat-search`, `NeatSearch`                | filter, search bar, search box         |
| search palette    | a search over the whole app, opened from the top bar or by Ctrl K                            | `neat-search-palette`, `NeatSearchPalette` | command palette, quick open, spotlight |
| switch            | an on/off control                                                                            | `button[neatSwitch]`                       | toggle, checkbox                       |
| slider            | a value picked along a track                                                                 | `NeatSlider`                               | range                                  |
| segmented control | one of a few options, side by side, a thumb under the chosen one                             | `neat-segmented`                           | toggle group, radio buttons            |
| badge             | a short status or fact in a small pill: soft, its tone on a tint, or solid, filled with it   | `neat-badge`, `NeatBadge`                  | chip, status chip, pill, tag           |
| status chip       | the badge's old name, deprecated in 0.44: see badge                                          | `neat-status-chip`                         |                                        |
| details           | the key/value list of an aside                                                               | `dl[neatDetails]`                          | properties, key/value table            |
| table             | the data table's look on a `table`                                                           | `table[neatTable]`                         | grid                                   |
| code block        | code set apart on the muted fill, as written, with an optional Copy button                   | `neat-code-block`, `NeatCodeBlock`         | code box, pre                          |
| copy button       | a button that copies a text and says whether it did                                          | `neat-copy-button`, `NeatCopyButton`       | clipboard button                       |
| field             | a control under its visible name, with a hint and an error                                   | `NeatField`                                | form group                             |
| field width       | how wide a field part is: `fill`, its container's width, or `content`, what it holds         | `width`, `NeatFieldWidth`                  | compact, dense, auto width             |
| collapsible       | a section a labeled button opens and closes, as a `section` or, under a field, a `note`      | `neat-collapsible`                         | accordion, expander                    |
| breadcrumbs       | the path to where the user is, each step but the last a button                               | `neat-breadcrumbs`                         | path bar                               |
| progress          | a bar, or a titled readout, of how far something is                                          | `neat-progress`                            | loading bar                            |
| drop zone         | where files are dropped or chosen                                                            | `neat-drop-zone`                           | upload area                            |
| level meter       | a live audio level as a bar of segments                                                      | `neat-level-meter`                         | VU meter                               |
| live dot          | the red dot of something live                                                                | `NeatLiveDot`                              | recording dot                          |
| live badge        | a pill on a picture that says whether it is live, led by the live dot, or what shows instead | `neat-live-badge`, `NeatLiveBadge`         | live indicator, live label             |
| elapsed figure    | a figure that counts the seconds since a start until its moment, then shows how long it took | `neat-elapsed`, `NeatElapsed`              | timer, stopwatch                       |
| swatch            | a small square of a color beside a label                                                     | `NeatSwatch`, `NeatSeriesSwatch`           | color chip                             |
| icon              | a glyph of the kit's set, by name                                                            | `neat-icon`, `NeatIcon`                    |                                        |
| favicon           | the browser tab's icon, the SiMa.ai mark the package ships                                   | `assets/favicon.svg`                       | tab icon, site icon                    |

The kit has three kinds of notes, each for one job: a **callout** says something about the page or
a task, with a heading; a **note** is a quiet remark beside what it is about; an **error note** says
what failed, where it failed. The diagram's notes are a fourth, unrelated thing (below).

Helm's bubble, the look the transcript gives a message (the question's box on its tint), is not the
kit's bubble, `NeatBubble`: the code and the docs call it "helm's bubble" or "the question's box".

## Code block

| Name          | What it is                                                                                             | In the code                     | Others say                  |
| ------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------- | --------------------------- |
| language      | what a code block's code is written in, by its Shiki name or an alias                                  | `language`                      | lang, syntax                |
| grammar       | the rules that color one language, loaded the first time a block shows it                              | `NeatCodeLanguages`             | language pack, syntax file  |
| highlighter   | what colors code by its grammar: Shiki, which the code block loads on first use                        | `highlighter.ts` (internal)     | syntax highlighter          |
| turn          | a code block's own task to color its code once near the view, after the turns asked for before it      | `nextTurn` (internal)           | slot, tick                  |
| code colors   | the theme's tokens for the kinds of code text: keyword, string, comment and so on                      | `--neat-code-keyword`, ...      | syntax colors, syntax theme |
| line numbers  | the numbers at the start of a code block's lines, which a selection leaves out                         | `lineNumbers`                   |                             |
| mark          | lines, or a part of a line, that a code block sets apart, counted from 1 as people read them           | `NeatCodeMark`, `marks`         | highlight, emphasis, focus  |
| band          | how a marked line shows: the mark tint across the block behind it                                      | `.line[data-marked]`            | line highlight              |
| patch         | how a marked part shows: a rounded patch of the mark tint behind its text                              | `mark`                          | marker, highlight           |
| mark tint     | the theme's tint behind a mark, which marked code reads on at 4.5:1                                    | `--neat-code-mark`              | highlight color             |
| dim           | what a code block does to the code outside its marks: the muted text color, without code colors        | `dim`                           | fade, gray out              |
| step          | one stage of a walk through a code block's code: a set of marks and a label                            | `NeatCodeStep`, `steps`, `step` | slide, stop, frame          |
| step controls | the Previous and Next buttons and the position ("2 of 5") under a code block with steps                | `stepControls`                  | pager, stepper              |
| code note     | what a code block shows in a bubble beside its step's marks or a hovered mark, from the app's template | `NeatCodeNote`                  | annotation, comment         |

## Charts

| Name           | What it is                                                                                                | In the code                | Others say           |
| -------------- | --------------------------------------------------------------------------------------------------------- | -------------------------- | -------------------- |
| series         | one line or band of values over time, with its color                                                      | `NeatSeries`               | dataset, trace       |
| sample         | one value of a series at one time                                                                         | `values`, `times`          | point, data point    |
| headline       | the chart's big value beside its title                                                                    | `headline`                 | value, KPI           |
| readout        | the box that shows the values under the pointer or the keyboard's cursor                                  | `ReadoutCursor` (internal) | tooltip, hover card  |
| crosshair      | the line through the moment the readout shows, shared by charts bound together                            | `hovered`                  | cursor line          |
| legend         | the list of series, each with its swatch                                                                  |                            | key                  |
| threshold      | a level line (a warning, a danger)                                                                        | `NeatThreshold`            | limit line           |
| reference line | a dashed line at a fixed value                                                                            | `NeatReference`            | baseline             |
| band           | one layer of a stacked chart                                                                              | `NeatStackedChart`         | area, layer          |
| cell           | one square of a heatmap: a row at a time                                                                  | `NeatHeatmapCell`          | bin, tile            |
| run            | a stretch of a label timeline where one label held                                                        | `NeatLabelRun`             | segment, span        |
| sparkline      | a small chart without axes, inline with text                                                              | `neat-sparkline`           | mini chart           |
| gauge          | a live value within a range, drawn as a ¾ arc with the figure inside                                      | `neat-gauge`, `NeatGauge`  | dial, speedometer    |
| gauge track    | the gauge's whole range, a thick arc that turns 270° behind the value arc                                 | `--neat-gauge-track`       | background arc       |
| value arc      | the stretch of the gauge track the value covers, from `min` to the value                                  |                            | fill, progress arc   |
| zone           | a stretch of a gauge's range, warning or danger, whose color the value arc takes while the value is in it | `NeatGaugeZones`           | band, threshold band |
| result phase   | a gauge showing a measurement's result: the value arc drained to `min`, the result under its label        | `result`, `resultLabel`    | final value, summary |
| closing motion | how a gauge's result phase begins (`finish`): one of four motions, `settle` to `thin-lap`                 | `NeatGaugeFinish`          | outro, end animation |
| sweep          | the bright arc a closing motion runs once around the gauge track, in `resultColor`                        | its color: `resultColor`   | highlight            |

## Diagram

| Name         | What it is                                                                                                           | In the code                           | Others say               |
| ------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ------------------------ |
| diagram      | a drawing the app places by hand: nodes, edges and notes                                                             | `neat-diagram`, `NeatDiagram`         | graph, flow chart        |
| diagram set  | a diagram's overview and the levels its blocks open                                                                  | `NeatDiagramSet`                      |                          |
| overview     | the top level of a diagram set                                                                                       | `[(level)]` of `[]`                   | root, main view          |
| level        | one diagram of a set, opened from a block                                                                            | `opens`, `[(level)]`                  | sub-diagram, drill-down  |
| node         | anything placed on the diagram: a group, a block, a band or a bracket                                                | `NeatDiagramNode`                     | element, item            |
| block        | a node drawn as a card, with a label, badges and the app's content                                                   | `role: 'block'`                       | box, card, step          |
| group        | a node that holds other nodes, drawn behind the edges                                                                | `role: 'group'`                       | frame, cluster, subgraph |
| band         | a strip across the drawing: a cable or a bus                                                                         | `role: 'band'`                        | lane, bus                |
| bracket      | a brace under a row of sibling nodes                                                                                 | `role: 'bracket'`                     | brace                    |
| edge         | a line from one node to another                                                                                      | `NeatDiagramEdge`                     | arrow, link, connection  |
| port         | where an edge meets its node                                                                                         |                                       | anchor, handle           |
| end marker   | the mark at an edge's start or end: none, an arrow or a dot                                                          | `NeatDiagramMarker`                   | tip, arrowhead           |
| edge label   | the small chip along an edge                                                                                         | `label`, `labelAt`                    | edge chip                |
| edge tooltip | what the app shows while the pointer is over an edge                                                                 | `ng-template[neatDiagramEdgeTooltip]` | edge tip                 |
| note         | a box of the app's content joined to edges or a point by a dotted leader                                             | `NeatDiagramNote`                     | annotation, callout      |
| leader       | the dotted line from a note to what it is about                                                                      | `leaderTo`                            | connector                |
| message      | one thing sent along an edge, drawn as a moving dot                                                                  | `neat-diagram-messages`, `push`       | packet, particle         |
| step         | an edge inside a block that no message feeds, which dots go on along                                                 | `NeatDiagramMessageStep`              |                          |
| rate card    | a note's readout of an edge's messages per second                                                                    | `neat-diagram-rate-card`              |                          |
| figure card  | a note's labeled figure that is not a rate: a count, a time                                                          | `neat-diagram-figure-card`            | metric note, stat card   |
| fit          | to scale and move the view so the level shows whole in the box; the view fits by itself until the user pans or zooms | `fit()`, `fitControl`                 | zoom to fit, reset view  |
| top row      | the row over the top of the drawing: the level bar at its start, the diagram's own buttons (Fit, Expand) at its end  | `.top-row`                            | toolbar, header          |
| level bar    | the back button and the path of open levels, at the start of the top row                                             | `.bar`                                | breadcrumb bar           |

## Bird's-eye view

| Name            | What it is                                                               | In the code                | Others say                                   |
| --------------- | ------------------------------------------------------------------------ | -------------------------- | -------------------------------------------- |
| bird's-eye view | what the vehicle sees around it, from above                              | `neat-bev`, `NeatBev`      | BEV (in prose: say it once), radar, top view |
| vehicle         | the car the view is centered on; the field calls it the ego vehicle      | drawn at the origin        | ego, ego vehicle                             |
| frame           | what the vehicle sees at one moment: objects, points, lines, grids       | `NeatBevFrame`             | scene, snapshot                              |
| object          | a detected thing, drawn as a rotated box with a heading line             | `NeatBevObject`            | detection, box, track                        |
| points          | a cloud of points                                                        | `NeatBevPoints`            | point cloud                                  |
| line            | a polyline; with `fill`, a polygon                                       | `NeatBevLine`              | path                                         |
| polygon         | a closed, filled line                                                    | `NeatBevLine` with `fill`  | area, region                                 |
| grid            | cells of values over the ground (not the layout part `neat-grid`)        | `NeatBevGrid`              | occupancy map, raster                        |
| layer           | what the app draws under (`background`) or over (`foreground`) the frame | `NeatBevLayer`             | overlay, sensor                              |
| shape           | the round or rectangular area the view shows                             | `shape`, `range`, `bounds` | plot area, canvas                            |
| guides          | the rings or grid lines and the spokes that help read distances          | `guides`, `spokes`         | grid (for rings)                             |
| outline         | the shape's edge                                                         | `outline`                  | border                                       |
| readout         | the box beside a hovered object: its label, distance and the app's text  |                            | tooltip                                      |

## Map

| Name               | What it is                                                                                                                                                                                                | In the code                                 | Others say                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------ |
| map                | the part that draws a map of the world: a base map in the kit's look                                                                                                                                      | `neat-map`, `NeatMap`                       | map view, geo view                   |
| tile source        | where the map gets its tiles: a vector tile service address, or a `.pmtiles` file; the app always names it                                                                                                | `tiles`, `NeatMapTiles`                     | tileset, provider, backend           |
| base map           | the roads, water, buildings and labels the map draws from its tile source                                                                                                                                 | `basemap`, `NeatMapBasemap`                 | basemap style, background map        |
| extras             | the details the base map's schema leaves out (single trees, tree rows, hedges, fences, walls), from tiles of their own the app cuts with the kit's Planetiler profile                                     | `extras`, `planetiler/neat-map-extras.yml`  | details layer, overlay tiles         |
| 3D buildings       | the base map's buildings standing at their heights on a tilted map, `solid` (the default) or `see-through`                                                                                                | `buildings`, `NeatMapBuildings`             | extrusions, building layer           |
| look               | how much of the base map shows: `full`, `quiet` (paler, and by default major labels only, see base map labels) or `none` (the land's color alone, no tiles)                                               | `basemap`                                   | style, theme, layer set              |
| base map labels    | the base map's names of streets, places and water and its points of interest, chosen apart from the look: `all`, `major`, `none` or `auto` (the look's own); not "labels", an object's class              | `basemapLabels`, `NeatMapBasemapLabels`     | map labels, place names              |
| attribution        | the credit for the map's data and its schema, "© OpenStreetMap contributors" and "© OpenMapTiles", and "Terrain: Mapterhorn" while `terrain` is set, linked, in a corner in every look                    | `attribution`                               | credits, copyright notice            |
| map assets         | the folder of files the map needs that an app serves: the package's `assets/neat-map`, the label fonts and MapLibre's worker, copied to `neat-map/` in the app's build                                    | `assets`                                    | static files, map resources          |
| worker             | MapLibre's script that reads and lays out the tiles in a background thread, `maplibre-gl-worker.mjs`, shipped in the map assets                                                                           | `maplibre-gl-worker.mjs`                    | web worker, tile worker              |
| frame              | what is on the map at one moment: objects, points, lines and grids, drawn over the base map                                                                                                               | `frame`, `NeatMapFrame`                     | scene, snapshot                      |
| object             | a detected or tracked thing at a position, drawn as a rotated box with a line to its front                                                                                                                | `NeatMapObject`                             | detection, vehicle, feature          |
| points             | a set of positions in one label's color                                                                                                                                                                   | `NeatMapPoints`                             | point cloud                          |
| line               | a polyline in one label's color; with `fill`, a polygon                                                                                                                                                   | `NeatMapLine`                               | path, polyline                       |
| polygon            | a closed line filled as an area, a light tint without an outline                                                                                                                                          | `NeatMapLine` with `fill`                   | area, zone                           |
| grid               | cells of values over a rectangle of the earth                                                                                                                                                             | `NeatMapGrid`                               | occupancy map, raster, heatmap       |
| layer              | what the app draws under (`background`) or over (`foreground`) the frame, which changes rarely: lines, points and GeoJSON                                                                                 | `NeatMapLayer`                              | overlay, source                      |
| route              | a path the app hands the map to draw in a navigation app's look, with its waypoints and progress; the kit computes no route                                                                               | `routes`, `NeatMapRoute`                    | itinerary, trip, directions          |
| waypoint           | a place on a route: its start, a numbered or named stop, or its end, by its order                                                                                                                         | `NeatMapWaypoint`                           | stop, via point, leg end             |
| route progress     | how far along a route's path the vehicle has driven, in meters on the ground; the part before it is the driven part, the rest is ahead                                                                    | `progress`                                  | position on route, distance traveled |
| alternative        | a route drawn quieter under the others, such as a slower way to the same end, with no progress, waypoints or direction marks                                                                              | `alternative`                               | alternate route, option              |
| direction marks    | the small chevrons along a route that point the way it is driven                                                                                                                                          |                                             | arrows, chevrons                     |
| navigation chevron | an orange and white mesh at the vehicle's position and bearing, sized in screen pixels                                                                                                                    | `navigationChevron`, `NeatMapNavigationChevron` | car arrow, wedge                  |
| readout            | the box beside a hovered or tapped object: its label and the app's text                                                                                                                                   |                                             | tooltip, popup                       |
| pose               | where a vehicle is on the map and which way it faces: its position and its compass bearing, from GPS or a localization                                                                                    | `NeatMapPose`                               | ego pose, odometry                   |
| follow             | keeping one object in the middle of the map as it moves; a pan of the user's pauses it, the follow button resumes it                                                                                      | `follow`, `followBearing`                   | lock on, chase camera                |
| marker             | a place the app marks on the map with content of its own, rendered from the app's template at the place and kept there as the view moves                                                                  | `markers`, `NeatMapMarker`, `neatMapMarker` | annotation, custom marker            |
| pin                | a named place on the map with a label and an optional icon or image, drawn above the coordinate the app supplies                                                                                         | `pins`, `NeatMapPin`                      | place marker, POI marker             |
| follow button      | the map's own button while its camera does not track the object it follows: "Back to car 1" after a pan paused it, "Turn with car 1" after a turn stopped it turning with it                              | `followControl`, `followState`              | back button, recenter button         |
| map region command | the kit's command that cuts an app's own map tiles, the base map, the extras and with `--terrain` the terrain, for one or more shapes or named regions                                                    | `npx neat-map-region`                       | tile cutter, region tool             |
| north button       | the map's own button, in its top right corner while an interactive map is turned, that turns it back to north; its needle points north                                                                    | `northControl`, `turnNorth()`               | compass, reset bearing               |
| 3D model           | a glTF file (`.glb` or `.gltf`) the map draws for a label's objects while it is tilted, stretched to each object; not a two-way `model()`                                                                 | `models`                                    | mesh, asset                          |
| terrain            | the relief under the map, from elevation tiles the app names: hillshade on every tilt, and a mesh the base map stands on while the map is tilted; null by default, then nothing of it is fetched or drawn | `terrain`, `NeatMapTerrain`                 | elevation, DEM, topography           |
| hillshade          | the shading of the terrain's slopes, in the theme's shadow, highlight and accent colors, drawn under the water in `full` and `quiet`                                                                      | `--neat-map-hillshade-*`                    | relief shading, shaded relief        |
| elevation          | the height of the ground above the sea at a position, in meters, as the terrain gives it with its exaggeration; a 3D object stands on the elevation under its center                                      | `elevation`                                 | height, altitude                     |

## Video

| Name                 | What it is                                                                                                                              | In the code                                       | Others say                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------ |
| tile                 | one stream's video with its overlays and bar                                                                                            | `neat-video-tile`                                 | player, video panel                              |
| tile grid            | tiles laid out together                                                                                                                 | `neat-tile-grid`                                  | video wall, mosaic                               |
| stream               | the video a tile plays                                                                                                                  | `stream`, `NeatTileSource.stream`                 | feed, source                                     |
| encoded frames       | a source's pictures one at a time, each encoded (JPEG), which the tile decodes and draws, for video the browser cannot play as a stream | `frames`, `NeatEncodedFrames`, `NeatEncodedFrame` | MJPEG, image stream, frame feed                  |
| channel              | which of a pipeline's streams a tile shows                                                                                              | `channel`                                         |                                                  |
| video box            | the rectangle of the picture inside the tile, letterbox left out                                                                        | `NeatVideoBox`, `videoBox`                        | viewport                                         |
| overlay              | what the tile draws over the picture from a message: detections, poses, labels                                                          | `NeatOverlay*`                                    | annotation, layer                                |
| track                | a detection the tracking overlay follows from frame to frame, under one id                                                              | `tracking`, `id`                                  | tracklet, object                                 |
| class color          | a label's color, the same on every tile of a page and in its bird's-eye view                                                            | `colorOf`                                         | label color, identity color                      |
| label plate          | the dark backing an overlay's label is drawn on, its text in the class color                                                            | `drawLabelPlate`                                  | label background, caption box                    |
| rotated box          | a detection's box turned by an angle; `bbox` stays its upright extent                                                                   | `oriented_bbox`                                   | oriented box, OBB, tilted box                    |
| flip vertical        | the tile's picture and overlays turned top to bottom, text upright; with mirror, turned 180°                                            | `flipVertical`                                    | rotate, upside down                              |
| bar                  | the line along the tile's bottom: its label, status and chips                                                                           | `bars`                                            | footer, status bar                               |
| notice               | what keeps a tile's stream from showing as it should, in words                                                                          | `notice`, `noticeTone`                            | tile state, state overlay, no signal             |
| Insight channel      | one Insight channel's video and metadata over WebRTC, as a tile's source                                                                | `neatInsightChannel`                              | channel source, WebRTC source                    |
| offer address        | where the browser posts its WebRTC offer: Insight's route or the app's relay                                                            | `offer`                                           | signaling URL, offer URL                         |
| relay                | the app's own route that passes the offer on to Insight and its answer back                                                             | `offer`                                           | proxy                                            |
| region of interest   | a part of the picture the app includes or excludes, drawn as a polygon                                                                  | `NeatRoiPolygon`, `regions`                       | ROI (in prose: say it once), zone, mask, polygon |
| inclusion, exclusion | a region's type: a part the app looks at, or one it leaves out                                                                          | `NeatRoiDrawMode`                                 | allow zone, deny zone                            |

## Chat

| Name               | What it is                                                                                                                   | In the code                              | Others say                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------- |
| transcript         | a conversation with a model, drawn from the app's messages: the visitor's questions and the replies                          | `neat-chat-transcript`                   | chat log, conversation, thread              |
| message            | one turn of the transcript: a question or a reply, with its text, pictures and state                                         | `NeatChatMessage`                        | turn, bubble (for its look)                 |
| reply              | a message of the model's (`role: 'assistant'`)                                                                               | `NeatChatMessage`                        | answer, completion, response                |
| message box        | where the visitor writes a question, attaches pictures, sends it, or stops a reply                                           | `neat-message-box`                       | composer, input bar, prompt box             |
| picture            | an image attached to a question, shown as a thumbnail in the message box and in its message                                  | `NeatChatPicture`                        | attachment, image, upload                   |
| draft              | what the message box sends: its text and pictures                                                                            | `NeatChatDraft`                          | prompt, input                               |
| glow               | the message box's animated border while the board works on a reply: comet, steady comet, glow ring (`ring`), aurora or sheen | `glow`, `NeatMessageBoxGlow`             | halo, loading border                        |
| Latest             | the button that brings a transcript scrolled up back to the newest text, which it then follows again                         | `neat-chat-transcript`                   | jump to bottom, scroll to end               |
| streamed reply     | a reply that arrives as it is written, one `data:` line per piece, from a POST                                               | `neatStreamPost`                         | SSE response, streaming fetch               |
| event stream       | an app server's server-sent events, each a JSON object with a `type`                                                         | `NeatEventStream`                        | SSE, EventSource                            |
| Markdown           | text with light markup (headings, lists, code, tables), as a model writes its replies; drawn as prose                        | `neat-markdown`                          | rich text                                   |
| piece              | what one write of a streamed reply adds, the model's token or a few                                                          | `ShownPiece` (internal)                  | token (in the kit a token is a theme value) |
| text motion        | how a streaming reply's newest text appears: plain, focus, decrypt, reverse explosion, token flash, drop-in, word cloud      | `textMotion`, `motion`, `NeatTextMotion` | token animation, typing effect              |
| word cloud         | the text motion whose words float under the reply's end, one flying into place with each piece                               | `'word-cloud'`, `cloudWords`, `cloudBox` |                                             |
| picture flight     | patches of a question's pictures flying into the reply's orb while they are read, in any picture motion                      | `pictureFlight`, `flight`                | data into the model                         |
| picture motion     | how a question's pictures show the board reading them until the first word: coming into focus, beam and patches, viewfinder  | `pictureMotion`, `NeatPictureMotion`     | scan effect                                 |
| picture viewer     | a picture of the conversation shown whole over the transcript, from its Expand button, until Close or Escape                 | `neatExpand` on its frame                | lightbox                                    |
| orb and clock      | a waiting reply's placeholder, a turning orb and the seconds since the reply began to wait                                   | `neat-chat-transcript`                   | spinner, thinking indicator                 |
| push-to-talk       | the button the visitor holds, or taps to start and tap to stop, to ask by voice: idle, recording, transcribing               | `neat-push-to-talk`                      | mic button, record button                   |
| recording          | what push-to-talk gives the app, one `Blob` of the browser's audio (WebM/Opus in Chrome)                                     | `recorded`, `recording`                  | audio clip, voice note                      |
| listening motion   | how the voice shows while it is recorded: in the message box, radial                                                         | `listeningMotion`, `NeatListeningMotion` | voice visualizer                            |
| heard question     | a question the visitor spoke; its text is what speech-to-text heard, and it arrives deciphered                               | `heard`                                  | transcription, voice message                |
| camera dialog      | the dialog the message box's Camera button opens, with the camera's live preview and Take; it gives back a picture           | `neat-message-box`, `camera`             | webcam capture, photo picker                |
| speakable sentence | a sentence of a reply as read aloud speaks it, its words without Markdown and its range in the text                          | `neatSpeakable`, `NeatSpeakableSentence` | utterance, TTS chunk                        |
| speech             | the sentence of a reply being said now, with its audio and when it began                                                     | `NeatSpeech`, `speech`                   | playback state                              |
| speaking motion    | how a reply being read aloud shows how far the voice got: sentence, equalizer, waveform                                      | `speakingMotion`, `NeatSpeakingMotion`   | read-along highlight                        |

## Grid

| Name        | What it is                                                                                                                                                           | In the code                        | Others say                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------- |
| grid        | a layout part that places its cells in columns and rows; not the bird's-eye view's grid of values, nor the video tile grid                                           | `neat-grid`, `NeatGrid`            | layout grid, dashboard, board |
| cell        | a child the grid places, by the name its `neatGridCell` gives it; not a heatmap's cell, nor the bird's-eye view grid's `cells`                                       | `neatGridCell`                     | item, widget                  |
| area        | a named rectangle of a grid's places, which the cell of that name fills; one name written in neighboring places spans them; not the bird's-eye view's filled polygon | `areas`                            | slot, region                  |
| track       | one column or one row of a grid                                                                                                                                      | `columns`, `rows`, `NeatGridTrack` | lane                          |
| grid layout | an arrangement of the grid from a width of the grid on, given as a `minWidth` and the arrangement                                                                    | `NeatGridLayout`, `layouts`        | breakpoint, media query       |

## Dock

| Name            | What it is                                                                                                                         | In the code                     | Others say                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ----------------------------------- |
| dock            | a layout part whose panels the user arranges, in groups side by side and one over another, as in an editor                         | `neat-dock`, `NeatDock`         | docking layout, workspace, dockview |
| panel           | one view of a dock: a component of the app's, shown as a tab of a group; not a dialog's panel, nor the aside                       | `NeatDockPanel`                 | pane, view, window                  |
| panel type      | the key that names a panel's component in the dock's `panelTypes`                                                                  | `type`, `NeatDockPanelTypes`    | component name, kind                |
| group           | the panels of a dock that share one place, one in front and the others behind their tabs; not a diagram's group                    | `tabs` in `NeatDockNode`        | tab group, tabset, pane             |
| group header    | the strip at a group's top: its tabs, each with its close button, then the group's header buttons, "Float" and "Maximize"          | `DockHeaderActions`             | tab bar, title bar                  |
| floating group  | a group in a window over the dock, which the user moves and resizes; its "Dock" button puts it back, at the dock's right edge      | `floating`                      | floating window, undocked panel     |
| maximized group | a group that fills the dock, the others hidden behind it until its "Restore" button                                                | `maximized`                     | zoomed, full screen                 |
| default layout  | the arrangement a dock starts from and `reset()` brings back: rows and columns of groups                                           | `defaultLayout`, `NeatDockNode` | preset, initial layout              |
| saved layout    | the layout a dock keeps in the browser under its `storageKey` and starts from on the next visit, until `reset()`                   | `storageKey`                    | persisted layout, stored state      |
| share           | the relative size of a child of a default layout's row or column                                                                   | `shares`                        | weight, ratio, flex                 |
| menu entry      | a panel the dock's Panels menu offers, with the menu's text for it; not an entry point                                             | `NeatDockEntry`, `entries`      | menu item                           |

## Words for shapes, not things

**Name the thing, not its shape.** A diagram block, a BEV object and a detection all have a box, but
none of them _is_ "the box". Write "the block", "the object", "the detection", and keep "box" for
its rectangle ("the object's box turns with its heading") or for a CSS box ("the host's box").
Why: "box" alone could be any of a dozen things on a page, and a reader has to guess which.
