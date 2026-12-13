/* Process: bootstrap. Produces IntervalResults with their StepTraces for every column at once.
   Quantitative columns: mean, median and SD. Qualitative columns: the share of every category.
   Each round draws one resample of every column, in column order, from a single seeded
   generator, so a seed always reproduces the same intervals. Each interval is read from the
   sorted resampled statistics at alpha / 2 and 1 minus alpha / 2 with linear interpolation,
   h = (B - 1) p. Runs in short slices so the progress bar moves and Stop works; when stopped,
   every column has the same number of completed rounds. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Bootstrap = (function () {
  var C = window.StatCalc2.Contracts;
  var codes = C.InputProblemCodes;
  var limits = C.BootstrapLimits;
  var SLICE_MS = 16;
  var targetLabels = { mean: "Mean", median: "Median", sd: "Standard deviation", share: "Share" };

  function problem(field, code, message) {
    return { ok: false, problem: { field: field, code: code, message: message } };
  }

  /**
   * Check the Stage 2 fields.
   * @returns {import("../contracts/inputProblem.js").Outcome<import("../contracts/intervalResult.js").BootstrapSettings>}
   */
  function readSettings(resamplesText, seedText) {
    var r = String(resamplesText).trim();
    var s = String(seedText).trim();
    if (!/^\d+$/.test(r)) return problem("bootResamples", codes.notInteger, "Resamples must be a whole number.");
    if (!/^\d+$/.test(s)) return problem("bootSeed", codes.notInteger, "Seed must be a whole number.");
    var resamples = Number(r), seed = Number(s);
    if (resamples < limits.resamplesMin || resamples > limits.resamplesMax) {
      return problem("bootResamples", codes.outOfRange, "Resamples must be from " + limits.resamplesMin + " to " + limits.resamplesMax.toLocaleString("en-US") + ".");
    }
    if (seed < limits.seedMin || seed > limits.seedMax) {
      return problem("bootSeed", codes.outOfRange, "Seed must be from " + limits.seedMin + " to " + limits.seedMax.toLocaleString("en-US") + ".");
    }
    return { ok: true, value: { resamples: resamples, seed: seed } };
  }

  /** One job per column: what to resample and where each statistic goes. */
  function planJobs(reports, B) {
    var jobs = [];
    reports.forEach(function (rep) {
      var col = rep.column;
      if (col.kind === "quantitative" && col.values.length >= 2) {
        jobs.push({
          rep: rep, kind: "quantitative", data: Float64Array.from(col.values), n: col.values.length,
          sample: new Float64Array(col.values.length),
          stats: { mean: new Float64Array(B), median: new Float64Array(B), sd: new Float64Array(B) }
        });
      } else if (col.kind === "qualitative" && col.categories.length >= 1) {
        var enc = window.StatCalc2.Qualitative.encode(col);
        jobs.push({
          rep: rep, kind: "qualitative", data: enc.codes, n: enc.codes.length, names: enc.names,
          counts: new Int32Array(enc.names.length),
          shares: enc.names.map(function () { return new Float64Array(B); })
        });
      }
    });
    return jobs;
  }

  /** One bootstrap round for one column, writing its statistics into slot b. */
  function round(job, rng, b) {
    var Q = window.StatCalc2.Quantitative;
    var n = job.n, i;
    if (job.kind === "quantitative") {
      var s = job.sample, total = 0;
      for (i = 0; i < n; i++) { s[i] = job.data[rng.index(n)]; total += s[i]; }
      var m = total / n, sq = 0;
      for (i = 0; i < n; i++) sq += (s[i] - m) * (s[i] - m);
      s.sort();
      job.stats.mean[b] = m;
      job.stats.median[b] = Q.quantileOfSorted(s, 0.5);
      job.stats.sd[b] = Math.sqrt(sq / (n - 1));
    } else {
      job.counts.fill(0);
      for (i = 0; i < n; i++) job.counts[job.data[rng.index(n)]]++;
      for (i = 0; i < job.counts.length; i++) job.shares[i][b] = job.counts[i] / n;
    }
  }

  /**
   * Start a run over every usable column.
   * @param {import("../contracts/analysis.js").ColumnReport[]} reports
   * @param {import("../contracts/intervalResult.js").BootstrapSettings} settings
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @param {function(number, number): void} onProgress  (rounds completed, rounds requested)
   * @returns {{ promise: Promise<import("../contracts/inputProblem.js").Outcome<import("../contracts/intervalResult.js").IntervalResult[]>>, stop: function(): void }}
   */
  function start(reports, settings, level, onProgress) {
    var B = settings.resamples;
    var jobs = planJobs(reports, B);
    var rng = window.StatCalc2.SeededRandom.create(settings.seed);
    var done = 0;
    var stopped = false;

    var promise = new Promise(function (resolve) {
      if (jobs.length === 0) {
        resolve(problem("bootResamples", codes.tooFewValues, "No column has enough values to bootstrap. Quantitative columns need at least 2."));
        return;
      }
      function slice() {
        var until = Date.now() + SLICE_MS;
        while (done < B && !stopped && Date.now() < until) {
          for (var j = 0; j < jobs.length; j++) round(jobs[j], rng, done);
          done++;
        }
        if (onProgress) onProgress(done, B);
        if (done < B && !stopped) { setTimeout(slice, 0); return; }
        if (done < limits.resamplesMin) {
          resolve(problem("bootResamples", codes.tooFewValues, "Stopped after " + done + " resamples. At least " + limits.resamplesMin + " are needed."));
          return;
        }
        resolve({ ok: true, value: finish(jobs, settings, level, done) });
      }
      setTimeout(slice, 0);
    });

    return { promise: promise, stop: function () { stopped = true; } };
  }

  function finish(jobs, settings, level, done) {
    var out = [];
    jobs.forEach(function (job) {
      var col = job.rep.column;
      if (job.kind === "quantitative") {
        var sum = job.rep.summary;
        out.push(build(col.name, "mean", null, sum.mean, job.stats.mean, job.n, settings, level, done));
        out.push(build(col.name, "median", null, sum.median, job.stats.median, job.n, settings, level, done));
        out.push(build(col.name, "sd", null, sum.sd, job.stats.sd, job.n, settings, level, done));
      } else {
        job.names.forEach(function (name, i) {
          var row = job.rep.summary.categories.filter(function (c) { return c.category === name; })[0];
          out.push(build(col.name, "share", name, row.share, job.shares[i], job.n, settings, level, done));
        });
      }
    });
    return out;
  }

  /** Bin sorted resampled statistics into equal width bins for the Report's bootstrap chart. */
  function binned(sorted) {
    var bins = window.StatCalc2.Contracts.ChartLimits.bootstrapBins;
    var lo = sorted[0], hi = sorted[sorted.length - 1];
    if (hi === lo) return { edges: [lo, hi], counts: [sorted.length] };
    var width = (hi - lo) / bins;
    var edges = [], counts = new Array(bins).fill(0);
    for (var i = 0; i <= bins; i++) edges.push(lo + i * width);
    sorted.forEach(function (v) { counts[Math.min(bins - 1, Math.floor((v - lo) / width))]++; });
    return { edges: edges, counts: counts };
  }

  /** Turn one column's resampled statistics into an IntervalResult. */
  function build(columnName, target, category, estimate, all, n, settings, level, done) {
    var Q = window.StatCalc2.Quantitative;
    var f = window.StatCalc2.TraceValueFormat.formatValue;
    var sorted = Q.sortAscending(all.subarray(0, done));
    var pLow = level.alpha / 2, pHigh = 1 - level.alpha / 2;
    var lower = Q.quantileOfSorted(sorted, pLow);
    var upper = Q.quantileOfSorted(sorted, pHigh);
    var meanOfStats = Q.mean(sorted);
    var se = Q.sd(sorted);
    var bias = meanOfStats - estimate;
    var what = target === "share" ? "Share of " + category : targetLabels[target];

    return {
      columnName: columnName, target: target, category: category, method: "bootstrap", level: level,
      n: n, estimate: estimate, lower: lower, upper: upper, achievedPercent: null,
      bootstrap: { resamplesRequested: settings.resamples, resamplesCompleted: done, seed: settings.seed, standardError: se, bias: bias, distribution: binned(sorted) },
      trace: {
        method: "bootstrap",
        formula: "percentile interval: sort B resampled statistics, take the alpha/2 and 1 - alpha/2 percentiles at h = (B - 1) p",
        inputs: [
          { key: "column", label: "Column", value: columnName },
          { key: "statistic", label: "Statistic", value: target === "share" ? "share of " + category : target },
          { key: "confidence_percent", label: "Confidence level", value: level.percent },
          { key: "n", label: "Sample size", value: n },
          { key: "resamples_requested", label: "Resamples requested", value: settings.resamples },
          { key: "seed", label: "Seed", value: settings.seed },
          { key: "generator", label: "Random generator", value: "mulberry32" }
        ],
        steps: [
          { key: "resamples_completed", label: "Resamples completed", value: done },
          { key: "estimate_full_sample", label: what + " of the full sample", value: estimate },
          { key: "mean_of_resampled", label: "Mean of resampled statistics", value: meanOfStats },
          { key: "bias", label: "Bias estimate", value: bias, expression: f(meanOfStats) + " - " + f(estimate) },
          { key: "h_low", label: "Lower sorted position (0 based)", value: (done - 1) * pLow, expression: "(" + done + " - 1) * " + f(pLow) },
          { key: "h_high", label: "Upper sorted position (0 based)", value: (done - 1) * pHigh, expression: "(" + done + " - 1) * " + f(pHigh) }
        ],
        outputs: [
          { key: "estimate", label: what, value: estimate },
          { key: "lower", label: "Lower bound", value: lower },
          { key: "upper", label: "Upper bound", value: upper },
          { key: "width", label: "Interval width", value: upper - lower },
          { key: "standard_error", label: "Bootstrap standard error", value: se },
          { key: "stopped_early", label: "Stopped early", value: done < settings.resamples ? "yes" : "no" }
        ]
      }
    };
  }

  return { readSettings: readSettings, start: start };
})();
