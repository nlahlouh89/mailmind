// Price estimates, used on the order screen (start.html) and to fill in the price on the team page (team.html).
// These are typical US market prices looked up in December 2026, not MailMind's own price list. The team can change any price.
// To change the estimates, change the numbers in this block.
var MMPrice = (function () {
  // Everything prints digitally with variable fields (a different name, code or photo on each piece), so these are short-run digital prices, not offset ones.
  // PRINT: dollars each at 1,000 pieces, middle of the ranges at mailpro.org/post/variable-data-printing-services. That page prices one side: SIDES is our guess for two.
  // 5 x 7 in, 6 x 11 in and 8.5 x 14 in are scaled from the sizes it lists.
  var PRINT = { "4 x 6 in": 0.27, "5 x 7 in": 0.31, "6 x 9 in": 0.35, "6 x 11 in": 0.46, "8.5 x 11 in tri-fold": 0.6, "8.5 x 14 in tri-fold": 0.75 }, SIDES = 1.4, LETTER = 0.675;
  // How the price of one piece changes with how many are printed: [pieces, times the 1,000 price]. Below 1,000 is a guess.
  var RUN = [[50, 4.6], [100, 2.9], [250, 1.7], [500, 1.3], [1000, 1], [5000, 0.72], [25000, 0.53]];
  // Postage from July 12, 2026 (crst.net/direct-mail-tools/postage-rates). Marketing Mail needs 200 pieces; smaller or rush mailings go First-Class.
  var BULK = 0.467, FIRST = 0.78, FIRST_CARD = 0.65, BULK_LEAST = 200;
  var PREP = 0.155;                    // Addressing, sorting, checking addresses and filling the variable fields, each: mailpro.org/post/how-much-does-direct-mail-cost
  var SETUP = 200, SETUP_PHOTOS = 450; // Each campaign: variable field setup, and the higher price when photos change too (same variable data page)
  var NAMES = 0.11, NAMES_LEAST = 85;  // Bought names, each: mailpro.org/post/mailing-list-pricing
  var PAGE = 0.06;                     // A personal web page, each person: mailpro.org/post/how-much-does-direct-mail-cost
  var FINISH = 0.15, FINISH_MOST = 0.35; // Each special finish adds 15%, up to 35%: universalmailworks.com
  var EMAIL = 25;                      // Setting up and sending one email to the whole list: a guess
  // Box, packing and shipping: fulfyld.com/data/swag-promotional-fulfillment-benchmarks. The items are guesses.
  var KIT = 13.5, ITEMS = { "Branded magnet": 0.9, "Stickers": 0.4, "Menu or brochure": 0.6, "Coupon booklet or gift card": 0.8, "Product sample": 2, "Branded pen": 1.1, "Tote bag": 3.5, "Coffee mug or tumbler": 7 }, OTHER_ITEM = 2;
  var RUSH = { faster: 0.25, rush: 0.5 }; // The site's own rush charges.
  var USUAL = 250;                     // Used when nobody has said how many people.

  function run(n) {
    if (n <= RUN[0][0]) return RUN[0][1] * RUN[0][0] / n; // Very small runs cost about the same in total.
    for (var i = 1; i < RUN.length; i++) if (n <= RUN[i][0]) {
      var a = RUN[i - 1], b = RUN[i];
      return a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0]);
    }
    return RUN[RUN.length - 1][1];
  }
  function people(text) { var m = /\d[\d,]*/.exec(String(text || "")), n = m ? Number(m[0].replace(/,/g, "")) : 0; return n > 0 && n <= 1000000 ? n : 0; }
  function plural(n, one, many) { return n.toLocaleString("en-US") + " " + (n === 1 ? one : many); }
  // c: { people, mail: [{ kind: "postcard" | "letter" | "mailer", size }], kits, items: [names], emails, pages, names (true when MailMind finds the people), photos (true when photos change by person), finishes, speed }
  function estimate(c) {
    var n = c.people || USUAL, mail = 0, kits = 0, total;
    var extra = 1 + Math.min(FINISH_MOST, FINISH * (c.finishes || 0));
    c.mail.forEach(function (m) {
      var print = (m.kind === "letter" ? LETTER : (PRINT[m.size] || PRINT["6 x 9 in"]) * SIDES) * run(n) * extra, card = m.kind === "postcard" && m.size !== "6 x 11 in";
      mail += n * (print + PREP + (n >= BULK_LEAST && c.speed !== "rush" ? BULK : card ? FIRST_CARD : FIRST));
    });
    if (c.kits) kits = c.kits * n * (c.items || []).reduce(function (sum, name) { return sum + (ITEMS[name] || (name === "Welcome card" ? 0 : OTHER_ITEM)); }, KIT);
    total = (mail + kits) * (1 + (RUSH[c.speed] || 0)) + (c.photos ? SETUP_PHOTOS : SETUP) + EMAIL * (c.emails || 0) + (c.pages ? PAGE * n : 0) + (c.names ? Math.max(NAMES_LEAST, NAMES * n) : 0);
    var cards = c.mail.filter(function (m) { return m.kind === "postcard"; }).length, rest = c.mail.length - cards, parts = [];
    if (cards) parts.push(plural(cards, "postcard", "postcards"));
    if (rest) parts.push(plural(rest, "letter or mailer", "letters or mailers"));
    if (c.kits) parts.push(plural(c.kits, "gift box", "gift boxes"));
    if (c.emails) parts.push(plural(c.emails, "email", "emails"));
    return { cents: Math.round(total / 5) * 500, people: n, guessed: !c.people, covers: (parts.join(", ") || "your campaign") + " to " + plural(n, "person", "people") };
  }
  // The same estimate from what My account keeps: the campaign map, such as "pc1:0,em1:3", and the size of the list.
  function fromMap(map, n) {
    var c = { people: n || 0, mail: [], kits: 0, emails: 0, pages: 0 };
    String(map || "").split(",").forEach(function (x) { if (/^pc/.test(x)) c.mail.push({ kind: "postcard" }); else if (/^kt/.test(x)) c.kits++; else if (/^em/.test(x)) c.emails++; });
    return estimate(c);
  }
  function dollars(cents) { return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }); }
  return { estimate: estimate, fromMap: fromMap, people: people, dollars: dollars };
})();
