/* Contract: Dataset.
   Produced by parser (from a file) and dataGrid (from the hand entry grid).
   Read by quantitative, qualitative, bootstrap, the views, and export.
   Every column is quantitative, qualitative, or empty. Nothing downstream re-parses raw text. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * quantitative: numbers. Gets center, spread, shape, and the t, order statistic and chi-square intervals.
 * qualitative: categories (colors, yes and no, codes). Gets a frequency table and a Wilson interval per category.
 * empty: no filled cells. Listed as skipped.
 * @typedef {"quantitative" | "qualitative" | "empty"} ColumnKind
 */

/**
 * How the kind was set.
 * auto: decided by ColumnTypeRules. chosen: picked in the hand entry grid.
 * @typedef {"auto" | "chosen"} KindSource
 */

/**
 * One column.
 * @typedef {Object} Column
 * @property {string} name           Header text, or "column_1", "column_2" when there is no header.
 * @property {number} index          Zero based position.
 * @property {ColumnKind} kind
 * @property {KindSource} kindSource
 * @property {string[]} raw          Cells exactly as read, blanks included.
 * @property {number[]} values       Quantitative: the numbers in order. Otherwise empty.
 * @property {string[]} categories   Qualitative: each filled cell's category label in order, yes and no words merged (YesNoWords). Otherwise empty.
 * @property {number} blankCount     Empty cells and missing markers (MissingMarkers), skipped.
 * @property {number} rejectedCount  Quantitative only: filled cells that were not numbers, skipped.
 * @property {string[]} rejectedSamples  Up to 5 of those cells, so findings can name them.
 */

/**
 * The data from one Run.
 * @typedef {Object} Dataset
 * @property {"file" | "grid"} source
 * @property {string|null} fileName  Null for the grid.
 * @property {"comma" | "tab" | "semicolon" | "whitespace" | "newline" | "grid"} delimiter
 * @property {boolean} hasHeader
 * @property {number} rowCount       Data rows, header excluded.
 * @property {Column[]} columns
 */

/** Rules for Auto typing. Parser and dataGrid both follow them. */
window.StatCalc2.Contracts.ColumnTypeRules = Object.freeze({
  /* a column is quantitative when at least this share of its filled cells are numbers */
  quantitativeShare: 0.9,
  /* a column holding only 0 and 1 is read as qualitative (a yes and no code), unless chosen otherwise */
  zeroOneIsQualitative: true,
  /* category labels group without regard to case or outer spaces; the first spelling seen is kept */
  categoryCaseInsensitive: true
});

/** Cells that mean "no value". They count as blank, so a column of numbers with an "n/a" stays quantitative. Compared lower case after trimming. */
window.StatCalc2.Contracts.MissingMarkers = Object.freeze(["n/a", "na", "null", "none", "missing", "-", "?", "."]);

/** When every filled cell of a qualitative column is one of these and at least one is a word, the column is read as yes and no. */
window.StatCalc2.Contracts.YesNoWords = Object.freeze({
  yes: Object.freeze(["yes", "y", "true", "1"]),
  no: Object.freeze(["no", "n", "false", "0"])
});
