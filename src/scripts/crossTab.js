/* Process: cross tab. Counts of one qualitative column within another, with a chi-square
   test of independence and Cramer's V. Produces a CrossTab with its StepTrace.
     expected = row total * column total / n
     chi2 = sum((observed - expected)^2 / expected), df = (rows - 1)(columns - 1)
     V = sqrt(chi2 / (n * min(rows - 1, columns - 1))) */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.CrossTab = (function () {
  /** Category list for one side, largest first, folded to ChartLimits.maxCategories. */
  function sideCategories(labels) {
    var Ql = window.StatCalc2.Qualitative;
    var byKey = {}, order = [];
    labels.forEach(function (l) {
      var k = Ql.key(l);
      if (!(k in byKey)) { byKey[k] = { category: l, count: 0 }; order.push(k); }
      byKey[k].count++;
    });
    var folded = Ql.fold(order.map(function (k) { return byKey[k]; }));
    var kept = {};
    folded.forEach(function (r, i) { if (r.folded === 0) kept[Ql.key(r.category)] = i; });
    var otherIndex = folded.length - 1;
    return {
      names: folded.map(function (r) { return r.category; }),
      indexOf: function (label) { var k = Ql.key(label); return k in kept ? kept[k] : otherIndex; }
    };
  }

  /**
   * @param {import("../contracts/dataset.js").Column} rowCol
   * @param {import("../contracts/dataset.js").Column} colCol
   * @returns {import("../contracts/pairResult.js").CrossTab}
   */
  function run(rowCol, colCol) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var P = window.StatCalc2.Parser;
    var a = P.rowValues(rowCol), b = P.rowValues(colCol);
    var pairsA = [], pairsB = [];
    for (var i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i] !== null && b[i] !== null) { pairsA.push(a[i]); pairsB.push(b[i]); }
    }
    var n = pairsA.length;
    var rows = sideCategories(pairsA), cols = sideCategories(pairsB);
    var counts = rows.names.map(function () { return cols.names.map(function () { return 0; }); });
    for (var j = 0; j < n; j++) counts[rows.indexOf(pairsA[j])][cols.indexOf(pairsB[j])]++;

    var rowTotals = counts.map(function (r) { return r.reduce(function (t, v) { return t + v; }, 0); });
    var colTotals = cols.names.map(function (_, c) { return counts.reduce(function (t, r) { return t + r[c]; }, 0); });
    var chi2 = 0, small = 0;
    counts.forEach(function (r, ri) {
      r.forEach(function (obs, ci) {
        var exp = rowTotals[ri] * colTotals[ci] / n;
        if (exp < 5) small++;
        if (exp > 0) chi2 += (obs - exp) * (obs - exp) / exp;
      });
    });
    var df = (rows.names.length - 1) * (cols.names.length - 1);
    var usable = n > 0 && df > 0;
    var p = usable ? 1 - window.StatCalc2.ChiSquare.cdf(chi2, df) : null;
    var m = Math.min(rows.names.length - 1, cols.names.length - 1);
    var v = usable && m > 0 ? Math.sqrt(chi2 / (n * m)) : null;

    return {
      kind: "crossTab", rowName: rowCol.name, colName: colCol.name, n: n,
      rowCategories: rows.names, colCategories: cols.names, counts: counts,
      chiSquare: usable ? chi2 : null, degreesOfFreedom: usable ? df : null, pValue: p, cramersV: v, smallExpected: small,
      trace: {
        method: "crossTab",
        formula: "chi2 = sum((observed - expected)^2 / expected), expected = row total * column total / n; V = sqrt(chi2 / (n * min(r - 1, c - 1)))",
        inputs: [
          { key: "row_column", label: "Rows", value: rowCol.name },
          { key: "col_column", label: "Columns", value: colCol.name },
          { key: "n", label: "Rows with both", value: n }
        ],
        steps: [
          { key: "row_count", label: "Row categories", value: rows.names.length },
          { key: "col_count", label: "Column categories", value: cols.names.length },
          { key: "degrees_of_freedom", label: "Degrees of freedom", value: df, expression: "(" + rows.names.length + " - 1) * (" + cols.names.length + " - 1)" },
          { key: "small_expected", label: "Cells with expected count under 5", value: small }
        ],
        outputs: [
          { key: "chi_square", label: "Chi-square", value: usable ? chi2 : null },
          { key: "p_value", label: "p value", value: p },
          { key: "cramers_v", label: "Cramer's V", value: v, expression: v === null ? "not defined" : "sqrt(" + f(chi2) + " / (" + n + " * " + m + "))" }
        ]
      }
    };
  }

  return { run: run };
})();
