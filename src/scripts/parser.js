/* Process: parsing. Turns file text into a Dataset (dataset contract), and types any column
   as quantitative, qualitative or empty (ColumnTypeRules). dataGrid uses buildColumn too,
   so a file and the hand entry grid are typed by the same rules.
   Handles comma, tab, semicolon and whitespace separated files, quoted CSV cells,
   one value per line, and one long line of values. Detects a header row. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Parser = (function () {
  var C = window.StatCalc2.Contracts;
  var rules = C.ColumnTypeRules;
  var NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/;

  function problem(field, code, message) {
    return { ok: false, problem: { field: field, code: code, message: message } };
  }

  function readNumber(cell) {
    var t = cell.trim();
    return NUMBER.test(t) ? Number(t) : null;
  }

  function toLines(text) {
    return text.replace(/^﻿/, "").split(/\r\n|\r|\n/).filter(function (l) { return l.trim() !== ""; });
  }

  function pickDelimiter(lines) {
    var sample = lines.slice(0, 20).join("\n");
    if (sample.indexOf("\t") !== -1) return "tab";
    var commas = (sample.match(/,/g) || []).length;
    var semis = (sample.match(/;/g) || []).length;
    if (commas > 0 && commas >= semis) return "comma";
    if (semis > 0) return "semicolon";
    if (lines.some(function (l) { return /\S\s+\S/.test(l.trim()); })) return "whitespace";
    return "newline";
  }

  /** Split one line into cells. Quoted cells may hold the delimiter and doubled quotes. */
  function splitLine(line, delimiter) {
    if (delimiter === "newline") return [line];
    if (delimiter === "whitespace") return line.trim().split(/\s+/);
    var sep = delimiter === "tab" ? "\t" : delimiter === "semicolon" ? ";" : ",";
    var cells = [];
    var cell = "";
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (quoted) {
        if (ch === "\"" && line[i + 1] === "\"") { cell += "\""; i++; }
        else if (ch === "\"") quoted = false;
        else cell += ch;
      } else if (ch === "\"" && cell.trim() === "") {
        quoted = true;
        cell = "";
      } else if (ch === sep) {
        cells.push(cell);
        cell = "";
      } else {
        cell += ch;
      }
    }
    cells.push(cell);
    return cells;
  }

  /** Read yes and no spellings (yes, y, true, 1 / no, n, false, 0) as "yes" and "no" when every cell is one and at least one is a word. */
  function mergeYesNo(cells) {
    var yes = C.YesNoWords.yes, no = C.YesNoWords.no;
    var lower = cells.map(function (c) { return c.toLowerCase(); });
    var all = lower.every(function (c) { return yes.indexOf(c) !== -1 || no.indexOf(c) !== -1; });
    var word = lower.some(function (c) { return c !== "1" && c !== "0"; });
    if (!all || !word) return cells;
    return lower.map(function (c) { return yes.indexOf(c) !== -1 ? "yes" : "no"; });
  }

  /**
   * Build one Column from its raw cells.
   * @param {string} name
   * @param {number} index
   * @param {string[]} raw
   * @param {"auto" | "quantitative" | "qualitative"} chosen
   * @returns {import("../contracts/dataset.js").Column}
   */
  function buildColumn(name, index, raw, chosen) {
    var filled = [];
    raw.forEach(function (c) {
      var t = c.trim();
      if (t !== "" && C.MissingMarkers.indexOf(t.toLowerCase()) === -1) filled.push(t);
    });
    var numbers = [];
    var notNumbers = [];
    filled.forEach(function (c) {
      var n = readNumber(c);
      if (n === null) notNumbers.push(c); else numbers.push(n);
    });

    var kind;
    if (filled.length === 0) kind = "empty";
    else if (chosen === "quantitative") kind = numbers.length > 0 ? "quantitative" : "empty";
    else if (chosen === "qualitative") kind = "qualitative";
    else {
      var numeric = numbers.length / filled.length >= rules.quantitativeShare;
      var zeroOne = notNumbers.length === 0 && numbers.every(function (v) { return v === 0 || v === 1; });
      kind = numeric && !(rules.zeroOneIsQualitative && zeroOne) ? "quantitative" : "qualitative";
    }

    var quantitative = kind === "quantitative" || (kind === "empty" && chosen === "quantitative");
    var categories = kind === "qualitative" ? mergeYesNo(filled) : [];
    return {
      name: name,
      index: index,
      kind: kind,
      kindSource: chosen === "auto" ? "auto" : "chosen",
      raw: raw,
      values: kind === "quantitative" ? numbers : [],
      categories: categories,
      blankCount: raw.length - filled.length,
      rejectedCount: quantitative ? notNumbers.length : 0,
      rejectedSamples: quantitative ? notNumbers.slice(0, 5) : []
    };
  }

  /**
   * Header when either:
   *  a first row label sits above a column whose other cells are all numbers, or
   *  every first row cell is filled text and none of them shows up again in its own column.
   */
  function detectHeader(rows) {
    if (rows.length < 2) return false;
    var first = rows[0];
    var below = function (i) {
      return rows.slice(1).map(function (r) { return (r[i] || "").trim(); }).filter(function (c) { return c !== ""; });
    };
    var labelOverNumbers = first.some(function (cell, i) {
      var b = below(i);
      return cell.trim() !== "" && readNumber(cell) === null && b.length > 0 && b.every(function (c) { return readNumber(c) !== null; });
    });
    if (labelOverNumbers) return true;
    return first.every(function (cell, i) {
      var label = cell.trim().toLowerCase();
      return label !== "" && readNumber(cell) === null &&
        below(i).every(function (c) { return c.toLowerCase() !== label; });
    });
  }

  /**
   * Parse the text of a .txt or .csv file. Every column is typed Auto.
   * @returns {import("../contracts/inputProblem.js").Outcome<import("../contracts/dataset.js").Dataset>}
   */
  function parseFile(text, fileName) {
    var lines = toLines(text);
    if (lines.length === 0) return problem("file", C.InputProblemCodes.empty, "The file is empty.");

    var delimiter = pickDelimiter(lines);
    var rows = lines.map(function (l) { return splitLine(l, delimiter); });
    if (rows.length === 1 && rows[0].length > 1) {
      rows = rows[0].map(function (c) { return [c]; });   /* one long line reads as one column */
    }

    var hasHeader = detectHeader(rows);
    var header = hasHeader ? rows[0] : null;
    var body = hasHeader ? rows.slice(1) : rows;
    var width = body.reduce(function (w, r) { return Math.max(w, r.length); }, 0);

    var columns = [];
    for (var i = 0; i < width; i++) {
      var raw = body.map(function (r) { return r[i] === undefined ? "" : r[i]; });
      var name = header && header[i] && header[i].trim() !== "" ? header[i].trim() : "column_" + (i + 1);
      columns.push(buildColumn(name, i, raw, "auto"));
    }

    if (!columns.some(function (c) { return c.kind !== "empty"; })) {
      return problem("file", C.InputProblemCodes.noUsableColumns, "Every column in this file is empty.");
    }

    return {
      ok: true,
      value: { source: "file", fileName: fileName, delimiter: delimiter, hasHeader: hasHeader, rowCount: body.length, columns: columns }
    };
  }

  /**
   * The column's usable value for every data row, in row order: a number (quantitative),
   * a category label (qualitative, yes and no merged), or null for a blank, missing or rejected cell.
   * Lets pairwise comparisons line rows up across two columns.
   * @param {import("../contracts/dataset.js").Column} column
   * @returns {Array<number|string|null>}
   */
  function rowValues(column) {
    var qi = 0, vi = 0;
    return column.raw.map(function (cell) {
      var t = cell.trim();
      if (t === "" || C.MissingMarkers.indexOf(t.toLowerCase()) !== -1) return null;
      if (column.kind === "qualitative") return column.categories[qi++];
      if (column.kind === "quantitative") return readNumber(t) === null ? null : column.values[vi++];
      return null;
    });
  }

  return { parseFile: parseFile, buildColumn: buildColumn, readNumber: readNumber, rowValues: rowValues };
})();
