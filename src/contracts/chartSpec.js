/* Contract: ChartSpec, the chart catalog, and the chart limits.
   Produced by chartData (numbers only, no drawing). Read by chartDraw (SVG), reportView,
   and all three exports, so the picture, its Show table, and the exported chart data
   always come from the same numbers. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * Every chart StatCalc2 draws. The keys of ChartTypes below.
 * @typedef {"histogram" | "box" | "dot" | "density" | "qq" | "ecdf" | "run" | "stem" | "bootstrap" |
 *           "interval" | "bar" | "pareto" | "pie" | "stacked100" |
 *           "scatter" | "heatmap" | "groupBox" | "crossBar"} ChartType
 */

/**
 * The numbers under a chart, as a plain table. Shown in "Show table" and exported.
 * @typedef {Object} ChartTable
 * @property {string[]} columns
 * @property {Array<Array<number|string|null>>} rows
 */

/**
 * One chart, fully described by numbers. data holds what the drawing needs and its shape
 * depends on type (documented beside each entry in ChartTypes).
 * @typedef {Object} ChartSpec
 * @property {string} id            Unique in the report, e.g. "c2_histogram", "pair_1_3_scatter".
 * @property {ChartType} type
 * @property {string} title
 * @property {string} note          One line under the title: what it shows, how to read it.
 * @property {boolean} wide         Spans both columns of the chart grid.
 * @property {string[]} series      Legend entries in palette order, series 1 first. Empty for one series.
 * @property {Object} data
 * @property {ChartTable} table
 */

/** The chart catalog: plain name, which columns it serves, and the data shape it carries. */
window.StatCalc2.Contracts.ChartTypes = Object.freeze({
  histogram:  Object.freeze({ label: "Histogram", serves: "quantitative", data: "edges[], counts[], normalCurve [{x, y}] scaled to counts" }),
  box:        Object.freeze({ label: "Box plot", serves: "quantitative", data: "min, q1, median, q3, max, whiskerLow, whiskerHigh, outliers[]" }),
  dot:        Object.freeze({ label: "Dot plot", serves: "quantitative", data: "values[] (capped, see ChartLimits), lane[] jitter 0 to 1" }),
  density:    Object.freeze({ label: "Density curve", serves: "quantitative", data: "points [{x, y}], bandwidth" }),
  qq:         Object.freeze({ label: "Normal Q-Q plot", serves: "quantitative", data: "points [{theoretical, observed}], line {slope, intercept}" }),
  ecdf:       Object.freeze({ label: "Cumulative distribution", serves: "quantitative", data: "steps [{x, p}]" }),
  run:        Object.freeze({ label: "Run chart", serves: "quantitative", data: "points [{row, value}], median" }),
  stem:       Object.freeze({ label: "Stem and leaf", serves: "quantitative", data: "lines [{stem, leaves}], unit, key" }),
  bootstrap:  Object.freeze({ label: "Bootstrap distribution", serves: "quantitative", data: "edges[], counts[], lower, upper, estimate" }),
  interval:   Object.freeze({ label: "Interval chart", serves: "both", data: "rows [{label, method, lower, estimate, upper, isBootstrap}], scaleMin, scaleMax" }),
  bar:        Object.freeze({ label: "Bar chart", serves: "qualitative", data: "bars [{category, count, share, lower, upper}]" }),
  pareto:     Object.freeze({ label: "Pareto chart", serves: "qualitative", data: "bars [{category, share, cumulative}]" }),
  pie:        Object.freeze({ label: "Pie chart", serves: "qualitative", data: "slices [{category, share, startAngle, endAngle}]" }),
  stacked100: Object.freeze({ label: "100% stacked bar", serves: "qualitative", data: "segments [{category, share, start}]" }),
  scatter:    Object.freeze({ label: "Scatter plot", serves: "pair", data: "points [{x, y}] (capped), fit {slope, intercept}, r" }),
  heatmap:    Object.freeze({ label: "Correlation heatmap", serves: "pair", data: "names[], matrix[][] of r, n[][]" }),
  groupBox:   Object.freeze({ label: "Side by side box plots", serves: "pair", data: "groups [{category, n, min, q1, median, q3, max, whiskerLow, whiskerHigh, outliers[]}]" }),
  crossBar:   Object.freeze({ label: "Stacked bar by group", serves: "pair", data: "rowCategories[], colCategories[], counts[][], rowShares[][]" })
});

/** Limits that keep the report readable and quick. Changing a value here changes the charts, nowhere else. */
window.StatCalc2.Contracts.ChartLimits = Object.freeze({
  maxPairColumns: 6,        /* pairwise charts cover the first 6 quantitative and first 6 qualitative columns */
  maxCategories: 8,         /* past this, the smallest categories fold into "Other" (palette has 8 slots) */
  otherLabel: "Other",
  binsMin: 5,               /* histogram bins by the Freedman Diaconis rule, held between these */
  binsMax: 30,
  densityPoints: 120,       /* density curve evaluated at this many x positions, Silverman bandwidth */
  maxPlotPoints: 2000,      /* dot, Q-Q, run and scatter plots: an even sample past this, noted on the chart */
  stemMaxValues: 300,       /* stem and leaf is drawn only up to this many values */
  bootstrapBins: 30
});
