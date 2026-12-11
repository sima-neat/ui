import { ReadoutBox, readoutPlace } from './readout-box';

describe('readoutPlace', () => {
  it("stands right of the object, its middle a little above the object's", () => {
    expect(readoutPlace(100, 100, 80, 40, 400, 300)).toEqual({ left: 112, top: 68 });
  });

  it('goes left of the object where it would leave the box on the right', () => {
    expect(readoutPlace(350, 100, 80, 40, 400, 300).left).toBe(350 - 12 - 80);
  });

  it('stays inside the box at the top and the bottom', () => {
    expect(readoutPlace(100, 5, 80, 40, 400, 300).top).toBe(0);
    expect(readoutPlace(100, 299, 80, 40, 400, 300).top).toBe(260);
  });
});

describe('ReadoutBox', () => {
  const make = () => {
    const [box, name, text] = ['box', 'name', 'text'].map(() => document.createElement('span'));
    box.hidden = true;
    return { box, name, text, readout: new ReadoutBox(box, { name, text }) };
  };

  it('shows its lines, placed by a transform beside the point', () => {
    const { box, name, text, readout } = make();
    readout.line('name', 'car');
    readout.line('text', 'Score 0.91');
    readout.show(100, 100, 400, 300);
    expect(box.hidden).toBe(false);
    expect([name.textContent, text.textContent]).toEqual(['car', 'Score 0.91']);
    // jsdom lays nothing out: the box is 0 × 0, so its middle is the point less the gap.
    expect(box.style.transform).toBe('translate(112px, 88px)');
  });

  it('hides a line without text, shows it again with text, and hides the box on hide', () => {
    const { box, text, readout } = make();
    readout.line('name', 'car');
    readout.line('text', '');
    readout.show(100, 100, 400, 300);
    expect(text.hidden).toBe(true);
    readout.line('text', 'Score 0.91');
    expect(text.hidden).toBe(false);
    readout.hide();
    expect(box.hidden).toBe(true);
  });

  it('writes a line only when it changes', () => {
    const { name, readout } = make();
    readout.line('name', 'car');
    const node = name.firstChild;
    readout.line('name', 'car');
    readout.show(110, 100, 400, 300);
    expect(name.firstChild).toBe(node);
  });
});
