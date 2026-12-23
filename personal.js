// Personalization on the Start a campaign page: three levels to pick from, advice along the way, and a check of each finished design.
// The mailing list is only read here in the browser. Nothing from it goes to the AI service.
// Loads before the page's main script and uses its form, items, assets, plan and S once init has run.
var MMPersonal = (function () {
  var LEVELS = [
    { key: "Personal", more: "their name, their town and a code of their own" },
    { key: "More personal", more: "a line written for their kind of customer, and one thing you know about them" },
    { key: "One of a kind", more: "a main photo that changes to suit each kind of customer" }
  ];
  // One extra thing the owner may know about each person: the choice, the list column, and how the example shows it.
  var DETAILS = { favorite: ["Their favorite product or service", "Favorite"], visit: ["When they last visited", "Last Visit"], area: ["Their neighborhood", "Neighborhood"], biz: ["Their business name", "Business Name"] };
  var PARTS = {
    name: { label: "Their first name", field: "First Name", add: "Greet them by «First Name» in the headline or the first line." },
    city: { label: "Their town", field: "City", add: "Mention their town, «City», in the message itself, not only in the address." },
    code: { label: "Their own code", field: "Unique Promo Code", add: "Show their own offer code, «Unique Promo Code»." },
    group: { label: "A line for their group", field: "Group Message", add: "Add «Group Message» as a sentence of its own near the top. It is a full sentence that changes with the kind of customer." },
    detail: { label: "One thing you know about them", field: "", add: "" },
    photo: { label: "A photo for their group", field: "", add: "" }
  };
  var STARTERS = [["New customers", "We would love to meet you."], ["Past customers", "It has been a while. We would love to see you again."], ["Regulars", "Thank you for coming back to us."], ["Neighbors", "We are right around the corner from you."]];
  var MAX_GROUPS = 4, MAX_PHOTOS = 6;
  var st = { detail: "", groups: [0, 1].map(starter) }, facts = null, ready = false;
  function starter(i) { return { n: STARTERS[i][0], m: STARTERS[i][1], p: "" }; }
  function $(id) { return document.getElementById(id); }
  function clean(s, n) { return String(s || "").replace(/[«»"\s]+/g, " ").trim().slice(0, n); }
  function btn(cls, text, fn) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }

  // ----- What the owner picked -----
  function level() { var i = LEVELS.map(function (l) { return l.key; }).indexOf(form.elements.personal.value); return i < 0 ? 1 : i + 1; }
  function setLevel(n) { Array.prototype.forEach.call(form.elements.personal, function (r) { r.checked = r.value === LEVELS[n - 1].key; }); draw(); }
  function parts() {
    var out = ["name", "city", "code"];
    if (level() > 1) { out.push("group"); if (st.detail) out.push("detail"); }
    if (level() > 2) out.push("photo");
    return out;
  }
  function field(part) { return part === "detail" ? DETAILS[st.detail][1] : PARTS[part].field; }
  function columns() { var c = ["First Name", "City"]; if (level() > 1) { c.push("Group"); if (st.detail) c.push(DETAILS[st.detail][1]); } return c; }
  function photos() { return items.filter(function (i) { return i.kind === "photo" && (i.made || isImg(i.file)); }).slice(0, MAX_PHOTOS); }
  function thumb(it) { if (it.photo1400 || it.made) return it.photo1400 || it.made; return it.thumbUrl || (it.thumbUrl = URL.createObjectURL(it.file)); }
  // The photo each group gets, as its place in the list of photos. Until the owner picks, groups take the photos in order.
  function photoAt(i) {
    var list = photos(), g = st.groups[i], at = -1;
    if (g.p) list.forEach(function (x, n) { if (at < 0 && x.name === g.p) at = n; });
    return at > -1 ? at : list.length ? Math.min(i, list.length - 1) : -1;
  }
  function photosDiffer() { var used = {}; return st.groups.every(function (g, i) { var p = photoAt(i); if (p < 0 || used[p]) return false; return (used[p] = true); }); }
  function save() { try { localStorage.setItem("mailmind-personal", JSON.stringify(snapshot())); } catch (e) {} }
  function snapshot() { return { level: level(), detail: st.detail, groups: st.groups.map(function (g) { return { n: g.n, m: g.m, p: g.p }; }) }; }
  function restore(s) {
    s = s && typeof s === "object" ? s : {};
    st.detail = DETAILS[s.detail] ? s.detail : "";
    var g = Array.isArray(s.groups) ? s.groups.slice(0, MAX_GROUPS).map(function (x) { x = x || {}; return { n: String(x.n || "").slice(0, 30), m: String(x.m || "").slice(0, 90), p: String(x.p || "").slice(0, 160) }; }) : [];
    st.groups = g.length > 1 ? g : [0, 1].map(starter);
    setLevel([1, 2, 3].indexOf(s.level) > -1 ? s.level : 1);
  }

  // ----- The mailing list: which columns it has, and which rows are blank -----
  function readList(text) {
    facts = null;
    var rows = MMTrack.parseCsv(text);
    if (rows.length > 1) {
      var head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
      facts = { head: head, rows: rows.slice(1).filter(function (r) { return r.join(" ").toLowerCase().indexOf("delete this row") < 0; }) };
    }
    if (ready) draw();
  }
  function clearList() { facts = null; if (ready) draw(); }
  function colAt(name) {
    if (!facts) return -1;
    var tries = { "First Name": ["first name", "first", "firstname", "full name", "name"], "Group": ["group", "customer group", "segment"] }[name] || [name.toLowerCase()];
    for (var i = 0; i < tries.length; i++) if (facts.head.indexOf(tries[i]) > -1) return facts.head.indexOf(tries[i]);
    return -1;
  }
  function cell(row, name) {
    var at = colAt(name), v = at < 0 ? "" : String(row[at] || "").trim();
    return name === "First Name" && /^(full name|name)$/.test(facts.head[at] || "") ? v.split(" ")[0] : v;
  }
  function groupOf(row) { var v = cell(row, "Group").toLowerCase(), at = -1; st.groups.forEach(function (g, i) { if (at < 0 && clean(g.n, 30).toLowerCase() === v) at = i; }); return at; }

  // ----- Advice -----
  function openList(upload) {
    goStep(3, true);
    var part = $("list-part"); part.closest("details").open = true;
    if (upload) { Array.prototype.forEach.call(form.elements.list, function (r) { r.checked = r.value.indexOf("upload") > -1; }); listChoice(); form.dispatchEvent(new Event("input")); draw(); }
    part.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function toPhotos() { goStep(2, true); $("asset-drop").scrollIntoView({ behavior: "smooth", block: "start" }); }
  function people(n) { return n + (n === 1 ? " person has" : " people have"); }
  function tips() {
    var out = [], n = level(), list = form.elements.list.value, own = list.indexOf("upload") > -1, L = LEVELS[1].key;
    function tip(text, label, fn) { out.push({ text: text, label: label, fn: fn }); }
    if (n > 1) {
      var names = st.groups.map(function (g) { return clean(g.n, 30).toLowerCase(); });
      if (names.some(function (x, i) { return !x || names.indexOf(x) !== i; })) tip("Give each group its own name, so MailMind can match it to your list.");
      if (st.groups.some(function (g) { return !clean(g.m, 90); })) tip("One of your groups has no line yet. Write a short sentence just for them.");
      if (!own) tip(list.indexOf("get a list") > -1 ? "A list MailMind finds has names and towns, but it can't say who has been to you before. Use your own list for this level, or pick " + LEVELS[0].key + "." : "This level needs your own list, because only you know who is new and who has been in before.", "Add my list", function () { openList(true); });
    }
    if (own && !assets.list) tip("Add your mailing list and MailMind will check that it has what this level needs.", "Add my list", function () { openList(true); });
    if (own && assets.list && !facts) tip("MailMind can only check a CSV file. Open your list in Excel, save it as CSV, and upload it again. CSV also gives each person their own code and web page.", "Change my list", function () { openList(true); });
    if (own && facts) {
      var gone = columns().filter(function (c) { return colAt(c) < 0; });
      if (gone.length) tip("Your list has no column for " + andList(gone) + ". Add " + (gone.length > 1 ? "them" : "it") + " and upload the list again.", "Download the list template", function () { $("list-template").click(); });
      columns().forEach(function (c) {
        if (colAt(c) < 0) return;
        var blank = facts.rows.filter(function (r) { return !cell(r, c); }).length;
        if (blank) tip(people(blank) + " nothing under " + c + ". Fill those in so nobody gets a gap in their mail.");
      });
      if (n > 1 && colAt("Group") > -1) {
        var odd = {}; facts.rows.forEach(function (r) { var v = cell(r, "Group"); if (v && groupOf(r) < 0) odd[v] = 1; });
        odd = Object.keys(odd);
        if (odd.length) tip("Your list also has " + (odd.length === 1 ? "a group" : "groups") + " called " + andList(odd.slice(0, 3)) + (odd.length > 3 ? " and more" : "") + ". Use the same group names here and in your list.");
      }
    }
    if (n > 2) {
      if (!photos().length) tip("Add a photo for each group so the picture can change. You have none yet.", "Add photos", toPhotos);
      else if (!photosDiffer()) tip("Two of your groups share a photo, so they would get the same picture. Give each group its own.", photos().length < st.groups.length ? "Add photos" : "", toPhotos);
    }
    if (n > 1 && !st.detail) tip("Add one thing you know about each person, such as their favorite. It is what makes mail feel meant for them.", "Pick one", function () { goStep(3, true); $("pers-detail").focus(); });
    if (n === 1 && (own || form.elements.goal.value === "More repeat visits")) tip((own ? "You have your own list" : "You want more repeat visits") + ", so you can go further than a name and a town. " + L + " speaks to new and past customers differently.", "Try " + L, function () { setLevel(2); });
    return out;
  }
  function tipList(list) {
    var ul = el("ul", "pers-tips");
    list.forEach(function (t) { var li = el("li"); li.appendChild(el("span", "", t.text)); if (t.label) li.appendChild(btn("linkbtn", t.label, t.fn)); ul.appendChild(li); });
    return ul;
  }
  function advice(box) {
    var list = tips(), n = parts().length;
    box.innerHTML = "";
    box.className = "pers-advice" + (list.length ? "" : " good");
    box.appendChild(el("b", "", list.length ? "To make this level work" : "You are set"));
    if (level() === 1 && list.length === 1 && /^Try/.test(list[0].label || "")) box.firstChild.textContent = "This could be more personal";
    if (list.length) box.appendChild(tipList(list)); else box.appendChild(el("p", "", "Each piece will have " + n + " personal details" + (level() === 1 ? ". This works with any list that has names and towns." : ".")));
  }

  // ----- The example: the same card for two different people -----
  function town() { var p = String(form.elements.address.value || "").split(","); var t = p.length > 2 ? clean(p[p.length - 2], 24) : ""; return /^[A-Za-z .'-]+$/.test(t) ? t : ""; }
  function samples() {
    var out = [], used = {};
    if (facts && level() > 1) st.groups.forEach(function (g, i) { var r = facts.rows.filter(function (x) { return groupOf(x) === i && cell(x, "First Name"); })[0]; if (r) { out.push(fromRow(r, i)); used[i] = 1; } });
    else if (facts) facts.rows.filter(function (x) { return cell(x, "First Name"); }).slice(0, 2).forEach(function (r) { out.push(fromRow(r, 0)); });
    if (level() > 1) st.groups.forEach(function (g, i) { if (!used[i]) out.push(made(i)); });
    else if (!out.length) out = [made(0), made(1)];
    return out.sort(function (a, b) { return a.g - b.g; });
  }
  function made(i) {
    var d = { favorite: ["your usual", "the one you love", "your favorite", "your first pick"], visit: ["June", "March", "last week", "May"], area: ["Lakeside", "Old Town", "Riverview", "Hillcrest"], biz: ["Lopez Bakery", "Carter Studio", "Patel & Co", "Kim Design"] };
    return { real: false, g: level() > 1 ? i : 0, first: ["Maria", "James", "Priya", "Daniel"][i], last: ["Lopez", "Carter", "Patel", "Kim"][i], city: town() || "Your Town", detail: st.detail ? d[st.detail][i] : "", a1: "123 Main St", a2: "", csz: (town() || "Your Town") + ", ST 00000", house: "" };
  }
  function fromRow(r, i) {
    return { real: true, g: i, first: cell(r, "First Name"), last: cell(r, "Last Name"), city: cell(r, "City"), detail: st.detail ? cell(r, DETAILS[st.detail][1]) : "", a1: cell(r, "Address Line 1"), a2: cell(r, "Address Line 2"), csz: [cell(r, "City"), [cell(r, "State"), cell(r, "ZIP")].filter(Boolean).join(" ")].filter(Boolean).join(", "), house: cell(r, "Business Name") };
  }
  var DETAIL_LINE = { favorite: ["We saved ", " for you."], visit: ["We last saw you in ", "."], area: ["Made for ", "."], biz: ["For everyone at ", "."] };
  function example(box) {
    var n = level(), offer = clean(form.elements.offer.value, 60) || "20% off your visit";
    box.innerHTML = "";
    samples().slice(0, 2).forEach(function (p, i) {
      var fig = el("figure", "pers-card"), pic = el("div", "pers-pic pic" + (n > 2 ? i : 0)), tx = el("div", "pers-tx"), at = photoAt(n > 2 ? p.g : 0);
      if (at > -1) { var im = document.createElement("img"); im.src = thumb(photos()[at]); im.alt = ""; pic.appendChild(im); }
      else pic.appendChild(el("span", "", n > 2 ? "Photo for " + (clean(st.groups[p.g].n, 30) || "this group").toLowerCase() : "Your photo"));
      if (n > 2) pic.classList.add("swap");
      function say(tag, bits) { var x = el(tag); bits.forEach(function (b) { x.appendChild(typeof b === "string" ? document.createTextNode(b) : el("mark", "", b[0])); }); tx.appendChild(x); }
      say("b", [[p.first], ", this one is for you in ", [p.city || "your town"], "."]);
      if (n > 1 && clean(st.groups[p.g].m, 90)) say("p", [[clean(st.groups[p.g].m, 90)]]);
      if (n > 1 && st.detail && p.detail) say("p", [DETAIL_LINE[st.detail][0], [p.detail], DETAIL_LINE[st.detail][1]]);
      say("p", [offer + ". Your code: ", [i ? "R4T8WN" : "K7M2QP"]]);
      fig.appendChild(el("figcaption", "", "What " + p.first + " gets" + (n > 1 && clean(st.groups[p.g].n, 30) ? " (" + clean(st.groups[p.g].n, 30).toLowerCase() + ")" : "")));
      var card = el("div", "pers-mail"); card.appendChild(pic); card.appendChild(tx); fig.appendChild(card); box.appendChild(fig);
    });
  }

  // ----- The section in step 3 -----
  function drawGroups() {
    var box = $("pers-groups"); box.innerHTML = "";
    st.groups.forEach(function (g, i) {
      var row = el("div", "pers-group"), a = el("label", "", "Group " + (i + 1)), b = el("label", "", "A line just for them"), name = document.createElement("input"), msg = document.createElement("input");
      name.type = msg.type = "text"; name.maxLength = 30; msg.maxLength = 90; name.value = g.n; msg.value = g.m; name.placeholder = "New customers"; msg.placeholder = "We would love to meet you.";
      name.addEventListener("input", function () { g.n = name.value; soft(); });
      msg.addEventListener("input", function () { g.m = msg.value; soft(); });
      a.appendChild(name); b.appendChild(msg); row.appendChild(a); row.appendChild(b);
      if (st.groups.length > 2) row.appendChild(btn("linkbtn pers-rm", "Remove", function () { st.groups.splice(i, 1); draw(); }));
      if (level() > 2 && photos().length) {
        var pick = el("div", "photo-pick"); pick.appendChild(el("span", "quick-lab", "Their photo:"));
        photos().forEach(function (it, n) {
          var on = photoAt(i) === n, p = btn("pp" + (on ? " on" : ""), "", function () { g.p = it.name; draw(); }), im = document.createElement("img");
          p.setAttribute("aria-label", "Use " + it.name + " for " + (g.n || "group " + (i + 1))); p.setAttribute("aria-pressed", on ? "true" : "false");
          im.src = thumb(it); im.alt = ""; p.appendChild(im); pick.appendChild(p);
        });
        row.appendChild(pick);
      }
      box.appendChild(row);
    });
    if (st.groups.length < MAX_GROUPS) box.appendChild(btn("btn ghost small", "Add a group", function () {
      var have = st.groups.map(function (g) { return g.n; }), next = [0, 1, 2, 3].filter(function (i) { return have.indexOf(STARTERS[i][0]) < 0; })[0];
      st.groups.push(next === undefined ? { n: "", m: "", p: "" } : starter(next)); draw();
    }));
  }
  function soft() { if (!ready) return; save(); example($("pers-example")); advice($("pers-advice")); }
  function draw() {
    if (!ready) return;
    var n = level();
    $("pers-more").hidden = n < 2;
    $("pers-list-note").textContent = n > 1 ? "Your mailing list needs a column named Group" + (st.detail ? " and one named " + DETAILS[st.detail][1] : "") + ". The list template has " + (st.detail ? "them" : "it") + "." : "";
    $("pers-detail").value = st.detail;
    if (n > 1) drawGroups();
    soft();
  }
  function init() {
    var sel = $("pers-detail");
    sel.appendChild(new Option("Nothing yet", ""));
    Object.keys(DETAILS).forEach(function (k) { sel.appendChild(new Option(DETAILS[k][0], k)); });
    sel.addEventListener("change", function () { st.detail = sel.value; draw(); });
    ready = true;
    ["personal", "list"].forEach(function (f) { Array.prototype.forEach.call(form.elements[f], function (r) { r.addEventListener("change", draw); }); });
    ["offer", "address"].forEach(function (f) { form.elements[f].addEventListener("input", soft); });
    form.elements.goal.addEventListener("change", soft);
    var was = null; try { was = JSON.parse(localStorage.getItem("mailmind-personal") || "null"); } catch (e) {}
    restore(was);
  }
  // Extra columns for the list template, with a value for its example row.
  function template() { var c = []; if (level() > 1) { c.push(["Group", clean(st.groups[0].n, 30)]); if (st.detail && st.detail !== "biz") c.push([DETAILS[st.detail][1], made(0).detail]); } return c; }

  // ----- Step 4: one line, only when the plan has print but no personal web page -----
  function stepFour(box) {
    var show = hasPrint() && !hasPurl();
    box.hidden = !show; box.innerHTML = "";
    if (!show) return;
    box.appendChild(el("span", "", "Make this plan more personal: add a web page that greets each person by name. "));
    box.appendChild(btn("linkbtn", "Add the page", function () { addTo(0, "purl"); setPath(path); }));
  }

  // ----- Step 6 -----
  function summary() { return LEVELS[level() - 1].key + ": " + parts().map(function (p) { return PARTS[p].label.toLowerCase(); }).join(", ") + "."; }
  function review(box) {
    var list = tips(); if (!list.length) return;
    var n = el("div", "pers-advice"); n.appendChild(el("b", "", "Before you generate: more personal mail")); n.appendChild(tipList(list)); box.appendChild(n);
  }
  function toSection() { goStep(3, true); $("pers").scrollIntoView({ behavior: "smooth", block: "start" }); }

  // ----- What the designer and the mailroom are told -----
  function brief() { return "Level " + level() + " of 3, " + summary() + " Mailing list columns needed: " + columns().join(", ") + "."; }
  function rules() {
    var n = level(), L = ["PERSONALIZATION, level " + n + " of 3 (" + LEVELS[n - 1].key + "). Every mail piece and email must do all of this, worked naturally into the words:"];
    parts().forEach(function (p) { if (p !== "photo") L.push("- " + wish(p)); });
    if (n > 1) L.push("Group Message is printed as is. By group: " + st.groups.map(function (g) { return clean(g.n, 30) + " = " + clean(g.m, 90); }).join("; ") + ". Everything else you write is printed the same for every group, on both sides, so it must be true for all of them: someone who has never been in and someone who comes often. Do not write a headline such as Meet your neighborhood salon or Welcome back; leave that to Group Message.");
    if (n > 2 && photoAt(0) > -1) L.push("- " + wish("photo"));
    L.push("Landing pages and confirmation pages can only fill in «First Name» and «Unique Promo Code», so use no other personal field there.");
    return L.join(NL);
  }
  function wish(p) {
    if (p === "detail") return "Use one thing the business knows about them, «" + field(p) + "» (" + DETAILS[st.detail][0].toLowerCase() + "), in a short, natural sentence of its own, not as a label and a value like Your favorite: haircut.";
    if (p === "photo") return "Use {{PHOTO_" + (photoAt(0) + 1) + "}} as the one main photo. It is swapped for another photo for each customer group, so write no words that describe what is in it.";
    return PARTS[p].add;
  }
  function order() {
    var out = ["Personalization: " + brief()];
    if (level() > 1) st.groups.forEach(function (g, i) {
      var at = photoAt(i);
      out.push("  Group " + clean(g.n, 30) + ": Group Message is " + clean(g.m, 90) + (level() > 2 && at > -1 ? " Main photo is " + photos()[at].name + (i ? " (swap it in for " + photos()[photoAt(0)].name + ")" : "") : ""));
    });
    return out;
  }

  // ----- The check on each finished design -----
  // The choices are fixed when the campaign is made, so later edits in step 3 cannot change how a finished design is judged.
  function freeze() { return { level: level(), parts: parts().filter(function (p) { return p !== "photo" || photosDiffer(); }), wishes: parts().reduce(function (m, p) { m[p] = wish(p); return m; }, {}), fields: parts().reduce(function (m, p) { m[p] = field(p); return m; }, {}), photos: st.groups.map(function (g, i) { return photoAt(i); }), lines: st.groups.map(function (g) { return clean(g.m, 90); }), names: st.groups.map(function (g) { return clean(g.n, 30); }), people: samples() }; }
  function sidesOf(id) { var m = /^((?:pc|kt)\d+)[fb]$/.exec(id); return m ? [m[1] + "f", m[1] + "b"] : /^em\d+$/.test(id) ? [id] : null; }
  function has(html, name) { return new DOMParser().parseFromString(html, "text/html").documentElement.textContent.replace(/\s+/g, " ").replace(/« | »/g, function (x) { return x.trim(); }).indexOf("«" + name + "»") > -1; }
  function missing(sides) {
    var P = S.pers, all = sides.map(function (x) { return S.html[x]; });
    return P.parts.filter(function (p) {
      if (p === "photo") return !all.some(function (h) { return withTokens(h).indexOf("{{PHOTO_" + (P.photos[0] + 1) + "}}") > -1; });
      return !all.some(function (h) { return has(h, P.fields[p]); });
    });
  }
  // The design as one person would get it.
  function fill(html, who) {
    var P = S.pers, t = withTokens(html), v = { "First Name": who.first, "Full Name": [who.first, who.last].filter(Boolean).join(" "), "City": who.city, "Group Message": P.level > 1 ? P.lines[who.g] : "", "Unique Promo Code": "K7M2QP", "Business or Household": who.house, "Address Line 1": who.a1, "Address Line 2": who.a2, "City, ST ZIP": who.csz };
    if (P.fields.detail) v[P.fields.detail] = who.detail;
    if (S.b.expires) v["Offer Expiration Date"] = S.b.expires;
    Object.keys(v).forEach(function (k) { t = t.split("«" + k + "»").join(esc(v[k] || "")).split("&laquo;" + k + "&raquo;").join(esc(v[k] || "")); });
    if (P.parts.indexOf("photo") > -1) t = t.split("{{PHOTO_" + (P.photos[0] + 1) + "}}").join("{{PHOTO_" + (P.photos[who.g] + 1) + "}}");
    return withImages(t).replace(/([;"'{\s])color\s*:\s*#e000bd/gi, "$1color:inherit");
  }
  // Adds "See it as" to a finished piece, and the advice panel to its first side. Called each time a piece is drawn.
  function piece(id, box, frame, fr, tools) {
    var sides = sidesOf(id);
    if (!S || !S.pers || !sides) return;
    if (!(S.own && S.own[id])) {
      var bar = el("div", "pers-see"), acts = [];
      bar.appendChild(el("span", "quick-lab", "See it as:"));
      [null].concat(S.pers.people).forEach(function (p) {
        var b = btn("chip", p ? p.first + (S.pers.level > 1 && S.pers.names[p.g] ? ", " + S.pers.names[p.g].toLowerCase() : "") + (p.real ? "" : " (example)") : "The design", function () {
          acts.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); x.classList.toggle("on", x === b); });
          frame.srcdoc = p ? fill(S.html[id], p) : S.html[id];
          // Changes are made to the design itself, never to one person's copy.
          Array.prototype.forEach.call(tools, function (t) { t.disabled = !!p; });
        });
        b.setAttribute("aria-pressed", p ? "false" : "true"); if (!p) b.classList.add("on");
        acts.push(b); bar.appendChild(b);
      });
      box.insertBefore(bar, fr);
    }
    check(sides);
  }
  function check(sides) {
    var host = $("piece-" + sides[0]); if (!host || !sides.every(function (x) { return S.html[x]; }) || sides.some(function (x) { return S.own && S.own[x]; })) return;
    var old = host.querySelector(".pers-check"); if (old) old.remove();
    var gone = missing(sides), n = S.pers.parts.length, what = /^em/.test(sides[0]) ? "email" : "mail piece", box = el("div", "pers-advice pers-check" + (gone.length ? "" : " good"));
    if (!gone.length) box.appendChild(el("b", "", "This " + what + " has all " + n + " personal details"));
    else {
      box.appendChild(el("b", "", "We don't think this " + what + " is personal enough yet"));
      box.appendChild(el("p", "", "It has " + (n - gone.length) + " of the " + n + " personal details you picked. We recommend adding:"));
      box.appendChild(tipList(gone.map(function (p) { return { text: PARTS[p].label }; })));
      var msg = el("p", "hint", ""), go = btn("btn small", gone.length > 1 ? "Add these for me" : "Add it for me", function () {
        go.disabled = true; msg.textContent = "Adding " + (gone.length > 1 ? "them" : "it") + " to the design. This can take a minute.";
        revise(sides[0], "Make this piece more personal. Keep the layout and everything else as it is. " + gone.map(function (p) { return S.pers.wishes[p]; }).join(" ")).catch(function (err) { go.disabled = false; msg.textContent = "That did not work: " + err.message; });
      });
      msg.setAttribute("role", "status"); box.appendChild(go); box.appendChild(msg);
    }
    host.insertBefore(box, host.children[1] || null);
  }

  return { init: init, draw: draw, readList: readList, clearList: clearList, template: template, stepFour: stepFour, summary: summary, review: review, toSection: toSection, brief: brief, rules: rules, order: order, freeze: freeze, piece: piece, snapshot: snapshot, restore: restore };
})();
