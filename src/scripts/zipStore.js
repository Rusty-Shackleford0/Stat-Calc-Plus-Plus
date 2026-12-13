/* Process: zip packing. Owned by exportXlsx.
   An .xlsx file is a zip of XML parts. This writes a standard zip with every part stored
   (no compression), with CRC-32 checksums, which Excel, LibreOffice and Google Sheets open.
   No outside library, so it works offline. */
window.StatCalc2 = window.StatCalc2 || {};

window.StatCalc2.ZipStore = (function () {
  var table = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /** DOS time and date fields for the zip headers. */
  function dosStamp(d) {
    return {
      time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
      date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
    };
  }

  /**
   * @param {Array<{name: string, text: string}>} files
   * @param {Date} when
   * @returns {Uint8Array}
   */
  function pack(files, when) {
    var enc = new TextEncoder();
    var stamp = dosStamp(when);
    var parts = [], central = [], offset = 0;

    files.forEach(function (file) {
      var name = enc.encode(file.name), data = enc.encode(file.text), crc = crc32(data);
      var head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034B50, true);
      head.setUint16(4, 20, true);
      head.setUint16(6, 0x0800, true);          /* names are UTF-8 */
      head.setUint16(8, 0, true);               /* stored */
      head.setUint16(10, stamp.time, true);
      head.setUint16(12, stamp.date, true);
      head.setUint32(14, crc, true);
      head.setUint32(18, data.length, true);
      head.setUint32(22, data.length, true);
      head.setUint16(26, name.length, true);
      head.setUint16(28, 0, true);
      parts.push(new Uint8Array(head.buffer), name, data);

      var dir = new DataView(new ArrayBuffer(46));
      dir.setUint32(0, 0x02014B50, true);
      dir.setUint16(4, 20, true);
      dir.setUint16(6, 20, true);
      dir.setUint16(8, 0x0800, true);
      dir.setUint16(10, 0, true);
      dir.setUint16(12, stamp.time, true);
      dir.setUint16(14, stamp.date, true);
      dir.setUint32(16, crc, true);
      dir.setUint32(20, data.length, true);
      dir.setUint32(24, data.length, true);
      dir.setUint16(28, name.length, true);
      dir.setUint32(42, offset, true);
      central.push(new Uint8Array(dir.buffer), name);
      offset += 30 + name.length + data.length;
    });

    var dirSize = central.reduce(function (t, p) { return t + p.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054B50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, dirSize, true);
    end.setUint32(16, offset, true);

    var all = parts.concat(central, [new Uint8Array(end.buffer)]);
    var out = new Uint8Array(all.reduce(function (t, p) { return t + p.length; }, 0));
    var at = 0;
    all.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }

  return { pack: pack, crc32: crc32 };
})();
