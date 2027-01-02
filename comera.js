/* Kairos · comera.js (21/12): «Com'era?». Il giorno dopo una serata salvata col cuore,
   in cima alla Home: «Com'era?» con 5 stelline, e sotto «Non ci sono andato».
   - Il gusto resta sul telefono (localStorage "kairos-gusto"): lo usa «Per te» (perte.js).
   - A Kairos arriva solo la serata e il voto, senza nome né numero (Supabase, com_era_rispondi):
     servirà ai numeri per i locali, sempre sommati.
   Pacchetto a parte: si carica prima di app.js e offre window.KairosComEra.
   Se non si carica, l'app funziona lo stesso, senza la domanda. */
(function () {
  "use strict";
  var app = null;
  var SB = "https://mjpyyvculoxcpdsymezd.supabase.co/rest/v1/rpc/com_era_rispondi";
  var KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica
  var DA = "kairos-comera", FATTE = "kairos-comera-fatte", GUSTO = "kairos-gusto", CODICE = "kairos-comera-codice";
  var GIORNI = 3; // si chiede per 3 giorni, poi la domanda sparisce da sola

  var TESTI = {
    it: { lab: "Com'era?", ieri: "Ieri", no: "Non ci sono andato", stella: "1 stella", stelle: "{n} stelle",
      grazie: "Grazie. Kairos impara cosa ti piace.", graziePoi: "Grazie. Alla prossima.", chiudi: "Non chiedermelo" },
    en: { lab: "How was it?", ieri: "Yesterday", no: "I didn't go", stella: "1 star", stelle: "{n} stars",
      grazie: "Thanks. Kairos learns what you like.", graziePoi: "Thanks. Next time, then.", chiudi: "Don't ask me" }
  };
  var STELLA = '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>';
  var X_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

  function leggi(k, vuoto) {
    try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? vuoto : v; } catch (err) { return vuoto; }
  }
  function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (err) {} }
  function lingua() { var l = app && app.lang ? app.lang() : "it"; return l === "en" ? "en" : "it"; }
  function tx(k) { return TESTI[lingua()][k]; }
  function oggi() { return app.romeToday(); }
  function primaDi(iso, n) {
    var p = iso.split("-").map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] - n)).toISOString().slice(0, 10);
  }

  // Prende dalle serate salvate quelle appena passate, prima che «Le mie serate» le tolga.
  function raccogli() {
    var t = oggi(), da = leggi(DA, []), fatte = leggi(FATTE, []);
    if (!Array.isArray(da)) da = [];
    if (!Array.isArray(fatte)) fatte = [];
    var ci = {};
    da.forEach(function (x) { if (x && x.k) ci[x.k] = 1; });
    leggi("kairos-salvate", []).forEach(function (s) {
      if (!s || !s.k || !s.title || !s.day || ci[s.k] || fatte.indexOf(s.k) >= 0) return;
      if (s.day >= t || s.day < primaDi(t, GIORNI)) return;
      da.push({ k: s.k, title: s.title, where: s.where || "", day: s.day, eid: s.eid || null,
        venue: s.venue || null, genre: s.genre || null, section: s.section || null });
      ci[s.k] = 1;
    });
    da = da.filter(function (x) { return x && x.day && x.day < t && x.day >= primaDi(t, GIORNI) && fatte.indexOf(x.k) < 0; });
    scrivi(DA, da.slice(-10));
    return da;
  }
  function chiusa(k) {
    var fatte = leggi(FATTE, []);
    if (!Array.isArray(fatte)) fatte = [];
    if (fatte.indexOf(k) < 0) fatte.push(k);
    scrivi(FATTE, fatte.slice(-60));
    scrivi(DA, leggi(DA, []).filter(function (x) { return x && x.k !== k; }));
  }

  // Il gusto sul telefono: 5 stelle +2, 4 +1, 3 niente, 2 -1, 1 -2; niente se non ci è andato.
  function impara(s, voto) {
    var peso = voto ? voto - 3 : 0;
    if (!peso) return;
    var g = leggi(GUSTO, null);
    if (!g || g.v !== 1) g = { v: 1, sezione: {}, genere: {}, locale: {} };
    [["sezione", s.section], ["genere", s.genre], ["locale", s.venue]].forEach(function (p) {
      if (p[1]) g[p[0]][p[1]] = (g[p[0]][p[1]] || 0) + peso;
    });
    scrivi(GUSTO, g);
  }
  function codice() {
    try {
      var c = localStorage.getItem(CODICE);
      if (c && /^[0-9a-f]{32}$/.test(c)) return c;
      var a = new Uint8Array(16);
      window.crypto.getRandomValues(a);
      c = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem(CODICE, c);
      return c;
    } catch (err) { return null; }
  }
  function manda(s, voto) {
    var c = codice();
    if (!c || !window.fetch) return;
    try {
      fetch(SB, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: KEY },
        body: JSON.stringify({ p_codice: c, p_giorno: s.day, p_eid: s.eid, p_titolo: s.title, p_venue: s.venue,
          p_genere: s.genre, p_sezione: s.section, p_voto: voto }),
        keepalive: true
      }).catch(function () { /* facoltativo: il gusto è già salvato sul telefono */ });
    } catch (err) {}
  }

  function el(tag, cls, text) { return app.el(tag, cls, text); }
  function render() {
    var box = document.getElementById("comera");
    if (!box || !app) return;
    var da = raccogli();
    box.textContent = "";
    if (!da.length) { box.hidden = true; return; }
    da.sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : 0; });
    var s = da[0];
    var card = el("div", "comera-box");
    var testa = el("div", "comera-testa");
    testa.appendChild(el("span", "comera-lab", tx("lab")));
    var x = el("button", "comera-x");
    x.type = "button";
    x.innerHTML = X_SVG;
    x.setAttribute("aria-label", tx("chiudi"));
    x.addEventListener("click", function () { chiusa(s.k); app.trackPath("comera/chiusa"); render(); });
    testa.appendChild(x);
    card.appendChild(testa);
    card.appendChild(el("b", "comera-tit", s.title));
    var quando = s.day === primaDi(oggi(), 1) ? tx("ieri") : app.weekendDay(s.day);
    var luogo = app.shortPlace(s.where);
    card.appendChild(el("span", "comera-dove", quando + (luogo ? " · " + luogo : "")));
    function risposta(voto) {
      chiusa(s.k);
      impara(s, voto);
      manda(s, voto);
      app.trackPath("comera/" + voto);
      setTimeout(function () {
        card.textContent = "";
        card.appendChild(el("p", "comera-ok", tx(voto ? "grazie" : "graziePoi")));
        setTimeout(render, 2500);
      }, voto ? 350 : 0);
    }
    var bott = el("div", "comera-b");
    var stelle = [];
    for (var n = 1; n <= 5; n++) (function (n) {
      var b = el("button", "comera-st");
      b.type = "button";
      b.innerHTML = STELLA;
      b.setAttribute("aria-label", n === 1 ? tx("stella") : tx("stelle").replace("{n}", n));
      b.addEventListener("click", function () {
        if (card.classList.contains("fatto")) return;
        card.classList.add("fatto");
        stelle.forEach(function (x, i) { x.classList.toggle("on", i < n); });
        risposta(n);
      });
      stelle.push(b);
      bott.appendChild(b);
    })(n);
    card.appendChild(bott);
    var no = el("button", "comera-no", tx("no"));
    no.type = "button";
    no.addEventListener("click", function () {
      if (card.classList.contains("fatto")) return;
      card.classList.add("fatto");
      risposta(0);
    });
    card.appendChild(no);
    box.appendChild(card);
    box.hidden = false;
  }

  window.KairosComEra = {
    collega: function (ponte) { app = ponte; try { raccogli(); } catch (err) {} },
    render: function () { try { render(); } catch (err) { var b = document.getElementById("comera"); if (b) b.hidden = true; } },
    // Per «Per te», più avanti: il gusto salvato su questo telefono.
    gusto: function () { return leggi(GUSTO, null); }
  };
})();
