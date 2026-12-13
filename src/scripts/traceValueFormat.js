/* Process: trace value formatting.
   Shared by the views, findings, exportTxt and exportCsv so that a value prints the same way
   on screen, in the Copy text, and in both exports (TraceFormat contract).
   Counts, ranks and settings (plainKeys, also numbered forms like count_2) print as given.
   Every other number prints with exactly 6 decimals. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.TraceValueFormat = (function () {
  var rules = window.StatCalc2.Contracts.TraceFormat;

  function isPlain(key) {
    if (!key) return false;
    var bare = String(key).split(".").pop().replace(/_\d+$/, "");
    return rules.plainKeys.indexOf(bare) !== -1;
  }

  /**
   * @param {number|string|boolean|null|undefined} value
   * @param {string} [key]  Trace key; "group.key" is accepted and read by its last part.
   */
  function formatValue(value, key) {
    if (value === null || value === undefined) return "none";
    if (typeof value === "string") return value;
    if (typeof value === "boolean") return value ? "true" : "false";
    if (!isFinite(value)) return "not defined";
    if (isPlain(key)) return String(value);
    var text = value.toFixed(rules.decimals);
    return /^-0\.0+$/.test(text) ? text.slice(1) : text;
  }

  /** "key: value", the line format of the .txt export and of every step Copy button. */
  function formatLine(key, value) {
    return key + ": " + formatValue(value, key);
  }

  /** Short form for sentences in the findings: up to 4 decimals, trailing zeros dropped. */
  function formatProse(value) {
    if (value === null || value === undefined || !isFinite(value)) return "not defined";
    var text = Math.abs(value) >= 1000 ? value.toFixed(1) : value.toFixed(4);
    text = text.replace(/\.?0+$/, "");
    return text === "-0" ? "0" : text;
  }

  /** Share from 0 to 1 as a percent with one decimal, e.g. 41.7%. */
  function formatPercent(share) {
    return (share * 100).toFixed(1) + "%";
  }

  return { formatValue: formatValue, formatLine: formatLine, formatProse: formatProse, formatPercent: formatPercent };
})();
