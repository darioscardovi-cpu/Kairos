/* Kairos · numeri.js (21/12): i numeri per i locali, in Kairos Locali (sezione Numeri).
   Da «Com'era?» e da «Ci andiamo?», ultimi 90 giorni, solo le serate del locale.
   Solo somme anonime: un numero compare con almeno 3 risposte (lo decide Supabase, locale_numeri).
   Pacchetto a parte: si carica prima di gestione.js e offre window.KairosNumeri.
   Se non si carica, o se Supabase non risponde, la sezione Numeri resta com'era. */
(function () {
  "use strict";
  var cache = null; // { quando, dati }: Numeri si ridisegna ogni 10 secondi, i dati bastano ogni 5 minuti
  var GIORNI = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
  var STELLA = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>';

  function n(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function num(x) { return Number(x).toLocaleString("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function voti(k) { return k + (k === 1 ? " voto" : " voti"); }
  function giorno(iso) {
    try { return new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z")); } catch (e) { return iso; }
  }
  function genere(k) {
    var G = window.KairosGeneri;
    return (G && G.etichetta(k, "it")) || k;
  }
  function sez(titolo, nota) {
    var s = n("div", "g-sez"); s.appendChild(n("h2", null, titolo)); if (nota) s.appendChild(n("span", null, nota)); return s;
  }
  function kpi(righe) {
    var k = n("div", "g-kpi");
    righe.forEach(function (x) { var d = n("div"); d.appendChild(n("b", null, x[0])); d.appendChild(n("span", null, x[1])); k.appendChild(d); });
    return k;
  }
  function riga(sinistra, destra) {
    var r = n("div", "nu-riga");
    r.appendChild(n("span", "nu-t", sinistra));
    var v = n("span", "nu-v");
    var s = n("span", "nu-st"); s.innerHTML = STELLA; v.appendChild(s);
    v.appendChild(document.createTextNode(destra));
    r.appendChild(v);
    return r;
  }

  function mostra(dove, d) {
    dove.textContent = "";
    dove.appendChild(sez("Com'era, per chi c'è stato", "ultimi 90 giorni"));
    if (d.poche || d.risposte == null) {
      dove.appendChild(n("p", "g-nota", "Ancora poche risposte. Il giorno dopo la serata Kairos chiede «Com'era?» a chi l'aveva salvata: i numeri compaiono da 3 risposte in su."));
    } else {
      var righe = [];
      if (d.media != null) righe.push([num(d.media), "stelle in media (" + voti(d.voti) + ")"]);
      righe.push([Math.round(100 * d.andati / d.risposte) + "%", "di chi aveva salvato la serata ci è andato"]);
      dove.appendChild(kpi(righe));
      if (d.serate && d.serate.length) {
        dove.appendChild(n("h3", "nu-h", "Le serate più piaciute"));
        var l = n("div", "nu-lista");
        d.serate.forEach(function (s) { l.appendChild(riga(giorno(s.giorno) + " · " + (s.titolo || "Serata"), num(s.media) + " · " + voti(s.voti))); });
        dove.appendChild(l);
      }
      if (d.giorni && d.giorni.length) {
        dove.appendChild(n("h3", "nu-h", "I giorni migliori"));
        var g = n("div", "nu-lista");
        d.giorni.forEach(function (x) { g.appendChild(riga(GIORNI[x.dow] || "", num(x.media) + " · " + voti(x.voti))); });
        dove.appendChild(g);
      }
      if (d.generi && d.generi.length) {
        dove.appendChild(n("h3", "nu-h", "I generi più piaciuti"));
        var ge = n("div", "nu-lista");
        d.generi.forEach(function (x) { ge.appendChild(riga(genere(x.genere), num(x.media) + " · " + voti(x.voti))); });
        dove.appendChild(ge);
      }
    }
    if (d.persone_gruppi != null) {
      dove.appendChild(sez("«Ci andiamo?»", "anche le prossime serate"));
      dove.appendChild(kpi([[String(d.persone_gruppi), "persone hanno detto «ci sono»"], [String(d.gruppi), d.gruppi === 1 ? "gruppo di amici" : "gruppi di amici"]]));
    }
    dove.appendChild(n("p", "g-nota", "Solo somme anonime: un numero compare quando ci sono almeno 3 risposte, mai la risposta di una persona sola. Vedete solo le vostre serate."));
  }

  // Disegna i numeri in fondo a «box». rpc è quella di gestione.js (con l'accesso del locale).
  function disegna(box, rpc) {
    var dove = n("section", "nu");
    dove.setAttribute("aria-label", "Com'era e Ci andiamo");
    box.appendChild(dove);
    if (cache && Date.now() - cache.quando < 5 * 60000) { mostra(dove, cache.dati); return true; }
    dove.hidden = true;
    rpc("locale_numeri").then(function (d) {
      if (!d || typeof d !== "object") return;
      cache = { quando: Date.now(), dati: d };
      if (!dove.isConnected) return;
      mostra(dove, d);
      dove.hidden = false;
    }).catch(function () { /* Supabase non risponde o file non applicato: resta il resto della pagina */ });
    return true;
  }

  window.KairosNumeri = { disegna: disegna, dimentica: function () { cache = null; } };
})();
