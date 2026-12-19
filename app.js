/* Kairos: legge data/events.json (scritto dal bot ogni giorno alle 12)
   e featured.json (eventi in evidenza a pagamento, modificato a mano). */
(function () {
  "use strict";

  var ENDED_AFTER_MIN = 120; // un evento si considera finito 2 ore dopo l'ultimo orario
  // Foglio Google "Kairos – In evidenza", scheda Pubblico pubblicata come CSV.
  // Vuoto = si usa solo featured.json.
  // Foglio "Kairos – Eventi del bot" pubblicato: correzioni di Dario ed eventi dubbi approvati.
  // Correzioni della pagina admin (15/12): l'app le legge subito, come quelle del foglio.
  var ADMIN_RPC = "https://mjpyyvculoxcpdsymezd.supabase.co/rest/v1/rpc/correzioni_pubbliche";
  var ADMIN_KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica, come in prenota.js
  var CORREZIONI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=2&single=true&output=csv";
  var AGGIUNTI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=6&single=true&output=csv";
  var APPROVATI_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?gid=3&single=true&output=csv";
  var FEATURED_SHEET_CSV = "https://docs.google.com/spreadsheets/d/e/2PACX-1vTALvdD8JVT2I9tFnykuW6KL7sUDWw3Aovoah5ZajkMxWXXgrAYG68N16pR_SgR3JfwMqQHLgu3me7F/pub?gid=2&single=true&output=csv";
  var state = { data: null, featured: [], filter: "tutti", moFilter: "tutti", wkDay: "" };

  // ---- Lingua: italiano o inglese --------------------------------------
  var I18N = {
    it: {
      title: "Cosa fare oggi a Olbia",
      sched: "Nuovi eventi ogni giorno alle 12 · gio–sab anche alle 19",
      loading: "Carico gli eventi…",
      updated: "aggiornato alle",
      hdDay: "Oggi a Olbia", hdEve: "Stasera a Olbia", hdNight: "Stanotte a Olbia", hdWk: "Questo weekend a Olbia", hdMonth: "Questo mese a Olbia",
      nSerata: "serata", nSerate: "serate",
      gOne: "{n} serata {g}", gMany: "{n} serate {g}", gNoneOggi: "stasera niente {g}", gNoneWk: "questo weekend niente {g}", gNoneMo: "questo mese niente {g}",
      gNoneOggiT: "Stasera niente {g}.", gNoneWkT: "Questo weekend niente {g}.", gNoneMoT: "Questo mese niente {g}.",
      gWkHas: "Nel weekend ci sono serate {g} a Olbia.", gMoHas: "Nel mese ci sono serate {g} a Olbia.", gSeeWk: "Guarda il weekend", gSeeMo: "Guarda il mese",
      gAllOggi: "Mostra tutte le serate di stasera", gAllWk: "Mostra tutte le serate del weekend", gAllMo: "Mostra tutte le serate del mese", gClear: "Togli filtro",
      staleTitle: "Non ancora aggiornato a oggi", waitNoon: "programma completo alle 12", tbc: "orario da confermare", checkVenue: "verifica con il locale", posterBy: "Locandina del locale/organizzatore. È tua e vuoi toglierla? ", posterWrite: "Scrivici", privacy: "Privacy", legal: "Note legali", save: "Salva", saved: "Salvata", mine: "Le mie serate", remAsk: "Ti ricordo la serata con una notifica?", remYes: "Sì, avvisami", remNo: "No, grazie", remOk: "Fatto: ti avviso 2 ore prima.", remOk18: "Fatto: ti avviso alle 18:00 di quel giorno.", remBlocked: "Notifiche bloccate: puoi attivarle dalle impostazioni del browser.", remErr: "Promemoria non attivato. Riprova più tardi.", remIos: "Su iPhone i promemoria arrivano se aggiungi Kairos alla schermata Home.", shareDay: "Condividi la serata di oggi", wkStory: "Condividi il weekend", wkHead: "WEEKEND A OLBIA", tomorrow: "Domani", nextNote: "Serate già annunciate: il programma completo di ogni giorno arriva alle 12.", allMonth: "Tutto il mese", origText: "Testo originale", sendLink: "Manda il link (WhatsApp…)", liveNow: "In corso", emptyWait: "Il programma di oggi arriva alle 12.", nightMark: "notte", lateNow: "Stanotte", tmrMany: "eventi già annunciati", tmrOne: "evento già annunciato",
      stale: "Qui sotto ci sono gli eventi già annunciati per oggi. Il programma completo arriva alle 12.",
      loadError: "Non riesco a caricare gli eventi in questo momento. Riprova tra poco.", offTitle: "Sei offline", offSub: "Questa è l'ultima lista salvata{t}: si aggiorna da sola quando torna la rete.", offAt: ", aggiornata alle {h}",
      all: "Tutti", tonight: "Stasera", moodH: "Cosa ti va?", mood_day: "Di giorno", mood_aperitivo: "Aperitivo e cena", mood_night: "Dopocena", mood_club: "Ballare", mood_cultura: "Cultura", mood_cinema: "Cinema", mood_vivo: "Musica dal vivo", wkDaysH: "Quando esci?", wkDayN: "serate", wkDayOne: "serata", wkDayNone: "Questo giorno niente: prova un altro giorno o tocca di nuovo il giorno per vedere tutto il weekend.",
      sec_day: "Giorno", sec_aperitivo: "Aperitivo & cena", weekendTitle: "Questo weekend", wkNights: "serate già annunciate", wkNight: "serata già annunciata", wkAt: "alle", sec_night: "Dopocena & notte", sec_club: "Club", sec_cultura: "Cultura", sec_cinema: "Cinema",
      today: "Oggi", also: "anche", poster: "Locandina",
      seePost: "Vedi il post", tickets: "Orari e biglietti", details: "Dettagli", directions: "Come arrivare", mapOpen: "Apri in Mappe", mapAria: "Apri {L} in Mappe con il percorso", mapAlt: "Mappa: {L}, {A}", instT: "Metti Kairos sul telefono", instA: "Apri gli eventi di oggi con un tocco, come un'app.", instGo: "Installa", instIos: "Tocca {S} <b>Condividi</b> qui sotto, poi <b>Aggiungi alla schermata Home</b>.", instHow: "Come si fa", instClose: "Chiudi", report: "Segnala un errore", sharedGone: "L'evento che ti hanno mandato non è più in programma: ecco cosa c'è oggi a Olbia.", share: "Condividi", calendar: "Calendario", shareAt: "alle", shareAsk: "Ci andiamo? 👀", tonight: "Stasera", todayW: "Oggi",
      featured: "IN EVIDENZA",
      conCena: "Con cena",
      conPranzo: "Con pranzo",
      story: "Storia", storyTitle: "Condividi nella tua storia", storyWait: "Preparo l'immagine…",
      storyHelp: "Link già copiato: in Instagram aggiungi lo sticker Link e incolla.",
      storyShare: "Condividi su Instagram", storyDownload: "Scarica l'immagine", storyFail: "Non sono riuscito a preparare l'immagine. Riprova.",
      storyBook: "Prenota su Kairos", storyMore: "Scopri su Kairos",
      deskTag: "LIVE, CLUB, CULTURA E CINEMA A OLBIA", deskSub: "Ogni giorno, gratis · kairosolbia.it", deskPhone: "Kairos è fatto per il telefono", deskScan: "Inquadra il codice con la fotocamera", deskGo: "Continua sul computer →",
      cineToday: "Al cinema oggi", cineFilm: "film", cineFrom: "dalle", cineNext: "Il prossimo", cineMap: "Mappa", cineTix: "Biglietti", cineGone: "Già iniziati",
      dayTitle: "La storia di oggi", dayHead: "OGGI A OLBIA", dayMore: "e altre {n} su Kairos", dayMoreOne: "e un'altra su Kairos", dayCinema: "Cinema Teatro Olbia · {n} film", dayLink: "Manda solo il link",
      emptyEnded: "Per oggi gli eventi di questa categoria sono finiti. I nuovi arrivano domani alle 12.",
      emptyNone: "Per ora tutto tranquillo: nessun evento segnalato.",
      founder: "Diventa Founder", founderSub: "Kairos è gratis per tutti: aiutaci a tenerlo vivo",
      install: "Metti Kairos sul telefono",
      venueQ: "Hai un locale a Olbia?", venueLink: "Metti il tuo evento in evidenza", promoTitle: "Hai un locale o organizzi un evento?", promoText: "Metti la tua serata in evidenza: compare in cima a Kairos, prima di tutto il resto.", promoBtn: "Scopri come", slotTitle: "Qui potrebbe esserci la tua serata", slotText: "Metti il tuo evento in evidenza su Kairos",
      by: "un progetto di", monthTitle: "Questo mese a Olbia", monthShort: "Questo mese", monthChip: "Mese", wkChip: "Weekend", wkViewTitle: "Questo weekend a Olbia", featChip: "In evidenza", forVenues: "Per i locali", featViewTitle: "In evidenza a Olbia", featEmpty: "Per ora nessun evento in evidenza.", wkEmpty: "Per ora nessuna serata annunciata per il weekend.", wkNextTitle: "Il prossimo weekend", wkNextViewTitle: "Il prossimo weekend a Olbia", wkNextEmpty: "Le serate del prossimo weekend escono di solito da mercoledì.", wkSeeMonth: "Intanto guarda il Mese", monthTeaser: "appuntamenti in arrivo", monthOne: "appuntamento in arrivo", monthThisWeek: "Questa settimana", monthNextWeek: "Settimana prossima", monthLater: "Più avanti", monthBack: "Oggi", monthEmpty: "Per ora nessun appuntamento annunciato.", shareApp: "Condividi Kairos", qrApp: "Mostra il QR di Kairos", qrTitle: "Inquadra e apri Kairos", qrSub: "kairosolbia.it · cosa fare oggi a Olbia", close: "Chiudi", shareAppText: "Guarda Kairos: ogni giorno cosa fare a Olbia, serate, eventi e cinema. Gratis", filtersLabel: "Filtra gli eventi", featuredLabel: "In evidenza",
      home: "Kairos, pagina iniziale", telegram: "Apri il canale Kairos su Telegram",
      langLabel: "Lingua", bookable: "Prenota", discover: "Scopri"
    },
    en: {
      title: "What to do in Olbia today",
      sched: "New events every day at 12 noon · Thu–Sat also at 7 pm",
      loading: "Loading events…",
      updated: "updated at",
      hdDay: "Today in Olbia", hdEve: "Tonight in Olbia", hdNight: "Tonight in Olbia", hdWk: "This weekend in Olbia", hdMonth: "This month in Olbia",
      nSerata: "event", nSerate: "events",
      gOne: "{n} {g} event", gMany: "{n} {g} events", gNoneOggi: "no {g} tonight", gNoneWk: "no {g} this weekend", gNoneMo: "no {g} this month",
      gNoneOggiT: "No {g} tonight.", gNoneWkT: "No {g} this weekend.", gNoneMoT: "No {g} this month.",
      gWkHas: "There are {g} nights in Olbia this weekend.", gMoHas: "There are {g} nights in Olbia this month.", gSeeWk: "See the weekend", gSeeMo: "See the month",
      gAllOggi: "Show all tonight's events", gAllWk: "Show all this weekend's events", gAllMo: "Show all this month's events", gClear: "Clear filter",
      staleTitle: "Not updated for today yet", waitNoon: "full programme at noon", tbc: "time to be confirmed", checkVenue: "check with the venue", posterBy: "Poster by the venue/organiser. Is it yours and want it removed? ", posterWrite: "Write to us", privacy: "Privacy", legal: "Legal notice", save: "Save", saved: "Saved", mine: "My nights", remAsk: "Want a notification to remind you?", remYes: "Yes, remind me", remNo: "No, thanks", remOk: "Done: we'll remind you 2 hours before.", remOk18: "Done: we'll remind you at 6 pm that day.", remBlocked: "Notifications are blocked: you can turn them on in your browser settings.", remErr: "Reminder not set. Please try again later.", remIos: "On iPhone, reminders work once you add Kairos to your Home Screen.", shareDay: "Share tonight in Olbia", wkStory: "Share the weekend", wkHead: "WEEKEND IN OLBIA", tomorrow: "Tomorrow", nextNote: "Nights already announced: each day's full programme arrives at noon.", allMonth: "The whole month", origText: "Original text (Italian)", sendLink: "Send the link (WhatsApp…)", liveNow: "On now", emptyWait: "Today's programme arrives at noon.", nightMark: "late night", lateNow: "Tonight", tmrMany: "events already announced", tmrOne: "event already announced",
      stale: "Below are the events already announced for today. The full programme arrives at noon.",
      loadError: "We can't load the events right now. Please try again shortly.", offTitle: "You're offline", offSub: "This is the last saved list{t}: it updates by itself when you're back online.", offAt: ", updated at {h}",
      all: "All", tonight: "Tonight", moodH: "What are you up for?", mood_day: "Daytime", mood_aperitivo: "Aperitivo & dinner", mood_night: "After dinner", mood_club: "Dancing", mood_cultura: "Culture", mood_cinema: "Cinema", mood_vivo: "Live music", wkDaysH: "When are you going out?", wkDayN: "nights", wkDayOne: "night", wkDayNone: "Nothing on this day: try another day, or tap the day again to see the whole weekend.",
      sec_day: "Daytime", sec_aperitivo: "Aperitivo & dinner", weekendTitle: "This weekend", wkNights: "nights already announced", wkNight: "night already announced", wkAt: "at", sec_night: "After dinner", sec_club: "Clubs", sec_cultura: "Culture", sec_cinema: "Cinema",
      today: "Today", also: "also", poster: "Poster",
      seePost: "See the post", tickets: "Times & tickets", details: "Details", directions: "Get directions", mapOpen: "Open in Maps", mapAria: "Get directions to {L} in Maps", mapAlt: "Map: {L}, {A}", instT: "Add Kairos to your phone", instA: "Open today's events with one tap, like an app.", instGo: "Install", instIos: "Tap {S} <b>Share</b> below, then <b>Add to Home Screen</b>.", instHow: "How to", instClose: "Close", report: "Report a mistake", sharedGone: "The event you were sent is no longer on: here's what's on in Olbia today.", share: "Share", calendar: "Calendar", shareAt: "at", shareAsk: "Shall we go? 👀", tonight: "Tonight", todayW: "Today",
      featured: "FEATURED",
      conCena: "With dinner",
      conPranzo: "With lunch",
      story: "Story", storyTitle: "Share to your story", storyWait: "Preparing the image…",
      storyHelp: "Link already copied: in Instagram add the Link sticker and paste.",
      storyShare: "Share on Instagram", storyDownload: "Download image", storyFail: "Couldn't prepare the image. Please try again.",
      storyBook: "Book on Kairos", storyMore: "Discover on Kairos",
      deskTag: "LIVE MUSIC, CLUBS, CULTURE AND CINEMA IN OLBIA", deskSub: "Every day, free · kairosolbia.it", deskPhone: "Kairos is made for your phone", deskScan: "Point your camera at the code", deskGo: "Continue on this computer →",
      cineToday: "At the cinema today", cineFilm: "films", cineFrom: "from", cineNext: "Next", cineMap: "Map", cineTix: "Tickets", cineGone: "Already started",
      dayTitle: "Today's story", dayHead: "TODAY IN OLBIA", dayMore: "and {n} more on Kairos", dayMoreOne: "and 1 more on Kairos", dayCinema: "Cinema Teatro Olbia · {n} films", dayLink: "Just send the link",
      emptyEnded: "Today's events in this category are over. New ones arrive tomorrow at noon.",
      emptyNone: "All quiet for now: no events listed.",
      founder: "Become a Founder", founderSub: "Kairos is free for everyone: help us keep it alive",
      install: "Add Kairos to your phone",
      venueQ: "Own a venue in Olbia?", venueLink: "Feature your event", promoTitle: "Own a venue or organising an event?", promoText: "Feature your night: it shows at the top of Kairos, before everything else.", promoBtn: "Find out how", slotTitle: "Your night could be here", slotText: "Feature your event on Kairos",
      by: "a project by", monthTitle: "This month in Olbia", monthShort: "This month", monthChip: "Month", wkChip: "Weekend", wkViewTitle: "This weekend in Olbia", featChip: "Featured", forVenues: "For venues", featViewTitle: "Featured in Olbia", featEmpty: "No featured events right now.", wkEmpty: "No nights announced for the weekend yet.", wkNextTitle: "Next weekend", wkNextViewTitle: "Next weekend in Olbia", wkNextEmpty: "Next weekend's nights usually come out from Wednesday.", wkSeeMonth: "Meanwhile, see the month", monthTeaser: "events coming up", monthOne: "event coming up", monthThisWeek: "This week", monthNextWeek: "Next week", monthLater: "Later on", monthBack: "Today", monthEmpty: "Nothing announced yet.", shareApp: "Share Kairos", qrApp: "Show the Kairos QR code", qrTitle: "Scan to open Kairos", qrSub: "kairosolbia.it · what to do in Olbia today", close: "Close", shareAppText: "Check out Kairos: what to do in Olbia every day, nights out, events and cinema. Free", filtersLabel: "Filter events", featuredLabel: "Featured",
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

  var TITOLO_PAGINA = document.title; // titolo per Google, scritto in index.html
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
    // In italiano resta il titolo scritto in index.html (quello che legge Google); in inglese si traduce.
    document.title = lang === "en" ? "Kairos · " + t("title") : TITOLO_PAGINA;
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

  // "Oggi" è il giorno della serata (6/12): cambia alle 05:00, non a mezzanotte, come nel bot
  // (costa_today/giornata.py). Sabato all'01:00 è ancora sabato sera: la gente è ancora fuori.
  function romeClock() {
    var p = {};
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { day: p.year + "-" + p.month + "-" + p.day, hour: parseInt(p.hour, 10) % 24 };
  }
  // Tra le 00:00 e le 05:00: la notte della serata di ieri sera.
  function isNight() { return romeClock().hour < 5; }
  function romeToday() {
    var c = romeClock();
    return c.hour < 5 ? addDays(c.day, -1) : c.day; // formato AAAA-MM-GG
  }
  window.KairosOggi = romeToday;
  // "Oggi" di giorno, "Stanotte" tra le 00:00 e le 05:00 (la serata è ancora quella di ieri sera).
  function todayWord(key) { return isNight() ? t("lateNow") : t(key); }

  // Testata (brief del 14/12): il titolo della vista Oggi cambia con l'ora di Olbia.
  // 05:00–16:59 "Oggi", 17:00–23:59 "Stasera", 00:00–04:59 "Stanotte" (la notte dura fino alle 05).
  function headTitleKey(hour) { return hour < 5 ? "hdNight" : hour < 17 ? "hdDay" : "hdEve"; }
  function setHeadTitle(h1, text) {
    h1.textContent = text;
    h1.appendChild(el("span", "hd-dot", "."));
    fitHeadTitle(h1);
  }
  // Al massimo due righe: i titoli lunghi ("Questo weekend a Olbia" a 360 px, testo al 130%)
  // scendono di 2 px alla volta, fino a 28 px.
  function fitHeadTitle(h1) {
    if (!h1.isConnected) return;
    h1.style.fontSize = "";
    h1.style.minHeight = "0px"; // l'altezza fissa delle due righe non deve ingannare la misura
    var size = parseFloat(getComputedStyle(h1).fontSize);
    while (size > 28 && h1.offsetHeight > size * 0.95 * 2 + 4) {
      size -= 2; h1.style.fontSize = size + "px";
    }
    h1.style.minHeight = "";
  }
  window.addEventListener("resize", function () {
    Array.prototype.forEach.call(document.querySelectorAll("h1.hd-title"), fitHeadTitle);
  });
  function nSerate(n) { return n + " " + t(n === 1 ? "nSerata" : "nSerate"); }
  function renderHeadTitle() {
    var h1 = $("home-title");
    if (h1) setHeadTitle(h1, t(headTitleKey(romeClock().hour)));
  }
  // Alle 17 e alle 05 il titolo cambia anche con l'app aperta.
  setInterval(renderHeadTitle, 60000);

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

  // Club e dopocena con un orario solo ("23:00"), senza ora di fine: la serata vale fino alle 05:00.
  function openEnded(event) {
    if (event.section !== "night" && event.section !== "club") return false;
    var times = event.times || [];
    return !times.length || String(times[times.length - 1]).indexOf("–") < 0;
  }
  function nightEnd(event) {
    var offset = (event.start || "").slice(16) || "+01:00";
    var day = serataDay(event);
    // Dopocena con un orario di sera (concerto alle 21:30): finisce verso le 01:00, non alle 05:00.
    // Club, orari dalle 23 in poi e serate senza orario: valgono fino alle 05:00.
    var first = String((event.times || [])[0] || "").slice(0, 5);
    if (event.section === "night" && /^\d\d:\d\d$/.test(first) && first >= "17:00" && first < "23:00") {
      var d = dateAt(event, first);
      if (d) return new Date(d.getTime() + 210 * 60000);
    }
    return day ? new Date(addDays(day, 1) + "T05:00:00" + offset) : null;
  }

  // "In corso": la serata di oggi è iniziata e non è ancora finita.
  function isLive(event) {
    if (!state.data || state.data.date !== romeToday() || event.section === "cinema") return false;
    var first = String((event.times || [])[0] || "").slice(0, 5);
    if (!/^\d\d:\d\d$/.test(first)) return false;
    var start = dateAt(event, first);
    if (start && first < FINE_NOTTE) start = new Date(start.getTime() + 86400000);
    return !!start && Date.now() >= start.getTime() && !isEnded(event);
  }

  function isEnded(event) {
    if (!state.data || state.data.date !== romeToday()) return false;
    if (openEnded(event)) {
      var end = nightEnd(event);
      return !!end && !isNaN(end) && Date.now() >= end.getTime();
    }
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
  function announcedToday() { return announcedOn(romeToday()); }
  function announcedOn(day) {
    var d = state.data, seen = {};
    if (!d) return [];
    return [].concat(d.weekend || [], d.month || []).filter(function (e) {
      if (!e || e.day !== day || !e.title) return false;
      var k = (e.title + "|" + (e.where || "")).toLowerCase();
      if (seen[k]) return false;
      seen[k] = 1;
      return true;
    }).sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
  }

  // Mattina prima del giro delle 12 (con un margine fino alle 14): dati di ieri, ma nessun problema.
  function morningWait() {
    var d = state.data;
    if (!d || !d.date || isNight()) return false;
    return d.date < romeToday() && romeClock().hour < 14;
  }

  function visibleEvents() {
    if (!state.data) return [];
    if (state.data.date !== romeToday()) return announcedToday();
    return state.data.events.filter(function (e) { return !isEnded(e); });
  }

  var SECTION_ORDER = ["day", "aperitivo", "night", "club", "cultura", "cinema"];

  // Genere musicale (12/12): c'è solo se il post lo dice; etichetta sulla serata e filtro.
  // Il catalogo (17/12, circa 30 generi in 4 famiglie) è il pacchetto generi.js, condiviso con l'admin.
  // Se non si carica, l'app funziona lo stesso, solo senza generi.
  var GEN = window.KairosGeneri || null;
  var GENRE_ORDER = GEN ? GEN.ordine : [];
  function genreOk(key) { return !!(GEN && key && GEN.dati(key)); }
  function genreIcon(key) {
    var d = GEN ? GEN.icona(key) : "";
    if (!d) return null;
    var span = document.createElement("span");
    span.className = "g-ico";
    span.setAttribute("aria-hidden", "true");
    span.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
    return span;
  }
  function genreLabel(key) { return GEN ? GEN.etichetta(key, lang) : ""; }
  // Dati vecchi (nomi di prima del 17/12) o sconosciuti: portati al nome nuovo, o tolti.
  function normGeneri(data) {
    [data.events, data.weekend, data.month].forEach(function (list) {
      (list || []).forEach(function (e) { if (e && e.genre) e.genre = GEN ? GEN.id(e.genre) || null : null; });
    });
    return data;
  }
  // Filtro di genere attivo (brief testata, 13/12): etichetta sopra il titolo, riga e lista che lo seguono.
  // Il titolo grande non cambia. Il genere scelto vale in Oggi, Weekend e Mese.
  function genreKeyOf(id) { var k = String(id || ""); return k.indexOf("g-") === 0 && genreOk(k.slice(2)) ? k.slice(2) : ""; }
  function gText(key, g, n) { return t(key).replace("{g}", genreLabel(g).toLowerCase()).replace("{n}", n); }
  function genreDef(key) {
    return { id: "g-" + key, genre: true, label: genreLabel(key), test: function (e) { return e.genre === key; } };
  }
  // Il filtro scelto resta in vista nella fila dei filtri (anche quando arriva da un'altra vista).
  function showPressed(bar) {
    var on = bar && bar.querySelector('[aria-pressed="true"]');
    if (!on || on.offsetLeft + on.offsetWidth <= bar.clientWidth) return;
    bar.scrollLeft = on.offsetLeft - 20;
  }
  function genreTag(key, onClear) {
    var tag = el("span", "hd-tag");
    tag.appendChild(el("span", "hd-tag-t", genreLabel(key)));
    var x = el("button", "hd-tag-x", "\u00d7");
    x.type = "button";
    x.setAttribute("aria-label", t("gClear"));
    x.addEventListener("click", onClear);
    tag.appendChild(x);
    return tag;
  }
  // Zero serate con il filtro: una scheda al posto della lista, con l'invito solo se le serate ci sono davvero.
  function genreNone(key, scope, go, onAll) {
    var box = el("div", "g-none");
    box.appendChild(el("h2", null, gText(scope === "oggi" ? "gNoneOggiT" : scope === "weekend" ? "gNoneWkT" : "gNoneMoT", key)));
    if (go) {
      box.appendChild(el("p", null, gText(go.text, key)));
      var b = el("button", "g-go", t(go.label));
      b.type = "button";
      b.addEventListener("click", go.open);
      box.appendChild(b);
    }
    var all = el("button", "g-all", t(scope === "oggi" ? "gAllOggi" : scope === "weekend" ? "gAllWk" : "gAllMo"));
    all.type = "button";
    all.addEventListener("click", onAll);
    box.appendChild(all);
    return box;
  }

  function filterDefs(events) {
    var defs = [
      { id: "tutti", label: t("all"), test: function () { return true; } },
      { id: "stasera", label: t("tonight"), test: isTonight }
    ];
    SECTION_ORDER.forEach(function (key) {
      var sample = events.filter(function (e) { return e.section === key; })[0];
      if (sample) defs.push({ id: key, label: moodLabel(key, sample), test: function (e) { return e.section === key; } });
    });
    GENRE_ORDER.forEach(function (key) {
      if (events.some(function (e) { return e.genre === key; }))
        defs.push({ id: "g-" + key, genre: true, label: genreLabel(key), test: function (e) { return e.genre === key; } });
    });
    return moodDefs(events, defs);
  }

  // "Cosa ti va?" (15/12): i momenti come riquadri con icona e numero, i generi in fila sotto.
  // Un riquadro scelto si spegne con un altro tocco (torna a "Tutti").
  var MOOD_ICONS = {
    stasera: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    day: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    aperitivo: '<path d="M8 22h8M12 15v7M5 3h14l-7 12z"/>',
    night: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    club: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3a9 9 0 0 1 9 9"/>',
    cultura: '<path d="M3 21h18M4 10h16M12 3 4 8h16zM6 10v8M10 10v8M14 10v8M18 10v8"/>',
    cinema: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    vivo: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>'
  };
  // "Musica dal vivo": i generi suonati dal vivo, insieme (famiglia Dal vivo, classica e dinner show).
  function isVivo(e) { return !!(GEN && e.genre && GEN.dalVivo(e.genre)); }
  function moodLabel(key, sample) { return (I18N[lang] && I18N[lang]["mood_" + key]) || (sample ? sectionLabel(sample) : key); }
  function moodDefs(events, defs) {
    if (events.some(isVivo)) {
      var at = 0;
      defs.forEach(function (d, i) { if (!d.genre) at = i + 1; });
      defs.splice(at, 0, { id: "vivo", label: moodLabel("vivo"), test: isVivo });
    }
    return defs;
  }
  // Toccare un filtro ridisegna la pagina: il blocco toccato resta fermo sullo schermo, non si torna
  // in cima. Dove il telefono lo sa fare, la lista cambia con una breve dissolvenza (View Transitions).
  function keepScroll(fn, anchorSel) {
    var top = function () { var a = anchorSel && document.querySelector(anchorSel); return a ? a.getBoundingClientRect().top : null; };
    var run = function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0, t0 = top();
      fn();
      window.scrollTo(0, y);
      var t1 = top();
      if (t0 !== null && t1 !== null && Math.abs(t1 - t0) > 0.5) window.scrollTo(0, y + t1 - t0);
    };
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !calm) {
      try { document.startViewTransition(run); return; } catch (err) {}
    }
    run();
  }
  // Animazioni di nuova generazione (15/12): solo dove il telefono le sa fare e se non si è chiesto
  // di ridurre il movimento. Altrimenti tutto funziona uguale, senza animazione.
  function canAnimate() {
    return !!document.startViewTransition && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  // Le locandine compaiono con una dissolvenza quando sono pronte, non a pezzi.
  function fadeIn(img) {
    img.classList.add("k-fade");
    var on = function () { img.classList.add("in"); };
    if (img.complete && img.naturalWidth) on(); else { img.addEventListener("load", on); img.addEventListener("error", on); }
  }
  function moodFilters(box, defs, events, cur, pick) {
    box.textContent = "";
    box.classList.add("mood");
    var grid = el("div", "mood-grid"), row = el("div", "mood-genres"), tiles = 0;
    defs.forEach(function (d) {
      if (d.id === "tutti") return;
      var hits = events.filter(d.test), on = d.id === cur;
      var n = d.id === "cinema" ? filmGroups(hits).length : hits.length;
      if (!n && !on) return;
      if (d.id === "stasera" && n === events.length && !on) return;
      var b;
      if (d.genre) {
        b = el("button", "chip chip-genre", d.label);
        var gi = genreIcon(d.id.slice(2)); if (gi) b.insertBefore(gi, b.firstChild);
        if (n) b.appendChild(el("span", "n", String(n)));
        row.appendChild(b);
      } else {
        b = el("button", "mood-t");
        var ic = el("span", "mood-i");
        ic.setAttribute("aria-hidden", "true");
        ic.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (MOOD_ICONS[d.id] || MOOD_ICONS.night) + "</svg>";
        b.appendChild(ic);
        b.appendChild(el("span", "mood-l", d.label));
        b.appendChild(el("span", "mood-n", String(n)));
        grid.appendChild(b);
        tiles++;
      }
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () { keepScroll(function () { pick(on ? "tutti" : d.id); }, box.id ? "#" + box.id : "#month-view .mo-filters"); });
    });
    // Un solo riquadro mostrerebbe tutto: non serve.
    var keepGrid = tiles > 1 || grid.querySelector('[aria-pressed="true"]');
    if (keepGrid) {
      box.appendChild(el("h2", "mood-h", t("moodH")));
      box.appendChild(grid);
    }
    if (row.children.length) box.appendChild(row);
    showPressed(row);
    return !!(keepGrid || row.children.length);
  }

  function renderFilters(events) {
    var box = $("filters");
    box.textContent = "";
    var defs = filterDefs(events);
    var gk = genreKeyOf(state.filter);
    if (gk && !defs.some(function (d) { return d.id === state.filter; })) defs.push(genreDef(gk));
    if (!defs.some(function (d) { return d.id === state.filter; })) state.filter = "tutti";
    var shown = moodFilters(box, defs, events, state.filter, function (id) { state.filter = id; render(); });
    // Nessun evento o niente da scegliere: la barra non serve.
    box.style.display = shown && (events.length || gk) ? "" : "none";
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
        goView(c[0]);
      });
      frag.appendChild(b);
    });
    return frag;
  }

  // Oggi · Weekend · Mese: col tasto o scorrendo col dito. La pagina nuova entra dal lato giusto.
  var VIEWS = ["oggi", "weekend", "mese"];
  function curView() {
    if (!document.body.classList.contains("show-month")) return "oggi";
    return VIEWS.indexOf(viewMode) >= 0 ? viewMode : "";
  }
  function goView(target) {
    var from = curView();
    if (target === from || VIEWS.indexOf(target) < 0) return;
    var change = function () {
      if (target === "oggi") { closeMonth(); return; }
      trackPath("clic/" + target + "/categoria");
      if (document.body.classList.contains("show-month")) {
        try { history.replaceState({ mese: 1 }, "", "#" + target); } catch (err) {}
        openMonth(false, target);
      } else {
        openMonth(true, target);
      }
    };
    var after = function () { if (target === "oggi" && location.hash) { try { history.back(); } catch (err) {} } };
    if (canAnimate()) {
      var html = document.documentElement;
      html.setAttribute("data-swipe", from && VIEWS.indexOf(target) < VIEWS.indexOf(from) ? "prev" : "next");
      // Logo e tasti restano fermi solo se si vedono: dal fondo della pagina cambia tutto insieme.
      html.classList.toggle("vt-giu", (window.pageYOffset || 0) > 40);
      try {
        var vt = document.startViewTransition(change);
        var end = function () { html.removeAttribute("data-swipe"); html.classList.remove("vt-giu"); };
        vt.finished.then(end, end);
        vt.updateCallbackDone.then(after, after);
        return;
      } catch (err) { html.removeAttribute("data-swipe"); html.classList.remove("vt-giu"); }
    }
    change();
    after();
  }
  // Scorrere col dito a destra o a sinistra cambia vista (non sopra le file che scorrono da sole).
  (function () {
    var sw = null;
    document.addEventListener("touchstart", function (ev) {
      sw = null;
      if (ev.touches.length !== 1 || evOpen || document.querySelector(".bk-overlay, .story-back, .poster-full, .qr-back, #inst:not([hidden])")) return;
      var tg = ev.target;
      if (tg && tg.closest && tg.closest(".filters, .mood-genres, .mo-strip, .chips, .mine, input, textarea, select, [data-noswipe]")) return;
      sw = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now() };
    }, { passive: true });
    document.addEventListener("touchend", function (ev) {
      if (!sw || !ev.changedTouches.length) return;
      var s = sw; sw = null;
      var dx = ev.changedTouches[0].clientX - s.x, dy = ev.changedTouches[0].clientY - s.y;
      if (Date.now() - s.t > 700 || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
      var from = curView(), i = VIEWS.indexOf(from);
      if (i < 0) return;
      var next = VIEWS[i + (dx < 0 ? 1 : -1)];
      if (next) { trackPath("gesto/" + next); goView(next); }
    }, { passive: true });
  })();

  // Conta i clic sui link degli eventi (GoatCounter, senza cookie): servono a
  // mostrare ai locali quante persone hanno aperto il loro evento.
  function slug(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "evento";
  }

  // "Come arrivare": apre Mappe su iPhone/iPad, Google Maps altrove.
  var PIN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  // ---- Mappe dei locali (9/12): web/mappe/mappe.json, preparato a mano da tools/mappe.py ----
  // Si carica una volta, alla prima serata aperta; se non arriva, niente mappa e nessun messaggio.
  var mappe = null, mappeReq = null;
  function caricaMappe() {
    if (mappe) return Promise.resolve(mappe);
    if (!mappeReq) {
      mappeReq = fetch("mappe/mappe.json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { mappe = (d && d.locali) || {}; return mappe; })
        .catch(function () { mappeReq = null; return null; });
    }
    return mappeReq;
  }
  function mappaDi(e) {
    // Solo l'indirizzo del locale stesso (non vale_per). Cinema, Natale e aggiunti senza profilo: niente.
    var slug = String(e.venue || "").replace(/^@/, "").toLowerCase();
    var m = slug && mappe && mappe[slug];
    if (!m || (m.stato !== "ok" && m.stato !== "a_mano") || !m.file || m.lat == null || m.lon == null) return null;
    return { slug: slug, m: m };
  }
  var MAP_GO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>';
  var MAP_PIN_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
  var MAP_CHEV_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8C8C8C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
  // Riquadro con la mappa: tocco = percorso in Apple Mappe (iPhone) o Google Maps (altrove).
  function mapBox(x, onFail) {
    var m = x.m, ll = m.lat + "," + m.lon;
    var a = el("a", "ev-map");
    a.href = isIOS()
      ? "https://maps.apple.com/?daddr=" + ll + "&q=" + encodeURIComponent(m.nome)
      : "https://www.google.com/maps/dir/?api=1&destination=" + ll;
    a.target = "_blank"; a.rel = "noopener";
    a.setAttribute("aria-label", t("mapAria").replace("{L}", m.nome));
    a.addEventListener("click", function () { trackPath("clic/mappa-img/" + x.slug); });
    var ph = el("span", "ev-map-ph");
    var img = el("img");
    img.src = "mappe/" + encodeURIComponent(m.file);
    img.width = 800; img.height = 500;
    img.loading = "lazy"; img.decoding = "async";
    img.alt = t("mapAlt").replace("{L}", m.nome).replace("{A}", m.indirizzo);
    img.addEventListener("error", onFail);
    ph.appendChild(img);
    var go = el("span", "ev-map-go");
    go.innerHTML = MAP_GO_SVG;
    go.appendChild(document.createTextNode(t("mapOpen")));
    ph.appendChild(go);
    a.appendChild(ph);
    var bd = el("span", "ev-map-bd");
    var ic = el("span", "ev-map-i"); ic.innerHTML = MAP_PIN_SVG; bd.appendChild(ic);
    var tx = el("span");
    tx.appendChild(el("b", null, m.nome));
    tx.appendChild(el("small", null, m.indirizzo + (m.quartiere ? " · " + m.quartiere : "")));
    bd.appendChild(tx);
    var ch = el("span", "ev-map-i"); ch.innerHTML = MAP_CHEV_SVG; bd.appendChild(ch);
    a.appendChild(bd);
    var attr = el("p", "ev-map-attr", "© ");
    var osm = el("a", null, "OpenStreetMap");
    osm.href = "https://www.openstreetmap.org/copyright"; osm.target = "_blank"; osm.rel = "noopener";
    attr.appendChild(osm);
    return [a, attr];
  }

  function mapsUrl(where) {
    var place = String(where || "").replace(/\s+/g, " ").trim();
    if (!place) return null;
    // Luogo troppo vago (solo il paese): meglio nessun pulsante che un posto sbagliato.
    if (/^(olbia|porto rotondo|pittulongu|golfo aranci|san pantaleo)$/i.test(place)) return null;
    var query = /olbia|porto rotondo|pittulongu|golfo aranci|san pantaleo|porto san paolo|arzachena|san teodoro/i.test(place)
      ? place : place + ", Olbia";
    return isIOS()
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
    var when = (hour >= 18 ? t("tonight") : todayWord("todayW")) + (time ? " " + t("shareAt") + " " + time : "");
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
  // Qui la finestra «Condividi nella tua storia»; il disegno è in storia.js.
  var STORY_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><circle cx="12" cy="12" r="3.2"/></svg>';
  function storySlug(e) {
    if (e.slug) return e.slug;
    var m = String(e.share || "").match(/e\/([a-z0-9-]+)\.html/);
    return m ? m[1] : "";
  }
  function storyLink(e) {
    var slug = storySlug(e);
    return SITE + "?" + (slug ? "evento=" + slug + "&" : "") + "da=storia";
  }
  function canBook(e) {
    try { return !!(window.KairosPrenota && window.KairosPrenota.bottone(e, e.day || romeToday())); } catch (err) { return false; }
  }

  // Il disegno delle storie sta in storia.js (17/12), un modulo a parte che si scarica
  // solo quando serve. Qui gli passiamo, una volta sola, le poche cose dell'app che usa.
  var storia = null;
  function modStoria() {
    if (!storia) {
      storia = import("./storia.js?v=1").then(function (m) {
        m.collega({
          t: t, safeUrl: safeUrl, isKairos: isKairos, sectionLabel: sectionLabel, pastoLabel: pastoLabel,
          romeToday: romeToday, weekendDay: weekendDay, eventTime: eventTime, canBook: canBook, visibleEvents: visibleEvents
        });
        return m;
      });
      // Se non si scarica (rete assente), al prossimo tocco si riprova.
      storia.catch(function () { storia = null; });
    }
    return storia;
  }
  function storyBlob(e) { return modStoria().then(function (m) { return m.storyBlob(e); }); }
  function dayStoryBlob(opt) { return modStoria().then(function (m) { return m.dayStoryBlob(opt); }); }

  // Apre la cartolina del giorno (tasto in alto e tasto in fondo alla serata di oggi).
  function openDayStory() {
    if (!visibleEvents().length) { shareAppLink(); return; }
    var only = el("button", "story-link"); only.type = "button"; only.textContent = t("dayLink");
    only.addEventListener("click", shareAppLink);
    openStory({ title: "oggi" }, {
      title: t("dayTitle"), link: SITE + "?da=storia-oggi", name: "oggi-" + romeToday(), blob: dayStoryBlob, extra: only
    });
  }
  // Cartolina del weekend: le serate di venerdì, sabato e domenica.
  function openWeekendStory(items) {
    var only = el("button", "story-link"); only.type = "button"; only.textContent = t("dayLink");
    only.addEventListener("click", shareAppLink);
    var days = weekendDays(romeToday());
    openStory({ title: "weekend" }, {
      title: t("wkStory"), link: SITE + "?da=storia-weekend#weekend", name: "weekend-" + romeToday(), extra: only,
      blob: function () {
        // Per ogni giorno prima le serate con locandina e orario: sono quelle che invogliano.
        var score = function (e) { return (safeUrl(e.image) ? 0 : 2) + (e.times && e.times.length ? 0 : 1); };
        var best = items.slice().sort(function (a, b) {
          return a.day !== b.day ? (a.day < b.day ? -1 : 1) : score(a) - score(b) || String(a.start).localeCompare(String(b.start));
        });
        return dayStoryBlob({ items: best, head: t("wkHead"), when: days.map(function (x) { return weekendDay(x); }).join(" · ") });
      }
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
    img.src = "apple-touch-icon.png?v=6";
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

  // Locandina Kairos (14/12): la disegna il bot per le serate dei locali senza permesso
  // sulle locandine; è già in e.image. Su queste niente avviso "è tua?".
  function isKairos(e) {
    return !!(e && e.kairos && e.image && e.image === e.kairos);
  }

  function card(e, dayLabel, hero) {
    var article = el("article", "card ev" + (dayLabel ? " wk-card" : "") + (hero ? " hero" : ""));
    var pic = safeUrl(e.image);
    if (pic && hero) {
      // Scheda grande a copertina (15/12): l'immagine in alto, il testo sopra su una sfumatura scura.
      // Della locandina Kairos si vede solo il disegno, senza la sua scritta: il titolo non si ripete.
      var kp = isKairosPoster(e) ? (e.section === "cultura" || e.section === "day" ? " kp-chiara" : " kp-scura") : "";
      var hp = el("div", "hero-ph" + kp);
      var hi = el("img", "hero-img"); hi.src = pic; hi.alt = t("poster") + ": " + e.title; hi.loading = "lazy"; hi.decoding = "async";
      fadeIn(hi);
      hi.addEventListener("error", function () { hp.remove(); article.classList.remove("hero"); });
      hp.appendChild(hi);
      article.appendChild(hp);
    } else if (pic) {
      var img = el("img", "pic");
      img.src = pic;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      fadeIn(img);
      img.addEventListener("error", function () { img.remove(); });
      article.appendChild(img);
    } else {
      var when = el("div", "when");
      if (dayLabel) {
        // Weekend e Mese: il giorno è già nell'intestazione del gruppo, qui l'orario.
        when.appendChild(el("span", "t", e.times && e.times.length ? e.times[0] : "—"));
        if (e.times && e.times.length > 1) when.appendChild(el("span", "more", t("also") + " " + e.times.slice(1).join(" · ")));
      } else {
        when.appendChild(el("span", "t", e.times && e.times.length ? e.times[0] : todayWord("today")));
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
    open.addEventListener("click", function () { openEvent(e, dayLabel, article); });
    h3.appendChild(open);
    body.appendChild(h3);
    var line = shortPlace(e.where);
    if (pic && e.times && e.times.length) line = e.times.join(" · ") + (line ? " · " + line : "");
    else if (pic && e.kind !== "demo") line = t("tbc") + (line ? " · " + line : "");
    if (!pic && dayLabel && !(e.times && e.times.length)) line = t("tbc") + (line ? " · " + line : "");
    if (line) body.appendChild(el("p", "where", line));
    // In basso: "Prenota" (se il locale accetta prenotazioni) e "5 persone ci vanno"
    var meta = el("div", "ev-meta");
    if (isLive(e)) meta.appendChild(el("span", "live", t("liveNow")));
    // "Prenota" vero: si tocca e si apre subito il modulo (prima era solo un'etichetta).
    var bookBtn = e.kind !== "cinema" && window.KairosPrenota ? (function () {
      try { return window.KairosPrenota.bottone(e, e.day || romeToday()); } catch (err) { return null; }
    })() : null;
    if (bookBtn) { bookBtn.classList.add("card-book"); meta.appendChild(bookBtn); }
    var going = window.KairosGruppi && window.KairosGruppi.persone ? window.KairosGruppi.persone(storySlug(e)) : null;
    if (going) meta.appendChild(going);
    if (meta.firstChild) body.appendChild(meta);
    article.appendChild(body);
    var chev = el("span", "ev-chev", "›");
    chev.setAttribute("aria-hidden", "true");
    article.appendChild(chev);
    if (e.slug) article.setAttribute(dayLabel ? "data-row-slug" : "data-slug", e.slug);
    return article;
  }

  // La locandina Kairos (fatta dal bot): "img/k-….jpg", la stessa di e.kairos.
  function isKairosPoster(e) {
    var img = String(e.image || "");
    return !!img && (img === e.kairos || /(^|\/)k-[^\/]*$/.test(img.split("?")[0]));
  }

  // Categoria e "Con cena".
  function tagsRow(e) {
    var tags = el("div", "tags");
    var label = sectionLabel(e);
    if (label) tags.appendChild(el("span", "tag " + (/^(day|aperitivo|night|club|cultura|cinema)$/.test(e.section) ? e.section : ""), label));
    if (genreOk(e.genre)) {
      var gt = el("span", "tag genre", genreLabel(e.genre));
      var gi = genreIcon(e.genre);
      if (gi) gt.insertBefore(gi, gt.firstChild);
      tags.appendChild(gt);
    }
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
    var html = document.documentElement;
    // Il pannello scende e lo sfondo si schiarisce (17/12): niente più locandina che
    // vola dal pannello alla lista, che con proporzioni diverse si deformava e lasciava
    // per un attimo il pannello mezzo trasparente sopra la lista.
    html.classList.remove("ev-lock");
    o.node.classList.remove("on");
    var via = function () { if (o.node.parentNode) o.node.remove(); };
    o.sheet.addEventListener("transitionend", function fine(ev) {
      if (ev.target !== o.sheet) return;
      o.sheet.removeEventListener("transitionend", fine); via();
    });
    setTimeout(via, 450);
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

  function openEvent(e, dayLabel, src) {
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
    var ph = null;
    if (pic) {
      // Locandina Kairos: sfondo nero pieno, non la stessa immagine sfocata (14/12).
      ph = el("div", "ev-ph" + (isKairos(e) ? " ev-ph-kp" : ""));
      // Dietro la locandina, la stessa immagine sfocata: niente bande nere ai lati.
      var phBg = el("img", "ev-ph-bg");
      phBg.src = pic; phBg.alt = ""; phBg.setAttribute("aria-hidden", "true");
      ph.appendChild(phBg);
      var img = el("img", "ev-ph-img");
      img.src = pic;
      img.alt = t("poster") + ": " + e.title;
      img.addEventListener("error", function () { ph.remove(); });
      ph.appendChild(img);
      // Tocca la locandina: si vede intera, a tutto schermo.
      ph.setAttribute("role", "button");
      ph.setAttribute("tabindex", "0");
      ph.setAttribute("aria-label", t("poster") + ": " + e.title);
      ph.addEventListener("click", function () { posterFull(pic, e.title); });
      ph.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); posterFull(pic, e.title); } });
    }
    var bd = el("div", "ev-bd");
    var tr = tagsRow(e);
    if (e.featured) tr.insertBefore(el("span", "tag hx-tag", "★ " + t("featuredLabel")), tr.firstChild);
    bd.appendChild(tr);
    bd.appendChild(el("h2", "ev-title", e.title));

    // Quando e dove
    var info = el("div", "ev-info");
    // Nel pannello il giorno per intero: "Sabato 5 dicembre" (oggi: "Oggi").
    var whenTxt = todayWord("todayW");
    if (e.day && e.day !== romeToday()) { whenTxt = weekendDay(e.day, true); whenTxt = whenTxt.charAt(0).toUpperCase() + whenTxt.slice(1); }
    else if (dayLabel) whenTxt = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
    if (e.times && e.times.length) whenTxt += " · " + e.times.join(" · ");
    else if (e.kind !== "demo") whenTxt += " · " + t("tbc");
    // Orario da verificare: serate da GalluraOggi (sito di notizie, non il locale) o senza orario.
    if (e.kind !== "demo" && e.kind !== "cinema" && (e.source === "GalluraOggi" || !(e.times && e.times.length))) {
      whenTxt += " · " + t("checkVenue");
    }
    var r1 = el("div", "ev-row");
    var i1 = el("span", "ev-row-i");
    i1.innerHTML = CLOCK_SVG;
    r1.appendChild(i1);
    r1.appendChild(el("span", null, whenTxt));
    info.appendChild(r1);
    var r2 = null;
    if (e.where) {
      var maps = mapsUrl(e.where);
      r2 = el(maps ? "a" : "div", "ev-row");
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

    // Mappa del locale (se l'indirizzo è sicuro): dopo i tasti, prima della locandina.
    // Con la mappa la riga "dove" resta tappabile ma senza il secondo "Come arrivare".
    var goRow = r2 ? r2.querySelector(".ev-row-go") : null;
    var mapSlot = document.createComment("mappa");
    bd.appendChild(mapSlot);
    var metti = function () {
      var x = mappaDi(e);
      if (!x || !mapSlot.parentNode) return;
      var nodi = mapBox(x, function () {
        nodi.forEach(function (n) { n.remove(); });
        if (goRow) goRow.style.display = "";
      });
      nodi.forEach(function (n) { mapSlot.parentNode.insertBefore(n, mapSlot); });
      if (goRow) goRow.style.display = "none";
    };
    if (mappe) metti(); else caricaMappe().then(metti);

    // Prima quando, dove e il tasto; poi la locandina (prima occupava metà schermo sopra a tutto).
    if (ph && isKairos(e)) {
      bd.appendChild(ph); // locandina di Kairos: niente avviso "è tua?"
    } else if (ph) {
      bd.appendChild(ph);
      // Chi ha i diritti sulla locandina può chiederne la rimozione (si toglie con Locandina = NO nel foglio).
      var phNote = el("p", "ev-ph-note", t("posterBy"));
      var phMail = el("a", null, t("posterWrite"));
      phMail.href = "mailto:info@kairosolbia.it?subject=" + encodeURIComponent((lang === "en" ? "Poster removal: " : "Rimozione locandina: ") + (e.title || ""));
      phNote.appendChild(phMail);
      bd.appendChild(phNote);
      ph.querySelector(".ev-ph-img").addEventListener("error", function () { phNote.remove(); });
    }

    var desc = cleanDesc(e.desc);
    if (desc && lang === "en" && !e.desc_en) {
      // In inglese il testo del locale è in italiano: si apre solo se serve.
      var det = el("details", "ev-orig");
      det.appendChild(el("summary", null, t("origText")));
      det.appendChild(el("p", "ev-desc", desc));
      bd.appendChild(det);
    } else if (lang === "en" && e.desc_en) {
      bd.appendChild(el("p", "ev-desc", e.desc_en));
    } else if (desc) {
      bd.appendChild(el("p", "ev-desc", desc));
    }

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
      // Un solo "Condividi": la cartolina per la storia e, sotto, "Manda il link" (WhatsApp…).
      icons.appendChild(evIconBtn(SHARE_SVG, t("share"), function () {
        var only = el("button", "story-link"); only.type = "button"; only.textContent = t("sendLink");
        only.addEventListener("click", function () { shareEvent(e); });
        openStory(e, { title: t("share"), extra: only });
      }));
      icons.appendChild(evIconBtn(CAL_SVG, t("calendar"), function () { addToCalendar(e); }));
      // ♡ Salva: la serata va in "Le mie serate", in cima alla home (solo su questo telefono).
      var saveBtn = evIconBtn(isSaved(e) ? HEART_ON : HEART_SVG, t(isSaved(e) ? "saved" : "save"), function () {
        var on = toggleSaved(e);
        saveBtn.querySelector(".ev-ic-i").innerHTML = on ? HEART_ON : HEART_SVG;
        saveBtn.lastChild.textContent = t(on ? "saved" : "save");
        saveBtn.setAttribute("aria-pressed", on ? "true" : "false");
        trackPath("clic/salva/" + (on ? "si/" : "no/") + slugify(e.title || ""));
        renderMine();
        promemoriaDopoCuore(e, on, rem);
      });
      saveBtn.setAttribute("aria-pressed", isSaved(e) ? "true" : "false");
      icons.appendChild(saveBtn);
      bd.appendChild(icons);
      // Promemoria (15/12): al primo ♡ chiede se mandare una notifica 2 ore prima.
      var rem = el("div", "ev-rem"); rem.hidden = true; rem.setAttribute("aria-live", "polite");
      bd.appendChild(rem);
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
    var focus0 = document.activeElement;
    var show = function () {
      document.body.appendChild(back);
      document.documentElement.classList.add("ev-lock");
    };
    // Il pannello sale dal basso sopra la lista, che si scurisce (come un foglio sul telefono).
    show();
    void back.offsetWidth;
    back.classList.add("on");
    var pushed = false;
    try { history.pushState({ serata: 1 }, "", location.href); pushed = true; } catch (err) {}
    evOpen = { node: back, esc: esc, pushed: pushed, focus: focus0, sheet: sheet };
    x.focus({ preventScroll: true });
  }

  // ---- "Le mie serate": serate salvate con ♡ (localStorage, niente account) ----
  var HEART_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  var HEART_ON = HEART_SVG.replace('fill="none"', 'fill="currentColor"');
  var SAVE_KEY = "kairos-salvate";
  function savedDay(e) { return e.day || serataDay(e) || (state.data && state.data.date) || romeToday(); }
  function savedKey(e) { return (e.slug || normKey(e.title) + "|" + normKey(shortPlace(e.where))) + "|" + savedDay(e); }
  function readSaved() {
    try { var l = JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"); return Array.isArray(l) ? l : []; } catch (err) { return []; }
  }
  function writeSaved(l) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(l.slice(0, 40))); } catch (err) {} }
  function isSaved(e) { var k = savedKey(e); return readSaved().some(function (x) { return x && x.k === k; }); }
  function toggleSaved(e) {
    var k = savedKey(e), l = readSaved();
    if (l.some(function (x) { return x && x.k === k; })) { writeSaved(l.filter(function (x) { return x && x.k !== k; })); return false; }
    var copy = { k: k };
    ["title", "where", "times", "start", "all_day", "image", "slug", "share", "url", "section", "section_label", "venue", "kind", "desc", "pasto", "ics", "prenota", "eid"].forEach(function (f) { if (e[f] != null) copy[f] = e[f]; });
    copy.day = savedDay(e);
    l.push(copy);
    writeSaved(l);
    return true;
  }
  function renderMine() {
    var box = $("mine");
    if (!box) return;
    box.textContent = "";
    var today = romeToday();
    var l = readSaved().filter(function (x) { return x && x.title && x.day >= today; });
    // Le serate passate si tolgono da sole.
    if (l.length !== readSaved().length) writeSaved(l);
    l.sort(function (a, b) { return a.day === b.day ? String(a.start || "").localeCompare(String(b.start || "")) : (a.day < b.day ? -1 : 1); });
    box.hidden = !l.length;
    if (!l.length) return;
    box.appendChild(el("h2", null, t("mine")));
    var row = el("div", "mine-row");
    l.forEach(function (e) {
      var b = el("button", "mine-it");
      b.type = "button";
      var when = e.day === today ? todayWord("todayW") : weekendDay(e.day);
      b.appendChild(el("span", "mine-when", when + (e.times && e.times[0] ? " · " + e.times[0] : "")));
      b.appendChild(el("b", null, e.title));
      b.appendChild(el("span", "mine-where", shortPlace(e.where)));
      b.addEventListener("click", function () { openEvent(e, e.day !== today ? weekendDay(e.day) : null); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }

  // ---- Promemoria delle serate salvate (15/12) ----
  // Al primo ♡ si chiede «Ti ricordo la serata?». Sì: il telefono si iscrive alle notifiche (stesse
  // chiavi di prenotazioni e gruppi) e Supabase tiene la serata; la notifica parte 2 ore prima
  // (alle 18:00 se non ha l'ora), con l'ora aggiornata. No: non si chiede più.
  var PROM_KEY = "kairos-promemoria", SB_URL = "https://mjpyyvculoxcpdsymezd.supabase.co";
  function promFlag() { try { return localStorage.getItem(PROM_KEY) || ""; } catch (err) { return "no"; } }
  function setPromFlag(v) { try { localStorage.setItem(PROM_KEY, v); } catch (err) {} }
  function pushOk() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function suIos() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
  function installata() { return window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches); }
  function devToken() {
    try {
      var tk = localStorage.getItem("kairos_token");
      if (tk && /^[A-Za-z0-9]{16,64}$/.test(tk)) return tk;
      var a = new Uint8Array(16);
      window.crypto.getRandomValues(a);
      tk = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem("kairos_token", tk);
      return tk;
    } catch (err) { return ""; }
  }
  function rpcSb(nome, body) {
    return fetch(SB_URL + "/rest/v1/rpc/" + nome, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: ADMIN_KEY }, body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error("rpc " + r.status); });
  }
  function chiaveB64(b64) {
    var pad = "=".repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function iscrivi() {
    return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (old) {
        if (old) return old;
        return fetch(SB_URL + "/functions/v1/notifica-prenotazione").then(function (r) { return r.json(); }).then(function (j) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveB64(j.publicKey) });
        });
      });
    });
  }
  function oraProm(e) {
    var o = e.times && e.times[0];
    return !e.all_day && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(o || "") ? o : null;
  }
  function salvaProm(e) {
    var tk = devToken();
    if (!tk) return Promise.reject(new Error("token"));
    var share = String(e.share || "").split("?")[0];
    return iscrivi().then(function (sub) {
      return rpcSb("salva_promemoria", {
        p_token: tk, p_sub: sub.toJSON(), p_chiave: savedKey(e).slice(0, 300),
        p_eid: /^[0-9a-f]{6,20}$/.test(e.eid || "") ? e.eid : null,
        p_titolo: String(e.title || "Kairos").slice(0, 200), p_luogo: (shortPlace(e.where) || "").slice(0, 200) || null,
        p_giorno: savedDay(e), p_ora: oraProm(e),
        p_url: /^e\/[A-Za-z0-9-]+\.html$/.test(share) ? "https://kairosolbia.it/" + share : "https://kairosolbia.it/",
        p_lingua: lang
      });
    });
  }
  function promemoriaDopoCuore(e, on, box) {
    box.textContent = ""; box.hidden = true;
    if (!on) {
      if (promFlag() === "si") rpcSb("togli_promemoria", { p_token: devToken(), p_chiave: savedKey(e).slice(0, 300) }).catch(function () {});
      return;
    }
    function vedi() { try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (err) {} }
    function nota(testo) { box.textContent = ""; box.appendChild(el("p", "ev-rem-t", testo)); box.hidden = false; vedi(); }
    var fatto = oraProm(e) ? t("remOk") : t("remOk18");
    var f = promFlag();
    if (f === "no") return;
    if (!pushOk() || (suIos() && !installata())) {
      try {
        if (suIos() && !localStorage.getItem(PROM_KEY + "-ios")) { localStorage.setItem(PROM_KEY + "-ios", "1"); nota(t("remIos")); }
      } catch (err) {}
      return;
    }
    if (f === "si") {
      if (Notification.permission === "granted") salvaProm(e).then(function () { nota(fatto); }).catch(function () {});
      return;
    }
    box.appendChild(el("p", "ev-rem-t", t("remAsk")));
    var riga = el("div", "ev-rem-b");
    var si = el("button", "ev-rem-si", t("remYes")); si.type = "button";
    var no = el("button", "ev-rem-no", t("remNo")); no.type = "button";
    si.addEventListener("click", function () {
      si.disabled = no.disabled = true;
      trackPath("clic/promemoria/si");
      Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") { setPromFlag("no"); nota(t("remBlocked")); return; }
        return salvaProm(e).then(function () { setPromFlag("si"); nota(fatto); });
      }).catch(function () { si.disabled = no.disabled = false; nota(t("remErr")); });
    });
    no.addEventListener("click", function () { setPromFlag("no"); trackPath("clic/promemoria/no"); box.textContent = ""; box.hidden = true; });
    riga.appendChild(si); riga.appendChild(no);
    box.appendChild(riga);
    box.hidden = false;
    vedi();
  }

  // Testo del locale ripulito: senza @ davanti ai nomi, senza "Scorri per…" e frasi tagliate.
  function cleanDesc(text) {
    var d = String(text || "").replace(/\s+/g, " ").trim();
    if (!d) return "";
    d = d.replace(/(^|[\s(])@([A-Za-z0-9_.]+)/g, "$1$2");
    d = d.replace(/\s*(scorri|swipe|link in bio|info e prenotazioni in bio)[^.!?]*$/i, "");
    if (/(\.\.\.|…)$/.test(d)) {
      var cut = Math.max(d.lastIndexOf(". "), d.lastIndexOf("! "), d.lastIndexOf("? "));
      d = cut > 40 ? d.slice(0, cut + 1) : d.replace(/\s*(\.\.\.|…)$/, "…");
    }
    return d.trim();
  }

  // Locandina a tutto schermo (dal pannello della serata).
  function posterFull(src, title) {
    var o = el("div", "poster-full");
    o.setAttribute("role", "dialog");
    o.setAttribute("aria-label", t("poster") + ": " + (title || ""));
    var im = el("img"); im.src = src; im.alt = t("poster") + ": " + (title || "");
    var x = el("button", "qr-x", "✕"); x.type = "button"; x.setAttribute("aria-label", t("close"));
    o.appendChild(im); o.appendChild(x);
    function chiudi() { document.removeEventListener("keydown", esc, true); o.remove(); }
    function esc(ev) { if (ev.key === "Escape") { ev.stopPropagation(); chiudi(); } }
    o.addEventListener("click", chiudi);
    document.addEventListener("keydown", esc, true);
    document.body.appendChild(o);
    x.focus();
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
  if (shareApp) shareApp.addEventListener("click", openDayStory);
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
    else label = time && parseInt(time[1], 10) >= 18 ? t("tonight") : todayWord("todayW");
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
      image: f.localImage || posterUrl(f.image), kairos: f.kairos || null, section: f.section, section_label: f.section_label, pasto: f.pasto, slug: f.slug,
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
      // Senza Prenota: "Ci andiamo?" vero (crea il gruppo da mandare agli amici), altrimenti "Scopri".
      var grpBox = window.KairosGruppi && window.KairosGruppi.bottone ? window.KairosGruppi.bottone(ev, ev.day, storySlug(ev), null) : null;
      var grpBtn = grpBox && grpBox.querySelector(".grp-btn");
      if (grpBtn) {
        grpBtn.classList.add("hx-cta", "hx-grp");
        foot.appendChild(grpBtn);
      } else {
        var more = el("span", "hx-cta hx-more", t("discover") + " ›");
        more.setAttribute("aria-hidden", "true");
        foot.appendChild(more);
      }
    }
    art.appendChild(foot);

    open.addEventListener("click", function () {
      // Quante persone aprono l'evidenza: il numero che diamo al locale a fine periodo.
      trackPath("clic/evidenza/" + slugify(f.title || ""));
      openEvent(ev);
    });
    return art;
  }

  // Chiavi per riconoscere la stessa serata: slug, link, titolo + locale.
  function normKey(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, ""); }
  function eventKeys(e) {
    var k = [];
    if (e.slug) k.push("s:" + e.slug);
    if (e.url) k.push("u:" + linkKey(e.url));
    if (e.title) k.push("t:" + normKey(e.title) + "|" + normKey(shortPlace(e.where)));
    return k;
  }
  function featuredTodayKeys() {
    var today = romeToday(), keys = {};
    state.featured.forEach(function (f) {
      if (!f || !f.title || (f.from && f.from > today) || (f.to && f.to < today)) return;
      eventKeys(f).forEach(function (k) { keys[k] = 1; });
    });
    return keys;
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

  // Icone a linea al posto delle emoji (Natale, Mese): 20 px, colore del riquadro (currentColor).
  var TREE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l5 7h-3l4 6H6l4-6H7z"/><path d="M12 15v6"/><path d="M9 21h6"/></svg>';
  var CAL_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01"/></svg>';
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
    var out = [].concat(d.weekend || [], d.month || []).filter(function (e) {
      if (!e || !e.title || !e.day || days.indexOf(e.day) < 0) return false;
      var k1 = e.eid ? "id:" + e.eid : "", k2 = (String(e.title).toLowerCase() + "|" + e.day);
      if ((k1 && seen[k1]) || seen[k2]) return false;
      if (k1) seen[k1] = 1;
      seen[k2] = 1;
      return true;
    }).sort(function (a, b) {
      return a.day === b.day ? String(a.start).localeCompare(String(b.start)) : (a.day < b.day ? -1 : 1);
    });
    return dedupe(out);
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
    var nic = el("span", "nat-ic"); nic.innerHTML = TREE_SVG; head.appendChild(nic);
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
    return dedupe(d.month.filter(function (e) { return e && e.title && e.day && e.day > today && e.day <= last; }));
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
    var mic = el("span", "mo-ic"); mic.innerHTML = CAL_SVG; b.appendChild(mic);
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
    // Dalla home: il genere scelto in Oggi vale anche qui (e "Tutti" lo toglie anche qui).
    if (!document.body.classList.contains("show-month") && viewMode !== "evidenza") {
      state.wkDay = "";
      if (genreKeyOf(state.filter)) state.moFilter = state.filter;
      else if (genreKeyOf(state.moFilter)) state.moFilter = "tutti";
    }
    renderMonthView();
    document.body.classList.add("show-month");
    view.hidden = false;
    var h1m = view.querySelector("h1.hd-title");
    if (h1m) fitHeadTitle(h1m);
    window.scrollTo(0, 0);
    if (push) { try { history.pushState({ mese: 1 }, "", "#" + viewMode); } catch (err) {} trackPath("clic/" + viewMode + "/apri"); }
  }
  function closeMonth() {
    var view = $("month-view");
    if (!view) return;
    var was = document.body.classList.contains("show-month");
    document.body.classList.remove("show-month");
    view.hidden = true;
    // Di ritorno in Oggi: stesso genere del Weekend/Mese.
    if (was && viewMode !== "evidenza") {
      var f = genreKeyOf(state.moFilter) ? state.moFilter : genreKeyOf(state.filter) ? "tutti" : state.filter;
      if (f !== state.filter) { state.filter = f; render(); }
    }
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
    // Testata come la home (14/12): titolo maiuscolo con l'eco e il punto arancio.
    if (viewMode === "weekend" && !wkNext()) title = t("hdWk");
    if (viewMode === "mese") title = t("hdMonth");
    // La serata in evidenza è già in cima: nella lista sotto non si ripete (15/12).
    var fShown = {};
    feats.forEach(function (f) { eventKeys(f).forEach(function (k) { fShown[k] = 1; }); });
    items = items.filter(function (e) { return !eventKeys(e).some(function (k) { return fShown[k]; }); });
    var all = items;
    var mdefs = [{ id: "tutti", label: t("all"), test: function () { return true; } }];
    SECTION_ORDER.forEach(function (key) {
      var sample = all.filter(function (e) { return e.section === key; })[0];
      if (sample) mdefs.push({ id: key, label: moodLabel(key, sample), test: function (e) { return e.section === key; } });
    });
    GENRE_ORDER.forEach(function (key) {
      if (all.some(function (e) { return e.genre === key; }))
        mdefs.push({ id: "g-" + key, genre: true, label: genreLabel(key), test: function (e) { return e.genre === key; } });
    });
    moodDefs(all, mdefs);
    // Genere scelto (anche con zero serate qui): resta, con l'etichetta e la scheda "niente".
    var gk = viewMode !== "evidenza" ? genreKeyOf(state.moFilter) : "";
    if (gk && !mdefs.some(function (d) { return d.id === state.moFilter; })) mdefs.push(genreDef(gk));
    if (!mdefs.some(function (d) { return d.id === state.moFilter; })) state.moFilter = "tutti";
    var gn = gk ? all.filter(function (e) { return e.genre === gk; }).length : 0;
    if (gk) head.appendChild(genreTag(gk, function () { state.moFilter = "tutti"; renderMonthView(); }));
    var h1m = el("h1", "hd-title");
    head.appendChild(h1m);
    // La serata in evidenza che è anche nella lista si conta una volta sola.
    var fKeys = {};
    items.forEach(function (e) { eventKeys(e).forEach(function (k) { fKeys[k] = 1; }); fKeys["d:" + e.day + "|" + normKey(e.title)] = 1; });
    var extra = feats.filter(function (f) {
      return !fKeys["d:" + f.from + "|" + normKey(f.title)] && !eventKeys(f).some(function (k) { return fKeys[k]; });
    }).length;
    var tot = items.length + extra;
    var meta = tot + " " + (tot === 1 ? t("monthOne") : t("monthTeaser"));
    // Nel weekend: i giorni e le serate (es. "ven 11 · sab 12 · dom 13 · 4 serate").
    var gLine = gk ? (gn ? gText(gn === 1 ? "gOne" : "gMany", gk, gn) : gText(viewMode === "weekend" ? "gNoneWk" : "gNoneMo", gk)) : "";
    if (viewMode === "weekend") meta = weekendDays(today).map(function (x) { return weekendDay(x); }).join(" · ") + (gk ? " · " + gLine : tot ? " · " + nSerate(tot) : "");
    else if (gk) meta = gLine;
    head.appendChild(el("p", "meta", meta));
    // Stessi tre tasti, nello stesso punto della home: cambia solo quello che c'è sotto.
    var mseg = el("div", "seg");
    mseg.setAttribute("role", "group");
    mseg.appendChild(whenSeg(viewMode === "evidenza" ? "" : viewMode));
    head.appendChild(mseg);
    view.appendChild(head);
    setHeadTitle(h1m, title);
    // Il motivo di icone continua da quello del logo, senza riga di stacco.
    var topH = document.querySelector(".app > header.top");
    if (topH) head.style.backgroundPosition = "0 -" + topH.offsetHeight + "px";
    if (feats.length) {
      var fbox = el("div", "featured");
      feats.forEach(function (f) { fbox.appendChild(featuredCard(f, today)); });
      view.appendChild(fbox);
    }
    if (!items.length && !feats.length && !gk) {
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
    // Un gruppo per giorno (Weekend e Mese). In cima al Weekend i giorni come biglietti (15/12),
    // poi "Cosa ti va?": il giorno e il momento si sommano, i numeri seguono l'altra scelta.
    var cur = mdefs.filter(function (d) { return d.id === state.moFilter; })[0];
    var wdList = viewMode === "weekend" ? weekendDays(today) : [];
    if (wdList.indexOf(state.wkDay) < 0) state.wkDay = "";
    var onDay = function (e) { return !state.wkDay || e.day === state.wkDay; };
    if (wdList.length > 1 && all.length) {
      var tk = el("nav", "wk-days");
      tk.setAttribute("aria-label", t("wkDaysH"));
      view.appendChild(el("h2", "mood-h wk-days-h", t("wkDaysH")));
      wdList.forEach(function (day) {
        var list = all.filter(function (e) { return e.day === day && cur.test(e); });
        var on = state.wkDay === day, dd = new Date(day + "T12:00:00Z"), wd = "";
        try { wd = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", timeZone: "UTC" }).format(dd).replace(".", ""); } catch (err) {}
        var b = el("button", "wk-day" + (list.length ? "" : " vuoto"));
        b.type = "button";
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.appendChild(el("span", "wk-day-w", wd));
        b.appendChild(el("b", "wk-day-n", String(dd.getUTCDate())));
        b.appendChild(el("span", "wk-day-c", list.length + " " + t(list.length === 1 ? "wkDayOne" : "wkDayN")));
        var pics = list.map(function (e) { return safeUrl(e.image); }).filter(Boolean).slice(0, 3);
        if (pics.length) {
          var st = el("span", "wk-day-p");
          st.setAttribute("aria-hidden", "true");
          pics.forEach(function (u) { var im = el("img"); im.src = u; im.alt = ""; im.loading = "lazy"; st.appendChild(im); });
          b.appendChild(st);
        }
        b.addEventListener("click", function () {
          state.wkDay = on ? "" : day;
          if (!on) trackPath("clic/weekend/giorno");
          keepScroll(renderMonthView, "#month-view .wk-days");
        });
        tk.appendChild(b);
      });
      view.appendChild(tk);
    }
    var dayAll = all.filter(onDay);
    if (mdefs.length > 2) {
      var fbar = el("nav", "filters mo-filters");
      fbar.setAttribute("aria-label", t("filtersLabel"));
      if (moodFilters(fbar, mdefs, dayAll, state.moFilter, function (id) { state.moFilter = id; renderMonthView(); })) {
        view.appendChild(fbar);
        showPressed(fbar.querySelector(".mood-genres"));
      }
    }
    items = dayAll.filter(cur.test);
    if (state.wkDay && !items.length) {
      view.appendChild(el("p", "empty", t("wkDayNone")));
      return;
    }
    if (gk && !items.length) {
      // Nel weekend l'invito al Mese, solo se nel mese ci sono serate di quel genere.
      var inMo = viewMode === "weekend" ? monthItems().filter(cur.test).length : 0;
      view.appendChild(genreNone(gk, viewMode, inMo ? { text: "gMoHas", label: "gSeeMo", open: function () {
        trackPath("clic/filtro-vuoto/mese");
        try { history.replaceState({ mese: 1 }, "", "#mese"); } catch (err) {}
        openMonth(false, "mese");
      } } : null, function () { state.moFilter = "tutti"; renderMonthView(); }));
      return;
    }
    if (viewMode === "weekend" && all.length) {
      var wsh = el("button", "day-share wk-share");
      wsh.type = "button";
      wsh.innerHTML = SHARE_SVG;
      wsh.appendChild(document.createTextNode(t("wkStory")));
      wsh.addEventListener("click", function () { trackPath("clic/storia-weekend"); openWeekendStory(all); });
      view.appendChild(wsh);
    }
    var groups = [];
    items.forEach(function (e) {
      var last = groups[groups.length - 1];
      if (!last || last.day !== e.day) groups.push({ day: e.day, list: [] });
      groups[groups.length - 1].list.push(e);
    });
    if (viewMode === "mese" && groups.length > 1) {
      var strip = el("nav", "mo-strip");
      strip.setAttribute("aria-label", t("monthTitle"));
      groups.forEach(function (g) {
        var dd = new Date(g.day + "T12:00:00Z"), wd = "";
        try { wd = new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "it-IT", { weekday: "short", timeZone: "UTC" }).format(dd).replace(".", ""); } catch (err) {}
        var b = el("button", "mo-strip-d");
        b.type = "button";
        b.appendChild(el("span", null, wd));
        b.appendChild(el("b", null, String(dd.getUTCDate())));
        b.appendChild(el("small", null, String(g.list.length)));
        b.addEventListener("click", function () {
          var target = document.getElementById("giorno-" + g.day);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        strip.appendChild(b);
      });
      view.appendChild(strip);
    }
    groups.forEach(function (g) {
      var sec = el("section", "mo-week mo-day-sec");
      sec.id = "giorno-" + g.day;
      var long = weekendDay(g.day, true);
      sec.appendChild(el("h2", null, long.charAt(0).toUpperCase() + long.slice(1)));
      var list = el("div", "list mo-list");
      g.list.forEach(function (e) { list.appendChild(card(e, weekendDay(e.day))); });
      sec.appendChild(list);
      view.appendChild(sec);
    });
  }

  // Doppioni nei giorni successivi (stessa serata scritta due volte da fonti diverse):
  // stesso giorno e titolo uguale o molto simile (parole in comune), meglio con locandina e orario.
  function titleWords(x) {
    var w = {};
    normWords(x).forEach(function (k) { if (k.length >= 4) w[k] = 1; });
    return w;
  }
  function normWords(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean); }
  function sameEvent(a, b) {
    if (a.day !== b.day) return false;
    if (normKey(a.title) === normKey(b.title)) return true;
    var wa = titleWords(a.title), wb = titleWords(b.title), inter = 0, uni = {};
    Object.keys(wa).forEach(function (k) { uni[k] = 1; if (wb[k]) inter++; });
    Object.keys(wb).forEach(function (k) { uni[k] = 1; });
    var n = Object.keys(uni).length;
    if (!n || !inter) return false;
    var pa = normKey(shortPlace(a.where)), pb = normKey(shortPlace(b.where));
    var generic = !pa || !pb || /^olbia$/.test(pa) || /^olbia$/.test(pb);
    return inter / n >= (generic ? 0.6 : (pa === pb ? 0.5 : 0.75));
  }
  function dedupe(list) {
    var out = [];
    list.forEach(function (e) {
      var j = -1;
      for (var i = 0; i < out.length; i++) { if (sameEvent(out[i], e)) { j = i; break; } }
      if (j < 0) { out.push(e); return; }
      var o = out[j], score = function (x) { return (safeUrl(x.image) ? 2 : 0) + (x.times && x.times.length ? 1 : 0); };
      if (score(e) > score(o)) out[j] = e;
    });
    return out;
  }

  function render() {
    document.documentElement.classList.add("k-ready");
    renderMeta();
    renderMine();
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
    var gk = genreKeyOf(current.id);
    if (!shown.length && gk) {
      var inWk = weekendItems().filter(current.test).length;
      list.appendChild(genreNone(gk, "oggi", inWk ? { text: "gWkHas", label: "gSeeWk", open: function () {
        trackPath("clic/filtro-vuoto/weekend");
        state.moFilter = current.id;
        openMonth(true, "weekend");
      } } : null, function () { state.filter = "tutti"; render(); }));
      return;
    }
    if (!shown.length) {
      list.appendChild(el("p", "empty", morningWait() ? t("emptyWait")
        : state.data && state.data.events.length ? t("emptyEnded") : t("emptyNone")));
      appendNextDays(list, current);
      return;
    }
    // Il cinema non invade la home: una sola riga in fondo che si apre con tutti i film.
    var films = shown.filter(function (e) { return e.section === "cinema"; });
    // La serata in evidenza è già in cima: nella lista non si ripete.
    var featKeys = featuredTodayKeys();
    var serate = shown.filter(function (e) { return e.section !== "cinema" && !eventKeys(e).some(function (k) { return featKeys[k]; }); });
    if (current.id === "cinema") {
      list.appendChild(cinemaBox(films, true));
    } else {
      // Grande e piccolo (15/12): le serate di oggi per momento della giornata (giorno, cultura, aperitivo,
      // dopocena, club), in ordine di orario dentro ogni momento. La prima con l'immagine di ogni momento
      // diventa una scheda grande, le altre restano piccole sotto.
      var ORDINE = { day: 0, cultura: 1, aperitivo: 2, night: 3, club: 4 };
      var pos = function (e) { return e.section in ORDINE ? ORDINE[e.section] : 5; };
      serate = serate.map(function (e, i) { return [e, i]; })
        .sort(function (a, b) { return pos(a[0]) - pos(b[0]) || a[1] - b[1]; })
        .map(function (x) { return x[0]; });
      var heroes = {}, conGrande = {};
      serate.forEach(function (e, i) {
        if (!conGrande[pos(e)] && e.kind !== "demo" && safeUrl(e.image)) { conGrande[pos(e)] = 1; heroes[i] = 1; }
      });
      serate.forEach(function (e, i) {
        list.appendChild(card(e, null, !!heroes[i]));
        // "Qui potrebbe esserci la tua serata": dopo le prime serate, non in cima.
        // Solo con una lista lunga (6+ serate): con poche serate sarebbe una richiesta di troppo.
        if (state.promoInList && serate.length >= 6 && i === 3) list.appendChild(promoSlot());
      });
      if (films.length) list.appendChild(cinemaBox(films, false));
    }
    if (current.id === "tutti" && serate.length) {
      var sh = el("button", "day-share");
      sh.type = "button";
      sh.innerHTML = SHARE_SVG;
      sh.appendChild(document.createTextNode(t("shareDay")));
      sh.addEventListener("click", function () { trackPath("clic/storia-oggi/fondo"); openDayStory(); });
      list.appendChild(sh);
    }
    appendNextDays(list, current);
    focusShared();
  }

  // Lista continua (8/12): finita la serata di oggi, scorrendo arrivano domani e i giorni
  // dopo, fino a domenica (almeno 3 giorni), con le serate già annunciate. Poi "Tutto il mese".
  function nextDays() {
    var today = romeToday(), out = [];
    for (var n = 1; n <= 7; n++) {
      var d = addDays(today, n);
      out.push(d);
      if (n >= 3 && new Date(d + "T12:00:00Z").getUTCDay() === 0) break;
    }
    return out;
  }
  function appendNextDays(list, current) {
    if (!state.data) return;
    var test = current && current.id !== "tutti" ? current.test : function () { return true; };
    var shownAny = false;
    nextDays().forEach(function (day, idx) {
      var items = dedupe(announcedOn(day)).filter(function (e) { return e.section !== "cinema" && test(e); });
      if (!items.length) return;
      var sec = el("section", "next-day");
      var head = el("h2", "next-head");
      var long = weekendDay(day, true);
      long = long.charAt(0).toUpperCase() + long.slice(1);
      if (idx === 0 && !isNight()) head.appendChild(el("b", null, t("tomorrow") + " · "));
      head.appendChild(document.createTextNode(long));
      head.appendChild(el("small", null, items.length + " " + (items.length === 1 ? t("wkNight") : t("wkNights"))));
      sec.appendChild(head);
      if (!shownAny) sec.appendChild(el("p", "next-note", t("nextNote")));
      items.forEach(function (e) { sec.appendChild(card(e, weekendDay(e.day))); });
      list.appendChild(sec);
      shownAny = true;
    });
    if (shownAny) {
      var more = el("button", "next-month", t("allMonth") + " ›");
      more.type = "button";
      more.addEventListener("click", function () { trackPath("clic/lista/mese"); openMonth(true, "mese"); });
      list.appendChild(more);
    }
  }

  // Cinema (9/12): titoli normali, orari a etichette, il prossimo spettacolo, Biglietti per film, Mappa in cima.
  var FILM_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>';
  function filmTitle(s) {
    s = String(s || "").trim();
    if (s !== s.toUpperCase()) return s;
    var low = s.toLowerCase();
    var it = /(^|\s)(il|lo|la|le|i|gli|di|del|della|delle|dei|e|non|un|una|nel|che|se|ti|a|da|per|con)(\s|$)/.test(low);
    if (it) return low.replace(/(^|[:(]\s*)([a-zà-ù])/g, function (m, a, c) { return a + c.toUpperCase(); })
      .replace(/\b(natale|pasqua|olbia|sardegna)\b/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1); });
    return low.replace(/(^|[\s(\-:])([a-zà-ù])/g, function (m, a, c) { return a + c.toUpperCase(); });
  }
  function nowMin() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return parseInt(p.hour, 10) * 60 + parseInt(p.minute, 10);
  }
  function hm(s) { var m = /^(\d{1,2}):(\d{2})/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; }
  // Lo stesso film a più orari arriva come più spettacoli: qui diventa un film solo, con tutti
  // i suoi orari, così il filtro e il riquadro contano la stessa cosa (16/12).
  function filmGroups(list) {
    var byKey = {}, out = [];
    list.slice().sort(function (a, b) { return String(eventTime(a) || "99").localeCompare(String(eventTime(b) || "99")); })
      .forEach(function (e) {
        var k = normKey(e.title) || e.title;
        var g = byKey[k];
        if (!g) { g = byKey[k] = Object.assign({}, e, { times: [], tix: {} }); out.push(g); }
        (e.times || []).forEach(function (h) { if (g.times.indexOf(h) < 0) { g.times.push(h); g.tix[h] = e.url; } });
      });
    out.forEach(function (g) { g.times.sort(function (a, b) { return (hm(a) || 0) - (hm(b) || 0); }); });
    return out;
  }
  function cinemaBox(films, open) {
    films = filmGroups(films);
    var now = isNight() ? 24 * 60 : nowMin();
    var next = null;
    films.forEach(function (e) { (e.times || []).forEach(function (h) { var m = hm(h); if (m != null && m >= now && (!next || m < next.m)) next = { m: m, h: h, e: e }; }); });
    var box = el("article", "cine cine2" + (open ? " open" : ""));
    var head = el("button", "cine-head");
    head.type = "button";
    head.setAttribute("aria-expanded", open ? "true" : "false");
    var left = el("span", "cine-l");
    var ic = el("span", "cine-ic"); ic.innerHTML = FILM_SVG; left.appendChild(ic);
    var tt = el("span", "cine-tt");
    tt.appendChild(el("b", null, t("cineToday") + " · " + films.length + " " + t("cineFilm")));
    var luogo = String((films[0] && films[0].where) || "").split(/\s[—–-]\s|,/)[0];
    tt.appendChild(el("small", null, next ? t("cineNext") + ": " + next.h + " · " + filmTitle(next.e.title) : luogo));
    left.appendChild(tt);
    head.appendChild(left);
    head.appendChild(el("span", "cine-go", "›"));
    box.appendChild(head);
    var body = el("div", "cine-body");
    var wh = el("div", "cine-where");
    wh.appendChild(el("span", null, luogo));
    var mapsTop = films[0] && mapsUrl(films[0].where);
    if (mapsTop) {
      var mt = el("a", "cine-tix cine-map", t("cineMap") + " ›");
      mt.href = mapsTop; mt.target = "_blank"; mt.rel = "noopener";
      wh.appendChild(mt);
    }
    body.appendChild(wh);
    var isPast = function (e) { return (e.times || []).length && (e.times || []).every(function (h) { var m = hm(h); return m != null && m < now; }); };
    var gone = films.filter(isPast);
    films.filter(function (e) { return !isPast(e); }).forEach(function (e) {
      // Biglietti: lo spettacolo che viene dopo, altrimenti il primo.
      var hNext = (e.times || []).filter(function (h) { var m = hm(h); return m == null || m >= now; })[0];
      var url = safeUrl((hNext && e.tix && e.tix[hNext]) || e.url);
      var past = false;
      var row = el("div", "cine-film" + (past ? " past" : ""));
      var info = el("div", "cine-info");
      info.appendChild(el("span", "cine-name", filmTitle(e.title)));
      var tms = el("div", "cine-times");
      (e.times || []).forEach(function (h) {
        var m = hm(h);
        tms.appendChild(el("span", "cine-time" + (m != null && m < now ? " gone" : "") + (next && next.e === e && next.h === h ? " next" : ""), h));
      });
      info.appendChild(tms);
      row.appendChild(info);
      if (url && !past) {
        var a = el("a", "cine-tix", t("cineTix") + " ›");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        a.addEventListener("click", function () { trackClick(e); });
        row.appendChild(a);
      }
      body.appendChild(row);
    });
    if (gone.length) body.appendChild(el("p", "cine-gone", t("cineGone") + ": " + gone.map(function (e) { return filmTitle(e.title).replace(/\s*\(.*\)$/, "") + " " + (e.times || []).join(", "); }).join(" · ")));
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
          var btn = wrapRow.querySelector(".ev-open, .mo-row");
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
    // La mattina (05:00–14:00) i dati sono ancora di ieri ma è normale: il giro è alle 12.
    // Si mostra il giorno di oggi, senza avvisi: l'avviso giallo resta solo se il giro salta davvero.
    renderHeadTitle();
    // Sotto il titolo: "Venerdì 11 dicembre · 4 serate" (le serate mostrate, contate), poi
    // "aggiornato alle HH:MM" su una seconda riga più piccola.
    var gk = genreKeyOf(state.filter);
    var shown = visibleEvents().filter(function (e) { return e && e.kind !== "demo" && (!gk || e.genre === gk); }).length;
    var count = gk ? " · " + (shown ? gText(shown === 1 ? "gOne" : "gMany", gk, shown) : gText("gNoneOggi", gk))
      : shown ? " · " + nSerate(shown) : "";
    var oldTag = $("home-tag");
    if (oldTag) oldTag.parentNode.removeChild(oldTag);
    if (gk && $("home-title")) {
      var tag = genreTag(gk, function () { state.filter = "tutti"; render(); });
      tag.id = "home-tag";
      $("home-title").parentNode.insertBefore(tag, $("home-title"));
    }
    function metaLines(first, second) {
      $("meta").textContent = first;
      if (second) $("meta").appendChild(el("span", "meta-up", second));
    }
    if (morningWait() && navigator.onLine !== false) {
      metaLines(dateLabel(romeToday()) + count, t("waitNoon"));
      $("notice").hidden = true;
      return;
    }
    var notte = isNight() && d.date === romeToday() ? " · " + t("nightMark") : "";
    metaLines(label + notte + count, time ? t("updated") + " " + time : "");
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

  // "In evidenza" scelto nella pagina admin (14/12): la serata ha evidenza = true in events.json.
  // Diventa una riga come quelle del foglio, collegata alla serata con il suo link Condividi.
  function featuredFromAdmin(data) {
    var out = [], seen = {};
    if (!data) return out;
    [].concat(data.events || [], data.weekend || [], data.month || []).forEach(function (e) {
      if (!e || !e.evidenza || !e.slug || seen[e.slug]) return;
      seen[e.slug] = 1;
      var day = serataDay(e, data) || data.date;
      out.push({ url: "https://kairosolbia.it/e/" + e.slug + ".html", from: day, to: day });
    });
    return out;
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
  // La stessa serata in evidenza da più parti (due righe del foglio con lo stesso post, la pagina
  // admin) si mostra una volta sola: vale la prima, cioè quella del foglio con titolo e didascalia (15/12).
  function unaVolta(list) {
    var visti = {};
    return list.filter(function (f) {
      var k = (f.slug ? "slug:" + f.slug : linkKey(f.url) || normKey(f.title)) + "|" + (f.from || "");
      if (visti[k]) return false;
      visti[k] = 1;
      return true;
    });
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
        // Senza permesso sulle locandine anche l'evidenza mostra quella di Kairos (14/12).
        f.image = (e.locandina_ok === false ? e.image : f.image || e.image) || "";
        if (e.image) f.localImage = e.image;
        if (e.kairos) f.kairos = e.kairos;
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

  // Pagina admin: righe come quelle del foglio Correzioni. Supabase giù = nessuna riga.
  function adminRows() {
    return fetch(ADMIN_RPC, {
      method: "POST", headers: { apikey: ADMIN_KEY, Authorization: "Bearer " + ADMIN_KEY, "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) { return r.ok ? r.json() : []; }).then(function (rows) {
      var LABELS = { day: "Giorno", aperitivo: "Aperitivo & cena", night: "Dopocena & notte", club: "Club", cultura: "Cultura", cinema: "Cinema" };
      return (Array.isArray(rows) ? rows : []).map(function (r) {
        var o = {
          ID: r.id, _admin: true,
          "Titolo giusto": r.titolo || "", "Ora giusta": r.ora || "", "Luogo giusto": r.luogo || "",
          "Categoria giusta": LABELS[r.categoria] || "", Nascondi: r.nascondi ? "SI" : "",
          "Con cena/pranzo": { cena: "CENA", pranzo: "PRANZO", no: "NO" }[r.pasto] || "", "Con cena": "",
          Locandina: r.locandina_url || "", Evidenza: r.evidenza ? "SI" : ""
        };
        // Prenota scelto dal locale sulla serata (SI / NO): vuoto = resta quello del foglio.
        if (r.prenota === "SI" || r.prenota === "NO") o.Prenota = r.prenota;
        return o;
      });
    }).catch(function () { return []; });
  }
  // Per la stessa serata vince la pagina; le colonne che la pagina non ha (es. Prenota) restano del foglio.
  function mergeAdminFixes(sheet, admin) {
    if (!admin.length) return sheet;
    var byId = {}, out = [];
    admin.forEach(function (r) { byId[r.ID] = r; });
    sheet.forEach(function (r) {
      var a = byId[r.ID];
      if (!a) { out.push(r); return; }
      out.push(Object.assign({}, r, a));
      delete byId[r.ID];
    });
    Object.keys(byId).forEach(function (k) { out.push(byId[k]); });
    return out;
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
    return t(e.pasto === "pranzo" ? "conPranzo" : "conCena");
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
        var pr = String(f.Prenota || "").toUpperCase();
        if (pr === "SI") c.prenota = true; else if (pr === "NO") c.prenota = false;
        // Serata corretta dalla pagina admin (14/12): vale la pagina, non il foglio.
        if (e.admin && !f._admin) return c;
        if (f._admin) c.evidenza = f.Evidenza === "SI";
        if (f["Titolo giusto"]) c.title = f["Titolo giusto"];
        if (f["Luogo giusto"]) c.where = f["Luogo giusto"];
        // Locandina = NO: il titolare ha chiesto di toglierla. Sparisce subito, senza aspettare il giro
        // del bot: al suo posto la locandina Kairos (14/12). Un link vale solo se il locale ha il permesso.
        if (String(f.Locandina || "").trim().toUpperCase() === "NO") { c.image = c.kairos || null; c.localImage = null; }
        // Locandina caricata dalla pagina admin: si vede subito (il permesso l'ha già chiesto la pagina).
        else if (f._admin && /^https:\/\/mjpyyvculoxcpdsymezd\.supabase\.co\/storage\/v1\/object\/public\/locandine\//.test(f.Locandina || "")) { c.localImage = c.image; c.image = f.Locandina; }
        // Locandina del locale rimessa dalla pagina admin (15/12): il file è già nel sito.
        else if (f._admin && /^https:\/\/kairosolbia\.it\/data\/img\/[A-Za-z0-9._-]+$/.test(f.Locandina || "")) { c.localImage = c.image; c.image = "img/" + f.Locandina.split("/").pop(); }
        else if (f._admin) { /* link a un post Instagram: la copertina la prende il bot al giro dopo */ }
        else if (f.Locandina && c.locandina_ok && safeUrl(posterUrl(f.Locandina))) { c.localImage = c.image; c.image = posterUrl(f.Locandina); }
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
        // Locandina dal foglio solo se il locale ha il permesso (lo sa il bot: copy.locandina_ok), 14/12.
        var poster = copy && copy.locandina_ok && r.Locandina && safeUrl(posterUrl(r.Locandina)) ? posterUrl(r.Locandina) : "";
        var e = {
          id: "m-" + norm(r.Titolo).slice(0, 30) + "-" + day, eid: copy ? copy.eid : "m-" + norm(r.Titolo).slice(0, 30) + "-" + day,
          title: r.Titolo, kind: "web", source: "manuale", section: sec, section_label: r.Categoria || "",
          start: serataStart(day, hh), all_day: !hh, times: hh ? [hh] : [],
          where: r.Luogo || "", desc: r.Descrizione || null, url: r.Link || null,
          image: poster || (copy && copy.image) || null, localImage: copy && copy.image ? copy.image : null,
          kairos: copy ? copy.kairos : null, locandina_ok: !!(copy && copy.locandina_ok),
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
      withTimeout(sheetRows(AGGIUNTI_CSV), SHEETS_MAX_MS, []),
      withTimeout(adminRows(), SHEETS_MAX_MS, [])
    ]);
    var lastKey = null;
    function show(b, s, complete) {
      if (loadId !== lastLoad) return; // nel frattempo è partito un caricamento più nuovo
      var data = normGeneri(applyFixes(b[0], mergeAdminFixes(s[1], s[4] || []), s[2], s[3]));
      var manual = Array.isArray(b[1] && b[1].items) ? b[1].items : [];
      var featured = unaVolta(enrichFeatured(s[0].concat(manual, featuredFromAdmin(data)), data));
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
        show(b, [[], [], [], [], []], false);
        return sheets.then(function (s2) { show(b, s2, true); });
      });
    }).catch(function () {
      if (!state.data) {
        document.documentElement.classList.add("k-ready");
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
  renderHeadTitle();
  load();
})();
