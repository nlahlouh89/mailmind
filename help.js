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
    '<div class="mmh-head"><span class="mmh-ic" aria-hidden="true">✦</span><div><b>MailMind AI Help Agent</b><span>Questions about MailMind or your campaign</span></div><button type="button" class="mmh-talk" aria-pressed="false" title="Have a spoken conversation">🎙️ Talk</button><button type="button" class="mmh-x" aria-label="Close the help agent">✕</button></div>' +
    '<div class="mmh-log" role="log" aria-live="polite"></div>' +
    '<div class="mmh-voice" hidden><span class="mmh-wave" aria-hidden="true"><i></i><i></i><i></i></span><span class="mmh-vstate" aria-live="polite">Listening...</span><button type="button" class="mmh-vstop">End talk</button></div>' +
    '<div class="mmh-chips"></div>' +
    '<form class="mmh-form"><label class="mmh-sr" for="mmh-in">Ask a question</label><textarea id="mmh-in" rows="1" placeholder="Ask anything about MailMind..."></textarea><button type="button" class="mmh-mic" aria-label="Ask by voice" title="Ask by voice">🎤</button><button type="submit" class="mmh-send" aria-label="Send">➤</button></form>' +
    '<p class="mmh-foot">AI answers can be wrong. Your MailMind contact confirms prices and dates.</p>';
  var log = panel.querySelector(".mmh-log"), input = panel.querySelector("textarea"), formEl = panel.querySelector("form"), chips = panel.querySelector(".mmh-chips");
  var SUGGEST = PAGE === "start" ? ["What is a deployment?", "Template or customize?", "What happens after I generate?", "Which fields are required?"] : ["What does MailMind do?", "How do I start a campaign?", "How long does printing take?", "Do I need an invite code?"];

  function bubble(role, text) {
    var b = el("div", "mmh-msg " + (role === "user" ? "me" : "ai"));
    if (role === "user") b.textContent = text; else b.innerHTML = fmt(text);
    if (role !== "user" && TTS && text.length > 40) {
      var play = el("button", "mmh-play", "🔊"); play.type = "button"; play.title = "Read this answer aloud"; play.setAttribute("aria-label", "Read this answer aloud");
      play.addEventListener("click", function () { if (speaking) stopSpeaking(); else speak(text, false); });
      b.appendChild(play);
    }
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
    var byVoice = heard; heard = false;
    if (byVoice) setVoice("Thinking...");
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: chat.slice(-12), page: PAGE, step: stepNow(), voice: byVoice || talking }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "The help agent is not available right now."); return j.text || ""; }); })
      .then(function (t) { wait.remove(); chat.push({ role: "assistant", content: t }); save(); bubble("assistant", t); if (byVoice || talking) speak(t, talking); })
      .catch(function (err) { wait.remove(); chat.pop(); save(); var m = err.message + " Please try again in a moment."; bubble("assistant", m); if (byVoice || talking) speak(m, false); })
      .then(function () { busy = false; if (!talking) input.focus(); });
  }
  // ----- Voice: speak a question, hear the answer, or talk back and forth -----
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition, TTS = "speechSynthesis" in window;
  var rec = null, listening = false, talking = false, speaking = false, heard = false, voiceBar = panel.querySelector(".mmh-voice"), vstate = panel.querySelector(".mmh-vstate");
  var micBtn = panel.querySelector(".mmh-mic"), talkBtn = panel.querySelector(".mmh-talk");
  if (!Rec) { micBtn.hidden = true; talkBtn.hidden = true; }
  function setVoice(t, mode) {
    voiceBar.hidden = !(talking || listening);
    vstate.textContent = t;
    voiceBar.className = "mmh-voice " + (mode || (t.indexOf("Listening") === 0 ? "listen" : t.indexOf("Speaking") === 0 ? "speak" : "think"));
  }
  function pickVoice() {
    var vs = TTS ? speechSynthesis.getVoices() : [], want = /Samantha|Google US English|Aria|Jenny|Natural|Ava|Allison/i;
    return vs.filter(function (v) { return /^en(-|_)US/i.test(v.lang) && want.test(v.name); })[0] || vs.filter(function (v) { return /^en(-|_)US/i.test(v.lang); })[0] || vs.filter(function (v) { return /^en/i.test(v.lang); })[0] || null;
  }
  if (TTS) { speechSynthesis.getVoices(); if (speechSynthesis.addEventListener) speechSynthesis.addEventListener("voiceschanged", function () {}); }
  function plain(t) { return String(t).replace(/\*\*/g, "").replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "").replace(/[✦➤🔊🎙️🎤]/g, "").replace(/https?:\/\/\S+/g, "the link").replace(/\s*\n+\s*/g, ". ").replace(/\.\s*\./g, "."); }
  function stopSpeaking() { if (TTS) speechSynthesis.cancel(); speaking = false; }
  function speak(text, thenListen) {
    if (!TTS) { if (thenListen) listen(); return; }
    stopSpeaking();
    // Long text is read a sentence or two at a time, because some browsers stop reading after about 15 seconds.
    var parts = (plain(text).match(/[^.!?]+[.!?]*\s*/g) || [plain(text)]).reduce(function (a, s) { if (a.length && (a[a.length - 1] + s).length < 180) a[a.length - 1] += s; else a.push(s); return a; }, []);
    var v = pickVoice();
    speaking = true; if (talking) setVoice("Speaking... tap the mic to interrupt");
    parts.forEach(function (p, i) {
      var u = new SpeechSynthesisUtterance(p.trim()); if (v) u.voice = v; u.lang = "en-US"; u.rate = 1.02;
      if (i === parts.length - 1) u.onend = function () { speaking = false; if (thenListen && talking) setTimeout(listen, 250); };
      u.onerror = function () { speaking = false; };
      speechSynthesis.speak(u);
    });
  }
  function listen() {
    if (!Rec || listening || busy) return;
    stopSpeaking();
    rec = new Rec(); rec.lang = "en-US"; rec.interimResults = true; rec.continuous = false;
    var said = "", got = false;
    rec.onresult = function (e) {
      said = ""; for (var i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
      input.value = said; got = got || e.results[e.results.length - 1].isFinal;
    };
    rec.onerror = function (e) {
      listening = false; micBtn.classList.remove("on");
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { talking = false; talkBtn.setAttribute("aria-pressed", "false"); talkBtn.classList.remove("on"); voiceBar.hidden = true; bubble("assistant", "I can't hear you yet: your browser blocked the microphone. Allow microphone access for this site (the icon in the address bar), then tap 🎙️ Talk again."); }
    };
    rec.onend = function () {
      listening = false; micBtn.classList.remove("on");
      if (said.trim()) { heard = true; ask(said); }
      else if (talking) setVoice("I didn't catch that. Tap the mic to talk, or End talk.", "idle");
      else voiceBar.hidden = true;
    };
    try { rec.start(); listening = true; micBtn.classList.add("on"); setVoice("Listening... speak now"); } catch (err) { listening = false; }
  }
  function stopListening() { if (rec && listening) { try { rec.stop(); } catch (e) {} } }
  function setTalk(on) {
    talking = on; talkBtn.setAttribute("aria-pressed", on ? "true" : "false"); talkBtn.classList.toggle("on", on);
    talkBtn.textContent = on ? "🎙️ Talking" : "🎙️ Talk";
    if (on) { setVoice("Listening... speak now"); listen(); }
    else { stopListening(); stopSpeaking(); voiceBar.hidden = true; }
  }
  talkBtn.addEventListener("click", function () { setTalk(!talking); });
  panel.querySelector(".mmh-vstop").addEventListener("click", function () { setTalk(false); });
  micBtn.addEventListener("click", function () {
    if (speaking) { stopSpeaking(); }
    if (listening) stopListening(); else listen();
  });
  function open(on) {
    if (!on) { setTalk(false); stopSpeaking(); }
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
