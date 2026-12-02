import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatDialog } from '@sima-palette/ui/dialog';
import { SourceDialog, type SourceKind } from './source-dialog';

/**
 * A component as the dialog's content, which takes values for its inputs from the opener.
 *
 * `inputs` is typed by the component. Here it holds the slot the dialog is for, and the kind it
 * starts on, Camera. The component asks for its `NeatDialogRef` by injection, and closes the dialog
 * with the choice.
 *
 * @capture click button[neatButton]
 */
@Component({
  selector: 'app-component-with-inputs',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './3-component-with-inputs.example.html',
})
export class ComponentWithInputs {
  private readonly dialogs = inject(NeatDialog);
  protected readonly result = signal('Not opened yet');

  protected async open(): Promise<void> {
    const kind = await this.dialogs.open<SourceDialog, SourceKind>(SourceDialog, {
      title: 'Change source',
      inputs: { slot: 3, startOn: 'camera' },
    }).closed;
    this.result.set(kind === undefined ? 'Source: dismissed' : `Source: ${kind}`);
  }
}
