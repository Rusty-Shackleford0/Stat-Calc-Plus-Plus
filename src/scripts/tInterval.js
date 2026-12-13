/* Process: t interval for the mean. Produces an IntervalResult with its StepTrace.
     mean +/- t * s / sqrt(n), with t the two sided critical value at n - 1 degrees of freedom. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.TInterval = (function () {
  /**
   * @param {import("../contracts/quantitativeSummary.js").QuantitativeSummary} summary
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/intervalResult.js").IntervalResult | null}  Null when n is under 2.
   */
  function run(summary, level) {
    if (summary.n < 2) return null;
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var n = summary.n;
    var df = n - 1;
    var t = window.StatCalc2.StudentT.twoSidedCritical(level.alpha, df);
    var margin = t * summary.se;
    var lower = summary.mean - margin;
    var upper = summary.mean + margin;

    return {
      columnName: summary.columnName, target: "mean", category: null, method: "t", level: level,
      n: n, estimate: summary.mean, lower: lower, upper: upper, achievedPercent: null, bootstrap: null,
      trace: {
        method: "t",
        formula: "mean +/- t(1 - alpha/2, n - 1) * s / sqrt(n)",
        inputs: [
          { key: "column", label: "Column", value: summary.columnName },
          { key: "confidence_percent", label: "Confidence level", value: level.percent },
          { key: "alpha", label: "Alpha", value: level.alpha, expression: "1 - " + f(level.percent, "confidence_percent") + " / 100" },
          { key: "n", label: "Count", value: n },
          { key: "mean", label: "Mean", value: summary.mean },
          { key: "sd", label: "Standard deviation", value: summary.sd }
        ],
        steps: [
          { key: "degrees_of_freedom", label: "Degrees of freedom", value: df, expression: n + " - 1" },
          { key: "t_critical", label: "Critical t", value: t, expression: "t quantile at " + f(1 - level.alpha / 2) + " with " + df + " df" },
          { key: "se", label: "Standard error", value: summary.se, expression: f(summary.sd) + " / sqrt(" + n + ")" },
          { key: "margin", label: "Margin", value: margin, expression: f(t) + " * " + f(summary.se) }
        ],
        outputs: [
          { key: "estimate", label: "Mean", value: summary.mean },
          { key: "lower", label: "Lower bound", value: lower, expression: f(summary.mean) + " - " + f(margin) },
          { key: "upper", label: "Upper bound", value: upper, expression: f(summary.mean) + " + " + f(margin) },
          { key: "width", label: "Interval width", value: upper - lower }
        ]
      }
    };
  }

  return { run: run };
})();
