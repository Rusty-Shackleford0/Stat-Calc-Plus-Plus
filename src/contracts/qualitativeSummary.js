/* Contract: QualitativeSummary.
   Owned by qualitative. Read by breakdownView, findings, and export. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * One row of the frequency table.
 * @typedef {Object} CategoryCount
 * @property {string} category   Label as first seen in the column.
 * @property {number} count
 * @property {number} share      count / n, from 0 to 1.
 */

/**
 * Frequency breakdown of one qualitative column.
 * Categories are sorted by count, largest first; ties keep the order first seen.
 * @typedef {Object} QualitativeSummary
 * @property {"qualitative"} kind
 * @property {string} columnName
 * @property {number} n                 Filled cells.
 * @property {number} distinctCount
 * @property {CategoryCount[]} categories
 * @property {string[]} mode            Most common category, more than one when tied.
 * @property {import("./stepTrace.js").StepTrace} trace
 */
