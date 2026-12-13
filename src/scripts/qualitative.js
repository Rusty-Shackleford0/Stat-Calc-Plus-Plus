/* Process: qualitative breakdown. Produces a QualitativeSummary with its StepTrace.
   Groups category labels without regard to case or outer spaces, keeping the first spelling seen. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.Qualitative = (function () {
  var rules = window.StatCalc2.Contracts.ColumnTypeRules;

  function keyOf(label) {
    return rules.categoryCaseInsensitive ? label.trim().toLowerCase() : label.trim();
  }

  /**
   * Category index for every filled cell, plus the category names in first seen order.
   * Bootstrap resamples these codes so it never has to compare strings.
   */
  function encode(column) {
    var names = [];
    var lookup = {};
    var codes = new Int32Array(column.categories.length);
    column.categories.forEach(function (label, i) {
      var k = keyOf(label);
      if (!(k in lookup)) { lookup[k] = names.length; names.push(label.trim()); }
      codes[i] = lookup[k];
    });
    return { names: names, codes: codes };
  }

  /**
   * @param {import("../contracts/dataset.js").Column} column  A qualitative column.
   * @returns {import("../contracts/qualitativeSummary.js").QualitativeSummary}
   */
  function summarize(column) {
    var enc = encode(column);
    var n = enc.codes.length;
    var counts = enc.names.map(function () { return 0; });
    for (var i = 0; i < n; i++) counts[enc.codes[i]]++;

    var rows = enc.names.map(function (name, i) { return { category: name, count: counts[i], share: counts[i] / n, order: i }; });
    rows.sort(function (a, b) { return b.count - a.count || a.order - b.order; });
    var top = rows[0].count;
    var mode = rows.filter(function (r) { return r.count === top; }).map(function (r) { return r.category; });
    var categories = rows.map(function (r) { return { category: r.category, count: r.count, share: r.share }; });

    var steps = categories.map(function (c, i) {
      return { key: "share_" + (i + 1), label: "Share of " + c.category, value: c.share, expression: c.count + " / " + n };
    });

    var trace = {
      method: "qualitative",
      formula: "share = count / n, for each category",
      inputs: [
        { key: "column", label: "Column", value: column.name },
        { key: "n", label: "Filled cells", value: n },
        { key: "blank_count", label: "Blank cells skipped", value: column.blankCount }
      ],
      steps: steps,
      outputs: [
        { key: "distinct_count", label: "Categories", value: categories.length },
        { key: "mode", label: mode.length > 1 ? "Most common (tied)" : "Most common", value: mode.join(", ") },
        { key: "mode_share", label: "Share of most common", value: top / n, expression: top + " / " + n }
      ]
    };
    categories.forEach(function (c, i) {
      trace.outputs.push({ key: "category_" + (i + 1), label: "Category " + (i + 1), value: c.category });
      trace.outputs.push({ key: "count_" + (i + 1), label: "Count of " + c.category, value: c.count });
    });

    return { kind: "qualitative", columnName: column.name, n: n, distinctCount: categories.length, categories: categories, mode: mode, trace: trace };
  }

  /**
   * Keep the largest categories and fold the rest into "Other" (ChartLimits.maxCategories).
   * Input and output are sorted largest first; Other always comes last.
   * @param {Array<{category: string, count: number}>} rows
   * @returns {Array<{category: string, count: number, folded: number}>}  folded counts the categories inside Other.
   */
  function fold(rows) {
    var L = window.StatCalc2.Contracts.ChartLimits;
    var sorted = rows.slice().sort(function (a, b) { return b.count - a.count; });
    if (sorted.length <= L.maxCategories) return sorted.map(function (r) { return { category: r.category, count: r.count, folded: 0 }; });
    var keep = sorted.slice(0, L.maxCategories - 1).map(function (r) { return { category: r.category, count: r.count, folded: 0 }; });
    var rest = sorted.slice(L.maxCategories - 1);
    keep.push({ category: L.otherLabel, count: rest.reduce(function (t, r) { return t + r.count; }, 0), folded: rest.length });
    return keep;
  }

  /** Grouping key for a label, so pairwise tables group exactly like the frequency table. */
  function key(label) { return keyOf(label); }

  return { summarize: summarize, encode: encode, fold: fold, key: key };
})();
