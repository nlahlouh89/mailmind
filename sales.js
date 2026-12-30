// Recording a customer's promo code and what they spent. Shared by My account, the results page and the staff page (redeem.html).
// A sale is [id, code, cents, time]. Names and errors from the service are only ever shown as text.
var MMSales = (function () {
  var API = "https://mailmind.natasha-975.workers.dev", SITE = "https://nlahlouh89.github.io/mailmind/";
  var RULE = /^[A-HJKMNP-Z2-9]{6}$/, OFFLINE = "The MailMind service could not be reached. The sale was not saved. Please try again.";
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function button(cls, text) { var b = el("button", cls, text); b.type = "button"; return b; }
  function dollars(c) { return "$" + (c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 }); }
  function when(t) { return new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function sum(list) { return (list || []).reduce(function (n, x) { return n + x[2]; }, 0); }
  function people(list) { var by = {}; (list || []).forEach(function (x) { by[x[1]] = 1; }); return Object.keys(by).length; }
  // Takes a typed code, or the personal link a handheld scanner reads from the QR code on the mail.
  function clean(text) {
    var link = /\/go\/[a-z0-9]{6}\/([a-z0-9]{6})/i.exec(text || "");
    return (link ? link[1] : String(text || "")).replace(/[^a-z0-9]/gi, "").toUpperCase();
  }
  function post(place, body) {
    return fetch(API + "/redeem/" + place.camp + "?k=" + encodeURIComponent(place.key), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, status: r.status, body: j }; });
    });
  }
  // Records a sale in the first campaign that knows the code.
  function record(places, code, amount, again) {
    return places.reduce(function (before, place) {
      return before.then(function (res) {
        if (res && !res.body.unknown && res.status !== 404) return res;
        return post(place, { code: code, amount: amount, again: !!again }).then(function (next) { next.place = place; return res && next.status === 404 && !next.body.unknown ? res : next; });
      });
    }, Promise.resolve(null));
  }

  // The form: a code and an amount. A code that was used before needs a second press.
  // o: { places: function returning [{ camp, key, name }], saved: function (place, sale) }
  function form(o) {
    var f = el("form", "tool sale-form"), code = document.createElement("input"), amount = document.createElement("input"), go = el("button", "btn", "Record the sale"), out = el("div", ""), asked = "";
    f.autocomplete = "off"; f.noValidate = true;
    code.type = amount.type = "text"; code.name = "code"; amount.name = "amount"; code.placeholder = "K7RM2P"; amount.placeholder = "45.00";
    code.setAttribute("autocapitalize", "characters"); code.spellcheck = false; code.autocomplete = "off"; amount.autocomplete = "off"; amount.inputMode = "decimal";
    out.setAttribute("role", "status"); out.setAttribute("aria-live", "polite"); out.className = "full"; go.type = "submit";
    [["Promo code ", "6 letters and numbers, printed on their mail", code], ["Sale amount ", "in dollars. Leave it empty if nothing was sold yet", amount]].forEach(function (x) { var l = el("label", "", x[0]); l.appendChild(el("small", "", x[1])); l.appendChild(x[2]); f.appendChild(l); });
    var row = el("div", "full row"); row.style.marginTop = "0"; row.appendChild(go); f.appendChild(row); f.appendChild(out);
    function say(kind, text) { out.innerHTML = ""; if (text) { var n = el("div", "note " + kind, text); n.style.margin = "0"; out.appendChild(n); } }
    function calm() { if (asked) { asked = ""; go.textContent = "Record the sale"; say("", ""); } }
    code.addEventListener("input", calm); amount.addEventListener("input", calm);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      if (go.disabled) return;
      var c = clean(code.value), a = amount.value.trim();
      if (!RULE.test(c)) { say("err", c ? "A promo code has 6 letters and numbers. It never uses the letters I, L or O, or the numbers 0 and 1." : "Type the promo code from the customer's mail."); code.focus(); return; }
      if (a && !/^\$?\s?[\d,]{1,9}(\.\d{1,2})?$/.test(a)) { say("err", "Type the amount in dollars, like 45 or 45.50."); amount.focus(); return; }
      go.disabled = true; say("warn", "Saving...");
      record(o.places(), c, a, asked === c).then(function (res) {
        if (!res) { say("err", "This page has no campaign yet."); return; }
        if (res.status === 409 && res.body.used && res.body.used.length && asked !== c) {
          var last = res.body.used.sort(function (x, y) { return y.t - x.t; })[0];
          asked = c; go.textContent = "Record another sale";
          say("warn", "This code was already used on " + when(last.t) + (last.a ? " for " + dollars(last.a) : "") + ". If they bought something again, press Record another sale.");
          return;
        }
        if (!res.ok) { say("err", res.body.error || "The sale was not saved. Please try again."); return; }
        var b = res.body, sale = [b.id, c, b.amount, b.t];
        asked = ""; go.textContent = "Record the sale"; code.value = ""; amount.value = "";
        // The page may be drawn again after this, so it shows the message itself when it can.
        var text = "Saved. " + (b.first ? b.first + "'s code " : "Code ") + c + (b.amount ? ", " + dollars(b.amount) : ", no sale amount") + "." + (o.places().length > 1 && res.place.name ? " Campaign: " + res.place.name + "." : "");
        say("ok", text);
        o.saved(res.place, sale, text);
        code.focus();
      }).catch(function () { say("err", OFFLINE); }).then(function () { go.disabled = false; });
    });
    f.say = say;
    return f;
  }

  // One line per sale, with a two-press Remove for mistakes.
  function line(place, x, gone, sample) {
    var li = el("li", ""), words = el("span", "");
    words.appendChild(el("b", "", x[2] ? dollars(x[2]) : "No sale amount")); words.appendChild(document.createTextNode(" \u00b7 code " + x[1] + " \u00b7 " + when(x[3])));
    li.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;border-top:1px solid var(--line);padding:8px 0"; li.appendChild(words);
    if (sample) return li;
    var rm = button("btn ghost small", "Remove"); rm.setAttribute("aria-label", "Remove the sale for code " + x[1]);
    rm.addEventListener("click", function () {
      if (rm.textContent === "Remove") { rm.textContent = "Press again to remove"; setTimeout(function () { if (!rm.disabled) rm.textContent = "Remove"; }, 5000); return; }
      rm.disabled = true;
      post(place, { remove: x[0] }).then(function (res) { if (!res.ok) throw new Error(); gone(x); }).catch(function () { rm.disabled = false; rm.textContent = "Not removed. Try again"; setTimeout(function () { rm.textContent = "Remove"; }, 4000); });
    });
    li.appendChild(rm);
    return li;
  }

  // The words that say what a campaign cost and brought in.
  function worth(sales, spent) {
    var made = sum(sales), n = people(sales);
    if (!n) return "";
    var used = n.toLocaleString("en-US") + (n === 1 ? " person has" : " people have") + " used their code";
    if (!made) return used + ". No sale amounts yet.";
    if (!spent) return used + " and spent " + dollars(made) + ".";
    return "This campaign cost " + dollars(spent) + " and has brought in " + dollars(made) + " in sales so far. That is $" + (made / spent).toFixed(2) + " for every $1 spent.";
  }

  // The "Sales from this campaign" card.
  // o: { name, camp, key, stats, spent, others, sample, changed: function (camp, allSales) }
  var note = null; // The last "Saved" message and an open form, kept while the page is drawn again.
  function section(o) {
    var sec = el("section", "card sales"), list = (o.stats.sales || []).slice().sort(function (a, b) { return b[3] - a[3]; }), words = worth(list, o.spent);
    sec.appendChild(el("h2", "", "Sales from this campaign"));
    sec.appendChild(el("p", "hint", "When someone gives you the promo code from their mail, type it here with what they spent."));
    if (words) { var w = el("p", "", words); w.style.cssText = "margin:0 0 14px;font-size:18px;font-weight:600;color:var(--navy)"; sec.appendChild(w); }
    if (o.sample) sec.appendChild(el("p", "small", "This is sample data. On your own campaign, the form to record a sale is here."));
    else {
      var here = { camp: o.camp, key: o.key, name: o.name }, places = [here].concat(o.others || []);
      // The list may hold the code of another of the owner's campaigns, so that one is tried next.
      var f = form({ places: function () { return places; }, saved: function (place, sale, text) {
        var into = place === here ? o.stats : place.stats;
        note = { camp: o.camp, text: text };
        o.changed(place.camp, (into.sales || []).concat([sale]));
      } });
      sec.appendChild(f);
      if (note && note.camp === o.camp) { f.say("ok", note.text); setTimeout(function () { var c = f.isConnected && f.elements.code; if (c) c.focus({ preventScroll: true }); }, 0); }
      note = null;
    }
    if (list.length) {
      var more = el("details", "mini"), inner = el("div", ""), ul = el("ul", "");
      ul.style.cssText = "list-style:none;margin:0;padding:0";
      more.appendChild(el("summary", "", "Codes used (" + list.length.toLocaleString("en-US") + ")"));
      list.slice(0, 100).forEach(function (x) { ul.appendChild(line({ camp: o.camp, key: o.key }, x, function (y) { o.changed(o.camp, list.filter(function (z) { return z !== y; })); }, o.sample)); });
      inner.appendChild(ul);
      if (list.length > 100) inner.appendChild(el("p", "small", "Showing the newest 100."));
      more.appendChild(inner); sec.appendChild(more);
    }
    if (!o.sample && o.stats.staff) {
      var row = el("div", "row"), copy = button("btn ghost small", "Copy the staff link"), link = SITE + "redeem.html#" + o.camp + "." + o.stats.staff;
      copy.addEventListener("click", function () {
        navigator.clipboard.writeText(link).then(function () { copy.textContent = "Copied"; setTimeout(function () { copy.textContent = "Copy the staff link"; }, 2000); }).catch(function () { var a = el("a", "small", link); a.href = link; a.style.overflowWrap = "anywhere"; row.replaceChild(a, copy); });
      });
      row.appendChild(copy); row.appendChild(el("span", "small", "For the people at your counter or phone. They can record codes but cannot see your results."));
      sec.appendChild(row);
    }
    return sec;
  }
  return { section: section, form: form, line: line, post: post, dollars: dollars, sum: sum, people: people, worth: worth };
})();
