// MailMind sign-in helper, shared by the campaign builder, the account page and the team page.
// A signed-in customer's session is kept in this browser only. It is sent to the MailMind service with each request.
var MMAuth = (function () {
  var cfg = { api: "https://mailmind.natasha-975.workers.dev" };
  var KEY = "mm_session", WAIT = "mm_pending", memory = null;

  function get() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      return s && /^[a-f0-9]{48}$/.test(s.sid || "") ? s : memory;
    } catch (e) { return memory; }
  }
  function set(s) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function clear() { memory = null; try { localStorage.removeItem(KEY); } catch (e) {} }
  // Remembers that this browser asked for a sign-in link, so the link can finish signing in here without another tap.
  function waiting(on) {
    try {
      if (on === undefined) return localStorage.getItem(WAIT) === "1";
      if (on) localStorage.setItem(WAIT, "1"); else localStorage.removeItem(WAIT);
    } catch (e) {}
    return false;
  }
  // Headers for a request to the service: the session when signed in, otherwise the team invite code if one was typed.
  function headers(type, invite) {
    var h = { "Content-Type": type || "application/json" }, s = get();
    if (s) h["X-Session"] = s.sid; else if (invite) h["X-Invite-Code"] = invite;
    return h;
  }
  function post(query, body) {
    return fetch(cfg.api + query, { method: "POST", headers: headers("application/json"), body: JSON.stringify(body || {}) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && j.signin) clear();
        return { status: r.status, ok: r.ok, body: j };
      });
    });
  }
  return { cfg: cfg, get: get, set: set, clear: clear, waiting: waiting, headers: headers, post: post };
})();
