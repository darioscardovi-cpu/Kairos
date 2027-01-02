/* Kairos · cinema.js (21/12): il riquadro del cinema nella lista (film, orari, biglietti).
   Pezzo staccato da app.js. Si carica prima di app.js e offre window.KairosCinema.
   Se non si carica, la lista funziona lo stesso: senza il riquadro del cinema.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function isNight() { return app.isNight(); }
  function normKey(s) { return app.normKey(s); }
  function eventTime(e) { return app.eventTime(e); }
  function mapsUrl(w) { return app.mapsUrl(w); }
  function safeUrl(u) { return app.safeUrl(u); }
  function trackClick(e) { return app.trackClick(e); }
  function trackPath(p) { return app.trackPath(p); }

  // Titoli normali, orari a etichette, il prossimo spettacolo, Biglietti per film, Mappa in cima.
  var FILM_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>';
  function filmTitle(s) {
    s = String(s || "").trim();
    if (s !== s.toUpperCase()) return s;
    var low = s.toLowerCase();
    var it = /(^|\s)(il|lo|la|le|i|gli|di|del|della|delle|dei|e|non|un|una|nel|che|se|ti|a|da|per|con)(\s|$)/.test(low);
    if (it) return low.replace(/(^|[:(]\s*)([a-zà-ù])/g, function (m, a, c) { return a + c.toUpperCase(); })
      .replace(/\b(natale|pasqua|olbia|sardegna)\b/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1); });
    return low.replace(/(^|[\s(\-:])([a-zà-ù])/g, function (m, a, c) { return a + c.toUpperCase(); });
  }
  function nowMin() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10);
  }
  function hm(s) { var m = /^(\d{1,2}):(\d{2})/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; }
  // Lo stesso film a più orari arriva come più spettacoli: qui diventa un film solo, con tutti
  // i suoi orari, così il filtro e il riquadro contano la stessa cosa (16/12).
  function filmGroups(list) {
    var byKey = {}, out = [];
    list.slice().sort(function (a, b) { return String(eventTime(a) || "99").localeCompare(String(eventTime(b) || "99")); })
      .forEach(function (e) {
        var k = normKey(e.title) || e.title;
        var g = byKey[k];
        if (!g) { g = byKey[k] = Object.assign({}, e, { times: [], tix: {} }); out.push(g); }
        (e.times || []).forEach(function (h) { if (g.times.indexOf(h) < 0) { g.times.push(h); g.tix[h] = e.url; } });
      });
    out.forEach(function (g) { g.times.sort(function (a, b) { return (hm(a) || 0) - (hm(b) || 0); }); });
    return out;
  }
  function cinemaBox(films, open) {
    films = filmGroups(films);
    var now = isNight() ? 24 * 60 : nowMin();
    var next = null;
    films.forEach(function (e) { (e.times || []).forEach(function (h) { var m = hm(h); if (m != null && m >= now && (!next || m < next.m)) next = { m: m, h: h, e: e }; }); });
    var box = el("article", "cine cine2" + (open ? " open" : ""));
    var head = el("button", "cine-head");
    head.type = "button";
    head.setAttribute("aria-expanded", open ? "true" : "false");
    var left = el("span", "cine-l");
    var ic = el("span", "cine-ic"); ic.innerHTML = FILM_SVG; left.appendChild(ic);
    var tt = el("span", "cine-tt");
    tt.appendChild(el("b", null, t("cineToday") + " · " + films.length + " " + t("cineFilm")));
    var luogo = String((films[0] && films[0].where) || "").split(/\s[—–-]\s|,/)[0];
    tt.appendChild(el("small", null, next ? t("cineNext") + ": " + next.h + " · " + filmTitle(next.e.title) : luogo));
    left.appendChild(tt);
    head.appendChild(left);
    head.appendChild(el("span", "cine-go", "›"));
    box.appendChild(head);
    var body = el("div", "cine-body");
    var wh = el("div", "cine-where");
    wh.appendChild(el("span", null, luogo));
    var mapsTop = films[0] && mapsUrl(films[0].where);
    if (mapsTop) {
      var mt = el("a", "cine-tix cine-map", t("cineMap") + " ›");
      mt.href = mapsTop; mt.target = "_blank"; mt.rel = "noopener";
      wh.appendChild(mt);
    }
    body.appendChild(wh);
    var isPast = function (e) { return (e.times || []).length && (e.times || []).every(function (h) { var m = hm(h); return m != null && m < now; }); };
    var gone = films.filter(isPast);
    films.filter(function (e) { return !isPast(e); }).forEach(function (e) {
      // Biglietti: lo spettacolo che viene dopo, altrimenti il primo.
      var hNext = (e.times || []).filter(function (h) { var m = hm(h); return m == null || m >= now; })[0];
      var url = safeUrl((hNext && e.tix && e.tix[hNext]) || e.url);
      var past = false;
      var row = el("div", "cine-film" + (past ? " past" : ""));
      var info = el("div", "cine-info");
      info.appendChild(el("span", "cine-name", filmTitle(e.title)));
      var tms = el("div", "cine-times");
      (e.times || []).forEach(function (h) {
        var m = hm(h);
        tms.appendChild(el("span", "cine-time" + (m != null && m < now ? " gone" : "") + (next && next.e === e && next.h === h ? " next" : ""), h));
      });
      info.appendChild(tms);
      row.appendChild(info);
      if (url && !past) {
        var a = el("a", "cine-tix", t("cineTix") + " ›");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        a.addEventListener("click", function () { trackClick(e); });
        row.appendChild(a);
      }
      body.appendChild(row);
    });
    if (gone.length) body.appendChild(el("p", "cine-gone", t("cineGone") + ": " + gone.map(function (e) { return filmTitle(e.title).replace(/\s*\(.*\)$/, "") + " " + (e.times || []).join(", "); }).join(" · ")));
    box.appendChild(body);
    head.addEventListener("click", function () {
      var on = !box.classList.contains("open");
      box.classList.toggle("open", on);
      head.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) trackPath("clic/cinema/apri");
    });
    return box;
  }

  window.KairosCinema = {
    collega: function (ponte) { app = ponte; },
    filmGroups: filmGroups, filmTitle: filmTitle, cinemaBox: cinemaBox
  };
})();
