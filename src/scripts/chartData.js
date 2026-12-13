/* Process: chart data. Turns the Analysis into ChartSpecs (chartSpec contract): numbers only,
   no drawing. Every spec carries the table its chart is drawn from, so the picture, the
   Show table and the exports always agree. Rules for bins, bandwidth, sampling and folding
   come from ChartLimits. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ChartData = (function () {
  var C = window.StatCalc2.Contracts;
  var L = C.ChartLimits;

  function spec(id, type, title, note, wide, series, data, columns, rows) {
    return { id: id, type: type, title: title, note: note, wide: !!wide, series: series || [], data: data, table: { columns: columns, rows: rows } };
  }

  /** Every k-th item so at most max remain; keeps first and last. Returns the items and whether it sampled. */
  function evenSample(items, max) {
    if (items.length <= max) return { items: items, sampled: false };
    var out = [], step = (items.length - 1) / (max - 1);
    for (var i = 0; i < max; i++) out.push(items[Math.round(i * step)]);
    return { items: out, sampled: true };
  }

  function sampledNote(s, total) { return s.sampled ? " Showing an even sample of " + s.items.length + " of " + total + "." : ""; }

  function normalPdf(x, m, sd) { return Math.exp(-0.5 * ((x - m) / sd) * ((x - m) / sd)) / (sd * Math.sqrt(2 * Math.PI)); }

  /* Quantitative charts */

  function histogram(id, s, sorted) {
    var n = sorted.length, range = s.max - s.min;
    var bins;
    if (range === 0) bins = 1;
    else if (s.iqr > 0) bins = Math.ceil(range / (2 * s.iqr / Math.cbrt(n)));
    else bins = Math.ceil(Math.log2(n) + 1);
    bins = range === 0 ? 1 : Math.max(L.binsMin, Math.min(L.binsMax, bins));
    var width = range === 0 ? 1 : range / bins;
    var lo = range === 0 ? s.min - 0.5 : s.min;
    var edges = [], counts = new Array(bins).fill(0);
    for (var i = 0; i <= bins; i++) edges.push(lo + i * width);
    sorted.forEach(function (v) { counts[Math.min(bins - 1, Math.floor((v - lo) / width))]++; });
    var curve = [];
    if (s.sd) {
      for (var j = 0; j <= 60; j++) {
        var x = edges[0] + (edges[bins] - edges[0]) * j / 60;
        curve.push({ x: x, y: normalPdf(x, s.mean, s.sd) * n * width });
      }
    }
    return spec(id, "histogram", "Histogram", bins + " bins (Freedman Diaconis rule)" + (s.sd ? ", with a normal curve of the same mean and SD for comparison" : ""), false,
      s.sd ? ["Values", "Normal curve"] : [], { edges: edges, counts: counts, normalCurve: curve },
      ["bin_from", "bin_to", "count"], counts.map(function (c, k) { return [edges[k], edges[k + 1], c]; }));
  }

  function whiskers(sorted, s) {
    var inside = sorted.filter(function (v) { return v >= s.outliers.lowFence && v <= s.outliers.highFence; });
    return { low: inside.length ? inside[0] : s.min, high: inside.length ? inside[inside.length - 1] : s.max };
  }

  function box(id, s, sorted) {
    var w = whiskers(sorted, s);
    var outs = s.outliers.low.concat(s.outliers.high);
    return spec(id, "box", "Box plot", "Box from Q1 to Q3 with the median line, whiskers to the last values inside 1.5 IQR, outliers as dots", false,
      outs.length ? ["Box", "Outliers"] : [],
      { min: s.min, q1: s.q1, median: s.median, q3: s.q3, max: s.max, whiskerLow: w.low, whiskerHigh: w.high, outliers: outs },
      ["statistic", "value"],
      [["minimum", s.min], ["whisker_low", w.low], ["q1", s.q1], ["median", s.median], ["q3", s.q3], ["whisker_high", w.high], ["maximum", s.max], ["outlier_count", outs.length]]);
  }

  function dot(id, col) {
    var smp = evenSample(col.values, L.maxPlotPoints);
    var lane = smp.items.map(function (_, i) { return (i * 0.618033988749895) % 1; });
    var freq = {};
    col.values.forEach(function (v) { freq[v] = (freq[v] || 0) + 1; });
    var distinct = Object.keys(freq).map(Number).sort(function (a, b) { return a - b; });
    return spec(id, "dot", "Dot plot", "Every value as a dot, spread vertically so stacks show." + sampledNote(smp, col.values.length), false, [],
      { values: smp.items, lane: lane }, ["value", "count"], distinct.map(function (v) { return [v, freq[v]]; }));
  }

  function density(id, s, sorted) {
    var n = sorted.length;
    var spread = s.iqr > 0 ? Math.min(s.sd, s.iqr / 1.34) : s.sd;
    var bw = 0.9 * spread * Math.pow(n, -0.2);
    var from = s.min - 3 * bw, to = s.max + 3 * bw, pts = [];
    for (var i = 0; i < L.densityPoints; i++) {
      var x = from + (to - from) * i / (L.densityPoints - 1), sum = 0;
      for (var j = 0; j < n; j++) sum += normalPdf(x, sorted[j], bw);
      pts.push({ x: x, y: sum / n });
    }
    return spec(id, "density", "Density curve", "A smoothed histogram (Gaussian kernel, Silverman bandwidth " + window.StatCalc2.TraceValueFormat.formatProse(bw) + ")", false, [],
      { points: pts, bandwidth: bw }, ["x", "density"], pts.map(function (p) { return [p.x, p.y]; }));
  }

  function qq(id, s, sorted) {
    var NQ = window.StatCalc2.NormalQuantile, n = sorted.length;
    var all = sorted.map(function (v, i) { return { theoretical: NQ.inverseCdf((i + 1 - 0.375) / (n + 0.25)), observed: v }; });
    var smp = evenSample(all, L.maxPlotPoints);
    var zq = 0.6744897501960817;
    var slope = s.iqr > 0 ? s.iqr / (2 * zq) : (s.sd || 1);
    var intercept = s.q1 + slope * zq;
    return spec(id, "qq", "Normal Q-Q plot", "Points on the dashed line mean bell shaped data; a bend at either end means a heavy or light tail." + sampledNote(smp, n), false, [],
      { points: smp.items, line: { slope: slope, intercept: intercept } }, ["theoretical_z", "observed"], smp.items.map(function (p) { return [p.theoretical, p.observed]; }));
  }

  function ecdf(id, sorted) {
    var n = sorted.length, steps = [];
    for (var i = 0; i < n; i++) {
      if (i === n - 1 || sorted[i + 1] !== sorted[i]) steps.push({ x: sorted[i], p: (i + 1) / n });
    }
    return spec(id, "ecdf", "Cumulative distribution", "Share of values at or below each point. The steepest stretch is where values pile up.", false, [],
      { steps: steps }, ["value", "cumulative_share"], steps.map(function (s) { return [s.x, s.p]; }));
  }

  function run(id, col, s) {
    var rows = window.StatCalc2.Parser.rowValues(col);
    var pts = [];
    rows.forEach(function (v, i) { if (v !== null) pts.push({ row: i + 1, value: v }); });
    var smp = evenSample(pts, L.maxPlotPoints);
    return spec(id, "run", "Run chart", "Values in the order they appear, with the median dashed. Long runs above or below it suggest drift." + sampledNote(smp, pts.length), true, [],
      { points: smp.items, median: s.median }, ["row", "value"], smp.items.map(function (p) { return [p.row, p.value]; }));
  }

  function stem(id, sorted) {
    if (sorted.length > L.stemMaxValues) return null;
    var range = sorted[sorted.length - 1] - sorted[0];
    var unit = range > 0 ? Math.pow(10, Math.floor(Math.log10(range)) - 1) : Math.pow(10, Math.floor(Math.log10(Math.abs(sorted[0]) || 1)) - 1);
    var byStem = {}, stems = [];
    sorted.forEach(function (v) {
      var t = Math.round(v / unit);
      var st = Math.floor(t / 10), leaf = t - st * 10;
      if (!(st in byStem)) byStem[st] = [];
      byStem[st].push(leaf);
    });
    var keys = Object.keys(byStem).map(Number);
    var lo = Math.min.apply(null, keys), hi = Math.max.apply(null, keys);
    if (hi - lo > 60) return null;
    for (var st2 = lo; st2 <= hi; st2++) stems.push({ stem: st2, leaves: (byStem[st2] || []).join("") });
    var fmt = window.StatCalc2.TraceValueFormat.formatProse;
    var key = stems.length ? stems[0].stem + " | " + (stems[0].leaves.charAt(0) || "0") + " means " + fmt((stems[0].stem * 10 + Number(stems[0].leaves.charAt(0) || 0)) * unit) : "";
    return spec(id, "stem", "Stem and leaf", "Each row is a stem, each digit a value (leaf unit " + fmt(unit) + "). Key: " + key, false, [],
      { lines: stems, unit: unit, key: key }, ["stem", "leaves"], stems.map(function (s) { return [s.stem, s.leaves]; }));
  }

  function bootstrapChart(id, iv) {
    var d = iv.bootstrap.distribution;
    return spec(id, "bootstrap", "Bootstrap distribution of the mean", iv.bootstrap.resamplesCompleted.toLocaleString("en-US") + " resampled means (seed " + iv.bootstrap.seed +
      "); the dashed lines are the interval bounds", false, ["Resampled means", "Interval bounds"],
      { edges: d.edges, counts: d.counts, lower: iv.lower, upper: iv.upper, estimate: iv.estimate },
      ["bin_from", "bin_to", "count"], d.counts.map(function (c, k) { return [d.edges[k], d.edges[k + 1], c]; }));
  }

  function intervalChart(id, title, note, ivs) {
    var M = C.IntervalMethods, names = { mean: "Mean", median: "Median", sd: "SD", share: "Share" };
    /* Formula and bootstrap rows for the same value sit together, in the order the values first appear. */
    var firstSeen = [];
    ivs.forEach(function (iv) { var k = iv.target + "|" + iv.category; if (firstSeen.indexOf(k) === -1) firstSeen.push(k); });
    ivs = ivs.slice().sort(function (a, b) {
      return firstSeen.indexOf(a.target + "|" + a.category) - firstSeen.indexOf(b.target + "|" + b.category) ||
        (a.method === "bootstrap") - (b.method === "bootstrap");
    });
    var rows = ivs.map(function (iv) {
      return { label: iv.target === "share" ? iv.category : names[iv.target], method: M[iv.method].label, lower: iv.lower, estimate: iv.estimate, upper: iv.upper, isBootstrap: iv.method === "bootstrap" };
    });
    var lo = Math.min.apply(null, rows.map(function (r) { return r.lower; }));
    var hi = Math.max.apply(null, rows.map(function (r) { return r.upper; }));
    var share = ivs[0].target === "share";
    var hasBoot = rows.some(function (r) { return r.isBootstrap; });
    return spec(id, "interval", title, note, true, hasBoot ? ["Formula", "Bootstrap"] : [],
      { rows: rows, scaleMin: share ? 0 : lo, scaleMax: share ? 1 : hi, percent: share },
      ["value", "method", "lower", "estimate", "upper"], rows.map(function (r) { return [r.label, r.method, r.lower, r.estimate, r.upper]; }));
  }

  function quantitativeCharts(rep) {
    var s = rep.summary, col = rep.column, p = "c" + rep.columnNumber + "_";
    var sorted = window.StatCalc2.Quantitative.sortAscending(col.values);
    var out = [histogram(p + "histogram", s, sorted), box(p + "box", s, sorted), dot(p + "dot", col)];
    if (s.n >= 2 && s.sd) out.push(density(p + "density", s, sorted), qq(p + "qq", s, sorted));
    out.push(ecdf(p + "ecdf", sorted), run(p + "run", col, s));
    var st = stem(p + "stem", sorted);
    if (st) out.push(st);
    var bootMean = rep.intervals.filter(function (iv) { return iv.target === "mean" && iv.method === "bootstrap"; })[0];
    if (bootMean) out.push(bootstrapChart(p + "bootstrap", bootMean));
    var center = rep.intervals.filter(function (iv) { return iv.target === "mean" || iv.target === "median"; });
    var spread = rep.intervals.filter(function (iv) { return iv.target === "sd"; });
    if (center.length) out.push(intervalChart(p + "interval_center", "Interval chart: center", "Mean and median intervals on one scale; the dot is the estimate", center));
    if (spread.length) out.push(intervalChart(p + "interval_spread", "Interval chart: spread", "Standard deviation intervals, drawn on their own scale", spread));
    return out;
  }

  /* Qualitative charts */

  function qualitativeCharts(rep, level) {
    var s = rep.summary, p = "c" + rep.columnNumber + "_";
    var folded = window.StatCalc2.Qualitative.fold(s.categories);
    var n = s.n;
    var W = window.StatCalc2.Wilson;
    var bars = folded.map(function (r) {
      var w = W.run(r.count, n, level, rep.column.name, r.category);
      return { category: r.category, count: r.count, share: r.count / n, lower: w.lower, upper: w.upper, folded: r.folded };
    });
    var foldNote = bars.some(function (b) { return b.folded; }) ? " Smaller categories are folded into Other." : "";
    var out = [];
    out.push(spec(p + "bar", "bar", "Bar chart", "Share of values per category, whiskers are the Wilson interval." + foldNote, false, [],
      { bars: bars }, ["category", "count", "share", "wilson_lower", "wilson_upper"], bars.map(function (b) { return [b.category, b.count, b.share, b.lower, b.upper]; })));

    var cum = 0;
    var pareto = bars.map(function (b) { cum += b.share; return { category: b.category, share: b.share, cumulative: cum }; });
    out.push(spec(p + "pareto", "pareto", "Pareto chart", "Categories largest first; the line is the running total, so you can see how few categories cover most values.", false, ["Share", "Cumulative share"],
      { bars: pareto }, ["category", "share", "cumulative_share"], pareto.map(function (b) { return [b.category, b.share, b.cumulative]; })));

    var angle = 0;
    var slices = bars.map(function (b) { var st = angle; angle += b.share * 2 * Math.PI; return { category: b.category, share: b.share, startAngle: st, endAngle: angle }; });
    out.push(spec(p + "pie", "pie", "Pie chart", "Each slice is a category's share. Pies are hard to compare exactly; the 100% bar and the bar chart carry the precise read.", false,
      bars.map(function (b) { return b.category; }), { slices: slices }, ["category", "share"], slices.map(function (sl) { return [sl.category, sl.share]; })));

    var start = 0;
    var segments = bars.map(function (b) { var st = start; start += b.share; return { category: b.category, share: b.share, start: st }; });
    out.push(spec(p + "stacked100", "stacked100", "100% stacked bar", "The whole column as one bar, split by category", false,
      bars.map(function (b) { return b.category; }), { segments: segments }, ["category", "share", "starts_at"], segments.map(function (g) { return [g.category, g.share, g.start]; })));

    var shown = bars.map(function (b) { return b.category; });
    var ivs = rep.intervals.filter(function (iv) { return iv.target === "share" && shown.indexOf(iv.category) !== -1; });
    if (ivs.length) out.push(intervalChart(p + "interval_share", "Interval chart: shares", "Every category's share interval on a 0% to 100% scale; the dot is the estimate", ivs));
    return out;
  }

  /* Pair charts */

  function pairCharts(analysis, correlations, splits, tabs) {
    var out = [];
    correlations.forEach(function (c, i) {
      var P = window.StatCalc2.Parser;
      var xc = analysis.dataset.columns.filter(function (col) { return col.name === c.xName; })[0];
      var yc = analysis.dataset.columns.filter(function (col) { return col.name === c.yName; })[0];
      var xr = P.rowValues(xc), yr = P.rowValues(yc), pts = [];
      for (var k = 0; k < xr.length; k++) if (xr[k] !== null && yr[k] !== null) pts.push({ x: xr[k], y: yr[k] });
      var smp = evenSample(pts, L.maxPlotPoints);
      var fp = window.StatCalc2.TraceValueFormat.formatProse;
      out.push(spec("pair_" + (i + 1) + "_scatter", "scatter", "Scatter plot: " + c.yName + " against " + c.xName,
        (c.r === null ? "No correlation could be measured." : "r = " + fp(c.r) + ", line y = " + fp(c.intercept) + " + " + fp(c.slope) + " x") + sampledNote(smp, pts.length), false,
        c.r === null ? [] : ["Rows", "Least squares line"],
        { points: smp.items, fit: c.r === null ? null : { slope: c.slope, intercept: c.intercept }, r: c.r, xName: c.xName, yName: c.yName },
        [c.xName, c.yName], smp.items.map(function (p) { return [p.x, p.y]; })));
    });

    var names = [];
    correlations.forEach(function (c) { if (names.indexOf(c.xName) === -1) names.push(c.xName); if (names.indexOf(c.yName) === -1) names.push(c.yName); });
    if (names.length >= 3) {
      var matrix = names.map(function (a) { return names.map(function (b) {
        if (a === b) return 1;
        var c = correlations.filter(function (x) { return (x.xName === a && x.yName === b) || (x.xName === b && x.yName === a); })[0];
        return c ? c.r : null;
      }); });
      out.push(spec("pair_heatmap", "heatmap", "Correlation heatmap", "Blue for columns that rise together, red for one rising as the other falls, gray for no link", true, [],
        { names: names, matrix: matrix }, ["column"].concat(names), names.map(function (nm, i) { return [nm].concat(matrix[i]); })));
    }

    splits.forEach(function (g, i) {
      out.push(spec("pair_" + (i + 1) + "_groupbox", "groupBox", "Side by side box plots: " + g.valueName + " by " + g.groupName,
        "One box per " + g.groupName + " category" + (g.pValue !== null ? ", ANOVA p = " + window.StatCalc2.TraceValueFormat.formatProse(g.pValue) : ""), true, [],
        { groups: g.groups }, ["group", "n", "mean", "min", "q1", "median", "q3", "max"],
        g.groups.map(function (x) { return [x.category, x.n, x.mean, x.min, x.q1, x.median, x.q3, x.max]; })));
    });

    tabs.forEach(function (t, i) {
      var shares = t.counts.map(function (r) { var tot = r.reduce(function (a, b) { return a + b; }, 0); return r.map(function (v) { return tot ? v / tot : 0; }); });
      var rows = [];
      t.rowCategories.forEach(function (rc, ri) { t.colCategories.forEach(function (cc, ci) { rows.push([rc, cc, t.counts[ri][ci], shares[ri][ci]]); }); });
      out.push(spec("pair_" + (i + 1) + "_crossbar", "crossBar", "Stacked bar by group: " + t.colName + " within " + t.rowName,
        "Each bar is one " + t.rowName + " category split by " + t.colName + (t.cramersV !== null ? ", Cramer's V = " + window.StatCalc2.TraceValueFormat.formatProse(t.cramersV) : ""), true,
        t.colCategories, { rowCategories: t.rowCategories, colCategories: t.colCategories, counts: t.counts, rowShares: shares },
        [t.rowName, t.colName, "count", "share_within_row"], rows));
    });
    return out;
  }

  /**
   * @param {import("../contracts/analysis.js").ColumnReport} rep
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @returns {import("../contracts/chartSpec.js").ChartSpec[]}
   */
  function columnCharts(rep, level) {
    if (rep.column.kind === "quantitative" && rep.summary) return quantitativeCharts(rep);
    if (rep.column.kind === "qualitative" && rep.summary) return qualitativeCharts(rep, level);
    return [];
  }

  return { columnCharts: columnCharts, pairCharts: pairCharts };
})();
