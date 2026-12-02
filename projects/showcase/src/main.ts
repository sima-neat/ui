import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { CaptureRoot } from './app/capture/capture-root';
import { captureConfig } from './app/capture/capture.config';
import { CAPTURE } from './app/docs/docs-routes';

// Only the docs' capture tool opens a capture route, always by a full load, so the address picks
// the app once: an example alone, or the showcase in its shell.
const capture = location.pathname.startsWith(`/${CAPTURE}/`);

(capture
  ? bootstrapApplication(CaptureRoot, captureConfig)
  : bootstrapApplication(App, appConfig)
).catch((err) => console.error(err));
