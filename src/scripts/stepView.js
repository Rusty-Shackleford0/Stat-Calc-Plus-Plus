/* Process: steps display. Turns a StepTrace into the folded "Show steps" pane (tplStepsFold),
   in the dark run guide style. Shared by breakdownView and intervalView.
   Every Copy button copies the line exactly as the .txt export writes it, e.g. "steps.p_hat: 0.616667". */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.StepView = (function () {
  var groupTitles = { inputs: "Inputs", steps: "Steps", outputs: "Outputs" };

  function span(cls, text) {
    var el = document.createElement("span");
    el.className = cls;
    el.textContent = text;
    return el;
  }

  function stepLine(group, step) {
    var F = window.StatCalc2.TraceValueFormat;
    var li = document.createElement("li");
    var left = document.createElement("span");
    left.appendChild(span("k", step.label + "  "));
    if (step.expression) left.appendChild(span("f", step.expression + " = "));
    left.appendChild(span("v", F.formatValue(step.value, step.key)));
    li.appendChild(left);
    li.appendChild(window.StatCalc2.CopyButton.create(F.formatLine(group + "." + step.key, step.value)));
    return li;
  }

  /**
   * @param {import("../contracts/stepTrace.js").StepTrace} trace
   * @param {string} [summaryText]  Label on the fold, default "Show steps".
   * @returns {HTMLDetailsElement}
   */
  function build(trace, summaryText) {
    var F = window.StatCalc2.TraceValueFormat;
    var fold = document.getElementById("tplStepsFold").content.firstElementChild.cloneNode(true);
    if (summaryText) fold.querySelector("summary").textContent = summaryText;
    var lines = fold.querySelector('[data-slot="lines"]');

    var formula = document.createElement("li");
    formula.appendChild(span("f", trace.formula));
    formula.appendChild(window.StatCalc2.CopyButton.create(F.formatLine("formula", trace.formula)));
    lines.appendChild(formula);

    ["inputs", "steps", "outputs"].forEach(function (group) {
      var head = document.createElement("li");
      head.appendChild(span("group", groupTitles[group]));
      lines.appendChild(head);
      trace[group].forEach(function (step) { lines.appendChild(stepLine(group, step)); });
    });
    return fold;
  }

  return { build: build };
})();
