/* Contract: Report.
   Built by main (wiring) when Stage 5 opens, from the Analysis. Read by reportView and the exports. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * Charts for one column, in the order of the chart catalog.
 * @typedef {Object} ColumnCharts
 * @property {number} columnNumber
 * @property {string} columnName
 * @property {import("./chartSpec.js").ChartSpec[]} charts
 */

/**
 * The whole report.
 * @typedef {Object} Report
 * @property {import("./findings.js").FindingPoint[]} overview   Across every column, written by reportOverview.
 * @property {ColumnCharts[]} columns
 * @property {import("./pairResult.js").CorrelationResult[]} correlations
 * @property {import("./pairResult.js").GroupSplit[]} groupSplits
 * @property {import("./pairResult.js").CrossTab[]} crossTabs
 * @property {import("./chartSpec.js").ChartSpec[]} pairCharts   Scatter plots, heatmap, side by side box plots, stacked bars by group.
 * @property {import("./findings.js").FindingPoint[]} pairPoints  Plain language for the pairs.
 */

/** Overview codes, alongside FindingCodes. */
window.StatCalc2.Contracts.OverviewCodes = Object.freeze({
  columnCount: "column_count",
  flags: "flags",
  strongPair: "strong_pair",
  noPairs: "no_pairs",
  association: "association",
  groupGap: "group_gap"
});
