/* Process: export, .xlsx writer. Writes an Analysis (with its Report) as an Excel workbook
   with the sheets named in ExportLayout.xlsxSheets, each a plain table with a bold, frozen
   header row. Numbers go in as real numbers at full precision so Excel can calculate with
   them. The workbook parts are packed by zipStore; no outside library is used. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ExportXlsx = (function () {
  var L = window.StatCalc2.Contracts.ExportLayout;
  var NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  var RNS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

  function xml(text) {
    return String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function colName(i) {
    var s = "";
    for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s;
    return s;
  }

  function cell(ref, v, bold) {
    var style = bold ? ' s="1"' : "";
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '"' + style + "><v>" + v + "</v></c>";
    if (typeof v === "boolean") return '<c r="' + ref + '" t="b"' + style + "><v>" + (v ? 1 : 0) + "</v></c>";
    var t = String(v).slice(0, 32767);
    return '<c r="' + ref + '" t="inlineStr"' + style + '><is><t xml:space="preserve">' + xml(t) + "</t></is></c>";
  }

  function sheetXml(table) {
    var widths = table.columns.map(function (c) { return Math.min(60, Math.max(10, String(c).length + 2)); });
    table.rows.slice(0, 200).forEach(function (r) { r.forEach(function (v, i) { widths[i] = Math.min(60, Math.max(widths[i] || 10, String(v === null ? "" : v).length + 2)); }); });
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="' + NS + '">';
    out += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    out += "<cols>" + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols><sheetData>";
    out += '<row r="1">' + table.columns.map(function (c, i) { return cell(colName(i) + "1", c, true); }).join("") + "</row>";
    table.rows.forEach(function (r, ri) {
      out += '<row r="' + (ri + 2) + '">' + r.map(function (v, ci) { return cell(colName(ci) + (ri + 2), v, false); }).join("") + "</row>";
    });
    return out + "</sheetData></worksheet>";
  }

  /* Sheet contents */

  function overviewSheet(a, exportedUtc) {
    var rows = [
      ["run", "version", a.version], ["run", "run_utc", a.createdUtc], ["run", "exported_utc", exportedUtc],
      ["run", "source", a.dataset.fileName || "hand entered"], ["run", "rows", a.dataset.rowCount],
      ["run", "confidence_percent", a.level.percent], ["run", "bootstrap", a.bootstrap ? "yes" : "no"]
    ];
    if (a.bootstrap) rows.push(["run", "seed", a.bootstrap.seed], ["run", "resamples_requested", a.bootstrap.resamples]);
    if (a.report) {
      a.report.overview.forEach(function (pt) { rows.push(["overview", pt.code, pt.text]); });
      a.report.pairPoints.forEach(function (pt) { rows.push(["pairs", pt.code, pt.text]); });
    }
    return { columns: ["part", "key", "value"], rows: rows };
  }

  function summarySheet(a) {
    var rows = [];
    a.reports.forEach(function (rep) {
      if (!rep.summary) { rows.push([rep.column.name, rep.column.kind, "status", "Status", "skipped"]); return; }
      rep.summary.trace.outputs.forEach(function (o) { rows.push([rep.column.name, rep.column.kind, o.key, o.label, o.value]); });
    });
    return { columns: ["column", "kind", "key", "label", "value"], rows: rows };
  }

  function intervalsSheet(a) {
    var rows = [];
    a.reports.forEach(function (rep) {
      rep.intervals.forEach(function (iv) {
        var b = iv.bootstrap;
        rows.push([rep.column.name, iv.target, iv.category, iv.method, iv.level.percent, iv.estimate, iv.lower, iv.upper, iv.upper - iv.lower, iv.n,
          iv.achievedPercent, b ? b.seed : null, b ? b.resamplesCompleted : null, b ? b.standardError : null]);
      });
    });
    return { columns: ["column", "target", "category", "method", "confidence_percent", "estimate", "lower", "upper", "width", "n", "achieved_percent", "seed", "resamples_completed", "bootstrap_se"], rows: rows };
  }

  function findingsSheet(a) {
    var rows = [];
    a.reports.forEach(function (rep) {
      if (!rep.findings) return;
      rows.push([rep.column.name, 0, "verdict", "info", rep.findings.verdict]);
      rep.findings.points.forEach(function (pt, i) { rows.push([rep.column.name, i + 1, pt.code, pt.weight, pt.text]); });
    });
    return { columns: ["column", "point", "code", "weight", "text"], rows: rows };
  }

  function pairList(a) {
    if (!a.report) return [];
    return a.report.correlations.map(function (c) { return { type: "correlation", first: c.xName, second: c.yName, trace: c.trace }; })
      .concat(a.report.groupSplits.map(function (g) { return { type: "group split", first: g.valueName, second: g.groupName, trace: g.trace }; }))
      .concat(a.report.crossTabs.map(function (t) { return { type: "cross tab", first: t.rowName, second: t.colName, trace: t.trace }; }));
  }

  function pairsSheet(a) {
    var rows = [];
    pairList(a).forEach(function (p) { p.trace.outputs.forEach(function (o) { rows.push([p.type, p.first, p.second, o.key, o.label, o.value]); }); });
    return { columns: ["type", "first", "second", "key", "label", "value"], rows: rows };
  }

  function chartSheet(a) {
    var rows = [];
    if (!a.report) return { columns: ["chart_id", "chart", "title", "row", "field", "value"], rows: rows };
    var C = window.StatCalc2.Contracts.ChartTypes;
    var specs = [];
    a.report.columns.forEach(function (c) { specs = specs.concat(c.charts); });
    specs = specs.concat(a.report.pairCharts);
    specs.forEach(function (s) {
      s.table.rows.forEach(function (r, ri) { r.forEach(function (v, ci) { rows.push([s.id, C[s.type].label, s.title, ri + 1, s.table.columns[ci], v]); }); });
    });
    return { columns: ["chart_id", "chart", "title", "row", "field", "value"], rows: rows };
  }

  function stepsSheet(a) {
    var rows = [];
    function add(source, t) {
      rows.push([source, t.method, "formula", "formula", "Formula", "", t.formula]);
      ["inputs", "steps", "outputs"].forEach(function (g) {
        t[g].forEach(function (s) { rows.push([source, t.method, g, s.key, s.label, s.expression || "", s.value]); });
      });
    }
    a.reports.forEach(function (rep) {
      if (rep.summary) add(rep.column.name + " summary", rep.summary.trace);
      rep.intervals.forEach(function (iv, i) { add(rep.column.name + " interval " + (i + 1), iv.trace); });
    });
    pairList(a).forEach(function (p) { add(p.type + ": " + p.first + " and " + p.second, p.trace); });
    return { columns: ["source", "method", "group", "key", "label", "expression", "value"], rows: rows };
  }

  function dataSheet(a) {
    var P = window.StatCalc2.Parser;
    var cols = a.dataset.columns;
    var raw = cols.map(function (c) { return c.raw; });
    var rows = [];
    for (var r = 0; r < a.dataset.rowCount; r++) {
      rows.push(cols.map(function (c, i) {
        var cellText = raw[i][r] === undefined ? "" : raw[i][r];
        var n = c.kind === "quantitative" ? P.readNumber(cellText) : null;
        return n === null ? cellText : n;
      }));
    }
    return { columns: cols.map(function (c) { return c.name; }), rows: rows };
  }

  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis
   * @param {string} exportedUtc
   * @returns {Uint8Array}  The .xlsx file.
   */
  function build(analysis, exportedUtc) {
    var makers = {
      "Overview": function () { return overviewSheet(analysis, exportedUtc); },
      "Summary": function () { return summarySheet(analysis); },
      "Intervals": function () { return intervalsSheet(analysis); },
      "Findings": function () { return findingsSheet(analysis); },
      "Pairs": function () { return pairsSheet(analysis); },
      "Chart data": function () { return chartSheet(analysis); },
      "Steps": function () { return stepsSheet(analysis); },
      "Data": function () { return dataSheet(analysis); }
    };
    var names = L.xlsxSheets;
    var files = [];
    files.push({ name: "[Content_Types].xml", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      names.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") +
      "</Types>" });
    files.push({ name: "_rels/.rels", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: "xl/workbook.xml", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="' + NS + '" xmlns:r="' + RNS + '"><sheets>' +
      names.map(function (n, i) { return '<sheet name="' + xml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>" });
    files.push({ name: "xl/_rels/workbook.xml.rels", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      names.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") +
      '<Relationship Id="rId' + (names.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    files.push({ name: "xl/styles.xml", text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="' + NS + '">' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
      '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' });
    names.forEach(function (n, i) { files.push({ name: "xl/worksheets/sheet" + (i + 1) + ".xml", text: sheetXml(makers[n]()) }); });
    return window.StatCalc2.ZipStore.pack(files, new Date());
  }

  return { build: build };
})();
