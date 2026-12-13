/* Process: chi-square interval for the standard deviation. Produces an IntervalResult with its StepTrace.
     lower = sqrt((n - 1) s^2 / chi2(1 - alpha/2, n - 1))
     upper = sqrt((n - 1) s^2 / chi2(alpha/2, n - 1))
   Assumes the data itself is roughly bell shaped; findings flag it when the data is skewed. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.SdInterval = (function () {
  /**
   * @param {import("../contracts/quantitativeSummary.js").QuantitativeSummary} summary
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/intervalResult.js").IntervalResult | null}  Null when n is under 2.
   */
  function run(summary, level) {
    if (summary.n < 2) return null;
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var X = window.StatCalc2.ChiSquare;
    var n = summary.n;
    var df = n - 1;
    var top = df * summary.variance;
    var chiHigh = X.quantile(1 - level.alpha / 2, df);
    var chiLow = X.quantile(level.alpha / 2, df);
    var lower = Math.sqrt(top / chiHigh);
    var upper = Math.sqrt(top / chiLow);

    return {
      columnName: summary.columnName, target: "sd", category: null, method: "chi_square", level: level,
      n: n, estimate: summary.sd, lower: lower, upper: upper, achievedPercent: null, bootstrap: null,
      trace: {
        method: "chi_square",
        formula: "[sqrt((n - 1) s^2 / chi2(1 - alpha/2, n - 1)), sqrt((n - 1) s^2 / chi2(alpha/2, n - 1))]",
        inputs: [
          { key: "column", label: "Column", value: summary.columnName },
          { key: "confidence_percent", label: "Confidence level", value: level.percent },
          { key: "alpha", label: "Alpha", value: level.alpha },
          { key: "n", label: "Count", value: n },
          { key: "variance", label: "Sample variance", value: summary.variance }
        ],
        steps: [
          { key: "degrees_of_freedom", label: "Degrees of freedom", value: df, expression: n + " - 1" },
          { key: "numerator", label: "(n - 1) s^2", value: top, expression: df + " * " + f(summary.variance) },
          { key: "chi2_upper", label: "Chi-square upper quantile", value: chiHigh, expression: "chi2 at " + f(1 - level.alpha / 2) + " with " + df + " df" },
          { key: "chi2_lower", label: "Chi-square lower quantile", value: chiLow, expression: "chi2 at " + f(level.alpha / 2) + " with " + df + " df" }
        ],
        outputs: [
          { key: "estimate", label: "Standard deviation", value: summary.sd },
          { key: "lower", label: "Lower bound", value: lower, expression: "sqrt(" + f(top) + " / " + f(chiHigh) + ")" },
          { key: "upper", label: "Upper bound", value: upper, expression: "sqrt(" + f(top) + " / " + f(chiLow) + ")" },
          { key: "width", label: "Interval width", value: upper - lower }
        ]
      }
    };
  }

  return { run: run };
})();
