/* Process: findings. Writes the Stage 4 plain language write up for one column from its
   ColumnReport, by the fixed rules and thresholds in the findings contract (FindingRules).
   Points come in a fixed order: data quality, center, shape, spread, intervals.
   Nothing is guessed: the same numbers always give the same sentences. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Findings = (function () {
  var C = window.StatCalc2.Contracts;
  var codes = C.FindingCodes;
  var rules = C.FindingRules;

  function point(code, weight, text) { return { code: code, weight: weight, text: text }; }

  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }

  function listWords(items) {
    if (items.length <= 1) return items.join("");
    return items.slice(0, -1).join(", ") + " and " + items[items.length - 1];
  }

  function find(intervals, target, method, category) {
    return intervals.filter(function (iv) {
      return iv.target === target && iv.method === method && (category === undefined || iv.category === category);
    })[0] || null;
  }

  /** Do two intervals for the same thing agree? Bounds within a share of the formula interval's width. */
  function agree(formula, boot, share) {
    var width = Math.max(formula.upper - formula.lower, 1e-12);
    var gap = Math.max(Math.abs(formula.lower - boot.lower), Math.abs(formula.upper - boot.upper));
    return gap <= (share || rules.agreeShareOfWidth) * width;
  }

  function qualityPoints(column, points) {
    if (column.blankCount > 0 || column.rejectedCount > 0) {
      var parts = [];
      if (column.blankCount > 0) parts.push(plural(column.blankCount, "blank or missing cell (like n/a) was", "blank or missing cells (like n/a) were") + " skipped");
      if (column.rejectedCount > 0) {
        parts.push(plural(column.rejectedCount, "cell was not a number", "cells were not numbers") +
          " and " + (column.rejectedCount === 1 ? "was" : "were") + " skipped (" +
          column.rejectedSamples.map(function (s) { return "\"" + s + "\""; }).join(", ") +
          (column.rejectedCount > column.rejectedSamples.length ? " and others" : "") + ")");
      }
      points.push(point(codes.cellsSkipped, column.rejectedCount > 0 ? "check" : "info", parts.join("; ") + "."));
    }
  }

  function quantitative(report, level) {
    var F = window.StatCalc2.TraceValueFormat;
    var p = F.formatProse;
    var s = report.summary;
    var col = report.column;
    var points = [];
    qualityPoints(col, points);

    if (s.n < rules.smallSample) {
      points.push(point(codes.smallSample, "check", "Only " + plural(s.n, "value", "values") + ". With fewer than " + rules.smallSample +
        ", intervals come out wide and lean harder on their assumptions."));
    }

    var sorted = window.StatCalc2.Quantitative.sortAscending(col.values);
    var countsUp = s.n >= 3 && sorted.every(function (v, i) { return Number.isInteger(v) && (i === 0 || v - sorted[i - 1] === 1); });
    if (countsUp) {
      points.push(point(codes.idLike, "check", "These values are whole numbers counting up by 1 with no repeats, which looks like an ID or row number. Its averages and intervals probably do not mean much."));
    }

    points.push(point(codes.centerLevel, "info", "The typical value is about " + p(s.median) + " (the median). The average is " + p(s.mean) + "."));

    var shape = "roughly balanced";
    var lopsided = s.skewness !== null && Math.abs(s.skewness) >= rules.skewModerate;
    if (s.sd === 0 || s.sd === null) {
      points.push(point(codes.noSpread, "check", s.n < 2 ? "There is only one value, so there is no spread to measure." :
        "Every value is the same (" + p(s.min) + "), so there is no spread and no intervals for the SD."));
      shape = "with no spread";
    } else if (s.skewness !== null) {
      var a = Math.abs(s.skewness);
      if (a < rules.skewModerate) {
        points.push(point(codes.symmetric, "info", "The values spread out about evenly on both sides of the center (skewness " + p(s.skewness) + "), so the mean and median tell the same story."));
      } else {
        var strong = a >= rules.skewStrong;
        var right = s.skewness > 0;
        shape = (strong ? "strongly skewed " : "leaning ") + (right ? "toward high values" : "toward low values");
        points.push(point(right ? codes.skewRight : codes.skewLeft, strong ? "check" : "info",
          (strong ? "The values are strongly lopsided" : "The values lean to one side") + " (skewness " + p(s.skewness) + "): a tail of " +
          (right ? "high" : "low") + " values pulls the average " + (right ? "up" : "down") + ", so the mean (" + p(s.mean) + ") sits " +
          (right ? "above" : "below") + " the median (" + p(s.median) + "). The median is the better guide to a typical value here."));
      }
    }

    var outs = s.outliers.low.concat(s.outliers.high);
    if (outs.length > 0) {
      var shown = outs.slice(0, 5).map(p);
      points.push(point(codes.outliers, "check", plural(outs.length, "value sits", "values sit") + " far outside the rest (beyond " +
        p(s.outliers.lowFence) + " to " + p(s.outliers.highFence) + "): " + listWords(shown) + (outs.length > 5 ? " and more" : "") +
        ". Check " + (outs.length === 1 ? "it is real and not a typing error." : "they are real and not typing errors.")));
    }

    if (s.sd) {
      points.push(point(codes.spread, "info", "The middle half of the values runs from " + p(s.q1) + " to " + p(s.q3) +
        ". A typical value sits about " + p(s.sd) + " from the average."));
    }

    var tIv = find(report.intervals, "mean", "t");
    var bMean = find(report.intervals, "mean", "bootstrap");
    var medIv = find(report.intervals, "median", "order_statistic");
    var sdIv = find(report.intervals, "sd", "chi_square");
    var bSd = find(report.intervals, "sd", "bootstrap");
    if (tIv) {
      points.push(point(codes.intervalWidth, "info", "At " + p(level.percent) + "% confidence, the true average is likely between " +
        p(tIv.lower) + " and " + p(tIv.upper) + (medIv ? ", and the true median between " + p(medIv.lower) + " and " + p(medIv.upper) : "") + "."));
    }
    if (medIv && medIv.achievedPercent !== null && medIv.achievedPercent < level.percent) {
      points.push(point(codes.smallSample, "check", "With only " + s.n + " values, even the widest median interval (the minimum to the maximum) only reaches " +
        p(medIv.achievedPercent) + "% confidence, short of the " + p(level.percent) + "% asked."));
    }
    if (tIv && bMean) {
      if (agree(tIv, bMean)) {
        points.push(point(codes.methodsAgree, "info", "The formula interval and the bootstrap interval for the average agree, so the bell curve assumption behind the t interval holds well enough for this data."));
      } else {
        var both = "The formula interval for the average (" + p(tIv.lower) + " to " + p(tIv.upper) + ") and the bootstrap interval (" + p(bMean.lower) + " to " + p(bMean.upper) + ") differ";
        points.push(point(codes.methodsDisagree, "check", lopsided || outs.length > 0
          ? both + " because the data is lopsided or has values far from the rest, which the t interval does not allow for. Trust the bootstrap interval more here."
          : s.n < rules.smallSample
            ? both + " mostly because the sample is small. The bootstrap runs narrow with so few values, so the wider t interval is the safer read."
            : both + " because the data does not follow a bell curve closely. Trust the bootstrap interval more here."));
      }
    }
    if (sdIv && bSd && !agree(sdIv, bSd, rules.agreeShareOfWidthSpread)) {
      var sdBoth = "The chi-square interval for the SD (" + p(sdIv.lower) + " to " + p(sdIv.upper) + ") and the bootstrap interval (" + p(bSd.lower) + " to " + p(bSd.upper) + ") differ";
      points.push(point(codes.methodsDisagree, "check", lopsided || outs.length > 0
        ? sdBoth + ". The chi-square interval assumes bell shaped data, which this is not, so use the bootstrap interval for the spread."
        : s.n < rules.smallSample
          ? sdBoth + ". With this few values the spread is hard to pin down either way; read both as rough."
          : sdBoth + ". The chi-square interval leans on bell shaped data more than any other interval here, so the bootstrap interval is the safer read for the spread."));
    }

    return {
      columnName: col.name, kind: "quantitative",
      verdict: col.name + ": " + plural(s.n, "value", "values") + " centered near " + p(s.median) + ", " + shape + ".",
      points: points
    };
  }

  function qualitative(report, level) {
    var F = window.StatCalc2.TraceValueFormat;
    var pc = F.formatPercent;
    var s = report.summary;
    var col = report.column;
    var points = [];
    qualityPoints(col, points);

    if (s.n < rules.smallSample) {
      points.push(point(codes.smallSample, "check", "Only " + plural(s.n, "value", "values") + ". With fewer than " + rules.smallSample +
        ", the share intervals come out wide."));
    }

    var top = s.categories[0];
    if (s.mode.length > 1) {
      points.push(point(codes.tiedMode, "info", listWords(s.mode) + " are tied as most common, each " + pc(top.share) + " of the values."));
    } else if (top.share > rules.dominantShare) {
      points.push(point(codes.dominantCategory, "info", top.category + " dominates: " + pc(top.share) + " of the values (" + top.count + " of " + s.n + ")."));
    } else {
      points.push(point(codes.centerLevel, "info", top.category + " is the most common at " + pc(top.share) + ", but no category makes up more than half."));
    }

    var rare = s.categories.filter(function (c) { return c.count < rules.rareCount; }).map(function (c) { return c.category; });
    if (rare.length > 0 && s.categories.length > 1) {
      points.push(point(codes.rareCategories, "info", listWords(rare.slice(0, 6)) + (rare.length > 6 ? " and others" : "") + " " +
        (rare.length === 1 ? "has" : "have") + " fewer than " + rules.rareCount + " values, so " + (rare.length === 1 ? "its interval is" : "their intervals are") + " wide."));
    }

    if (s.categories.length >= 2) {
      var a = find(report.intervals, "share", "wilson", s.categories[0].category);
      var b = find(report.intervals, "share", "wilson", s.categories[1].category);
      if (a && b) {
        if (a.lower <= b.upper) {
          points.push(point(codes.sharesOverlap, "info", "The intervals for " + a.category + " (" + pc(a.lower) + " to " + pc(a.upper) + ") and " + b.category +
            " (" + pc(b.lower) + " to " + pc(b.upper) + ") overlap, so this data does not clearly show which is more common overall."));
        } else {
          points.push(point(codes.sharesSeparate, "info", a.category + " is more common than " + b.category + " even at the edges of their " + F.formatProse(level.percent) +
            "% intervals (" + pc(a.lower) + " against " + pc(b.upper) + ")."));
        }
      }
      var bootTop = find(report.intervals, "share", "bootstrap", top.category);
      var wTop = find(report.intervals, "share", "wilson", top.category);
      if (bootTop && wTop) {
        points.push(agree(wTop, bootTop)
          ? point(codes.methodsAgree, "info", "The Wilson and bootstrap intervals for " + top.category + " agree.")
          : point(codes.methodsDisagree, "check", "The Wilson interval for " + top.category + " (" + pc(wTop.lower) + " to " + pc(wTop.upper) +
            ") and the bootstrap interval (" + pc(bootTop.lower) + " to " + pc(bootTop.upper) + ") differ, usually a sign of a small sample. Wilson is the steadier of the two for shares."));
      }
    }

    return {
      columnName: col.name, kind: "qualitative",
      verdict: col.name + ": " + plural(s.n, "value", "values") + " across " + plural(s.distinctCount, "category", "categories") +
        ", most often " + listWords(s.mode) + " (" + pc(top.share) + ").",
      points: points
    };
  }

  function empty(report) {
    var col = report.column;
    var why = col.rejectedCount > 0
      ? "It was set to Quantitative but none of its " + col.rejectedCount + " filled cells are numbers."
      : "It has no filled cells.";
    return { columnName: col.name, kind: "empty", verdict: col.name + ": skipped.", points: [point(codes.emptyColumn, "check", why)] };
  }

  /**
   * @param {import("../contracts/analysis.js").ColumnReport} report
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/findings.js").ColumnFindings}
   */
  function write(report, level) {
    if (report.column.kind === "quantitative") return quantitative(report, level);
    if (report.column.kind === "qualitative") return qualitative(report, level);
    return empty(report);
  }

  return { write: write };
})();
