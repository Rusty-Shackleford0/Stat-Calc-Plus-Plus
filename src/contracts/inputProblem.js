/* Contract: InputProblem and Outcome.
   Shared contract for parser, dataGrid, fileImport, confidenceLevel, bootstrap, and main.
   Processes never throw at the page. They return an Outcome, and the page shows any
   problem in plain words next to the step it belongs to. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * @typedef {Object} InputProblem
 * @property {string} field    Element id the problem points at, e.g. "bootSeed", "dataGrid", or "file".
 * @property {string} code     One of InputProblemCodes.
 * @property {string} message  Plain words for the screen.
 */

/**
 * @template T
 * @typedef {{ ok: true, value: T } | { ok: false, problem: InputProblem }} Outcome
 */

window.StatCalc2.Contracts.InputProblemCodes = Object.freeze({
  empty: "empty",                         /* nothing loaded or typed */
  noUsableColumns: "no_usable_columns",   /* every column is empty */
  notNumber: "not_number",
  notInteger: "not_integer",
  outOfRange: "out_of_range",
  tooFewValues: "too_few_values",
  unreadableFile: "unreadable_file",
  wrongFileType: "wrong_file_type"
});
