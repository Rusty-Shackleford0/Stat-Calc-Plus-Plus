/* Process: file download. Owned by the export process (exportTxt and exportCsv).
   Hands a finished export to the browser as a download. Nothing is sent anywhere. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.FileDownload = (function () {
  /** File name stamp in UTC, e.g. 20261110-173200. */
  function stamp(date) {
    return date.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  }

  var types = {
    txt: "text/plain;charset=utf-8",
    csv: "text/csv;charset=utf-8",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  };

  /**
   * @param {string | Uint8Array} content  Text for .txt and .csv, bytes for .xlsx.
   * @param {"txt" | "csv" | "xlsx"} extension
   * @param {Date} when
   */
  function save(content, extension, when) {
    var blob = new Blob([content], { type: types[extension] });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "statcalc2-export-" + stamp(when) + "." + extension;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return a.download;
  }

  return { save: save, stamp: stamp };
})();
