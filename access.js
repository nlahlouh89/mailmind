// The Accessibility button at the bottom left of every page. No outside service: the choices stay on this device.
// This runs in the head, before the page shows, so saved choices apply without a flash. The look is in access.css.
(function () {
  var KEY = "mm-access", root = document.documentElement;
  var OPTIONS = [
    ["still", "Stop movement", "No animation or sliding"],
    ["soft", "Softer colors", "Your mail still prints in full color"],
    ["space", "More space", "Between lines, words and letters"],
    ["line", "Reading guide", "Dims all but the part you are reading"],
    ["plain", "Simpler page", "Fewer decorations and shadows"]
  ];
  var SETS = [
    ["Less motion, softer colors", "Can help with seizures and migraines", ["still", "soft"]],
    ["Fewer distractions", "Can help with ADHD", ["still", "space", "line"]],
    ["A quieter page", "Can help with autism", ["still", "soft", "plain"]]
  ];
  var SIZES = [["Normal", 1], ["Large", 1.15], ["Largest", 1.3]];

  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  var state = clean(saved || {});
  // Until someone chooses here, follow the "reduce motion" setting on their phone or computer.
  if (!saved && window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) state.still = true;

  function clean(from) {
    var s = { size: SIZES.some(function (z) { return z[1] === from.size; }) ? from.size : 1 };
    OPTIONS.forEach(function (o) { s[o[0]] = from[o[0]] === true; });
    return s;
  }

  // Text size: every font size in the site's stylesheets is multiplied, so the layout keeps its width.
  // Mail designs are drawn in their own frames, or sized to their card (cqw), and stay as they will print.
  var sizes = [], seen = [];
  function collect(rules) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.style && r.selectorText) {
        var f = r.style.fontSize;
        if (/px|vw/.test(f) && f.indexOf("cqw") < 0) sizes.push([r.style, f, r.style.getPropertyPriority("font-size")]);
      }
      if (r.cssRules) collect(r.cssRules);
    }
  }
  function resize() {
    if (state.size === 1 && !sizes.length) return;
    for (var i = 0; i < document.styleSheets.length; i++) {
      var sheet = document.styleSheets[i], rules = null;
      if (seen.indexOf(sheet) >= 0) continue;
      try { rules = sheet.cssRules; } catch (e) {}
      if (rules) { seen.push(sheet); collect(rules); }
    }
    sizes.forEach(function (s) { s[0].setProperty("font-size", state.size === 1 ? s[1] : "calc(" + s[1] + " * " + state.size + ")", s[2]); });
    if (document.body) document.body.style.fontSize = state.size === 1 ? "" : 16 * state.size + "px";
  }
  function apply() {
    OPTIONS.forEach(function (o) { root.classList.toggle("mma-" + o[0], state[o[0]]); });
    root.classList.toggle("mma-big", state.size > 1);
    resize();
  }
  apply();

  // Scrolling that slides jumps straight there instead when movement is stopped.
  function jump(owner, name) {
    var was = owner[name];
    if (!was) return;
    owner[name] = function (a) {
      if (state.still && a && typeof a === "object" && a.behavior === "smooth") return was.call(this, Object.assign({}, a, { behavior: "auto" }));
      return was.apply(this, arguments);
    };
  }
  jump(Element.prototype, "scrollIntoView"); jump(window, "scrollTo"); jump(window, "scrollBy");

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === "button") e.type = "button"; return e; }

  function build() {
    var btn = el("button", "mma-btn"); btn.id = "mm-access-btn";
    btn.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.500" r="1.800"/><path d="M4.500 9l7.500 1.500L19.500 9"/><path d="M12 10.500V15"/><path d="M8.500 21.500L12 15l3.500 6.500"/></svg><span>Accessibility</span>';
    btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "mm-access");

    var panel = el("div", "mma"); panel.id = "mm-access"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-labelledby", "mma-title");
    var head = el("div", "mma-head"), title = el("h2", "", "Accessibility"), x = el("button", "mma-x", "Close");
    title.id = "mma-title"; title.tabIndex = -1;
    head.appendChild(title); head.appendChild(x); panel.appendChild(head);
    panel.appendChild(el("p", "", "Make this site easier to read."));

    panel.appendChild(el("h3", "", "Start with one tap"));
    var sets = el("div", "mma-sets"); panel.appendChild(sets);
    var setBtns = SETS.map(function (s) {
      var b = el("button", "mma-set"); b.appendChild(el("b", "", s[0])); b.appendChild(el("span", "", s[1]));
      b.addEventListener("click", function () {
        var off = isSet(s);
        OPTIONS.forEach(function (o) { state[o[0]] = !off && s[2].indexOf(o[0]) >= 0; });
        save();
      });
      sets.appendChild(b); return b;
    });

    var sizeTitle = el("h3", "", "Text size"); sizeTitle.id = "mma-size-title"; panel.appendChild(sizeTitle);
    var sizeRow = el("div", "mma-size"); sizeRow.setAttribute("role", "group"); sizeRow.setAttribute("aria-labelledby", "mma-size-title"); panel.appendChild(sizeRow);
    var sizeBtns = SIZES.map(function (z) {
      var b = el("button", "", z[0]);
      b.addEventListener("click", function () { state.size = z[1]; save(); });
      sizeRow.appendChild(b); return b;
    });

    panel.appendChild(el("h3", "", "Or choose your own"));
    var rows = OPTIONS.map(function (o) {
      var b = el("button", "mma-row"), words = el("span"), sw = el("span", "mma-sw");
      b.setAttribute("role", "switch"); sw.setAttribute("aria-hidden", "true");
      words.appendChild(el("b", "", o[1])); words.appendChild(el("small", "", o[2]));
      b.appendChild(words); b.appendChild(sw);
      b.addEventListener("click", function () { state[o[0]] = !state[o[0]]; save(); });
      panel.appendChild(b); return b;
    });
    var foot = el("div", "mma-foot"), reset = el("button", "mma-reset", "Reset all");
    foot.appendChild(el("p", "", "Saved on this device.")); foot.appendChild(reset); panel.appendChild(foot);
    reset.addEventListener("click", function () { state = clean({}); save(); });

    var soften = el("div", "mma-soften"), guide = el("div", "mma-guide");
    soften.setAttribute("aria-hidden", "true"); guide.setAttribute("aria-hidden", "true");
    [guide, btn, panel, soften].forEach(function (n) { document.body.appendChild(n); });

    function isSet(s) { return OPTIONS.every(function (o) { return state[o[0]] === (s[2].indexOf(o[0]) >= 0); }); }
    function draw() {
      SETS.forEach(function (s, i) { setBtns[i].setAttribute("aria-pressed", String(isSet(s))); });
      SIZES.forEach(function (z, i) { sizeBtns[i].setAttribute("aria-pressed", String(state.size === z[1])); });
      OPTIONS.forEach(function (o, i) { rows[i].setAttribute("aria-checked", String(state[o[0]])); });
    }
    function save() {
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
      apply(); draw();
    }
    function show(on) {
      panel.hidden = !on; btn.hidden = on; btn.setAttribute("aria-expanded", String(on));
      (on ? title : btn).focus({ preventScroll: true });
    }
    btn.addEventListener("click", function () { show(true); });
    x.addEventListener("click", function () { show(false); });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.stopPropagation(); show(false); } });
    document.addEventListener("pointerdown", function (e) { if (!panel.hidden && !panel.contains(e.target)) { panel.hidden = true; btn.hidden = false; btn.setAttribute("aria-expanded", "false"); } });

    // The reading guide follows the mouse, or the field the keyboard is on. On a phone it stays put and the page scrolls through it.
    function guideAt(y) { guide.style.top = Math.max(0, Math.min(innerHeight - guide.offsetHeight, y - guide.offsetHeight / 2)) + "px"; }
    guide.style.top = "30%";
    document.addEventListener("pointermove", function (e) { if (state.line && e.pointerType === "mouse" && !panel.contains(e.target)) guideAt(e.clientY); }, { passive: true });
    document.addEventListener("focusin", function (e) { if (!state.line || panel.contains(e.target) || e.target === btn) return; var r = e.target.getBoundingClientRect(); guideAt(r.top + Math.min(r.height, 170) / 2); });

    draw(); resize();
    // Styles added later, such as the site tour's, get the chosen text size too.
    new MutationObserver(resize).observe(document.head, { childList: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();
})();
