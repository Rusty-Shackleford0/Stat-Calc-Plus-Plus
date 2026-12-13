/* Process: Stage 3 display. One card per column with every interval drawn as a bar on a scale,
   a dot at the estimate, a Copy button with a ready sentence, and the folded steps.
   Scales: mean and median on the column's data range, SD from 0 to just past the widest
   SD bound, shares from 0% to 100%. Formula and bootstrap rows for the same value sit together. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.IntervalView = (function () {
  var C = window.StatCalc2.Contracts;
  var targetNames = { mean: "Mean", median: "Median", sd: "Standard deviation", share: "Share" };
  var order = { mean: 0, median: 1, sd: 2, share: 3 };

  function clone(id) { return document.getElementById(id).content.firstElementChild.cloneNode(true); }
  function slot(el, name) { return el.querySelector('[data-slot="' + name + '"]'); }

  function scaleFor(iv, report, sdMax) {
    if (iv.target === "share") return [0, 1];
    if (iv.target === "sd") return [0, sdMax];
    var s = report.summary;
    var lo = Math.min(s.min, iv.lower), hi = Math.max(s.max, iv.upper);
    return hi > lo ? [lo, hi] : [lo - 1, hi + 1];
  }

  function place(value, scale) {
    return Math.max(0, Math.min(100, (value - scale[0]) / (scale[1] - scale[0]) * 100));
  }

  function row(iv, report, sdMax) {
    var F = window.StatCalc2.TraceValueFormat;
    var isShare = iv.target === "share";
    var show = function (v) { return isShare ? F.formatPercent(v) : F.formatValue(v); };
    var what = iv.target === "share" ? "Share of " + iv.category : targetNames[iv.target];
    var how = C.IntervalMethods[iv.method].label;
    if (iv.achievedPercent !== null) how += ", reaches " + (Math.round(iv.achievedPercent * 10) / 10) + "%";
    if (iv.bootstrap) how += ", seed " + iv.bootstrap.seed + ", " + iv.bootstrap.resamplesCompleted.toLocaleString("en-US") + " resamples";

    var r = clone("tplInterval");
    slot(r, "what").textContent = what;
    slot(r, "how").textContent = how;
    slot(r, "nums").textContent = "[" + show(iv.lower) + ", " + show(iv.upper) + "]  estimate " + show(iv.estimate);

    var scale = scaleFor(iv, report, sdMax);
    var a = place(iv.lower, scale), b = place(iv.upper, scale);
    var bar = slot(r, "span");
    bar.style.left = a + "%";
    bar.style.width = Math.max(b - a, 0.6) + "%";
    if (iv.method === "bootstrap") bar.classList.add("alt");
    slot(r, "dot").style.left = place(iv.estimate, scale) + "%";

    var sentence = report.column.name + " " + what.toLowerCase() + ", " + how.split(",")[0] + ", " +
      F.formatProse(iv.level.percent) + "% CI [" + show(iv.lower) + ", " + show(iv.upper) + "]";
    var copy = window.StatCalc2.CopyButton.create(sentence);
    copy.classList.add("light");
    slot(r, "copy").appendChild(copy);
    return r;
  }

  /**
   * @param {import("../contracts/analysis.js").ColumnReport[]} reports
   * @param {import("../contracts/intervalResult.js").ConfidenceLevel} level
   * @param {HTMLElement} container
   */
  function render(reports, level, container) {
    container.innerHTML = "";
    reports.forEach(function (rep, i) {
      if (!rep.summary) return;
      var c = window.StatCalc2.BreakdownView.card("tplColumnCard", rep.column,
        window.StatCalc2.TraceValueFormat.formatProse(level.percent) + "% confidence" +
        (rep.intervals.some(function (iv) { return iv.method === "bootstrap"; }) ? ", formula and bootstrap side by side" : ""));
      c.style.animationDelay = (i * 0.05) + "s";
      var body = slot(c, "body");
      var sdMax = 0;
      rep.intervals.forEach(function (iv) { if (iv.target === "sd") sdMax = Math.max(sdMax, iv.upper); });
      sdMax = sdMax > 0 ? sdMax * 1.1 : 1;

      var list = rep.intervals.slice().sort(function (x, y) {
        return order[x.target] - order[y.target] ||
          (x.category === y.category ? 0 : rep.summary.categories ? indexOf(rep, x.category) - indexOf(rep, y.category) : 0) ||
          (x.method === "bootstrap") - (y.method === "bootstrap");
      });
      if (list.length === 0) {
        var none = document.createElement("p");
        none.className = "card-meta";
        none.textContent = "Not enough values for an interval.";
        body.appendChild(none);
      }
      list.forEach(function (iv) {
        body.appendChild(row(iv, rep, sdMax));
        body.appendChild(window.StatCalc2.StepView.build(iv.trace));
      });
      container.appendChild(c);
    });
  }

  function indexOf(rep, category) {
    for (var i = 0; i < rep.summary.categories.length; i++) if (rep.summary.categories[i].category === category) return i;
    return 0;
  }

  return { render: render };
})();
