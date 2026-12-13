/* Contract: Analysis, ColumnReport and the export layout.
   Shared contract for main (wiring builds the Analysis on Run), the three views, exportTxt, and exportCsv.
   Replaces sessionRun.js from the first design: one Run now produces one Analysis
   covering every column. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * Everything worked out for one column.
 * @typedef {Object} ColumnReport
 * @property {number} columnNumber   1 based, matches the export section names.
 * @property {import("./dataset.js").Column} column
 * @property {import("./quantitativeSummary.js").QuantitativeSummary | import("./qualitativeSummary.js").QualitativeSummary | null} summary  Null for empty columns.
 * @property {import("./intervalResult.js").IntervalResult[]} intervals   Formula intervals first, then bootstrap ones.
 * @property {import("./findings.js").ColumnFindings | null} findings     Null until Stage 4 is reached.
 */

/**
 * One Run.
 * @typedef {Object} Analysis
 * @property {string} version         "2.0".
 * @property {string} createdUtc      ISO 8601, when Run was pressed.
 * @property {import("./dataset.js").Dataset} dataset
 * @property {import("./intervalResult.js").ConfidenceLevel} level
 * @property {import("./intervalResult.js").BootstrapSettings | null} bootstrap  Null when Continue was chosen.
 * @property {ColumnReport[]} reports
 * @property {import("./report.js").Report | null} report   Built when Stage 5 opens; null before.
 */

/**
 * Fixed export layout. Both writers follow it so a script can rely on it.
 *
 * .txt: bracketed section headers, one "key: value" per line, one blank line between sections.
 *   [STATCALC2 EXPORT]
 *   [DATA]
 *   [COLUMN 1 DATA]          kind, counts, values
 *   [COLUMN 1 SUMMARY]       summary.key lines plus the summary steps
 *   [COLUMN 1 INTERVAL 1]    one section per interval, steps included
 *   [COLUMN 1 FINDINGS]      verdict, then point_1, point_2 with their codes
 *   [COLUMN 1 CHART 1]       chart type and title, then the chart table as row_1.<column>: value lines
 *   [OVERVIEW]               the report overview points
 *   [PAIR 1]                 one section per correlation, group split or cross tab, steps included
 *   [PAIR CHART 1]           pairwise chart tables
 *   [END]
 *
 * .csv: one tidy table, one fact per row, columns as in csvColumns.
 * .xlsx: one workbook, sheets as in xlsxSheets, each a plain table with a header row.
 * .pdf: the browser's print of the Report stage (print styles in layout.css), not a file StatCalc2 writes.
 */
window.StatCalc2.Contracts.ExportLayout = Object.freeze({
  version: "2.0",
  sections: Object.freeze({
    header: "STATCALC2 EXPORT",
    data: "DATA",
    columnData: "DATA",
    summary: "SUMMARY",
    interval: "INTERVAL",
    findings: "FINDINGS",
    chart: "CHART",
    overview: "OVERVIEW",
    pair: "PAIR",
    pairChart: "PAIR CHART",
    end: "END"
  }),
  traceGroups: Object.freeze(["formula", "inputs", "steps", "outputs"]),
  csvColumns: Object.freeze(["section", "column", "item", "group", "key", "value"]),
  /* .xlsx sheets, in tab order; sheet names stay under Excel's 31 character limit */
  xlsxSheets: Object.freeze(["Overview", "Summary", "Intervals", "Findings", "Pairs", "Chart data", "Steps", "Data"]),
  dataValueSeparator: ","
});
