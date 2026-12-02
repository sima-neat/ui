import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NeatCode, NeatPage, NeatProse } from '@sima-palette/ui';
import { NeatCallout } from '@sima-palette/ui/callout';
import { NeatCodeBlock } from '@sima-palette/ui/code-block';
import { GROUPS } from '../docs/topics';

/*
 * The steps' code, exported for the page's spec, which holds it to the kit as it is: the package's
 * name, the stylesheet's export, the favicon the package ships, and each part imported from the
 * entry that exports it.
 */

/** Step 1: the package from npm, as the kit's README has apps install it. */
export const INSTALL = 'npm install @sima-palette/ui';

/** Step 2: the kit's providers, configured once in the app's config. */
export const APP_CONFIG = `import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideNeatTitles, provideNeatUi } from '@sima-palette/ui';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [provideRouter(routes), provideNeatUi(), provideNeatTitles('My demo')],
};`;

/** Step 3: the kit's stylesheet in the build's styles, before the app's own. */
export const STYLES = `"styles": ["@sima-palette/ui/styles/neat-ui.css", "src/styles.css"]`;

/** Step 4, in `angular.json`: the build's assets, the app's own and the kit's favicon. */
export const ICON_ASSETS = `"assets": [
  { "glob": "**/*", "input": "public" },
  { "glob": "favicon.svg", "input": "node_modules/@sima-palette/ui/assets" }
]`;

/** Step 4, in `index.html`: the link to the kit's favicon, in place of Angular's. */
export const ICON_LINK = `<link rel="icon" type="image/svg+xml" href="favicon.svg" />`;

/** Step 5: the root component, the app in the shell and the toast host beside it. */
export const APP_COMPONENT = `import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NeatNavItem, NeatShell } from '@sima-palette/ui';
import { NeatToastHost } from '@sima-palette/ui/toast';

@Component({
  selector: 'app-root',
  imports: [NeatShell, NeatToastHost, RouterOutlet],
  template: \`
    <neat-shell appName="My demo" [navItems]="navItems">
      <router-outlet />
    </neat-shell>
    <neat-toast-host />
  \`,
})
export class App {
  protected readonly navItems: NeatNavItem[] = [
    { label: 'Overview', icon: 'stats', path: '/overview' },
    { label: 'Media', icon: 'media', path: '/media' },
  ];
}`;

/** Where to go next: each group of the docs, with what it holds. */
const NEXT = GROUPS.map((group) => ({
  label: group.label,
  path: `/${group.id}`,
  holds: (group.topics ?? group.categories).map((each) => each.label).join(', '),
}));

/**
 * How an app starts on the kit, the page the showcase opens on: the package, the providers, the
 * stylesheet, the favicon and the shell, a note for coding agents, and the way on to the docs. A page of the
 * showcase's own, in no group: Getting started's Quick start, beside its Tutorial.
 */
