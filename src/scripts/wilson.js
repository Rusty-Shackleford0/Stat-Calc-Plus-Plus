/* Process: Wilson score interval for one category's share. Produces an IntervalResult with its StepTrace.
   For k values in the category out of n at confidence level 1 minus alpha:
     p_hat  = k / n
     z      = two sided critical value of the standard normal
     denom  = 1 + z^2 / n
     center = (p_hat + z^2 / (2n)) / denom
     margin = z * sqrt(p_hat (1 - p_hat) / n + z^2 / (4 n^2)) / denom
     lower  = center - margin, upper = center + margin */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Wilson = (function () {
  /**
   * @param {number} k
   * @param {number} n
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @param {string} columnName
   * @param {string} category
   * @returns {import("../contracts/intervalResult.js").IntervalResult}
   */
  function run(k, n, level, columnName, category) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var z = window.StatCalc2.NormalQuantile.twoSidedZ(level.alpha);
    var z2 = z * z;
    var p = k / n;
    var denom = 1 + z2 / n;
    var centerTop = p + z2 / (2 * n);
    var center = centerTop / denom;
    var underRoot = p * (1 - p) / n + z2 / (4 * n * n);
    var root = Math.sqrt(underRoot);
    var margin = z * root / denom;
    var lower = Math.max(0, center - margin);
    var upper = Math.min(1, center + margin);

    return {
      columnName: columnName, target: "share", category: category, method: "wilson", level: level,
      n: n, estimate: p, lower: lower, upper: upper, achievedPercent: null, bootstrap: null,
      trace: {
        method: "wilson",
        formula: "(p_hat + z^2/(2n) +/- z*sqrt(p_hat(1 - p_hat)/n + z^2/(4n^2))) / (1 + z^2/n)",
        inputs: [
          { key: "column", label: "Column", value: columnName },
          { key: "category", label: "Category", value: category },
          { key: "confidence_percent", label: "Confidence level", value: level.percent },
          { key: "alpha", label: "Alpha", value: level.alpha, expression: "1 - " + f(level.percent, "confidence_percent") + " / 100" },
          { key: "k", label: "Count in category", value: k },
          { key: "n", label: "Total", value: n }
        ],
        steps: [
          { key: "p_hat", label: "Sample share", value: p, expression: k + " / " + n },
          { key: "z", label: "Critical value", value: z, expression: "inverse normal of (1 - " + f(level.alpha) + " / 2)" },
          { key: "z_squared", label: "z squared", value: z2, expression: f(z) + "^2" },
          { key: "denominator", label: "Denominator", value: denom, expression: "1 + " + f(z2) + " / " + n },
          { key: "center_numerator", label: "Center numerator", value: centerTop, expression: f(p) + " + " + f(z2) + " / " + (2 * n) },
          { key: "center", label: "Interval center", value: center, expression: f(centerTop) + " / " + f(denom) },
          { key: "under_root", label: "Under the square root", value: underRoot, expression: f(p) + " * " + f(1 - p) + " / " + n + " + " + f(z2) + " / " + (4 * n * n) },
          { key: "root", label: "Square root", value: root, expression: "sqrt(" + f(underRoot) + ")" },
          { key: "margin", label: "Margin", value: margin, expression: f(z) + " * " + f(root) + " / " + f(denom) }
        ],
        outputs: [
          { key: "estimate", label: "Share", value: p },
          { key: "lower", label: "Lower bound", value: lower, expression: f(center) + " - " + f(margin) },
          { key: "upper", label: "Upper bound", value: upper, expression: f(center) + " + " + f(margin) },
          { key: "width", label: "Interval width", value: upper - lower }
        ]
      }
    };
  }

  return { run: run };
})();
