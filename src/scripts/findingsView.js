/* Process: Stage 4 display. One findings card per column: the verdict and the numbered points.
   Points marked "check" get a note style so they stand out. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.FindingsView = (function () {
  function slot(el, name) { return el.querySelector('[data-slot="' + name + '"]'); }

  /** One findings card for one column. Also used by reportView. */
  function card(rep) {
    var c = window.StatCalc2.BreakdownView.card("tplFindings", rep.column);
    slot(c, "verdict").textContent = rep.findings.verdict;
    var list = slot(c, "list");
    rep.findings.points.forEach(function (pt) {
      var li = document.createElement("li");
      li.textContent = pt.text;
      if (pt.weight === "check") li.className = "check";
      list.appendChild(li);
    });
    var copy = window.StatCalc2.CopyButton.create(rep.findings.verdict + "\n" + rep.findings.points.map(function (pt) { return pt.text; }).join("\n"));
    copy.classList.add("light");
    copy.textContent = "Copy";
    c.querySelector("header").appendChild(copy);
    return c;
  }

  /**
   * @param {import("../contracts/analysis.js").ColumnReport[]} reports  Each with findings filled in.
   * @param {HTMLElement} container
   */
  function render(reports, container) {
    container.innerHTML = "";
    reports.forEach(function (rep, i) {
      var c = card(rep);
      c.style.animationDelay = (i * 0.05) + "s";
      container.appendChild(c);
    });
  }

  return { render: render, card: card };
})();
