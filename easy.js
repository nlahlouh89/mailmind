// The easy way to start a campaign: one short question on each screen, in plain words.
// It fills in the same form as the six-step builder, so everything after the last question works the same.
// Loads before the page's main script; init runs at the end of it and uses its form, items, plan and helpers.
var MMEasy = (function () {
  var QS = location.search, KEY = "mailmind-easy", st = { on: false, at: 0, when: "", date: "" };
  var box, body, bar, count, on = false, started = false, bizBusy = false;
  function $(id) { return document.getElementById(id); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function val(n) { return String(form.elements[n].value || "").trim(); }
  function put(n, v) { form.elements[n].value = v; form.dispatchEvent(new Event("input")); }
  function btn(cls, text, fn) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }

  // One text box, tied to a field of the form. "must" is what to say when it is left empty.
  function ask(into, n, label, o) {
    o = o || {};
    var l = el("label", "ez-field"), t = el("span", "ez-label", label), i = document.createElement(o.long ? "textarea" : "input");
    if (!o.long) i.type = o.type || "text";
    if (o.may) t.appendChild(el("small", "", " (you can skip this)"));
    l.appendChild(t);
    if (o.eg) { var eg = el("span", "ez-eg", "Example: " + o.eg); eg.id = "ez-eg-" + n; l.appendChild(eg); i.setAttribute("aria-describedby", eg.id); }
    i.value = form.elements[n].value; i.dataset.field = n;
    if (o.auto) i.autocomplete = o.auto;
    if (n === "website") { i.autocapitalize = "off"; i.spellcheck = false; i.inputMode = "url"; }
    i.addEventListener("input", function () { put(n, i.value); say(""); });
    l.appendChild(i); into.appendChild(l);
    return i;
  }
  // Big buttons where one is picked. Each option is [value, title, note, tag].
  function pick(into, name, label, opts, now, fn) {
    var g = el("div", "ez-picks"); g.setAttribute("role", "radiogroup"); g.setAttribute("aria-label", label);
    opts.forEach(function (o) {
      var l = el("label", "ez-pick"), r = document.createElement("input"), t = el("span", "");
      r.type = "radio"; r.name = "ez-" + name; r.value = o[0]; r.checked = o[0] === now;
      var b = el("b", "", o[1]); if (o[3]) b.appendChild(el("i", "", o[3]));
      t.appendChild(b); if (o[2]) t.appendChild(el("span", "", o[2]));
      r.addEventListener("change", function () { say(""); fn(o[0]); });
      l.appendChild(r); l.appendChild(t); g.appendChild(l);
    });
    into.appendChild(g);
    return g;
  }
  function filePick(into, text, accept, many, fn) {
    var l = el("label", "ez-file"), i = document.createElement("input");
    i.type = "file"; i.accept = accept; i.multiple = !!many;
    i.addEventListener("change", function () { if (i.files.length) fn(i.files); i.value = ""; });
    l.appendChild(el("span", "", text)); l.appendChild(i); into.appendChild(l);
  }
  function say(t) { var m = $("ez-msg"); if (m) m.textContent = t || ""; }
  function need(n, text) {
    if (val(n) && form.elements[n].checkValidity()) return true;
    say(text); var i = body.querySelector('[data-field="' + n + '"]'); if (i) i.focus(); return false;
  }

  // ----- When the mail arrives -----
  function weekdaysOn(n) { var d = new Date(); d.setHours(12, 0, 0, 0); while (n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d; }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function setDate(v) { form.elements.inhome.value = v; drawSchedule(); }
  function when(v) { st.when = v; save(); setDate(v === "soon" ? iso(weekdaysOn(20)) : v === "date" ? st.date : ""); }

  function planNote(k) {
    return { single: "One postcard to each person.", series: "One postcard every two weeks. People remember you better when they see you more than once.", full: "Postcards, with reminder emails and a web page for each person. Good if you have your customers' email addresses.", email: "Three emails. Nothing is printed.", monthly: "One postcard every month, for a year." }[k] || "The plan you made yourself.";
  }
  function planName(k) { return { single: "One postcard", series: "Three postcards", full: "Three postcards and three emails", email: "Three emails", monthly: "A postcard every month for a year" }[k] || "Your own plan"; }
  function listWords() { var v = val("list"); return v.indexOf("upload") > -1 ? "My customers" + (assets.list ? ": " + assets.list.name : ". I will send my list later") : v.indexOf("get a list") > -1 ? "New people. MailMind finds them" : "Not sure. MailMind will help me choose"; }

  // ----- The questions -----
  var Q = [
    { name: "Your business", title: "What is the name of your business?", draw: function (b) {
      if (typeof bizList !== "undefined" && bizList.length) {
        var row = el("div", "ez-quick"); row.appendChild(el("span", "ez-label", "Use a business you saved:"));
        bizList.forEach(function (z) {
          row.appendChild(btn("ez-chip", z.name, function () { bizBusy = true; useBiz(z.id).then(function () { bizBusy = false; draw(); say("Done. We filled in " + z.name + "."); }); }));
        });
        b.appendChild(row);
      }
      ask(b, "business", "Business name", { auto: "organization" });
      ask(b, "type", "What kind of business is it?", { eg: "laundromat, hair salon, restaurant", may: true });
    }, ok: function () { return need("business", "Please type the name of your business."); }, shows: function () { return [val("business"), val("type")]; } },

    { name: "Phone and address", title: "How can customers find you?", why: "We print this on your mail. Fill in what you have.", skip: true, draw: function (b) {
      ask(b, "phone", "Phone number", { type: "tel", auto: "tel" });
      ask(b, "address", "Address", { auto: "street-address", eg: "12 Main Street, Boca Raton, FL 33432" });
      ask(b, "website", "Website", { may: true, eg: "yourbusiness.com" });
    }, shows: function () { return [val("phone"), val("address"), val("website")]; } },

    { name: "What you want to sell", title: "What do you want to sell more of?", why: "Pick one thing. Mail works best when it is about one thing.", draw: function (b) {
      ask(b, "product", "Product or service", { long: true, eg: "wash and fold laundry service" });
    }, ok: function () { return need("product", "Please type one product or service."); }, shows: function () { return [val("product")]; } },

    { name: "Your special offer", title: "What special offer will you give?", why: "A special offer gives people a reason to come in now. Tap an idea, or type your own.", draw: function (b) {
      var row = el("div", "ez-quick"), i;
      ["10% off", "20% off", "$10 off", "Buy one, get one free", "A free gift"].forEach(function (t) { row.appendChild(btn("ez-chip", t, function () { i.value = t; put("offer", t); say(""); i.focus(); })); });
      b.appendChild(row);
      i = ask(b, "offer", "Your offer", { eg: "20% off your first visit" });
      b.appendChild(el("p", "ez-label", "How long can people use it?"));
      var now = val("expires"), list = [["2 weeks", "2 weeks"], ["30 days", "30 days"], ["60 days", "60 days"]];
      if (now && !list.some(function (x) { return x[0] === now; })) list.push([now, now]);
      if (!now) { put("expires", "30 days"); now = "30 days"; }
      pick(b, "expires", "How long can people use it?", list, now, function (v) { put("expires", v); }).classList.add("row");
    }, ok: function () { return need("offer", "Please type your offer, or tap one of the ideas."); }, shows: function () { return [val("offer"), val("expires") ? "Good for " + val("expires") : ""]; } },

    { name: "Pictures", title: "Do you have a logo or photos?", why: "Photos from your phone are fine. No pictures? Press Skip. We can design without them.", skip: true, draw: function (b) {
      var row = el("div", "ez-files");
      filePick(row, "Add my logo", "image/png,image/jpeg,image/webp,image/svg+xml,.svg", false, function (f) {
        var had = items.length; addFiles(f);
        if (items.length > had) { items.forEach(function (o) { if (o.kind === "main") o.kind = "logo"; }); items[items.length - 1].kind = "main"; renderAssets(); syncAssets(); }
        draw();
      });
      filePick(row, "Add photos", "image/png,image/jpeg,image/webp", true, function (f) {
        var had = items.length; addFiles(f);
        items.slice(had).forEach(function (o) { o.kind = "photo"; }); renderAssets(); syncAssets(); draw();
      });
      b.appendChild(row);
      if (!items.length) return;
      var ul = el("ul", "ez-added");
      items.forEach(function (it) {
        var li = el("li"); li.appendChild(el("span", "", (it.kind === "main" ? "Logo: " : it.kind === "photo" ? "Photo: " : "File: ") + it.name));
        var x = btn("linkbtn", "Remove", function () { items = items.filter(function (o) { return o !== it; }); renderAssets(); syncAssets(); draw(); });
        x.setAttribute("aria-label", "Remove " + it.name); li.appendChild(x); ul.appendChild(li);
      });
      b.appendChild(ul);
    }, shows: function () { var p = items.filter(function (i) { return i.kind === "photo"; }).length; return [has("main") ? "Logo added" : "No logo", p ? p + (p === 1 ? " photo" : " photos") : "No photos"]; } },

    { name: "Who gets your mail", title: "Who should get your mail?", draw: function (b) {
      var now = val("list"), mine = "I will upload my own list", get = "Please get a list for me", help = "Not sure yet", own = el("div", "ez-own");
      function list(v) { Array.prototype.forEach.call(form.elements.list, function (r) { r.checked = r.value === v; }); listChoice(); form.dispatchEvent(new Event("input")); own.hidden = v !== mine; }
      pick(b, "list", "Who should get your mail?", [[mine, "My customers", "I have their names and addresses."], [get, "New people", "MailMind finds people for you. The cost is in the price you see before you say yes."], [help, "I am not sure", "The MailMind team will help you choose."]], now, list);
      own.hidden = now !== mine;
      own.appendChild(el("p", "ez-eg", "Do you have the names and addresses in a spreadsheet? Add it here. You can also skip this and send it to the team later. With an account, MailMind keeps your list with this campaign until you order or delete it."));
      filePick(own, assets.list ? "Change my list" : "Add my list", ".csv,.xlsx,.xls,text/csv", false, function (f) {
        var dt = new DataTransfer(); dt.items.add(f[0]); $("listfile").files = dt.files; $("listfile").dispatchEvent(new Event("change")); setTimeout(function () { if (cur().name === "Who gets your mail") draw(); }, 400);
      });
      if (assets.list) own.appendChild(el("p", "ez-eg", "Added: " + assets.list.name + (assets.listRows ? " (" + assets.listRows + (assets.listRows === 1 ? " address)" : " addresses)") : "") + "." + (assets.listMissing ? " We could not find this in your list: " + assets.listMissing + ". That is OK. The team can help you fix it." : "")));
      else if ($("list-name").textContent) own.appendChild(el("p", "ez-eg", $("list-name").textContent.replace("CSV or Excel file", "spreadsheet file, such as Excel")));
      b.appendChild(own);
      ask(b, "area", "Which area?", { may: true, eg: "ZIP code 33432, or 5 miles from my shop" });
      ask(b, "audience", "Who are your best customers?", { may: true, long: true, eg: "families who live close to the shop" });
    }, shows: function () { return [listWords(), val("area"), val("audience")]; } },

    { name: "How much mail", title: "How much do you want to send?", why: "Not sure? Keep the one we picked. You can change it before you order.", draw: function (b) {
      var keys = ["single", "series", "full"]; if (keys.indexOf(tplKey) < 0) keys.push(tplKey);
      pick(b, "plan", "How much do you want to send?", keys.map(function (k) { return [k, planName(k), planNote(k), (TEMPLATES.filter(function (t) { return t.key === k; })[0] || {}).tag]; }), tplKey, function (k) {
        var t = TEMPLATES.filter(function (x) { return x.key === k; })[0]; if (t) applyTemplate(t);
      });
    }, shows: function () { return [planName(tplKey)]; } },

    { name: "When it arrives", title: "When should your mail arrive?", draw: function (b) {
      if (!st.when) when("soon");
      var own = el("div", "ez-own"), l = el("label", "ez-field"), d = document.createElement("input"), sp = el("p", "ez-eg"); sp.setAttribute("role", "status");
      function tell() { var s = speed(); sp.textContent = d.value ? s.text.replace("Standard timing: no rush charge.", "There is no rush charge.") : ""; }
      pick(b, "when", "When should your mail arrive?", [["soon", "In about 4 weeks", "Around " + shortDate(weekdaysOn(20)) + ". This gives time to design, print and mail with no rush charge."], ["date", "I have a date", "For example, a holiday or a sale."], ["", "I am not sure", "The MailMind team will help you pick a day."]].map(function (o) { return o[0] ? o : ["none", o[1], o[2]]; }), st.when, function (v) { when(v); own.hidden = v !== "date"; });
      own.hidden = st.when !== "date";
      l.appendChild(el("span", "ez-label", "The day it should arrive")); d.type = "date"; d.min = iso(new Date()); d.value = st.date;
      d.addEventListener("change", function () { st.date = d.value; when("date"); say(""); tell(); });
      l.appendChild(d); own.appendChild(l); own.appendChild(sp); tell(); b.appendChild(own);
    }, ok: function () {
      if (st.when !== "date") return true;
      if (!st.date) { say("Please pick a day, or tap I am not sure."); return false; }
      if (speed().key === "past") { say("That day has passed. Please pick a later day."); return false; }
      return true;
    }, shows: function () { return [form.elements.inhome.value ? "Around " + shortDate(new Date(form.elements.inhome.value + "T12:00:00")) : "Not sure. MailMind will help me pick"]; } },

    { name: "Your email", title: "What is your email?", why: "We send you a picture of your mail to check before we print it.", draw: function (b) {
      ask(b, "email", "Email address", { type: "email", auto: "email", eg: "maria@yourbusiness.com" });
    }, ok: function () { return need("email", "Please type your email address, like maria@yourbusiness.com."); }, shows: function () { return [val("email")]; } }
  ];
  var LAST = Q.length + 1; // 0 is the welcome screen, then the questions, then the check screen.

  function welcome(b) {
    b.appendChild(el("p", "ez-lead", "We ask " + Q.length + " short questions. You do not need to know anything about mail or marketing."));
    var ol = el("ol", "ez-how");
    [["You answer.", "Short answers are fine. You can skip some."], ["We design your mail.", "You pick the design you like and change anything."], ["You say yes.", "We print nothing until you see it, know the price and say yes."]].forEach(function (x) { var li = el("li"), t = el("span"); t.appendChild(el("b", "", x[0])); t.appendChild(document.createTextNode(" " + x[1])); li.appendChild(t); ol.appendChild(li); });
    b.appendChild(ol);
    if (!signedIn()) {
      var p = el("p", "ez-eg", "At the end you need an invite code from your MailMind contact. Have an account? "), a = el("a", "", "Sign in"); a.href = "account.html";
      p.appendChild(a); p.appendChild(document.createTextNode(" and you do not need a code.")); b.appendChild(p);
    }
  }
  function check(b) {
    var dl = el("div", "ez-check");
    Q.forEach(function (q, i) {
      var r = el("div", "ez-row"), t = el("div"), said = q.shows().filter(Boolean);
      t.appendChild(el("b", "", q.name)); t.appendChild(el("span", "", said.length ? said.join(". ") : "Skipped"));
      var c = btn("linkbtn", "Change", function () { st.back = true; go(i + 1); }); c.setAttribute("aria-label", "Change " + q.name);
      r.appendChild(t); r.appendChild(c); dl.appendChild(r);
    });
    b.appendChild(dl);
    var agree = el("label", "ez-agree"), tick = document.createElement("input"), full = el("details", "ez-terms");
    tick.type = "checkbox"; tick.id = "ez-ok"; tick.checked = form.elements.consent.checked;
    tick.addEventListener("change", function () { form.elements.consent.checked = tick.checked; say(""); });
    agree.appendChild(tick); agree.appendChild(el("span", "", "Yes, I agree. The pictures and lists I added are mine to use. MailMind can use an AI service (Claude) to make my mail, and can keep a copy of my answers, pictures and lists. My lists are not sent to the AI."));
    full.appendChild(el("summary", "", "Read the full version"));
    full.appendChild(el("p", "", form.elements.consent.parentNode.textContent.replace(/^\s*\*\s*/, "")));
    b.appendChild(agree); b.appendChild(full);
    if (signedIn()) b.appendChild(el("p", "ez-eg", "Signed in as " + signedIn().email + ". Your mail is saved in My account."));
    else {
      var l = el("label", "ez-field"), i = document.createElement("input"); i.type = "text"; i.id = "ez-code"; i.autocomplete = "off"; i.autocapitalize = "off"; i.spellcheck = false; i.value = form.elements.code.value;
      i.addEventListener("input", function () { form.elements.code.value = i.value; say(""); });
      l.appendChild(el("span", "ez-label", "Invite code")); l.appendChild(el("span", "ez-eg", "Your MailMind contact gives you this code.")); l.appendChild(i); b.appendChild(l);
    }
  }

  function cur() { return Q[st.at - 1] || {}; }
  function draw() {
    if (!on || started) return;
    var q = cur(), first = st.at === 0, last = st.at === LAST;
    body.innerHTML = "";
    bar.parentNode.hidden = count.hidden = first;
    count.textContent = last ? "Last step" : "Question " + st.at + " of " + Q.length;
    bar.style.width = Math.round(st.at / LAST * 100) + "%";
    var h = el("h1", "", first ? "Let's make your mail." : last ? "Is everything right?" : q.title); h.tabIndex = -1; body.appendChild(h);
    if (q.why) body.appendChild(el("p", "ez-lead", q.why));
    if (first) welcome(body); else if (last) check(body); else q.draw(body);
    var m = el("p", "ez-msg"); m.id = "ez-msg"; m.setAttribute("role", "alert"); body.appendChild(m);
    var nav = el("div", "ez-nav");
    if (!first) nav.appendChild(btn("btn ghost", "Back", function () { st.back = false; go(st.at - 1); }));
    if (q.skip && !st.back && !q.shows().some(function (x) { return x && x.indexOf("No ") !== 0; })) nav.appendChild(btn("btn ghost ez-skip", "Skip", next));
    nav.appendChild(btn("btn ez-next", first ? "Start" : last ? "Make my mail" : st.back ? "Save" : "Next", next));
    body.appendChild(nav);
  }
  function go(n) {
    st.at = Math.max(0, Math.min(LAST, n)); save(); draw();
    var h = body.querySelector("h1"); h.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function next() {
    if (bizBusy) return;
    if (st.at === LAST) { make(); return; }
    var q = cur(); if (q.ok && !q.ok()) return;
    if (st.back) { st.back = false; go(LAST); return; }
    go(st.at + 1);
  }
  function make() {
    for (var i = 0; i < Q.length; i++) if (Q[i].ok && !Q[i].ok()) { st.back = true; go(i + 1); Q[i].ok(); return; }
    if (!form.elements.consent.checked) { say("Please tick the box to say you agree."); $("ez-ok").focus(); return; }
    if (!signedIn() && !form.elements.code.value.trim()) { say("Please type your invite code, or sign in."); $("ez-code").focus(); return; }
    // Something only the six-step builder can fix, such as an unfinished upload in a customized plan.
    var bad = firstBadStep(); if (bad) { turn(false); goStep(bad, true); setTimeout(function () { checkStep(bad, true); }, 50); return; }
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    watch();
  }
  // While MailMind works, the questions step aside. They come back if it could not start.
  function watch() {
    var busy = $("go").disabled, any = results.children.length > 0;
    if (!on || (busy || any) === started) return;
    started = busy || any; box.classList.toggle("ez-busy", started);
    if (!started) { draw(); return; }
    body.innerHTML = "";
    var h = el("h1", "", "We are making your mail."); h.tabIndex = -1; body.appendChild(h);
    body.appendChild(el("p", "ez-lead", "This takes a few minutes. Please keep this page open."));
    h.focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" });
  }

  function place(yes) {
    document.body.classList.toggle("easy", yes); box.hidden = !yes;
    if (yes) $("ez-status").appendChild(statusBox); else form.querySelector("#review-part .wnav").before(statusBox);
    $("ez-back-line").hidden = yes || profileMode;
  }
  function turn(yes) {
    on = st.on = yes; save(); place(yes);
    if (yes) go(st.at); else { goStep(curStep, true); window.scrollTo({ top: 0, behavior: "instant" }); }
  }
  // New visitors start here. Anyone part-way through the six steps, or arriving from a link that fills them in, stays there.
  function wants() {
    var q = QS;
    if (/[?&]easy=1/.test(q)) return true;
    if (/[?&]easy=0/.test(q)) return false;
    if (/[?&](biz|profile|reuse|from|again)=/.test(q)) return false;
    try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) return !!s.on; } catch (e) {}
    return !val("business") && curStep === 1;
  }
  function init() {
    try { var s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) { st.at = Math.max(0, Math.min(LAST, Number(s.at) || 0)); st.when = String(s.when || ""); st.date = /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : ""; } } catch (e) {}
    box = $("easy");
    bar = $("ez-bar"); count = $("ez-count"); body = $("ez-body");
    if (wants()) {
      if (st.when) when(st.when);
      on = true; st.on = true; save(); place(true); draw();
    } else place(false);
    $("ez-all").addEventListener("click", function () { turn(false); });
    $("ez-return").addEventListener("click", function () { turn(true); });
    $("ez-help").addEventListener("click", function (e) { e.stopPropagation(); var h = $("mm-help-btn"); if (h) h.click(); });
    body.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.tagName === "INPUT" && !/checkbox|file/.test(e.target.type)) { e.preventDefault(); next(); } });
    // The Help Agent can fill in answers too: show them here as well.
    form.addEventListener("change", function (e) {
      if (!on || started) return;
      Array.prototype.forEach.call(body.querySelectorAll("[data-field]"), function (i) { if (i !== document.activeElement) i.value = form.elements[i.dataset.field].value; });
    });
    new MutationObserver(function () { if (st.at === 1 && !bizBusy && !val("business")) draw(); }).observe($("biz-cards"), { childList: true });
    new MutationObserver(function () { setTimeout(watch, 0); }).observe($("go"), { attributes: true, attributeFilter: ["disabled"] });
    new MutationObserver(function () {
      watch();
      var h = started && body.querySelector("h1"); if (!h) return;
      var t = $("options") ? "Pick the design you like." : $("deploy") ? "Your mail is ready to check." : "We are making your mail.", sub = $("options") ? "The rest of your mail will match it." : $("deploy") ? "Look at every piece below. Change what you want. Then place your order at the bottom." : "This takes a few minutes. Please keep this page open.";
      if (h.textContent !== t) { h.textContent = t; body.querySelector(".ez-lead").textContent = sub; }
    }).observe(results, { childList: true });
  }
  // Saved campaigns: where the person is in the short questions, and going back there.
  function load(s) {
    s = s || {};
    st.at = Math.max(0, Math.min(LAST, Number(s.at) || 0)); st.when = String(s.when || ""); st.date = /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? s.date : ""; st.back = false;
    on = st.on = !!s.on; save(); place(on);
    if (on && st.when) when(st.when);
    draw();
  }
  return {
    init: init,
    state: function () { return { on: on, at: st.at, when: st.when, date: st.date }; },
    load: load,
    redraw: function () { if (!body.contains(document.activeElement)) draw(); },
    on: function () { return on; },
    // Plain words here, the usual words in the six-step builder.
    word: function (easy, usual) { return on ? easy : usual; },
    // What the Help Agent is told about where the person is.
    // Kept short: the Worker cuts it off after 100 characters.
    where: function () { return on ? "Short questions, " + (started ? "after Make my mail (designs and order)" : st.at === 0 ? "welcome screen" : st.at === LAST ? "last screen: Is everything right?" : "question " + st.at + " of " + Q.length + ": " + cur().name) : ""; }
  };
})();
