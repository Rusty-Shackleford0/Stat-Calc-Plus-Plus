/* Contract: QuantitativeSummary.
   Owned by quantitative. Read by breakdownView, findings, and export.
   Replaces descriptiveResult.js from the first design. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * Values that sit beyond the 1.5 x IQR fences.
 * @typedef {Object} OutlierCheck
 * @property {number} lowFence    q1 minus 1.5 x IQR.
 * @property {number} highFence   q3 plus 1.5 x IQR.
 * @property {number[]} low       Values below the low fence, ascending.
 * @property {number[]} high      Values above the high fence, ascending.
 */

/**
 * Center, spread and shape of one quantitative column.
 * Variance and SD use the sample form (divide by n minus 1). Quartiles use linear
 * interpolation, h = (n - 1) p, the same rule as the bootstrap percentiles.
 * @typedef {Object} QuantitativeSummary
 * @property {"quantitative"} kind
 * @property {string} columnName
 * @property {number} n
 * @property {number} sum
 * @property {number} mean
 * @property {number} median
 * @property {number|null} variance     Null when n is 1.
 * @property {number|null} sd           Null when n is 1.
 * @property {number|null} se           Standard error of the mean, sd / sqrt(n). Null when n is 1.
 * @property {number} min
 * @property {number} max
 * @property {number} range
 * @property {number} q1
 * @property {number} q3
 * @property {number} iqr
 * @property {number|null} skewness     Adjusted Fisher Pearson G1. Null when n is under 3 or sd is 0.
 * @property {OutlierCheck} outliers
 * @property {import("./stepTrace.js").StepTrace} trace
 */
