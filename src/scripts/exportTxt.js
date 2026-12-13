/* Process: export, .txt writer. Writes an Analysis in the fixed ExportLayout:
   bracketed section headers, one "key: value" per line, one blank line between sections,
   [END] as the last line. Trace lines are "group.key", e.g. steps.p_hat. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ExportTxt = (function () {
  var L = window.StatCalc2.Contracts.ExportLayout;

  function oneLine(text) { return String(text).replace(/[\r\n]+/g, " "); }

  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis
   * @param {string} exportedUtc
   * @returns {string}
   */
  function build(analysis, exportedUtc) {
    var F = window.StatCalc2.TraceValueFormat;
    var out = [];
    function kv(key, value) { out.push(oneLine(F.formatLine(key, value))); }
    function section(title) { if (out.length) out.push(""); out.push("[" + title + "]"); }
    function trace(t) {
      kv("formula", t.formula);
      L.traceGroups.slice(1).forEach(function (g) { t[g].forEach(function (s) { kv(g + "." + s.key, s.value); }); });
    }

    var d = analysis.dataset;
    section(L.sections.header);
    kv("version", analysis.version);
    kv("run_utc", analysis.createdUtc);
    kv("exported_utc", exportedUtc);
    kv("confidence_percent", analysis.level.percent);
    kv("bootstrap", analysis.bootstrap ? "yes" : "no");
    if (analysis.bootstrap) { kv("seed", analysis.bootstrap.seed); kv("resamples_requested", analysis.bootstrap.resamples); }
    kv("column_count", d.columns.length);

    section(L.sections.data);
    kv("source", d.source);
    kv("file_name", d.fileName);
    kv("delimiter", d.delimiter);
    kv("has_header", d.hasHeader);
    kv("row_count", d.rowCount);

    analysis.reports.forEach(function (rep) {
      var c = rep.column;
      var tag = "COLUMN " + rep.columnNumber;
      section(tag + " " + L.sections.columnData);
      kv("name", c.name);
      kv("kind", c.kind);
      kv("kind_source", c.kindSource);
      kv("usable_count", c.kind === "quantitative" ? c.values.length : c.categories.length);
      kv("blank_count", c.blankCount);
      kv("rejected_count", c.rejectedCount);
      kv("values", c.kind === "quantitative" ? c.values.map(String).join(L.dataValueSeparator)
        : c.kind === "qualitative" ? c.categories.join(L.dataValueSeparator) : "none");

      if (rep.summary) {
        section(tag + " " + L.sections.summary);
        trace(rep.summary.trace);
      }
      rep.intervals.forEach(function (iv, i) {
        section(tag + " " + L.sections.interval + " " + (i + 1));
        kv("target", iv.target);
        if (iv.category !== null) kv("category", iv.category);
        kv("method", iv.method);
        trace(iv.trace);
      });
      if (rep.findings) {
        section(tag + " " + L.sections.findings);
        kv("verdict", rep.findings.verdict);
        rep.findings.points.forEach(function (pt, i) {
          kv("point_" + (i + 1) + ".code", pt.code);
          kv("point_" + (i + 1) + ".weight", pt.weight);
          kv("point_" + (i + 1) + ".text", pt.text);
        });
      }
    });

    var report = analysis.report;
    function chartTable(spec) {
      kv("chart_id", spec.id);
      kv("chart", window.StatCalc2.Contracts.ChartTypes[spec.type].label);
      kv("title", spec.title);
      kv("note", spec.note);
      spec.table.rows.forEach(function (row, ri) {
        row.forEach(function (v, ci) { out.push(oneLine("row_" + (ri + 1) + "." + spec.table.columns[ci] + ": " + F.formatValue(v, spec.table.columns[ci]))); });
      });
    }
    if (report) {
      report.columns.forEach(function (c) {
        c.charts.forEach(function (spec, i) {
          section("COLUMN " + c.columnNumber + " " + L.sections.chart + " " + (i + 1));
          chartTable(spec);
        });
      });
      section(L.sections.overview);
      report.overview.forEach(function (pt, i) {
        kv("point_" + (i + 1) + ".code", pt.code);
        kv("point_" + (i + 1) + ".weight", pt.weight);
        kv("point_" + (i + 1) + ".text", pt.text);
      });
      var pairs = report.correlations.map(function (c) { return ["correlation", c.xName, c.yName, c.trace]; })
        .concat(report.groupSplits.map(function (g) { return ["group split", g.valueName, g.groupName, g.trace]; }))
        .concat(report.crossTabs.map(function (t) { return ["cross tab", t.rowName, t.colName, t.trace]; }));
      pairs.forEach(function (pr, i) {
        section(L.sections.pair + " " + (i + 1));
        kv("type", pr[0]);
        kv("first", pr[1]);
        kv("second", pr[2]);
        trace(pr[3]);
      });
      report.pairPoints.forEach(function (pt, i) {
        if (i === 0) section(L.sections.pair + " FINDINGS");
        kv("point_" + (i + 1) + ".code", pt.code);
        kv("point_" + (i + 1) + ".text", pt.text);
      });
      report.pairCharts.forEach(function (spec, i) {
        section(L.sections.pairChart + " " + (i + 1));
        chartTable(spec);
      });
    }

    section(L.sections.end);
    return out.join("\n") + "\n";
  }

  return { build: build };
})();
