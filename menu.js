// One slim top bar on phones: the page links, the main button and the Help Agent open from a Menu button.
// On wider screens the header stays as it is. The look is in phone.css.
(function () {
  var wrap = document.querySelector("header.nav .wrap");
  if (!wrap) return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function icon(d) { return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  var help = document.getElementById("mm-help-btn"), helpPanel = document.getElementById("mm-help");
  var links = wrap.querySelector(".menu, .tabs"), cta = wrap.querySelector("a.cta");

  // The links and the button keep their place in the page; the panel around them only shows as a box on phones.
  var panel = el("div", "mnav"); panel.id = "mnav";
  if (links) wrap.insertBefore(panel, links); else wrap.appendChild(panel);
  if (links) panel.appendChild(links);
  if (cta) panel.appendChild(cta);
  if (!links) { var acc = el("a", "mnav-link", "My account"); acc.href = "account.html"; panel.appendChild(acc); }
  if (help) {
    var ask = el("button", "mnav-link mnav-help"); ask.type = "button";
    ask.innerHTML = icon('<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700"/><path d="M12 17h.01"/>') + "<span>Ask the Help Agent</span>";
    ask.addEventListener("click", function () { show(false); help.click(); });
    panel.appendChild(ask);
  }
  var btn = el("button", "mnav-btn"); btn.type = "button";
  btn.setAttribute("aria-controls", "mnav");
  wrap.insertBefore(btn, panel);

  function isOpen() { return panel.classList.contains("open"); }
  function show(on) {
    panel.classList.toggle("open", on);
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    btn.innerHTML = icon(on ? '<path d="M6 6l12 12M18 6L6 18"/>' : '<path d="M4 7h16M4 12h16M4 17h16"/>') + "<span>" + (on ? "Close" : "Menu") + "</span>";
  }
  show(false);
  btn.addEventListener("click", function () { show(!isOpen()); });
  panel.addEventListener("click", function (e) { if (e.target.closest("a, [role=tab]")) show(false); });
  document.addEventListener("click", function (e) { if (isOpen() && e.composedPath().indexOf(wrap) < 0) show(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && isOpen()) { show(false); btn.focus(); } });

  if (!help) return;
  // The sign-in page has no top bar, so help is a line under the form there.
  var signin = document.querySelector("#v-signin .split-form .new");
  if (signin) {
    var line = el("p", "new signin-help", "Need a hand? "), b = el("button", "linkbtn", "Ask the Help Agent"); b.type = "button";
    b.addEventListener("click", function () { help.click(); });
    line.appendChild(b); signin.parentNode.insertBefore(line, signin.nextSibling);
  }
  // When help closes on a phone, the keyboard focus goes back to the Menu button, because the round help button is hidden.
  if (helpPanel) new MutationObserver(function () { if (helpPanel.hidden && btn.offsetParent) btn.focus({ preventScroll: true }); }).observe(helpPanel, { attributes: true, attributeFilter: ["hidden"] });
})();
