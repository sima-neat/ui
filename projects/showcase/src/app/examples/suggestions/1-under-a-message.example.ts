import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** The board's question, with the suggestions the visitor can tap instead of typing. */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  suggestions: [
    { label: '1', value: 1 },
    { label: '2', value: 2 },
    { label: '3', value: 3 },
    { label: '4', value: 4 },
    { label: 'All of them', value: 'all' },
  ],
  suggestionsLabel: 'Which car',
};

/**
 * Suggestions under a message: the board asks which car to follow and offers the numbers of the
 * cars it sees. Short labels sit side by side. Tap one, or reach it with Tab and press Enter: the
 * app sends its label as the visitor's answer and the board replies. The tapped suggestion stays
 * marked and the group takes no more taps, since the conversation has moved on. The message's
 * `suggestionsLabel` names the group for a screen reader ("Which car"); its `suggestionsLayout`
 * would force a layout.
 */
@Component({
  selector: 'app-under-a-message',
  imports: [NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './1-under-a-message.example.html',
  styleUrl: './under-a-message.example.css',
})
export class UnderAMessage {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'ask', role: 'user', text: 'Follow the car' },
    QUESTION,
  ]);

  protected answer(suggestion: NeatSuggestion): void {
    const text =
      suggestion.value === 'all' ? 'Following all 4 cars.' : `Following car ${suggestion.label}.`;
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: suggestion.label },
      { id: 'following', role: 'assistant', text },
    ]);
  }
}
