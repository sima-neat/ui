import { adoptSheet } from './adopted-sheet';

/** A constructed stylesheet the spec reads: what it was last given. */
class FakeSheet {
  static made = 0;
  text = '';

  constructor() {
    FakeSheet.made++;
  }

  replaceSync(css: string): void {
    this.text = css;
  }
}

/** A document with its adopted stylesheets and the window's `CSSStyleSheet`. */
function fakeDocument(others: FakeSheet[] = []) {
  return { adoptedStyleSheets: [...others], defaultView: { CSSStyleSheet: FakeSheet } };
}

const adopt = (doc: ReturnType<typeof fakeDocument>) => adoptSheet(doc as unknown as Document);

describe('adoptSheet', () => {
  beforeEach(() => (FakeSheet.made = 0));

  it('adds one sheet', () => {
    const other = new FakeSheet();
    const doc = fakeDocument([other]);
    adopt(doc);
    expect(doc.adoptedStyleSheets).toHaveLength(2);
    expect(doc.adoptedStyleSheets[0]).toBe(other);
    expect(doc.adoptedStyleSheets[1]).toBeInstanceOf(FakeSheet);
  });

  it('replaces its text in place', () => {
    const doc = fakeDocument();
    const sheet = adopt(doc);
    sheet.replace('.a { color: red; }');
    const adopted = doc.adoptedStyleSheets[0];
    sheet.replace('.b { color: blue; }');
    expect(doc.adoptedStyleSheets).toEqual([adopted]);
    expect(adopted.text).toBe('.b { color: blue; }');
    expect(FakeSheet.made).toBe(1);
  });

  it('removes its sheet when destroyed, keeps others', () => {
    const before = new FakeSheet();
    const doc = fakeDocument([before]);
    const sheet = adopt(doc);
    const after = new FakeSheet();
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, after];
    sheet.remove();
    expect(doc.adoptedStyleSheets).toEqual([before, after]);
  });
});
