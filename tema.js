/* Tema di Kairos: chiaro dall'alba al tramonto di Olbia, scuro il resto.
   Chi usa l'app può fissarlo col tasto sole/luna (automatico → chiaro → scuro).
   Si carica nel <head> senza defer, così la pagina non lampeggia. */
(function () {
  "use strict";
  var LAT = 40.9236, LON = 9.4964;          // Olbia
  var CHIAVE = "kairos-tema";               // "chiaro" | "scuro"; assente = automatico
  var GIORNO = 86400000;
  var rad = Math.PI / 180;
  var html = document.documentElement;
  var timer = null;

  // Alba e tramonto (ms UTC) del giorno UTC che contiene `ms`. Formula NOAA semplificata: errore di 1-2 minuti.
  function sole(ms) {
    var J = Math.floor(ms / GIORNO) + 2440588;          // giorno giuliano, a mezzogiorno UTC
    var n = J - 2451545 + 0.0008;
    var Js = n - LON / 360;
    var M = (357.5291 + 0.98560028 * Js) % 360;
    var C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    var L = (M + C + 180 + 102.9372) % 360;
    var Jt = 2451545 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    var dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    var w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec)));
    var mezz = (Jt - 2440587.5) * GIORNO, meta = w / rad / 360 * GIORNO;
    return { alba: mezz - meta, tramonto: mezz + meta };
  }

  // { chiaro: vero/falso, cambio: ms del prossimo passaggio }
  function stato(ms) {
    var s = sole(ms);
    if (ms < s.alba) return { chiaro: false, cambio: s.alba };
    if (ms < s.tramonto) return { chiaro: true, cambio: s.tramonto };
    return { chiaro: false, cambio: sole(ms + GIORNO).alba };
  }

  function scelta() {
    try { var v = window.localStorage.getItem(CHIAVE); return v === "chiaro" || v === "scuro" ? v : "auto"; }
    catch (err) { return "auto"; }
  }

  function applica() {
    var ora = Date.now(), st = stato(ora), sc = scelta();
    var tema = sc === "auto" ? (st.chiaro ? "chiaro" : "scuro") : sc;
    // Il sito per computer è sempre scuro (26/12); Kairos Locali tiene il suo tasto.
    if (html.classList.contains("sito") && !html.classList.contains("sito-gestione")) tema = "scuro";
    html.setAttribute("data-tema", tema);
    html.style.colorScheme = tema === "chiaro" ? "light" : "dark";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", tema === "chiaro" ? "#FFFFFF" : "#0A0A0A");
    aggiornaTasto();
    clearTimeout(timer);
    if (sc === "auto") timer = setTimeout(applica, Math.min(st.cambio - ora + 1000, 6 * 3600000));
  }

  var TESTI = {
    it: { auto: "Tema automatico: chiaro di giorno, scuro dopo il tramonto", chiaro: "Tema sempre chiaro", scuro: "Tema sempre scuro",
          tasto: "Cambia tema. Ora: " },
    en: { auto: "Automatic theme: light by day, dark after sunset", chiaro: "Always light theme", scuro: "Always dark theme",
          tasto: "Change theme. Now: " }
  };
  function testi() { return TESTI[html.lang === "en" ? "en" : "it"]; }

  var ICONE = {
    auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
    chiaro: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    scuro: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'
  };
  var NS = "http://www.w3.org/2000/svg";

  function disegna(btn, sc) {
    // Le icone sono nostre e fisse: le costruiamo da un modello, mai da testo esterno.
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", "20"); svg.setAttribute("height", "20"); svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
    var tmp = new DOMParser().parseFromString('<svg xmlns="' + NS + '">' + ICONE[sc] + "</svg>", "image/svg+xml").documentElement;
    while (tmp.firstChild) svg.appendChild(document.importNode(tmp.firstChild, true)), tmp.removeChild(tmp.firstChild);
    while (btn.firstChild) btn.removeChild(btn.firstChild);
    btn.appendChild(svg);
  }

  function aggiornaTasto() {
    var btn = document.getElementById("tema-btn");
    if (!btn) return;
    var sc = scelta(), T = testi();
    if (btn.getAttribute("data-scelta") !== sc) { disegna(btn, sc); btn.setAttribute("data-scelta", sc); }
    btn.setAttribute("aria-label", T.tasto + T[sc]);
    btn.setAttribute("title", T[sc]);
  }

  var msgTimer = null;
  function avviso(testo) {
    var el = document.getElementById("tema-msg");
    if (!el) {
      el = document.createElement("div");
      el.id = "tema-msg"; el.className = "tema-msg"; el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = testo;
    el.classList.add("on");
    clearTimeout(msgTimer);
    msgTimer = setTimeout(function () { el.classList.remove("on"); }, 2600);
  }

  function cambia() {
    var prossimo = { auto: "chiaro", chiaro: "scuro", scuro: "auto" }[scelta()];
    try {
      if (prossimo === "auto") window.localStorage.removeItem(CHIAVE);
      else window.localStorage.setItem(CHIAVE, prossimo);
    } catch (err) { /* senza memoria vale solo finché la pagina è aperta */ }
    applica();
    avviso(testi()[prossimo]);
  }

  applica();

  document.addEventListener("DOMContentLoaded", function () {
    var btn = document.getElementById("tema-btn");
    if (btn) btn.addEventListener("click", cambia);
    aggiornaTasto();
    // La lingua la cambia app.js: quando cambia, rifacciamo l'etichetta.
    if (window.MutationObserver) new MutationObserver(aggiornaTasto).observe(html, { attributes: true, attributeFilter: ["lang"] });
  });
  // Al ritorno sull'app (telefono in tasca per ore) il timer può non essere scattato.
  document.addEventListener("visibilitychange", function () { if (!document.hidden) applica(); });
  // Un'altra scheda ha cambiato la scelta.
  window.addEventListener("storage", function (e) { if (e.key === CHIAVE) applica(); });

  window.KairosTema = { sole: sole, stato: stato, applica: applica };
})();
