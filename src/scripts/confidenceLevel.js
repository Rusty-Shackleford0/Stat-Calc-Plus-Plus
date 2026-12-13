/* Process: confidence level selection. Produces a ConfidenceLevel for wilson and bootstrap.
   The 90, 95 and 99 buttons are presets. Typing in Custom overrides them; clearing Custom
   falls back to the last pressed preset. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ConfidenceLevel = (function () {
  var C = window.StatCalc2.Contracts;
  var rules = C.ConfidenceLevels;

  function fromPercent(percent, source) {
    return { percent: percent, alpha: Number((1 - percent / 100).toPrecision(12)), source: source };
  }

  /**
   * @param {HTMLElement} group        The #levelGroup element holding the preset buttons.
   * @param {HTMLInputElement} custom  The #levelCustom input.
   * @param {function(): void} onChange
   */
  function attach(group, custom, onChange) {
    var buttons = Array.prototype.slice.call(group.querySelectorAll("[data-level]"));
    var preset = rules.defaultPercent;

    function press(percent) {
      buttons.forEach(function (b) {
        b.setAttribute("aria-pressed", Number(b.getAttribute("data-level")) === percent && custom.value.trim() === "" ? "true" : "false");
      });
    }

    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        preset = Number(b.getAttribute("data-level"));
        custom.value = "";
        press(preset);
        if (onChange) onChange();
      });
    });

    custom.addEventListener("input", function () {
      press(preset);
      if (onChange) onChange();
    });

    press(preset);

    /** @returns {import("../contracts/inputProblem.js").Outcome<import("../contracts/intervalResult.js").ConfidenceLevel>} */
    function current() {
      var text = custom.value.trim();
      if (text === "") return { ok: true, value: fromPercent(preset, "preset") };
      if (!/^(\d+(\.\d*)?|\.\d+)$/.test(text)) {
        return { ok: false, problem: { field: "levelCustom", code: C.InputProblemCodes.notNumber, message: "Custom level must be a number, like 97.5." } };
      }
      var p = Number(text);
      if (p < rules.customMin || p > rules.customMax) {
        return { ok: false, problem: { field: "levelCustom", code: C.InputProblemCodes.outOfRange, message: "Custom level must be from " + rules.customMin + " to " + rules.customMax + "." } };
      }
      return { ok: true, value: fromPercent(p, "custom") };
    }

    return { current: current };
  }

  return { attach: attach, fromPercent: fromPercent };
})();
