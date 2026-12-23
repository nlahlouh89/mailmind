// Shows the replies people sent through a campaign's landing page form. Shared by My account and the results page.
// Everything in a reply was typed by a stranger, so it is only ever shown as text.
var MMLeads = (function () {
  var FROM = { p1: "Postcard 1", p2: "Postcard 2", p3: "Postcard 3", em: "Email", direct: "Typed or shared link" };

  // The private key in the campaign's results link is needed to read its replies.
  function load(api, camp, key) {
    return fetch(api + "/leads/" + encodeURIComponent(camp) + "?k=" + encodeURIComponent(key), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("Form replies could not be loaded.");
      return r.json();
    });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  // "your_email-address" reads as "Your email address".
  function title(k) { k = k.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase(); return k.charAt(0).toUpperCase() + k.slice(1); }
  function find(a, rule) { return Object.keys(a).filter(function (k) { return rule.test(k); })[0]; }
  function nameOf(l) { var k = find(l.answers, /^(full|your|first)?[\s_-]*name$/i); return (k && l.answers[k]) || l.name || "Someone on your list"; }
  function when(t) { return new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); }

  function summary(got) {
    return got.total + (got.total === 1 ? " reply" : " replies") + " so far, newest first." + (got.total > got.leads.length ? " Showing the newest " + got.leads.length + "." : "");
  }
  function draw(box, leads) {
    box.innerHTML = "";
    leads.forEach(function (l) {
      var item = el("article", ""), dl = el("dl", "");
      item.style.cssText = "border-top:1px solid var(--line);padding:14px 0";
      dl.style.cssText = "display:grid;grid-template-columns:minmax(70px,max-content) minmax(0,1fr);gap:4px 14px;margin:8px 0 0";
      var h = el("h3", "", nameOf(l)); h.style.cssText = "margin:0;font-size:17px;overflow-wrap:anywhere";
      var sub = el("p", "small", when(l.t) + ". Came from: " + (FROM[l.source] || FROM.direct) + ". Promo code " + l.code + "."); sub.style.margin = "2px 0 0";
      Object.keys(l.answers).forEach(function (k) {
        var v = l.answers[k], dd = el("dd", ""), digits = v.replace(/[^0-9+]/g, ""), link = "";
        if (v === nameOf(l)) return;
        if (/phone|tel|mobile|cell/i.test(k) && digits.length > 6) link = "tel:" + digits;
        else if (/mail/i.test(k) && /^[^@\s"<>?&]+@[^@\s"<>?&]+$/.test(v)) link = "mailto:" + v;
        if (link) { var a = el("a", "", v); a.href = link; a.style.color = "var(--blue)"; dd.appendChild(a); } else dd.textContent = v;
        dd.style.cssText = "margin:0;overflow-wrap:anywhere;white-space:pre-line";
        dl.appendChild(el("dt", "small", title(k))); dl.appendChild(dd);
      });
      item.appendChild(h); item.appendChild(sub); item.appendChild(dl); box.appendChild(item);
    });
  }
  // Rows for a spreadsheet. A cell that starts like a formula gets a quote mark in front, so it opens as plain text.
  function table(leads) {
    var cols = [];
    leads.forEach(function (l) { Object.keys(l.answers).forEach(function (k) { if (cols.indexOf(k) < 0) cols.push(k); }); });
    function safe(v) { v = String(v || ""); return /^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][\d\s().-]+$/.test(v)) ? "'" + v : v; }
    return [["Date", "Promo Code", "Came from"].concat(cols.map(title).map(safe))].concat(leads.map(function (l) {
      return [new Date(l.t).toISOString(), l.code, FROM[l.source] || FROM.direct].concat(cols.map(function (k) { return safe(l.answers[k]); }));
    }));
  }
  return { load: load, summary: summary, draw: draw, table: table };
})();
