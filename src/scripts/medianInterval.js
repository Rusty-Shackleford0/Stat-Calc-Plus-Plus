/* Process: order statistic interval for the median. Produces an IntervalResult with its StepTrace.
   With values sorted x(1) to x(n), the interval [x(l), x(n - l + 1)] covers the median with
   probability 1 - 2 P(B <= l - 1), where B is Binomial(n, 0.5). StatCalc2 takes the largest l
   that still reaches the level asked, so the achieved coverage is at or above it. When even
   [min, max] falls short (very small n), it reports [min, max] with the coverage it reaches. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.MedianInterval = (function () {
  /** Cumulative P(B <= j) for Binomial(n, 0.5), j = 0 to n, computed in logs to avoid underflow. */
  function binomialHalfCdf(n) {
    var G = window.StatCalc2.GammaFunctions;
    var lgN = G.logGamma(n + 1);
    var ln2n = n * Math.LN2;
    var out = new Float64Array(n + 1);
    var running = 0;
    for (var j = 0; j <= n; j++) {
      running += Math.exp(lgN - G.logGamma(j + 1) - G.logGamma(n - j + 1) - ln2n);
      out[j] = Math.min(1, running);
    }
    return out;
  }

  /**
   * @param {import("../contracts/dataset.js").Column} column
   * @param {import("../contracts/quantitativeSummary.js").QuantitativeSummary} summary
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/intervalResult.js").IntervalResult}
   */
  function run(column, summary, level) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var sorted = window.StatCalc2.Quantitative.sortAscending(column.values);
    var n = sorted.length;
    var cdf = binomialHalfCdf(n);
    var target = 1 - level.alpha;
    var l = 1;
    var coverage = 1 - 2 * cdf[0];
    for (var cand = 1; cand <= Math.floor((n + 1) / 2); cand++) {
      var cov = 1 - 2 * cdf[cand - 1];
      if (cov >= target - 1e-12) { l = cand; coverage = cov; } else break;
    }
    if (n === 1) coverage = 0;
    var u = n - l + 1;
    var lower = sorted[l - 1];
    var upper = sorted[u - 1];
    var achieved = Math.round(coverage * 1e6) / 1e4;

    return {
      columnName: column.name, target: "median", category: null, method: "order_statistic", level: level,
      n: n, estimate: summary.median, lower: lower, upper: upper, achievedPercent: achieved, bootstrap: null,
      trace: {
        method: "order_statistic",
        formula: "[x(l), x(n - l + 1)], largest l with 1 - 2 * P(Binomial(n, 0.5) <= l - 1) >= level",
        inputs: [
          { key: "column", label: "Column", value: column.name },
          { key: "confidence_percent", label: "Confidence level", value: level.percent },
          { key: "n", label: "Count", value: n }
        ],
        steps: [
          { key: "lower_rank", label: "Lower rank l", value: l },
          { key: "upper_rank", label: "Upper rank n - l + 1", value: u, expression: n + " - " + l + " + 1" },
          { key: "tail_probability", label: "P(B <= l - 1)", value: cdf[l - 1], expression: "Binomial(" + n + ", 0.5) up to " + (l - 1) },
          { key: "coverage", label: "Exact coverage", value: coverage, expression: "1 - 2 * " + f(cdf[l - 1]) },
          { key: "achieved_percent", label: "Coverage reached (%)", value: achieved }
        ],
        outputs: [
          { key: "estimate", label: "Median", value: summary.median },
          { key: "lower", label: "Lower bound", value: lower, expression: "value at sorted rank " + l },
          { key: "upper", label: "Upper bound", value: upper, expression: "value at sorted rank " + u },
          { key: "width", label: "Interval width", value: upper - lower }
        ]
      }
    };
  }

  return { run: run };
})();
