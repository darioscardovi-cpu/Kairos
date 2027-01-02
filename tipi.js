/* Kairos · tipi.js (27/12): che evento è. Prima il tipo, poi la voce che dipende dal tipo.
   Musica usa i generi di generi.js; le altre voci stanno solo qui. «Altro» si scrive a mano e non diventa un filtro.
   Se questo file manca, il modulo resta con «Tipo di evento» e «Genere» di prima. */
(function () {
  "use strict";
  // [id, IT, EN, nome della seconda tendina IT, EN, voci [IT, EN, genere di Kairos se c'è già]]
  var TIPI = [
    ["musica", "Musica", "Music", "Genere", "Genre", null],
    ["sport", "Sport", "Sport", "Disciplina", "Sport", [["Calcio", "Football"], ["Padel", "Padel"], ["Tennis", "Tennis"], ["Basket", "Basketball"], ["Pallavolo", "Volleyball"], ["Corsa", "Running"], ["Ciclismo", "Cycling"], ["Vela", "Sailing"], ["Kitesurf", "Kitesurfing"], ["Partita sullo schermo", "Match on screen"]]],
    ["aperto", "All'aperto", "Outdoors", "Attività", "Activity", [["Trekking", "Hiking"], ["Escursione in barca", "Boat trip"], ["Giro in bici", "Bike ride"], ["Kayak e sup", "Kayak & SUP"], ["Snorkeling e immersioni", "Snorkelling & diving"], ["Yoga", "Yoga"], ["Visita guidata", "Guided tour"]]],
    ["cibo", "Cibo e vino", "Food & wine", "Cosa si fa", "What's on", [["Aperitivo", "Aperitivo"], ["Cena a tema", "Themed dinner"], ["Degustazione", "Tasting"], ["Sagra", "Food festival"], ["Street food", "Street food"], ["Brunch", "Brunch"]]],
    ["cultura", "Cultura e spettacolo", "Culture & shows", "Cosa si vede", "What's on", [["Mostra", "Exhibition"], ["Teatro", "Theatre"], ["Cinema", "Cinema"], ["Libri e incontri", "Books & talks"], ["Cabaret e comicità", "Comedy", "cabaret"], ["Danza", "Dance"]]],
    ["famiglia", "Famiglia e bambini", "Family & kids", "Cosa si fa", "What's on", [["Laboratorio", "Workshop"], ["Spettacolo per bambini", "Kids' show"], ["Festa", "Party"], ["Mercatino", "Market"], ["Giochi", "Games"]]],
    ["altro", "Altro, lo scrivo io", "Other, I'll type it", "Che cos'è", "What is it", []]
  ];
  // Kairos resta l'app per uscire: si parte da questi. Per aprire un altro tipo si aggiunge qui il suo id.
  var APERTI = ["musica", "cibo", "altro"];
  var ALTRO = "+", FUORI = ["sport", "cabaret"]; // generi che non sono musica
  function opzione(v, t) { var o = document.createElement("option"); o.value = v; o.textContent = t; return o; }
  function etichetta(nome) { var l = document.createElement("label"), s = document.createElement("span"); s.textContent = nome; l.appendChild(s); return { nodo: l, nome: s }; }
  function tipo(id) { return TIPI.filter(function (t) { return t[0] === id; })[0]; }
  function pulito(t) { return String(t || "").replace(/\s+/g, " ").trim(); }

  // b: i dati del modulo. Scrive b.cosa (il tipo), b.voce (testo in italiano) e b.genere (solo se è un genere di Kairos).
  // generi: [[famiglia, [[id, nome]]]], quelli di generi.js. k.veste(nome): l'etichetta del modulo che lo usa. k.cambia(): a ogni scelta.
  function crea(b, lingua, generi, k) {
    k = k || {};
    var en = lingua === "en" ? 1 : 0, veste = k.veste || etichetta, chi = document.createElement("select"), cosa = document.createElement("select"), mano = document.createElement("input");
    chi.name = "cosa"; cosa.name = "voce"; mano.name = "voceMano"; mano.type = "text"; mano.maxLength = 40;
    mano.placeholder = ["Scrivi che cos'è", "Type what it is"][en]; mano.setAttribute("aria-label", mano.placeholder);
    chi.appendChild(opzione("", ["Scegli", "Choose"][en]));
    TIPI.forEach(function (t) { if (APERTI.indexOf(t[0]) >= 0) chi.appendChild(opzione(t[0], t[1 + en])); });
    var primo = veste(["Tipo di evento", "Event type"][en], "cosa"), secondo = veste("", "voce");
    primo.nodo.appendChild(chi); secondo.nodo.appendChild(cosa); secondo.nodo.appendChild(mano);
    if (k.classe) [chi, cosa, mano].forEach(function (x) { x.className = k.classe; });
    function dati() { return tipo(b.cosa); }
    // Un tipo non ancora aperto passa in «Altro», con il suo nome già scritto.
    function aperto() {
      if (!b.cosa || APERTI.indexOf(b.cosa) >= 0) return;
      b.voce = b.voce || (dati() || [])[1] || ""; b.cosa = "altro"; b.altro = "1";
    }
    function riempi() {
      var t = dati(); chi.value = b.cosa || ""; cosa.textContent = "";
      secondo.nodo.style.display = t ? "" : "none";
      if (!t) return;
      secondo.nome.textContent = t[3 + en];
      cosa.appendChild(opzione("", ["Nessuno, o non lo so", "None, or not sure"][en]));
      if (t[5]) t[5].forEach(function (v) { cosa.appendChild(opzione(v[0], v[en])); });
      else generi.forEach(function (f) {
        var voci = f[1].filter(function (g) { return FUORI.indexOf(g[0]) < 0; }); if (!voci.length) return;
        var g = document.createElement("optgroup"); g.label = f[0]; voci.forEach(function (v) { g.appendChild(opzione(v[0], v[1])); }); cosa.appendChild(g);
      });
      cosa.appendChild(opzione(ALTRO, ["Altro, lo scrivo io", "Other, I'll type it"][en]));
      cosa.value = b.altro ? ALTRO : t[5] ? b.voce || "" : b.genere || "";
      if (cosa.selectedIndex < 0) cosa.value = "";
      mano.value = b.altro ? b.voce || "" : ""; mano.style.display = b.altro ? "" : "none";
      cosa.style.display = b.cosa === "altro" ? "none" : "";
    }
    function svuota() { b.voce = ""; b.genere = ""; b.altro = b.cosa === "altro" ? "1" : ""; }
    function avvisa() { if (k.cambia) k.cambia(); }
    chi.addEventListener("change", function () { b.cosa = chi.value; b.letta = ""; svuota(); riempi(); avvisa(); });
    cosa.addEventListener("change", function () {
      var t = dati(), v = cosa.value; svuota();
      if (v === ALTRO) b.altro = "1";
      else if (!t[5]) b.genere = v;
      else { b.voce = v; b.genere = (t[5].filter(function (x) { return x[0] === v; })[0] || [])[2] || ""; }
      riempi(); if (v === ALTRO) mano.focus(); avvisa();
    });
    mano.addEventListener("input", function () { b.voce = mano.value; b.genere = ""; avvisa(); });
    // Dati già salvati (evento da cambiare, bozza): si capisce se la voce era scritta a mano.
    if (b.cosa && b.altro === undefined) { var t0 = dati(); b.altro = b.cosa === "altro" || t0 && b.voce && !(t0[5] || []).some(function (x) { return x[0] === b.voce; }) ? "1" : ""; }
    if (b.cosa && b.letta === undefined) b.letta = b.categoria || "";
    aperto(); riempi();
    return {
      primo: primo.nodo, secondo: secondo.nodo, scelta: chi, mano: mano,
      // Quello che si legge sulla locandina: riempie solo se la persona non ha già scelto.
      letto: function (l) {
        if (b.cosa) return;
        b.letta = l.categoria || ""; b.voce = ""; b.genere = ""; b.altro = "";
        if (l.genere === "sport") { b.cosa = "sport"; b.genere = "sport"; }
        else if (l.genere === "cabaret") { b.cosa = "cultura"; b.voce = "Cabaret e comicità"; b.genere = "cabaret"; }
        else if (l.genere) { b.cosa = "musica"; b.genere = l.genere; }
        else if (l.categoria === "cultura") b.cosa = "cultura";
        else if (l.categoria === "aperitivo") b.cosa = "cibo";
        else if (l.categoria === "club") b.cosa = "musica";
        aperto(); riempi();
      },
      // Manca la parola quando si è scelto «Altro».
      manca: function () { return !!b.altro && pulito(b.voce).length < 2; },
      // Dove va nell'app: il momento lo dice l'orario; club e cultura solo se li dice la locandina. L'ultima parola è di chi approva.
      categoria: function (dallOra) { return b.letta === "club" && b.cosa === "musica" || b.letta === "cultura" && b.cosa !== "musica" ? b.letta : dallOra; },
      manda: function () { return { cosa: b.cosa || "", voce: pulito(b.voce), genere: b.genere || "" }; },
      nomi: function () { var t = dati(); return t ? [t[1 + en], t[3 + en], b.altro ? pulito(b.voce) : cosa.value ? cosa.options[cosa.selectedIndex].textContent : ""] : ["", "", ""]; }
    };
  }
  window.KairosTipi = { tipi: TIPI, aperti: APERTI, crea: crea, nome: function (id) { return (tipo(id) || [])[1] || ""; } };
})();
