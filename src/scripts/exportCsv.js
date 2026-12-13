/* Process: export, .csv writer. Writes an Analysis as one tidy table with the columns
   section, column, item, group, key, value (ExportLayout). One fact per row, so it sorts and
   filters cleanly in a spreadsheet and loads into any analysis tool.
   column is the column name; item numbers the intervals and findings points within a column. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ExportCsv = (function () {
  var L = window.StatCalc2.Contracts.ExportLayout;

  /** Quote a cell when it holds a comma, a quote, or a line break (RFC 4180). */
  function cell(value) {
    var text = String(value);
    return /[",\r\n]/.test(text) ? "\"" + text.replace(/"/g, "\"\"") + "\"" : text;
  }

  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis
   * @param {string} exportedUtc
   * @returns {string}
   */
  function build(analysis, exportedUtc) {
    var fmt = window.StatCalc2.TraceValueFormat.formatValue;
    var rows = [L.csvColumns.slice()];
    function row(section, column, item, group, key, value) {
      rows.push([section, column, item, group, key, typeof value === "string" ? value : fmt(value, key)]);
    }
    function trace(section, column, item, t) {
      row(section, column, item, "formula", "formula", t.formula);
      L.traceGroups.slice(1).forEach(function (g) { t[g].forEach(function (s) { row(section, column, item, g, s.key, s.value); }); });
    }

    var d = analysis.dataset;
    row("export", "", "", "", "version", analysis.version);
    row("export", "", "", "", "run_utc", analysis.createdUtc);
    row("export", "", "", "", "exported_utc", exportedUtc);
    row("export", "", "", "", "confidence_percent", analysis.level.percent);
    row("export", "", "", "", "bootstrap", analysis.bootstrap ? "yes" : "no");
    if (analysis.bootstrap) {
      row("export", "", "", "", "seed", analysis.bootstrap.seed);
      row("export", "", "", "", "resamples_requested", analysis.bootstrap.resamples);
    }
    row("data", "", "", "", "source", d.source);
    row("data", "", "", "", "file_name", d.fileName || "none");
    row("data", "", "", "", "delimiter", d.delimiter);
    row("data", "", "", "", "has_header", d.hasHeader ? "true" : "false");
    row("data", "", "", "", "row_count", d.rowCount);

    analysis.reports.forEach(function (rep) {
      var c = rep.column;
      row("column", c.name, "", "", "column_number", rep.columnNumber);
      row("column", c.name, "", "", "kind", c.kind);
      row("column", c.name, "", "", "kind_source", c.kindSource);
      row("column", c.name, "", "", "blank_count", c.blankCount);
      row("column", c.name, "", "", "rejected_count", c.rejectedCount);
      var vals = c.kind === "quantitative" ? c.values.map(String) : c.categories;
      vals.forEach(function (v, i) { row("column", c.name, "", "values", "value_" + (i + 1), v); });

      if (rep.summary) trace("summary", c.name, "", rep.summary.trace);
      rep.intervals.forEach(function (iv, i) {
        var item = String(i + 1);
        row("interval", c.name, item, "meta", "target", iv.target);
        if (iv.category !== null) row("interval", c.name, item, "meta", "category", iv.category);
        row("interval", c.name, item, "meta", "method", iv.method);
        trace("interval", c.name, item, iv.trace);
      });
      if (rep.findings) {
        row("findings", c.name, "", "", "verdict", rep.findings.verdict);
        rep.findings.points.forEach(function (pt, i) {
          row("findings", c.name, String(i + 1), pt.code, pt.weight, pt.text);
        });
      }
    });

    var report = analysis.report;
    function chartRows(section, column, spec) {
      row(section, column, spec.id, "chart", "type", spec.type);
      row(section, column, spec.id, "chart", "title", spec.title);
      spec.table.rows.forEach(function (r, ri) {
        r.forEach(function (v, ci) { row(section, column, spec.id, "row_" + (ri + 1), spec.table.columns[ci], typeof v === "string" ? v : fmt(v, spec.table.columns[ci])); });
      });
    }
    if (report) {
      report.columns.forEach(function (c) { c.charts.forEach(function (spec) { chartRows("chart", c.columnName, spec); }); });
      report.overview.forEach(function (pt, i) { row("overview", "", String(i + 1), pt.code, pt.weight, pt.text); });
      var pairs = report.correlations.map(function (c) { return ["correlation", c.xName + " and " + c.yName, c.trace]; })
        .concat(report.groupSplits.map(function (g) { return ["group split", g.valueName + " by " + g.groupName, g.trace]; }))
        .concat(report.crossTabs.map(function (t) { return ["cross tab", t.colName + " within " + t.rowName, t.trace]; }));
      pairs.forEach(function (pr, i) {
        row("pair", pr[1], String(i + 1), "meta", "type", pr[0]);
        trace("pair", pr[1], String(i + 1), pr[2]);
      });
      report.pairPoints.forEach(function (pt, i) { row("pair_findings", "", String(i + 1), pt.code, pt.weight, pt.text); });
      report.pairCharts.forEach(function (spec) { chartRows("pair_chart", "", spec); });
    }

    return rows.map(function (r) { return r.map(cell).join(","); }).join("\r\n") + "\r\n";
  }

  return { build: build };
})();
