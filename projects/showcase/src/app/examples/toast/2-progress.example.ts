import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NeatButton } from '@sima-palette/ui';
import { NeatToasts } from '@sima-palette/ui/toast';

/** How a progress toast ends, as the outcome the button names. */
type Outcome = 'done' | 'fail' | 'unknown' | 'dismiss';

/**
 * A progress toast for work that takes a while, four ways: - succeeding; - failing; - of unknown
 * length, with `null` for the percent; - dismissed halfway, as when a dialog takes the work back.
 *
 * The work is simulated, and runs on its own, as an upload does. So leaving the page does not stop
 * the toast from reporting the outcome.
 *
 * @capture click button:first-of-type
 */
@Component({
  selector: 'app-progress',
  imports: [NeatButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './2-progress.example.html',
})
export class Progress {
  private readonly toasts = inject(NeatToasts);

  /** Reports for a few seconds and then settles; `dismiss` is taken away halfway. */
  protected run(outcome: Outcome): void {
    const toast = this.toasts.progress('Uploading 3 files');
    const known = outcome !== 'unknown';
    let percent = 0;
    const timer = setInterval(() => {
      percent += 8;
      if (outcome === 'dismiss' && percent >= 48) {
        // As when a dialog takes the work back: the toast goes, with no outcome.
        clearInterval(timer);
        toast.dismiss();
        return;
      }
      if (percent < 100) {
        const file = Math.min(3, Math.floor(percent / 34) + 1);
        toast.update(`clip-${file}.mp4 · file ${file} of 3`, known ? percent : null);
        return;
      }
      clearInterval(timer);
      if (outcome === 'fail') toast.fail('Upload failed: no space left on the device.');
      else toast.done('Uploaded 3 files.');
    }, 250);
  }
}
