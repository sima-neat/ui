import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatSuggestion,
} from '@sima-palette/ui/chat';

/** The cars the board sees, by their number: a crop of each, and what it calls it. */
const CARS = [
  { label: '1', image: 'examples/car-1.svg', name: 'the red sedan' },
  { label: '2', image: 'examples/car-2.svg', name: 'the blue hatchback' },
  { label: '3', image: 'examples/car-3.svg', name: 'the white van' },
  { label: '4', image: 'examples/car-4.svg', name: 'the dark pickup truck' },
] as const;

/**
 * The board's question, with a suggestion per car: its picture above its number, and what the
 * board calls it as the description a screen reader says after the number.
 */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  suggestions: CARS.map(({ label, image, name }) => ({
    label,
    image,
    description: name,
    value: name,
  })),
  suggestionsLabel: 'Which car',
};

/**
 * Suggestions with pictures: the board offers a crop of each car it sees, so the visitor picks by
 * looking rather than by number. A suggestion with an `image` lays its group out as tiles, each the
 * picture above its label. The label is the button's name, which a voice command says ("click 3"),
 * and each suggestion's `description` tells a screen reader which car it is ("3, the white van"),
 * as the message's `suggestionsLabel` names the group ("Which car"). The app hands the pictures
 * over as any address an `img` shows (a crop from the board would come as a data URL).
 *
 * @gallery
 */
@Component({
  selector: 'app-pictures-under-a-message',
  imports: [NeatChatTranscript],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-pictures-under-a-message.example.html',
  styleUrl: './pictures-under-a-message.example.css',
})
export class PicturesUnderAMessage {
  protected readonly messages = signal<readonly NeatChatMessage[]>([
    { id: 'ask', role: 'user', text: 'Follow the car' },
    QUESTION,
  ]);

  protected answer(suggestion: NeatSuggestion): void {
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: suggestion.label },
      { id: 'following', role: 'assistant', text: `Following ${String(suggestion.value)}.` },
    ]);
  }
}
