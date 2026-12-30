// Sample campaigns for the account page: made-up numbers, so a new customer can see what the dashboard looks like.
// Nothing here is saved anywhere or mixed into real results. The account page labels it "Sample data" everywhere it shows.
window.MMSample = (function () {
  var DAY = 86400000;
  // A small repeatable random-number maker, so the sample looks the same every time on the same day.
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // What each sample campaign is: when it ran, who got it, and how people answered each touch.
  var PLAN = [
    { id: "sample-1", n: "Grand Reopening Week", t: "full", ago: 27, ends: 9, l: 2400, p: 8, m: "pc1:0,em1:3,pc2:14,em2:17,pc3:28",
      touches: [["p1", 0, 61], ["em", 3, 24], ["p2", 14, 38], ["em", 17, 9], ["direct", 2, 7]], calls: 19, offer: "Free pastry with any coffee", cost: 385000, buys: 0.4, spend: 58 },
    { id: "sample-2", n: "Custom Cake Pre-Orders", t: "series", ago: 6, ends: 22, l: 1200, p: 5, m: "pc1:0,pc2:10,pc3:20",
      touches: [["p1", 0, 27], ["direct", 1, 3]], calls: 6, offer: "15% off cake pre-orders", cost: 192000, buys: 0.4, spend: 86 },
    { id: "sample-3", n: "New Neighbor Welcome", t: "email", ago: 52, ends: -24, l: 1000, p: 3, m: "em1:0,em2:7,em3:14",
      touches: [["em", 0, 21], ["em", 7, 9], ["em", 14, 5], ["direct", 3, 2]], calls: 4, offer: "Buy one loaf, get one free", cost: 27500, buys: 0.45, spend: 34 },
    { id: "sample-4", n: "Loyalty Coupon Mailer", t: "series", ago: 96, ends: -61, l: 3000, p: 5, m: "pc1:0,pc2:14,pc3:28",
      touches: [["p1", 0, 58], ["p2", 14, 36], ["p3", 28, 22], ["direct", 5, 6]], calls: 14, offer: "$5 off any order over $20", cost: 456000, buys: 0.55, spend: 104 },
    { id: "sample-5", n: "Cookie Box Gift Sets", t: "full", ago: 152, ends: -118, l: 4500, p: 8, m: "pc1:0,em1:3,pc2:14,em2:17,pc3:28",
      touches: [["p1", 0, 96], ["em", 3, 44], ["p2", 14, 62], ["em", 17, 21], ["p3", 28, 30], ["direct", 4, 11]], calls: 31, offer: "Buy 2 cookie boxes, get 1 free", cost: 879000, buys: 0.5, spend: 96 }
  ];
  function noon(t) { var d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); }
  function ymd(t) { var d = new Date(t); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  // Builds the campaigns and their numbers as of "now". Responses land mostly in the first days after each touch.
  function build(now) {
    var campaigns = [], stats = {};
    PLAN.forEach(function (c, i) {
      var start = noon(now - c.ago * DAY), rand = rng(1009 * (i + 1)), key = "sample" + (i + 1);
      var times = [], touch = {}, got = 0, repeat = 0;
      c.touches.forEach(function (tc) {
        var begin = start + tc[1] * DAY;
        if (begin > now) return;
        var seen = 0;
        for (var k = 0; k < tc[2]; k++) {
          // Most people answer within a few days; a few take two weeks.
          var t = begin + Math.floor((-Math.log(1 - rand() * 0.98) * 3.2) * DAY) + Math.floor(rand() * 9) * 3600000 - 4 * 3600000;
          if (t > now || t < begin) { if (t > now) continue; t = begin + Math.floor(rand() * 6) * 3600000; }
          seen++; times.push(t);
          // About one person in four comes back for a second look.
          if (rand() < 0.26) { var t2 = t + Math.floor((0.5 + rand() * 4) * DAY); if (t2 <= now) { times.push(t2); repeat++; } }
        }
        if (seen) { touch[tc[0]] = (touch[tc[0]] || 0) + seen; got += seen; }
      });
      // Some of the people who answered also bought something with their code, a day or two later.
      var sales = [], buyer = rng(77 * (i + 1)), ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", rows = {};
      for (var b = 0; b < got; b++) {
        var bought = times[b] + Math.floor((0.2 + buyer() * 2) * DAY), spent = Math.round(c.spend * (0.4 + buyer() * 1.2)) * 100, code = "";
        while (code.length < 6) code += ABC.charAt(Math.floor(buyer() * 31));
        if (buyer() < c.buys && bought <= now && !rows[code]) { rows[code] = b + 1; sales.push([code + "/sample", code, spent, bought]); }
      }
      var planned = c.touches.reduce(function (sum, tc) { return sum + tc[2]; }, 0);
      campaigns.push({ id: c.id, sample: true, n: c.n, t: c.t, c: start - 6 * DAY, x: noon(now + c.ends * DAY), e: c.offer, p: c.p, l: c.l, s: ymd(start), k: key, r: "", d: 0, u: true, m: c.m, dp: start - 5 * DAY, cost: c.cost });
      stats[key] = { calls: Math.min(got, Math.round(c.calls * (planned ? got / planned : 0))), got: got, total: c.l, visits: times.length, times: times, touch: touch, repeat: repeat, more: false, sales: sales, rows: rows, staff: "" };
    });
    return { campaigns: campaigns, stats: stats };
  }
  // Made-up form replies for the sample campaign that is running now.
  function leads(id) {
    var now = Date.now(), list = id !== "sample-2" ? [] : [
      { code: "K7RM2P", name: "Dana", source: "p1", t: now - 5 * 3600000, answers: { name: "Dana Sample", phone: "(555) 010-0142", email: "dana@example.com", message: "Could you make a two-tier lemon cake for a birthday on the 14th?" } },
      { code: "W3HTQ9", name: "Chris", source: "p1", t: now - 2 * DAY, answers: { name: "Chris Sample", phone: "(555) 010-0177", message: "Do you have gluten-free options?" } }
    ];
    return { total: list.length, leads: list };
  }
  // What "Use as a starting point" and "Run it again" load for a sample campaign: a filled-in builder.
  var DEPS = {
    full: [["intro", 0, ["postcard", "email", "purl", "confirm", "cfem"]], ["remind", 14, ["postcard", "remindem"]], ["last", 14, ["postcard", "lastem", "tyem"]]],
    series: [["intro", 0, ["postcard", "purl", "confirm"]], ["remind", 14, ["postcard"]], ["last", 14, ["postcard"]]],
    email: [["intro", 0, ["email", "purl", "confirm"]], ["remind", 7, ["remindem"]], ["last", 7, ["lastem"]]]
  };
  function setup(id) {
    var c = PLAN.filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    return { name: c.n, setup: { v: 1,
      answers: { business: "Maple Street Bakery (sample)", type: "Bakery and cafe", address: "100 Sample Street, Anytown, CA 90000", phone: "(555) 010-0100", website: "maplestreetbakery.example", email: "hello@maplestreetbakery.example", colors: "Warm yellow and navy",
        audience: "Families and commuters within 3 miles", area: "Anytown and nearby neighborhoods", repeat: "They stop in weekly for bread and coffee", product: "Fresh bread, pastries and custom cakes", offer: c.offer, expires: "30 days", cta: "Bring this card in or scan the code",
        tracking: "QR code and promo code", tone: "Friendly and neighborly", reasons: "Baked fresh every morning. Family owned for 12 years.", goal: "More repeat visits", quantity: String(c.l), budget: "", list: "I will upload my own list", emaillist: c.t === "series" ? "Not sure yet" : "I have my own email list" },
      mode: c.t === "email" ? "email" : c.t === "series" ? "mail" : "both", gap: 14,
      deps: DEPS[c.t].map(function (d) { return { gap: d[1], role: d[0], roleSet: true, items: d[2].slice() }; }),
      dropped: [], purlQr: true, purlBtn: true, stoprule: "reminders", respdir: "modify", respdetail: "", fmtSel: {}, biz: "", finishes: [], kititems: [], kitother: "", otherformat: "", path: "custom", tpl: "" } };
  }
  return { build: build, leads: leads, setup: setup, isSample: function (id) { return /^sample-[1-9]$/.test(String(id || "")); } };
})();
