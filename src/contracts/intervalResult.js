/* Contract: ConfidenceLevel, BootstrapSettings and IntervalResult.
   ConfidenceLevel: produced by confidenceLevel, read by every interval process.
   BootstrapSettings: produced by bootstrap from the Stage 2 fields.
   IntervalResult: produced by tInterval, medianInterval, sdInterval, wilson and bootstrap;
   read by intervalView, findings, and export. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * @typedef {Object} ConfidenceLevel
 * @property {number} percent   e.g. 95.
 * @property {number} alpha     1 minus percent / 100.
 * @property {"preset" | "custom"} source
 */

/**
 * @typedef {Object} BootstrapSettings
 * @property {number} resamples  100 to 100,000.
 * @property {number} seed       1 to 10,000.
 */

/**
 * What the interval is for.
 * @typedef {"mean" | "median" | "sd" | "share"} IntervalTarget
 */

/**
 * How it was built. The keys of IntervalMethods below.
 * @typedef {"t" | "order_statistic" | "chi_square" | "wilson" | "bootstrap"} IntervalMethod
 */

/**
 * Settings and extras that only a bootstrap interval has.
 * @typedef {Object} BootstrapDetail
 * @property {number} resamplesRequested
 * @property {number} resamplesCompleted   Less than requested when stopped.
 * @property {number} seed
 * @property {number} standardError        SD of the resampled statistics.
 * @property {number} bias                 Mean of resampled statistics minus the full sample estimate.
 * @property {{edges: number[], counts: number[]}} distribution  The resampled statistics binned (ChartLimits.bootstrapBins), for the Report's bootstrap chart.
 */

/**
 * One finished interval.
 * @typedef {Object} IntervalResult
 * @property {string} columnName
 * @property {IntervalTarget} target
 * @property {string|null} category        The category for a share, else null.
 * @property {IntervalMethod} method
 * @property {ConfidenceLevel} level
 * @property {number} n
 * @property {number} estimate
 * @property {number} lower
 * @property {number} upper
 * @property {number|null} achievedPercent  Order statistic intervals only: the exact coverage reached, at or above the level asked.
 * @property {BootstrapDetail|null} bootstrap
 * @property {import("./stepTrace.js").StepTrace} trace
 */

/** Plain names and the assumption each method rests on, for the views and findings. */
window.StatCalc2.Contracts.IntervalMethods = Object.freeze({
  t: Object.freeze({ label: "t interval", assumes: "the mean of the data behaves like a bell curve, which holds for roughly bell shaped data or larger samples" }),
  order_statistic: Object.freeze({ label: "order statistic", assumes: "nothing about the shape of the data" }),
  chi_square: Object.freeze({ label: "chi-square", assumes: "the data itself is roughly bell shaped" }),
  wilson: Object.freeze({ label: "Wilson score", assumes: "each value was counted independently" }),
  bootstrap: Object.freeze({ label: "bootstrap percentile", assumes: "the sample represents the population; nothing about its shape" })
});

/** Preset buttons and custom bounds in Stage 1. */
window.StatCalc2.Contracts.ConfidenceLevels = Object.freeze({
  presets: Object.freeze([90, 95, 99]),
  defaultPercent: 95,
  customMin: 50,
  customMax: 99.99
});

/** Bootstrap limits for the Stage 2 fields. */
window.StatCalc2.Contracts.BootstrapLimits = Object.freeze({
  seedMin: 1,
  seedMax: 10000,
  resamplesDefault: 10000,
  resamplesMin: 100,
  resamplesMax: 100000
});
