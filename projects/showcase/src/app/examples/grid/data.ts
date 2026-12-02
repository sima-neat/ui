import type { NeatChartFormat, NeatSeries } from '@sima-palette/ui/charts';

/**
 * Eight minutes of samples four seconds apart, ending at a fixed instant so the demo stands still.
 */
const SAMPLES = 120;
export const TIMES: readonly number[] = Array.from(
  { length: SAMPLES },
  (_, index) => Date.UTC(2026, 9, 24, 12, 0, 0) + index * 4000,
);

/** A smooth CPU load between 20 and 62 %. */
export const CPU: readonly NeatSeries[] = [
  {
    key: 'cpu',
    label: 'CPU',
    values: TIMES.map((_, index) => {
      const wave = (Math.sin((index / SAMPLES) * 3 * 2 * Math.PI) + 1) / 2;
      return Number((20 + wave * 42).toFixed(2));
    }),
  },
];

export const percent: NeatChartFormat = (value) => `${value.toFixed(0)}%`;
