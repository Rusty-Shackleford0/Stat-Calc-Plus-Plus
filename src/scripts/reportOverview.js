/* Process: report overview. Writes the plain language summary across every column and every
   pair, by fixed rules (FindingRules and PairRules). Same numbers, same sentences, every time. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ReportOverview = (function () {
  var C = window.StatCalc2.Contracts;
  var oc = C.OverviewCodes, R = C.PairRules;

  function point(code, weight, text) { return { code: code, weight: weight, text: text }; }
  function p(v) { return window.StatCalc2.TraceValueFormat.formatProse(v); }

  /** p values print as "p = 0.0152", or "p < 0.0001" when smaller. */
  function pv(v) { return v < 0.0001 ? "p < 0.0001" : "p = " + p(v); }

  var flagWords = {
    small_sample: "small sample", skew_right: "skewed high", skew_left: "skewed low", outliers: "outliers",
    no_spread: "no spread", methods_disagree: "formula and bootstrap intervals differ", cells_skipped: "unreadable cells skipped",
    id_like: "looks like an ID", empty_column: "skipped (no usable values)"
  };

  function strength(r) {
    var a = Math.abs(r);
    return a >= R.strongR ? "strong" : a >= R.moderateR ? "moderate" : "weak";
  }

  function vStrength(v) { return v >= R.strongV ? "strong" : v >= R.moderateV ? "moderate" : "weak"; }

  function correlationText(c) {
    if (c.r === null) return c.xName + " and " + c.yName + ": no correlation could be measured (too few rows, or one column has no spread).";
    var dir = c.r > 0 ? "rise together" : "move in opposite directions";
    var real = c.pValue !== null && c.pValue < R.significance;
    var notable = real && Math.abs(c.r) >= R.moderateR;
    return c.xName + " and " + c.yName + ": " + strength(c.r) + " link, r = " + p(c.r) + " (" + c.n + " rows). " +
      (notable ? "They " + dir + ", unlikely to be chance (" + pv(c.pValue) + "). A link is not proof that one causes the other."
        : real ? "Unlikely to be chance (" + pv(c.pValue) + "), but too weak to matter much."
        : "Could easily be chance (" + pv(c.pValue) + ").");
  }

  function splitText(g) {
    if (g.pValue === null || g.groups.length < 2) return g.valueName + " by " + g.groupName + ": too few groups to compare.";
    var byMed = g.groups.slice().sort(function (a, b) { return b.median - a.median; });
    var hi = byMed[0], lo = byMed[byMed.length - 1];
    var real = g.pValue < R.significance;
    return g.valueName + " by " + g.groupName + ": the median runs from " + p(lo.median) + " (" + lo.category + ") to " + p(hi.median) + " (" + hi.category + "). " +
      (real ? "The groups differ by more than chance would explain (ANOVA p = " + p(g.pValue) + ")." : "The difference could be chance (ANOVA p = " + p(g.pValue) + ").");
  }

  function tabText(t) {
    if (t.pValue === null) return t.colName + " within " + t.rowName + ": not enough categories to test.";
    var real = t.pValue < R.significance;
    return t.colName + " within " + t.rowName + ": " + (real ? "the mix of " + t.colName + " changes across " + t.rowName + " (" : "no clear link (") +
      "chi-square " + pv(t.pValue) + ", Cramer's V = " + p(t.cramersV) + ", " + vStrength(t.cramersV) + ")." +
      (t.smallExpected ? " " + t.smallExpected + " cells expect fewer than 5 values, so read this test as rough." : "");
  }

  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis
   * @param {{ correlations: Array, groupSplits: Array, crossTabs: Array }} pairs
   * @returns {{ overview: import("../contracts/findings.js").FindingPoint[], pairPoints: import("../contracts/findings.js").FindingPoint[] }}
   */
  function write(analysis, pairs) {
    var reps = analysis.reports;
    var count = function (k) { return reps.filter(function (r) { return r.column.kind === k; }).length; };
    var overview = [];
    overview.push(point(oc.columnCount, "info", reps.length + " columns over " + analysis.dataset.rowCount + " rows: " + count("quantitative") + " quantitative, " +
      count("qualitative") + " qualitative" + (count("empty") ? ", " + count("empty") + " skipped" : "") + ". " + p(analysis.level.percent) + "% confidence" +
      (analysis.bootstrap ? ", bootstrap with seed " + analysis.bootstrap.seed + "." : ", formula intervals only.")));

    reps.forEach(function (rep) {
      if (!rep.findings) return;
      var words = [];
      rep.findings.points.forEach(function (pt) {
        if (pt.weight === "check" && flagWords[pt.code] && words.indexOf(flagWords[pt.code]) === -1) words.push(flagWords[pt.code]);
      });
      if (words.length) overview.push(point(oc.flags, "check", rep.column.name + ": " + words.join(", ") + "."));
    });

    var linked = pairs.correlations.filter(function (c) { return c.r !== null && Math.abs(c.r) >= R.moderateR && c.pValue < R.significance; })
      .sort(function (a, b) { return Math.abs(b.r) - Math.abs(a.r); });
    if (linked.length) linked.slice(0, 3).forEach(function (c) { overview.push(point(oc.strongPair, "info", correlationText(c))); });
    else if (pairs.correlations.length) overview.push(point(oc.noPairs, "info", "No pair of quantitative columns shows a clear link."));

    pairs.groupSplits.forEach(function (g) { if (g.pValue !== null && g.pValue < R.significance) overview.push(point(oc.groupGap, "info", splitText(g))); });
    pairs.crossTabs.forEach(function (t) { if (t.pValue !== null && t.pValue < R.significance) overview.push(point(oc.association, "info", tabText(t))); });

    var pairPoints = []
      .concat(pairs.correlations.map(function (c) { return point(c.r !== null && c.pValue < R.significance ? oc.strongPair : oc.noPairs, "info", correlationText(c)); }))
      .concat(pairs.groupSplits.map(function (g) { return point(oc.groupGap, "info", splitText(g)); }))
      .concat(pairs.crossTabs.map(function (t) { return point(oc.association, t.smallExpected ? "check" : "info", tabText(t)); }));

    return { overview: overview, pairPoints: pairPoints };
  }

  return { write: write };
})();
