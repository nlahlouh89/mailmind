// MailMind AI Help Agent and site tour, shared by every page.
// The help agent sends the visitor's questions to the MailMind service, which answers about the site only.
(function () {
  var API = "https://mailmind.natasha-975.workers.dev/?help=1";
  var PAGE = (location.pathname.split("/").pop() || "index.html").replace(".html", "") || "index";
  var KEY = "mm_help_chat";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  // A little formatting for answers: bold, bullet lists and line breaks. Everything is escaped first.
  function fmt(t) {
    var lines = esc(t).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").split(/\n/), out = [], list = false;
    lines.forEach(function (l) {
      var m = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
      if (m) { if (!list) { out.push("<ul>"); list = true; } out.push("<li>" + m[1] + "</li>"); return; }
      if (list) { out.push("</ul>"); list = false; }
      if (l.trim()) out.push("<p>" + l + "</p>");
    });
    if (list) out.push("</ul>");
    return out.join("");
  }

  // ----- Help agent -----
  var chat = [];
  try { chat = JSON.parse(sessionStorage.getItem(KEY) || "[]") || []; } catch (e) { chat = []; }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(chat.slice(-30))); } catch (e) {} }

  var btn = el("button", "mmh-btn");
  btn.type = "button"; btn.id = "mm-help-btn";
  btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "mm-help");
  btn.innerHTML = '<span class="mmh-ic" aria-hidden="true">✦</span><span>MailMind AI Help Agent</span>';
  var panel = el("section", "mmh-panel"); panel.id = "mm-help"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "MailMind AI Help Agent");
  panel.innerHTML =
    '<div class="mmh-head"><span class="mmh-ic" aria-hidden="true">✦</span><div><b>MailMind AI Help Agent</b><span>Questions about MailMind or your campaign</span></div><button type="button" class="mmh-x" aria-label="Close the help agent">✕</button></div>' +
    '<div class="mmh-log" role="log" aria-live="polite"></div>' +
    '<div class="mmh-chips"></div>' +
    '<form class="mmh-form"><label class="mmh-sr" for="mmh-in">Ask a question</label><textarea id="mmh-in" rows="1" placeholder="Ask anything about MailMind..."></textarea><button type="submit" class="mmh-send" aria-label="Send">➤</button></form>' +
    '<p class="mmh-foot">AI answers can be wrong. Your MailMind contact confirms prices and dates.</p>';
  var log = panel.querySelector(".mmh-log"), input = panel.querySelector("textarea"), formEl = panel.querySelector("form"), chips = panel.querySelector(".mmh-chips");
  var SUGGEST = PAGE === "start" ? ["What is a deployment?", "Template or customize?", "What happens after I generate?", "Which fields are required?"] : ["What does MailMind do?", "How do I start a campaign?", "How long does printing take?", "Do I need an invite code?"];

  function bubble(role, text) {
    var b = el("div", "mmh-msg " + (role === "user" ? "me" : "ai"));
    if (role === "user") b.textContent = text; else b.innerHTML = fmt(text);
    log.appendChild(b); log.scrollTop = log.scrollHeight;
    return b;
  }
  function draw() {
    log.innerHTML = "";
    bubble("assistant", "Hi! I'm the MailMind AI Help Agent. I can explain any step, help you plan your campaign, or tell you what happens next. What can I help with?");
    chat.forEach(function (m) { bubble(m.role, m.content); });
    chips.innerHTML = "";
    if (!chat.length) SUGGEST.forEach(function (q) {
      var c = el("button", "mmh-chip", q); c.type = "button";
      c.addEventListener("click", function () { ask(q); });
      chips.appendChild(c);
    });
  }
  function stepNow() {
    var on = document.querySelector(".wstep:not([hidden]) h2");
    return on ? on.textContent.replace(/\s+/g, " ").trim() : "";
  }
  var busy = false;
  function ask(q) {
    q = String(q || "").trim();
    if (!q || busy) return;
    busy = true; chips.innerHTML = "";
    chat.push({ role: "user", content: q.slice(0, 1500) }); save();
    bubble("user", q); input.value = "";
    var wait = bubble("assistant", "Thinking..."); wait.classList.add("wait");
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: chat.slice(-12), page: PAGE, step: stepNow() }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "The help agent is not available right now."); return j.text || ""; }); })
      .then(function (t) { wait.remove(); chat.push({ role: "assistant", content: t }); save(); bubble("assistant", t); })
      .catch(function (err) { wait.remove(); chat.pop(); save(); bubble("assistant", err.message + " Please try again in a moment."); })
      .then(function () { busy = false; input.focus(); });
  }
  function open(on) {
    panel.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); btn.classList.toggle("open", on);
    if (on) { if (!log.children.length) draw(); setTimeout(function () { input.focus(); }, 50); }
  }
  btn.addEventListener("click", function () { open(panel.hidden); });
  panel.querySelector(".mmh-x").addEventListener("click", function () { open(false); btn.focus(); });
  formEl.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { open(false); btn.focus(); } });
  document.body.appendChild(panel); document.body.appendChild(btn);

  // ----- Site tour -----
  var TOURED = "mailmind-toured";
  var STEPS = [
    { sel: "#wiz", title: "Six short steps", text: "This bar shows every step and what's coming next. A green check means a step is done. Click any step to jump back to it." },
    { sel: ".wstep:not([hidden]) .reqnote", title: "Required fields", text: "Fields with a red * are required. Everything else is optional, so skip anything you don't know yet." },
    { sel: ".wstep:not([hidden]) details.more, .wstep:not([hidden]) .lead", title: "More options", text: "Extra questions hide under More options, so each step stays short. Open them only if you want to." },
    { sel: ".wstep:not([hidden]) .wnext, .wstep:not([hidden]) #go", title: "Next and Back", text: "Press Next when you're ready. It checks your required fields first. Your answers are saved on this device as you go." },
    { sel: "#mm-help-btn", title: "Help is always here", text: "Stuck or curious? Ask the MailMind AI Help Agent anything about the site or your campaign." },
    { sel: "#nav-account", title: "Save your campaigns", text: "Sign in to keep every campaign in My campaigns and skip the invite code. That's the tour. Have fun building!" }
  ];
  var tourBox = null, tourAt = 0;
  function visible(e) { return e && e.offsetParent !== null && e.getBoundingClientRect().width > 0; }
  function pick(sel) { var all = document.querySelectorAll(sel); for (var i = 0; i < all.length; i++) if (visible(all[i])) return all[i]; return null; }
  function endTour() {
    try { localStorage.setItem(TOURED, "1"); } catch (e) {}
    if (tourBox) { tourBox.remove(); tourBox = null; }
    window.removeEventListener("resize", placeTour); window.removeEventListener("scroll", placeTour);
  }
  function placeTour() {
    if (!tourBox) return;
    var s = STEPS[tourAt], t = pick(s.sel), ring = tourBox.querySelector(".mmt-ring"), card = tourBox.querySelector(".mmt-card");
    if (!t) return;
    var r = t.getBoundingClientRect(), pad = 6;
    ring.style.left = (r.left - pad) + "px"; ring.style.top = (r.top - pad) + "px"; ring.style.width = (r.width + pad * 2) + "px"; ring.style.height = (r.height + pad * 2) + "px";
    var cw = Math.min(340, window.innerWidth - 24), below = r.bottom + 14 + 190 < window.innerHeight;
    card.style.width = cw + "px";
    card.style.left = Math.max(12, Math.min(window.innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) + "px";
    card.style.top = (below ? r.bottom + 14 : Math.max(12, r.top - 14 - card.offsetHeight)) + "px";
  }
  function showTour(i) {
    var total = STEPS.length;
    while (i < total && !pick(STEPS[i].sel)) i++;
    if (i >= total) { endTour(); return; }
    tourAt = i;
    var s = STEPS[i], t = pick(s.sel);
    t.scrollIntoView({ block: "center", behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
    tourBox.querySelector(".mmt-count").textContent = "Tour " + (i + 1) + " of " + total;
    tourBox.querySelector(".mmt-title").textContent = s.title;
    tourBox.querySelector(".mmt-text").textContent = s.text;
    tourBox.querySelector(".mmt-back").disabled = i === 0;
    tourBox.querySelector(".mmt-next").textContent = i === total - 1 ? "Done" : "Next";
    setTimeout(placeTour, 30);
    tourBox.querySelector(".mmt-next").focus();
  }
  function startTour() {
    if (PAGE !== "start") { location.href = "start.html?tour=1"; return; }
    if (tourBox) return;
    open(false);
    tourBox = el("div", "mmt");
    tourBox.innerHTML = '<div class="mmt-ring" aria-hidden="true"></div><div class="mmt-card" role="dialog" aria-modal="true" aria-labelledby="mmt-title"><span class="mmt-count"></span><b class="mmt-title" id="mmt-title"></b><p class="mmt-text"></p><div class="mmt-btns"><button type="button" class="mmt-skip">Skip tour</button><span></span><button type="button" class="btn ghost small mmt-back">Back</button><button type="button" class="btn small mmt-next">Next</button></div></div>';
    document.body.appendChild(tourBox);
    tourBox.querySelector(".mmt-skip").addEventListener("click", endTour);
    tourBox.querySelector(".mmt-back").addEventListener("click", function () { var j = tourAt - 1; while (j > 0 && !pick(STEPS[j].sel)) j--; showTour(Math.max(0, j)); });
    tourBox.querySelector(".mmt-next").addEventListener("click", function () { if (tourAt >= STEPS.length - 1) endTour(); else showTour(tourAt + 1); });
    tourBox.addEventListener("keydown", function (e) { if (e.key === "Escape") endTour(); });
    window.addEventListener("resize", placeTour); window.addEventListener("scroll", placeTour, { passive: true });
    showTour(0);
  }
  window.MMTour = { start: startTour };
  // "Take a tour" in the top menu on every page.
  Array.prototype.forEach.call(document.querySelectorAll("a.tour-link"), function (a) {
    a.addEventListener("click", function (e) { if (PAGE === "start") { e.preventDefault(); startTour(); } });
  });
  // The tour opens by itself once for a signed-in customer's first visit, or when asked for with ?tour=1.
  if (PAGE === "start") {
    var asked = /[?&]tour=1/.test(location.search), seen = false, signed = false;
    try { seen = localStorage.getItem(TOURED) === "1"; signed = !!(window.MMAuth && MMAuth.get()); } catch (e) {}
    if (asked || (signed && !seen)) setTimeout(startTour, 700);
  }
})();
