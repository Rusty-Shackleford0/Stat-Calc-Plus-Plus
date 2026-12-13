/* Process: group split. A quantitative column broken out by a qualitative column's categories,
   with a five number summary per group and a one way ANOVA across the groups.
   Produces a GroupSplit with its StepTrace.
     F = (between groups sum of squares / (k - 1)) / (within groups sum of squares / (N - k))
     p = P(F distribution with k - 1 and N - k df > F) = I_{d2 / (d2 + d1 F)}(d2 / 2, d1 / 2) */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.GroupSplit = (function () {
  function groupStats(category, values) {
    var Q = window.StatCalc2.Quantitative;
    var s = Q.sortAscending(values);
    var q1 = Q.quantileOfSorted(s, 0.25), q3 = Q.quantileOfSorted(s, 0.75), iqr = q3 - q1;
    var lowFence = q1 - 1.5 * iqr, highFence = q3 + 1.5 * iqr;
    var inside = s.filter(function (v) { return v >= lowFence && v <= highFence; });
    return {
      category: category, n: s.length, mean: Q.mean(s), median: Q.quantileOfSorted(s, 0.5),
      min: s[0], q1: q1, q3: q3, max: s[s.length - 1],
      whiskerLow: inside.length ? inside[0] : s[0], whiskerHigh: inside.length ? inside[inside.length - 1] : s[s.length - 1],
      outliers: s.filter(function (v) { return v < lowFence || v > highFence; })
    };
  }

  /**
   * @param {import("../contracts/dataset.js").Column} valueCol  Quantitative.
   * @param {import("../contracts/dataset.js").Column} groupCol  Qualitative.
   * @returns {import("../contracts/pairResult.js").GroupSplit}
   */
  function run(valueCol, groupCol) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var P = window.StatCalc2.Parser, Ql = window.StatCalc2.Qualitative, L = window.StatCalc2.Contracts.ChartLimits;
    var vals = P.rowValues(valueCol), cats = P.rowValues(groupCol);
    var byKey = {}, order = [];
    for (var i = 0; i < Math.min(vals.length, cats.length); i++) {
      if (vals[i] === null || cats[i] === null) continue;
      var k = Ql.key(cats[i]);
      if (!(k in byKey)) { byKey[k] = { category: cats[i], values: [] }; order.push(k); }
      byKey[k].values.push(vals[i]);
    }
    var kept = Ql.fold(order.map(function (k) { return { category: byKey[k].category, count: byKey[k].values.length }; }));
    var keptNames = kept.filter(function (r) { return r.folded === 0; }).map(function (r) { return r.category; });
    var other = [];
    order.forEach(function (k) { if (keptNames.indexOf(byKey[k].category) === -1) other = other.concat(byKey[k].values); });
    var groups = keptNames.map(function (name) {
      var k = Ql.key(name);
      return groupStats(name, byKey[k].values);
    });
    if (other.length) groups.push(groupStats(L.otherLabel, other));

    var N = 0, grand = 0;
    groups.forEach(function (g) { N += g.n; grand += g.mean * g.n; });
    grand = N ? grand / N : null;
    var usable = groups.filter(function (g) { return g.n >= 1; });
    var ssb = 0, ssw = 0;
    usable.forEach(function (g) {
      var key = g.category === L.otherLabel && other.length ? null : Ql.key(g.category);
      var v = key === null ? other : byKey[key].values;
      ssb += g.n * (g.mean - grand) * (g.mean - grand);
      v.forEach(function (x) { ssw += (x - g.mean) * (x - g.mean); });
    });
    var kGroups = usable.length;
    var d1 = kGroups - 1, d2 = N - kGroups;
    var F = null, p = null;
    if (kGroups >= 2 && d2 > 0 && ssw > 0) {
      F = (ssb / d1) / (ssw / d2);
      p = window.StatCalc2.GammaFunctions.incompleteBeta(d2 / (d2 + d1 * F), d2 / 2, d1 / 2);
    } else if (kGroups >= 2 && d2 > 0 && ssw === 0 && ssb > 0) {
      p = 0;
    }

    var steps = [
      { key: "grand_mean", label: "Mean of all rows used", value: grand },
      { key: "group_count", label: "Groups", value: kGroups },
      { key: "ss_between", label: "Between groups sum of squares", value: ssb, expression: "sum(n_g * (mean_g - " + f(grand) + ")^2)" },
      { key: "ss_within", label: "Within groups sum of squares", value: ssw, expression: "sum((x - mean_g)^2)" },
      { key: "df_between", label: "Between groups df", value: d1, expression: kGroups + " - 1" },
      { key: "df_within", label: "Within groups df", value: d2, expression: N + " - " + kGroups }
    ];
    groups.forEach(function (g, gi) {
      steps.push({ key: "group_" + (gi + 1) + "_mean", label: "Mean of " + g.category + " (n " + g.n + ")", value: g.mean });
    });

    return {
      kind: "groupSplit", valueName: valueCol.name, groupName: groupCol.name, n: N, groups: groups, fStatistic: F, pValue: p,
      trace: {
        method: "groupSplit",
        formula: "F = (SS_between / (k - 1)) / (SS_within / (N - k)); p from the F distribution",
        inputs: [
          { key: "value_column", label: "Values", value: valueCol.name },
          { key: "group_column", label: "Groups", value: groupCol.name },
          { key: "n", label: "Rows with both", value: N }
        ],
        steps: steps,
        outputs: [
          { key: "f_statistic", label: "F statistic", value: F, expression: F === null ? "not defined" : "(" + f(ssb) + " / " + d1 + ") / (" + f(ssw) + " / " + d2 + ")" },
          { key: "p_value", label: "p value", value: p }
        ]
      }
    };
  }

  return { run: run };
})();
