import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { NeatCode, NeatInlineButton } from '@sima-palette/ui';
import { NeatCallout } from '@sima-palette/ui/callout';
import { NeatCodeBlock } from '@sima-palette/ui/code-block';
import { NeatBadge } from '@sima-palette/ui/badge';
import { introCut, KIND_LABEL, moreLabel, usageLine } from './display';
import { DocText } from './doc-text';
import type { DocsDeclaredPart } from './model';

/**
 * A part the topic's examples show, as the body introduces it above them: its name, kind and
 * usage, the line that imports it, and its description up to the second paragraph, the rest on
 * request. Its members are the panel's.
 */
@Component({
  selector: 'app-part-intro',
  imports: [DocText, NeatCallout, NeatCode, NeatCodeBlock, NeatInlineButton, NeatBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section [attr.aria-labelledby]="ids().heading">
      <div class="head">
        <h2 [id]="ids().heading">
          @if (part().deprecated) {
            <s>{{ part().name }}</s>
          } @else {
            <ng-container>{{ part().name }}</ng-container>
          }
        </h2>
        <neat-badge>{{ kind() }}</neat-badge>
        @if (usage(); as usage) {
          <code neatCode class="showcase-muted" data-slot="usage">{{ usage }}</code>
        }
      </div>
      <neat-code-block [code]="importLine()" copy="import line" />
      @if (part().deprecated; as deprecated) {
        <neat-callout tone="warning" heading="Deprecated">
          <app-doc-text [blocks]="deprecated" />
        </neat-callout>
      }
      <app-doc-text [id]="ids().doc" [blocks]="shown()" />
      @if (cut() < part().doc.length) {
        <!-- The button takes the paragraph's color, the links' (an inline button inherits it). -->
        <p class="more">
          <button
            neatInlineButton
            type="button"
            [attr.aria-expanded]="whole()"
            [attr.aria-controls]="ids().doc"
            (click)="whole.set(!whole())"
          >
            {{ whole() ? 'Show less' : more() }}
          </button>
        </p>
      }
    </section>
  `,
  styleUrl: './part-intro.css',
})
export class PartIntro {
  readonly part = input.required<DocsDeclaredPart>();
  /** The import path of the entry that owns it: what new code imports it from. */
  readonly import = input.required<string>();

  protected readonly whole = signal(false);

  protected readonly ids = computed(() => ({
    heading: `intro-${this.part().name}`,
    doc: `intro-${this.part().name}-doc`,
  }));
  protected readonly kind = computed(() => KIND_LABEL[this.part().kind]);
  protected readonly usage = computed(() => usageLine(this.part()));
  protected readonly importLine = computed(
    () => `import { ${this.part().name} } from '${this.import()}';`,
  );
  protected readonly cut = computed(() => introCut(this.part().doc));
  protected readonly more = computed(() => moreLabel(this.part().doc));
  protected readonly shown = computed(() =>
    this.whole() ? this.part().doc : this.part().doc.slice(0, this.cut()),
  );
}
