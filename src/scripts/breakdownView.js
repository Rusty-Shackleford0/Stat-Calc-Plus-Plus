/* Process: Stage 2 display. One card per column: stat tiles for quantitative columns,
   a frequency table for qualitative ones, a skipped note for empty ones, and the folded steps. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.BreakdownView = (function () {
  var kindNames = { quantitative: "Quantitative", qualitative: "Qualitative", empty: "Skipped" };

  function clone(id) { return document.getElementById(id).content.firstElementChild.cloneNode(true); }
  function slot(el, name) { return el.querySelector('[data-slot="' + name + '"]'); }

  /** Card shell with name, kind chip and meta line. Also used by intervalView and findingsView. */
  function card(templateId, column, metaText) {
    var c = clone(templateId);
    slot(c, "name").textContent = column.name;
    var chip = slot(c, "kind");
    chip.textContent = kindNames[column.kind] + (column.kindSource === "chosen" ? " (chosen)" : "");
    chip.classList.add(column.kind === "quantitative" ? "quant" : column.kind === "qualitative" ? "qual" : "data");
    if (metaText !== undefined && slot(c, "meta")) slot(c, "meta").textContent = metaText;
    return c;
  }

  function meta(column, n) {
    var parts = [n + (n === 1 ? " value" : " values")];
    if (column.blankCount) parts.push(column.blankCount + " blank skipped");
    if (column.rejectedCount) parts.push(column.rejectedCount + " non number skipped");
    return parts.join(", ");
  }

  function quantBody(summary) {
    var F = window.StatCalc2.TraceValueFormat;
    var grid = document.createElement("div");
    grid.className = "stat-grid";
    summary.trace.outputs.forEach(function (o) {
      var tile = clone("tplStat");
      slot(tile, "label").textContent = o.label;
      slot(tile, "value").textContent = F.formatValue(o.value, o.key);
      grid.appendChild(tile);
    });
    return grid;
  }

  function qualBody(summary) {
    var F = window.StatCalc2.TraceValueFormat;
    var table = clone("tplFreqTable");
    var rows = slot(table, "rows");
    var top = summary.categories[0].share;
    summary.categories.forEach(function (c, i) {
      var r = clone("tplFreqRow");
      slot(r, "category").textContent = c.category;
      slot(r, "count").textContent = c.count;
      slot(r, "percent").textContent = F.formatPercent(c.share);
      var bar = slot(r, "bar");
      bar.style.width = (c.share / top * 100) + "%";
      bar.style.animationDelay = (i * 0.04) + "s";
      rows.appendChild(r);
    });
    return table;
  }

  /**
   * @param {import("../contracts/analysis.js").ColumnReport[]} reports
   * @param {HTMLElement} container
   */
  function render(reports, container) {
    container.innerHTML = "";
    reports.forEach(function (rep, i) {
      var col = rep.column;
      var s = rep.summary;
      var c = card("tplColumnCard", col, s ? meta(col, s.n) : "No usable values, left out of the analysis.");
      c.style.animationDelay = (i * 0.05) + "s";
      var body = slot(c, "body");
      if (s && s.kind === "quantitative") body.appendChild(quantBody(s));
      if (s && s.kind === "qualitative") body.appendChild(qualBody(s));
      if (s) body.appendChild(window.StatCalc2.StepView.build(s.trace));
      container.appendChild(c);
    });
  }

  return { render: render, card: card };
})();
