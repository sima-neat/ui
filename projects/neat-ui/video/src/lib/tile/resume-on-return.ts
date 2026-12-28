/**
 * Plays `video` again once it is back in the document after the browser paused it for leaving,
 * until the returned function is called. Internal to the tile: it touches no Angular state, so the
 * caller runs it outside Angular.
 *
 * A browser pauses a media element that is taken out of the document, and the element stays
 * paused when it is put back: its `autoplay` no longer applies. A dock does this to the panels of a
 * group's background tabs. Moving an element within one task, as dragging a tab to another group
 * does, does not pause it. Chromium and Firefox fire `pause` while the element is still out, so
 * that is the signal. A pause that arrives while the element is in the document is someone else's
 * (the user's, from the video's context menu or a picture-in-picture window) and is left alone.
 *
 * The return is noticed by a `ResizeObserver` on the element, made when such a pause arrives and
 * dropped once it has done its work. An observation starts from a size of 0 × 0 and reports the
 * first time the element is rendered with a size, so it reports when the element is back in the
 * document and laid out, and reports nothing while it is out, where it has no size. An element
 * put back with no size (its panel hidden) plays once it has one. Why not a `MutationObserver`:
 * the element is taken out with an ancestor, so only one over the whole document would see it come
 * back, and that one would run on every change the app makes to the page.
 *
 * Chromium alone fires the `pause` a task later than it pauses, so an element put back within a
 * task or two of its removal gets its `pause` in the document and is left paused, like one the
 * user paused. A dock keeps a background tab out until the user brings it to the front, which is
 * much later.
 */
export function resumeOnReturn(video: HTMLVideoElement, play: () => void): () => void {
  let observer: ResizeObserver | null = null;

  const stopWatching = () => {
    observer?.disconnect();
    observer = null;
  };

  const onPause = () => {
    if (video.isConnected || observer !== null) return;
    observer = new ResizeObserver(() => {
      if (!video.isConnected) return;
      stopWatching();
      play();
    });
    observer.observe(video);
  };

  video.addEventListener('pause', onPause);
  return () => {
    video.removeEventListener('pause', onPause);
    stopWatching();
  };
}
