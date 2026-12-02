import { finishFrame, NEAT_GAUGE_FINISHES, OUTER_RADIUS, THIN_WIDTH, TRACK_WIDTH } from './finish';

describe('finishFrame', () => {
  it('names the four motions in order', () => {
    expect(NEAT_GAUGE_FINISHES).toEqual(['settle', 'thin', 'lap', 'thin-lap']);
    expect([TRACK_WIDTH, THIN_WIDTH, OUTER_RADIUS]).toEqual([14, 3, 87]);
  });

  describe('settle', () => {
    it('drains in 700 ms and shows the label from 200 to 600 ms', () => {
      expect(finishFrame('settle', 0, 0.6).arc).toBeCloseTo(0.6);
      expect(finishFrame('settle', 350, 0.6).arc).toBeCloseTo(0.3);
      expect(finishFrame('settle', 700, 0.6).arc).toBe(0);
      expect(finishFrame('settle', 200, 0.6).label).toBe(0);
      expect(finishFrame('settle', 400, 0.6).label).toBeCloseTo(0.5);
      expect(finishFrame('settle', 600, 0.6).label).toBe(1);
      expect(finishFrame('settle', 700, 0.6)).toMatchObject({
        width: 14,
        radius: 80,
        sweep: null,
        scale: 1,
        colored: false,
        done: true,
      });
    });

    it('rests drained, with the label shown, at Infinity', () => {
      expect(finishFrame('settle', Infinity, 0.6)).toMatchObject({
        arc: 0,
        width: 14,
        sweep: null,
        scale: 1,
        colored: false,
        label: 1,
        done: true,
      });
    });

    it('is not done before the drain ends', () => {
      expect(finishFrame('settle', 699, 0.6).done).toBe(false);
    });
  });

  describe('thin', () => {
    const at = (ms: number) => finishFrame('thin', ms, 0.6);

    it('thins from 100 to 900 ms and rests at width 3', () => {
      expect(at(100).width).toBe(14);
      expect(at(500).width).toBeCloseTo(14 - 11 * 0.875);
      expect(at(500).radius).toBeCloseTo(87 - at(500).width / 2);
      expect(at(900)).toMatchObject({ width: 3, radius: 85.5, done: true });
    });

    it('pops to 1.1 from 300 to 800 ms and colors from 450 ms', () => {
      expect(at(300).scale).toBe(1);
      expect(at(550).scale).toBeCloseTo(1 + 0.1 * 0.875);
      expect(at(800).scale).toBeCloseTo(1.1);
      expect(at(449).colored).toBe(false);
      expect(at(450).colored).toBe(true);
      expect(at(Infinity)).toMatchObject({ arc: 0, width: 3, scale: 1.1, colored: true, label: 1 });
    });

    it('is not done before the thinning ends', () => {
      expect(at(899).done).toBe(false);
    });
  });

  describe('lap', () => {
    const at = (ms: number) => finishFrame('lap', ms, 0.6);

    it('drains in 600 ms with t squared', () => {
      expect(at(300).arc).toBeCloseTo(0.6 * 0.75);
      expect(at(600).arc).toBe(0);
    });

    it('leaves min at the drain speed and lands into the pop', () => {
      expect(at(599).sweep).toBeNull();
      expect(at(600).sweep?.to).toBeCloseTo(0);
      // the head's speed as it leaves min is the drain's as it hits min
      expect(at(601).sweep!.to - at(600).sweep!.to).toBeCloseTo((2 * 0.6) / 600, 4);
      expect(at(1020).sweep?.to).toBeCloseTo(1);
      expect(at(989).colored).toBe(false);
      expect(at(990).colored).toBe(true);
      expect(at(990 + 225).scale).toBeCloseTo(1 + 0.11 + 0.04 * (1 - 0.125), 3);
      expect(at(1200).sweep?.from).toBeCloseTo(1);
      expect(at(1200).sweep?.opacity).toBeCloseTo(0);
      expect(at(1201).sweep).toBeNull();
      expect(at(Infinity)).toMatchObject({
        arc: 0,
        scale: 1.04,
        colored: true,
        label: 1,
        done: true,
      });
    });

    it('keeps the sweep 70 of 270 long while it runs', () => {
      const s = at(800).sweep!;
      expect(s.to - s.from).toBeCloseTo(70 / 270);
      expect(s.opacity).toBe(1);
    });

    it('runs the sweep tail into the end, fading, at the tail midpoint', () => {
      const s = at(1110).sweep!;
      expect(s.to).toBe(1);
      expect(s.from).toBeCloseTo(1 - 70 / 270 + (70 / 270) * 0.875);
      expect(s.opacity).toBeCloseTo(0.5);
    });

    it('fades the label in over 250 ms from the pop start', () => {
      expect(at(990).label).toBe(0);
      expect(at(1115).label).toBeCloseTo(0.5);
      expect(at(1240).label).toBe(1);
    });

    it('keeps the track at full width and is done after the pop', () => {
      expect(at(800)).toMatchObject({ width: 14, radius: 80 });
      expect(at(1439).done).toBe(false);
      expect(at(1440).done).toBe(true);
    });

    it('starts the sweep at once from standstill when the arc is empty', () => {
      const f = finishFrame('lap', 0, 0);
      expect(f.sweep?.to).toBeCloseTo(0);
      const g = finishFrame('lap', 1, 0);
      // s = 0: head = u squared, so it leaves min slowly
      expect(g.sweep!.to).toBeCloseTo((1 / 420) ** 2);
    });

    it('caps the start speed at 0.9 for a full arc', () => {
      const f = (ms: number) => finishFrame('lap', ms, 1).sweep!.to;
      expect(f(601) - f(600)).toBeCloseTo(0.9 / 420, 4);
    });
  });

  describe('thin-lap', () => {
    const at = (ms: number) => finishFrame('thin-lap', ms, 0.6);

    it('thins from 0 to 800 ms', () => {
      expect(at(0).width).toBe(14);
      expect(at(800)).toMatchObject({ width: 3, radius: 85.5 });
    });

    it('runs its sweep 470 ms from the drain end, on the thinned track', () => {
      expect(at(599).sweep).toBeNull();
      expect(at(1070).sweep?.to).toBeCloseTo(1);
      expect(at(1000).width).toBe(3);
      expect(at(1040).colored).toBe(true);
      expect(at(1039).colored).toBe(false);
    });

    it('thins by the ease-out curve at its midpoint', () => {
      expect(at(400).width).toBeCloseTo(14 - 11 * 0.875);
      expect(at(400).radius).toBeCloseTo(87 - at(400).width / 2);
    });

    it('shows the label from 200 to 600 ms and rests like lap', () => {
      expect(at(400).label).toBeCloseTo(0.5);
      expect(at(Infinity)).toMatchObject({
        arc: 0,
        width: 3,
        scale: 1.04,
        colored: true,
        done: true,
      });
      expect(at(1489).done).toBe(false);
      expect(at(1490).done).toBe(true);
    });
  });
});
