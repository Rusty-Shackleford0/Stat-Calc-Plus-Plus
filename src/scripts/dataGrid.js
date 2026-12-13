/* Process: hand entry grid. Runs the Stage 1 "Enter by hand" table: add rows and columns,
   clear, Enter moves down (adding a row at the bottom), Tab moves right, and pasting a block
   from Excel or Google Sheets fills cells from the one clicked, growing the grid to fit.
   read() turns the grid into a Dataset, typing each column by its picker through Parser.buildColumn. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.DataGrid = (function () {
  var C = window.StatCalc2.Contracts;
  var START_ROWS = 5;
  var START_COLUMNS = 2;

  /**
   * @param {HTMLTableElement} table
   * @param {{ addRow: HTMLElement, addColumn: HTMLElement, clear: HTMLElement }} buttons
   * @param {function(): void} onChange
   */
  function attach(table, buttons, onChange) {
    var head = table.tHead.rows[0];
    var body = table.tBodies[0];

    function columnCount() { return head.cells.length - 1; }
    function rowCount() { return body.rows.length; }
    function changed() { if (onChange) onChange(); }

    function cellInput(r, c) {
      var input = document.createElement("input");
      input.type = "text";
      input.setAttribute("aria-label", "Row " + (r + 1) + " column " + (c + 1));
      return input;
    }

    function headerCell(c) {
      var th = document.createElement("th");
      var name = document.createElement("input");
      name.className = "col-name";
      name.type = "text";
      name.value = "column_" + (c + 1);
      name.setAttribute("aria-label", "Column " + (c + 1) + " name");
      var type = document.createElement("select");
      type.className = "col-type";
      type.setAttribute("aria-label", "Column " + (c + 1) + " type");
      [["auto", "Auto"], ["quantitative", "Quantitative"], ["qualitative", "Qualitative"]].forEach(function (o) {
        var opt = document.createElement("option");
        opt.value = o[0];
        opt.textContent = o[1];
        type.appendChild(opt);
      });
      th.appendChild(name);
      th.appendChild(type);
      return th;
    }

    function addRow() {
      var r = rowCount();
      var tr = body.insertRow();
      var num = document.createElement("td");
      num.className = "rownum";
      num.textContent = r + 1;
      tr.appendChild(num);
      for (var c = 0; c < columnCount(); c++) {
        var td = document.createElement("td");
        td.appendChild(cellInput(r, c));
        tr.appendChild(td);
      }
      return tr;
    }

    function addColumn() {
      var c = columnCount();
      head.appendChild(headerCell(c));
      for (var r = 0; r < rowCount(); r++) {
        var td = document.createElement("td");
        td.appendChild(cellInput(r, c));
        body.rows[r].appendChild(td);
      }
    }

    function input(r, c) {
      return body.rows[r] && body.rows[r].cells[c + 1] ? body.rows[r].cells[c + 1].querySelector("input") : null;
    }

    function position(el) {
      var td = el.closest("td");
      return { r: td.parentNode.sectionRowIndex, c: td.cellIndex - 1 };
    }

    function clear() {
      while (head.cells.length > 1) head.deleteCell(-1);
      while (body.rows.length) body.deleteRow(-1);
      for (var c = 0; c < START_COLUMNS; c++) head.appendChild(headerCell(c));
      for (var r = 0; r < START_ROWS; r++) addRow();
      changed();
    }

    body.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" || !e.target.matches("td input")) return;
      e.preventDefault();
      var at = position(e.target);
      if (at.r + 1 >= rowCount()) addRow();
      input(at.r + 1, at.c).focus();
    });

    body.addEventListener("paste", function (e) {
      if (!e.target.matches("td input")) return;
      var text = (e.clipboardData || window.clipboardData).getData("text");
      if (text.indexOf("\t") === -1 && !/\r|\n/.test(text.trim())) return;   /* single cell: let the browser paste it */
      e.preventDefault();
      var at = position(e.target);
      var lines = text.replace(/\r\n|\r/g, "\n").replace(/\n$/, "").split("\n");
      lines.forEach(function (line, i) {
        line.split("\t").forEach(function (cell, j) {
          while (at.c + j >= columnCount()) addColumn();
          while (at.r + i >= rowCount()) addRow();
          input(at.r + i, at.c + j).value = cell;
        });
      });
      changed();
    });

    body.addEventListener("input", changed);
    head.addEventListener("input", changed);
    head.addEventListener("change", changed);
    buttons.addRow.addEventListener("click", function () { addRow(); changed(); });
    buttons.addColumn.addEventListener("click", function () { addColumn(); changed(); });
    buttons.clear.addEventListener("click", clear);

    /** Number of filled cells, for the summary line beside Run. */
    function filledCount() {
      return Array.prototype.filter.call(body.querySelectorAll("td input"), function (i) { return i.value.trim() !== ""; }).length;
    }

    /**
     * @returns {import("../contracts/inputProblem.js").Outcome<import("../contracts/dataset.js").Dataset>}
     */
    function read() {
      var rows = [];
      for (var r = 0; r < rowCount(); r++) {
        var cells = [];
        for (var c = 0; c < columnCount(); c++) cells.push(input(r, c).value);
        rows.push(cells);
      }
      while (rows.length && rows[rows.length - 1].every(function (v) { return v.trim() === ""; })) rows.pop();   /* trailing empty rows */
      if (rows.length === 0) {
        return { ok: false, problem: { field: "dataGrid", code: C.InputProblemCodes.empty, message: "The grid is empty. Type or paste some values first." } };
      }
      var names = Array.prototype.map.call(head.querySelectorAll(".col-name"), function (n, i) { return n.value.trim() || "column_" + (i + 1); });
      var types = Array.prototype.map.call(head.querySelectorAll(".col-type"), function (s) { return s.value; });
      var columns = names.map(function (name, c) {
        return window.StatCalc2.Parser.buildColumn(name, c, rows.map(function (row) { return row[c]; }), types[c]);
      });
      if (!columns.some(function (col) { return col.kind !== "empty"; })) {
        return { ok: false, problem: { field: "dataGrid", code: C.InputProblemCodes.noUsableColumns, message: "No column has usable values yet." } };
      }
      return { ok: true, value: { source: "grid", fileName: null, delimiter: "grid", hasHeader: true, rowCount: rows.length, columns: columns } };
    }

    return { read: read, clear: clear, filledCount: filledCount };
  }

  return { attach: attach };
})();
