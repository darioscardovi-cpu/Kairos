/* Kairos · zone.js (26/12): dove uscire. L'utente sceglie una zona, non una città o una frazione:
   ogni locale resta con la sua località precisa, e qui si dice in quale zona sta.
   Vale per Oggi, Weekend e Mese. Cerca trova sempre tutto; la mappa si apre sulla zona scelta.
   A ogni apertura si parte da «Ovunque» (Dario, 26/12): così nessuno resta con una zona scelta giorni prima.
   «Vicino a me» mette in lista prima le serate più vicine: la posizione si chiede solo toccandolo, resta in
   memoria finché l'app è aperta e non va da nessuna parte. Si carica prima di app.js e offre window.KairosZone.
   Se manca questo file, zone.css o filtri.css, si vedono tutte le serate come prima. */
(function () {
  "use strict";
  // x, y e lato: dove sta il nome sul disegno (in percentuale) e da che parte del punto si scrive.
  // L'elenco sta solo qui. Per una località nuova basta aggiungerla alla sua zona.
  var ZONE = [
    { id: "olbia", x: 44.6, y: 52.9, lato: "sx", it: "Olbia e spiagge", en: "Olbia and beaches", loc: ["Olbia", "Pittulongu", "Porto Istana", "Murta Maria"] },
    { id: "costa", x: 47.0, y: 12.5, lato: "sx", it: "Costa Smeralda", en: "Costa Smeralda", loc: ["Porto Cervo", "Porto Rotondo", "San Pantaleo", "Baja Sardinia", "Poltu Quatu"] },
    { id: "golfo", x: 59.2, y: 35.2, lato: "dx", it: "Golfo Aranci", en: "Golfo Aranci", loc: ["Golfo Aranci"] },
    { id: "sud", x: 65.2, y: 89.3, lato: "sx", it: "San Teodoro", en: "San Teodoro", loc: ["San Teodoro", "Porto Taverna", "Porto San Paolo"] }
  ];
  var VICINO = "vicino", LONTANO = 60000, io = null, app = null, scelta = "", foglio = null, torna = null;
  function parole(s) { return " " + String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim() + " "; }
  // La località è l'ultimo pezzo dell'indirizzo («Pineta, Viale Rudalza 1, Porto Rotondo»). Se lì non c'è, si guarda
  // il resto. Una serata senza località conosciuta sta solo in «Tutte»: la zona non si inventa.
  function zonaDi(e) {
    var w = String((e && e.where) || ""), pezzi = [w.split(",").pop(), w];
    for (var i = 0; i < 2; i++) {
      var p = parole(pezzi[i]), migliore = null, lungo = 0;
      ZONE.forEach(function (z) { z.loc.forEach(function (l) { var k = parole(l); if (p.indexOf(k) >= 0 && k.length > lungo) { migliore = z.id; lungo = k.length; } }); });
      if (migliore) return migliore;
    }
    return "";
  }
  function attivo() {
    if (!app || !window.KairosFiltri) return false;
    var s = getComputedStyle(document.documentElement);
    return s.getPropertyValue("--zone").trim() === "1" && s.getPropertyValue("--filtri").trim() === "1";
  }
  function trova(id) { return ZONE.filter(function (z) { return z.id === id; })[0] || null; }
  function nome(z) { return z ? z[app.lang() === "en" ? "en" : "it"] : app.t("zoTutte"); }
  function corto(z) { return z.id === "olbia" ? "Olbia" : nome(z); } // nel riquadro e sulla mappa
  // Metri in linea d'aria; null se della serata non si sa la posizione (non si inventa).
  function metri(a, b) {
    var k = Math.PI / 180, x = (b[1] - a[1]) * k * Math.cos((a[0] + b[0]) / 2 * k), y = (b[0] - a[0]) * k;
    return Math.hypot(x, y) * 6371000;
  }
  function lontana(e) { var M = window.KairosMappa, p = io && M && e.kind !== "demo" ? M.dove(e) : null; return p ? metri(io, p) : null; }
  // Giorno per giorno, prima le più vicine; in fondo quelle senza posizione, nell'ordine di sempre.
  function vicine(l) {
    return l.map(function (e, i) { var m = lontana(e); return { e: e, i: i, m: m === null ? Infinity : m, g: e.kind === "demo" ? "" : String(e.day || "") }; })
      .sort(function (a, b) { return a.g < b.g ? -1 : a.g > b.g ? 1 : a.m === b.m ? a.i - b.i : a.m - b.m; })
      .map(function (x) { return x.e; });
  }
  function filtra(l) { if (scelta === VICINO && attivo()) return vicine(l); return scelta && attivo() ? l.filter(function (e) { return e.kind === "demo" || zonaDi(e) === scelta; }) : l; }
  function icona(d, n) {
    var s = document.createElement("span"); s.className = "zn-i"; s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
    return s;
  }
  var GIU = '<path d="M6 9l6 6 6-6"/>',
    X = '<path d="M6 6l12 12M18 6L6 18"/>', FRECCIA = '<path d="M21 3 3 10.5l7.5 3 3 7.5z"/>';
  function tasto(cls, fare) { var b = app.el("button", cls); b.type = "button"; b.addEventListener("click", fare); return b; }

  function prendi(id) {
    scelta = id;
    app.trackPath("clic/zona/" + (id || "tutte"));
    chiudi(false);
    app.render();
    var b = visibile();
    if (b) b.focus({ preventScroll: true });
  }
  function chiudi(ridai) {
    if (!foglio) return;
    foglio.remove(); foglio = null;
    document.documentElement.classList.remove("fz-ferma");
    if (!ridai || !torna) return;
    if (!torna.isConnected) torna = visibile();
    if (torna) torna.setAttribute("aria-expanded", "false"), torna.focus({ preventScroll: true });
  }
  function visibile() { return Array.prototype.filter.call(document.querySelectorAll(".zn-p .fz-b"), function (x) { return x.offsetHeight; })[0] || null; }

  // La Gallura in piccolo (mappe/gallura.json, circa 10 KB). I nomi delle zone ci sono subito; coste e strade
  // arrivano dopo. Se non arrivano, la mappa si toglie e resta l'elenco sotto.
  var disegno = null;
  function mappa(tutte) {
    var el = app.el, m = el("div", "zn-mappa");
    // Per chi legge lo schermo basta l'elenco: stesse zone, stessi tasti.
    m.setAttribute("aria-hidden", "true");
    vive(tutte).forEach(function (z) {
      var b = tasto("zn-z " + z.lato + (z.id === scelta ? " on" : ""), function () { prendi(z.id); });
      b.tabIndex = -1;
      b.style.left = z.x + "%"; b.style.top = z.y + "%";
      b.appendChild(el("i")); b.appendChild(el("span", null, corto(z)));
      m.appendChild(b);
    });
    if (!disegno) disegno = fetch("mappe/gallura.json?v=1").then(function (r) { if (!r.ok) throw new Error("gallura"); return r.json(); });
    disegno.then(function (d) {
      var NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg");
      s.setAttribute("viewBox", d.v.join(" ")); s.setAttribute("preserveAspectRatio", "xMidYMid slice");
      [["mare", "zn-mare"], ["strade", "zn-strade"]].forEach(function (k) {
        var p = document.createElementNS(NS, "path"); p.setAttribute("d", d[k[0]]); p.setAttribute("class", k[1]); s.appendChild(p);
      });
      m.insertBefore(s, m.firstChild);
    }).catch(function () { disegno = null; m.remove(); });
    return m;
  }
  function cerca(b, msg) {
    var questo = foglio, scritta = b.lastChild;
    if (b.disabled) return;
    b.disabled = true; msg.textContent = ""; scritta.textContent = app.t("maCerco");
    function no(k) { if (foglio !== questo) return; b.disabled = false; scritta.textContent = app.t("maMe"); msg.textContent = app.t(k); b.focus({ preventScroll: true }); }
    var pos = new Promise(function (si, male) { navigator.geolocation.getCurrentPosition(si, male, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }); });
    Promise.all([pos, window.KairosMappa.locali(app)]).then(function (r) {
      if (foglio !== questo) return; // chiusa nel frattempo: non si cambia niente
      var q = [r[0].coords.latitude, r[0].coords.longitude];
      if (metri(q, [40.9236, 9.5007]) > LONTANO) { io = null; if (scelta === VICINO) { prendi(""); return; } no("maLontano"); return; }
      io = q; prendi(VICINO);
    }).catch(function (e) { no(e && e.code === 1 ? "maNegato" : "maNoPos"); });
  }
  // Una zona senza serate non si propone (Dario, 26/12): torna da sola con la prima serata.
  function vive(tutte) { return ZONE.filter(function (z) { return z.id === scelta || conta(tutte, z.id); }); }
  function conta(l, id) { return l.filter(function (e) { return zonaDi(e) === id; }).length; }

  function apri(da) {
    var el = app.el, t = app.t, tutte = app.tutte();
    chiudi(false); torna = da; da.setAttribute("aria-expanded", "true");
    foglio = el("div", "fz-velo zn-velo");
    var f = el("div", "fz-foglio"), testa = el("div", "fz-testa"), x = tasto("fz-chiudi", function () { chiudi(true); }), g = el("div", "fz-griglia zn-griglia");
    f.setAttribute("role", "dialog"); f.setAttribute("aria-modal", "true"); f.setAttribute("aria-label", t("zoD"));
    testa.appendChild(el("h2", null, t("zoD")));
    x.setAttribute("aria-label", t("instClose")); x.appendChild(icona(X, 20)); testa.appendChild(x); f.appendChild(testa);
    f.appendChild(mappa(tutte));
    function voce(id, titolo, n) {
      var on = id === scelta, b = tasto("fz-o", function () { if (on) chiudi(true); else prendi(id); });
      b.setAttribute("aria-pressed", String(on));
      b.appendChild(el("span", "fz-n", titolo)); b.appendChild(el("span", "fz-q", String(n)));
      return b;
    }
    vive(tutte).forEach(function (z) { g.appendChild(voce(z.id, nome(z), conta(tutte, z.id))); });
    f.appendChild(g);
    var giu = el("div", "zn-giu"), tu = voce("", nome(null), tutte.length);
    giu.appendChild(tu);
    if (window.KairosMappa && window.KairosMappa.locali && navigator.geolocation) {
      var v = tasto("zn-me", function () { cerca(v, msg); }), msg = el("p", "zn-msg");
      v.setAttribute("aria-pressed", String(scelta === VICINO)); msg.setAttribute("role", "status");
      v.appendChild(icona(FRECCIA, 20)); v.appendChild(el("span", null, t("maMe"))); giu.appendChild(v);
    }
    f.appendChild(giu); if (msg) f.appendChild(msg);
    foglio.appendChild(f);
    foglio.addEventListener("click", function (ev) { if (ev.target === foglio) chiudi(true); });
    if (window.KairosFiltri.trascina) window.KairosFiltri.trascina(f, chiudi);
    document.body.appendChild(foglio);
    document.documentElement.classList.add("fz-ferma");
    f.querySelector('.fz-foglio [aria-pressed="true"]').focus({ preventScroll: true });
  }
  document.addEventListener("keydown", function (ev) {
    if (!foglio) return;
    if (ev.key === "Escape") { ev.stopPropagation(); chiudi(true); return; }
    if (ev.key !== "Tab") return;
    var b = foglio.querySelectorAll("button:not(:disabled)"), primo = b[0], ultimo = b[b.length - 1];
    if (ev.shiftKey && document.activeElement === primo) { ev.preventDefault(); ultimo.focus(); }
    else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primo.focus(); }
  });

  // Il riquadro «Dove», primo della riga di Categoria e Genere (filtri.js), in Oggi, Weekend e Mese.
  // n = serate mostrate, tutte = quante sarebbero senza zona. Resta anche quando gli altri due non servono.
  function monta(box, n, tutte) {
    var no = box.nextSibling;
    if (no && no.className === "zn-no") no.remove();
    if (!attivo() || !tutte) return;
    var el = app.el, riga = box.querySelector(".fz-riga"), z = trova(scelta), qui = scelta === VICINO;
    if (!riga) { box.textContent = ""; box.classList.remove("mood"); box.classList.add("fz"); riga = el("div", "fz-riga"); box.appendChild(riga); }
    box.style.display = "";
    riga.classList.remove("una"); riga.classList.add("con-dove");
    var p = el("div", "fz-p zn-p" + (z || qui ? " on" : "")), b = tasto("fz-b", function () { apri(b); }), v = el("span", "fz-v");
    b.setAttribute("aria-haspopup", "dialog"); b.setAttribute("aria-expanded", "false");
    v.appendChild(el("small", null, app.t("zoDove"))); v.appendChild(document.createTextNode(" ")); v.appendChild(el("span", "fz-s", qui ? app.t("maMe") : z ? corto(z) : nome(null)));
    b.appendChild(v);
    var g = icona(GIU, 20); g.className = "fz-giu"; b.appendChild(g);
    p.appendChild(b); riga.insertBefore(p, riga.firstChild);
    if (z && !n) {
      var a = el("p", "zn-no", app.t(box.id === "filters" ? "zoOggi" : "zoNiente").replace("{z}", nome(z)) + " "), w = tasto("zn-v", function () { prendi(""); });
      w.textContent = app.t("zoVedi"); a.appendChild(w); box.parentNode.insertBefore(a, box.nextSibling);
    }
  }
  window.KairosZone = {
    collega: function (ponte) {
      app = ponte;
    },
    filtra: filtra, zonaDi: zonaDi, monta: monta, scelta: function () { return attivo() ? scelta : ""; }, elenco: ZONE,
    // Con «Vicino a me» acceso: la funzione che scrive quanto è lontana una serata.
    vicino: function () { return scelta === VICINO && attivo() ? function (e) { var m = lontana(e); return m === null ? "" : window.KairosMappa.distanza(m); } : null; }
  };
})();
