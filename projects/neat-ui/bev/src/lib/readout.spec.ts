import type { NeatBevObject } from './model';
import { distanceText } from './readout';
import bevStyles from './bev.css' with { loader: 'text' };

const car: NeatBevObject = {
  x: 3,
  y: 4,
  length: 4,
  width: 2,
  yaw: 0,
  label: 'car',
  text: 'Score 0.91',
};

describe('distanceText', () => {
  it('says the distance from the vehicle in meters, to a tenth', () => {
    expect(distanceText(car)).toBe('5 m');
    expect(distanceText({ ...car, x: 10, y: 10 })).toBe('14.1 m');
  });
});

describe('the swatch of the readout', () => {
  it('is the kit swatch, not restated in the view stylesheet', () => {
    expect(bevStyles).not.toMatch(/\.swatch\b/);
  });
});
