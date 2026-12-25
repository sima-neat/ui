import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatSuggestions, type NeatSuggestion } from '@sima-palette/ui/chat';

/**
 * `neat-suggestions` on its own, outside the transcript and the message box: the app keeps the
 * suggestion tapped, shows it as `chosen` and sets `disabled`, so the group takes one answer and
 * stays in view, the chosen suggestion pressed, the rest dimmed. Ask again clears both.
 *
 * @play click neat-suggestions button:nth-of-type(2)
 * @hide .again
 */
@Component({
  selector: 'app-one-answer',
  imports: [NeatButton, NeatSuggestions],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './5-one-answer.example.html',
  styleUrl: './one-answer.example.css',
})
export class OneAnswer {
  protected readonly cars: readonly NeatSuggestion<number>[] = [
    { label: '1', value: 11 },
    { label: '2', value: 12 },
    { label: '3', value: 13 },
    { label: '4', value: 14 },
  ];
  protected readonly picked = signal<NeatSuggestion<number> | null>(null);
}
