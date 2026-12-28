import { Component, input } from '@angular/core';
import type { NeatDockEntry, NeatDockPanelTypes } from './dock-model';
import { menuEntriesOf } from './menu-entries';

@Component({ selector: 'neat-test-camera', template: '' })
class CameraPanel {
  readonly camera = input<string>();
}

const TYPES: NeatDockPanelTypes = { camera: CameraPanel };

const entry = (id: string, more: Partial<NeatDockEntry> = {}): NeatDockEntry => ({
  id,
  title: id,
  label: id,
  type: 'camera',
  ...more,
});

const down = entry('down', { inputs: { camera: 'down' } });
const unknownType = entry('radar', { type: 'radar' });
const undeclaredInput = entry('zoomed', { inputs: { zoom: 2 } });
const secondDown = entry('down', { label: 'Down again' });

describe('menuEntriesOf', () => {
  it('keeps the entries the dock can show, in their order', () => {
    const front = entry('front', { inputs: { camera: 'front' } });

    expect(menuEntriesOf([down, front], TYPES, true)).toEqual([down, front]);
  });

  describe('outside dev mode', () => {
    it('leaves out an entry of a panel type the dock does not have', () => {
      expect(menuEntriesOf([unknownType, down], TYPES, false)).toEqual([down]);
    });

    it('leaves out an entry with an input its panel type does not declare', () => {
      expect(menuEntriesOf([down, undeclaredInput], TYPES, false)).toEqual([down]);
    });

    it('keeps the first of entries sharing an id', () => {
      expect(menuEntriesOf([down, secondDown], TYPES, false)).toEqual([down]);
    });
  });

  describe('in dev mode', () => {
    it('throws for an entry of a panel type the dock does not have', () => {
      expect(() => menuEntriesOf([down, unknownType], TYPES, true)).toThrow(
        'neat-dock: no panel type "radar" in panelTypes',
      );
    });

    it('throws for an entry with an input its panel type does not declare', () => {
      expect(() => menuEntriesOf([undeclaredInput], TYPES, true)).toThrow(
        'neat-dock: the panel type "camera" has no input "zoom"',
      );
    });

    it('throws for a second entry with an id taken', () => {
      expect(() => menuEntriesOf([down, secondDown], TYPES, true)).toThrow(
        'neat-dock: two entries have the id "down"',
      );
    });
  });
});
