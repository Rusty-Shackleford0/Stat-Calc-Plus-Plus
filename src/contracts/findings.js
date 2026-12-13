/* Contract: ColumnFindings and the rules behind them.
   Owned by findings. Read by findingsView and export.
   Every finding comes from a fixed rule applied to the computed numbers. Nothing is guessed,
   and the same data always gives the same findings. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * One plain language point.
 * @typedef {Object} FindingPoint
 * @property {string} code      One of FindingCodes, stable for scripts reading the export.
 * @property {"info" | "check"} weight  check means the user should look at something.
 * @property {string} text      The sentence shown and exported.
 */

/**
 * The write up for one column.
 * @typedef {Object} ColumnFindings
 * @property {string} columnName
 * @property {import("./dataset.js").ColumnKind} kind
 * @property {string} verdict          One sentence summary.
 * @property {FindingPoint[]} points   In a fixed order: data quality, center, shape, spread, intervals.
 */

/** Every code a finding may carry. */
window.StatCalc2.Contracts.FindingCodes = Object.freeze({
  cellsSkipped: "cells_skipped",
  smallSample: "small_sample",
  centerLevel: "center_level",
  symmetric: "symmetric",
  skewRight: "skew_right",
  skewLeft: "skew_left",
  outliers: "outliers",
  noSpread: "no_spread",
  spread: "spread",
  intervalWidth: "interval_width",
  methodsAgree: "methods_agree",
  methodsDisagree: "methods_disagree",
  dominantCategory: "dominant_category",
  tiedMode: "tied_mode",
  rareCategories: "rare_categories",
  sharesOverlap: "shares_overlap",
  sharesSeparate: "shares_separate",
  emptyColumn: "empty_column",
  idLike: "id_like"
});

/** Thresholds the findings rules use. Changing a value here changes the findings, nowhere else. */
window.StatCalc2.Contracts.FindingRules = Object.freeze({
  smallSample: 30,           /* under this n, intervals get a small sample note */
  skewModerate: 0.5,         /* |skewness| at or above: leans */
  skewStrong: 1,             /* |skewness| at or above: strongly skewed */
  agreeShareOfWidth: 0.1,    /* t vs bootstrap bounds within 10% of the t width: they agree */
  agreeShareOfWidthSpread: 0.25, /* SD intervals: chi-square vs bootstrap within 25% of the chi-square width (SD intervals run lopsided by nature) */
  rareCount: 5,              /* categories with fewer than this many get a rare note */
  dominantShare: 0.5         /* a category above half the values dominates */
});
