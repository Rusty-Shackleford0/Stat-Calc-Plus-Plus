/* Process: quantitative breakdown. Produces a QuantitativeSummary with its StepTrace.
   Also exposes the plain statistic functions that bootstrap and the interval processes use,
   so every part of StatCalc2 computes mean, median, SD and quantiles the same way.
   Replaces descriptive.js from the first design. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Quantitative = (function () {
  /** Neumaier compensated sum: stays accurate on long columns of mixed sizes. */
  function sum(values) {
    var total = 0, carry = 0;
    for (var i = 0; i < values.length; i++) {
      var v = values[i], t = total + v;
      carry += Math.abs(total) >= Math.abs(v) ? (total - t) + v : (v - t) + total;
      total = t;
    }
    return total + carry;
  }

  function mean(values) { return sum(values) / values.length; }

  function sortAscending(values) {
    return Array.prototype.slice.call(values).sort(function (a, b) { return a - b; });
  }

  /** Quantile of sorted values, linear interpolation, h = (n - 1) p. */
  function quantileOfSorted(sorted, p) {
    var h = (sorted.length - 1) * p;
    var lo = Math.floor(h), hi = Math.ceil(h);
    return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
  }

  function median(values) { return quantileOfSorted(sortAscending(values), 0.5); }

  /** Sample variance, divide by n minus 1. Null when n is 1. */
  function variance(values) {
    var n = values.length;
    if (n < 2) return null;
    var m = mean(values);
    var sq = new Array(n);
    for (var i = 0; i < n; i++) sq[i] = (values[i] - m) * (values[i] - m);
    return sum(sq) / (n - 1);
  }

  function sd(values) {
    var v = variance(values);
    return v === null ? null : Math.sqrt(v);
  }

  /**
   * @param {import("../contracts/dataset.js").Column} column  A quantitative column.
   * @returns {import("../contracts/quantitativeSummary.js").QuantitativeSummary}
   */
  function summarize(column) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var x = column.values;
    var n = x.length;
    var sorted = sortAscending(x);
    var total = sum(x);
    var m = total / n;
    var dev2 = x.map(function (v) { return (v - m) * (v - m); });
    var dev3 = x.map(function (v) { return (v - m) * (v - m) * (v - m); });
    var ss = sum(dev2);
    var vari = n < 2 ? null : ss / (n - 1);
    var s = vari === null ? null : Math.sqrt(vari);
    var se = s === null ? null : s / Math.sqrt(n);
    var q1 = quantileOfSorted(sorted, 0.25);
    var med = quantileOfSorted(sorted, 0.5);
    var q3 = quantileOfSorted(sorted, 0.75);
    var iqr = q3 - q1;
    var m2 = ss / n;
    var m3 = sum(dev3) / n;
    var g1 = m2 > 0 ? m3 / Math.pow(m2, 1.5) : null;
    var skew = n >= 3 && g1 !== null ? g1 * Math.sqrt(n * (n - 1)) / (n - 2) : null;
    var lowFence = q1 - 1.5 * iqr;
    var highFence = q3 + 1.5 * iqr;
    var low = sorted.filter(function (v) { return v < lowFence; });
    var high = sorted.filter(function (v) { return v > highFence; });

    var trace = {
      method: "quantitative",
      formula: "mean = sum(x) / n; variance = sum((x - mean)^2) / (n - 1); quartiles at h = (n - 1) p; skewness G1 = g1 * sqrt(n(n - 1)) / (n - 2); fences = Q1 - 1.5 IQR, Q3 + 1.5 IQR",
      inputs: [
        { key: "column", label: "Column", value: column.name },
        { key: "n", label: "Values used", value: n },
        { key: "blank_count", label: "Blank cells skipped", value: column.blankCount },
        { key: "rejected_count", label: "Non number cells skipped", value: column.rejectedCount }
      ],
      steps: [
        { key: "sum", label: "Sum", value: total, expression: "sum of all " + n + " values" },
        { key: "mean", label: "Mean", value: m, expression: f(total) + " / " + n },
        { key: "sum_squared_deviations", label: "Sum of squared deviations", value: ss, expression: "sum((x - " + f(m) + ")^2)" },
        { key: "degrees_of_freedom", label: "Degrees of freedom", value: n - 1, expression: n + " - 1" },
        { key: "variance", label: "Sample variance", value: vari, expression: n < 2 ? "needs 2 or more values" : f(ss) + " / " + (n - 1) },
        { key: "sd", label: "Standard deviation", value: s, expression: n < 2 ? "needs 2 or more values" : "sqrt(" + f(vari) + ")" },
        { key: "se", label: "Standard error of the mean", value: se, expression: n < 2 ? "needs 2 or more values" : f(s) + " / sqrt(" + n + ")" },
        { key: "q1_position", label: "Q1 sorted position (0 based)", value: (n - 1) * 0.25, expression: "(" + n + " - 1) * 0.25" },
        { key: "median_position", label: "Median sorted position (0 based)", value: (n - 1) * 0.5, expression: "(" + n + " - 1) * 0.5" },
        { key: "q3_position", label: "Q3 sorted position (0 based)", value: (n - 1) * 0.75, expression: "(" + n + " - 1) * 0.75" },
        { key: "iqr", label: "Interquartile range", value: iqr, expression: f(q3) + " - " + f(q1) },
        { key: "m2", label: "Second central moment", value: m2, expression: f(ss) + " / " + n },
        { key: "m3", label: "Third central moment", value: m3, expression: "sum((x - mean)^3) / " + n },
        { key: "g1", label: "Raw skewness g1", value: g1, expression: g1 === null ? "no spread" : f(m3) + " / " + f(m2) + "^1.5" },
        { key: "low_fence", label: "Low outlier fence", value: lowFence, expression: f(q1) + " - 1.5 * " + f(iqr) },
        { key: "high_fence", label: "High outlier fence", value: highFence, expression: f(q3) + " + 1.5 * " + f(iqr) }
      ],
      outputs: [
        { key: "n", label: "Count", value: n },
        { key: "mean", label: "Mean", value: m },
        { key: "median", label: "Median", value: med },
        { key: "sd", label: "Standard deviation", value: s },
        { key: "se", label: "Standard error", value: se },
        { key: "variance", label: "Variance", value: vari },
        { key: "min", label: "Minimum", value: sorted[0] },
        { key: "q1", label: "First quartile", value: q1 },
        { key: "q3", label: "Third quartile", value: q3 },
        { key: "max", label: "Maximum", value: sorted[n - 1] },
        { key: "range", label: "Range", value: sorted[n - 1] - sorted[0] },
        { key: "iqr", label: "IQR", value: iqr },
        { key: "skewness", label: "Skewness", value: skew },
        { key: "outlier_count", label: "Outliers", value: low.length + high.length }
      ]
    };

    return {
      kind: "quantitative",
      columnName: column.name,
      n: n, sum: total, mean: m, median: med, variance: vari, sd: s, se: se,
      min: sorted[0], max: sorted[n - 1], range: sorted[n - 1] - sorted[0],
      q1: q1, q3: q3, iqr: iqr, skewness: skew,
      outliers: { lowFence: lowFence, highFence: highFence, low: low, high: high },
      trace: trace
    };
  }

  return {
    summarize: summarize,
    sum: sum, mean: mean, median: median, variance: variance, sd: sd,
    sortAscending: sortAscending, quantileOfSorted: quantileOfSorted
  };
})();
