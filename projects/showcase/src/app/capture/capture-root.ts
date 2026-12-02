import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NeatToastHost } from '@sima-palette/ui/toast';

/**
 * The root of the showcase's capture app, which shows one example alone on its capture route for
 * the docs' pictures, with no shell around it: the router's outlet, and the toast host every root
 * renders once, for an example that shows toasts.
 */
@Component({
  imports: [NeatToastHost, RouterOutlet],
  selector: 'app-root',
  template: '<router-outlet /><neat-toast-host />',
})
export class CaptureRoot {}
