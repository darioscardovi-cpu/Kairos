/* Kairos: legge data/events.json (scritto dal bot ogni giorno alle 12)
   e featured.json (eventi in evidenza a pagamento, modificato a mano). */
(function () {
  "use strict";

  var ENDED_AFTER_MIN = 120; // un evento si considera finito 2 ore dopo l'ultimo orario
  // Foglio Google "Kairos – In evidenza", scheda Pubblico pubblicata come CSV.
  // Vuoto = si usa solo featured.json.
  // Foglio "Kairos – Eventi del bot" pubblicato: correzioni di Dario ed eventi dubbi approvati.
  var CORREZIONI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=2&single=true&output=csv";
  var AGGIUNTI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=6&single=true&output=csv";
  var APPROVATI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=3&single=true&output=csv";
  var FEATURED_SHEET_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTALvdD8JVT2I9tFnykuW6KL7sUDWw3Aovoah5ZajkMxWXXgrAYG68N16pR_SgR3JfwMqQHLgu3me7F/pub?gid=2&single=true&output=csv";
  var state = { data: null, featured: [], filter: "tutti" };

  // ---- Lingua: italiano o inglese --------------------------------------
  var I18N = {
    it: {
      title: "Cosa fare oggi a Olbia",
      sched: "Nuovi eventi ogni giorno alle 12 · gio–sab anche alle 19",
      loading: "Carico gli eventi…",
      updated: "aggiornato alle",
      staleTitle: "Non ancora aggiornato a oggi",
      stale: "Qui sotto ci sono gli eventi già annunciati per oggi. Il programma completo arriva alle 12.",
      loadError: "Non riesco a caricare gli eventi in questo momento. Riprova tra poco.", offTitle: "Sei offline", offSub: "Questa è l'ultima lista salvata{t}: si aggiorna da sola quando torna la rete.", offAt: ", aggiornata alle {h}",
      all: "Tutti", tonight: "Stasera",
      sec_day: "Giorno", sec_aperitivo: "Aperitivo & cena", weekendTitle: "Questo weekend", wkNights: "serate già annunciate", wkNight: "serata già annunciata", wkAt: "alle", sec_night: "Dopocena & notte", sec_club: "Club", sec_cultura: "Cultura", sec_cinema: "Cinema",
      today: "Oggi", also: "anche", poster: "Locandina",
      seePost: "Vedi il post", tickets: "Orari e biglietti", details: "Dettagli", directions: "Come arrivare", instT: "Metti Kairos sul telefono", instA: "Apri gli eventi di oggi con un tocco, come un'app.", instGo: "Installa", instIos: "Tocca {S} <b>Condividi</b> qui sotto, poi <b>Aggiungi alla schermata Home</b>.", instHow: "Come si fa", instClose: "Chiudi", report: "Segnala un errore", sharedGone: "L'evento che ti hanno mandato non è più in programma: ecco cosa c'è oggi a Olbia.", share: "Condividi", calendar: "Calendario", shareAt: "alle", shareAsk: "Ci andiamo? 👀", tonight: "Stasera", todayW: "Oggi",
      featured: "IN EVIDENZA",
      conCena: "Con cena",
      conPranzo: "Con pranzo",
      story: "Storia", storyTitle: "Condividi nella tua storia", storyWait: "Preparo l'immagine…",
      storyHelp: "Link già copiato: in Instagram aggiungi lo sticker Link e incolla.",
      storyShare: "Condividi su Instagram", storyDownload: "Scarica l'immagine", storyFail: "Non sono riuscito a preparare l'immagine. Riprova.",
      storyBook: "Prenota su Kairos", storyMore: "Scopri su Kairos",
      deskTag: "LIVE, CLUB, CULTURA E CINEMA A OLBIA", deskSub: "Ogni giorno, gratis · kairosolbia.it", deskPhone: "Kairos è fatto per il telefono", deskScan: "Inquadra il codice con la fotocamera", deskGo: "Continua sul computer →",
      cineToday: "Al cinema oggi", cineFilm: "film", cineFrom: "dalle",
      dayTitle: "La storia di oggi", dayHead: "OGGI A OLBIA", dayMore: "e altre {n} su Kairos", dayCinema: "Cinema Teatro Olbia · {n} film", dayLink: "Manda solo il link",
      emptyEnded: "Per oggi gli eventi di questa categoria sono finiti. I nuovi arrivano domani alle 12.",
      emptyNone: "Per ora tutto tranquillo: nessun evento segnalato.",
      founder: "Diventa Founder", founderSub: "Kairos è gratis per tutti: aiutaci a tenerlo vivo",
      install: "Metti Kairos sul telefono",
      venueQ: "Hai un locale a Olbia?", venueLink: "Metti il tuo evento in evidenza", promoTitle: "Hai un locale o organizzi un evento?", promoText: "Metti la tua serata in evidenza: compare in cima a Kairos, prima di tutto il resto.", promoBtn: "Scopri come", slotTitle: "Qui potrebbe esserci la tua serata", slotText: "Metti il tuo evento in evidenza su Kairos",
      by: "un progetto di", monthTitle: "Questo mese a Olbia", monthShort: "Questo mese", monthChip: "Mese", wkChip: "Weekend", wkViewTitle: "Questo weekend a Olbia", featChip: "In evidenza", featViewTitle: "In evidenza a Olbia", featEmpty: "Per ora nessun evento in evidenza.", wkEmpty: "Per ora nessuna serata annunciata per il weekend.", wkNextTitle: "Il prossimo weekend", wkNextViewTitle: "Il prossimo weekend a Olbia", wkNextEmpty: "Le serate del prossimo weekend escono di solito da mercoledì.", wkSeeMonth: "Intanto guarda il Mese", monthTeaser: "appuntamenti in arrivo", monthOne: "appuntamento in arrivo", monthThisWeek: "Questa settimana", monthNextWeek: "Settimana prossima", monthLater: "Più avanti", monthBack: "Oggi", monthEmpty: "Per ora nessun appuntamento annunciato.", shareApp: "Condividi Kairos", qrApp: "Mostra il QR di Kairos", qrTitle: "Inquadra e apri Kairos", qrSub: "kairosolbia.it · cosa fare oggi a Olbia", close: "Chiudi", shareAppText: "Guarda Kairos: ogni giorno cosa fare a Olbia, serate, eventi e cinema. Gratis", filtersLabel: "Filtra gli eventi", featuredLabel: "In evidenza",
      home: "Kairos, pagina iniziale", telegram: "Apri il canale Kairos su Telegram",
      langLabel: "Lingua", bookable: "Prenota", discover: "Scopri"
    },
    en: {
      title: "What to do in Olbia today",
      sched: "New events every day at 12 noon · Thu–Sat also at 7 pm",
      loading: "Loading events…",
      updated: "updated at",
      staleTitle: "Not updated for today yet",
      stale: "Below are the events already announced for today. The full programme arrives at noon.",
      loadError: "We can't load the events right now. Please try again shortly.", offTitle: "You're offline", offSub: "This is the last saved list{t}: it updates by itself when you're back online.", offAt: ", updated at {h}",
      all: "All", tonight: "Tonight",
      sec_day: "Daytime", sec_aperitivo: "Aperitivo & dinner", weekendTitle: "This weekend", wkNights: "nights already announced", wkNight: "night already announced", wkAt: "at", sec_night: "Late night", sec_club: "Clubs", sec_cultura: "Culture", sec_cinema: "Cinema",
      today: "Today", also: "also", poster: "Poster",
      seePost: "See the post", tickets: "Times & tickets", details: "Details", directions: "Get directions", instT: "Add Kairos to your phone", instA: "Open today's events with one tap, like an app.", instGo: "Install", instIos: "Tap {S} <b>Share</b> below, then <b>Add to Home Screen</b>.", instHow: "How to", instClose: "Close", report: "Report a mistake", sharedGone: "The event you were sent is no longer on: here's what's on in Olbia today.", share: "Share", calendar: "Calendar", shareAt: "at", shareAsk: "Shall we go? 👀", tonight: "Tonight", todayW: "Today",
      featured: "FEATURED",
      conCena: "With dinner",
      conPranzo: "With lunch",
      story: "Story", storyTitle: "Share to your story", storyWait: "Preparing the image…",
      storyHelp: "Link already copied: in Instagram add the Link sticker and paste.",
      storyShare: "Share on Instagram", storyDownload: "Download image", storyFail: "Couldn't prepare the image. Please try again.",
      storyBook: "Book on Kairos", storyMore: "Discover on Kairos",
      deskTag: "LIVE MUSIC, CLUBS, CULTURE AND CINEMA IN OLBIA", deskSub: "Every day, free · kairosolbia.it", deskPhone: "Kairos is made for your phone", deskScan: "Point your camera at the code", deskGo: "Continue on this computer →",
      cineToday: "At the cinema today", cineFilm: "films", cineFrom: "from",
      dayTitle: "Today's story", dayHead: "TODAY IN OLBIA", dayMore: "and {n} more on Kairos", dayCinema: "Cinema Teatro Olbia · {n} films", dayLink: "Just send the link",
      emptyEnded: "Today's events in this category are over. New ones arrive tomorrow at noon.",
      emptyNone: "All quiet for now: no events listed.",
      founder: "Become a Founder", founderSub: "Kairos is free for everyone: help us keep it alive",
      install: "Add Kairos to your phone",
      venueQ: "Own a venue in Olbia?", venueLink: "Feature your event", promoTitle: "Own a venue or organising an event?", promoText: "Feature your night: it shows at the top of Kairos, before everything else.", promoBtn: "Find out how", slotTitle: "Your night could be here", slotText: "Feature your event on Kairos",
      by: "a project by", monthTitle: "This month in Olbia", monthShort: "This month", monthChip: "Month", wkChip: "Weekend", wkViewTitle: "This weekend in Olbia", featChip: "Featured", featViewTitle: "Featured in Olbia", featEmpty: "No featured events right now.", wkEmpty: "No nights announced for the weekend yet.", wkNextTitle: "Next weekend", wkNextViewTitle: "Next weekend in Olbia", wkNextEmpty: "Next weekend's nights usually come out from Wednesday.", wkSeeMonth: "Meanwhile, see the month", monthTeaser: "events coming up", monthOne: "event coming up", monthThisWeek: "This week", monthNextWeek: "Next week", monthLater: "Later on", monthBack: "Today", monthEmpty: "Nothing announced yet.", shareApp: "Share Kairos", qrApp: "Show the Kairos QR code", qrTitle: "Scan to open Kairos", qrSub: "kairosolbia.it · what to do in Olbia today", close: "Close", shareAppText: "Check out Kairos: what to do in Olbia every day, nights out, events and cinema. Free", filtersLabel: "Filter events", featuredLabel: "Featured",
      home: "Kairos, home page", telegram: "Open the Kairos channel on Telegram",
      langLabel: "Language", bookable: "Book", discover: "See more"
    }
  };

  function detectLang() {
    try {
      var saved = window.localStorage.getItem("kairos-lang");
      if (saved === "it" || saved === "en") return saved;
    } catch (err) { /* storage non disponibile */ }
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "it";
    return /^it/i.test(nav) ? "it" : "en";
  }

  var lang = detectLang();

  function t(key) {
    var table = I18N[lang] || I18N.it;
    return table[key] != null ? table[key] : (I18N.it[key] != null ? I18N.it[key] : key);
  }

  function applyStatic() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (node) {
      node.textContent = t(node.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (node) {
      node.setAttribute("aria-label", t(node.getAttribute("data-i18n-aria")));
    });
    document.querySelectorAll("[data-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false");
    });
    document.title = "Kairos · " + t("title");
  }

  function setLang(next) {
    lang = next === "en" ? "en" : "it";
    try { window.localStorage.setItem("kairos-lang", lang); } catch (err) { /* ok */ }
    applyStatic();
    if (state.data) { renderMeta(); render(); }
  }

  function dateLabel(iso) {
    var d = new Date(iso + "T12:00:00Z");
    if (isNaN(d)) return iso;
    var label = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", {
      weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Rome"
    }).format(d);
    return label.charAt(0).toUpperCase() + label.slice(1);
  }

  function sectionLabel(e) {
    var key = "sec_" + (e.section || "");
    return (I18N[lang] && I18N[lang][key]) || e.section_label || "";
  }

  var $ = function (id) { return document.getElementById(id); };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function safeUrl(value) {
    if (typeof value !== "string") return null;
    if (/^https?:\/\//i.test(value)) return value;
    if (/^img\/[A-Za-z0-9._-]+$/.test(value)) return "data/" + value;
    return null;
  }

  function romeToday() {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit"
    }).format(new Date());
    return parts; // formato AAAA-MM-GG
  }

  // Data/ora di un orario "HH:MM" del giorno dell'evento, con il fuso dell'evento.
  function dateAt(event, hhmm) {
    var offset = (event.start || "").slice(16) || "+01:00";
    var day = (event.start || "").slice(0, 10);
    var clean = String(hhmm).slice(0, 5);
    var d = new Date(day + "T" + clean + ":00" + offset);
    return isNaN(d) ? null : d;
  }

  function lastTime(event) {
    if (!event.times || !event.times.length) return null;
    var last = event.times[event.times.length - 1];
    var end = String(last).split("–")[1];
    var d = dateAt(event, end || last);
    // "23:00–02:00": la fine è la notte dopo, non la mattina dello stesso giorno.
    var start = new Date(event.start);
    if (d && !isNaN(start) && d.getTime() < start.getTime()) d = new Date(d.getTime() + 86400000);
    return d;
  }

  // Serate dopo mezzanotte (5/12): "sabato ore 00:30" è la notte di sabato.
  // La giornata di una serata va dalle 05:00 alle 05:00 (come nel bot, costa_today/giornata.py).
  var FINE_NOTTE = "05:00";
  // Giorno della serata: e.day se c'è, altrimenti dall'orario vero (prima delle 05:00 = sera prima).
  // Solo con i dati nuovi del bot (bandierina "giornata"): prima le 00:30 erano già il giorno giusto.
  function serataDay(e, data) {
    if (e.day) return e.day;
    var s = String(e.start || ""), d = s.slice(0, 10), hm = s.slice(11, 16);
    var nuovi = (data || state.data || {}).giornata;
    if (d && hm && !e.all_day && hm < FINE_NOTTE && nuovi) d = addDays(d, -1);
    return d;
  }
  // Orario vero di una serata del giorno "day" alle "hh": le ore piccole sono il giorno dopo.
  function serataStart(day, hh) {
    var d = hh && hh < FINE_NOTTE ? addDays(day, 1) : day;
    return d + "T" + (hh || "12:00") + ":00+01:00";
  }

  function isEnded(event) {
    if (!state.data || state.data.date !== romeToday()) return false;
    var last = lastTime(event);
    if (!last) return false;
    return Date.now() > last.getTime() + ENDED_AFTER_MIN * 60000;
  }

  function isTonight(event) {
    if (event.section === "night" || event.section === "club") return true;
    return (event.times || []).some(function (t) { return String(t).slice(0, 5) >= "18:00"; });
  }

  // Prima del giro delle 12 i dati sono di ieri: al posto degli eventi di ieri mostra
  // quelli già annunciati per oggi (dal weekend e dal mese).
  function announcedToday() {
    var d = state.data, today = romeToday(), seen = {};
    if (!d) return [];
    return [].concat(d.weekend || [], d.month || []).filter(function (e) {
      if (!e || e.day !== today || !e.title) return false;
      var k = (e.title + "|" + (e.where || "")).toLowerCase();
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    }).sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
  }

  function visibleEvents() {
    if (!state.data) return [];
    if (state.data.date !== romeToday()) return announcedToday();
    return state.data.events.filter(function (e) { return !isEnded(e); });
  }

  var SECTION_ORDER = ["day", "aperitivo", "night", "club", "cultura", "cinema"];

  function filterDefs(events) {
    var defs = [
      { id: "tutti", label: t("all"), test: function () { return true; } },
      { id: "stasera", label: t("tonight"), test: isTonight }
    ];
    SECTION_ORDER.forEach(function (key) {
      var sample = events.filter(function (e) { return e.section === key; })[0];
      if (sample) defs.push({ id: key, label: sectionLabel(sample), test: function (e) { return e.section === key; } });
    });
    return defs;
  }

  function renderFilters(events) {
    var box = $("filters");
    box.textContent = "";
    var defs = filterDefs(events);
    if (!defs.some(function (d) { return d.id === state.filter; })) state.filter = "tutti";
    defs.forEach(function (d) {
      var count = events.filter(d.test).length;
      if (d.id !== "tutti" && count === 0) return;
      var b = el("button", "chip", d.label);
      b.type = "button";
      b.setAttribute("aria-pressed", d.id === state.filter ? "true" : "false");
      b.appendChild(el("span", "n", String(count)));
      b.addEventListener("click", function () { state.filter = d.id; render(); });
      box.appendChild(b);
    });
    var seg = $("when-seg");
    if (seg) { seg.textContent = ""; seg.appendChild(whenSeg("oggi")); }
    return defs.filter(function (d) { return d.id === state.filter; })[0];
  }

  // Oggi · Weekend · Mese: i tre tasti in alto (anche nelle pagine Weekend e Mese).
  function whenSeg(active) {
    var frag = document.createDocumentFragment();
    [["oggi", t("monthBack")], ["weekend", t("wkChip")], ["mese", t("monthChip")]].forEach(function (c) {
      var b = el("button", c[0] === active ? "on" : "", c[1]);
      b.type = "button";
      b.setAttribute("aria-pressed", c[0] === active ? "true" : "false");
      b.addEventListener("click", function () {
        if (c[0] === active) return;
        if (c[0] === "oggi") {
          if (location.hash) { try { history.back(); return; } catch (err) {} }
          closeMonth();
          return;
        }
        trackPath("clic/" + c[0] + "/categoria");
        if (document.body.classList.contains("show-month")) {
          try { history.replaceState({ mese: 1 }, "", "#" + c[0]); } catch (err) {}
          openMonth(false, c[0]);
        } else {
          openMonth(true, c[0]);
        }
      });
      frag.appendChild(b);
    });
    return frag;
  }

  // Conta i clic sui link degli eventi (GoatCounter, senza cookie): servono a
  // mostrare ai locali quante persone hanno aperto il loro evento.
  function slug(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "evento";
  }

  // "Come arrivare": apre Mappe su iPhone/iPad, Google Maps altrove.
  var PIN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  function mapsUrl(where) {
    var place = String(where || "").replace(/\s+/g, " ").trim();
    if (!place) return null;
    // Luogo troppo vago (solo il paese): meglio nessun pulsante che un posto sbagliato.
    if (/^(olbia|porto rotondo|pittulongu|golfo aranci|san pantaleo)$/i.test(place)) return null;
    var query = /olbia|porto rotondo|pittulongu|golfo aranci|san pantaleo|porto san paolo|arzachena|san teodoro/i.test(place)
      ? place : place + ", Olbia";
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return ios
      ? "https://maps.apple.com/?q=" + encodeURIComponent(query)
      : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
  }
  var SHARE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 8l5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';
  var CAL_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M12 13v5M9.5 15.5h5"/></svg>';
  var CLOCK_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var SITE = "https://kairosolbia.it/";
  var IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function eventTime(e) {
    return e.times && e.times.length ? e.times[0] : "";
  }

  // "Condividi": menu del telefono (WhatsApp, Instagram…), altrimenti WhatsApp.
  // In inglese la cartolina è quella inglese: e/<slug>.html?v=… → e/<slug>-en.html?v=…
  function shareLang(share) {
    return lang === "en" ? String(share).replace(/^(e\/[a-z0-9-]+)\.html/, "$1-en.html") : share;
  }
  function shareEvent(e) {
    var time = eventTime(e);
    var hour = time ? parseInt(time, 10) : 12;
    var when = (hour >= 18 ? t("tonight") : t("todayW")) + (time ? " " + t("shareAt") + " " + time : "");
    if (e.day && e.day > romeToday()) {
      var long = weekendDay(e.day, true);
      when = long.charAt(0).toUpperCase() + long.slice(1) + (time ? " " + t("wkAt") + " " + time : "");
    }
    // Messaggio che invita: domanda, quando e cosa, dove. L'anteprima (cartolina) la aggiunge il link.
    var place = shortPlace(e.where);
    var text = t("shareAsk") + "\n" + when + " · " + e.title + (place ? "\n📍 " + place : "");
    trackPath("clic/condividi/" + slugify(e.title || ""));
    var link = e.share ? SITE + shareLang(e.share) : SITE;
    if (navigator.share) {
      navigator.share({ title: e.title, text: text, url: link }).catch(function () {});
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(text + "\n" + link), "_blank", "noopener");
  }

  // ---- "Storia": immagine verticale per le storie Instagram, disegnata dal telefono ----
  var STORY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><circle cx="12" cy="12" r="3.2"/></svg>';
  var STORY_FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  var TAG_COLORS = { day: "#FFC46B", aperitivo: "#F26B3A", night: "#F5F5F5", club: "#B48CFF", cultura: "#9CC5A1" };

  function storySlug(e) {
    if (e.slug) return e.slug;
    var m = String(e.share || "").match(/e\/([a-z0-9-]+)\.html/);
    return m ? m[1] : "";
  }
  function storyLink(e) {
    var slug = storySlug(e);
    return SITE + "?" + (slug ? "evento=" + slug + "&" : "") + "da=storia";
  }
  function loadImg(src, cors) {
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      var im = new Image();
      if (cors) im.crossOrigin = "anonymous";
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = src;
    });
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrapLines(ctx, text, width, max) {
    var words = String(text || "").split(/\s+/), lines = [], line = "";
    words.forEach(function (w) {
      var test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > width && line) { lines.push(line); line = w; } else { line = test; }
    });
    if (line) lines.push(line);
    if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, "") + "…"; }
    return lines;
  }
  function canBook(e) {
    try { return !!(window.KairosPrenota && window.KairosPrenota.bottone(e, e.day || romeToday())); } catch (err) { return false; }
  }

  function storyBlob(e) {
    var src = safeUrl(e.localImage || e.image);
    var cors = !!src && /^https?:/i.test(src) && src.indexOf(location.origin) !== 0;
    return Promise.all([loadImg(src, cors), loadImg("wordmark.svg?v=1", false)]).then(function (res) {
      var poster = res[0], logo = res[1];
      var W = 1080, H = 1920, c = document.createElement("canvas");
      c.width = W; c.height = H;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
      function drawAll(withPoster) {
        ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
        if (withPoster) {
          // Sfondo: la locandina rimpicciolita e ingrandita = sfocata, poi scurita.
          var small = document.createElement("canvas"); small.width = 27; small.height = 48;
          var sc = small.getContext("2d"), r = Math.max(27 / poster.width, 48 / poster.height);
          sc.drawImage(poster, (27 - poster.width * r) / 2, (48 - poster.height * r) / 2, poster.width * r, poster.height * r);
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
          ctx.drawImage(small, 0, 0, W, H);
          ctx.fillStyle = "rgba(10,10,10,0.62)"; ctx.fillRect(0, 0, W, H);
        }
        // Logo: scritta KAIR●S (wordmark.svg, lettere bianche e punto arancione).
        if (logo) {
          var lh = 60, lw = logo.width && logo.height ? lh * logo.width / logo.height : lh * 5.39;
          ctx.drawImage(logo, 72, 132, lw, lh);
        }
        var y = 290;
        if (withPoster) {
          var s = Math.min(880 / poster.width, 1000 / poster.height), pw = poster.width * s, ph = poster.height * s, px = (W - pw) / 2;
          ctx.save(); roundRect(ctx, px, y, pw, ph, 36); ctx.clip(); ctx.drawImage(poster, px, y, pw, ph); ctx.restore();
          y += ph + 56;
        } else {
          y = 560;
        }
        // Categoria + Con cena/pranzo
        ctx.textBaseline = "middle"; ctx.font = "800 30px " + STORY_FONT;
        var x = 72, label = String(sectionLabel(e) || "").toUpperCase();
        if (label) {
          var tw = ctx.measureText(label).width + 40, color = TAG_COLORS[e.section];
          roundRect(ctx, x, y, tw, 54, 12);
          if (color) { ctx.fillStyle = color; ctx.fill(); ctx.fillStyle = "#0A0A0A"; }
          else { ctx.lineWidth = 3; ctx.strokeStyle = "#F26B3A"; ctx.stroke(); ctx.fillStyle = "#F26B3A"; }
          ctx.fillText(label, x + 20, y + 28);
          x += tw + 14;
        }
        var meal = pastoLabel(e);
        if (meal) {
          meal = meal.toUpperCase(); var mw = ctx.measureText(meal).width + 40;
          roundRect(ctx, x, y, mw, 54, 12); ctx.lineWidth = 3; ctx.strokeStyle = "#F5F5F5"; ctx.stroke();
          ctx.fillStyle = "#F5F5F5"; ctx.fillText(meal, x + 20, y + 28);
        }
        y += label || meal ? 84 : 0;
        ctx.textBaseline = "top"; ctx.font = "800 64px " + STORY_FONT; ctx.fillStyle = "#F5F5F5";
        wrapLines(ctx, e.title, W - 144, 3).forEach(function (l) { ctx.fillText(l, 72, y); y += 76; });
        y += 14;
        var day = e.day || romeToday(), when = weekendDay(day, true);
        when = when.charAt(0).toUpperCase() + when.slice(1) + (eventTime(e) ? " · " + eventTime(e) : "");
        ctx.font = "800 42px " + STORY_FONT; ctx.fillStyle = "#F26B3A"; ctx.fillText(when, 72, y); y += 58;
        if (e.where) {
          ctx.font = "500 38px " + STORY_FONT; ctx.fillStyle = "#C8C8C8";
          wrapLines(ctx, e.where, W - 144, 2).forEach(function (l) { ctx.fillText(l, 72, y); y += 48; });
        }
        y += 42;
        var cta = t(canBook(e) ? "storyBook" : "storyMore");
        ctx.font = "800 40px " + STORY_FONT; var cw = ctx.measureText(cta).width + 72;
        roundRect(ctx, 72, y, cw, 88, 44); ctx.fillStyle = "#F26B3A"; ctx.fill();
        ctx.textBaseline = "middle"; ctx.fillStyle = "#0A0A0A"; ctx.fillText(cta, 108, y + 45);
      }
      function toBlob() {
        return new Promise(function (resolve, reject) {
          try { c.toBlob(function (b) { b ? resolve(b) : reject(new Error("blob")); }, "image/jpeg", 0.9); }
          catch (err) { reject(err); }
        });
      }
      drawAll(!!poster);
      // Locandina di un altro sito che non si lascia copiare: storia senza locandina.
      return toBlob().catch(function () { drawAll(false); return toBlob(); });
    });
  }

  // "La storia di oggi": tutte le serate di oggi in un'immagine per Instagram.
  function dayStoryBlob() {
    var all = visibleEvents().filter(function (e) { return e && e.title && e.kind !== "demo"; });
    var films = all.filter(function (e) { return e.section === "cinema"; });
    var rest = all.filter(function (e) { return e.section !== "cinema"; })
      .sort(function (a, b) { return String(eventTime(a) || "99").localeCompare(String(eventTime(b) || "99")); });
    return loadImg("wordmark.svg?v=1", false).then(function (logo) {
      var W = 1080, H = 1920, c = document.createElement("canvas");
      c.width = W; c.height = H;
      var ctx = c.getContext("2d");
      ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
      if (logo) {
        var lh = 60, lw = logo.width && logo.height ? lh * logo.width / logo.height : lh * 5.39;
        ctx.drawImage(logo, 72, 132, lw, lh);
      }
      ctx.textBaseline = "top";
      ctx.fillStyle = "#F26B3A"; ctx.font = "800 34px " + STORY_FONT;
      var d = weekendDay(romeToday(), true); d = d.charAt(0).toUpperCase() + d.slice(1);
      ctx.fillText(d.toUpperCase(), 72, 280);
      ctx.fillStyle = "#F5F5F5"; ctx.font = "900 112px " + STORY_FONT;
      ctx.fillText(t("dayHead"), 72, 328);
      var y = 500, bottom = 1640, shown = 0;
      function row(time, title, where) {
        ctx.font = "800 44px " + STORY_FONT;
        var lines = wrapLines(ctx, title, W - 144 - 170, 2);
        var h = 26 + lines.length * 54 + (where ? 48 : 0) + 26;
        if (y + h > bottom) return false;
        ctx.fillStyle = "#2A2A2A"; ctx.fillRect(72, y, W - 144, 2);
        var yy = y + 26;
        ctx.fillStyle = "#F26B3A"; ctx.font = "800 44px " + STORY_FONT; if (time) ctx.fillText(time, 72, yy);
        ctx.fillStyle = "#F5F5F5"; ctx.font = "800 44px " + STORY_FONT;
        lines.forEach(function (l) { ctx.fillText(l, 242, yy); yy += 54; });
        if (where) { ctx.fillStyle = "#A8A8A8"; ctx.font = "500 34px " + STORY_FONT; ctx.fillText(wrapLines(ctx, where, W - 144 - 170, 1)[0], 242, yy + 4); }
        y += h;
        return true;
      }
      if (films.length) bottom -= 140;
      for (var i = 0; i < rest.length; i++) {
        var e = rest[i];
        if (!row(eventTime(e), e.title, String(e.where || "").split(/\s[—–-]\s|,/)[0])) break;
        shown++;
      }
      var left = rest.length - shown;
      if (films.length) { bottom += 140; row("", "🎬 " + t("dayCinema").replace("{n}", films.length), ""); }
      if (left > 0) {
        ctx.fillStyle = "#A8A8A8"; ctx.font = "600 36px " + STORY_FONT;
        ctx.fillText(t("dayMore").replace("{n}", left), 72, y + 30); y += 80;
      }
      ctx.fillStyle = "#2A2A2A"; ctx.fillRect(72, y, W - 144, 2);
      var cy = y + 60, cta = t("storyMore");
      ctx.font = "800 44px " + STORY_FONT; var cw = ctx.measureText(cta).width + 80;
      roundRect(ctx, 72, cy, cw, 96, 48); ctx.fillStyle = "#F26B3A"; ctx.fill();
      ctx.textBaseline = "middle"; ctx.fillStyle = "#0A0A0A"; ctx.fillText(cta, 112, cy + 49);
      ctx.textBaseline = "top"; ctx.fillStyle = "#8A8A8A"; ctx.font = "600 34px " + STORY_FONT;
      ctx.fillText("kairosolbia.it", 72, cy + 130);
      return new Promise(function (resolve, reject) {
        try { c.toBlob(function (b) { b ? resolve(b) : reject(new Error("blob")); }, "image/jpeg", 0.9); }
        catch (err) { reject(err); }
      });
    });
  }

  function copyText(text) {
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(function () {}); } catch (err) {}
    return Promise.resolve();
  }

  function openStory(e, opt) {
    opt = opt || {};
    var link = opt.link || storyLink(e);
    var makeBlob = opt.blob || function () { return storyBlob(e); };
    copyText(link);
    trackPath("clic/storia/" + slugify(e.title || ""));
    var back = el("div", "story-back");
    var box = el("div", "story-box");
    box.setAttribute("role", "dialog");
    box.appendChild(el("h3", null, opt.title || t("storyTitle")));
    var prev = el("div", "story-prev");
    prev.appendChild(el("p", "story-wait", t("storyWait")));
    box.appendChild(prev);
    box.appendChild(el("p", "story-help", t("storyHelp")));
    var go = el("button", "story-go"); go.type = "button"; go.disabled = true;
    go.textContent = t("storyWait");
    box.appendChild(go);
    if (opt.extra) box.appendChild(opt.extra);
    var close = el("button", "story-close"); close.type = "button"; close.textContent = t("instClose");
    box.appendChild(close);
    back.appendChild(box);
    document.body.appendChild(back);
    function shut() { if (back.parentNode) back.parentNode.removeChild(back); }
    close.addEventListener("click", shut);
    back.addEventListener("click", function (ev) { if (ev.target === back) shut(); });
    makeBlob().then(function (blob) {
      var url = URL.createObjectURL(blob);
      prev.textContent = "";
      var im = el("img"); im.src = url; im.alt = e.title || "";
      prev.appendChild(im);
      var name = "kairos-" + (opt.name || storySlug(e) || "evento") + ".jpg";
      var file = null;
      try { file = new File([blob], name, { type: "image/jpeg" }); } catch (err) { file = null; }
      var canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      go.disabled = false;
      go.textContent = t(canShare ? "storyShare" : "storyDownload");
      go.addEventListener("click", function () {
        copyText(link);
        trackPath("clic/storia-" + (canShare ? "condividi" : "scarica") + "/" + slugify(e.title || ""));
        if (canShare) {
          navigator.share({ files: [file] }).catch(function () {});
          return;
        }
        var a = document.createElement("a");
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      });
    }).catch(function () {
      prev.textContent = "";
      prev.appendChild(el("p", "story-wait", t("storyFail")));
    });
  }

  function storyChip(e) {
    var b = el("button", "chip");
    b.type = "button";
    b.innerHTML = STORY_SVG;
    b.appendChild(document.createTextNode(t("story")));
    b.addEventListener("click", function () { openStory(e); });
    return b;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function icsStamp(d) {
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" +
      pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z";
  }

  // "Calendario": file .ics su iPhone (si apre Calendario), Google Calendar altrove.
  // Le funzioni icsStamp/pad servono anche per il link di Google Calendar.
  function addToCalendar(e) {
    var start = new Date(e.start);
    if (isNaN(start.getTime())) return;
    var allDay = !!e.all_day || !eventTime(e);
    var end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    var details = (e.desc ? e.desc + "\n\n" : "") + (e.url ? e.url + "\n" : "") + "Da Kairos: " + SITE;
    var day = (e.start || "").slice(0, 10).replace(/-/g, "");
    var nextDay = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + 1));
    var dayEnd = nextDay.getUTCFullYear() + pad(nextDay.getUTCMonth() + 1) + pad(nextDay.getUTCDate());
    trackPath("clic/calendario/" + slugify(e.title || ""));
    if (IS_IOS && e.ics) {
      // File .ics pubblicato dal bot: Safari apre "Aggiungi al calendario".
      window.location.href = e.ics;
      return;
    }
    var dates = allDay ? day + "/" + dayEnd : icsStamp(start) + "/" + icsStamp(end);
    var url = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(e.title || "") + "&dates=" + dates +
      "&location=" + encodeURIComponent(e.where || "") + "&details=" + encodeURIComponent(details);
    window.open(url, "_blank", "noopener");
  }

  // ---- "Metti Kairos sul telefono" -----------------------------------------
  var deferredInstall = null;
  var INSTALL_KEY = "kairos-install-hide";
  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    deferredInstall = ev;
  });
  window.addEventListener("appinstalled", function () {
    trackPath("installa/fatto");
    hideInstall(365);
  });
  function isInstalled() {
    try { if (window.matchMedia("(display-mode: standalone)").matches) return true; } catch (err) {}
    return window.navigator.standalone === true;
  }
  function hideInstall(days) {
    try { localStorage.setItem(INSTALL_KEY, String(Date.now() + days * 86400000)); } catch (err) {}
    var box = document.getElementById("inst");
    if (box) box.remove();
  }
  function installHidden() {
    try { return Number(localStorage.getItem(INSTALL_KEY) || 0) > Date.now(); } catch (err) { return false; }
  }
  function showInstall() {
    if (isInstalled() || installHidden() || document.getElementById("inst")) return;
    var ua = navigator.userAgent;
    var android = /Android/i.test(ua);
    if (!IS_IOS && !android) return; // su computer non serve
    var box = el("div", "inst");
    box.id = "inst";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", t("instT"));
    var img = el("img");
    img.src = "apple-touch-icon.png?v=2";
    img.alt = "";
    box.appendChild(img);
    var txt = el("div", "inst-txt");
    txt.appendChild(el("div", "inst-t", t("instT")));
    var sub = el("div", "inst-s");
    if (IS_IOS) {
      sub.innerHTML = t("instIos").replace("{S}", '<span class="inst-ico">' + SHARE_SVG.replace('stroke="currentColor"', 'stroke="#4DA3FF"') + "</span>");
    } else {
      sub.textContent = t("instA");
    }
    txt.appendChild(sub);
    box.appendChild(txt);
    if (!IS_IOS) {
      var go = el("button", "inst-go", deferredInstall ? t("instGo") : t("instHow"));
      go.type = "button";
      go.addEventListener("click", function () {
        trackPath("installa/tocco");
        if (deferredInstall) {
          deferredInstall.prompt();
          deferredInstall.userChoice.then(function (choice) {
            if (choice && choice.outcome === "accepted") hideInstall(365);
          }).catch(function () {});
          deferredInstall = null;
        } else {
          location.href = "installa.html";
        }
      });
      box.appendChild(go);
    }
    var x = el("button", "inst-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", t("instClose"));
    x.addEventListener("click", function () { trackPath("installa/chiuso"); hideInstall(14); });
    box.appendChild(x);
    document.body.appendChild(box);
    trackPath("installa/mostrato");
  }
  setTimeout(showInstall, 4000);
  // Se Chrome rende disponibile il tasto Installa dopo, il riquadro lo usa.
  window.addEventListener("beforeinstallprompt", function () {
    var go = document.querySelector("#inst .inst-go");
    if (go) go.textContent = t("instGo");
  });
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    });
  }

  function slugify(text) {
    return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  }
  function trackPath(path) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        window.goatcounter.count({ path: path, title: path, event: true });
      }
    } catch (err) { /* statistiche facoltative */ }
  }

  function trackClick(e) {
    try {
      if (window.goatcounter && typeof window.goatcounter.count === "function") {
        var venue = (e.where || "").split(/[,·—]/)[0];
        window.goatcounter.count({
          path: "clic/" + slug(venue) + "/" + slug(e.title),
          title: (venue ? venue.trim() + " · " : "") + e.title,
          event: true
        });
      }
    } catch (err) { /* le statistiche non devono mai bloccare l'app */ }
  }

  // ---- Scheda della serata nella lista: compatta, si tocca tutta e apre il pannello ----
  function shortPlace(where) {
    return String(where || "").split(/\s[—–-]\s|,/)[0].trim();
  }
  function card(e, dayLabel) {
    var article = el("article", "card ev" + (dayLabel ? " wk-card" : ""));
    var pic = safeUrl(e.image);
    if (pic) {
      var img = el("img", "pic");
      img.src = pic;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", function () { img.remove(); });
      article.appendChild(img);
    } else {
      var when = el("div", "when");
      if (dayLabel) {
        when.appendChild(el("span", "t wk-t", dayLabel));
        if (e.times && e.times.length) when.appendChild(el("span", "more", e.times.join(" · ")));
      } else {
        when.appendChild(el("span", "t", e.times && e.times.length ? e.times[0] : t("today")));
        if (e.times && e.times.length > 1) when.appendChild(el("span", "more", t("also") + " " + e.times.slice(1).join(" · ")));
      }
      article.appendChild(when);
    }
    var body = el("div", "body");
    body.appendChild(tagsRow(e));
    var h3 = el("h3");
    var open = el("button", "ev-open", e.title);
    open.type = "button";
    open.setAttribute("aria-haspopup", "dialog");
    open.addEventListener("click", function () { openEvent(e, dayLabel); });
    h3.appendChild(open);
    body.appendChild(h3);
    var line = shortPlace(e.where);
    if (pic && e.times && e.times.length) line = e.times.join(" · ") + (line ? " · " + line : "");
    if (pic && dayLabel) line = dayLabel + (line ? " · " + line : "");
    if (line) body.appendChild(el("p", "where", line));
    // In basso: "Prenota" (se il locale accetta prenotazioni) e "5 persone ci vanno"
    var meta = el("div", "ev-meta");
    if (e.kind !== "cinema" && canBook(e)) meta.appendChild(el("span", "tag bookable", t("bookable")));
    var going = window.KairosGruppi && window.KairosGruppi.persone ? window.KairosGruppi.persone(storySlug(e)) : null;
    if (going) meta.appendChild(going);
    if (meta.firstChild) body.appendChild(meta);
    article.appendChild(body);
    var chev = el("span", "ev-chev", "›");
    chev.setAttribute("aria-hidden", "true");
    article.appendChild(chev);
    if (e.slug) article.setAttribute("data-slug", e.slug);
    return article;
  }

  // Categoria e "Con cena".
  function tagsRow(e) {
    var tags = el("div", "tags");
    var label = sectionLabel(e);
    if (label) tags.appendChild(el("span", "tag " + (/^(day|aperitivo|night|club|cultura|cinema)$/.test(e.section) ? e.section : ""), label));
    if (pastoLabel(e)) tags.appendChild(el("span", "tag cena", pastoLabel(e)));
    return tags;
  }

  // ---- Pannello della serata: tutto quello che serve, con l'azione principale in vista ----
  var evOpen = null;
  function closeEvent(fromHistory) {
    if (!evOpen) return false;
    var o = evOpen;
    evOpen = null;
    document.removeEventListener("keydown", o.esc);
    document.documentElement.classList.remove("ev-lock");
    o.node.classList.remove("on");
    setTimeout(function () { o.node.remove(); }, 220);
    if (o.focus && o.focus.focus) { try { o.focus.focus({ preventScroll: true }); } catch (err) {} }
    if (!fromHistory && o.pushed) { try { history.back(); } catch (err) {} }
    return true;
  }

  function evIconBtn(svg, label, onClick) {
    var b = el("button", "ev-ic");
    b.type = "button";
    var ic = el("span", "ev-ic-i");
    ic.innerHTML = svg;
    b.appendChild(ic);
    b.appendChild(el("span", null, label));
    b.addEventListener("click", onClick);
    return b;
  }

  function openEvent(e, dayLabel) {
    if (evOpen) closeEvent(true);
    trackPath("clic/serata/" + slugify(e.title || ""));
    var back = el("div", "ev-back");
    back.setAttribute("role", "dialog");
    back.setAttribute("aria-modal", "true");
    back.setAttribute("aria-label", e.title || "");
    var sheet = el("div", "ev-sheet");
    var grab = el("div", "ev-grab");
    grab.appendChild(el("span", "bk-handle"));
    sheet.appendChild(grab);
    var x = el("button", "ev-x", "×");
    x.type = "button";
    x.setAttribute("aria-label", t("close"));
    x.addEventListener("click", function () { closeEvent(false); });
    sheet.appendChild(x);

    var pic = safeUrl(e.image);
    if (pic) {
      var ph = el("div", "ev-ph");
      // Dietro la locandina, la stessa immagine sfocata: niente bande nere ai lati.
      var phBg = el("img", "ev-ph-bg");
      phBg.src = pic; phBg.alt = ""; phBg.setAttribute("aria-hidden", "true");
      ph.appendChild(phBg);
      var img = el("img", "ev-ph-img");
      img.src = pic;
      img.alt = t("poster") + ": " + e.title;
      img.addEventListener("error", function () { ph.remove(); });
      ph.appendChild(img);
      sheet.appendChild(ph);
    }
    var bd = el("div", "ev-bd");
    var tr = tagsRow(e);
    if (e.featured) tr.insertBefore(el("span", "tag hx-tag", "★ " + t("featuredLabel")), tr.firstChild);
    bd.appendChild(tr);
    bd.appendChild(el("h2", "ev-title", e.title));

    // Quando e dove
    var info = el("div", "ev-info");
    // Nel pannello il giorno per intero: "Sabato 5 dicembre" (oggi: "Oggi").
    var whenTxt = t("todayW");
    if (e.day && e.day !== romeToday()) { whenTxt = weekendDay(e.day, true); whenTxt = whenTxt.charAt(0).toUpperCase() + whenTxt.slice(1); }
    else if (dayLabel) whenTxt = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
    if (e.times && e.times.length) whenTxt += " · " + e.times.join(" · ");
    var r1 = el("div", "ev-row");
    var i1 = el("span", "ev-row-i");
    i1.innerHTML = CLOCK_SVG;
    r1.appendChild(i1);
    r1.appendChild(el("span", null, whenTxt));
    info.appendChild(r1);
    if (e.where) {
      var maps = mapsUrl(e.where);
      var r2 = el(maps ? "a" : "div", "ev-row");
      var i2 = el("span", "ev-row-i");
      i2.innerHTML = PIN_SVG;
      r2.appendChild(i2);
      var wt = el("span", "ev-where");
      wt.appendChild(el("b", null, shortPlace(e.where)));
      var rest = e.where.slice(shortPlace(e.where).length).replace(/^[\s,—–-]+/, "");
      if (rest) wt.appendChild(el("small", null, rest));
      r2.appendChild(wt);
      if (maps) {
        r2.href = maps; r2.target = "_blank"; r2.rel = "noopener";
        r2.appendChild(el("span", "ev-row-go", t("directions") + " ›"));
        r2.addEventListener("click", function () { trackPath("clic/mappa/" + slugify(e.where || "")); });
      }
      info.appendChild(r2);
    }
    bd.appendChild(info);

    // Azione principale: Ci andiamo? + Prenota (o solo Prenota)
    var giorno = e.day || romeToday();
    var book = window.KairosPrenota && e.kind !== "cinema" ? window.KairosPrenota.bottone(e, giorno) : null;
    var grp = window.KairosGruppi ? window.KairosGruppi.bottone(e, giorno, storySlug(e), book) : null;
    if (grp) bd.appendChild(grp);
    else if (book) { book.classList.add("ev-book"); bd.appendChild(book); }

    if (e.desc) bd.appendChild(el("p", "ev-desc", e.desc));

    var url = safeUrl(e.url);
    if (url) {
      var a = el("a", "ev-link", (e.kind === "instagram" || /instagram\.com/.test(url) ? t("seePost") : e.kind === "cinema" ? t("tickets") : t("details")) + " ›");
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      // Le evidenze si contano a parte, come prima ("In evidenza · titolo")
      a.addEventListener("click", function () { trackClick(e.featured ? { where: e.where, title: "In evidenza · " + e.title } : e); });
      bd.appendChild(a);
    }

    if (e.start && e.kind !== "demo") {
      var icons = el("div", "ev-icons");
      icons.appendChild(evIconBtn(SHARE_SVG, t("share"), function () { shareEvent(e); }));
      icons.appendChild(evIconBtn(CAL_SVG, t("calendar"), function () { addToCalendar(e); }));
      icons.appendChild(evIconBtn(STORY_SVG, t("story"), function () { openStory(e); }));
      bd.appendChild(icons);
    }
    if (window.KairosSegnala && e.kind !== "demo") {
      var rep = el("button", "ev-report", t("report"));
      rep.type = "button";
      rep.addEventListener("click", function () { window.KairosSegnala.apri(e); });
      bd.appendChild(rep);
    }
    sheet.appendChild(bd);
    back.appendChild(sheet);

    back.addEventListener("click", function (ev) { if (ev.target === back) closeEvent(false); });
    // Trascina giù dalla maniglia (o dall'alto del pannello) per chiudere
    var y0 = null, dy = 0;
    sheet.addEventListener("touchstart", function (ev) {
      if (sheet.scrollTop > 0 || ev.touches.length !== 1) { y0 = null; return; }
      y0 = ev.touches[0].clientY; dy = 0;
    }, { passive: true });
    sheet.addEventListener("touchmove", function (ev) {
      if (y0 == null) return;
      dy = ev.touches[0].clientY - y0;
      if (dy > 0 && sheet.scrollTop <= 0) { sheet.style.transform = "translateY(" + dy + "px)"; sheet.style.transition = "none"; }
    }, { passive: true });
    sheet.addEventListener("touchend", function () {
      if (y0 == null) return;
      sheet.style.transition = ""; sheet.style.transform = "";
      if (dy > 110) closeEvent(false);
      y0 = null;
    });

    var esc = function (ev) {
      if (ev.key !== "Escape") return;
      // Esc dentro una finestra aperta sopra (Prenota, Ci andiamo?, Storia) chiude solo quella.
      if (document.querySelector(".bk-overlay, .story-back")) return;
      if (ev.target && ev.target.closest && ev.target.closest(".bk-overlay, .story-back")) return;
      closeEvent(false);
    };
    document.addEventListener("keydown", esc);
    document.body.appendChild(back);
    document.documentElement.classList.add("ev-lock");
    var pushed = false;
    try { history.pushState({ serata: 1 }, "", location.href); pushed = true; } catch (err) {}
    evOpen = { node: back, esc: esc, pushed: pushed, focus: document.activeElement };
    requestAnimationFrame(function () { back.classList.add("on"); });
    x.focus({ preventScroll: true });
  }

  // "Condividi Kairos" in alto: menu del telefono (o WhatsApp) con l'invito già scritto.
  // QR a tutto schermo: lo mostri e l'altro inquadra col telefono.
  var qrBtn = document.getElementById("qr-app");
  if (qrBtn) qrBtn.addEventListener("click", function () {
    trackPath("clic/qr");
    var lock = null;
    var o = el("div", "qr-screen");
    o.setAttribute("role", "dialog");
    o.setAttribute("aria-label", t("qrApp"));
    var x = el("button", "qr-x", "✕");
    x.type = "button"; x.setAttribute("aria-label", t("close"));
    var wm = document.querySelector(".wordmark");
    var logo = el("div", "qr-logo");
    if (wm) logo.appendChild(wm.cloneNode(true));
    var box = el("div", "qr-box");
    var img = el("img"); img.src = "qr.svg"; img.alt = "QR kairosolbia.it";
    box.appendChild(img);
    o.appendChild(x); o.appendChild(logo); o.appendChild(box);
    o.appendChild(el("b", "qr-t", t("qrTitle")));
    o.appendChild(el("small", "qr-s", t("qrSub")));
    function chiudi() {
      if (lock) { try { lock.release(); } catch (err) {} }
      document.removeEventListener("keydown", esc);
      o.remove();
    }
    function esc(ev) { if (ev.key === "Escape") chiudi(); }
    x.addEventListener("click", chiudi);
    document.addEventListener("keydown", esc);
    document.body.appendChild(o);
    x.focus();
    try { if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (l) { lock = l; }, function () {}); } catch (err) {}
  });

  var shareApp = document.getElementById("share-app");
  function shareAppLink() {
    var link = SITE + "?da=condividi";
    trackPath("clic/condividi-app");
    if (navigator.share) {
      navigator.share({ title: "Kairos", text: t("shareAppText"), url: link }).catch(function () {});
      return;
    }
    window.open("https://wa.me/?text=" + encodeURIComponent(t("shareAppText") + " 👉 " + link), "_blank", "noopener");
  }
  // In alto: la storia di oggi pronta per Instagram, oppure solo il link.
  if (shareApp) shareApp.addEventListener("click", function () {
    if (!visibleEvents().length) { shareAppLink(); return; }
    var only = el("button", "story-link"); only.type = "button"; only.textContent = t("dayLink");
    only.addEventListener("click", shareAppLink);
    openStory({ title: "oggi" }, {
      title: t("dayTitle"), link: SITE + "?da=storia-oggi", name: "oggi-" + romeToday(), blob: dayStoryBlob, extra: only
    });
  });
  // Dal computer: schermata nera con il logo e il QR per aprire Kairos sul telefono.
  // Accesa per tutti dal 3/12. ?schermata=off la spegne su quel browser (per Dario), ?schermata=on la riaccende.
  (function deskScreen() {
    if (!$("when-seg")) return;
    var q = "";
    try { q = new URLSearchParams(location.search).get("schermata") || ""; } catch (err) {}
    try {
      if (q === "off") localStorage.setItem("kairos_schermata", "off");
      if (q === "on" || q === "prova") localStorage.removeItem("kairos_schermata");
      if (localStorage.getItem("kairos_schermata") === "off") return;
    } catch (err) {}
    var desk = false;
    try { desk = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 900px)").matches; } catch (err) {}
    if (!desk || /bot|crawl|spider|lighthouse|preview/i.test(navigator.userAgent || "")) return;
    try { if (sessionStorage.getItem("kairos_computer") === "1") return; } catch (err) {}
    var d = el("div", "desk");
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-label", "Kairos");
    var logo = el("img", "desk-logo"); logo.src = "wordmark.svg?v=1"; logo.alt = "Kairos";
    d.appendChild(logo);
    d.appendChild(el("p", "desk-tag", t("deskTag")));
    d.appendChild(el("p", "desk-sub", t("deskSub")));
    var box = el("div", "desk-box");
    var qr = el("div", "desk-qr"); var qi = el("img"); qi.src = "qr.svg"; qi.alt = ""; qr.appendChild(qi);
    var txt = el("div", "desk-txt");
    txt.appendChild(el("b", null, t("deskPhone")));
    txt.appendChild(el("span", null, t("deskScan")));
    box.appendChild(qr); box.appendChild(txt);
    d.appendChild(box);
    var go = el("button", "desk-go", t("deskGo")); go.type = "button";
    go.addEventListener("click", function () {
      try { sessionStorage.setItem("kairos_computer", "1"); } catch (err) {}
      trackPath("computer/continua");
      document.documentElement.classList.remove("desk-on");
      if (d.parentNode) d.parentNode.removeChild(d);
    });
    d.appendChild(go);
    document.body.appendChild(d);
    document.documentElement.classList.add("desk-on");
    trackPath("computer/schermata");
  })();

  // Da dove arriva chi apre Kairos (?da=qr, ?da=condividi, ?da=bebop…), contato una volta.
  try {
    var arrivo = new URLSearchParams(location.search);
    var da = arrivo.get("da");
    if (da && /^[a-z0-9_-]{1,30}$/i.test(da)) {
      // Con ?evento= conta anche quale serata ha portato gente (arrivo/link/<slug>).
      var daSlug = (arrivo.get("evento") || "").replace(/[^a-z0-9-]/gi, "").slice(0, 60);
      setTimeout(function () { trackPath("arrivo/" + da.toLowerCase() + (daSlug ? "/" + daSlug : "")); }, 1500);
      // Toglie solo "da": ?evento= deve restare per aprire la serata condivisa.
      arrivo.delete("da");
      var resto = arrivo.toString();
      history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
    }
  } catch (err) { /* facoltativo */ }

  var contactBox = document.getElementById("contact");
  if (/^#(mese|weekend|evidenza)$/.test(location.hash)) setTimeout(function () { openMonth(false, location.hash.slice(1)); }, 600);
  if (contactBox) contactBox.addEventListener("click", function () { trackPath("clic/locali/riquadro-fondo"); });

  function promoSlot() {
    var a = el("a", "promo-slot");
    a.href = "locali.html";
    a.appendChild(el("span", "promo-star", "★"));
    var txt = el("span", "promo-slot-txt");
    txt.appendChild(el("b", null, t("slotTitle")));
    txt.appendChild(el("span", null, t("slotText")));
    a.appendChild(txt);
    a.appendChild(el("span", "promo-arrow", "→"));
    a.addEventListener("click", function () { trackPath("clic/locali/richiamo-alto"); });
    return a;
  }

  // Evento in evidenza (a pagamento): scheda grande in cima, con locandina e didascalia.
  function featuredWhen(f, today) {
    var time = String(f.when || "").match(/\b(\d{1,2})[:.](\d{2})\b/);
    var label;
    if (f.from && f.from > today) label = weekendDay(f.from, true);
    else label = time && parseInt(time[1], 10) >= 18 ? t("tonight") : t("todayW");
    return label + (time ? " · " + (time[1].length < 2 ? "0" : "") + time[1] + ":" + time[2] : (f.when ? " · " + f.when : ""));
  }

  // Locandina caricata su Google Drive ("chiunque abbia il link"): da link di condivisione a immagine.
  function posterUrl(u) {
    u = String(u || "").trim();
    var m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1200";
    return u;
  }

  // ---- "In evidenza": la serata che il locale paga. Grande, colorata con la sua
  // locandina, un solo bottone; toccandola si apre il pannello della serata. ----
  function featuredEvent(f, today) {
    var en = lang === "en";
    var title = (en && f.title_en) || f.nice || f.title;
    var caption = (en && f.caption_en) || f.caption || "";
    // Per Condividi, Calendario e Prenota serve un evento "vero": giorno + ora.
    var day = f.from && f.from > today ? f.from : today;
    var hm = String(f.when || "").match(/\b(\d{1,2})[:.](\d{2})\b/);
    return {
      title: title, where: f.where, url: f.url, desc: caption, kind: "featured", featured: true, venue: f.venue, prenota: !!f.prenota, share: f.share,
      image: f.localImage || posterUrl(f.image), section: f.section, section_label: f.section_label, pasto: f.pasto, slug: f.slug,
      start: day + "T" + (hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : "12:00") + ":00+01:00",
      times: hm ? [("0" + hm[1]).slice(-2) + ":" + hm[2]] : [], all_day: !hm, day: day
    };
  }

  function featuredCard(f, today) {
    var ev = featuredEvent(f, today);
    var art = el("article", "hx");
    var pic = safeUrl(posterUrl(f.image));
    if (pic) {
      // Sfondo: la stessa locandina, sfocata e scurita: ogni evidenza ha i colori del suo evento.
      var bg = el("img", "hx-bg");
      bg.src = pic; bg.alt = ""; bg.setAttribute("aria-hidden", "true");
      art.appendChild(bg);
    } else {
      art.classList.add("hx-noimg");
    }
    var inner = el("div", "hx-in");
    if (pic) {
      var ph = el("div", "hx-ph");
      var img = el("img");
      img.src = pic; img.alt = t("poster") + ": " + ev.title;
      img.addEventListener("error", function () { ph.remove(); bg.remove(); art.classList.add("hx-noimg"); });
      ph.appendChild(img);
      inner.appendChild(ph);
    }
    var bd = el("div", "hx-bd");
    bd.appendChild(el("span", "hx-badge", "★ " + t("featuredLabel")));
    bd.appendChild(el("span", "hx-when", featuredWhen(f, today)));
    var h2 = el("h2");
    var open = el("button", "ev-open", ev.title);
    open.type = "button";
    open.setAttribute("aria-haspopup", "dialog");
    h2.appendChild(open);
    bd.appendChild(h2);
    if (f.where) bd.appendChild(el("p", "hx-where", shortPlace(f.where)));
    inner.appendChild(bd);
    art.appendChild(inner);

    // In basso: chi ci va e UN solo bottone (Prenota se si può, altrimenti Scopri)
    var foot = el("div", "hx-foot");
    var going = window.KairosGruppi && window.KairosGruppi.persone ? window.KairosGruppi.persone(storySlug(ev)) : null;
    foot.appendChild(going || el("span"));
    var book = window.KairosPrenota && f.venue ? window.KairosPrenota.bottone(ev, ev.day) : null;
    if (book) {
      book.classList.add("hx-cta");
      foot.appendChild(book);
    } else {
      var more = el("span", "hx-cta hx-more", t("discover") + " ›");
      more.setAttribute("aria-hidden", "true");
      foot.appendChild(more);
    }
    art.appendChild(foot);

    open.addEventListener("click", function () {
      // Quante persone aprono l'evidenza: il numero che diamo al locale a fine periodo.
      trackPath("clic/evidenza/" + slugify(f.title || ""));
      openEvent(ev);
    });
    return art;
  }

  function renderFeatured() {
    var box = $("featured");
    box.textContent = "";
    var today = romeToday();
    var items = state.featured.filter(function (f) {
      return f && f.title && (!f.from || f.from <= today) && (!f.to || f.to >= today);
    });
    // Nessun evento pagato: al suo posto, piccolo, il richiamo per i locali.
    if (!items.length) {
      box.hidden = true;
      state.promoInList = true;
      return;
    }
    state.promoInList = false;
    box.hidden = false;
    box.classList.toggle("many", items.length > 1);
    items.forEach(function (f) { box.appendChild(featuredCard(f, today)); });
  }


  // "Questo weekend": dal lunedì al venerdì, serate dei giorni successivi già annunciate.
  // In alto un richiamo che porta giù; ogni serata si apre come una scheda completa.
  function weekendDay(iso, long) {
    try {
      var d = new Date(iso + "T12:00:00");
      var opts = long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric" };
      return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", opts).format(d);
    } catch (err) { return iso; }
  }

  var CHEVRON_SVG = '<svg class="wk-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  // Giorni del "Weekend" (5/12, stessa regola del bot: instagram.weekend_dates):
  // venerdì, sabato e domenica ancora davanti fino alla prossima domenica.
  // Lun–ven: il weekend di questa settimana; sabato: domenica; domenica: il weekend dopo.
  function weekendDays(today) {
    var out = [];
    for (var n = 1; n <= 7; n++) {
      var d = addDays(today, n), w = new Date(d + "T12:00:00Z").getUTCDay();
      if (w === 5 || w === 6 || w === 0) out.push(d);
      if (w === 0) break;
    }
    return out;
  }
  // Di domenica la scheda mostra già il weekend dopo: "Il prossimo weekend".
  function wkNext() { return new Date(romeToday() + "T12:00:00Z").getUTCDay() === 0; }

  // Serate del weekend prese da "Weekend" e da "Mese" (i dati si aggiornano alle 12 e
  // alle 19: così la scheda è giusta a ogni ora, anche la domenica mattina).
  function weekendItems() {
    var d = state.data;
    if (!d) return [];
    var days = weekendDays(romeToday()), seen = {};
    return [].concat(d.weekend || [], d.month || []).filter(function (e) {
      if (!e || !e.title || !e.day || days.indexOf(e.day) < 0) return false;
      var k1 = e.eid ? "id:" + e.eid : "", k2 = (String(e.title).toLowerCase() + "|" + e.day);
      if ((k1 && seen[k1]) || seen[k2]) return false;
      if (k1) seen[k1] = 1;
      seen[k2] = 1;
      return true;
    }).sort(function (a, b) {
      return a.day === b.day ? String(a.start).localeCompare(String(b.start)) : (a.day < b.day ? -1 : 1);
    });
  }

  function renderWeekendTeaser(items) {
    var box = $("weekend-teaser");
    if (!box) return;
    box.textContent = "";
    box.hidden = items.length === 0;
    if (!items.length) return;
    var days = [];
    items.forEach(function (e) { if (days.indexOf(e.day) < 0) days.push(e.day); });
    var b = el("button", "wk-teaser");
    b.type = "button";
    var txt = el("span", "wk-teaser-txt");
    txt.appendChild(el("b", null, t(wkNext() ? "wkNextTitle" : "weekendTitle")));
    txt.appendChild(el("span", null, items.length + " " + (items.length === 1 ? t("wkNight") : t("wkNights"))));
    b.appendChild(txt);
    b.appendChild(el("span", "wk-teaser-days", days.map(function (x) { return weekendDay(x); }).join(" · ")));
    var arrow = el("span", "wk-teaser-go");
    arrow.innerHTML = CHEVRON_SVG;
    b.appendChild(arrow);
    b.addEventListener("click", function () {
      trackPath("clic/weekend/richiamo");
      openMonth(true, "weekend");
    });
    box.appendChild(b);
  }

  // "Natale a Olbia": attrazioni fisse del periodo, in un riquadro che si apre.
  var natOpen = false;
  function renderNatale() {
    var box = $("natale");
    if (!box) return;
    box.textContent = "";
    var n = state.natale;
    var today = romeToday();
    var show = !!(n && n.luoghi && (!n.dal || n.dal <= today) && (!n.al || n.al >= today));
    box.hidden = !show;
    if (!show) return;
    var en = lang === "en";
    var head = el("button", "nat-head");
    head.type = "button";
    head.setAttribute("aria-expanded", natOpen ? "true" : "false");
    head.appendChild(el("span", "nat-ic", "🎄"));
    var txt = el("span", "nat-txt");
    txt.appendChild(el("b", null, en ? (n.title_en || n.titolo) : n.titolo));
    txt.appendChild(el("span", null, en ? (n.sub_en || n.sotto) : n.sotto));
    head.appendChild(txt);
    var chev = el("span", "nat-chev");
    chev.innerHTML = CHEVRON_SVG;
    head.appendChild(chev);
    box.appendChild(head);
    var body = el("div", "nat-body");
    body.hidden = !natOpen;
    if (n.nota) body.appendChild(el("p", "nat-note", en ? (n.note_en || n.nota) : n.nota));
    n.luoghi.forEach(function (l) {
      var row = el("div", "nat-place");
      var top = el("div", "nat-place-top");
      top.appendChild(el("b", null, l.luogo));
      var maps = mapsUrl(l.luogo + ", Olbia");
      if (maps) {
        var m = el("a", "go map");
        m.innerHTML = PIN_SVG;
        m.appendChild(document.createTextNode(t("directions")));
        m.href = maps; m.target = "_blank"; m.rel = "noopener";
        m.addEventListener("click", function () { trackPath("clic/natale/mappa-" + slugify(l.luogo)); });
        top.appendChild(m);
      }
      row.appendChild(top);
      row.appendChild(el("p", null, ((en && l.en) || l.cose).join(" · ")));
      body.appendChild(row);
    });
    var site = safeUrl(n.link);
    if (site) {
      var a = el("a", "go nat-site", en ? "Official website" : "Sito ufficiale");
      a.href = site; a.target = "_blank"; a.rel = "noopener";
      body.appendChild(a);
    }
    box.appendChild(body);
    head.addEventListener("click", function () {
      natOpen = !natOpen;
      body.hidden = !natOpen;
      head.setAttribute("aria-expanded", natOpen ? "true" : "false");
      box.classList.toggle("open", natOpen);
      if (natOpen) trackPath("clic/natale/apri");
    });
    box.classList.toggle("open", natOpen);
  }

  function renderWeekend() {
    var box = $("weekend");
    var list = $("weekend-list");
    var items = weekendItems();
    renderWeekendTeaser(items);
    if (!box || !list) return;
    list.textContent = "";
    // La sezione in fondo non si mostra più: il weekend ha la sua pagina (pulsante Weekend).
    box.hidden = true;
    return;
    items.forEach(function (e, i) {
      var wrap = el("div", "wk-item");
      var row = el("button", "wk");
      row.type = "button";
      row.setAttribute("aria-expanded", "false");
      row.appendChild(el("span", "wk-day", weekendDay(e.day)));
      var info = el("span", "wk-info");
      info.appendChild(el("span", "wk-title", e.title));
      var line = [e.times && e.times.length ? e.times[0] : "", e.where].filter(Boolean).join(" · ");
      if (line) info.appendChild(el("span", "wk-where", line));
      row.appendChild(info);
      var chev = el("span", "wk-open-ic");
      chev.innerHTML = CHEVRON_SVG;
      row.appendChild(chev);
      var detail = el("div", "wk-detail");
      detail.hidden = true;
      row.addEventListener("click", function () {
        trackPath("clic/weekend/" + slugify(e.title || "") + "-" + i);
        openEvent(e, weekendDay(e.day));
      });
      wrap.appendChild(row);
      wrap.appendChild(detail);
      list.appendChild(wrap);
    });
  }

  // "Questo mese a Olbia": appuntamenti dei prossimi 30 giorni (bot + In evidenza futuri).
  function addDays(iso, n) {
    var d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function monthItems() {
    var d = state.data, today = romeToday();
    if (!d || !Array.isArray(d.month)) return [];
    var last = addDays(today, 30);
    return d.month.filter(function (e) { return e && e.title && e.day && e.day > today && e.day <= last; });
  }
  function monthFeatured() {
    var today = romeToday(), last = addDays(romeToday(), 30);
    return state.featured.filter(function (f) { return f && f.title && f.from && f.from > today && f.from <= last; });
  }
  function renderMonthTeaser() {
    var box = $("month-teaser");
    if (!box) return;
    box.textContent = "";
    var n = monthItems().length + monthFeatured().length;
    box.hidden = n === 0;
    if (!n) return;
    var b = el("button", "mo-teaser");
    b.type = "button";
    b.appendChild(el("span", "mo-ic", "📅"));
    var txt = el("span", "mo-txt");
    txt.appendChild(el("b", null, t("monthShort")));
    txt.appendChild(el("span", null, n + " " + (n === 1 ? t("monthOne") : t("monthTeaser"))));
    b.appendChild(txt);
    b.appendChild(el("span", "mo-go", "›"));
    b.addEventListener("click", function () { openMonth(true); });
    box.appendChild(b);
  }
  // Tutti gli eventi in evidenza da oggi in poi (anche quelli futuri).
  function allFeatured() {
    var today = romeToday();
    return state.featured.filter(function (f) { return f && f.title && (!f.to || f.to >= today); })
      .sort(function (a, b) { return String(a.from || "").localeCompare(String(b.from || "")); });
  }
  var viewMode = "mese";
  function openMonth(push, mode) {
    var view = $("month-view");
    if (!view) return;
    viewMode = mode || "mese";
    renderMonthView();
    document.body.classList.add("show-month");
    view.hidden = false;
    window.scrollTo(0, 0);
    if (push) { try { history.pushState({ mese: 1 }, "", "#" + viewMode); } catch (err) {} trackPath("clic/" + viewMode + "/apri"); }
  }
  function closeMonth() {
    var view = $("month-view");
    if (!view) return;
    document.body.classList.remove("show-month");
    view.hidden = true;
  }
  window.addEventListener("popstate", function () {
    if (closeEvent(true)) return; // "indietro" con il pannello aperto: chiude solo il pannello
    var h = location.hash.slice(1);
    if (h === "mese" || h === "weekend" || h === "evidenza") openMonth(false, h); else closeMonth();
  });
  function renderMonthView() {
    var view = $("month-view");
    view.textContent = "";
    var today = romeToday();
    var head = el("header", "top mo-head");

    var items, feats, title, empty;
    if (viewMode === "evidenza") {
      items = []; feats = allFeatured(); title = t("featViewTitle"); empty = t("featEmpty");
    } else if (viewMode === "weekend") {
      items = weekendItems();
      var wdays = items.map(function (e) { return e.day; });
      feats = state.featured.filter(function (f) { return f && f.title && f.from && wdays.indexOf(f.from) >= 0; });
      title = t(wkNext() ? "wkNextViewTitle" : "wkViewTitle"); empty = t(wkNext() ? "wkNextEmpty" : "wkEmpty");
    } else {
      items = monthItems(); feats = monthFeatured(); title = t("monthTitle"); empty = t("monthEmpty");
    }
    head.appendChild(el("h1", null, title));
    var tot = items.length + feats.length;
    var meta = tot + " " + (tot === 1 ? t("monthOne") : t("monthTeaser"));
    // Nel weekend: quali giorni (es. "ven 11 · sab 12 · dom 13").
    if (viewMode === "weekend") meta += " · " + weekendDays(today).map(function (x) { return weekendDay(x); }).join(" · ");
    head.appendChild(el("p", "meta", meta));
    view.appendChild(head);
    // Stessi tre tasti, nello stesso punto della home: cambia solo quello che c'è sotto.
    var mseg = el("div", "seg");
    mseg.setAttribute("role", "group");
    mseg.appendChild(whenSeg(viewMode === "evidenza" ? "" : viewMode));
    view.appendChild(mseg);
    if (feats.length) {
      var fbox = el("div", "featured");
      feats.forEach(function (f) { fbox.appendChild(featuredCard(f, today)); });
      view.appendChild(fbox);
    }
    if (!items.length && !feats.length) {
      view.appendChild(el("p", "empty", empty));
      if (viewMode === "weekend" && wkNext()) {
        // Domenica, prossimo weekend ancora vuoto: un tasto per il Mese.
        var toMonth = el("button", "wk-to-month", t("wkSeeMonth") + " ›");
        toMonth.type = "button";
        toMonth.addEventListener("click", function () {
          trackPath("clic/weekend/vai-al-mese");
          try { history.replaceState({ mese: 1 }, "", "#mese"); } catch (err) {}
          openMonth(false, "mese");
        });
        view.appendChild(toMonth);
      }
    }
    // Fine settimana corrente = domenica.
    var dow = new Date(today + "T12:00:00Z").getUTCDay();
    var sunday = addDays(today, (7 - dow) % 7);
    var nextSunday = addDays(sunday, 7);
    var groups = [[t("monthThisWeek"), []], [t("monthNextWeek"), []], [t("monthLater"), []]];
    if (viewMode === "weekend") {
      // Nel weekend, un gruppo per giorno: Venerdì 4, Sabato 5, Domenica 6.
      groups = [];
      items.forEach(function (e) {
        var last = groups[groups.length - 1];
        if (!last || last[2] !== e.day) groups.push([weekendDay(e.day, true), [], e.day]);
        groups[groups.length - 1][1].push(e);
      });
    } else {
      items.forEach(function (e) { groups[e.day <= sunday ? 0 : e.day <= nextSunday ? 1 : 2][1].push(e); });
    }
    groups.forEach(function (g) {
      if (!g[1].length) return;
      var sec = el("section", "mo-week");
      sec.appendChild(el("h2", null, g[0]));
      g[1].forEach(function (e, i) {
        var wrap = el("div", "wk-item");
        if (e.slug) wrap.setAttribute("data-row-slug", e.slug);
        var row = el("button", "mo-row");
        row.type = "button";
        var dd = new Date(e.day + "T12:00:00Z");
        var day = el("span", "mo-day");
        var wd = "";
        try { wd = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", timeZone: "UTC" }).format(dd).replace(".", ""); } catch (err) {}
        day.appendChild(el("span", null, wd));
        day.appendChild(el("b", null, String(dd.getUTCDate())));
        row.appendChild(day);
        var info = el("span", "mo-info");
        info.appendChild(el("b", null, e.title));
        var line = [e.times && e.times.length ? e.times[0] : "", e.where].filter(Boolean).join(" · ");
        if (line) info.appendChild(el("span", null, line));
        row.appendChild(info);
        var chev = el("span", "wk-open-ic");
        chev.innerHTML = CHEVRON_SVG;
        row.appendChild(chev);
        var detail = el("div", "wk-detail");
        detail.hidden = true;
        row.addEventListener("click", function () {
          trackPath("clic/mese/" + slugify(e.title || "") + "-" + i);
          openEvent(e, weekendDay(e.day));
        });
        wrap.appendChild(row);
        wrap.appendChild(detail);
        sec.appendChild(wrap);
      });
      view.appendChild(sec);
    });
  }

  function render() {
    renderWeekend();
    renderNatale();
    renderMonthTeaser();
    if (document.body.classList.contains("show-month")) renderMonthView();
    var events = visibleEvents();
    if (window.KairosPrenota && window.KairosPrenota.attivo()) events = [window.KairosPrenota.demo()].concat(events);
    var current = renderFilters(events);
    renderFeatured();
    var list = $("list");
    list.textContent = "";
    var shown = events.filter(current.test);
    if (!shown.length) {
      list.appendChild(el("p", "empty", state.data && state.data.events.length
        ? t("emptyEnded")
        : t("emptyNone")));
      return;
    }
    // Il cinema non invade la home: una sola riga in fondo che si apre con tutti i film.
    var films = shown.filter(function (e) { return e.section === "cinema"; });
    var serate = shown.filter(function (e) { return e.section !== "cinema"; });
    if (current.id === "cinema") {
      list.appendChild(cinemaBox(films, true));
    } else {
      serate.forEach(function (e, i) {
        list.appendChild(card(e));
        // "Qui potrebbe esserci la tua serata": dopo le prime serate, non in cima.
        if (state.promoInList && i === Math.min(3, serate.length - 1)) list.appendChild(promoSlot());
      });
      if (films.length) list.appendChild(cinemaBox(films, false));
    }
    focusShared();
  }

  function cinemaBox(films, open) {
    films = films.slice().sort(function (a, b) { return String(eventTime(a) || "99").localeCompare(String(eventTime(b) || "99")); });
    var box = el("article", "cine" + (open ? " open" : ""));
    var head = el("button", "cine-head");
    head.type = "button";
    head.setAttribute("aria-expanded", open ? "true" : "false");
    var left = el("span", "cine-l");
    left.appendChild(el("span", "cine-ic", "🎬"));
    var tt = el("span", "cine-tt");
    tt.appendChild(el("b", null, t("cineToday") + " · " + films.length + " " + t("cineFilm")));
    var first = films.map(eventTime).filter(Boolean)[0];
    var luogo = String((films[0] && films[0].where) || "").split(/\s[—–-]\s|,/)[0];
    tt.appendChild(el("small", null, luogo + (first ? " · " + t("cineFrom") + " " + first : "")));
    left.appendChild(tt);
    head.appendChild(left);
    head.appendChild(el("span", "cine-go", "›"));
    box.appendChild(head);
    var body = el("div", "cine-body");
    films.forEach(function (e) {
      var url = safeUrl(e.url);
      var row = el(url ? "a" : "div", "cine-film");
      if (url) { row.href = url; row.target = "_blank"; row.rel = "noopener"; row.addEventListener("click", function () { trackClick(e); }); }
      row.appendChild(el("b", null, (e.times || []).join(" · ") || "—"));
      row.appendChild(el("span", null, e.title));
      body.appendChild(row);
    });
    var acts = el("div", "actions");
    var turl = films[0] && safeUrl(films[0].url);
    if (turl) {
      var a = el("a", "go", t("tickets"));
      a.href = turl.replace(/^(https?:\/\/[^/]+).*/, "$1/"); a.target = "_blank"; a.rel = "noopener";
      acts.appendChild(a);
    }
    var maps = films[0] && mapsUrl(films[0].where);
    if (maps) {
      var m = el("a", "go map");
      m.innerHTML = PIN_SVG;
      m.appendChild(document.createTextNode(t("directions")));
      m.href = maps; m.target = "_blank"; m.rel = "noopener";
      acts.appendChild(m);
    }
    if (acts.childNodes.length) body.appendChild(acts);
    box.appendChild(body);
    head.addEventListener("click", function () {
      var on = !box.classList.contains("open");
      box.classList.toggle("open", on);
      head.setAttribute("aria-expanded", on ? "true" : "false");
      if (on) trackPath("clic/cinema/apri");
    });
    return box;
  }

  // Arrivo da un link condiviso (?evento=…): porta all'evento e lo evidenzia una volta.
  var sharedDone = false;
  function focusShared() {
    if (sharedDone || !state.data) return;
    var params = new URLSearchParams(location.search);
    var slug = params.get("evento");
    var expired = params.get("scaduto") === "1";
    if (!slug && !expired) return;
    var clean = slug ? slug.replace(/[^a-z0-9-]/gi, "") : "";
    var inMonth = false;
    var found = clean && document.querySelector('.card[data-slug="' + clean + '"]');
    // Eventi aggiunti a mano arrivano con i fogli Google: prima di dire "non c'è più" aspettali.
    if (!found && !state.complete && !(clean && [].concat(state.data.weekend || [], state.data.month || []).some(function (e) {
      return e && e.slug === clean && (e.day || "") >= romeToday();
    }))) return;
    sharedDone = true;
    // Evento dei prossimi giorni (weekend, mese, in evidenza): si apre nella pagina del mese, già aperto.
    if (!found && clean) {
      var today = romeToday();
      var later = [].concat(state.data.weekend || [], state.data.month || []).filter(function (e) {
        return e && e.slug === clean && (e.day || "") >= today;
      })[0];
      if (later) {
        openMonth(false, "mese");
        inMonth = true;
        var wrapRow = document.querySelector('[data-row-slug="' + clean + '"]');
        if (wrapRow) {
          var btn = wrapRow.querySelector(".mo-row");
          if (btn) btn.click();
          found = wrapRow;
        }
      }
    }
    if (found) {
      // Serata di oggi: si apre subito il pannello con tutti i dettagli.
      var opener = found.querySelector && found.querySelector(".ev-open");
      if (opener && !inMonth) setTimeout(function () { opener.click(); }, 450);
      found.classList.add("shared");
      setTimeout(function () { found.scrollIntoView({ behavior: "smooth", block: "center" }); }, 150);
      setTimeout(function () { found.classList.remove("shared"); }, 4000);
    } else {
      var note = el("p", "shared-note", t("sharedGone"));
      var list = $("list");
      list.parentNode.insertBefore(note, list);
    }
    try { history.replaceState(null, "", location.pathname + (inMonth ? "#mese" : "")); } catch (err) { /* facoltativo */ }
  }

  // Triangolo giallo: compare quando gli eventi non sono ancora quelli di oggi.
  function triangle(size, cls) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", cls);
    var body = document.createElementNS(ns, "path");
    body.setAttribute("d", "M12 3 L22 20 H2 Z");
    body.setAttribute("fill", "#FFC46B");
    body.setAttribute("stroke", "#FFC46B");
    body.setAttribute("stroke-width", "2");
    body.setAttribute("stroke-linejoin", "round");
    var bar = document.createElementNS(ns, "path");
    bar.setAttribute("d", "M12 9 V14");
    bar.setAttribute("stroke", "#0A0A0A");
    bar.setAttribute("stroke-width", "2.4");
    bar.setAttribute("stroke-linecap", "round");
    var dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", "12"); dot.setAttribute("cy", "17.2"); dot.setAttribute("r", "1.4");
    dot.setAttribute("fill", "#0A0A0A");
    svg.appendChild(body); svg.appendChild(bar); svg.appendChild(dot);
    return svg;
  }

  function renderMeta() {
    var d = state.data;
    if (!d) return;
    var time = (d.generated_at || "").slice(11, 16);
    var label = d.date ? dateLabel(d.date) : (d.date_label || "");
    $("meta").textContent = label + (time ? " · " + t("updated") + " " + time : "");
    if (d.date !== romeToday()) {
      var mark = triangle(15, "tri-mini");
      $("meta").insertBefore(mark, $("meta").firstChild);
    }
    var n = $("notice");
    if (navigator.onLine === false) {
      // Senza rete: si vede l'ultima lista salvata dal telefono, e lo diciamo.
      n.hidden = false;
      n.textContent = "";
      n.appendChild(triangle(22, "tri"));
      var off = el("span", null, null);
      off.appendChild(el("strong", null, t("offTitle")));
      off.appendChild(el("span", "staleSub", t("offSub").replace("{t}", time ? t("offAt").replace("{h}", time) : "")));
      n.appendChild(off);
    } else if (d.date !== romeToday()) {
      n.hidden = false;
      n.textContent = "";
      n.appendChild(triangle(22, "tri"));
      var txt = el("span", null, null);
      txt.appendChild(el("strong", null, t("staleTitle")));
      txt.appendChild(el("span", "staleSub", t("stale").replace("{d}", label.toLowerCase())));
      n.appendChild(txt);
    } else {
      n.hidden = true;
    }
  }

  // CSV semplice (virgolette doppie, virgole e a capo dentro le virgolette).
  function parseCSV(text) {
    var rows = [], row = [], field = "", quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') quoted = false;
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  // Accetta 2026-12-05 oppure 05/12/2026.
  function isoDate(value) {
    var v = String(value || "").trim();
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + "-" + m[2] + "-" + m[3];
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    return "";
  }

  function featuredFromSheet() {
    if (!FEATURED_SHEET_CSV) return Promise.resolve([]);
    return fetch(FEATURED_SHEET_CSV, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      var rows = parseCSV(text).slice(1);
      return rows.filter(function (r) { return r[0] || r[1] || r[5]; }).map(function (r) {
        var from = isoDate(r[2]);
        return {
          where: r[0], title: r[1], from: from, to: isoDate(r[3]) || from, when: r[4], url: r[5],
          nice: r[6], caption: r[7], title_en: r[8], caption_en: r[9], image: r[10],
          venue: String(r[11] || "").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "").toLowerCase()
        };
      });
    }).catch(function () { return []; });
  }

  // Evidenza "solo link": se nel foglio c'è solo il link (post Instagram o link
  // "Condividi" di Kairos), il resto si prende dall'evento che il bot ha già trovato.
  function linkKey(u) {
    u = String(u || "").trim().toLowerCase().split("#")[0].split("?")[0].replace(/\/+$/, "");
    // Link "Condividi" di Kairos (anche invito -i e inglese -en): la serata è quella dello slug.
    var share = u.match(/\/e\/([a-z0-9-]+?)(?:-i)?(?:-en)?(?:\.html)?$/);
    if (share) return "slug:" + share[1];
    return u.replace(/^https?:\/\/(www\.)?/, "");
  }
  // Un post può annunciare più serate (es. il 19 e il 23): quale è quella in evidenza? (5/12)
  // Stessa regola del bot (costa_today/evidenza.py): «dal» scritto = la serata di quel giorno
  // (o la prima nel periodo dal–al; nessuna = nessuna); «dal» vuoto = l'unica serata,
  // o la più vicina da oggi se sono più di una (e il bot lo segnala nella mail).
  function scegliSerata(serate, dal, al, today) {
    serate = (serate || []).slice().sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : 0; });
    if (!serate.length) return null;
    if (dal) {
      var fine = al && al >= dal ? al : dal;
      var dentro = serate.filter(function (s) { return s.day >= dal && s.day <= fine; });
      return dentro.length ? dentro[0].e : null;
    }
    var giorni = {};
    serate.forEach(function (s) { giorni[s.day] = 1; });
    if (Object.keys(giorni).length === 1) return serate[0].e;
    var prossime = serate.filter(function (s) { return s.day >= today; });
    return (prossime[0] || serate[0]).e;
  }
  function enrichFeatured(list, data) {
    var known = {};
    if (data) {
      [].concat(data.month || [], data.weekend || [], data.events || []).forEach(function (e) {
        var d = serataDay(e, data) || data.date;
        if (e.url) {
          var k = linkKey(e.url);
          known[k] = known[k] || [];
          if (!known[k].some(function (x) { return x.day === d; })) known[k].push({ day: d, e: e });
        }
        if (e.slug) known["slug:" + e.slug] = [{ day: d, e: e }];
      });
    }
    var today = romeToday();
    return list.map(function (f) {
      var e = f.url ? scegliSerata(known[linkKey(f.url)], f.from, f.to, today) : null;
      if (e) {
        var day = serataDay(e, data) || data.date;
        f.where = f.where || e.where;
        f.title = f.title || e.title;
        f.from = f.from || day;
        f.to = f.to || f.from;
        f.when = f.when || (e.times && e.times[0]) || "";
        f.image = f.image || e.image || "";
        if (e.image) f.localImage = e.image;
        f.venue = f.venue || e.venue || "";
        f.section = f.section || e.section || "";
        if (e.prenota) f.prenota = true;
        if (e.pasto) f.pasto = e.pasto;
        f.share = f.share || e.share || "";
        if (e.slug) f.slug = f.slug || e.slug;
        f.section_label = f.section_label || e.section_label || "";
        if (e.url) f.url = e.url;
      }
      return f;
    }).filter(function (f) {
      // Senza titolo o senza giorno (link non trovato) la riga non si mostra.
      return f.title && f.from;
    });
  }

  function sheetRows(url) {
    if (!url) return Promise.resolve([]);
    return fetch(url + (url.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now()).then(function (r) {
      return r.ok ? r.text() : "";
    }).then(function (text) {
      var rows = parseCSV(text || "");
      var head = rows.shift() || [];
      return rows.map(function (r) {
        var o = {};
        head.forEach(function (h, i) { o[String(h).trim()] = String(r[i] || "").trim(); });
        return o;
      });
    }).catch(function () { return []; });
  }

  // "Con cena" / "Con pranzo": si entra solo mangiando.
  function pastoLabel(e) {
    if (!e || !e.pasto) return "";
    return "🍽 " + t(e.pasto === "pranzo" ? "conPranzo" : "conCena");
  }

  var CAT_KEYS = { "giorno": "day", "aperitivo & cena": "aperitivo", "dopocena & notte": "night", "club": "club", "cultura": "cultura", "cinema": "cinema" };
  // Le correzioni del foglio valgono subito, senza aspettare il giro del bot.
  function applyFixes(data, fixRows, okRows, addRows) {
    addRows = addRows || [];
    if (!data || (!fixRows.length && !okRows.length && !addRows.length)) return data;
    var fixes = {};
    fixRows.forEach(function (r) { if (r.ID) fixes[r.ID] = r; });
    var ok = {};
    okRows.forEach(function (r) { if (r.ID) ok[r.ID] = r; });
    var fix = function (list) {
      return (list || []).map(function (e) {
        var f = e && fixes[e.eid];
        if (!f) return e;
        if (String(f.Nascondi || "").toUpperCase() === "SI") return null;
        var c = Object.assign({}, e);
        if (String(f.Prenota || "").toUpperCase() === "SI") c.prenota = true;
        if (f["Titolo giusto"]) c.title = f["Titolo giusto"];
        if (f["Luogo giusto"]) c.where = f["Luogo giusto"];
        if (f.Locandina && safeUrl(posterUrl(f.Locandina))) { c.localImage = c.image; c.image = posterUrl(f.Locandina); }
        var pasto = String(f["Con cena/pranzo"] || f["Con cena"] || "").toUpperCase();
        if (pasto === "CENA" || pasto === "SI") c.pasto = "cena";
        if (pasto === "PRANZO") c.pasto = "pranzo";
        if (pasto === "NO") c.pasto = null;
        var cat = CAT_KEYS[String(f["Categoria giusta"] || "").toLowerCase()];
        if (cat) { c.section = cat; c.section_label = f["Categoria giusta"]; }
        var hm = String(f["Ora giusta"] || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
        if (hm) {
          var hh = ("0" + hm[1]).slice(-2) + ":" + hm[2];
          c.times = [hh]; c.all_day = false;
          c.start = serataStart(serataDay(c, data), hh);
        }
        return c;
      }).filter(Boolean);
    };
    var out = Object.assign({}, data);
    var today = out.date;
    var extraToday = [], extraLater = [];
    // Uno o più giorni: "19/12", "3/12, 5/12" oppure "dal 3/12 al 16/12" / "3/12-16/12".
    function oneDay(txt) {
      var m;
      txt = String(txt || "").trim();
      if ((m = txt.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return m[0];
      if (!(m = txt.match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/))) return null;
      var y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : String(today).slice(0, 4);
      var iso = y + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
      if (!m[3] && iso.slice(0, 7) < String(today).slice(0, 7)) iso = (parseInt(y, 10) + 1) + iso.slice(4);
      return iso;
    }
    function manyDays(txt) {
      var out = [];
      String(txt || "").split(/[,;\n]+/).forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var r = part.match(/^(?:dal\s+)?(\S+)\s*(?:-|–|al|fino al)\s*(\S+)$/i);
        var a = r && oneDay(r[1]), b = r && oneDay(r[2]);
        if (a && b && a <= b) {
          for (var d = a, n = 0; d <= b && n < 63; d = addDays(d, 1), n++) out.push(d);
        } else {
          var one = oneDay(part);
          if (one) out.push(one);
        }
      });
      return out;
    }
    // Eventi già presenti (es. il bot ha già messo le date approvate): niente doppioni.
    var have = {}, wkDays = {};
    [data.events, data.weekend, data.month].forEach(function (list) {
      (list || []).forEach(function (x) { have[(x.url || x.title) + "|" + serataDay(x, data)] = 1; });
    });
    (data.weekend || []).forEach(function (x) { if (x.day) wkDays[x.day] = 1; });
    var extraWeekend = [];
    (data.dubbi || []).forEach(function (e0) {
      var r = ok[e0.eid];
      if (!r) return;
      var days = manyDays(r["Giorno giusto"]);
      if (!days.length) days = [e0.day];
      var hm = String(r["Ora giusta"] || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
      var hh = hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : (e0.times && e0.times[0]) || "";
      days.forEach(function (day) {
        if (!day || day < today || have[(e0.url || e0.title) + "|" + day]) return;
        have[(e0.url || e0.title) + "|" + day] = 1;
        var e = Object.assign({}, e0, { day: day });
        if (hh) { e.times = [hh]; e.all_day = false; }
        e.start = serataStart(day, hh);
        (day === today ? extraToday : extraLater).push(e);
        if (wkDays[day]) extraWeekend.push(e);
      });
    });
    // Scheda "Aggiungi eventi": il foglio vince sempre sulla copia del bot (che serve
    // solo per la locandina salvata sul sito e per il link di condivisione).
    var isManual = function (x) { return x && String(x.source || "").toLowerCase() === "manuale"; };
    var norm = function (txt) { return String(txt || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); };
    var botCopy = {};
    [data.events, data.weekend, data.month].forEach(function (list) {
      (list || []).forEach(function (x) {
        if (isManual(x)) botCopy[norm(x.title) + "|" + serataDay(x, data)] = x;
      });
    });
    // Eventi scritti a mano: nel weekend con la stessa regola della scheda (anche sabato e domenica).
    var wkWindow = {};
    weekendDays(romeToday()).forEach(function (dk) { wkWindow[dk] = 1; });
    var realToday = romeToday();
    addRows.forEach(function (r) {
      if (String(r.Pubblica || "").toUpperCase() !== "SI" || !r.Titolo) return;
      var hm = String(r.Ora || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
      var hh = hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : "";
      var sec = CAT_KEYS[String(r.Categoria || "").toLowerCase()];
      if (!sec) { var h = hh ? parseInt(hh, 10) : 12; sec = h < 17 ? "day" : h < 21 ? "aperitivo" : "night"; }
      var pasto = String(r["Con cena/pranzo"] || "").toUpperCase();
      var venue = String(r["Instagram del locale"] || "").trim().replace(/^@/, "").toLowerCase();
      manyDays(r.Giorno).forEach(function (day) {
        if (!day || day < realToday) return;
        var copy = botCopy[norm(r.Titolo) + "|" + day];
        var poster = r.Locandina && safeUrl(posterUrl(r.Locandina)) ? posterUrl(r.Locandina) : "";
        var e = {
          id: "m-" + norm(r.Titolo).slice(0, 30) + "-" + day, eid: copy ? copy.eid : "m-" + norm(r.Titolo).slice(0, 30) + "-" + day,
          title: r.Titolo, kind: "web", source: "manuale", section: sec, section_label: r.Categoria || "",
          start: serataStart(day, hh), all_day: !hh, times: hh ? [hh] : [],
          where: r.Luogo || "", desc: r.Descrizione || null, url: r.Link || null,
          image: poster || (copy && copy.image) || null, localImage: copy && copy.image ? copy.image : null,
          venue: venue || null, day: day, pasto: pasto === "CENA" ? "cena" : pasto === "PRANZO" ? "pranzo" : null,
          prenota: String(r.Prenota || "").toUpperCase() === "SI",
          slug: copy && copy.slug ? copy.slug : slugify(r.Titolo) + "-" + day.replace(/-/g, ""),
          share: copy ? copy.share : null, ics: copy ? copy.ics : null
        };
        if (day === today) extraToday.push(e);
        else extraLater.push(e);
        if (wkWindow[day]) extraWeekend.push(e);
      });
    });
    var notManual = function (list) { return (list || []).filter(function (x) { return !isManual(x); }); };
    var byStart = function (a, b) { return String(a.start || "").localeCompare(String(b.start || "")); };
    var byDay = function (a, b) { return (a.all_day ? 1 : 0) - (b.all_day ? 1 : 0) || byStart(a, b); };
    out.events = fix(notManual(data.events).concat(extraToday)).sort(byDay);
    out.weekend = fix(notManual(data.weekend).concat(extraWeekend)).sort(byStart);
    out.month = fix(notManual(data.month).concat(extraLater)).sort(byStart);
    return out;
  }

  function getJSON(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }

  // Conta i clic su "Diventa Founder" e sul canale Telegram.
  function trackLink(id, path, title) {
    var link = document.getElementById(id);
    if (!link) return;
    link.addEventListener("click", function () {
      try {
        if (window.goatcounter && typeof window.goatcounter.count === "function") {
          window.goatcounter.count({ path: path, title: title, event: true });
        }
      } catch (err) { /* mai bloccare l'app */ }
    });
  }
  trackLink("founder", "clic/diventa-founder", "Diventa Founder");

  var lastLoad = 0;
  var SHEETS_WAIT_MS = 1200;   // quanto aspettare i fogli Google prima di mostrare gli eventi
  var SHEETS_MAX_MS = 10000;   // oltre questo tempo un foglio lento si lascia perdere

  // Una promessa che non aspetta mai più di "ms": poi vale "fallback".
  function withTimeout(promise, ms, fallback) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(fallback); } }, ms);
      promise.then(function (v) { if (!done) { done = true; clearTimeout(timer); resolve(v); } },
        function () { if (!done) { done = true; clearTimeout(timer); resolve(fallback); } });
    });
  }

  // Gli eventi del bot (events.json, sul sito) si mostrano subito. I fogli Google
  // (correzioni, eventi aggiunti, in evidenza) si aspettano al massimo poco più di
  // un secondo: se arrivano dopo, la pagina si aggiorna da sola quando ci sono.
  function load() {
    lastLoad = Date.now();
    var loadId = lastLoad;
    var base = Promise.all([
      getJSON("data/events.json"),
      getJSON("featured.json").catch(function () { return { items: [] }; }),
      getJSON("natale.json").catch(function () { return null; })
    ]);
    var sheets = Promise.all([
      withTimeout(featuredFromSheet(), SHEETS_MAX_MS, []),
      withTimeout(sheetRows(CORREZIONI_CSV), SHEETS_MAX_MS, []),
      withTimeout(sheetRows(APPROVATI_CSV), SHEETS_MAX_MS, []),
      withTimeout(sheetRows(AGGIUNTI_CSV), SHEETS_MAX_MS, [])
    ]);
    var lastKey = null;
    function show(b, s, complete) {
      if (loadId !== lastLoad) return; // nel frattempo è partito un caricamento più nuovo
      var data = applyFixes(b[0], s[1], s[2], s[3]);
      var manual = Array.isArray(b[1] && b[1].items) ? b[1].items : [];
      var featured = enrichFeatured(s[0].concat(manual), data);
      state.complete = complete;
      // Se i fogli non cambiano niente, non ridisegnare (niente salti sullo schermo).
      var key = JSON.stringify([data, featured, b[2]]);
      if (key === lastKey) { if (complete) focusShared(); return; }
      lastKey = key;
      state.data = data;
      state.natale = b[2];
      state.featured = featured;
      $("notice").hidden = true;
      renderMeta();
      render();
    }
    var early = withTimeout(sheets, SHEETS_WAIT_MS, null);
    return base.then(function (b) {
      return early.then(function (s) {
        if (s) { show(b, s, true); return; }
        show(b, [[], [], [], []], false);
        return sheets.then(function (s2) { show(b, s2, true); });
      });
    }).catch(function () {
      if (!state.data) {
        $("meta").textContent = t("loadError");
      }
    });
  }

  // Torna la rete: ricarica subito; va via la rete: avvisa che la lista è quella salvata.
  window.addEventListener("online", function () { load(); });
  window.addEventListener("offline", function () { renderMeta(); });

  // Aperta dalla schermata Home, l'app può restare in memoria per ore:
  // quando torna in primo piano ricarica gli eventi (al massimo ogni 10 minuti)
  // e nasconde quelli finiti nel frattempo.
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - lastLoad > 10 * 60000) load();
    else if (state.data) render();
  });

  document.querySelectorAll("[data-lang]").forEach(function (b) {
    b.addEventListener("click", function () { setLang(b.getAttribute("data-lang")); });
  });
  // Prenotazioni: quando si sa quali locali hanno la spunta, ridisegna
  document.addEventListener("kairos-prenota-pronto", function () { if (state.data) render(); });
  applyStatic();
  load();
})();
