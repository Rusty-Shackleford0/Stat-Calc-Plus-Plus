/* Process: correlation. Pearson r and the least squares line for two quantitative columns,
   over rows where both cells hold numbers. Produces a CorrelationResult with its StepTrace.
     r = Sxy / sqrt(Sxx Syy), slope = Sxy / Sxx, intercept = mean_y - slope mean_x
     t = r sqrt((n - 2) / (1 - r^2)) with n - 2 df gives the p value for r = 0
     Fisher z = atanh(r), +/- z_crit / sqrt(n - 3), back through tanh, gives the interval for r */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Correlation = (function () {
  /**
   * @param {import("../contracts/dataset.js").Column} xCol
   * @param {import("../contracts/dataset.js").Column} yCol
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/pairResult.js").CorrelationResult}
   */
  function run(xCol, yCol, level) {
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var P = window.StatCalc2.Parser;
    var xr = P.rowValues(xCol), yr = P.rowValues(yCol);
    var x = [], y = [];
    for (var i = 0; i < Math.min(xr.length, yr.length); i++) {
      if (xr[i] !== null && yr[i] !== null) { x.push(xr[i]); y.push(yr[i]); }
    }
    var n = x.length;
    var Q = window.StatCalc2.Quantitative;
    var mx = n ? Q.mean(x) : null, my = n ? Q.mean(y) : null;
    var sxx = 0, syy = 0, sxy = 0;
    for (var j = 0; j < n; j++) {
      sxx += (x[j] - mx) * (x[j] - mx);
      syy += (y[j] - my) * (y[j] - my);
      sxy += (x[j] - mx) * (y[j] - my);
    }
    var usable = n >= 3 && sxx > 0 && syy > 0;
    var r = usable ? Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))) : null;
    var slope = usable ? sxy / sxx : null;
    var intercept = usable ? my - slope * mx : null;
    var t = null, p = null, lo = null, hi = null, zc = null, z = null;
    if (usable) {
      if (Math.abs(r) >= 1) { p = 0; }
      else {
        t = r * Math.sqrt((n - 2) / (1 - r * r));
        p = 2 * (1 - window.StatCalc2.StudentT.cdf(Math.abs(t), n - 2));
      }
      if (n > 3 && Math.abs(r) < 1) {
        z = 0.5 * Math.log((1 + r) / (1 - r));
        zc = window.StatCalc2.NormalQuantile.twoSidedZ(level.alpha);
        lo = Math.tanh(z - zc / Math.sqrt(n - 3));
        hi = Math.tanh(z + zc / Math.sqrt(n - 3));
      }
    }

    return {
      kind: "correlation", xName: xCol.name, yName: yCol.name, n: n,
      r: r, rSquared: r === null ? null : r * r, slope: slope, intercept: intercept, pValue: p, rLower: lo, rUpper: hi,
      trace: {
        method: "correlation",
        formula: "r = Sxy / sqrt(Sxx * Syy); slope = Sxy / Sxx; t = r * sqrt((n - 2) / (1 - r^2)); Fisher z = atanh(r) +/- z / sqrt(n - 3)",
        inputs: [
          { key: "x_column", label: "X column", value: xCol.name },
          { key: "y_column", label: "Y column", value: yCol.name },
          { key: "n", label: "Rows with both values", value: n },
          { key: "confidence_percent", label: "Confidence level", value: level.percent }
        ],
        steps: [
          { key: "mean_x", label: "Mean of X", value: mx },
          { key: "mean_y", label: "Mean of Y", value: my },
          { key: "sxx", label: "Sxx", value: sxx, expression: "sum((x - mean_x)^2)" },
          { key: "syy", label: "Syy", value: syy, expression: "sum((y - mean_y)^2)" },
          { key: "sxy", label: "Sxy", value: sxy, expression: "sum((x - mean_x)(y - mean_y))" },
          { key: "t_statistic", label: "t statistic", value: t, expression: t === null ? "not defined" : f(r) + " * sqrt(" + (n - 2) + " / (1 - " + f(r) + "^2))" },
          { key: "fisher_z", label: "Fisher z", value: z, expression: z === null ? "not defined" : "atanh(" + f(r) + ")" }
        ],
        outputs: [
          { key: "r", label: "Correlation r", value: r },
          { key: "r_squared", label: "r squared", value: r === null ? null : r * r },
          { key: "slope", label: "Slope", value: slope, expression: usable ? f(sxy) + " / " + f(sxx) : undefined },
          { key: "intercept", label: "Intercept", value: intercept },
          { key: "p_value", label: "p value", value: p },
          { key: "r_lower", label: "Lower bound for r", value: lo },
          { key: "r_upper", label: "Upper bound for r", value: hi }
        ]
      }
    };
  }

  return { run: run };
})();
