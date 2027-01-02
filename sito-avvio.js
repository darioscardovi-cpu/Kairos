/* Kairos · sito-avvio.js (26/12): riconosce chi apre Kairos dal computer e gli dà il sito (sito.js e sito.css).
   Telefoni e tablet non scaricano niente di tutto questo: per loro resta l'app, uguale a prima.
   Si carica nel <head> prima di tema.js e senza defer, così la pagina non mostra l'app per un attimo.
   Se un pezzo del sito non arriva, si ricarica la pagina con l'app.
   ?versione=telefono fa vedere l'app anche dal computer, ?versione=auto torna alla scelta automatica. */
(function () {
  "use strict";
  var html = document.documentElement, FILE = { css: "sito.css?v=1", js: ["sito.js?v=1", "sito-pagine.js?v=2"] };
  var CHIAVE = "kairos-versione", ROTTO = "kairos-sito-rotto", ATTESA = 9000;

  // Computer = mouse o touchpad. La larghezza della finestra non conta: chi la tiene stretta è comunque al computer.
  function computer() {
    var u = navigator.userAgent || "";
    if (/bot|crawl|spider|lighthouse|preview|Android|iPhone|iPad|iPod|Mobile/i.test(u)) return false;
    if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return false; // iPad che si presenta come Mac
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches && Math.max(screen.width, screen.height) >= 900;
  }
  function scelta() {
    var q = new URLSearchParams(location.search).get("versione"), v = null;
    try {
      if (q === "telefono" || q === "computer") localStorage.setItem(CHIAVE, q);
      if (q === "auto") localStorage.removeItem(CHIAVE);
      v = localStorage.getItem(CHIAVE);
      // Dopo un caricamento andato male si resta sull'app per un minuto, poi si riprova il sito.
      if (Date.now() - Number(sessionStorage.getItem(ROTTO) || 0) < 60000) return "telefono";
    } catch (err) {}
    return v || q;
  }
  var v, si = false;
  try { v = scelta(); si = v === "computer" || (v !== "telefono" && computer()); } catch (err) {}
  if (!si) return;

  // Che pagina è: le due aree riservate cambiano solo impaginazione, le altre prendono testata e fondo del sito.
  var pagina = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
  html.classList.add("sito", "sito-" + pagina);
  var velo = document.createElement("style");
  if (pagina !== "admin") { velo.textContent = "html.sito{background:#0A0A0A}html.sito:not(.sito-ok) body{visibility:hidden}"; document.head.appendChild(velo); }

  var pronti = 0, timer = 0, finito = false;
  function rotto() {
    if (finito) return;
    finito = true;
    clearTimeout(timer);
    var ricarica = false;
    try { sessionStorage.setItem(ROTTO, String(Date.now())); ricarica = !!sessionStorage.getItem(ROTTO); } catch (err) {}
    if (ricarica) { location.reload(); return; }
    html.classList.remove("sito", "sito-" + pagina);
  }
  // La pagina si scopre quando ci sono lo stile e il primo disegno.
  function pronto() {
    if (finito || ++pronti < 2) return;
    finito = true;
    clearTimeout(timer);
    html.classList.add("sito-ok");
  }
  window.KairosAvvio = { pagina: pagina, pronto: pronto, rotto: rotto };
  timer = setTimeout(rotto, ATTESA);
  // Chi cambia pagina mentre carica interrompe i file: non è un guasto.
  window.addEventListener("pagehide", function () { finito = finito || !html.classList.contains("sito-ok"); clearTimeout(timer); });
  var css = document.createElement("link");
  css.rel = "stylesheet"; css.href = FILE.css; css.onload = pronto; css.onerror = rotto;
  document.head.appendChild(css);
  if (pagina === "gestione" || pagina === "admin") { pronto(); return; }
  // Si scaricano subito, ma partono a pagina letta: sito.js usa i testi delle guide e quello che offre app.js.
  if (pagina === "locali") FILE.js.splice(1, 0, "trova.js?v=1", "generi.js?v=1", "dress.js?v=1", "tipi.js?v=1", "aggiungi.js?v=2", "umano.js?v=2", "manda.js?v=3"); // la via sulla mappa e l'invio: se mancano, il modulo va lo stesso con la mail
  if (pagina === "index") FILE.js.splice(1, 0, "sito-mappa.js?v=1"); // la pagina «Mappa»: se manca, il resto va lo stesso
  FILE.js.forEach(function (f) {
    var l = document.createElement("link");
    l.rel = "preload"; l.as = "script"; l.href = f;
    document.head.appendChild(l);
  });
  document.addEventListener("DOMContentLoaded", function () {
    FILE.js.forEach(function (f) {
      var s = document.createElement("script");
      s.src = f; s.async = false; if (!/^(trova|generi|dress|tipi|aggiungi|umano|manda|sito-mappa)\.js/.test(f)) s.onerror = rotto;
      document.head.appendChild(s);
    });
  });
})();
