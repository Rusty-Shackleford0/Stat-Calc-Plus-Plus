/* Process: saved data checks. New in StatCalc ++. Owned by the Data card sections.
   checkSettings and checkDataset give back the entry as it will be kept, or throw an Error whose
   message is the reason (the template's APP.data check rule). fromDataset turns a Dataset into a
   SavedDataset; toDataset turns it back through Parser.buildColumn, so a loaded data set is typed by
   the same rules as a file and Runs to the same numbers. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.SavedDataCheck = (function () {
  var C = window.StatCalc2.Contracts;
  var L = C.SavedDataLimits;
  var levels = C.ConfidenceLevels;
  var boot = C.BootstrapLimits;

  function fail(message) { throw new Error(message); }

  function wholeIn(value, min, max, what) {
    var n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) fail(what + " must be a whole number from " + min + " to " + max.toLocaleString("en-US"));
    return n;
  }

  /** @returns {import("../contracts/savedData.js").SavedSettings} */
  function checkSettings(e) {
    if (!e || typeof e !== "object") fail("settings need to be an object");
    var preset = Number(e.preset);
    if (levels.presets.indexOf(preset) === -1) fail("the preset level must be one of " + levels.presets.join(", "));
    var custom = e.custom === undefined || e.custom === null ? "" : String(e.custom).trim();
    if (custom !== "") {
      var p = Number(custom);
      if (!/^(\d+(\.\d*)?|\.\d+)$/.test(custom) || p < levels.customMin || p > levels.customMax) {
        fail("the custom level must be a number from " + levels.customMin + " to " + levels.customMax);
      }
    }
    return {
      preset: preset,
      custom: custom,
      resamples: wholeIn(e.resamples, boot.resamplesMin, boot.resamplesMax, "resamples"),
      seed: wholeIn(e.seed, boot.seedMin, boot.seedMax, "the seed")
    };
  }

  /** @returns {import("../contracts/savedData.js").SavedDataset} */
  function checkDataset(e) {
    if (!e || typeof e !== "object") fail("a data set needs to be an object");
    var name = String(e.name === undefined || e.name === null ? "" : e.name).trim();
    if (!name) fail("a data set needs a name");
    if (name.length > L.nameMax) fail(name.slice(0, 20) + " has a name longer than " + L.nameMax + " characters");
    if (e.source !== "file" && e.source !== "grid") fail(name + " needs a source of file or grid");
    if (L.delimiters.indexOf(e.delimiter) === -1) fail(name + " has an unknown delimiter");
    if (!Array.isArray(e.columns) || e.columns.length < L.columnsMin || e.columns.length > L.columnsMax) {
      fail(name + " needs " + L.columnsMin + " to " + L.columnsMax + " columns");
    }
    var rows = -1;
    var columns = e.columns.map(function (c, i) {
      if (!c || typeof c !== "object") fail(name + ", column " + (i + 1) + " is not an object");
      if (L.chosenTypes.indexOf(c.chosen) === -1) fail(name + ", column " + (i + 1) + " has an unknown type");
      if (!Array.isArray(c.raw) || !c.raw.every(function (x) { return typeof x === "string"; })) fail(name + ", column " + (i + 1) + " needs its cells as text");
      if (rows === -1) rows = c.raw.length;
      else if (c.raw.length !== rows) fail(name + " has columns of different lengths");
      var colName = String(c.name === undefined || c.name === null ? "" : c.name).trim() || "column_" + (i + 1);
      return { name: colName, chosen: c.chosen, raw: c.raw.slice() };
    });
    var kept = {
      name: name,
      savedUtc: typeof e.savedUtc === "string" ? e.savedUtc : "",
      source: e.source,
      fileName: e.source === "file" && typeof e.fileName === "string" ? e.fileName : null,
      delimiter: e.delimiter,
      hasHeader: e.hasHeader === true,
      rowCount: rows,
      columns: columns,
      favorite: e.favorite === true
    };
    if (JSON.stringify(kept).length > L.datasetMaxChars) fail(name + " is larger than 1 MB as stored");
    return kept;
  }

  /**
   * @param {import("../contracts/dataset.js").Dataset} ds
   * @param {string} name
   * @returns {import("../contracts/savedData.js").SavedDataset}
   */
  function fromDataset(ds, name) {
    return checkDataset({
      name: name,
      savedUtc: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      source: ds.source,
      fileName: ds.fileName,
      delimiter: ds.delimiter,
      hasHeader: ds.hasHeader,
      columns: ds.columns.map(function (col) {
        var chosen = col.kindSource === "auto" ? "auto" : col.kind === "qualitative" ? "qualitative" : "quantitative";
        return { name: col.name, chosen: chosen, raw: col.raw.slice() };
      })
    });
  }

  /**
   * @param {import("../contracts/savedData.js").SavedDataset} saved
   * @returns {import("../contracts/inputProblem.js").Outcome<import("../contracts/dataset.js").Dataset>}
   */
  function toDataset(saved) {
    var P = window.StatCalc2.Parser;
    var columns = saved.columns.map(function (c, i) { return P.buildColumn(c.name, i, c.raw.slice(), c.chosen); });
    if (!columns.some(function (col) { return col.kind !== "empty"; })) {
      return { ok: false, problem: { field: "file", code: C.InputProblemCodes.noUsableColumns, message: "Every column in " + saved.name + " is empty." } };
    }
    return {
      ok: true,
      value: { source: saved.source, fileName: saved.fileName, delimiter: saved.delimiter, hasHeader: saved.hasHeader, rowCount: saved.rowCount, columns: columns }
    };
  }

  return { checkSettings: checkSettings, checkDataset: checkDataset, fromDataset: fromDataset, toDataset: toDataset };
})();
