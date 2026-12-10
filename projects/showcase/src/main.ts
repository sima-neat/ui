import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { CaptureRoot } from './app/capture/capture-root';
import { captureConfig } from './app/capture/capture.config';
import { CAPTURE } from './app/docs/docs-routes';

// Only the docs' capture tool opens a capture route, always by a full load, so the address picks
// the app once: an example alone, or the showcase in its shell. The path is read below the
// document's base, so a showcase served under a path (GitHub Pages' /ui/) tells them apart too.
const capture = location.pathname.startsWith(new URL(`${CAPTURE}/`, document.baseURI).pathname);

(capture
  ? bootstrapApplication(CaptureRoot, captureConfig)
  : bootstrapApplication(App, appConfig)
).catch((err) => console.error(err));
