import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
  NeatChatTranscript,
  type NeatChatMessage,
  type NeatQuickReply,
} from '@sima-palette/ui/chat';

/** The cars the board sees, by their number: a crop of each, and what it calls it. */
const CARS = [
  { label: '1', image: 'examples/car-1.svg', name: 'the red sedan' },
  { label: '2', image: 'examples/car-2.svg', name: 'the blue hatchback' },
  { label: '3', image: 'examples/car-3.svg', name: 'the white van' },
  { label: '4', image: 'examples/car-4.svg', name: 'the dark pickup truck' },
] as const;

/** The board's question, with a reply per car: its picture above its number. */
const QUESTION: NeatChatMessage = {
  id: 'which-car',
  role: 'assistant',
  text: 'I see 4 cars. Which one?',
  replies: CARS.map(({ label, image, name }) => ({ label, image, value: name })),
};

/**
 * Quick replies with pictures: the board offers a crop of each car it sees, so the visitor picks by
 * looking rather than by number. A reply with an `image` lays its group out as tiles, each the
 * picture above its label; the label is the picture's alternative text too. The app hands the
 * pictures over as any address an `img` shows (a crop from the board would come as a data URL).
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

  protected answer(reply: NeatQuickReply): void {
    this.messages.update((messages) => [
      ...messages,
      { id: 'answer', role: 'user', text: reply.label },
      { id: 'following', role: 'assistant', text: `Following ${String(reply.value)}.` },
    ]);
  }
}
