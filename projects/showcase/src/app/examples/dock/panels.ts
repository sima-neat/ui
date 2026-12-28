import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NeatDetails } from '@sima-palette/ui/details';
import type { NeatDockEntry, NeatDockPanel, NeatDockPanelTypes } from '@sima-palette/ui/dock';

/**
 * A camera's panel. An app's would show the camera's video; this one names the camera on the muted
 * fill. Which camera is a signal input, which the dock sets from the panel's `inputs`.
 */
@Component({
  selector: 'app-camera-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `<p class="picture">{{ camera() }} camera</p>`,
})
export class CameraPanel {
  /** The camera shown. */
  readonly camera = input.required<string>();
}

/** The flight's status: a few facts. */
@Component({
  selector: 'app-status-panel',
  imports: [NeatDetails],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <dl neatDetails>
      <dt>Mission</dt>
      <dd>Survey 3</dd>
      <dt>Battery</dt>
      <dd>82 %</dd>
      <dt>Altitude</dt>
      <dd>40 m</dd>
    </dl>
  `,
})
export class StatusPanel {}

/** The flight's events, oldest first. */
@Component({
  selector: 'app-log-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './panels.css',
  template: `
    <ol class="log">
      <li><time>12:00:04</time> Took off</li>
      <li><time>12:00:31</time> Reached 40 m</li>
      <li><time>12:01:12</time> Started the survey</li>
    </ol>
  `,
})
export class LogPanel {}

/** The examples' panel components, by panel type. */
export const PANEL_TYPES: NeatDockPanelTypes = {
  camera: CameraPanel,
  status: StatusPanel,
  log: LogPanel,
};

/** The examples' panels: two cameras of one panel type, with different inputs, and two more. */
export const DOWN: NeatDockPanel = {
  id: 'down',
  title: 'Down camera',
  type: 'camera',
  inputs: { camera: 'Down' },
};
export const FRONT: NeatDockPanel = {
  id: 'front',
  title: 'Front camera',
  type: 'camera',
  inputs: { camera: 'Front' },
};
export const STATUS: NeatDockPanel = { id: 'status', title: 'Status', type: 'status' };
export const LOG: NeatDockPanel = { id: 'log', title: 'Log', type: 'log' };

/** The panels the examples' Panels menu offers, each with its text there. */
export const ENTRIES: readonly NeatDockEntry[] = [
  { ...DOWN, label: 'Camera ▸ Down' },
  { ...FRONT, label: 'Camera ▸ Front' },
  { ...STATUS, label: 'Status' },
  { ...LOG, label: 'Log' },
];