@Component({
  selector: 'app-getting-started-page',
  imports: [NeatCallout, NeatCode, NeatCodeBlock, NeatPage, NeatProse, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <neat-page>
      <div class="guide" neatProse>
        <p class="lead">
          An Angular app on <code neatCode>&#64;sima-palette/ui</code> in five steps. The kit is a
          package on npm, so a build never needs the kit's checkout. New to Angular or Node.js? The
          <a routerLink="/getting-started/tutorial">Tutorial</a>
          builds a first app step by step.
        </p>
        <ol class="steps">
          <li>
            <h2>Add the package</h2>
            <p>Install the kit from npm:</p>
            <neat-code-block [code]="install" overflow="scroll" copy="install command" />
            <p>
              To try a build of the kit that is not released, run
              <code neatCode>npm run build</code> in the kit's checkout and install its
              <code neatCode>dist/neat-ui</code> folder instead, without saving it to the app's
              manifest:
              <code neatCode
                >npm install &lt;neat-ui&gt;/dist/neat-ui --no-save --install-links</code
              >. Each branch of the kit but <code neatCode>main</code> has a build of its own, its
              latest push, on the kit's GitHub, for an app's branch to try before a release:
              <code neatCode
                >npm install
                https://github.com/sima-neat/ui/releases/download/dev-&lt;branch&gt;/sima-palette-ui-dev.tgz</code
              >, its version <code neatCode>&lt;version&gt;-dev.&lt;commit&gt;</code>; install it
              again to take a newer push. A pre-release, such as
              <code neatCode>0.50.0-next.1</code>, goes to npm under the tag
              <code neatCode>next</code> (<code neatCode
                >npm install &#64;sima-palette/ui&#64;next</code
              >), which exists only once a pre-release has been published and may name a version
              older than the latest release.
            </p>
          </li>
          <li>
            <h2>Provide the kit</h2>
            <p>
              In <code neatCode>app.config.ts</code>: <code neatCode>provideNeatUi()</code> applies
              the stored color scheme before the first render, and
              <code neatCode>provideNeatTitles</code> titles the browser tab
              <code neatCode>My demo · &lt;page&gt;</code> from each route's title.
            </p>
            <neat-code-block [code]="appConfig" overflow="scroll" copy="app config" />
          </li>
          <li>
            <h2>Import the stylesheet</h2>
            <p>
              In <code neatCode>angular.json</code>, the app's build options list the kit's compiled
              stylesheet before the app's own. It holds the theme and every style the kit's parts
              use, so the app needs no Tailwind.
            </p>
            <neat-code-block [code]="styles" overflow="scroll" copy="styles entry" />
          </li>
          <li>
            <h2>Use the kit's icon</h2>
            <p>
              The browser tab shows the SiMa.ai mark, which the package ships. In
              <code neatCode>angular.json</code>, the build's assets copy it beside the app's own
              files:
            </p>
            <neat-code-block [code]="iconAssets" overflow="scroll" copy="assets entry" />
            <p>
              In <code neatCode>src/index.html</code>, this link takes the place of Angular's, and
              the app's <code neatCode>public/favicon.ico</code> goes:
            </p>
            <neat-code-block [code]="iconLink" overflow="scroll" copy="icon link" />
          </li>
          <li>
            <h2>Put the app in the shell</h2>
            <p>
              The root component renders <code neatCode>neat-shell</code> with the app's pages in
              its rail (<code neatCode>navItems</code>) and the router outlet inside, and
              <code neatCode>neat-toast-host</code> once, beside the shell, never inside it.
            </p>
            <neat-code-block [code]="appComponent" overflow="scroll" copy="root component" />
          </li>
        </ol>
        <neat-callout heading="For coding agents" [headingLevel]="2">
          The kit's rules for an app, each with its reason, are in the section "Using the kit in an
          app" of <code neatCode>node_modules/@sima-palette/ui/README.md</code>: import UI only from
          the kit, one entry per part, pages in the rail, a page's sub-pages as its rail item's
          children, more in the page nav, never tabs that change the address, the kit's icon names
          and curve names first, the computer beside the board called the host, and propose a kit
          change instead of a workaround. Point the agent at it before it writes UI. The
          repository's <code neatCode>AGENTS.md</code> is for working on the kit itself.
        </neat-callout>
        <section class="showcase-section" aria-labelledby="next">
          <h2 id="next">Where next</h2>
          <ul class="next">
            @for (group of next; track group.path) {
              <li>
                <a [routerLink]="group.path">
                  <span class="name">{{ group.label }}</span>
                  <span class="showcase-muted">{{ group.holds }}</span>
                </a>
              </li>
            }
          </ul>
        </section>
      </div>
    </neat-page>
  `,
  styleUrls: ['./guide.css', './getting-started.page.css'],
})
export class GettingStartedPage {
  protected readonly install = INSTALL;
  protected readonly appConfig = APP_CONFIG;
  protected readonly styles = STYLES;
  protected readonly iconAssets = ICON_ASSETS;
  protected readonly iconLink = ICON_LINK;
  protected readonly appComponent = APP_COMPONENT;
  protected readonly next = NEXT;
}
