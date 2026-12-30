// Keeps the campaign being worked on, so nothing is lost: answers, start date, lists, brand files, uploaded artwork and designs.
// Signed-in customers: it is saved to their account and opens on any device. Everyone else: it is saved in this browser.
// Loads before the page's main script; init runs at the end of it and uses its form, items, plan, S and helpers.
var MMDraft = (function () {
  var QS = new URLSearchParams(location.search), PTR = "mailmind-draft", DATE = "mailmind-date";
  var MAX_FILE = 24000000, OLD = 60 * 86400000;
  var LOCAL = ["brief", "plan", "own", "step", "far", "path", "tpl", "resp", "stop", "personal", "date", "biz", "draft"];
  // ptr says which saved campaign this page is working on: { id, rev, where: "account" or "device", email, dirty }.
  var ptr = {}, ready = false, off = false, halted = false, running = null, savedSig = "", seenSig = "", seenAt = 0, savedAt = 0, waitUntil = 0;
  var sent = new WeakMap(), marks = new WeakMap(), markSeq = 0, lost = [], ver = 0, last = {}, holders = {};
  function bar() { return document.getElementById("draft-bar"); }
  function writePtr() { try { localStorage.setItem(PTR, JSON.stringify(ptr)); } catch (e) {} }
  function keepDate() { try { localStorage.setItem(DATE, form.elements.inhome.value); } catch (e) {} }
  function mark(o) { if (!marks.has(o)) marks.set(o, ++markSeq); return marks.get(o); }
  function fail(status, body) { var e = new Error((body && body.error) || "Not saved."); e.status = status; e.newer = !!(body && body.newer); e.full = !!(body && body.full); return e; }

  // ----- Two places to keep a campaign, used the same way -----
  var account = {
    save: function (d) { return MMAuth.post("?my=draftsave", d).then(function (r) { if (!r.ok) throw fail(r.status, r.body); return r.body; }); },
    load: function (id) { return MMAuth.post("?my=draftget", { id: id }).then(function (r) { if (!r.ok) throw fail(r.status, r.body); return r.body; }); },
    put: function (id, blob) {
      return fetch(MMAuth.cfg.api + "?my=draftfile&id=" + id, { method: "POST", headers: MMAuth.headers("application/octet-stream"), body: blob }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) MMAuth.clear(); if (!r.ok) throw fail(r.status, j); return j.f; });
      });
    },
    part: function (id, f) {
      return fetch(MMAuth.cfg.api + "?my=draftpart", { method: "POST", headers: MMAuth.headers("application/json"), body: JSON.stringify({ id: id, f: f }) }).then(function (r) { if (!r.ok) throw fail(r.status); return r.blob(); });
    }
  };
  var db = null;
  function open() {
    return db || (db = new Promise(function (ok, no) {
      var r = indexedDB.open("mailmind", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("draft"); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { db = null; no(r.error); };
    }));
  }
  function store(how, fn) {
    return open().then(function (d) {
      return new Promise(function (ok, no) { var t = d.transaction("draft", how), q = fn(t.objectStore("draft")); t.oncomplete = function () { ok(q && q.result); }; t.onerror = t.onabort = function () { no(t.error || new Error("Not saved.")); }; });
    });
  }
  var device = {
    save: function (d) {
      return device.load().then(function (was) {
        if (was && was.rev > (d.rev || 0)) throw fail(409, { error: "This campaign was changed in another tab.", newer: true });
        var doc = { rev: Date.now(), at: Date.now(), name: d.name, offer: d.offer, type: d.type, record: d.record, stage: d.stage, setup: d.setup, files: d.files };
        return store("readwrite", function (s) {
          s.put(doc, "doc");
          ((was && was.files) || []).forEach(function (x) { if (!d.files.some(function (y) { return y.f === x.f; })) s.delete("p/" + x.f); });
        }).then(function () { return { id: d.id || "", rev: doc.rev }; });
      });
    },
    load: function () { return store("readonly", function (s) { return s.get("doc"); }); },
    put: function (id, blob) { var f = Math.random().toString(36).slice(2) + Date.now().toString(36); return store("readwrite", function (s) { s.put(blob, "p/" + f); }).then(function () { return f; }); },
    part: function (id, f) { return store("readonly", function (s) { return s.get("p/" + f); }).then(function (b) { if (!b) throw fail(404); return b; }); },
    clear: function () { return store("readwrite", function (s) { s.clear(); }).catch(function () {}); }
  };

  // ----- What there is to save -----
  function working() { return !!(S && (S.made || S.look || (S.opts && S.opts.length))); }
  function content() { return items.length > 0 || working() || ["business", "product", "offer"].some(function (k) { return String(form.elements[k].value || "").trim(); }); }
  function stage() { return !working() ? "answers" : S.deployed ? "ordered" : S.made ? "designs" : "looks"; }
  function snapshot() {
    var s = setupSnapshot();
    FIELDS.forEach(function (k) { if (k !== "timing") s.answers[k] = String(form.elements[k].value || "").slice(0, 5000); });
    s.deps = plan.deps.map(function (d) { return { gap: Number(d.gap) || 0, role: d.role, roleSet: !!d.roleSet, items: d.items.slice() }; });
    s.dropped = [];
    s.date = form.elements.inhome.value;
    s.page = { step: curStep, far: furthest, easy: MMEasy.state() };
    return s;
  }
  // Goes up by one each time any design, choice or idea changes.
  function designs() {
    if (!working()) { if (last.s) { last = {}; ver++; } return ver; }
    var flags = JSON.stringify([S.look, S.made, !!S.wrapped, S.record, S.track ? S.track.camp : "", !!S.deployed, (S.opts || []).map(function (o) { return o.look + (o.round || 0); }), S.ideas || null, (S.spots || []).length]);
    if (last.s !== S || last.flags !== flags || S.ids.some(function (id) { return last.html[id] !== S.html[id]; })) { last = { s: S, flags: flags, html: Object.assign({}, S.html) }; ver++; }
    return ver;
  }
  function pack(S) {
    var p = { v: 1, html: {}, base: Object.assign({}, S.base), pics: S.deployed ? { logo: assets.logo, photos: assets.photos.slice(0, 6) } : null };
    ["b", "campaign", "name", "spec", "ids", "lead", "own", "specs", "names", "plan", "look", "sample", "made", "record", "pers", "persOrder", "opts", "ideas", "wrapped", "edited", "deployed"].forEach(function (k) { p[k] = S[k]; });
    delete p.base.code;
    if (S.deployed && p.pers) p.pers = Object.assign({}, p.pers, { people: (p.pers.people || []).filter(function (x) { return !x.real; }) });
    p.track = S.track ? Object.assign({}, S.track) : null;
    if (p.track && S.deployed) delete p.track.csv; // The team has the list by now, so no copy stays here.
    p.spots = (S.spots || []).map(function (r) { return (S.ideas || []).indexOf(r); }).filter(function (i) { return i > -1; });
    S.ids.forEach(function (id) { if (S.html[id]) p.html[id] = withTokens(S.html[id]); });
    return new Blob([JSON.stringify(p)], { type: "application/json" });
  }
  // One stand-in object for each thing that is not a file already, replaced when that thing changes.
  function holder(name, version) { if (!holders[name] || holders[name].v !== version) holders[name] = { v: version }; return holders[name]; }
  function ownVersion() { return Object.keys(ownFiles).map(function (k) { var f = ownFiles[k]; return [k, f.name, f.w, f.h, (f.html || "").length, (f.pages || []).map(function (x) { return x.length; })].join("/"); }).join("|"); }
  function filesNow() {
    var out = [], n = designs();
    if (working()) out.push({ key: holder("designs", n), slot: "designs", name: "designs", blob: pack.bind(null, S) });
    if (S && S.deployed) return out;
    items.forEach(function (it) {
      out.push({ key: it, slot: "asset", name: it.name, kind: it.kind, type: it.file ? it.file.type : "", made: !it.file, size: it.file ? it.file.size : 0, blob: function () { return it.file || fetch(it.made).then(function (r) { return r.blob(); }); } });
    });
    [["list", assets.list], ["emails", assets.emailFile]].forEach(function (x) { if (x[1]) out.push({ key: x[1], slot: x[0], name: x[1].name, type: x[1].type, size: x[1].size, blob: function () { return x[1]; } }); });
    if (Object.keys(ownFiles).length) out.push({ key: holder("own", ownVersion()), slot: "own", name: "own", blob: function () { return new Blob([JSON.stringify(ownFiles)]); } });
    Object.keys(ownOrig).forEach(function (tok) { (ownOrig[tok] || []).forEach(function (f) { out.push({ key: f, slot: "art", kind: tok, name: f.name, type: f.type, size: f.size, blob: function () { return f; } }); }); });
    // Files that could not be opened this time stay with the campaign, unless a new one took their place.
    lost.forEach(function (x) { if (x.slot === "asset" || !out.some(function (o) { return o.slot === x.slot; })) out.push({ key: x, slot: x.slot, name: x.name, kind: x.kind, type: x.type, made: x.made, stays: x.f }); });
    return out;
  }
  function sig() { return JSON.stringify(snapshot()) + "|" + filesNow().map(function (x) { return x.slot + mark(x.key) + (x.kind || ""); }).join(); }

  // ----- Saving -----
  // Only the answers, for a campaign this page is about to leave. Its files are already saved and stay as they are.
  function head(setup) { return { name: String(form.elements.business.value || "").trim() || "Campaign", offer: String(form.elements.offer.value || "").trim(), type: campaignType(), record: S ? S.record : "", stage: stage(), setup: setup }; }
  function save() {
    if (running) return running;
    if (off || halted || !ready || !content()) return Promise.resolve(false);
    var p = ptr, on = signedIn(), B = on ? account : device, now = sig(), list = filesNow(), doc = head(snapshot()), files = [], again = [];
    if (!on) doc.setup.code = form.elements.code.value.trim();
    var had = p.where === (on ? "account" : "device");
    doc.id = p.id || ""; doc.rev = had || p.id ? p.rev || 0 : 0;
    function took(r) { p.id = r.id; p.rev = r.rev; p.where = on ? "account" : "device"; p.email = on ? on.email : ""; p.stage = doc.stage; p.record = doc.record; doc.id = r.id; doc.rev = r.rev; }
    tell("busy");
    var start = on && !doc.id && list.length ? account.save(Object.assign({}, doc, { files: [] })).then(took) : Promise.resolve();
    running = start.then(function () {
      var place = (on ? "a" : "d") + doc.id;
      return list.reduce(function (chain, x) {
        return chain.then(function () {
          var was = sent.get(x.key);
          function add(f) { sent.set(x.key, { p: place, f: f }); files.push({ f: f, slot: x.slot, name: x.name, kind: x.kind || "", type: x.type || "", made: x.made ? 1 : 0 }); }
          if (x.stays) return add(x.stays);
          if (was && was.p === place) return add(was.f);
          if (x.size > MAX_FILE) { again.push(x.name); return; }
          return Promise.resolve(x.blob()).then(function (b) { if (b.size > MAX_FILE) { again.push(x.name); return; } return B.put(doc.id, b).then(add); });
        });
      }, Promise.resolve());
    }).then(function () {
      doc.setup.again = again;
      return B.save(Object.assign({}, doc, { files: files }));
    }).then(function (r) {
      took(r); savedAt = Date.now();
      if (on) device.clear();
      if (p !== ptr) return true;
      savedSig = now; p.dirty = false; writePtr(); keepDate(); waitUntil = 0;
      tell("saved", again);
      return true;
    }).catch(function (e) {
      if (p !== ptr) return false;
      if (e.newer) { halted = true; tell("newer"); return false; }
      if (e.status === 404 && p.id) { p.id = ""; p.rev = 0; waitUntil = 0; return false; }
      waitUntil = e.status === 401 ? 0 : Date.now() + (e.full ? 60000 : 15000);
      p.dirty = true; writePtr();
      tell(e.full ? "full" : "failed", e.message);
      return false;
    }).then(function (ok) { running = null; return ok; });
    return running;
  }
  function tick(leaving) {
    if (!ready || off || halted || !content()) return;
    var now = Date.now(), s = sig();
    if (s !== seenSig) { seenSig = s; seenAt = now; }
    if (s === savedSig) return;
    if (!ptr.dirty) { ptr.dirty = true; if (ptr.done) ptr = { dirty: true }; writePtr(); }
    keepDate();
    if (running || now < waitUntil) return;
    var big = s.split("|").pop() !== savedSig.split("|").pop(), gap = big || !signedIn() ? 3000 : 60000;
    if (leaving === true || (now - savedAt > gap && (now - seenAt > 3000 || now - savedAt > 120000))) save();
  }

  // ----- The line at the top that says what is saved -----
  function link(text, href) { var a = el("a", "", text); a.href = href; return a; }
  function act(text, fn) { var b = el("button", "linkbtn", text); b.type = "button"; b.addEventListener("click", function () { fn(b); }); return b; }
  function line(kind, parts) {
    var b = bar(); b.hidden = false; b.className = ("draft-bar " + kind).trim(); b.innerHTML = "";
    b.setAttribute("role", kind === "err" || kind === "warn" ? "alert" : "none");
    parts.forEach(function (p) { if (p) b.appendChild(typeof p === "string" ? el("span", "", p) : p); });
  }
  function fresh() { return act("Start a new campaign", startOver); }
  function tell(what, more) {
    var on = signedIn();
    if (what === "busy") { var t = bar().querySelector("span"); if (t && bar().className === "draft-bar") t.textContent = "Saving..."; return; }
    if (what === "saved") {
      line("", [on ? "Saved to your account." : "Saved in this browser.", on ? link("My account", "account.html") : link("Sign in to save it to your account", "account.html"), fresh()]);
      if (more && more.length) line("warn", ["Saved, except " + more.join(", ") + ". " + (more.length === 1 ? "It is" : "They are") + " too large to keep, so add " + (more.length === 1 ? "it" : "them") + " again if you come back later.", fresh()]);
    }
    if (what === "failed") line("warn", ["Your last changes are not saved yet. We will keep trying.", act("Try now", function () { waitUntil = 0; save(); })]);
    if (what === "full") line("warn", [more, link("Open My account", "account.html")]);
    if (what === "newer") line("warn", ["This campaign was changed on another device or in another tab.", act("Open the newest one", function () { off = true; ptr.dirty = false; writePtr(); location.replace(signedIn() ? "start.html?draft=" + ptr.id : "start.html"); }), act("Keep this one as a copy", function () {
      halted = false; if (signedIn()) ptr = { dirty: true }; else ptr.rev = Date.now(); save();
    })]);
  }

  // ----- Opening a saved campaign -----
  function wipe() {
    LOCAL.forEach(function (k) { try { localStorage.removeItem("mailmind-" + k); } catch (e) {} });
    try { var z = JSON.parse(localStorage.getItem("mailmind-easy") || "null"); if (z) localStorage.setItem("mailmind-easy", JSON.stringify({ on: !!z.on })); } catch (e) {}
  }
  function blank() { off = true; wipe(); return device.clear().then(function () { location.replace("start.html"); }); }
  function startOver(b) {
    if (signedIn()) {
      b.disabled = true; b.textContent = "Saving this one first...";
      Promise.resolve(running).then(function () { return sig() === savedSig || save(); }).then(function (ok) { if (ok) return blank(); b.disabled = false; b.textContent = "Start a new campaign"; });
      return;
    }
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Yes, erase this one and start over"; return; }
    blank();
  }
  // Moves a campaign started before signing in from this browser to the account.
  function moveUp(dirty) {
    return device.load().then(function (d) {
      if (!d) return { dirty: dirty };
      line("", ["Saving your campaign to your account..."]);
      delete d.setup.code;
      var doc = { id: "", rev: 0, name: d.name, offer: d.offer, type: d.type, record: d.record, stage: d.stage, setup: d.setup }, files = [];
      return account.save(Object.assign({}, doc, { files: [] })).then(function (r) {
        doc.id = r.id; doc.rev = r.rev;
        return d.files.reduce(function (c, x) { return c.then(function () { return device.part("", x.f); }).then(function (b) { return account.put(doc.id, b); }).then(function (f) { files.push(Object.assign({}, x, { f: f })); }); }, Promise.resolve());
      }).then(function () { return account.save(Object.assign({}, doc, { files: files })); }).then(function (r) {
        return device.clear().then(function () { return { id: r.id, rev: r.rev, where: "account", email: signedIn().email, stage: doc.stage, record: doc.record || "", dirty: dirty }; });
      });
    });
  }
  // Answers changed here but never saved go to the account before this page shows another campaign.
  function park() {
    if (!signedIn() || !content()) return Promise.resolve();
    var doc = head(snapshot()), d = snapshotDate(); if (d) doc.setup.date = d;
    return (ptr.where === "device" ? moveUp(ptr.dirty) : Promise.resolve(ptr)).then(function (p) {
      if (p.done || (p.id && !p.dirty)) return;
      return account.save(Object.assign(doc, { id: p.id || "", rev: p.rev || 0, stage: p.stage || "answers", record: p.record || "" }, p.id ? {} : { files: [] })).catch(function (e) {
        if (!e.newer && e.status !== 404) throw e;
        return account.save(Object.assign(doc, { id: "", rev: 0, stage: "answers", record: "", files: [] }));
      });
    });
  }
  function snapshotDate() { try { return localStorage.getItem(DATE) || ""; } catch (e) { return ""; } }
  function give(id, f) { var dt = new DataTransfer(); dt.items.add(f); var i = document.getElementById(id); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); }
  function openFiles(B, doc) {
    var place = (B === account ? "a" : "d") + (ptr.id || ""), found = null, order = ["own", "asset", "list", "emails", "art", "designs"], bad = [];
    var list = doc.files.slice().sort(function (a, b) { return order.indexOf(a.slot) - order.indexOf(b.slot); });
    return list.reduce(function (chain, x) {
      return chain.then(function () {
        return B.part(ptr.id, x.f).then(function (blob) {
          function put(o) { sent.set(o, { p: place, f: x.f }); }
          var file = new File([blob], x.name || "file", { type: x.type || "" });
          if (x.slot === "own") return blob.text().then(function (t) { ownFiles = JSON.parse(t) || {}; Object.keys(ownFiles).forEach(function (k) { ownSeq = Math.max(ownSeq, Number(k) || 0); }); saveOwn(); put(holder("own", ownVersion())); });
          if (x.slot === "asset") {
            var it = { id: ++seq, name: x.name, kind: x.kind || guessKind(file) }; put(it);
            if (!x.made) { it.file = file; items.push(it); return; }
            return readUrl(blob).then(function (u) { it.made = u; items.push(it); });
          }
          if (x.slot === "list") { give("listfile", file); if (assets.list) put(assets.list); return; }
          if (x.slot === "emails") { give("emailfile", file); if (assets.emailFile) put(assets.emailFile); return; }
          if (x.slot === "art") { (ownOrig[x.kind] = ownOrig[x.kind] || []).push(file); put(file); return; }
          if (x.slot === "designs") return blob.text().then(function (t) { found = { p: JSON.parse(t), put: put }; });
        }).catch(function () { lost.push(x); bad.push(x.slot === "designs" ? "your designs" : x.slot === "own" ? "your uploaded pages" : x.name); });
      });
    }, Promise.resolve()).then(function () {
      renderAssets(); refresh();
      return syncAssets();
    }).then(function () {
      if (found) { openDesigns(found.p); designs(); found.put(holder("designs", ver)); }
      return bad;
    });
  }
  function openDesigns(p) {
    var code = signedIn() ? "" : form.elements.code.value.trim(), html = p.html || {};
    if (p.pics) { assets.logo = p.pics.logo; assets.photos = p.pics.photos || []; }
    S = Object.assign({}, p, { code: code, html: {}, prev: {}, saver: newSaver(code), base: Object.assign({}, p.base, { code: code }), spots: (p.spots || []).map(function (i) { return p.ideas[i]; }).filter(Boolean) });
    delete S.pics; delete S.v;
    if (S.plan) S.saver.add("Creative plan.txt", S.plan, "text/plain");
    Object.keys(html).forEach(function (id) { S.html[id] = withImages(html[id]); });
    results.innerHTML = "";
    if (!S.made && !S.look) { showOptions(S.opts); return; }
    S.spots.forEach(function (r) { var t = finishBox(r.finish); if (t && r.auto) t.dataset.idea = "1"; });
    S.ids.forEach(function (id) { if (S.html[id]) show(id); });
    if (S.deployed) return;
    var todo = S.ids.filter(function (id) { return !S.html[id]; }).length;
    if (todo) resume(todo);
    if (!todo || S.wrapped) wrapUp();
  }
  // Leaving in the middle of a build stops it, so the rest is one press away.
  function resume(todo) {
    var box = el("section", "piece"), b = el("button", "btn", MMEasy.word("Finish making my mail", "Finish my campaign"));
    box.id = "draft-resume"; b.type = "button";
    box.appendChild(el("h3", "", todo === 1 ? "1 piece still needs to be made" : todo + " pieces still need to be made"));
    box.appendChild(el("p", "hint", "The pieces already made are saved below."));
    b.addEventListener("click", function () {
      if (!signedIn() && !S.code) { S.code = S.base.code = form.elements.code.value.trim(); S.saver = newSaver(S.code); }
      buildRest();
    });
    box.appendChild(b); results.insertBefore(box, results.firstChild);
  }
  function show2(doc, dirty) {
    var s = doc.setup, page = s.page || {}, e = page.easy || {}, made = doc.stage === "looks" || doc.stage === "designs";
    if (!dirty) {
      ownFiles = {}; ownOrig = {}; saveOwn();
      applySetup(s, "", false, true); listChoice(); emailChoice();
      if (s.code) form.elements.code.value = s.code;
      furthest = Math.max(1, Math.min(6, Number(page.far) || 1));
      MMEasy.load(e);
      if (!e.on) goStep(made ? 6 : Number(page.step) || 1, true);
    }
    // In the short questions, "in about 4 weeks" counts from today until there are designs.
    if (dirty || made || !(e.on && e.when === "soon")) form.elements.inhome.value = (dirty ? snapshotDate() : s.date) || form.elements.inhome.value;
    drawSchedule();
  }
  function load(B) {
    line("", ["Opening your saved campaign..."]);
    var build = document.getElementById("build"), dirty = !!ptr.dirty, doc;
    build.inert = true;
    return B.load(ptr.id).then(function (d) {
      if (!d || (B === device && d.at < Date.now() - OLD)) { build.inert = false; if (B === device) device.clear(); ptr = {}; bar().hidden = true; return; }
      doc = d;
      if (doc.stage === "ordered") return ordered(doc);
      // Newer on the account than what this browser last saw: what was typed here is kept as its own campaign.
      if (dirty && B === account && d.rev > (ptr.rev || 0)) { var mine = ptr; ptr = { dirty: true }; dirty = false; return park().catch(function () {}).then(function () { ptr = mine; return go(); }); }
      return go();
    }).catch(function (e) {
      build.inert = false;
      // It was deleted on another device, or belongs to someone else: what is on screen starts a new one.
      if (e.status === 404) { ptr = {}; writePtr(); line("warn", ["That saved campaign was not found. It may have been deleted."]); return; }
      off = true;
      if (e.status === 401) { showSession(); line("warn", ["Please sign in again to open your saved campaign.", link("Sign in", "account.html")]); return; }
      line("err", ["Your saved campaign could not be opened. Please check your connection.", act("Try again", function () { location.reload(); })]);
    });
    function go() {
      ptr.rev = doc.rev; ptr.where = B === account ? "account" : "device"; ptr.email = B === account ? signedIn().email : ""; ptr.stage = doc.stage; ptr.record = doc.record || "";
      show2(doc, dirty); ptr.dirty = dirty; writePtr();
      build.inert = false;
      if (doc.files.length) line("", ["Opening your files" + (doc.stage === "answers" ? "..." : " and designs...")]);
      return openFiles(B, doc).then(function (bad) {
        MMEasy.redraw(); if (curStep === 6) drawReview();
        var again = (doc.setup.again || []).concat(bad), has = [];
        has.push("your answers"); if (doc.setup.date) has.push(MMEasy.word("the day your mail should arrive", "your start date"));
        if (items.length) has.push("your pictures"); if (assets.list || assets.emailFile) has.push("your list"); if (working()) has.push("your designs");
        line(again.length ? "warn" : "back", [el("b", "", "Welcome back."), "We kept " + (has.length > 1 ? has.slice(0, -1).join(", ") + " and " : "") + has[has.length - 1] + "." + (again.length ? " Please add " + (again.length > 1 ? "these" : "this") + " again: " + again.join(", ") + "." : ""), working() ? act("Go to my designs", function () { results.scrollIntoView({ behavior: "smooth" }); }) : null, fresh()]);
      });
    }
  }
  // A campaign that was ordered: its designs, to look at only.
  function ordered(doc) {
    off = true;
    document.getElementById("build").inert = false; document.body.classList.add("draft-ordered");
    return openFiles(account, doc).then(function (bad) {
      line("back", [el("b", "", "Ordered."), bad.length ? "These designs could not be opened. Reload the page to try again." : "These are the designs you sent to the MailMind team. To change them, answer your print proof or talk to your MailMind contact.", link("Back to My account", "account.html")]);
    });
  }

  function init() {
    if (profileMode) { off = true; return; }
    try { ptr = JSON.parse(localStorage.getItem(PTR) || "null") || {}; } catch (e) { ptr = {}; }
    if (ptr.ordered) ptr = { done: true };
    var on = signedIn(), want = /^[a-f0-9]{16}$/.test(QS.get("draft") || "") ? QS.get("draft") : "";
    if (on && ptr.email && ptr.email !== on.email) ptr = { done: true };
    var first;
    if (want && !on) { off = true; line("warn", ["Please sign in to open your saved campaign.", link("Sign in", "account.html")]); return; }
    if (QS.get("draft") || QS.get("new")) history.replaceState(null, "", location.pathname);
    if (QS.get("new") && on) {
      line("", ["Getting a new campaign ready..."]); document.getElementById("build").inert = true;
      park().then(blank).catch(function () {
        document.getElementById("build").inert = false; off = true;
        line("err", ["Your unfinished campaign could not be saved, so it is still here.", act("Try again", function () { location.replace("start.html?new=1"); }), act("Erase it and start new", blank)]);
      });
      return;
    }
    if (on && (QS.get("biz") || QS.get("from"))) { park().catch(function () {}); ptr = {}; first = Promise.resolve(); }
    else if (want && want !== ptr.id) first = park().then(function () { ptr = { id: want }; return load(account); }, function () { off = true; line("err", ["The campaign you were working on could not be saved, so the other one was not opened.", act("Try again", function () { location.replace("start.html?draft=" + want); })]); });
    else if (on && ptr.where === "device") first = moveUp(ptr.dirty).then(function (p) { ptr = p; writePtr(); if (ptr.id) return load(account); bar().hidden = true; }, function () { return load(device); });
    else if (on && ptr.id) first = load(account);
    else if (!on && ptr.where === "device") first = load(device);
    else {
      if (ptr.id) { ptr = {}; line("warn", ["Sign in to open the campaign saved in your account.", link("Sign in", "account.html")]); }
      first = Promise.resolve();
    }
    first.catch(function () { off = true; line("err", ["Your saved campaign could not be opened.", act("Try again", function () { location.reload(); })]); }).then(function () {
      ready = true; if (off) return;
      seenSig = sig(); seenAt = Date.now(); savedAt = Date.now() - 20000;
      if (!ptr.dirty) savedSig = seenSig;
    });
    setInterval(tick, 1500);
    document.addEventListener("visibilitychange", function () { if (document.hidden) tick(true); });
    window.addEventListener("pagehide", function () { tick(true); });
  }
  return {
    init: init,
    // Still opening a saved campaign, so its files may not all be here yet.
    busy: function () { return !ready && !off; },
    // Everything on the page is saved, so leaving loses nothing.
    safe: function () { return ready && !off && !halted && sig() === savedSig; },
    // Making new designs when there are finished ones: those stay saved as their own campaign.
    fork: function () { if (S && S.made && ready) { if (signedIn() || S.deployed) ptr = {}; off = halted = false; } },
    // The order was sent: keep the designs on the account and let go of the lists and files.
    ordered: function () {
      ptr.ordered = true; writePtr(); try { localStorage.removeItem(DATE); } catch (e) {}
      if (!signedIn()) { off = true; device.clear(); bar().hidden = true; return; }
      var tries = 0;
      (function go() {
        Promise.resolve(running).then(function () { return save(); }).then(function (ok) {
          if (!ok && ++tries < 4) { setTimeout(go, 4000); return; }
          off = true; if (ok) line("", ["Your designs are saved in", link("My account", "account.html")]); else bar().hidden = true;
        });
      })();
    }
  };
})();
