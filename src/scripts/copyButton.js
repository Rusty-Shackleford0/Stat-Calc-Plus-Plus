/* Process: Copy line. Builds the Copy button every result and step line carries,
   in the run guide style. Shared by resultPane and stepView. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.CopyButton = (function () {
  /** Fallback for browsers that block the clipboard API on pages opened from disk. */
  function copyWithSelection(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyWithSelection(text); });
    }
    return Promise.resolve(copyWithSelection(text));
  }

  /**
   * @param {string} text  Exactly what lands on the clipboard.
   * @returns {HTMLButtonElement}
   */
  function create(text) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "copy";
    button.textContent = "Copy";
    button.setAttribute("aria-label", "Copy " + text);
    button.addEventListener("click", function () {
      copy(text).then(function (ok) {
        button.textContent = ok ? "Copied" : "Press Ctrl+C";
        button.classList.toggle("done", ok);
        setTimeout(function () { button.textContent = "Copy"; button.classList.remove("done"); }, 1400);
      });
    });
    return button;
  }

  return { create: create };
})();
