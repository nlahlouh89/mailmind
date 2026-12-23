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

  // Line icons in the brand style: 2 px stroke, round ends, no fill.
  function icon(d) { return '<svg class="mmh-svg" style="vertical-align:-2px" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var MIC = icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
  var SPEAKER = icon('<path d="M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6"/>');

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
    '<div class="mmh-head"><span class="mmh-ic" aria-hidden="true">✦</span><div><b>MailMind AI Help Agent</b><span>Questions about MailMind or your campaign</span></div><button type="button" class="mmh-talk" aria-pressed="false" title="Have a spoken conversation">' + MIC + ' Talk</button><button type="button" class="mmh-x" aria-label="Close the help agent">✕</button></div>' +
    '<div class="mmh-log" role="log" aria-live="polite"></div>' +
    '<div class="mmh-voice" hidden><span class="mmh-wave" aria-hidden="true"><i></i><i></i><i></i></span><span class="mmh-vstate" aria-live="polite">Listening...</span><button type="button" class="mmh-vstop">End talk</button></div>' +
    '<div class="mmh-chips"></div>' +
    '<form class="mmh-form"><label class="mmh-sr" for="mmh-in">Ask a question</label><textarea id="mmh-in" rows="1" placeholder="Ask anything about MailMind..."></textarea><button type="button" class="mmh-mic" aria-label="Ask by voice" title="Ask by voice">' + MIC + '</button><button type="submit" class="mmh-send" aria-label="Send">➤</button></form>' +
    '<p class="mmh-foot">AI answers can be wrong. Your MailMind contact confirms prices and dates.</p>';
  var log = panel.querySelector(".mmh-log"), input = panel.querySelector("textarea"), formEl = panel.querySelector("form"), chips = panel.querySelector(".mmh-chips");
  var SUGGEST = PAGE === "start" ? ["Fill in the form with me", "What is a deployment?", "Template or customize?", "What happens after I generate?", "Which fields are required?"] : ["What does MailMind do?", "How do I start a campaign?", "How long does printing take?", "Do I need an invite code?"];

  // ----- Filling in the Start a campaign form from the conversation -----
  var F = document.getElementById("f");
  var FILLABLE = ["business", "type", "email", "phone", "website", "address", "colors", "product", "offer", "expires", "cta", "audience", "area", "repeat", "reasons", "tone", "goal", "tracking", "quantity", "budget", "list", "emaillist", "mode", "otherformat", "kitother", "inhome", "stoprule", "respdir", "respdetail"];
  function fieldEls(name) { return F ? Array.prototype.filter.call(F.querySelectorAll("[name='" + name + "']"), function (x) { return x.type !== "hidden"; }) : []; }
  function stepOf(e) { var s = e && e.closest(".wstep"); return s ? Number(s.getAttribute("data-step")) || 0 : 0; }
  var NICE = { mode: "Kind of campaign", stoprule: "When someone responds", respdir: "Responder track direction", list: "Mailing list", emaillist: "Email list", inhome: "Start date (day 0)", respdetail: "Responder track details" };
  function labelOf(e) {
    if (NICE[e.name]) return NICE[e.name];
    var lab = e.closest("label"), t = "";
    if (e.type === "radio") { var box = e.closest(".choices, .resp-dirs, fieldset, .grid, section"), h = box && box.previousElementSibling; t = (e.getAttribute("aria-label") || (h && /H\d|LEGEND|P/.test(h.tagName) ? h.textContent : "") || e.name); }
    else if (lab) { var c = lab.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll("input,select,textarea,option,small,.req"), function (x) { x.remove(); }); t = c.textContent; }
    return (t || e.getAttribute("aria-label") || e.name).replace(/\s+/g, " ").replace(/^\s*\d+\s+/, "").replace(/[*:]\s*$/, "").trim().slice(0, 80);
  }
  function choicesOf(els) {
    var e = els[0];
    if (e.tagName === "SELECT") return Array.prototype.map.call(e.options, function (o) { return o.value; });
    if (e.type === "radio") return els.map(function (r) { var b = r.parentNode.querySelector("b"); return r.value + (b ? " (" + b.textContent.trim() + ")" : ""); });
    return null;
  }
  function valueOf(els) { var e = els[0]; if (e.type === "radio") { var on = els.filter(function (r) { return r.checked; })[0]; return on ? on.value : ""; } return e.value; }
  // What the agent may fill: each field's name, label, kind, choices, its step, and whether it is filled (never its value).
  function formFields() {
    if (!F) return null;
    var out = [];
    FILLABLE.forEach(function (n) {
      var els = fieldEls(n); if (!els.length) return;
      var e = els[0], ch = choicesOf(els), f = { name: n, label: labelOf(e), kind: e.tagName === "SELECT" || e.type === "radio" ? "choice" : e.type === "date" ? "date YYYY-MM-DD" : e.tagName === "TEXTAREA" ? "text, a few sentences" : "text", step: stepOf(e), required: !!e.required, filled: !!String(valueOf(els)).trim() };
      if (ch) f.options = ch.slice(0, 8);
      if (e.type === "radio" || e.tagName === "SELECT") f.filled = true;
      out.push(f);
    });
    return out;
  }
  function setField(name, val) {
    var els = fieldEls(name); if (!els.length || FILLABLE.indexOf(name) < 0) return null;
    val = String(val == null ? "" : val).trim().slice(0, 600);
    var e = els[0], before = valueOf(els), key = val.toLowerCase();
    if (e.type === "radio") {
      var hit = els.filter(function (r) { var b = r.parentNode.querySelector("b"); return r.value.toLowerCase() === key || (b && b.textContent.trim().toLowerCase() === key) || key.indexOf(r.value.toLowerCase()) === 0; })[0];
      if (!hit) return null;
      hit.checked = true; hit.dispatchEvent(new Event("change", { bubbles: true })); hit.dispatchEvent(new Event("input", { bubbles: true }));
      var hb2 = hit.parentNode.querySelector("b");
      return { name: name, before: before, after: hit.value, shown: hb2 ? hb2.textContent.trim() : hit.value, el: hit };
    }
    if (e.tagName === "SELECT") {
      var opt = Array.prototype.filter.call(e.options, function (o) { return o.value.toLowerCase() === key || o.textContent.trim().toLowerCase() === key; })[0];
      if (!opt) return null; val = opt.value;
    }
    if (e.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
    if (e.type === "email" && val && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val)) return null;
    e.value = val; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));
    return { name: name, before: before, after: val, el: e };
  }
  function restore(c) {
    var els = fieldEls(c.name); if (!els.length) return;
    if (els[0].type === "radio") { els.forEach(function (r) { r.checked = r.value === c.before; }); var on = els.filter(function (r) { return r.checked; })[0] || els[0]; on.dispatchEvent(new Event("change", { bubbles: true })); on.dispatchEvent(new Event("input", { bubbles: true })); return; }
    els[0].value = c.before; els[0].dispatchEvent(new Event("input", { bubbles: true })); els[0].dispatchEvent(new Event("change", { bubbles: true }));
  }
  function applyFill(obj) {
    if (!F || !obj || typeof obj !== "object") return;
    var done = [];
    Object.keys(obj).slice(0, 20).forEach(function (k) { var c = setField(k, obj[k]); if (c && c.before !== c.after) done.push(c); });
    if (!done.length) return;
    done.forEach(function (c) { var t = c.el.closest("label") || c.el; t.classList.add("mmh-filled"); setTimeout(function () { t.classList.remove("mmh-filled"); }, 2600); });
    var note = el("div", "mmh-fillnote"), steps = {};
    note.appendChild(el("b", "", "✅ Filled in for you"));
    var ul = el("ul");
    done.forEach(function (c) { steps[stepOf(c.el)] = 1; var li = el("li"); li.appendChild(el("span", "", labelOf(c.el) + ": ")); var sh = c.shown || c.after; li.appendChild(el("i", "", sh.length > 70 ? sh.slice(0, 70) + "..." : sh)); ul.appendChild(li); });
    note.appendChild(ul);
    var acts = el("div", "mmh-fillacts"), undo = el("button", "", "Undo"); undo.type = "button";
    undo.addEventListener("click", function () { done.forEach(restore); note.classList.add("undone"); note.querySelector("b").textContent = "↩ Undone"; acts.remove(); });
    acts.appendChild(undo);
    var here = Number((document.querySelector(".wstep:not([hidden])") || {}).getAttribute ? document.querySelector(".wstep:not([hidden])").getAttribute("data-step") : 0);
    Object.keys(steps).map(Number).filter(function (n) { return n && n !== here && !(window.MMEasy && MMEasy.on()); }).forEach(function (n) {
      var go = el("button", "", "Show step " + n); go.type = "button";
      go.addEventListener("click", function () { var b = document.querySelector("#wiz [data-go='" + n + "']"); if (b) b.click(); });
      acts.appendChild(go);
    });
    note.appendChild(acts);
    log.appendChild(note); log.scrollTop = log.scrollHeight;
  }
  // Answers may end with <fill>{...}</fill>: the fields to fill. It is taken out before the answer is shown or read aloud.
  function takeFill(t) {
    var m = /<fill>([\s\S]*?)<\/fill>/i.exec(t || ""), obj = null;
    if (m) { try { obj = JSON.parse(m[1]); } catch (e) { obj = null; } }
    return { text: String(t || "").replace(/<fill>[\s\S]*?(<\/fill>|$)/gi, "").trim(), fill: obj };
  }
  function bubble(role, text) {
    var b = el("div", "mmh-msg " + (role === "user" ? "me" : "ai"));
    if (role === "user") b.textContent = text; else b.innerHTML = fmt(text);
    if (role !== "user" && TTS && text.length > 40) {
      var play = el("button", "mmh-play"); play.innerHTML = SPEAKER; play.type = "button"; play.title = "Read this answer aloud"; play.setAttribute("aria-label", "Read this answer aloud");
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
    if (window.MMEasy && MMEasy.on()) return MMEasy.where();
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
    fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: chat.slice(-12), page: PAGE, step: stepNow(), voice: byVoice || talking, form: formFields() }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "The help agent is not available right now."); return j.text || ""; }); })
      .then(function (raw) { var got = takeFill(raw), t = got.text || "Done."; wait.remove(); chat.push({ role: "assistant", content: t }); save(); bubble("assistant", t); applyFill(got.fill); if (byVoice || talking) speak(t, talking); })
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
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { talking = false; talkBtn.setAttribute("aria-pressed", "false"); talkBtn.classList.remove("on"); voiceBar.hidden = true; bubble("assistant", "I can't hear you yet: your browser blocked the microphone. Allow microphone access for this site (the icon in the address bar), then tap Talk again."); }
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
    talkBtn.innerHTML = MIC + (on ? " Talking" : " Talk");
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
  // One ordered walk through the whole site: the pages, then building a campaign step by step, then the account.
  // It moves from page to page by itself and remembers its place in this tab.
  var TOURED = "mailmind-toured", AT = "mm_tour_at";
  var SIGNED_OUT = "You see this part after you sign in. ";
  var STEPS = [
    // 1. The pages
    { page: "index", part: "The pages", sel: null, title: "Welcome to MailMind", text: "This tour goes in order: first the pages, then building a campaign step by step, then what your account can do. Press Next to move on, Back to go back, or Skip tour to stop." },
    { page: "index", part: "The pages", sel: "header.nav .menu, .mnav-btn", title: "The menu", text: "Every page is one click away up here. On a phone, tap Menu to see them. The tour will take you through them in this order." },
    { page: "index", part: "The pages", sel: "figure.info h3", title: "Home: the short version", text: "The home page shows how a campaign moves, in five steps, and which steps are yours. Below it are doors to each page." },
    { page: "what-we-do", part: "The pages", sel: ".page-head h1", title: "What we do", text: "This page shows what you get: a targeting plan, the words, the designs, follow-up emails, a web page and tracking." },
    { page: "what-we-do", part: "The pages", sel: "figure.info h3", title: "What's in a campaign", text: "Scroll this page to see what a full campaign includes, a labelled sample mail piece, and the mail formats, papers and finishes you can pick." },
    { page: "why-it-matters", part: "The pages", sel: ".versus", title: "Why it matters", text: "The old way and the MailMind way, side by side. Further down: one flyer against a planned campaign, and what tracking lets you see." },
    { page: "how-it-works", part: "The pages", sel: ".page-head h1", title: "How it works", text: "The whole journey from your first answer to mail in mailboxes, how long each part takes, and how a response gets counted." },
    // 2. Building a campaign
    { page: "start", part: "Build a campaign", sel: "#wiz", title: "Six steps, one at a time", text: "This is where you build a campaign. The bar shows all six steps. A green check means a step is done, and you can click a finished step to go back to it. Your answers are saved on this device as you go." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="1"]', title: "Step 1: Your business", text: "Your name, address, phone, website and email. These go on every piece so people can reach you. If you are signed in and saved a business, pick it and this step fills itself in." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="2"]', title: "Step 2: Your brand", text: "One upload box for everything: logos, photos, brand guide and fonts. Drop them all in together. Nothing here is required. No logo yet? You can make a starter logo on this step." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="3"]', title: "Step 3: Your offer", text: "What you are promoting and the deal, such as 20% off a first visit. Short answers are fine. This is what the mail piece asks people to do, so one clear offer works best." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="4"]', title: "Step 4: Your campaign", text: "Pick one of five ready-made plans. The most popular one is already picked, so you can just press Next. To change the mailings, emails, dates, size, paper or finishes, open Customize." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="5"]', title: "Step 5: Your timing", text: "The in-home date is the day your first piece should land in mailboxes. It is not the day it ships. Everything is planned backward from that date, and a sooner date can add a rush charge, which the page shows you." },
    { page: "start", part: "Build a campaign", sel: '#wiz [data-go="6"]', title: "Step 6: Review and generate", text: "Check your answers, tick the permission box and press Generate. Signed in? You do not need an invite code. Nothing prints at this point. You get designs to look at first." },
    { page: "start", part: "Build a campaign", sel: ".wstep:not([hidden]) .reqnote", title: "Required fields", text: "A red * means a field is required. Everything else is optional, so skip anything you do not know yet." },
    { page: "start", part: "Build a campaign", sel: ".wstep:not([hidden]) .wnext, .wstep:not([hidden]) #go", title: "Next and Back", text: "Next checks the required fields and moves you on. Back never loses your answers." },
    { page: "start", part: "Build a campaign", sel: null, title: "After you press Generate", text: "MailMind makes three design looks. Pick one and the rest of the campaign is made to match. You can then edit any piece, see finishing ideas, and press Deploy to send it to the MailMind team. You approve a print proof before anything prints." },
    { page: "start", part: "Build a campaign", sel: "#mm-help-btn, .mnav-btn", title: "Help is always here", text: "Stuck on any step? Ask the MailMind AI Help Agent. On a phone, it is in the menu. It can answer questions about the site and your campaign." },
    // 3. Your account
    { page: "account", part: "Your account", tab: "dash", sel: "#tabs:not([hidden]), #v-signin:not([hidden]) #f-signin", title: "Your account", text: "Sign in with your email to open My account. Every campaign is saved here and you skip the invite code. The menu at the top has four parts: Dashboard, Campaign history, Company profiles, and Account and help." },
    { page: "account", part: "Your account", tab: "dash", sel: "#v-home:not([hidden]) #camp-detail:not([hidden]) .mm-statstrip, #v-home:not([hidden]) #dash:not([hidden]) #k-tiles, #v-home:not([hidden]) #sample-offer:not([hidden])", title: "Dashboard", text: "Live numbers for the campaign you picked: response rate, how many people responded, visits, who came back and who tapped to call. Below are its mail route and charts. No results yet? Press Show a sample dashboard to see how it looks.", off: true },
    { page: "account", part: "Your account", tab: "dash", sel: "#v-home:not([hidden]) #camp-list", title: "Your campaigns", text: "Every campaign, running ones first. Pick one to see its numbers, its schedule, any print proof waiting for your OK, and a link to its results.", off: true },
    { page: "account", part: "Your account", tab: "hist", sel: "#v-home:not([hidden]) #l-hist", title: "Campaign history", text: "Every campaign you have run, newest first, with its results. Finished campaigns stay here so you can look back at what worked.", off: true },
    { page: "account", part: "Your account", tab: "hist", sel: "#v-home:not([hidden]) #hist-how", title: "Reuse a past campaign", text: "Use as a starting point opens the builder with the same answers filled in, so you change only what you want. Run it again keeps everything and takes you straight to picking new dates.", off: true },
    { page: "account", part: "Your account", tab: "biz", sel: "#v-home:not([hidden]) #d-biz", title: "Company profiles", text: "Save each business once, with its info and brand files. Start a campaign from a profile and steps 1 and 2 are filled in for you. You can keep up to 5.", off: true },
    { page: "account", part: "Your account", sel: null, title: "That's the tour", text: "You can take it again any time from Take a tour in the menu, or from Account and help. Ready? Start a campaign from the button at the top of any page." }
  ];
  var FILES = { index: "index.html", "what-we-do": "what-we-do.html", "why-it-matters": "why-it-matters.html", "how-it-works": "how-it-works.html", start: "start.html", account: "account.html" };
  var tourBox = null, tourAt = 0;
  function visible(e) { return e && e.offsetParent !== null && e.getBoundingClientRect().width > 0; }
  function pick(sel) { if (!sel) return null; var all = document.querySelectorAll(sel); for (var i = 0; i < all.length; i++) if (visible(all[i])) return all[i]; return null; }
  function remember(i) { try { if (i === null) sessionStorage.removeItem(AT); else sessionStorage.setItem(AT, String(i)); } catch (e) {} }
  function remembered() { try { var v = sessionStorage.getItem(AT); return v === null ? -1 : Number(v); } catch (e) { return -1; } }
  function tourStyles() {
    if (document.getElementById("mmt-style")) return;
    var st = document.createElement("style"); st.id = "mmt-style";
    st.textContent = ".mmt{position:fixed;inset:0;z-index:2147483000;pointer-events:none}" +
      ".mmt-ring{position:fixed;border-radius:14px;box-shadow:0 0 0 4px #f49d0c,0 0 0 9999px rgba(13,23,48,.55);transition:all .25s ease;pointer-events:none}" +
      ".mmt-ring.none{left:50%!important;top:50%!important;width:0!important;height:0!important;box-shadow:0 0 0 9999px rgba(13,23,48,.55)}" +
      ".mmt-card{position:fixed;pointer-events:auto;background:#fff;border-radius:14px;padding:16px 18px;box-shadow:0 16px 44px rgba(0,0,0,.3);display:grid;gap:6px;font-family:Hind,Arial,sans-serif;max-height:calc(100vh - 24px);overflow:auto}" +
      ".mmt-count{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#55607d}" +
      ".mmt-title{color:#162856;font-size:18px}.mmt-text{margin:0;font-size:15px;line-height:1.5;color:#1c1b2e}" +
      ".mmt-bar{height:6px;border-radius:3px;background:#dce2ee;overflow:hidden;margin:2px 0 4px}.mmt-bar i{display:block;height:100%;background:#162856;border-radius:3px}" +
      ".mmt-btns{display:flex;align-items:center;gap:8px;margin-top:8px}.mmt-btns span{flex:1}" +
      ".mmt-btns button{font:600 14px Hind,Arial,sans-serif;border-radius:8px;padding:9px 14px;cursor:pointer;border:2px solid #162856;min-height:40px}" +
      ".mmt-next{background:#162856;color:#fff}.mmt-back{background:#fff;color:#162856}.mmt-back:disabled{opacity:.4;cursor:default}" +
      ".mmt-btns .mmt-skip{border:0;background:none;color:#55607d;font-size:13px;text-decoration:underline;padding:0;min-height:0}" +
      ".mmt-btns button:focus-visible{outline:3px solid #f49d0c;outline-offset:2px}" +
      "@media (prefers-reduced-motion: reduce){.mmt-ring{transition:none}}";
    document.head.appendChild(st);
  }
  function endTour() {
    try { localStorage.setItem(TOURED, "1"); } catch (e) {}
    remember(null);
    if (tourBox) { tourBox.remove(); tourBox = null; }
    if (window.MMEasy) MMEasy.tour(false);
    window.removeEventListener("resize", placeTour); window.removeEventListener("scroll", placeTour);
  }
  function placeTour() {
    if (!tourBox) return;
    var s = STEPS[tourAt], t = pick(s.sel), ring = tourBox.querySelector(".mmt-ring"), card = tourBox.querySelector(".mmt-card");
    var cw = Math.min(360, window.innerWidth - 24);
    card.style.width = cw + "px";
    if (!t) {
      // Nothing to point at on this page right now: show the card in the middle.
      ring.className = "mmt-ring none";
      card.style.left = Math.max(12, (window.innerWidth - cw) / 2) + "px";
      card.style.top = Math.max(12, (window.innerHeight - card.offsetHeight) / 2) + "px";
      return;
    }
    ring.className = "mmt-ring";
    var r = t.getBoundingClientRect(), pad = 6;
    var top = Math.max(4, r.top - pad), bottom = Math.min(window.innerHeight - 4, r.bottom + pad);
    ring.style.left = Math.max(4, r.left - pad) + "px"; ring.style.top = top + "px";
    ring.style.width = (Math.min(window.innerWidth - 4, r.right + pad) - Math.max(4, r.left - pad)) + "px"; ring.style.height = Math.max(0, bottom - top) + "px";
    var h = card.offsetHeight, below = bottom + 14 + h < window.innerHeight, above = top - 14 - h > 0;
    card.style.left = Math.max(12, Math.min(window.innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) + "px";
    card.style.top = (below ? bottom + 14 : above ? top - 14 - h : Math.max(12, window.innerHeight - h - 12)) + "px";
  }
  function showTour(i) {
    var total = STEPS.length;
    if (i < 0) i = 0;
    if (i >= total) { endTour(); return; }
    var s = STEPS[i];
    // The next stop is on another page: remember the place and go there.
    if (s.page !== PAGE) { remember(i); location.href = FILES[s.page]; return; }
    tourAt = i; remember(i);
    // On the account page, open the section this step talks about.
    if (s.tab && window.MMAccountTab) { try { window.MMAccountTab(s.tab); } catch (e) {} }
    var t = pick(s.sel);
    if (t) t.scrollIntoView({ block: "center", behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
    tourBox.querySelector(".mmt-count").textContent = s.part + " \u00b7 " + (i + 1) + " of " + total;
    tourBox.querySelector(".mmt-bar i").style.width = Math.round((i + 1) / total * 100) + "%";
    tourBox.querySelector(".mmt-title").textContent = s.title;
    tourBox.querySelector(".mmt-text").textContent = (!t && s.off ? SIGNED_OUT : "") + s.text;
    tourBox.querySelector(".mmt-back").disabled = i === 0;
    tourBox.querySelector(".mmt-next").textContent = i === total - 1 ? "Done" : "Next";
    placeTour(); setTimeout(placeTour, 60); setTimeout(placeTour, 400);
    tourBox.querySelector(".mmt-next").focus();
  }
  function startTour(from) {
    var i = typeof from === "number" ? from : 0;
    if (STEPS[i].page !== PAGE) { remember(i); location.href = FILES[STEPS[i].page]; return; }
    if (window.MMEasy) MMEasy.tour(true);
    if (!tourBox) {
      open(false);
      tourStyles();
      tourBox = el("div", "mmt");
      tourBox.innerHTML = '<div class="mmt-ring" aria-hidden="true"></div><div class="mmt-card" role="dialog" aria-modal="true" aria-labelledby="mmt-title"><span class="mmt-count"></span><div class="mmt-bar" aria-hidden="true"><i></i></div><b class="mmt-title" id="mmt-title"></b><p class="mmt-text" aria-live="polite"></p><div class="mmt-btns"><button type="button" class="mmt-skip">Skip tour</button><span></span><button type="button" class="mmt-back">Back</button><button type="button" class="mmt-next">Next</button></div></div>';
      document.body.appendChild(tourBox);
      tourBox.querySelector(".mmt-skip").addEventListener("click", endTour);
      tourBox.querySelector(".mmt-back").addEventListener("click", function () { showTour(tourAt - 1); });
      tourBox.querySelector(".mmt-next").addEventListener("click", function () { if (tourAt >= STEPS.length - 1) endTour(); else showTour(tourAt + 1); });
      tourBox.addEventListener("keydown", function (e) { if (e.key === "Escape") endTour(); });
      window.addEventListener("resize", placeTour); window.addEventListener("scroll", placeTour, { passive: true });
    }
    showTour(i);
  }
  window.MMTour = { start: startTour };
  // "Take a tour" in the top menu on every page starts from the beginning.
  Array.prototype.forEach.call(document.querySelectorAll("a.tour-link"), function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); startTour(0); });
  });
  // Pick the tour back up after it moved to this page, start it when asked for with ?tour=1,
  // or open the campaign part once for a signed-in customer's first visit to the builder.
  (function () {
    var at = remembered(), asked = /[?&]tour=1/.test(location.search), seen = false, signed = false, firstBuild = 0;
    try { seen = localStorage.getItem(TOURED) === "1"; signed = !!(window.MMAuth && MMAuth.get()); } catch (e) {}
    while (firstBuild < STEPS.length && STEPS[firstBuild].page !== "start") firstBuild++;
    if (asked) { setTimeout(function () { startTour(0); }, 400); return; }
    if (at >= 0 && at < STEPS.length && STEPS[at].page === PAGE) { setTimeout(function () { startTour(at); }, 700); return; }
    if (at >= 0) remember(null);
    if (PAGE === "start" && signed && !seen && !(window.MMEasy && MMEasy.on())) setTimeout(function () { startTour(firstBuild); }, 700);
  })();
})();
