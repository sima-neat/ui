/**
 * A stylesheet of one part's own in the document, outside Angular: a constructed `CSSStyleSheet`
 * among the document's adopted stylesheets. Why not a `style` element: a constructed sheet is
 * replaced in place without touching the DOM, and leaves no node an app's selectors could match.
 */
export interface AdoptedSheet {
  /** Replaces the sheet's rules with `css`, in place. */
  replace(css: string): void;
  /** Takes the sheet out of the document, leaving every other adopted sheet as it was. */
  remove(): void;
}

/**
 * Adds one empty constructed stylesheet to `doc.adoptedStyleSheets`, after the sheets already
 * there. The array is assigned anew, never changed in place, which every browser that adopts sheets
 * takes; it holds the sheets of other parts and of the app, which stay.
 */
export function adoptSheet(doc: Document): AdoptedSheet {
  const sheet = new doc.defaultView!.CSSStyleSheet();
  // jsdom has no adopted stylesheets until a script assigns some, so they may be missing there.
  doc.adoptedStyleSheets = [...(doc.adoptedStyleSheets ?? []), sheet];
  return {
    replace: (css) => sheet.replaceSync(css),
    remove: () => {
      doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter((adopted) => adopted !== sheet);
    },
  };
}
