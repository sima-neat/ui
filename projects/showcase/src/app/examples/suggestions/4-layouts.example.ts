import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NeatSuggestions, type NeatSuggestion } from '@sima-palette/ui/chat';

/**
 * How a group lays itself out, here in a column as narrow as a phone's. By default (`auto`) the
 * suggestions flow in a row that wraps onto the next line, each button as wide as its label; a
 * label wider than the place wraps inside its button, even inside a word as long as a recording's
 * id. Any suggestion with an image makes the group tiles, a placeholder where a suggestion has
 * none. `auto` never picks a column: an app that wants one button per line, across the width,
 * asks for it with `layout` (`NeatSuggestionsLayout`), as the last group does.
 */
@Component({
  selector: 'app-layouts',
  imports: [NeatSuggestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './4-layouts.example.html',
  styleUrl: './layouts.example.css',
})
export class Layouts {
  protected readonly row: readonly NeatSuggestion[] = [
    { label: 'Play it', value: 'play' },
    { label: 'Stop following', value: 'stop' },
    {
      label: 'Recording 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
      value: 'recording-9f86d081',
    },
  ];
  protected readonly pictures: readonly NeatSuggestion[] = [
    { label: 'Red sedan', image: 'examples/car-1.svg', value: 1 },
    { label: 'Blue hatchback', image: 'examples/car-2.svg', value: 2 },
    { label: 'Someone else', value: 'other' },
  ];
  protected readonly questions: readonly NeatSuggestion[] = [
    { label: 'What is the red car doing?', value: 'red' },
    { label: 'How many people are crossing?', value: 'people' },
    { label: 'Show the last minute again', value: 'replay' },
  ];
}
