import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  NeatMessageBox,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** What the visitor could ask next, each with the pretend board's answer as its value. */
const SUGGESTIONS: readonly NeatSuggestion<string>[] = [
  {
    label: 'Describe the truck in more detail',
    value: 'A blue box truck with a white cab, waiting at the crossing behind the train.',
  },
  { label: 'How many cars are there?', value: 'Four cars: two in each lane.' },
  { label: 'Follow the blue truck', value: 'Following the blue truck.' },
];

/**
 * Suggestions above the message box, under a heading (`suggestionsLabel`): questions the visitor
 * could ask next, or starters when a chat begins. They flow in a row, each button as wide as its
 * question, wrapping onto the next line, so the box stays compact. Tap one: the app sends it as a
 * question and takes the suggestions away; a typed question takes them away too.
 */
@Component({
  selector: 'app-above-the-message-box',
  imports: [NeatChatTranscript, NeatMessageBox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-above-the-message-box.example.html',
  styleUrl: './above-the-message-box.example.css',
})
export class AboveTheMessageBox {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'q1', role: 'user', text: 'What is in the picture?' },
    {
      id: 'a1',
      role: 'assistant',
      text: 'A street with a light-rail train, several cars and a blue truck at a crossing.',
    },
  ]);
  protected readonly suggestions = signal<readonly NeatSuggestion[]>(SUGGESTIONS);

  /** A suggestion's value is the answer here; an app's could be anything it needs. */
  protected choose(suggestion: NeatSuggestion): void {
    this.ask(suggestion.label, String(suggestion.value));
  }

  protected ask(
    question: string,
    answer = 'This pretend board answers its suggestions only.',
  ): void {
    const turn = this.messages().length;
    this.suggestions.set([]);
    this.messages.update((messages) => [
      ...messages,
      { id: `q${turn}`, role: 'user', text: question },
      { id: `a${turn}`, role: 'assistant', text: answer },
    ]);
  }
}
