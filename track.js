// MailMind response tracking helpers. Shared by the campaign builder, the list-codes tool and the results page.
// Nothing here sends a mailing list anywhere: only each person's code and first name go to the generator service.
var MMTrack = (function () {
  var cfg = { api: "https://mailmind.natasha-975.workers.dev", site: "https://nlahlouh89.github.io/mailmind/" };
  var ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  var NL = String.fromCharCode(10), CR = String.fromCharCode(13), QUOTE = String.fromCharCode(34);
  var TOUCHES = {
    single: [["QR Link Postcard 1", "p1"]],
    series: [["QR Link Postcard 1", "p1"], ["QR Link Postcard 2", "p2"], ["QR Link Postcard 3", "p3"]],
    full: [["QR Link Postcard 1", "p1"], ["QR Link Postcard 2", "p2"], ["QR Link Postcard 3", "p3"], ["Email Link", "em"]],
    email: [["Email Link", "em"]]
  };
  var TOUCH_NAMES = { p1: "Postcard 1", p2: "Postcard 2", p3: "Postcard 3", em: "Email", direct: "Typed or shared link", code: "Called or walked in" };

  function code(n) {
    var out = "";
    while (out.length < n) {
      var bytes = new Uint8Array(n * 2);
      crypto.getRandomValues(bytes);
      for (var i = 0; i < bytes.length && out.length < n; i++) if (bytes[i] < 248) out += ALPHA.charAt(bytes[i] % 31);
    }
    return out;
  }

  // Reads CSV text into rows of cells. Handles quoted cells, commas inside quotes, and Windows or Mac line endings.
  function parseCsv(text) {
    text = String(text || "");
    if (text.charCodeAt(0) === 65279) text = text.slice(1);
    var first = text.split(NL)[0];
    var sep = first.indexOf(",") < 0 && first.indexOf(";") > -1 ? ";" : (first.indexOf(",") < 0 && first.indexOf(String.fromCharCode(9)) > -1 ? String.fromCharCode(9) : ",");
    var rows = [], row = [], cell = "", quoted = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      if (quoted) {
        if (ch === QUOTE) { if (text.charAt(i + 1) === QUOTE) { cell += QUOTE; i++; } else quoted = false; }
        else cell += ch;
      } else if (ch === QUOTE && cell === "") quoted = true;
      else if (ch === sep) { row.push(cell); cell = ""; }
      else if (ch === NL || ch === CR) {
        if (ch === CR && text.charAt(i + 1) === NL) i++;
        row.push(cell); cell = "";
        rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim() !== ""; }); });
  }

  function toCsv(rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        c = String(c == null ? "" : c);
        return c.indexOf(",") > -1 || c.indexOf(QUOTE) > -1 || c.indexOf(NL) > -1 || c.indexOf(CR) > -1 ? QUOTE + c.split(QUOTE).join(QUOTE + QUOTE) + QUOTE : c;
      }).join(",");
    }).join(CR + NL) + CR + NL;
  }

  function firstNameColumn(header) {
    var lower = header.map(function (h) { return h.trim().toLowerCase(); });
    var i = lower.indexOf("first name");
    if (i < 0) i = lower.indexOf("first");
    if (i < 0) i = lower.indexOf("firstname");
    if (i > -1) return { at: i, whole: true };
    i = lower.indexOf("full name");
    if (i < 0) i = lower.indexOf("name");
    return i > -1 ? { at: i, whole: false } : null;
  }

  // Works out the coded list for one campaign: a MailMind ID, a promo code and a personal link per touch for every row.
  function plan(text, type) {
    var rows = parseCsv(text);
    if (rows.length < 2) return { error: "The list has no addresses in it." };
    var header = rows[0];
    if (header.some(function (h) { return h.trim().toLowerCase() === "mailmind id"; })) return { error: "This list already has MailMind tracking codes." };
    var body = rows.slice(1).filter(function (r) { return r.join(" ").toLowerCase().indexOf("delete this row") < 0; });
    if (!body.length) return { error: "The list only has the example row in it." };
    if (body.length > 5000) return { error: "Lists up to 5,000 rows can be tracked for now." };
    var touches = TOUCHES[type] || TOUCHES.single;
    var nameAt = firstNameColumn(header);
    var camp = code(6), key = code(20), used = {}, reg = [];
    var digits = String(body.length).length < 4 ? 4 : String(body.length).length;
    var out = [header.concat(["MailMind ID", "Promo Code"], touches.map(function (t) { return t[0]; }))];
    body.forEach(function (r, i) {
      var c;
      do { c = code(6); } while (used[c]);
      used[c] = true;
      var first = "";
      if (nameAt) { first = String(r[nameAt.at] || "").trim(); if (!nameAt.whole) first = first.split(" ")[0]; }
      reg.push([c, first.slice(0, 40)]);
      var cells = r.slice(0, header.length);
      while (cells.length < header.length) cells.push("");
      var number = String(i + 1);
      while (number.length < digits) number = "0" + number;
      out.push(cells.concat([camp + "-" + number, c], touches.map(function (t) { return cfg.api + "/go/" + camp + "/" + c + "/" + t[1]; })));
    });
    return { camp: camp, key: key, rows: reg, count: body.length, csv: toCsv(out), touches: touches.map(function (t) { return t[0]; }) };
  }

  function read(file) {
    return new Promise(function (done, fail) {
      var r = new FileReader();
      r.onload = function () { done(String(r.result)); };
      r.onerror = function () { fail(new Error("That file could not be read.")); };
      r.readAsText(file);
    });
  }

  function post(api, query, invite, body, type) {
    var headers = window.MMAuth ? MMAuth.headers(type, invite) : { "Content-Type": type, "X-Invite-Code": invite };
    return fetch(api + query, { method: "POST", headers: headers, body: body }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, ok: r.ok, body: j }; });
    });
  }

  // Codes a list, registers the campaign with the generator service, and stores its landing page if there is one.
  // Resolves with { error } when it could not be done, so the caller can say why.
  function start(o, attempt) {
    var p = plan(o.text, o.type);
    if (p.error) return Promise.resolve({ error: p.error });
    var api = o.api || cfg.api;
    return post(api, "?track=new", o.invite, JSON.stringify({ camp: p.camp, key: p.key, name: o.name, type: o.type, dest: o.dest, email: o.email, phone: o.phone, exp: o.exp, rows: p.rows }), "application/json").then(function (res) {
      if (res.status === 409 && (attempt || 0) < 3) return start(o, (attempt || 0) + 1);
      if (!res.ok || !res.body.tracked) return { error: res.body.error || "The tracking service did not answer." };
      var results = cfg.site + "results.html#" + p.camp + "." + p.key;
      var done = {
        camp: p.camp, key: p.key, count: p.count, csv: p.csv, results: results, hosted: false, touches: p.touches,
        note: ["MailMind response tracking", "", "Campaign code: " + p.camp, "People on the list: " + p.count, "", "Results page (keep this link private):", results, "", "The list with codes is saved as: Mailing list with tracking codes.csv", "Columns added: MailMind ID, Promo Code, " + p.touches.join(", ")].join(CR + NL) + CR + NL
      };
      if (!o.landing) return done;
      return post(api, "?track=page&camp=" + p.camp + "&key=" + p.key, o.invite, o.landing, "text/html").then(function (pg) {
        done.hosted = !!(pg.ok && pg.body.hosted);
        // The confirmation page people see after they send the landing page's form.
        if (!done.hosted || !o.thanks) return done;
        return post(api, "?track=page&page=ty&camp=" + p.camp + "&key=" + p.key, o.invite, o.thanks, "text/html").then(function () { return done; });
      }).catch(function () { return done; });
    });
  }

  return { cfg: cfg, TOUCH_NAMES: TOUCH_NAMES, parseCsv: parseCsv, toCsv: toCsv, plan: plan, read: read, start: start };
})();
