# @sima-palette/ui

SiMa.ai-branded Angular UI kit for Neat applications. The rules for an app that uses the kit are
under "Using the kit in an app" below; the repository README and AGENTS.md cover working on the kit
itself.

```bash
npm install @sima-palette/ui
```

The repository README's [Quick start](https://github.com/sima-neat/ui#quick-start) sets up an
app on the kit in five steps, and the [showcase](https://sima-neat.github.io/ui/) shows every
component live, with its code and API.

## Using the kit in an app

For app authors and their coding agents: the rules, each with its why.

- **Import UI only from the kit.** Use its components instead of writing your own or reaching for
  another library. Why: each one carries the theme, accessibility and behavior decisions already
  made; a re-implementation drifts from them and from every other app.
- **Import each part from its own entry.** `@sima-palette/ui/video`, `@sima-palette/ui/charts` and
  so on, not everything from `@sima-palette/ui`. Why: the main bundle then carries only the entries
  the shell imports, and a lazy route can keep a heavy part (the video canvas most of all) out of
  it.
- **Navigate with the rail and the page nav, never with tabs.** Pages are the shell's
  rail items (`navItems`); a page's sub-pages are its item's `children`, which unfold under it;
  more than a few sub-pages (about six), groups of them or a level below a sub-page go in the
  page nav, `nav[neatPageNav]`. Never route-linked tabs: `neat-tabs` is only for views
  inside one page that are not addresses. Why: every app navigates the same way, and the kit keeps
  each level reachable on every screen (the collapsed rail opens a page's sub-pages as a menu, a
  phone folds the page nav above the page).
- **Never import a `ɵ` name.** Why: the kit's entries share their internals through the primary
  under that prefix; they are not for apps and may change in any release.
- **Ease with a catalog curve.** Give `neatEased` and `NeatEasedNumber` a name from
  `NEAT_EASINGS` (`ease-in-out`, the default, `ease-out`, `ease-in`, `linear`). A custom function
  only where no name fits. Why: one motion language across apps.
- **Name an icon from the kit's set first.** `neat-icon`'s `name` takes a name from
  `NEAT_ICON_NAMES`; only where none fits, pass a glyph imported from `@sima-palette/ui/lucide`
  (`import { Rocket } from '@sima-palette/ui/lucide'`). Never import `lucide` or `@lucide/angular`
  yourself. Why: the kit's icon library stays swappable, and only the glyphs you import are
  bundled.
- **Call the computer the board works with the host.** In a diagram, a label or any of the app's
  words, the machine on the other side of the Modalix (a laptop, a PC, the workstation a PCIe card
  sits in) is "Host", never the kind of machine it happens to be; the Modalix side is named by its
  board ("DevKit", "PCIe card 0"). Why: the same app runs with any host, and every app names the
  two sides the same way.
- **Never put a CSS `transition` on something `neatEased` moves.** A transition restarted on each
  frame fights the easing.
- **If nothing fits, propose a kit change instead of working around it.** A new component or a new
  input; write down what you need, why the existing parts fall short and the API you would like,
  and raise it with the maintainer. Why: a workaround in one app is invisible to the others and
  hardens into a divergent fork; a kit change is reviewed once and benefits every app.

## Dependencies

`d3-scale` and `d3-shape` (and the d3 packages they depend on) are ISC licensed. Only the
`@sima-palette/ui/charts` entry point uses them, so an app that never imports it does not bundle
them.

Shiki (`@shikijs/primitive`, `@shikijs/engine-javascript`, `@shikijs/langs`, and what they depend
on) is MIT licensed. Only `@sima-palette/ui/code-block` uses it, through dynamic imports: a page
loads the highlighter and a language's grammar the first time a block shows code in that language.
The default languages' grammars are MIT licensed but YAML's, whose TextMate bundle grants every use
without conditions; C++'s grammar embeds GLSL's, which states no license. Add a language with
`provideNeatCodeLanguages(...)` and a dynamic `import('@shikijs/langs/<id>')`, never a static one.

`marked` is MIT licensed and has no dependencies. Only `@sima-palette/ui/markdown` uses it, to read
the Markdown that `neat-markdown` draws with the kit's own parts.

`dockview-core` is MIT licensed and has no dependencies. Only `@sima-palette/ui/dock` uses it, to
lay out the panels of `neat-dock`, so an app that never imports it does not bundle it.

`maplibre-gl` and `pmtiles` are BSD-3-Clause licensed. `pmtiles` depends on `fflate` (MIT); what
`maplibre-gl` depends on is MIT, ISC, BSD-2-Clause or BSD-3-Clause licensed, but for `@maplibre/mlt`
(MIT OR Apache-2.0). Only `@sima-palette/ui/map` uses them, so an app that never imports it does not
bundle them. `three` (three.js, which draws the map's 3D view) is MIT licensed and has no
dependencies; only `@sima-palette/ui/map` uses it too, and an app's bundle gets it as a lazy chunk,
loaded when a map is first tilted. An app that shows a map copies the package's `assets/neat-map`
folder (the label fonts, MapLibre's worker and a 3D model, a sedan from Kenney's Car Kit under CC0,
for `NEAT_MAP_SEDAN`) into its build's assets: `NeatMap`'s doc says how. The package's `planetiler`
folder holds a Planetiler profile, `neat-map-extras.yml`, for an app that cuts its own map tiles
with the details the map draws as `extras`; it is not to be served. The command
`npx neat-map-region` (the package's `bin` folder) cuts both files for one or more areas with
Planetiler, from OpenStreetMap extracts it downloads from Geofabrik or that you give it, and
`npx neat-map-region --help` says how.

## License

Apache-2.0, in `LICENSE`. The package also contains Spartan UI's helm code and styles compiled from
Tailwind CSS, tw-animate-css and the Angular CDK, all MIT licensed: their notices are in
`THIRD-PARTY-NOTICES.md`.

`assets/neat-map` holds a copy of MapLibre GL JS's worker, BSD-3-Clause licensed, with the packages
it bundles, each under its own license (ISC, MIT, BSD-2-Clause, BSD-3-Clause, or MIT OR
Apache-2.0); their notices are in `THIRD-PARTY-NOTICES.md` too. It also holds the label fonts, Noto
Sans Regular, Italic and Bold as MapLibre glyph files, under the SIL Open Font License 1.1, whose
text is beside them in `assets/neat-map/glyphs/OFL.txt`.
