/* Contract: StepTrace.
   Shared contract for quantitative, qualitative, every interval process, the views, and both exports.
   Every calculation records its work in this one shape. The steps panes, the .txt export,
   and the .csv export all read the same trace, so they can never disagree. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * One line of work.
 * key is lower snake case and unique within its group. It becomes the key in the
 * "group.key: value" lines of the .txt export and the key column of the .csv export.
 * @typedef {Object} TraceStep
 * @property {string} key       e.g. "p_hat", "t_critical", "q1".
 * @property {string} label     Plain words for the screen, e.g. "Sample proportion".
 * @property {number|string|null} value  Numbers stay numbers until formatting.
 * @property {string} [expression]  The arithmetic with inputs plugged in, e.g. "74 / 120".
 */

/**
 * The full record of one calculation.
 * @typedef {Object} StepTrace
 * @property {"quantitative" | "qualitative" | "t" | "order_statistic" | "chi_square" | "wilson" | "bootstrap" | "correlation" | "groupSplit" | "crossTab"} method
 * @property {string} formula   Plain text formula, ASCII only.
 * @property {TraceStep[]} inputs
 * @property {TraceStep[]} steps
 * @property {TraceStep[]} outputs
 */

/** Number formatting every reader of a trace must use. */
window.StatCalc2.Contracts.TraceFormat = Object.freeze({
  decimals: 6,
  /* keys whose values are counts, ranks or settings: printed as given, never padded with decimals */
  plainKeys: Object.freeze([
    "n", "k", "count", "seed", "resamples_requested", "resamples_completed",
    "degrees_of_freedom", "confidence_percent", "achieved_percent", "lower_rank", "upper_rank",
    "distinct_count", "outlier_count", "column_number", "column_count", "row_count",
    "usable_count", "blank_count", "rejected_count", "interval_count",
    "row", "small_expected", "bin_count", "group_count", "pair_count", "chart_count"
  ])
});
