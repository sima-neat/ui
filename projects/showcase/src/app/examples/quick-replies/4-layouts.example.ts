import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatQuickReplies, type NeatQuickReply } from '@sima-palette/ui/chat';

/**
 * How a group lays itself out by default (`auto`), here in a column as narrow as a phone's: short
 * labels side by side, wrapping onto the next line; a label longer than
 * `NEAT_QUICK_REPLY_LONG_LABEL` characters makes the group a column, and a label too long for its
 * line wraps inside its button, even inside a word as long as an address; any reply with an image
 * makes the group tiles, a placeholder where a reply has none. The app can force a layout with
 * `layout` (`NeatQuickRepliesLayout`).
 */
@Component({
  selector: 'app-layouts',
  imports: [NeatQuickReplies],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-layouts.example.html',
  styleUrl: './layouts.example.css',
})
export class Layouts {
  protected readonly short: readonly NeatQuickReply[] = [
    { label: 'Yes', value: true },
    { label: 'No', value: false },
    { label: 'Not sure', value: null },
    { label: 'Show me first', value: 'show' },
  ];
  protected readonly long: readonly NeatQuickReply[] = [
    {
      label: 'https://board.local/recordings/camera-3/2026-12-25T10-42-07Z/clip-000412.mp4',
      value: 'clip-000412',
    },
    { label: 'Stop following', value: 'stop' },
  ];
  protected readonly pictures: readonly NeatQuickReply[] = [
    { label: 'Red sedan', image: 'examples/car-1.svg', value: 1 },
    { label: 'Blue hatchback', image: 'examples/car-2.svg', value: 2 },
    { label: 'Someone else', value: 'other' },
  ];
}
