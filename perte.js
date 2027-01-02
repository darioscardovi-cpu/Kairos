/* Kairos · perte.js (21/12): «Per te», fino a 3 serate vicine a quello che ti è piaciuto.
   Usa il gusto che «Com'era?» tiene sul telefono (localStorage "kairos-gusto"): locale,
   genere e momento della serata. Tutto si calcola qui: il gusto non esce mai dal telefono.
   - Ogni consiglio dice il perché («Ti è piaciuto: Jazz»). Niente gusto, niente riquadro.
   - La lista delle serate sotto non cambia ordine: «Per te» sta sopra e basta.
   Pacchetto a parte: si carica prima di app.js e offre window.KairosPerTe.
   Se non si carica, l'app funziona lo stesso, senza i consigli. */
(function () {
  "use strict";
  var app = null;
  var GUSTO = "kairos-gusto";
  var QUANTE = 3;    // consigli al massimo
  var GIORNI = 7;    // oggi e i 7 giorni dopo
  var MINIMO = 6;    // con meno serate in programma si fa prima a guardare la lista
  var SOGLIA = 2;    // sotto, il gusto non basta per consigliare
  var TETTO = 4;     // un solo locale o genere non deve coprire tutto il resto
  var PESI = { locale: 1, genere: 1.5, sezione: 0.5 };

  var TESTI = {
    it: { h: "Per te", perche: "Ti è piaciuto: {x}", nota: "Dai voti che hai dato alle serate. Restano sul tuo telefono.", azzera: "Azzera i miei gusti" },
    en: { h: "For you", perche: "You liked: {x}", nota: "Based on how you rated your nights. It stays on your phone.", azzera: "Reset my tastes" }
  };
  function tx(k) { return TESTI[app.lang() === "en" ? "en" : "it"][k]; }

  function gusto() {
    try { var g = JSON.parse(localStorage.getItem(GUSTO) || "null"); return g && g.v === 1 ? g : null; } catch (err) { return null; }
  }
  function valore(g, tipo, chiave) {
    var gruppo = g[tipo];
    if (!chiave || !gruppo || !Object.prototype.hasOwnProperty.call(gruppo, chiave)) return 0;
    var n = Number(gruppo[chiave]) || 0;
    return Math.max(-TETTO, Math.min(TETTO, n)) * PESI[tipo];
  }

  // Quanto la serata somiglia a quelle piaciute, e il motivo che pesa di più.
  function punti(e, g) {
    var v = { locale: valore(g, "locale", e.venue), genere: valore(g, "genere", e.genre), sezione: valore(g, "sezione", e.section) };
    var motivo = null;
    ["genere", "locale", "sezione"].forEach(function (k) { if (v[k] > 0 && (!motivo || v[k] > v[motivo])) motivo = k; });
    return { n: v.locale + v.genere + v.sezione, motivo: motivo };
  }
  function nomeMotivo(e, motivo) {
    if (motivo === "genere") return app.genreLabel(e.genre);
    if (motivo === "locale") return app.shortPlace(e.where);
    return app.sectionLabel(e);
  }

  // Le migliori: prima chi somiglia di più, a parità la più vicina. Una sola per locale.
  function scegli(serate, g) {
    if (!g || serate.length < MINIMO) return [];
    var visti = {};
    return serate.map(function (e, i) { var p = punti(e, g); return { e: e, i: i, n: p.n, motivo: p.motivo }; })
      .filter(function (x) { return x.n >= SOGLIA && x.motivo && nomeMotivo(x.e, x.motivo); })
      .sort(function (a, b) { return b.n - a.n || a.i - b.i; })
      .filter(function (x) {
        var dove = x.e.venue || app.shortPlace(x.e.where) || x.e.title;
        if (visti[dove]) return false;
        visti[dove] = 1;
        return true;
      })
      .slice(0, QUANTE)
      .sort(function (a, b) { return a.i - b.i; }); // si leggono in ordine di giorno
  }

  // Oggi e i prossimi giorni, senza cinema, prove, serate già in evidenza o già salvate.
  function candidate(oggi) {
    var t = app.romeToday(), tutte = oggi.map(function (e) { return { e: e, day: t }; });
    for (var n = 1; n <= GIORNI; n++) {
      var d = app.addDays(t, n);
      app.dedupe(app.announcedOn(d)).forEach(function (e) { tutte.push({ e: e, day: d }); });
    }
    var evid = app.featuredTodayKeys();
    return tutte.filter(function (x) {
      return x.e.section !== "cinema" && x.e.kind !== "demo" && !app.isSaved(x.e) &&
        !app.eventKeys(x.e).some(function (k) { return evid[k]; });
    });
  }

  function render(oggi, filtro) {
    var box = document.getElementById("perte");
    if (!box || !app) return;
    box.textContent = "";
    box.hidden = true;
    var g = gusto();
    if (!g || filtro !== "tutti") return;
    var cand = candidate(oggi), giorno = cand.map(function (x) { return x.day; });
    var scelte = scegli(cand.map(function (x) { return x.e; }), g);
    if (!scelte.length) return;
    var el = app.el, t = app.romeToday();
    box.setAttribute("aria-label", tx("h"));
    box.appendChild(el("h2", null, tx("h")));
    scelte.forEach(function (x) {
      var d = giorno[x.i], dopo = d > t;
      var riga = el("div", "perte-it");
      var perche = el("p", "perte-perche");
      var quando = dopo ? app.weekendDay(d) : app.todayWord("todayW");
      perche.appendChild(el("b", null, quando.charAt(0).toUpperCase() + quando.slice(1)));
      perche.appendChild(document.createTextNode(" · " + tx("perche").replace("{x}", function () { return nomeMotivo(x.e, x.motivo); })));
      riga.appendChild(perche);
      var c = app.card(x.e, dopo ? app.weekendDay(d) : null, false);
      // La stessa serata è anche nella lista: i link condivisi devono trovare quella.
      c.removeAttribute("data-slug");
      c.removeAttribute("data-row-slug");
      c.addEventListener("click", function () { app.trackPath("clic/per-te"); });
      riga.appendChild(c);
      box.appendChild(riga);
    });
    var piede = el("p", "perte-nota", tx("nota"));
    var az = el("button", "perte-az", tx("azzera"));
    az.type = "button";
    az.addEventListener("click", function () {
      try { localStorage.removeItem(GUSTO); } catch (err) {}
      app.trackPath("clic/per-te/azzera");
      box.textContent = "";
      box.hidden = true;
    });
    piede.appendChild(az);
    box.appendChild(piede);
    box.hidden = false;
  }

  window.KairosPerTe = {
    collega: function (ponte) { app = ponte; },
    // Per il sito da computer: le serate scelte, con il motivo.
    scelte: function (oggi) {
      try {
        var g = gusto(); if (!g) return [];
        var c = candidate(oggi);
        return scegli(c.map(function (x) { return x.e; }), g).map(function (x) { return { e: x.e, g: c[x.i].day, perche: tx("perche").replace("{x}", function () { return nomeMotivo(x.e, x.motivo); }) }; });
      } catch (err) { return []; }
    },
    render: function (oggi, filtro) {
      try { render(oggi, filtro); } catch (err) {
        var b = document.getElementById("perte");
        if (b) { b.textContent = ""; b.hidden = true; }
      }
    }
  };
})();
