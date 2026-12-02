import { ApplicationConfig } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { SHOWCASE_PROVIDERS } from '../app.config';
import { captureRoutes } from '../docs/docs-routes';
import { GROUPS } from '../docs/topics';

/**
 * The capture app's configuration: the examples' capture routes alone, each page taking its
 * example from the route's data as its input.
 */
export const captureConfig: ApplicationConfig = {
  providers: [
    ...SHOWCASE_PROVIDERS,
    provideRouter(captureRoutes(GROUPS), withComponentInputBinding()),
  ],
};
