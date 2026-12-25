import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/** What the region says; its `id` makes the same words said again a new announcement. */
interface Announcement {
  readonly id: number;
  readonly text: string;
}

/**
 * A polite live region, out of sight, that says what `say` is given: the transcript's finished
 * replies and the quick replies of both the transcript and the message box. Each announcement is
 * a new element, so the same words said twice ("4 suggestions" for the next question) are heard
 * twice; a region whose text stayed the same would be silent. Internal to the chat parts.
 */
@Component({
  selector: 'neat-chat-live-region',
  host: { class: 'sr-only', 'aria-live': 'polite' },
  template: `
    @for (announcement of said(); track announcement.id) {
      <span>{{ announcement.text }}</span>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatLiveRegion {
  /** What the region says, as a list of none or one. */
  protected readonly said = signal<readonly Announcement[]>([]);
  private count = 0;

  /** Says `text`, as a new announcement even when the words are the last ones. */
  say(text: string): void {
    this.said.set([{ id: ++this.count, text }]);
  }
}
