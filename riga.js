/* Kairos · riga.js (25/12): la riga sotto «Si esce?» c'è solo quando serve.
   Ci sono serate: niente riga, i tasti salgono. Nessuna serata oggi: una frase a effetto.
   Genere senza serate, mattina prima delle 12, prossimo weekend: una riga corta.
   Dati vecchi, senza rete o errore: li scrive app.js, come sempre.
   Se questo file manca, app.js e mese.js scrivono la riga completa di prima. */
(function () {
  "use strict";
  // Scrive la riga; senza testo la toglie. grande = la frase a effetto.
  function scrivi(p, testo, grande) {
    p.textContent = testo || "";
    p.hidden = !testo;
    p.classList.remove("riga-attesa");
    p.classList.toggle("riga-vuota", !!(testo && grande));
  }
  // «aggiornato alle 19:02», piccolo in fondo alla pagina.
  function aggiornato(testo) {
    var p = document.getElementById("aggiornato");
    if (p) scrivi(p, testo);
  }
  window.KairosRiga = { scrivi: scrivi, aggiornato: aggiornato };
})();
