import * as primary from '@sima-palette/ui';
import * as charts from './public-api';

describe('the charts entry', () => {
  it('exports its components, and from the primary only the swatch that moved there', () => {
    // The geometry stays internal: only the components and the card's value directive are runtime
    // exports (the types are erased).
    expect(Object.keys(charts).sort()).toEqual([
      'NeatChartCard',
      'NeatChartCardValue',
      'NeatHeatmap',
      'NeatLabelTimeline',
      'NeatScoreBars',
      'NeatSeriesSwatch',
      'NeatSparkline',
      'NeatStackedChart',
      'NeatTimeChart',
      'neatLabelColor',
      // The British name, deprecated, kept for apps that import it.
      'neatLabelColour',
    ]);
    // The swatch moved to the primary; it stays here, the same class, for the apps importing it.
    expect(Object.keys(charts).filter((symbol) => symbol in primary)).toEqual(['NeatSeriesSwatch']);
    expect(charts.NeatSeriesSwatch).toBe(primary.NeatSeriesSwatch);
  });
});

// The types are exported too. Nothing is checked at run time: this fails to compile, and with it
// `npm test` and `npm run build`, if one of them is dropped from the entry.
export type ExportedTypes = [
  charts.NeatChartFormat,
  charts.NeatChartTone,
  charts.NeatHeatmapRow,
  charts.NeatReference,
  charts.NeatSeries,
  charts.NeatThreshold,
  charts.NeatTimelineMotion,
];
