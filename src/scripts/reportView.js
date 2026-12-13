/* Process: Stage 5 display. Fills the report: the run line, the overview, one section per
   column (its charts, each with legend and Show table, then its findings card), and an
   "Across columns" section with the pair charts and their plain language. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ReportView = (function () {
  function clone(id) { return document.getElementById(id).content.firstElementChild.cloneNode(true); }
  function slot(el, name) { return el.querySelector('[data-slot="' + name + '"]'); }

  function chartCard(spec) {
    var S = window.StatCalc2, F = S.TraceValueFormat;
    var c = clone("tplChart");
    if (spec.wide) c.classList.add("wide");
    slot(c, "title").textContent = spec.title;
    slot(c, "note").textContent = spec.note;
    slot(c, "plot").innerHTML = S.ChartDraw.draw(spec);
    var legend = slot(c, "legend");
    if (spec.series.length >= 2) {
      spec.series.forEach(function (name, i) {
        var item = document.createElement("span");
        item.textContent = name;
        item.style.setProperty("--key", S.ChartDraw.seriesColor(i));
        legend.appendChild(item);
      });
    } else legend.remove();
    var head = slot(c, "head"), body = slot(c, "rows");
    var tr = document.createElement("tr");
    spec.table.columns.forEach(function (name) { var th = document.createElement("th"); th.textContent = name; tr.appendChild(th); });
    head.appendChild(tr);
    spec.table.rows.slice(0, 500).forEach(function (row) {
      var r = document.createElement("tr");
      row.forEach(function (v, i) { var td = document.createElement("td"); td.textContent = F.formatValue(v, spec.table.columns[i]); r.appendChild(td); });
      body.appendChild(r);
    });
    if (spec.table.rows.length > 500) {
      var more = document.createElement("tr");
      var td = document.createElement("td");
      td.colSpan = spec.table.columns.length;
      td.textContent = "First 500 of " + spec.table.rows.length + " rows. The exports carry all of them.";
      more.appendChild(td);
      body.appendChild(more);
    }
    return c;
  }

  function pointList(points) {
    var ul = document.createElement("ul");
    ul.className = "report-summary";
    points.forEach(function (pt) {
      var li = document.createElement("li");
      li.textContent = pt.text;
      if (pt.weight === "check") li.className = "check";
      ul.appendChild(li);
    });
    return ul;
  }

  /**
   * @param {import("../contracts/analysis.js").Analysis} analysis  With report filled in.
   * @param {{ meta: HTMLElement, summary: HTMLElement, body: HTMLElement }} els
   */
  function render(analysis, els) {
    var S = window.StatCalc2, rep = analysis.report, d = analysis.dataset;
    els.meta.textContent = "Run " + analysis.createdUtc.replace("T", " ").replace("Z", " UTC") + ", " + (d.fileName || "hand entered data") + ", " +
      S.TraceValueFormat.formatProse(analysis.level.percent) + "% confidence" + (analysis.bootstrap ? ", bootstrap seed " + analysis.bootstrap.seed : "");
    els.summary.innerHTML = "";
    rep.overview.forEach(function (pt) {
      var li = document.createElement("li");
      li.textContent = pt.text;
      if (pt.weight === "check") li.className = "check";
      els.summary.appendChild(li);
    });
    els.summary.classList.add("finding-list");

    els.body.innerHTML = "";
    analysis.reports.forEach(function (r, i) {
      var sec = S.BreakdownView.card("tplReportSection", r.column, r.summary ? r.summary.n + " values" : "No usable values.");
      var charts = slot(sec, "charts");
      rep.columns[i].charts.forEach(function (spec) { charts.appendChild(chartCard(spec)); });
      if (r.findings) slot(sec, "findings").appendChild(S.FindingsView.card(r));
      els.body.appendChild(sec);
    });

    if (rep.pairCharts.length || rep.pairPoints.length) {
      var pairSec = clone("tplReportSection");
      slot(pairSec, "name").textContent = "Across columns";
      var chip = slot(pairSec, "kind");
      chip.textContent = "Pairs";
      chip.classList.add("data");
      slot(pairSec, "meta").textContent = rep.correlations.length + " correlations, " + rep.groupSplits.length + " group splits, " + rep.crossTabs.length + " cross tabs";
      var pc = slot(pairSec, "charts");
      rep.pairCharts.forEach(function (spec) { pc.appendChild(chartCard(spec)); });
      var words = document.createElement("div");
      words.className = "card";
      var title = document.createElement("p");
      title.className = "verdict";
      title.textContent = "What the pairs show";
      words.appendChild(title);
      var list = pointList(rep.pairPoints);
      list.classList.add("finding-list");
      words.appendChild(list);
      slot(pairSec, "findings").appendChild(words);
      els.body.appendChild(pairSec);
    }
  }

  return { render: render };
})();
