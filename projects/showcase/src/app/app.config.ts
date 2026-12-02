import {
  ApplicationConfig,
  EnvironmentProviders,
  provideBrowserGlobalErrorListeners,
  Provider,
} from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideNeatTitles, provideNeatUi } from '@sima-palette/ui';
import { routes } from './app.routes';
import { DOCS_TOPIC_OF } from './docs/docs-context';
import { partTopicPath } from './docs/docs-routes';
import { GROUPS } from './docs/topics';

/** What the showcase and its capture app (`captureConfig`) both provide, beside their routes. */
export const SHOWCASE_PROVIDERS: (Provider | EnvironmentProviders)[] = [
  provideBrowserGlobalErrorListeners(),
  provideNeatTitles('neat-ui showcase'),
  provideNeatUi(),
];

export const appConfig: ApplicationConfig = {
  providers: [
    ...SHOWCASE_PROVIDERS,
    provideRouter(
      routes,
      // The docs page reads its topic and page nav from the route's data and resolvers as inputs.
      withComponentInputBinding(),
    ),
    { provide: DOCS_TOPIC_OF, useValue: partTopicPath(GROUPS) },
  ],
};
