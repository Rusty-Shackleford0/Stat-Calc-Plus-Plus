/* Contract: SavedSettings and SavedDataset.
   New in StatCalc ++. Owned by the Data card sections "settings" and "datasets".
   Checked by savedDataCheck, kept by the app in local storage, exported and imported by the Data card.
   Results are never kept: a saved data set is turned back into a Dataset and Run again. */
window.StatCalc2 = window.StatCalc2 || {};
window.StatCalc2.Contracts = window.StatCalc2.Contracts || {};

/**
 * The settings the page keeps between visits.
 * @typedef {Object} SavedSettings
 * @property {number} preset        The last pressed preset level, one of ConfidenceLevels.presets.
 * @property {string} custom        The Custom level box as typed, "" for none.
 * @property {number} resamples     Bootstrap resamples, within BootstrapLimits.
 * @property {number} seed          Bootstrap seed, within BootstrapLimits.
 */

/**
 * One column as kept: enough to build the same Column again through Parser.buildColumn.
 * @typedef {Object} SavedColumn
 * @property {string} name
 * @property {"auto" | "quantitative" | "qualitative"} chosen  "auto" unless the type was picked in the grid.
 * @property {string[]} raw     Cells exactly as read, blanks included.
 */

/**
 * A data set the operator chose to save.
 * @typedef {Object} SavedDataset
 * @property {string} name          1 to SavedDataLimits.nameMax characters, unique without regard to case.
 * @property {string} savedUtc      ISO 8601.
 * @property {"file" | "grid"} source
 * @property {string|null} fileName
 * @property {"comma" | "tab" | "semicolon" | "whitespace" | "newline" | "grid"} delimiter
 * @property {boolean} hasHeader
 * @property {number} rowCount
 * @property {SavedColumn[]} columns
 * @property {boolean} [favorite]   Set by the list manager.
 */

window.StatCalc2.Contracts.SavedDataLimits = Object.freeze({
  nameMax: 60,
  columnsMin: 1,
  columnsMax: 200,
  /* one data set, as stored (JSON characters) */
  datasetMaxChars: 1048576,
  delimiters: Object.freeze(["comma", "tab", "semicolon", "whitespace", "newline", "grid"]),
  chosenTypes: Object.freeze(["auto", "quantitative", "qualitative"])
});
