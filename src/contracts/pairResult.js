/* Contract: results that compare two columns.
   CorrelationResult: produced by correlation (quantitative with quantitative).
   GroupSplit: produced by groupSplit (quantitative split by a qualitative column).
   CrossTab: produced by crossTab (qualitative with qualitative).
   All read by chartData, reportOverview, and the exports. Every one carries a StepTrace. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * Pearson correlation and least squares line, over rows where both cells are numbers.
 * @typedef {Object} CorrelationResult
 * @property {"correlation"} kind
 * @property {string} xName
 * @property {string} yName
 * @property {number} n              Complete pairs used.
 * @property {number|null} r         Null when either column has no spread or n is under 3.
 * @property {number|null} rSquared
 * @property {number|null} slope     y = intercept + slope x.
 * @property {number|null} intercept
 * @property {number|null} pValue    Two sided test of r = 0, t with n - 2 df.
 * @property {number|null} rLower    Fisher z interval at the run's confidence level.
 * @property {number|null} rUpper
 * @property {import("./stepTrace.js").StepTrace} trace
 */

/**
 * One group of a quantitative column, split by a qualitative column's categories.
 * @typedef {Object} GroupStats
 * @property {string} category
 * @property {number} n
 * @property {number} mean
 * @property {number} median
 * @property {number} min
 * @property {number} q1
 * @property {number} q3
 * @property {number} max
 * @property {number} whiskerLow
 * @property {number} whiskerHigh
 * @property {number[]} outliers
 */

/**
 * @typedef {Object} GroupSplit
 * @property {"groupSplit"} kind
 * @property {string} valueName      The quantitative column.
 * @property {string} groupName      The qualitative column.
 * @property {number} n              Rows with a number and a category.
 * @property {GroupStats[]} groups   Largest group first, past ChartLimits.maxCategories folded into Other.
 * @property {number|null} fStatistic  One way ANOVA across the groups. Null with fewer than 2 groups of 2 or more.
 * @property {number|null} pValue      Chance of group means this far apart if the groups were really alike.
 * @property {import("./stepTrace.js").StepTrace} trace
 */

/**
 * Counts of one qualitative column within another, with a chi-square test of independence.
 * @typedef {Object} CrossTab
 * @property {"crossTab"} kind
 * @property {string} rowName
 * @property {string} colName
 * @property {number} n
 * @property {string[]} rowCategories
 * @property {string[]} colCategories
 * @property {number[][]} counts
 * @property {number|null} chiSquare
 * @property {number|null} degreesOfFreedom
 * @property {number|null} pValue
 * @property {number|null} cramersV  Strength of association, 0 to 1.
 * @property {number} smallExpected  Cells with an expected count under 5 (the test is rough when this is above 0).
 * @property {import("./stepTrace.js").StepTrace} trace
 */

/** Thresholds the report uses to describe a pair. Changing a value here changes the wording, nowhere else. */
window.StatCalc2.Contracts.PairRules = Object.freeze({
  strongR: 0.7,             /* |r| at or above: strong */
  moderateR: 0.4,           /* |r| at or above: moderate; below: weak */
  strongV: 0.5,             /* Cramer's V at or above: strong association */
  moderateV: 0.3,
  significance: 0.05        /* p below this: unlikely to be chance alone */
});
