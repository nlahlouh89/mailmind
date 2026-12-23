// Packs finished campaign files into zip files, so each copy sent to OneDrive is one file and uses few Zapier tasks.
(function () {
  var TABLE = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
    TABLE[n] = c >>> 0;
  }
  function crc32(bytes) {
    var c = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  // Names that work on Windows and Mac, each used only once.
  function cleanNames(files) {
    var used = {};
    return files.map(function (f) {
      var name = String(f.name || "").replace(/[\\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").replace(/^[ .]+|[ .]+$/g, "") || "File";
      var dot = name.lastIndexOf("."), base = dot > 0 ? name.slice(0, dot) : name, end = dot > 0 ? name.slice(dot) : "", pick = name, i = 2;
      while (used[pick.toLowerCase()]) pick = base + " (" + i++ + ")" + end;
      used[pick.toLowerCase()] = true;
      return pick;
    });
  }
  // files: [{ name, blob }]. The files are stored as they are, without shrinking them.
  function make(files) {
    var names = cleanNames(files), now = new Date(), parts = [], index = [], at = 0, indexSize = 0;
    var time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    function shared(view, from, crc, size, nameSize) {
      view.setUint16(from, 20, true);
      view.setUint16(from + 2, 0x0800, true); // names are UTF-8
      view.setUint16(from + 4, 0, true); // stored
      view.setUint16(from + 6, time, true);
      view.setUint16(from + 8, day, true);
      view.setUint32(from + 10, crc, true);
      view.setUint32(from + 14, size, true);
      view.setUint32(from + 18, size, true);
      view.setUint16(from + 22, nameSize, true);
    }
    return files.reduce(function (before, f, i) {
      return before.then(function () { return new Response(f.blob).arrayBuffer(); }).then(function (buffer) {
        var bytes = new Uint8Array(buffer), name = new TextEncoder().encode(names[i]), crc = crc32(bytes);
        var head = new DataView(new ArrayBuffer(30)), row = new DataView(new ArrayBuffer(46));
        head.setUint32(0, 0x04034b50, true);
        shared(head, 4, crc, bytes.length, name.length);
        row.setUint32(0, 0x02014b50, true);
        row.setUint16(4, 20, true);
        shared(row, 6, crc, bytes.length, name.length);
        row.setUint32(42, at, true);
        parts.push(head.buffer, name, bytes);
        index.push(row.buffer, name);
        at += 30 + name.length + bytes.length;
        indexSize += 46 + name.length;
      });
    }, Promise.resolve()).then(function () {
      var end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, files.length, true);
      end.setUint16(10, files.length, true);
      end.setUint32(12, indexSize, true);
      end.setUint32(16, at, true);
      return new Blob(parts.concat(index, [end.buffer]), { type: "application/zip" });
    });
  }
  // Splits the files into groups that each stay under the size limit. Files over the limit on their own are listed in tooBig.
  function group(files, limit) {
    var groups = [], size = 0, tooBig = [];
    files.forEach(function (f) {
      var need = f.blob.size + 1000;
      if (need > limit) { tooBig.push(f.name); return; }
      if (!groups.length || size + need > limit) { groups.push([]); size = 0; }
      groups[groups.length - 1].push(f);
      size += need;
    });
    return { groups: groups, tooBig: tooBig };
  }
  window.MMZip = { make: make, group: group };
})();
