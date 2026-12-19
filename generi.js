/* Kairos · catalogo dei generi musicali (17/12/2026).
   Un posto solo per l'elenco: lo usano l'app (filtro ed etichetta) e l'admin (menu).
   Le regole che scelgono il genere di una serata sono nel bot (costa_today/genere.py):
   id ed etichette devono restare uguali ai suoi (tests/test_generi_catalogo.py).
   Le icone sono costanti scritte qui (linea, spessore 2), mai dati delle serate. */
(function () {
  "use strict";
  // Famiglie nell'ordine in cui compaiono.
  var FAMIGLIE = [
    ["ballare", "Da ballare", "Dancing"],
    ["vivo", "Dal vivo", "Live"],
    ["epoche", "Revival e altro", "Revival & more"],
    ["spettacolo", "Spettacolo", "Shows"]
  ];
  // [id, etichetta IT, etichetta EN, famiglia, icona]. L'ordine è quello dei filtri.
  var ELENCO = [
    ["house", "House", "House", "ballare", '<path d="M4 14v-4M8 18V6M12 15V9M16 20V4M20 14v-4"/>'],
    ["techno", "Techno", "Techno", "ballare", '<path d="M3 12h3l2-6 4 12 2-6h7"/>'],
    ["afrohouse", "Afro house", "Afro house", "ballare", '<ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v11c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 9l14 7M19 9L5 16"/>'],
    ["commerciale", "Commerciale", "Chart hits", "ballare", '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M7 8l9-5"/><circle cx="15.5" cy="14" r="2.5"/><path d="M6.5 12.5h3M6.5 15.5h3"/>'],
    ["reggaeton", "Reggaeton", "Reggaeton", "ballare", '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>'],
    ["trap", "Trap", "Trap", "ballare", '<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="14" r="3.5"/><circle cx="12" cy="7" r="1"/>'],
    ["hiphop", "Hip hop e rap", "Hip hop & rap", "ballare", '<circle cx="15.5" cy="8.5" r="4.5"/><path d="M12.3 11.7L4.5 19.5"/><path d="M6 21l-2.5-2.5"/>'],
    ["latino", "Latino", "Latin", "ballare", '<ellipse cx="8" cy="7" rx="3.5" ry="4.5"/><path d="M8 11.5V21"/><ellipse cx="16.5" cy="9" rx="3.5" ry="4.5"/><path d="M16.5 13.5V21"/>'],
    ["disco", "Disco e funk", "Disco & funk", "ballare", '<circle cx="12" cy="13" r="7"/><path d="M12 2v4M5 13h14M12 6c-2.5 2-2.5 12 0 14M12 6c2.5 2 2.5 12 0 14"/>'],
    ["djset", "DJ set", "DJ set", "ballare", '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="11" cy="12" r="4.5"/><circle cx="11" cy="12" r="1"/><path d="M18 7v6l-2 2"/>'],
    ["rock", "Rock", "Rock", "vivo", '<path d="M13 2L5 13h6l-1 9 8-12h-6l1-8z"/>'],
    ["metal", "Metal", "Metal", "vivo", '<path d="M12 22c4 0 7-2.7 7-6.5 0-3.5-2.5-5.5-3.5-8.5-1 2-2 3-3.5 3.5C12 7 11 4 8.5 2 8.5 6 5 9 5 15.5 5 19.3 8 22 12 22z"/>'],
    ["punk", "Punk", "Punk", "vivo", '<circle cx="18" cy="6" r="3"/><path d="M15.9 8.1L5 19M16.5 9.5L7 19"/><circle cx="4.5" cy="19.5" r="1.5"/>'],
    ["indie", "Indie e alternative", "Indie & alternative", "vivo", '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><circle cx="16" cy="11" r="2"/><path d="M10 11h4M6 19l2-4h8l2 4"/>'],
    ["pop", "Pop", "Pop", "vivo", '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/>'],
    ["italiana", "Musica italiana", "Italian music", "vivo", '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],
    ["cantautori", "Cantautori", "Singer-songwriters", "vivo", '<path d="M20 4C14 4 8 8 6 16l-2 4"/><path d="M20 4c0 7-5 12-12 12"/>'],
    ["acustico", "Acustico", "Acoustic", "vivo", '<path d="M14.5 4.5l5 5M16 3l5 5"/><path d="M17 7l-4.5 4.5"/><path d="M11 9.5a4.5 4.5 0 0 0-6.4 6.4l2.5 2.5a4.5 4.5 0 0 0 6.4-6.4z"/><circle cx="9.5" cy="14.5" r="1"/>'],
    ["jazz", "Jazz", "Jazz", "vivo", '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
    ["blues", "Blues", "Blues", "vivo", '<path d="M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z"/>'],
    ["soul", "Soul e R&B", "Soul & R&B", "vivo", '<rect x="8" y="2" width="8" height="12" rx="4"/><path d="M8 7h8M8 10h8M12 14v5M8 21h8"/>'],
    ["reggae", "Reggae e ska", "Reggae & ska", "vivo", '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 6v2M5.6 9.6L7 11M18.4 9.6L17 11M3 14h2M19 14h2"/>'],
    ["swing", "Swing", "Swing", "vivo", '<path d="M12 12L4 7v10zM12 12l8-5v10z"/><circle cx="12" cy="12" r="1.5"/>'],
    ["gospel", "Gospel", "Gospel", "vivo", '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>'],
    ["tributi", "Tributi e cover", "Tributes & covers", "vivo", '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'],
    ["live", "Live band", "Live band", "vivo", '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>'],
    ["revival", "Anni 70-80-90", "70s-80s-90s", "epoche", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 6.5a5.5 5.5 0 0 1 5.5 5.5"/>'],
    ["duemila", "Anni 2000", "2000s", "epoche", '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M7 7h10M11 18h2"/>'],
    ["sperimentale", "Psichedelica e sperimentale", "Psychedelic & experimental", "epoche", '<path d="M12 12a1.5 1.5 0 0 1 1.5 1.5A3 3 0 0 1 10.5 16.5 4.5 4.5 0 0 1 6 12a6 6 0 0 1 6-6 7.5 7.5 0 0 1 7.5 7.5A9 9 0 0 1 10.5 22.5"/>'],
    ["classica", "Classica e lirica", "Classical & opera", "epoche", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v9M12 5v9M16 5v9M8 14v5M12 14v5M16 14v5"/>'],
    ["show", "Dinner show", "Dinner show", "spettacolo", '<path d="M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z"/><path d="M18 14l.8 2.2L21 17l-2.2.8L18 20l-.8-2.2L15 17l2.2-.8z"/>'],
    ["cabaret", "Cabaret e comicità", "Comedy", "spettacolo", '<circle cx="12" cy="12" r="9"/><path d="M8 14a4 4 0 0 0 8 0M9 9h.01M15 9h.01"/>'],
    ["karaoke", "Karaoke", "Karaoke", "spettacolo", '<rect x="2" y="3" width="20" height="13" rx="2"/><path d="M6 8h8M6 11h5M16 21v-4M13 21h6"/>'],
    ["sport", "Sport", "Sport", "spettacolo", '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4.3 3.1-1.6 5h-5.4l-1.6-5z"/><path d="M12 3v4.5M16.3 10.6l4.3-1.4M14.7 15.6l2.6 3.6M9.3 15.6l-2.6 3.6M7.7 10.6L3.4 9.2"/>']
  ];
  // Nomi di prima del 17/12 (dati vecchi ancora in giro): portano al genere nuovo più vicino.
  var VECCHI = { elettronica: "house", urban: "reggaeton" };
  // "Musica dal vivo" nell'app: tutta la famiglia Dal vivo, più classica e dinner show.
  var VIVO_ANCHE = ["classica", "show"];

  var perId = {};
  ELENCO.forEach(function (g) { perId[g[0]] = { id: g[0], it: g[1], en: g[2], famiglia: g[3], icona: g[4] }; });

  function id(key) {
    var k = VECCHI[key] || key;
    return perId[k] ? k : "";
  }
  window.KairosGeneri = {
    famiglie: FAMIGLIE.map(function (f) { return { id: f[0], it: f[1], en: f[2] }; }),
    ordine: ELENCO.map(function (g) { return g[0]; }),
    id: id,
    dati: function (key) { return perId[id(key)] || null; },
    etichetta: function (key, lingua) { var g = perId[id(key)]; return g ? g[lingua === "en" ? "en" : "it"] : ""; },
    icona: function (key) { var g = perId[id(key)]; return g ? g.icona : ""; },
    dalVivo: function (key) { var g = perId[id(key)]; return !!g && (g.famiglia === "vivo" || VIVO_ANCHE.indexOf(g.id) >= 0); }
  };
})();
