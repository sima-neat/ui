import { describeResult } from './frame-measurement';

describe('describeResult', () => {
  it('says its result in a line', () => {
    const line = describeResult({
      hz: 60,
      frames: {
        frames: 598,
        fps: 59.8,
        p50: 16.7,
        p95: 17.2,
        p99: 18,
        worst: 25,
        dropped: 2,
        droppedPct: 0.3,
        janks: 0,
        stalls: 0,
      },
      script: { p50: 1.24, p95: 2.51, worst: 6 },
    });
    expect(line).toBe(
      '59.8 fps at 60 Hz, frame p95 17.2 ms, 2 dropped, script p50 1.2 / p95 2.5 / worst 6.0 ms',
    );
  });
});
