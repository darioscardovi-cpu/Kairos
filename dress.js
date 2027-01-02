/* Kairos · dress.js (27/12): il dress code si sceglie da un elenco pronto o si scrive a mano.
   L'elenco sta solo qui; lo usano il modulo del sito (sito-pagine.js) e «Aggiungi un evento» (aggiungi.js).
   Il valore resta nel campo di testo: se questo file manca, il campo si scrive a mano e basta. */
(function () {
  "use strict";
  var VOCI = [["Casual", "Casual"], ["Smart casual", "Smart casual"], ["Elegante", "Smart"], ["Da sera", "Evening wear"],
    ["Total white", "All white"], ["Total black", "All black"], ["In maschera", "Costume"], ["Da spiaggia", "Beachwear"]];
  var ALTRO = "+";
  function trova(t) {
    t = String(t || "").replace(/\s+/g, " ").trim().toLowerCase();
    var v = VOCI.filter(function (x) { return x[0].toLowerCase() === t || x[1].toLowerCase() === t; })[0];
    return v ? v[0] : "";
  }
  // campo: la casella di testo, già dentro la sua etichetta. Le mette davanti la tendina e la mostra solo con «Altro».
  function collega(campo, lingua) {
    var en = lingua === "en" ? 1 : 0, s = document.createElement("select"), scelgo = false;
    s.className = campo.className;
    [["", ["Nessuno", "None"][en]]].concat(VOCI.map(function (x) { return [x[0], x[en]]; }), [[ALTRO, ["Altro, lo scrivo io", "Other, I'll type it"][en]]]).forEach(function (x) {
      var o = document.createElement("option"); o.value = x[0]; o.textContent = x[1]; s.appendChild(o);
    });
    campo.setAttribute("aria-label", ["Scrivi il dress code", "Type the dress code"][en]);
    campo.parentNode.insertBefore(s, campo);
    function mostra() { campo.style.display = s.value === ALTRO ? "" : "none"; }
    function allinea() {
      if (scelgo || document.activeElement === campo) return;
      var v = trova(campo.value);
      if (v) campo.value = v;
      s.value = v || (campo.value.trim() ? ALTRO : "");
      mostra();
    }
    function avvisa() { scelgo = true; campo.dispatchEvent(new Event("input", { bubbles: true })); scelgo = false; }
    s.addEventListener("change", function () {
      campo.value = s.value === ALTRO ? "" : s.value;
      mostra(); avvisa();
      if (s.value === ALTRO) campo.focus();
    });
    // La lettura della locandina scrive nel campo: «TOTAL WHITE» diventa la voce dell'elenco.
    campo.addEventListener("input", function () { var c = campo.value; allinea(); if (campo.value !== c) avvisa(); });
    allinea();
    return s;
  }
  window.KairosDress = { voci: VOCI, trova: trova, collega: collega };
})();
