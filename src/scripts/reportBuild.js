/* Process: report build. Runs the pairwise comparisons, the chart data and the overview,
   and assembles the Report (report contract) for one Analysis. Pairs cover the first
   ChartLimits.maxPairColumns columns of each kind. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ReportBuild = (function () {
  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis  With findings already written.
   * @returns {import("../contracts/report.js").Report}
   */
  function build(analysis) {
    var S = window.StatCalc2, L = S.Contracts.ChartLimits;
    /* ID or row number columns (findings code id_like) are left out of the pairs: their links mean nothing. */
    var idLike = function (r) { return r.findings && r.findings.points.some(function (pt) { return pt.code === S.Contracts.FindingCodes.idLike; }); };
    var quant = analysis.reports.filter(function (r) { return r.column.kind === "quantitative" && r.summary && !idLike(r); }).slice(0, L.maxPairColumns);
    var qual = analysis.reports.filter(function (r) { return r.column.kind === "qualitative" && r.summary; }).slice(0, L.maxPairColumns);

    var correlations = [], groupSplits = [], crossTabs = [];
    for (var i = 0; i < quant.length; i++) for (var j = i + 1; j < quant.length; j++) {
      correlations.push(S.Correlation.run(quant[i].column, quant[j].column, analysis.level));
    }
    quant.forEach(function (q) { qual.forEach(function (c) { groupSplits.push(S.GroupSplit.run(q.column, c.column)); }); });
    for (var a = 0; a < qual.length; a++) for (var b = a + 1; b < qual.length; b++) {
      crossTabs.push(S.CrossTab.run(qual[a].column, qual[b].column));
    }

    var words = S.ReportOverview.write(analysis, { correlations: correlations, groupSplits: groupSplits, crossTabs: crossTabs });
    return {
      overview: words.overview,
      columns: analysis.reports.map(function (rep) {
        return { columnNumber: rep.columnNumber, columnName: rep.column.name, charts: S.ChartData.columnCharts(rep, analysis.level) };
      }),
      correlations: correlations,
      groupSplits: groupSplits,
      crossTabs: crossTabs,
      pairCharts: S.ChartData.pairCharts(analysis, correlations, groupSplits, crossTabs),
      pairPoints: words.pairPoints
    };
  }

  return { build: build };
})();
