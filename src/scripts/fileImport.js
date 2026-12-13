/* Process: file import. Reads a dropped or chosen .txt or .csv file as text and hands it on.
   The file never leaves the browser. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.FileImport = (function () {
  var C = window.StatCalc2.Contracts;
  var MAX_BYTES = 25 * 1024 * 1024;

  /**
   * @param {HTMLElement} dropZone
   * @param {HTMLInputElement} input
   * @param {function(string, string): void} onText       (text, fileName)
   * @param {function(import("../contracts/inputProblem.js").InputProblem): void} onProblem
   */
  function attach(dropZone, input, onText, onProblem) {
    function fail(code, message) {
      onProblem({ field: "file", code: code, message: message });
    }

    function read(file) {
      if (!file) return;
      if (!/\.(txt|csv)$/i.test(file.name)) {
        fail(C.InputProblemCodes.wrongFileType, "Only .txt and .csv files can be imported. \"" + file.name + "\" is neither.");
        return;
      }
      if (file.size > MAX_BYTES) {
        fail(C.InputProblemCodes.unreadableFile, "That file is over 25 MB. Split it into smaller files.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function () { onText(String(reader.result), file.name); };
      reader.onerror = function () { fail(C.InputProblemCodes.unreadableFile, "The browser could not read \"" + file.name + "\"."); };
      reader.readAsText(file);
    }

    input.addEventListener("change", function () {
      read(input.files[0]);
      input.value = "";
    });

    ["dragenter", "dragover"].forEach(function (type) {
      dropZone.addEventListener(type, function (e) { e.preventDefault(); dropZone.classList.add("over"); });
    });
    ["dragleave", "drop"].forEach(function (type) {
      dropZone.addEventListener(type, function (e) { e.preventDefault(); dropZone.classList.remove("over"); });
    });
    dropZone.addEventListener("drop", function (e) {
      read(e.dataTransfer.files[0]);
    });
  }

  return { attach: attach };
})();
