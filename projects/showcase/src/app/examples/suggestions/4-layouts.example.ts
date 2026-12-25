import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatSuggestions, type NeatSuggestion } from '@sima-palette/ui/chat';

/**
 * How a group lays itself out by default (`auto`), here in a column as narrow as a phone's: short
 * labels side by side, wrapping onto the next line; a label longer than
 * `NEAT_SUGGESTION_LONG_LABEL` characters makes the group a column, and a label too long for its
 * line wraps inside its button, even inside a word as long as a recording's id; any suggestion
 * with an image makes the group tiles, a placeholder where a suggestion has none. The app can force
 * a layout with `layout` (`NeatSuggestionsLayout`).
 */
@Component({
  selector: 'app-layouts',
  imports: [NeatSuggestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-layouts.example.html',
  styleUrl: './layouts.example.css',
})
export class Layouts {
  protected readonly short: readonly NeatSuggestion[] = [
    { label: 'Yes', value: true },
    { label: 'No', value: false },
    { label: 'Not sure', value: null },
    { label: 'Show me first', value: 'show' },
  ];
  protected readonly long: readonly NeatSuggestion[] = [
    {
      label: 'Recording 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      value: 'recording-9f86d081',
    },
    { label: 'Stop following', value: 'stop' },
  ];
  protected readonly pictures: readonly NeatSuggestion[] = [
    { label: 'Red sedan', image: 'examples/car-1.svg', value: 1 },
    { label: 'Blue hatchback', image: 'examples/car-2.svg', value: 2 },
    { label: 'Someone else', value: 'other' },
  ];
}
