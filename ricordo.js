/* Kairos: si ricorda le ultime correzioni (admin e fogli Google) già scaricate.
   Alla riapertura le serate si vedono subito, già corrette; quelle nuove arrivano intanto
   e la lista cambia solo se è cambiato qualcosa.
   Una fonte che non risponde non cancella il ricordo: vale l'ultima buona, al massimo 7 giorni.
   Senza questo file l'app aspetta le correzioni come prima. */
(function () {
  "use strict";
  var CHIAVE = "kairos-correzioni";
  var QUANTE = 5;                    // in evidenza, correzioni, approvati, aggiunti, admin
  var DURA_MS = 7 * 86400000;

  // [{ quando: ms, righe: [...] }] per ogni fonte; null dove non c'è niente di valido.
  function memoria() {
    var ora = Date.now(), dati = null, out = [];
    try { dati = JSON.parse(window.localStorage.getItem(CHIAVE)); } catch (err) { /* niente ricordo */ }
    for (var i = 0; i < QUANTE; i++) {
      var x = Array.isArray(dati) ? dati[i] : null;
      out.push(x && Array.isArray(x.righe) && x.quando <= ora && ora - x.quando < DURA_MS ? x : null);
    }
    return out;
  }

  // Le righe da mostrare subito, o null se manca anche una sola fonte (allora si aspetta come prima).
  function leggi() {
    var m = memoria();
    return m.every(Boolean) ? m.map(function (x) { return x.righe; }) : null;
  }

  // Arrivano le righe nuove: si salvano, e dove una fonte non ha risposto valgono le ultime buone.
  function aggiorna(nuove) {
    var m = memoria(), ora = Date.now();
    var tutte = nuove.map(function (righe, i) {
      return righe.fallito ? m[i] : { quando: ora, righe: righe };
    });
    try { window.localStorage.setItem(CHIAVE, JSON.stringify(tutte)); } catch (err) { /* memoria piena o chiusa: si va avanti */ }
    return tutte.map(function (x) { return x ? x.righe : []; });
  }

  window.KairosRicordo = { leggi: leggi, aggiorna: aggiorna };
})();
