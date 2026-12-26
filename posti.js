// Kairos · posti massimi per serata, nella scheda del locale della pagina admin.
// Il limite lo controlla il database (supabase/posti_serata.sql). Se la funzione non c'è
// o non risponde, il riquadro non compare e il resto della pagina va come prima.
(function () {
  "use strict";
  function n(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function persone(k) { return k === 1 ? "1 persona" : k + " persone"; }

  // ponte: { leggi(), salva(posti), giorno(iso), senzaRete(errore) }
  function riquadro(nome, ponte) {
    var d = n("div", "ad-posti"); d.hidden = true;
    var lab = n("label", "ad-posti-l");
    lab.appendChild(n("span", null, "Posti massimi per serata"));
    var inp = n("input"); inp.type = "text"; inp.inputMode = "numeric"; inp.maxLength = 4; inp.autocomplete = "off";
    inp.placeholder = "Nessun limite"; inp.setAttribute("aria-label", "Posti massimi per serata di " + nome);
    lab.appendChild(inp); d.appendChild(lab);
    d.appendChild(n("p", "ad-nota", "Quante persone possono prenotare da Kairos in una serata. Vuoto = nessun limite."));
    var b = n("button", "ad-btn", "Salva posti"); b.type = "button"; d.appendChild(b);
    var msg = n("p", "ad-msg"); msg.setAttribute("role", "status"); d.appendChild(msg);
    var elenco = n("div", "ad-posti-s"); d.appendChild(elenco);
    var serate = [];

    function disegna(posti) {
      elenco.textContent = "";
      serate.forEach(function (s) {
        var k = Number(s.persone) || 0, r = n("div", "ad-posti-r");
        r.appendChild(n("span", null, ponte.giorno(s.giorno)));
        r.appendChild(n("span", posti && k >= posti ? "ad-posti-pieno" : null, posti ? k + " su " + posti + (k >= posti ? " · al completo" : "") : persone(k)));
        elenco.appendChild(r);
      });
    }
    b.addEventListener("click", function () {
      var v = inp.value.trim(), k = v === "" ? null : Number(v);
      if (v !== "" && (!/^\d{1,4}$/.test(v) || k < 1 || k > 5000)) {
        msg.className = "ad-msg ad-err"; msg.textContent = "Scrivi un numero da 1 a 5000, o lascia vuoto."; inp.focus(); return;
      }
      b.disabled = true; b.textContent = "Salvo…"; msg.textContent = "";
      ponte.salva(k).then(function () {
        msg.className = "ad-msg ad-ok";
        msg.textContent = k ? "Salvato · vale da subito per le nuove richieste." : "Salvato · nessun limite.";
        disegna(k);
      }).catch(function (e) {
        msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (ponte.senzaRete(e) ? "senza connessione" : e.message);
      }).then(function () { b.disabled = false; b.textContent = "Salva posti"; });
    });
    ponte.leggi().then(function (r) {
      if (!r) return;
      serate = r.serate || [];
      inp.value = r.posti ? String(r.posti) : "";
      disegna(r.posti || null);
      d.hidden = false;
    }).catch(function () {});
    return d;
  }
  window.KairosPosti = { riquadro: riquadro };
})();
