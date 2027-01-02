/* Kairos · mappa.js (26/12): la mappa delle serate dentro Cerca, con «Vicino a me».
   Strade, coste e palazzi sono in mappe/citta.json e palazzi.json (tools/mappa_citta.py, dati © OpenStreetMap):
   si disegna tutto qui, senza servizi di mappe esterni. Si scaricano solo quando serve.
   La posizione si chiede solo toccando «Vicino a me», resta in memoria finché l'app è aperta e non va da nessuna parte.
   Pacchetto a parte, usato da barra.js: se manca questo file, mappa.css o i dati, in Cerca non c'è la mappa e basta. */
(function () {
  "use strict";
  var app = null, D = null, P = null, attesa = null, fondo = null, posizioni = null, palazzi = null, LOCALI = {}, serate = [], io = null, quando = "oggi", scelto = "";
  var box = null, cv, strato, striscia, tastoMe, v = { x: 0, y: 0, s: .15 }, fotogramma = 0, corsa = 0, anteprima = null, avviso = 0;
  var R = 6378137, MIN = .012, MAX = 2.2, FONT = '"Kairos Inter", Inter, system-ui, sans-serif';
  // Luoghi pubblici delle serate, con la posizione che hanno in OpenStreetMap (il Cinema Teatro: la sua via).
  var LUOGHI = { piazzamatteotti: [40.923122, 9.499861], molobrin: [40.922560, 9.507400], bibliotecacivicasimpliciana: [40.923824, 9.503154], cinemateatroolbia: [40.924321, 9.503552] };
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function chiave(s) { return String(app.normKey(s) || "").replace(/[^a-z0-9]/g, ""); }
  function icona(d, n) { return '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; }
  function tasto(cls, scritta, fare) { var b = el("button", cls, scritta); b.type = "button"; b.addEventListener("click", fare); return b; }
  function attivo() { return getComputedStyle(document.documentElement).getPropertyValue("--mappa").trim() === "1" && !!window.Path2D; }

  // ---- Dati ----
  function punto(la, lo) {
    function m(x) { return R * Math.log(Math.tan(Math.PI / 4 + x * Math.PI / 360)); }
    return { x: R * (lo - D.o[1]) * Math.PI / 180, y: m(D.o[0]) - m(la) };
  }
  function traccia(p, a, chiusa) {
    var x = a[0], y = a[1]; p.moveTo(x, y);
    for (var i = 2; i < a.length; i += 2) p.lineTo(x += a[i], y += a[i + 1]);
    if (chiusa) p.closePath();
  }
  function area(l) { var p = new Path2D(); l.forEach(function (g) { g.forEach(function (a) { traccia(p, a, true); }); }); return p; }
  // Linee e palazzi divisi a quadri: si disegnano solo i quadri che si vedono.
  function quadri(l, chiusa) {
    var q = {}, out = [];
    l.forEach(function (a) {
      var x = a[0], y = a[1], x0 = x, x1 = x, y0 = y, y1 = y;
      for (var i = 2; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      var k = Math.floor((x0 + x1) / 2400) + "|" + Math.floor((y0 + y1) / 2400), c = q[k];
      if (!c) { c = q[k] = { p: new Path2D(), b: [x0, y0, x1, y1] }; out.push(c); }
      c.b = [Math.min(c.b[0], x0), Math.min(c.b[1], y0), Math.max(c.b[2], x1), Math.max(c.b[3], y1)];
      traccia(c.p, a, chiusa);
    });
    return out;
  }
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw new Error("mappa " + r.status); return r.json(); }); }
  // Dove stanno i locali: serve alla mappa e a «Vicino a me» di zone.js (4 KB).
  function locali() {
    if (!posizioni) posizioni = json("mappe/mappe.json").then(function (r) {
      var l = r.locali || {};
      Object.keys(l).forEach(function (k) {
        var m = l[k];
        if (m.lat == null || m.lon == null || (m.stato !== "ok" && m.stato !== "a_mano")) return;
        LOCALI["@" + k] = LOCALI[chiave(m.nome)] = [m.lat, m.lon];
      });
    }).catch(function (e) { posizioni = null; throw e; });
    return posizioni;
  }
  // Solo il disegno, senza i locali: serve anche al modulo «Pubblica il tuo evento» (trova.js).
  function base() {
    if (!fondo) fondo = json("mappe/citta.json?v=1").then(function (r) {
      D = r;
      P = { mare: area(D.mare), acqua: area(D.acqua), parchi: area(D.parchi), treni: quadri(D.treni), v1: quadri(D.v1), v2: quadri(D.v2), v3: quadri(D.v3) };
      return document.fonts && document.fonts.load ? document.fonts.load("700 12px " + FONT).catch(function () {}) : null;
    }).catch(function (e) { fondo = null; throw e; });
    return fondo;
  }
  function carica() {
    if (!attesa) attesa = Promise.all([base(), locali()]).catch(function (e) { attesa = null; throw e; });
    return attesa;
  }
  function caricaPalazzi(fatto) {
    if (palazzi) return;
    palazzi = [];
    json("mappe/palazzi.json?v=1").then(function (d) { palazzi = quadri(d.p, true); ridisegna(); if (fatto) fatto(); }).catch(function () { palazzi = null; });
  }
  // Un posto nuovo, con la posizione trovata quando Kairos ha approvato l'evento.
  function posto(e) { var p = e.pos; return Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) && p[0] > 40 && p[0] < 42 && p[1] > 8 && p[1] < 10.5 ? [+p[0], +p[1]] : null; }
  // Prima il posto scritto nella serata, poi il locale che l'ha pubblicata.
  function dove(e) {
    var n = chiave(app.shortPlace(e.where));
    return LOCALI[n] || LUOGHI[n] || posto(e) || LOCALI["@" + String(e.venue || "").replace(/^@/, "").toLowerCase()] || null;
  }

  // ---- Disegno ----
  var SCURO = { t: "#1A1B1D", m: "#14303F", p: "#1C3026", pal: "#25272A", bp: "#303338", b: "#121315", v1: "#6A5A4E", v2: "#4C4F54", v3: "#36393D", tr: "#3C3F44", n: "#B9BBBE", np: "#F5F5F5", al: "#16171A" },
    CHIARO = { t: "#F3F1EC", m: "#B9DCEE", p: "#D3E8CC", pal: "#E6E2D9", bp: "#D6D1C6", b: "#D5D0C5", v1: "#FFE0B0", v2: "#FFFFFF", v3: "#FFFFFF", tr: "#C9C4B9", n: "#5F5B54", np: "#1A1A1A", al: "#FBFAF7" };
  function dipingi(c, w) {
    var k = Math.min(window.devicePixelRatio || 1, 2.5), W = c.clientWidth, H = c.clientHeight, g = c.getContext("2d");
    if (!W || !D || !g) return;
    var C = document.documentElement.getAttribute("data-tema") === "chiaro" ? CHIARO : SCURO, cw = Math.round(W * k), ch = Math.round(H * k), s = w.s, f = s * k;
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    var vx0 = w.x - W / 2 / s - 40, vx1 = w.x + W / 2 / s + 40, vy0 = w.y - H / 2 / s - 40, vy1 = w.y + H / 2 / s + 40;
    function vista(l) { return l.filter(function (q) { var b = q.b; return b[0] < vx1 && b[2] > vx0 && b[1] < vy1 && b[3] > vy0; }); }
    function via(l, px, col) { g.strokeStyle = col; g.lineWidth = px / s; l.forEach(function (q) { g.stroke(q.p); }); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = C.t; g.fillRect(0, 0, cw, ch);
    g.setTransform(f, 0, 0, f, (W / 2) * k - w.x * f, (H / 2) * k - w.y * f);
    g.lineCap = g.lineJoin = "round";
    g.fillStyle = C.p; g.fill(P.parchi, "evenodd");
    g.fillStyle = C.m; g.fill(P.mare, "evenodd"); g.fill(P.acqua, "evenodd");
    if (palazzi && s > .28) {
      g.globalAlpha = Math.min(1, (s - .28) * 6); g.fillStyle = C.pal; g.strokeStyle = C.bp; g.lineWidth = .8 / s;
      vista(palazzi).forEach(function (q) { g.fill(q.p); if (s > .5) g.stroke(q.p); });
      g.globalAlpha = 1;
    }
    // Larghezza in punti: cresce con lo zoom, le vie grandi restano sempre leggibili.
    var a = vista(P.v1), b = vista(P.v2), d = s > .045 ? vista(P.v3) : [];
    var l1 = Math.max(1.3, Math.min(26, 2 + s * 15)), l2 = Math.max(.8, Math.min(22, 1.1 + s * 12)), l3 = Math.max(.5, Math.min(16, .5 + s * 8.5));
    if (s > .05) { g.lineCap = "butt"; via(vista(P.treni), Math.max(1, s * 3), C.tr); g.lineCap = "round"; }
    if (s > .16) { via(d, l3 + 1.6, C.b); via(b, l2 + 2, C.b); via(a, l1 + 2, C.b); }
    if (d.length) { g.globalAlpha = Math.min(1, (s - .045) * 14); via(d, l3, C.v3); g.globalAlpha = 1; }
    via(b, l2, C.v2); via(a, l1, C.v1);
    // Nomi: paesi da lontano, vie da vicino. Due nomi non si coprono mai.
    g.setTransform(k, 0, 0, k, 0, 0); g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    var presi = [];
    function libero(x, y, mw, mh) {
      for (var i = 0; i < presi.length; i++) if (Math.abs(presi[i][0] - x) < presi[i][2] + mw && Math.abs(presi[i][1] - y) < presi[i][3] + mh) return false;
      presi.push([x, y, mw, mh]); return true;
    }
    function scrivi(n, x, y, col) { g.strokeStyle = C.al; g.lineWidth = 3.5; g.strokeText(n, x, y); g.fillStyle = col; g.fillText(n, x, y); }
    if (s < .3) D.paesi.forEach(function (p) {
      if (!p[3] && s < .016) return;
      g.font = (p[3] ? "800 15px " : "700 13px ") + FONT;
      var x = (p[1] - w.x) * s + W / 2, y = (p[2] - w.y) * s + H / 2 + 12;
      if (x > -40 && x < W + 40 && y > -20 && y < H + 20 && libero(x, y, g.measureText(p[0]).width / 2 + 6, 11)) scrivi(p[0], x, y, C.np);
    });
    if (s > .2) {
      g.font = "600 " + (s > .7 ? 12.5 : 11.5) + "px " + FONT;
      for (var i = 0, q = 0; i < D.vie.length && q < 26; i++) {
        var n = D.vie[i], x = (n[1] - w.x) * s + W / 2, y = (n[2] - w.y) * s + H / 2;
        if (x < 10 || y < 10 || x > W - 10 || y > H - 10) continue;
        var lun = g.measureText(n[0]).width;
        if (n[4] * s < lun * .85 || !libero(x, y, Math.abs(Math.cos(n[3])) * lun / 2 + 9, Math.abs(Math.sin(n[3])) * lun / 2 + 9)) continue;
        g.save(); g.translate(x, y); g.rotate(n[3]); scrivi(n[0], 0, 0, C.n); g.restore(); q++;
      }
    }
  }

  // ---- Segnaposto ----
  var GOCCIA = '<svg viewBox="0 0 40 50" width="40" height="50" aria-hidden="true"><path d="M20 48.5C16 40.5 3.5 32 3.5 19.5a16.5 16.5 0 0 1 33 0C36.5 32 24 40.5 20 48.5z" stroke="#0A0A0A" stroke-width="2"/></svg>';
  function segni(cont, w, W, H, l, tocca) {
    var g = [];
    cont.textContent = "";
    l.forEach(function (p) {
      var x = (p.x - w.x) * w.s + W / 2, y = (p.y - w.y) * w.s + H / 2, q = g.filter(function (r) { return Math.hypot(r.x - x, r.y - y) < 34; })[0];
      if (!q) { g.push({ x: x, y: y, p: [p] }); return; }
      q.p.push(p); q.x += (x - q.x) / q.p.length; q.y += (y - q.y) / q.p.length;
    });
    // Il nome sotto il segnaposto solo se non copre un altro segnaposto o un altro nome.
    var nomi = [];
    function cista(r) {
      var m = r.p[0].n.length * 3.6 + 8;
      if (g.some(function (q) { return q !== r && Math.abs(q.x - r.x) < m + 17 && q.y - 47 < r.y + 21 && q.y > r.y + 1; }) ||
        nomi.some(function (q) { return Math.abs(q.x - r.x) < m + q.m && Math.abs(q.y - r.y) < 22; })) return false;
      nomi.push({ x: r.x, y: r.y, m: m }); return true;
    }
    g.sort(function (a, b) { return a.y - b.y; }).forEach(function (r) {
      if (r.x < -40 || r.y < -10 || r.x > W + 40 || r.y > H + 60) return;
      var n = r.p.reduce(function (a, p) { return a + p.l.length; }, 0), su = r.p.some(function (p) { return p.k === scelto; });
      var b = tocca ? tasto("mp-pin", "", function () { tocca(r); }) : el("span", "mp-pin");
      if (tocca) { b.setAttribute("aria-label", r.p.map(function (p) { return p.n; }).join(", ") + ": " + app.nSerate(n)); if (su) b.classList.add("su"); }
      b.innerHTML = GOCCIA;
      // Evento in corso: vibra (mappa.css). Il ritardo tiene il ritmo anche se il segnaposto si ridisegna.
      if (tocca && r.p.some(function (p) { return p.vivo; })) {
        b.classList.add("ora"); b.style.setProperty("--da", -(Math.round(performance.now()) % 2400) + "ms");
        b.setAttribute("aria-label", b.getAttribute("aria-label") + ", " + t("liveNow").toLowerCase());
      }
      b.appendChild(el("b", null, String(n)));
      if (tocca && r.p.length === 1 && (su || (w.s > .24 && cista(r)))) b.appendChild(el("span", "mp-nome", r.p[0].n));
      b.style.transform = "translate(" + (r.x - 20).toFixed(1) + "px," + (r.y - 49).toFixed(1) + "px)";
      cont.appendChild(b);
    });
    if (io && tocca) {
      var m = el("span", "mp-io");
      m.style.transform = "translate(" + ((io.x - w.x) * w.s + W / 2 - 11).toFixed(1) + "px," + ((io.y - w.y) * w.s + H / 2 - 11).toFixed(1) + "px)";
      cont.appendChild(m);
    }
  }
  function delGiorno() {
    var o = app.romeToday(), d = app.addDays(o, 1);
    return serate.filter(function (x) {
      if (quando === "oggi") return x.g === o;
      if (quando === "domani") return x.g === d;
      return quando !== "weekend" || ([5, 6, 0].indexOf(new Date(x.g + "T12:00:00Z").getUTCDay()) >= 0 && x.g <= app.addDays(o, 7));
    });
  }
  // In corso adesso (27/12): la regola è quella dell'app (isLive), dagli orari veri. Senza orario, niente.
  function inCorso(x) { return !!app.isLive && app.isLive(x.e); }
  function vede(p) { var prima = !!p.vivo; p.vivo = p.l.some(inCorso); return p.vivo !== prima; }
  function posti(l) {
    var m = {}, out = [], senza = 0;
    l.forEach(function (x) {
      var c = dove(x.e), k = c && c.join();
      if (!c) { senza++; return; }
      if (!m[k]) { m[k] = punto(c[0], c[1]); m[k].k = k; m[k].l = []; m[k].n = app.shortPlace(x.e.where); out.push(m[k]); }
      m[k].l.push(x);
    });
    out.forEach(vede);
    out.senza = senza;
    return out;
  }
  function metri(p) { return Math.hypot(p.x - io.x, p.y - io.y) * Math.cos(D.o[0] * Math.PI / 180); }
  function distanza(m) { return m < 950 ? Math.max(10, Math.round(m / 10) * 10) + " m" : (m / 1000).toFixed(1).replace(".", app.lang() === "en" ? "." : ",") + " km"; }

  // ---- Inquadrature ----
  function inquadra(l, W, H, bordo, max) {
    if (!l.length) return { x: 0, y: 0, s: Math.min(.2, max) };
    var x = l.map(function (p) { return p.x; }), y = l.map(function (p) { return p.y; });
    var a = Math.min.apply(0, x), b = Math.max.apply(0, x), c = Math.min.apply(0, y), d = Math.max.apply(0, y);
    return { x: (a + b) / 2, y: (c + d) / 2, s: Math.max(MIN, Math.min(max, (W - bordo * 2) / Math.max(b - a, 1), (H - bordo * 2) / Math.max(d - c, 1))) };
  }
  // Il gruppo di locali più fitto: la mappa si apre sul centro, non larga fino al locale più lontano.
  function centro(l) {
    // Con una zona scelta (zone.js) si guarda prima lì.
    var Z = window.KairosZone, z = Z && Z.scelta(), m = z ? l.filter(function (p) { return p.l.some(function (x) { return Z.zonaDi(x.e) === z; }); }) : [];
    if (m.length) l = m;
    return l.map(function (p) { return l.filter(function (q) { return Math.hypot(p.x - q.x, p.y - q.y) < 2200; }); })
      .sort(function (p, q) { return q.length - p.length; })[0] || l;
  }
  function spazio() { // la parte di mappa che resta scoperta tra i tasti in alto e le schede in basso
    var giu = box.querySelector(".mp-giu").getBoundingClientRect().top, su = 72;
    return { su: su, alto: Math.max(140, giu - su), W: cv.clientWidth, H: cv.clientHeight };
  }
  function vistaDi(l, max) {
    var z = spazio(), i = inquadra(l, z.W, z.alto - 24, 48, max || (l.length > 1 ? .7 : .22));
    i.y += (z.H / 2 - (z.su + z.alto / 2) - 18) / i.s;
    return i;
  }
  function limiti(w) {
    w.s = Math.max(MIN, Math.min(MAX, w.s));
    w.x = Math.max(D.z[0], Math.min(D.z[2], w.x)); w.y = Math.max(D.z[1], Math.min(D.z[3], w.y));
    return w;
  }
  function ridisegna() {
    if (fotogramma || !box) return;
    fotogramma = requestAnimationFrame(function () {
      fotogramma = 0;
      if (!box) return;
      limiti(v); dipingi(cv, v); segni(strato, v, cv.clientWidth, cv.clientHeight, box._p || [], tocca);
    });
  }
  function vola(w) {
    cancelAnimationFrame(corsa);
    var a = { x: v.x, y: v.y, s: v.s }, da = 0;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { v = w; ridisegna(); return; }
    (function passo(ora) {
      if (!box) return;
      if (ora && !da) da = ora;
      var k = da ? Math.min(1, (ora - da) / 380) : 0, e = 1 - Math.pow(1 - k, 3);
      v.s = a.s * Math.pow(w.s / a.s, e); v.x = a.x + (w.x - a.x) * e; v.y = a.y + (w.y - a.y) * e;
      ridisegna();
      if (k < 1) corsa = requestAnimationFrame(passo);
    })(0);
  }

  // ---- Schede in basso ----
  function accendi(k) {
    scelto = k;
    Array.prototype.forEach.call(striscia.children, function (c) { c.classList.toggle("su", !!k && c.getAttribute("data-k") === k); });
    ridisegna();
  }
  function tocca(r) {
    if (r.p.length > 1 && v.s < MAX * .8) {
      var i = vistaDi(r.p, 1.8);
      i.s = Math.max(i.s, Math.min(MAX, v.s * 1.6)); vola(i); return;
    }
    var c = striscia.querySelector('[data-k="' + r.p[0].k + '"]');
    accendi(r.p[0].k);
    if (c) { striscia._mia = Date.now(); striscia.scrollTo({ left: c.offsetLeft - 14, behavior: "smooth" }); }
  }
  // Scorrendo le schede si accende il segnaposto di quella davanti; se è fuori vista, la mappa ci va.
  function scorsa() {
    clearTimeout(striscia._t);
    striscia._t = setTimeout(function () {
      if (!box || Date.now() - (striscia._mia || 0) < 700) return;
      var x = striscia.scrollLeft, c = Array.prototype.slice.call(striscia.querySelectorAll(".mp-card")).sort(function (a, b) { return Math.abs(a.offsetLeft - 14 - x) - Math.abs(b.offsetLeft - 14 - x); })[0];
      var p = c && box._p.filter(function (q) { return q.k === c.getAttribute("data-k"); })[0];
      if (!p || p.k === scelto) return;
      accendi(p.k);
      var z = spazio(), px = (p.x - v.x) * v.s + z.W / 2, py = (p.y - v.y) * v.s + z.H / 2;
      if (px < 30 || px > z.W - 30 || py < z.su + 50 || py > z.su + z.alto) { var i = vistaDi([p], Math.max(v.s, .2)); vola(i); }
    }, 130);
  }
  function schede() {
    var p = box._p = posti(delGiorno()), l = [], oggi = app.romeToday();
    striscia.textContent = "";
    p.forEach(function (q) { q.l.forEach(function (x) { l.push({ q: q, x: x, m: io ? metri(q) : 0 }); }); });
    function tempo(a, b) { return a.x.g === b.x.g ? String(a.x.e.start || "").localeCompare(String(b.x.e.start || "")) : a.x.g < b.x.g ? -1 : 1; }
    l.sort(function (a, b) { return a.m - b.m || tempo(a, b); });
    l.forEach(function (c) {
      var e = c.x.e, b = tasto("mp-card", "", function () { accendi(c.q.k); app.trackPath("clic/mappa/serata"); app.openEvent(e, c.x.g === oggi ? null : app.weekendDay(c.x.g)); });
      b.setAttribute("data-k", c.q.k); b.setAttribute("aria-haspopup", "dialog");
      var q = el("span", "mp-q");
      b._ora = function () { q.textContent = [inCorso(c.x) ? t("liveNow") : c.x.g === oggi ? t("baStasera") : app.weekendDay(c.x.g), e.times && !e.all_day ? e.times[0] : ""].filter(Boolean).join(" · "); };
      b._ora(); b.appendChild(q);
      b.appendChild(el("b", null, (app.lang() === "en" && e.title_en) || e.title));
      b.appendChild(el("span", "mp-l", c.q.n + (io ? " · " + distanza(c.m) : "")));
      striscia.appendChild(b);
    });
    if (!l.length) striscia.appendChild(el("p", "mp-no", t("maNiente")));
    var f = box.querySelector(".mp-manca");
    f.hidden = !p.senza; f.textContent = t("maSenza").replace("{n}", app.nSerate(p.senza));
    Array.prototype.forEach.call(box.querySelectorAll(".mp-g"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-g") === quando)); });
    striscia._mia = Date.now(); striscia.scrollLeft = 0;
  }
  // Con la mappa aperta, un evento che inizia o finisce si vede da solo: cambiano la scritta e il segnaposto, nient'altro.
  setInterval(function () {
    if (!box || !box._p || document.hidden) return;
    Array.prototype.forEach.call(striscia.children, function (c) { if (c._ora) c._ora(); });
    if (box._p.filter(vede).length) ridisegna();
  }, 30000);
  function mostraTutti() { vola(vistaDi(io ? [io].concat(box._p.slice().sort(function (a, b) { return metri(a) - metri(b); }).slice(0, 4)) : centro(box._p))); }

  // ---- Vicino a me ----
  function messaggio(s) {
    var m = box.querySelector(".mp-msg"); clearTimeout(avviso);
    m.textContent = s; m.hidden = !s;
    if (s) avviso = setTimeout(function () { m.hidden = true; }, 5000);
  }
  function vicino() {
    app.trackPath("clic/mappa/vicino");
    if (!navigator.geolocation) { messaggio(t("maNoPos")); return; }
    if (tastoMe.disabled) return;
    var questa = box;
    tastoMe.disabled = true; tastoMe.lastChild.textContent = t("maCerco");
    function fine() { if (box !== questa) return false; tastoMe.disabled = false; tastoMe.lastChild.textContent = t("maMe"); return true; }
    navigator.geolocation.getCurrentPosition(function (g) {
      if (!fine()) return;
      io = punto(g.coords.latitude, g.coords.longitude);
      // Chi è lontano (o in viaggio) vede tutte le serate, senza chilometri inutili.
      if (metri({ x: 0, y: 0 }) > 60000) { io = null; schede(); messaggio(t("maLontano")); mostraTutti(); return; }
      tastoMe.classList.add("on"); scelto = ""; schede(); mostraTutti();
    }, function (e) {
      if (fine()) messaggio(t(e && e.code === 1 ? "maNegato" : "maNoPos"));
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  // ---- Dita, mouse e tastiera ----
  function gesti() {
    var d = {}, prima = null, vel = null, ultimo = 0, giu = null;
    function stato() {
      var k = Object.keys(d), a = d[k[0]], b = d[k[1]];
      return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, r: Math.hypot(a.x - b.x, a.y - b.y) } : a ? { x: a.x, y: a.y, r: 0 } : null;
    }
    function zoom(x, y, k) {
      var W = cv.clientWidth, H = cv.clientHeight, s = Math.max(MIN, Math.min(MAX, v.s * k)), dx = x - W / 2, dy = y - H / 2;
      return { x: v.x + dx / v.s - dx / s, y: v.y + dy / v.s - dy / s, s: s };
    }
    cv.addEventListener("pointerdown", function (e) {
      cancelAnimationFrame(corsa); try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      d[e.pointerId] = { x: e.clientX, y: e.clientY }; prima = stato(); vel = null;
      giu = Object.keys(d).length === 1 ? { x: e.clientX, y: e.clientY, t: Date.now() } : null;
    });
    cv.addEventListener("pointermove", function (e) {
      if (!d[e.pointerId]) return;
      d[e.pointerId] = { x: e.clientX, y: e.clientY };
      var n = stato(), ora = performance.now();
      if (prima) {
        var dx = n.x - prima.x, dy = n.y - prima.y, dt = Math.max(8, ora - (prima.t || ora - 16));
        v.x -= dx / v.s; v.y -= dy / v.s; vel = { x: dx / dt, y: dy / dt, t: ora };
        if (n.r && prima.r) v = zoom(n.x, n.y, n.r / prima.r);
      }
      n.t = ora; prima = n; ridisegna();
    });
    function su(e) {
      if (!d[e.pointerId]) return;
      delete d[e.pointerId]; prima = stato();
      if (prima || e.type !== "pointerup") return;
      if (giu && Date.now() - giu.t < 260 && Math.hypot(e.clientX - giu.x, e.clientY - giu.y) < 9) {
        if (Date.now() - ultimo < 320) { ultimo = 0; vola(zoom(e.clientX, e.clientY, 2)); } else { ultimo = Date.now(); if (scelto) accendi(""); }
        return;
      }
      // Lasciata in corsa, la mappa scivola ancora un poco.
      if (vel && performance.now() - vel.t < 60 && Math.hypot(vel.x, vel.y) > .25) vola({ x: v.x - vel.x * 170 / v.s, y: v.y - vel.y * 170 / v.s, s: v.s });
    }
    cv.addEventListener("pointerup", su); cv.addEventListener("pointercancel", su);
    cv.addEventListener("wheel", function (e) { e.preventDefault(); cancelAnimationFrame(corsa); v = zoom(e.clientX, e.clientY, Math.pow(1.0018, -e.deltaY)); ridisegna(); }, { passive: false });
  }
  function tasti(e) {
    if (!box || document.querySelector(".ev-back.on, .bk-overlay, .story-back, .poster-full")) return;
    if (e.key === "Escape") { e.preventDefault(); esci(); }
  }

  // ---- Aprire e chiudere ----
  function apri(spingi) {
    if (box || !D) return;
    scelto = "";
    box = el("section", "mp"); box.setAttribute("aria-label", t("maTit"));
    cv = el("canvas"); cv.setAttribute("aria-hidden", "true");
    strato = el("div", "mp-strato"); striscia = el("div", "mp-striscia"); striscia.addEventListener("scroll", scorsa, { passive: true });
    var su = el("div", "mp-su"), x = tasto("mp-t", "", esci), gg = el("div", "mp-gg");
    x.innerHTML = icona('<path d="M6 6l12 12M18 6L6 18"/>', 22); x.setAttribute("aria-label", t("maChiudi")); su.appendChild(x);
    [["oggi", t("baStasera")], ["domani", t("baDomani")], ["weekend", "Weekend"], ["tutte", t("maTutte")]].forEach(function (g) {
      var b = tasto("mp-g", g[1], function () { quando = g[0]; scelto = ""; schede(); mostraTutti(); });
      b.setAttribute("data-g", g[0]); gg.appendChild(b);
    });
    su.appendChild(gg);
    var lato = el("div", "mp-lato");
    [["maPiu", '<path d="M12 5v14M5 12h14"/>', 1.8], ["maMeno", '<path d="M5 12h14"/>', 1 / 1.8]].forEach(function (z) {
      var b = tasto("mp-t", "", function () { 
        // Attorno al centro della parte scoperta, non dello schermo.
        var q = spazio(), s = Math.max(MIN, Math.min(MAX, v.s * z[2])), dy = q.su + q.alto / 2 - q.H / 2;
        vola({ x: v.x, y: v.y + dy / v.s - dy / s, s: s });
      });
      b.innerHTML = icona(z[1], 22); b.setAttribute("aria-label", t(z[0])); lato.appendChild(b);
    });
    var giu = el("div", "mp-giu"), r = el("div", "mp-riga"), osm = el("a", "mp-osm", "© OpenStreetMap"), msg = el("p", "mp-msg");
    tastoMe = tasto("mp-me", "", vicino); tastoMe.innerHTML = icona('<path d="M21 3 3 10.5l7.5 3 3 7.5z"/>', 20); tastoMe.appendChild(el("span", null, t("maMe")));
    if (io) tastoMe.classList.add("on");
    osm.href = "https://www.openstreetmap.org/copyright"; osm.target = "_blank"; osm.rel = "noopener";
    msg.setAttribute("role", "status"); msg.hidden = true;
    r.appendChild(tastoMe); r.appendChild(osm);
    [r, striscia, el("p", "mp-manca")].forEach(function (n) { giu.appendChild(n); });
    [cv, strato, su, lato, msg, giu].forEach(function (n) { box.appendChild(n); });
    document.body.appendChild(box);
    document.documentElement.classList.add("mp-on");
    gesti(); schede(); caricaPalazzi();
    v = vistaDi(io ? [io].concat(box._p.slice(0, 4)) : centro(box._p)); ridisegna();
    try { x.focus({ preventScroll: true }); } catch (err) {}
    avvisa();
    if (spingi) { app.trackPath("clic/mappa/apri"); try { history.pushState({ barra: 1, push: true, mappa: 1 }, "", "#mappa"); } catch (err) {} }
  }
  function chiudi() {
    if (!box) return;
    cancelAnimationFrame(corsa); clearTimeout(avviso);
    box.remove(); box = null; scelto = "";
    document.documentElement.classList.remove("mp-on");
    avvisa();
    if (anteprima && anteprima.isConnected) try { anteprima.focus({ preventScroll: true }); } catch (err) {}
  }
  // La X e Esc: come «indietro» se la mappa è stata aperta da Cerca, altrimenti si va in Cerca.
  function esci() {
    if (history.state && history.state.mappa) { history.back(); return; }
    chiudi();
    try { history.replaceState({ barra: 1 }, "", "#cerca"); } catch (err) {}
  }
  window.addEventListener("resize", ridisegna);
  document.addEventListener("keydown", tasti);
  new MutationObserver(ridisegna).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });

  // Le serate di oggi; se oggi non ce n'è nessuna con una posizione, tutte.
  function parti() { quando = "oggi"; if (!posti(delGiorno()).length) quando = "tutte"; apri(true); }
  function avvisa() { document.dispatchEvent(new CustomEvent("kairos-mappa")); } // la barra accende il suo tasto

  // Il riquadro in Cerca. Compare solo quando i dati ci sono: niente spazio vuoto se non arrivano.
  function carta(posto, elenco, ponte) {
    app = ponte; serate = elenco;
    if (!attivo()) return;
    carica().then(function () {
      if (box) { schede(); ridisegna(); }
      if (!posto.isConnected || posto.firstChild) return;
      var o = app.romeToday(), l = posti(serate.filter(function (x) { return x.g === o; }));
      if (!l.length) l = posti(serate);
      if (!l.length) return;
      var b = tasto("mp-carta", "", parti), c = el("canvas"), s = el("span", "mp-strato");
      posto.appendChild(el("h2", "ba-h", t("maTit")));
      b.setAttribute("aria-label", t("maApri")); b.appendChild(c); b.appendChild(s); b.appendChild(el("span", "mp-apri", t("maApri")));
      posto.appendChild(b); anteprima = b;
      var w = inquadra(centro(l), c.clientWidth, c.clientHeight - 40, 44, .34); w.y -= 14 / w.s;
      dipingi(c, w); segni(s, w, c.clientWidth, c.clientHeight, l);
    }).catch(function () {});
  }
  window.KairosMappa = {
    // Per «Vicino a me» nella lista (zone.js): le posizioni dei locali, quella di una serata e la distanza scritta.
    locali: function (ponte) { if (!app) app = ponte; return locali(); }, dove: dove, distanza: distanza,
    // Un pezzo di mappa attorno a un punto (trova.js). Dà una funzione che dice dove si è toccato, o null se il punto è fuori dalla zona disegnata.
    disegna: function (c, la, lo, s) {
      return base().then(function () {
        var p = punto(la, lo), z = D.z, w = { x: p.x, y: p.y, s: s };
        if (p.x < z[0] || p.x > z[2] || p.y < z[1] || p.y > z[3]) return null;
        dipingi(c, w);
        return function (dx, dy) {
          var y = Math.log(Math.tan(Math.PI / 4 + D.o[0] * Math.PI / 360)) - (p.y + dy / s) / R;
          return [Math.atan(Math.exp(y)) * 360 / Math.PI - 90, D.o[1] + (p.x + dx / s) / R * 180 / Math.PI];
        };
      });
    },
    // Per la pagina «Mappa» del sito da computer (sito-mappa.js): gli stessi disegni e le stesse posizioni, con la sua impaginazione.
    foglio: function (ponte) {
      app = ponte;
      return carica().then(function () {
        return {
          dipingi: dipingi, posti: posti, punto: punto, metri: metri, distanza: distanza, inquadra: inquadra, centro: centro, limita: limiti, palazzi: caricaPalazzi,
          io: function (p) { io = p; },
          segni: function (cont, w, W, H, l, fare, k) { scelto = k; segni(cont, w, W, H, l, fare); }
        };
      });
    },
    attiva: attivo, carta: carta, chiudi: chiudi, aperta: function () { return !!box; },
    // Dal tasto nella barra (27/12): sopra la pagina dove si è. valida() dice se nel frattempo si è toccato altro.
    avvia: function (elenco, ponte, valida) { app = ponte; return carica().then(function () { if (!box && valida()) { serate = elenco; parti(); } }); },
    // Da un link con #mappa o con «avanti» del telefono: si apre appena ci sono i dati.
    apri: function (elenco, ponte) { app = ponte; serate = elenco; if (attivo()) carica().then(function () { if (location.hash === "#mappa") apri(false); }).catch(function () {}); }
  };
})();
