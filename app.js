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
  // I testi italiano e inglese stanno in testi.js (21/12), caricato prima di questo file.
  var I18N = window.KairosTesti || { it: {}, en: {} };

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
      var k = node.getAttribute("data-i18n"), v = t(k);
      if (v !== k) node.textContent = v; // senza testi.js resta quello scritto nella pagina
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (node) {
      var k = node.getAttribute("data-i18n-aria"), v = t(k);
      if (v !== k) node.setAttribute("aria-label", v);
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
    if (state.data) { renderMeta(); render(); } else if (Barra) Barra.render();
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

  // Preparare il formato di una data è lento (sui telefoni si sente): ognuno si prepara una volta sola (26/12).
  var formati = {};
  function formato(lingua, opz) {
    var k = lingua + JSON.stringify(opz);
    return formati[k] || (formati[k] = new Intl.DateTimeFormat(lingua, opz));
  }

  // "Oggi" è il giorno della serata (6/12): cambia alle 05:00, non a mezzanotte, come nel bot
  // (costa_today/giornata.py). Sabato all'01:00 è ancora sabato sera: la gente è ancora fuori.
  function romeClock() {
    var p = {};
    formato("en-CA", {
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

  // Titolo grande (25/12): «Si esce?» / «You in?», uguale in Oggi, Weekend e Mese.
  // Il disegno sta in titolo.js, caricato prima di questo file. Se manca, resta il titolo semplice qui sotto.
  var Titolo = window.KairosTitolo || null;
  function plainHeadTitle(h1, text) {
    h1.textContent = text;
    if (!/[?!.]$/.test(text)) h1.appendChild(el("span", "hd-dot", "."));
    h1.classList.add("hd-pronto");
    fitHeadTitle(h1);
  }
  function setHeadTitle(h1, text) {
    if (Titolo) Titolo.disegna(h1, text, plainHeadTitle); else plainHeadTitle(h1, text);
  }
  // Al massimo due righe: i titoli lunghi ("Questo weekend a Olbia" a 360 px, testo al 130%)
  // scendono di 2 px alla volta, fino a 28 px.
  function fitHeadTitle(h1) {
    if (!h1.isConnected) return;
    if (Titolo && Titolo.adatta(h1)) return;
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
    if (h1) setHeadTitle(h1, t("hdTitle"));
  }
  // "Venerdì 25 dicembre · 10 serate" → "Olbia · venerdì 25 dicembre · 10 serate" (in inglese la maiuscola resta).
  function inOlbia(s) {
    s = String(s);
    return "Olbia · " + (lang === "en" ? s : s.charAt(0).toLowerCase() + s.slice(1));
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
    return d + "T" + (hh || "12:00") + fusoOlbia(d); // senza secondi, come gli orari del bot (dateAt legge il fuso da lì)
  }
  // Fuso di Olbia in quel giorno: +01:00, o +02:00 con l'ora legale.
  function fusoOlbia(day) {
    try {
      var h = formato("en-GB", { timeZone: "Europe/Rome", hour: "2-digit", hourCycle: "h23" }).format(new Date(day + "T12:00:00Z"));
      return parseInt(h, 10) === 14 ? "+02:00" : "+01:00";
    } catch (err) { return "+01:00"; }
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
    // Le ore piccole sono il giorno dopo: di solito è già scritto in start.
    if (start && first < FINE_NOTTE && String(event.start).slice(0, 10) === serataDay(event)) start = new Date(start.getTime() + 86400000);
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

  // La zona scelta (zone.js, 26/12): vale per Oggi, Weekend e Mese. Se il pacchetto manca, si vede tutto.
  var Zone = window.KairosZone || null;
  function inZona(l) { return Zone ? Zone.filtra(l) : l; }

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
  function genreKeyOf(id) { var k = String(id || "").split("+").pop(); /* «night+g-jazz»: filtri.js */ return k.indexOf("g-") === 0 && genreOk(k.slice(2)) ? k.slice(2) : ""; }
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
  // Categoria e Genere in due riquadri: filtri.js (26/12). Se manca, la fila di filtri qui sotto.
  function riquadri() { return window.KairosFiltri && window.KairosFiltri.attivo() ? window.KairosFiltri : null; }
  if (window.KairosFiltri) window.KairosFiltri.collega({
    el: el, t: t, trackPath: trackPath, keepScroll: keepScroll,
    film: function (l) { return filmGroups(l).length; },
    icona: function (d) { return d.genre ? (GEN ? GEN.icona(d.id.slice(2)) : "") : MOOD_ICONS[d.id] || MOOD_ICONS.night; }
  });
  function moodFilters(box, defs, events, cur, pick) {
    if (riquadri()) return riquadri().disegna(box, defs, events, cur, pick);
    box.classList.remove("fz");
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
    // club.js (25/12): i filtri in una riga sola, con «Tutte» in testa.
    var C = window.KairosClub && window.KairosClub.attivo() ? window.KairosClub : null;
    if (C && (keepGrid || row.children.length)) C.filtri(box, t("allF"), cur, function () { keepScroll(function () { pick("tutti"); }, box.id ? "#" + box.id : "#month-view .mo-filters"); });
    return !!(keepGrid || row.children.length);
  }

  function renderFilters(events) {
    var box = $("filters");
    box.textContent = "";
    var defs = filterDefs(events);
    if (riquadri()) state.filter = riquadri().unisci(defs, state.filter, events);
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
    if (Barra && Barra.aperta()) return ""; // Cerca e Le mie serate: niente cambio vista col dito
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
        try { history.replaceState({ mese: 1, push: !!(history.state && history.state.push) }, "", "#" + target); } catch (err) {}
        openMonth(false, target);
      } else {
        openMonth(true, target);
      }
    };
    // Indietro solo se il Weekend o il Mese li ha aperti questa pagina: chi arriva da un link di un amico
    // con «indietro» uscirebbe da Kairos.
    var after = function () {
      if (target !== "oggi" || !location.hash) return;
      try {
        if (history.state && history.state.push) history.back();
        else history.replaceState(null, "", location.pathname + location.search);
      } catch (err) {}
    };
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
  // Scorrere col dito a destra o a sinistra cambia vista (non sopra le file che scorrono da sole,
  // come le serate In evidenza quando sono più di una: 19/12).
  (function () {
    var sw = null;
    document.addEventListener("touchstart", function (ev) {
      sw = null;
      if (ev.touches.length !== 1 || (Pannello && Pannello.aperto()) || document.querySelector(".bk-overlay, .story-back, .poster-full, .qr-screen, .fz-velo, #inst:not([hidden])")) return;
      var tg = ev.target;
      if (tg && tg.closest && tg.closest(".filters, .mood-genres, .mo-strip, .chips, .mine, .featured.many, input, textarea, select, [data-noswipe]")) return;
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

  // ---- Mappe dei locali (9/12) -------------------------------------------------
  // Il riquadro con la mappa sta in mappe.js (21/12), un modulo a parte che si scarica
  // alla prima serata aperta. Se non arriva: niente mappa, resta «Come arrivare».
  var mappeMod = null;
  function modMappe() {
    if (!mappeMod) {
      mappeMod = import("./mappe.js?v=1").then(function (m) {
        m.collega({ t: t, el: el, trackPath: trackPath, isIOS: isIOS });
        return m.carica().then(function () { return m; });
      });
      mappeMod.catch(function () { mappeMod = null; });
    }
    return mappeMod;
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
  // Solo il link, senza testo: WhatsApp lo nasconde e al suo posto mostra la scheda (26/12).
  function mandaLink(link) {
    if (navigator.share) { navigator.share({ url: link }).catch(function () {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(link), "_blank", "noopener");
  }
  // Il link alla scheda di un giorno o del weekend, scritta dal bot (schede.py). Se non c'è: "".
  function scheda(day) {
    var s = (state.data && state.data.schede) || {}, link;
    if (day) link = (s.giorni || {})[day];
    else {
      var wd = weekendDays(romeToday());
      link = s.weekend && s.weekend.fine === wd[wd.length - 1] ? s.weekend.link : "";
    }
    return /^e\/[a-z0-9-]+\.html(\?v=[0-9a-f]+)?$/.test(link || "") ? SITE + shareLang(link) : "";
  }
  function shareEvent(e) {
    var time = eventTime(e);
    var hour = time ? parseInt(time, 10) : 12;
    var when = (hour >= 18 ? t("tonight") : todayWord("todayW")) + (time ? " " + t("shareAt") + " " + time : "");
    if (e.day && e.day > romeToday()) {
      var long = weekendDay(e.day, true);
      when = long.charAt(0).toUpperCase() + long.slice(1) + (time ? " " + t("wkAt") + " " + time : "");
    }
    trackPath("clic/condividi/" + slugify(e.title || ""));
    if (e.share) { mandaLink(SITE + shareLang(e.share)); return; }
    // Serata senza la sua pagina: messaggio scritto e link a Kairos.
    var place = shortPlace(e.where);
    var text = t("shareAsk") + "\n" + when + " · " + e.title + (place ? "\n" + place : "");
    var link = SITE;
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
      storia = import("./storia.js?v=6").then(function (m) {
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
      amici: Giorno && function () { Giorno.manda(t("dayHead"), romeToday(), visibleEvents(), SITE + "?da=amici-oggi"); },
      title: t("dayTitle"), link: SITE + "?da=storia-oggi", name: "oggi-" + romeToday(), blob: dayStoryBlob, extra: only
    });
  }
  // Cartolina del weekend: le serate di venerdì, sabato e domenica.
  function openWeekendStory(items) {
    // La scheda Weekend parte da domani: di venerdì e sabato nella cartolina ci sono anche le serate di oggi (26/12).
    var oggi = romeToday(), wd = new Date(oggi + "T12:00:00Z").getUTCDay();
    if (wd === 5 || wd === 6) items = visibleEvents().filter(function (e) { return e.section !== "cinema"; }).map(function (e) { return Object.assign({}, e, { day: oggi }); }).concat(items);
    openStory({ title: "weekend" }, {
      amici: Giorno && function () { Giorno.manda(t("wkHead"), "", items, SITE + "?da=amici-weekend#weekend"); },
      title: t("wkStory"), link: SITE + "?da=storia-weekend#weekend", name: "weekend-" + romeToday(),
      blob: function () {
        // Per ogni giorno prima le serate con locandina e orario: sono quelle che invogliano.
        var score = function (e) { return (safeUrl(e.image) ? 0 : 2) + (e.times && e.times.length ? 0 : 1); };
        var best = items.slice().sort(function (a, b) {
          return a.day !== b.day ? (a.day < b.day ? -1 : 1) : score(a) - score(b) || String(a.start).localeCompare(String(b.start));
        });
        return dayStoryBlob({ items: best, head: t("wkHead") });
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
    // Oggi, weekend, un giorno (giorno.js): prima il messaggio con il link, che si tocca; poi l'immagine
    // per la storia. Separati perché su iPhone immagine e link insieme non arrivano sempre (23/12).
    if (opt.amici) {
      var am = el("button", "story-go", t("dayAmici")); am.type = "button";
      am.addEventListener("click", opt.amici);
      box.appendChild(am);
    }
    var help = el("p", "story-help", t(opt.amici ? "dayStoriaH" : "storyHelp"));
    if (!opt.amici) box.appendChild(help);
    var go = el("button", opt.amici ? "story-link" : "story-go"); go.type = "button"; go.disabled = true;
    go.textContent = t("storyWait");
    box.appendChild(go);
    if (opt.amici) box.appendChild(help);
    if (opt.extra) box.appendChild(opt.extra); // dal tasto in alto: anche il link di Kairos e basta
    var close = el("button", "story-close"); close.type = "button"; close.textContent = t("instClose");
    box.appendChild(close);
    back.appendChild(box);
    document.body.appendChild(back);
    function shut() { document.removeEventListener("keydown", esc); if (back.parentNode) back.parentNode.removeChild(back); }
    function esc(ev) { if (ev.key === "Escape") shut(); }
    document.addEventListener("keydown", esc);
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
      go.textContent = t(canShare ? (opt.amici ? "dayStoria" : "storyShare") : "storyDownload");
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
    var details = (e.desc ? e.desc + "\n\n" : "") + (e.url ? e.url + "\n" : "") + (lang === "en" ? "From Kairos: " : "Da Kairos: ") + SITE;
    var day = (e.start || "").slice(0, 10).replace(/-/g, "");
    var nextDay = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + 1));
    var dayEnd = nextDay.getUTCFullYear() + pad(nextDay.getUTCMonth() + 1) + pad(nextDay.getUTCDate());
    trackPath("clic/calendario/" + slugify(e.title || ""));
    // I file .ics cambiano nome a ogni giro: per una serata salvata si cerca quello di adesso.
    var ics = e.ics;
    if (e.k) {
      var d = state.data || {};
      var viva = [].concat(d.events || [], d.weekend || [], d.month || []).filter(function (x) {
        return x && x.ics && (e.eid ? x.eid === e.eid : e.slug && x.slug === e.slug);
      })[0];
      ics = viva ? viva.ics : null;
    }
    if (IS_IOS && ics) {
      // File .ics pubblicato dal bot: Safari apre "Aggiungi al calendario".
      window.location.href = ics;
      return;
    }
    var dates = allDay ? day + "/" + dayEnd : icsStamp(start) + "/" + icsStamp(end);
    var url = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(e.title || "") + "&dates=" + dates +
      "&location=" + encodeURIComponent(e.where || "") + "&details=" + encodeURIComponent(details);
    window.open(url, "_blank", "noopener");
  }

  // ---- "Metti Kairos sul telefono" -----------------------------------------
  // Il riquadro sta in telefono.js (21/12), un modulo a parte. Qui restano solo gli
  // ascoltatori del browser, che devono esserci da subito: Chrome manda l'evento presto.
  var deferredInstall = null;
  var telefono = null;
  function modTelefono() {
    if (!telefono) {
      telefono = import("./telefono.js?v=1").then(function (m) {
        m.collega({
          t: t, el: el, IS_IOS: IS_IOS, SHARE_SVG: SHARE_SVG, trackPath: trackPath,
          prompt: function () { return deferredInstall; }, usato: function () { deferredInstall = null; }
        });
        return m;
      });
      telefono.catch(function () { telefono = null; });
    }
    return telefono;
  }
  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    deferredInstall = ev;
    if (telefono) telefono.then(function (m) { m.pronto(); }).catch(function () {});
  });
  window.addEventListener("appinstalled", function () {
    trackPath("installa/fatto");
    modTelefono().then(function (m) { m.nascondi(365); }).catch(function () {});
  });
  setTimeout(function () {
    modTelefono().then(function (m) { m.mostra(); }).catch(function () {});
  }, 4000);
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

  // ---- Lista delle serate (schede, etichette, giorni dopo): sta in lista.js (21/12),
  // caricato prima di questo file. Se manca, le serate si vedono in una lista semplice.
  var Lista = window.KairosLista || null;
  if (Lista) Lista.collega({
    inZona: inZona, vicino: function () { return Zone ? Zone.vicino() : null; },
    Salvate: function () { return Salvate; }, renderMine: function () { renderMine(); }, slugify: function (x) { return slugify(x); },
    rigaCondividi: function () { return Giorno ? Giorno.rigaConto.apply(null, arguments) : null; },
    el: function () { return el.apply(null, arguments); },
    safeUrl: function () { return safeUrl.apply(null, arguments); },
    t: function () { return t.apply(null, arguments); },
    fadeIn: function () { return fadeIn.apply(null, arguments); },
    todayWord: function () { return todayWord.apply(null, arguments); },
    openEvent: function () { return openEvent.apply(null, arguments); },
    shortPlace: function () { return shortPlace.apply(null, arguments); },
    isLive: function () { return isLive.apply(null, arguments); },
    romeToday: function () { return romeToday.apply(null, arguments); },
    storySlug: function () { return storySlug.apply(null, arguments); },
    sectionLabel: function () { return sectionLabel.apply(null, arguments); },
    genreOk: function () { return genreOk.apply(null, arguments); },
    genreLabel: function () { return genreLabel.apply(null, arguments); },
    genreIcon: function () { return genreIcon.apply(null, arguments); },
    pastoLabel: function () { return pastoLabel.apply(null, arguments); },
    genreKeyOf: function () { return genreKeyOf.apply(null, arguments); },
    weekendItems: function () { return inZona(weekendItems()); },
    genreNone: function () { return genreNone.apply(null, arguments); },
    trackPath: function () { return trackPath.apply(null, arguments); },
    openMonth: function () { return openMonth.apply(null, arguments); },
    render: function () { return render.apply(null, arguments); },
    morningWait: function () { return morningWait.apply(null, arguments); },
    featuredTodayKeys: function () { return featuredTodayKeys.apply(null, arguments); },
    eventKeys: function () { return eventKeys.apply(null, arguments); },
    cinemaBox: function () { return cinemaBox.apply(null, arguments); },
    promoSlot: function () { return promoSlot.apply(null, arguments); },
    openDayStory: function () { return openDayStory.apply(null, arguments); },
    focusShared: function () { return focusShared.apply(null, arguments); },
    addDays: function () { return addDays.apply(null, arguments); },
    dedupe: function () { return dedupe.apply(null, arguments); },
    announcedOn: function () { return announcedOn.apply(null, arguments); },
    weekendDay: function () { return weekendDay.apply(null, arguments); },
    isNight: function () { return isNight.apply(null, arguments); },
    SHARE_SVG: SHARE_SVG, state: function () { return state; }
  });
  function card(e, dayLabel, hero) {
    if (Lista) return Lista.card(e, dayLabel, hero);
    var article = el("article", "card ev" + (dayLabel ? " wk-card" : ""));
    var body = el("div", "body");
    var h3 = el("h3");
    var open = el("button", "ev-open", e.title);
    open.type = "button";
    open.addEventListener("click", function () { openEvent(e, dayLabel, article); });
    h3.appendChild(open);
    body.appendChild(h3);
    var line = (e.times && e.times.length ? e.times.join(" · ") + " · " : "") + shortPlace(e.where);
    if (line) body.appendChild(el("p", "where", line));
    article.appendChild(body);
    return article;
  }
  function tagsRow(e) { return Lista ? Lista.tagsRow(e) : el("div", "tags"); }

  // ---- Pannello della serata: sta in pannello.js (21/12), caricato prima di questo file.
  // Se manca, la lista si vede lo stesso ma le schede non si aprono.
  var Pannello = window.KairosPannello || null;
  if (Pannello) Pannello.collega({
    addToCalendar: function () { return addToCalendar.apply(null, arguments); },
    el: function () { return el.apply(null, arguments); },
    isKairos: function () { return isKairos.apply(null, arguments); },
    mapsUrl: function () { return mapsUrl.apply(null, arguments); },
    modMappe: function () { return modMappe.apply(null, arguments); },
    openStory: function () { return openStory.apply(null, arguments); },
    renderMine: function () { return renderMine.apply(null, arguments); },
    romeToday: function () { return romeToday.apply(null, arguments); },
    safeUrl: function () { return safeUrl.apply(null, arguments); },
    shareEvent: function () { return shareEvent.apply(null, arguments); },
    shortPlace: function () { return shortPlace.apply(null, arguments); },
    slugify: function () { return slugify.apply(null, arguments); },
    storySlug: function () { return storySlug.apply(null, arguments); },
    t: function () { return t.apply(null, arguments); },
    tagsRow: function () { return tagsRow.apply(null, arguments); },
    todayWord: function () { return todayWord.apply(null, arguments); },
    trackClick: function () { return trackClick.apply(null, arguments); },
    trackPath: function () { return trackPath.apply(null, arguments); },
    weekendDay: function () { return weekendDay.apply(null, arguments); },
    SHARE_SVG: SHARE_SVG, CLOCK_SVG: CLOCK_SVG, PIN_SVG: PIN_SVG,
    CAL_SVG: function () { return CAL_SVG; }, Salvate: function () { return Salvate; }, lang: function () { return lang; }
  });
  function openEvent(e, dayLabel, src) { if (Pannello) return Pannello.openEvent(e, dayLabel, src);
    var u = e && safeUrl(e.url); // senza pannello.js la scheda porta almeno al post del locale
    if (u) window.open(u, "_blank", "noopener"); }
  function closeEvent(fromHistory) { return Pannello ? Pannello.closeEvent(fromHistory) : false; }

  // ---- "Le mie serate" (♡) e promemoria: stanno in salvate.js (21/12), caricato prima di
  // questo file. Se manca, l'app funziona lo stesso: senza ♡ e senza «Le mie serate».
  // ---- «Com'era?» (21/12): sta in comera.js, caricato prima di questo file. Se manca, niente domanda.
  var ComEra = window.KairosComEra || null;
  if (ComEra) ComEra.collega({
    el: function () { return el.apply(null, arguments); },
    romeToday: function () { return romeToday.apply(null, arguments); },
    shortPlace: function () { return shortPlace.apply(null, arguments); },
    weekendDay: function () { return weekendDay.apply(null, arguments); },
    trackPath: function () { return trackPath.apply(null, arguments); },
    lang: function () { return lang; }
  });

  // ---- «Per te» (21/12): sta in perte.js, caricato prima di questo file. Se manca, niente consigli.
  var PerTe = window.KairosPerTe || null;
  if (PerTe) PerTe.collega({
    el: el, romeToday: romeToday, shortPlace: shortPlace, trackPath: trackPath, genreLabel: genreLabel, sectionLabel: sectionLabel, todayWord: todayWord,
    lang: function () { return lang; },
    addDays: function () { return addDays.apply(null, arguments); },
    announcedOn: function () { return announcedOn.apply(null, arguments); },
    dedupe: function () { return dedupe.apply(null, arguments); },
    eventKeys: function () { return eventKeys.apply(null, arguments); },
    featuredTodayKeys: function () { return featuredTodayKeys.apply(null, arguments); },
    weekendDay: function () { return weekendDay.apply(null, arguments); },
    card: function () { return card.apply(null, arguments); },
    isSaved: function (e) { return !!(Salvate && Salvate.isSaved(e)); }
  });

  var Salvate = window.KairosSalvate || null;
  if (Salvate) Salvate.collega({
    el: el, t: t, romeToday: romeToday, serataDay: function (e) { return serataDay(e); }, normKey: normKey, shortPlace: shortPlace,
    todayWord: todayWord, weekendDay: function (d) { return weekendDay(d); }, openEvent: function (e, l) { return openEvent(e, l); },
    trackPath: trackPath, ADMIN_KEY: ADMIN_KEY, state: function () { return state; }, lang: function () { return lang; }
  });
  function renderMine() {
    if (Salvate) Salvate.renderMine();
    if (Barra) Barra.salvate();
    if (window.KairosClub) window.KairosClub.cuori();
  }

  // Testo del locale ripulito: senza @ davanti ai nomi, senza "Scorri per…" e frasi tagliate.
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
    // A2 (21/12): anche la schermata del QR è interfaccia, quindi K● come in testata.
    var kk = document.querySelector(".brand .k-icon");
    var logo = el("div", "qr-logo");
    if (kk) logo.appendChild(kk.cloneNode(true));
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
    trackPath("clic/condividi-app");
    mandaLink(SITE + (lang === "en" ? "invite.html" : "invito.html"));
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
    // A2 (21/12): dal computer K● come in testata, leggibile nei due temi (prima KAIR●S bianco su bianco nel chiaro).
    var kd = document.querySelector(".brand .k-icon");
    if (kd) { var logo = el("div", "desk-logo"); logo.appendChild(kd.cloneNode(true)); d.appendChild(logo); }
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

  // «In evidenza» e il richiamo per i locali stanno in evidenza.js (21/12), caricato prima
  // di questo file. Se manca, l'app funziona lo stesso: senza la scheda In evidenza.
  var Evidenza = window.KairosEvidenza || null;
  if (Evidenza) Evidenza.collega({
    el: el, t: t, weekendDay: function (d, l) { return weekendDay(d, l); }, todayWord: todayWord, posterUrl: function (u) { return posterUrl(u); },
    safeUrl: safeUrl, shortPlace: shortPlace, storySlug: storySlug, slugify: function (x) { return slugify(x); },
    openEvent: function (e) { return openEvent(e); }, trackPath: trackPath, romeToday: romeToday, serataStart: serataStart,
    state: function () { return state; }, lang: function () { return lang; }
  });
  function promoSlot() { return Evidenza ? Evidenza.promoSlot() : document.createComment("promo"); }
  function featuredCard(f, today) { return Evidenza ? Evidenza.featuredCard(f, today) : document.createComment("evidenza"); }
  function renderFeatured() {
    if (Evidenza) return Evidenza.renderFeatured();
    var box = $("featured"); if (box) { box.textContent = ""; box.hidden = true; }
    state.promoInList = false;
  }

  // Locandina caricata su Google Drive ("chiunque abbia il link"): da link di condivisione a immagine.
  function posterUrl(u) {
    u = String(u || "").trim();
    var m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (m) return "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1200";
    return u;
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

  // "Questo weekend": dal lunedì al venerdì, serate dei giorni successivi già annunciate.
  // In alto un richiamo che porta giù; ogni serata si apre come una scheda completa.
  function weekendDay(iso, long) {
    try {
      var d = new Date(iso + "T12:00:00");
      var opts = long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric" };
      return formato(lang === "en" ? "en-GB" : "it-IT", opts).format(d);
    } catch (err) { return iso; }
  }

  // Icone a linea al posto delle emoji (Natale, Mese): 20 px, colore del riquadro (currentColor).
  var CAL_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01"/></svg>';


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

  // Richiamo «Questo weekend» e «Natale a Olbia»: stanno in weekend.js (21/12), caricato
  // prima di questo file. Se manca, l'app funziona lo stesso, senza i due riquadri.
  var Weekend = window.KairosWeekend || null;
  if (Weekend) Weekend.collega({
    el: el, t: t, weekendDay: weekendDay, weekendItems: function () { return inZona(weekendItems()); }, wkNext: wkNext,
    openMonth: function (p, m) { return openMonth(p, m); }, openEvent: function (e, l) { return openEvent(e, l); },
    mapsUrl: mapsUrl, safeUrl: safeUrl, slugify: function (x) { return slugify(x); }, trackPath: trackPath,
    romeToday: romeToday, PIN_SVG: PIN_SVG, state: function () { return state; }, lang: function () { return lang; }
  });
  function renderWeekend() {
    if (Weekend) return Weekend.renderWeekend();
    ["weekend", "weekend-teaser"].forEach(function (id) { var b = $(id); if (b) b.hidden = true; });
  }
  function renderNatale() {
    if (Weekend) return Weekend.renderNatale();
    var b = $("natale"); if (b) b.hidden = true;
  }

  // "Questo mese a Olbia": appuntamenti dei prossimi 30 giorni (bot + In evidenza futuri).
  function addDays(iso, n) {
    var d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function monthItems() {
    var d = state.data, today = romeToday();
    if (!d) return [];
    var last = addDays(today, 30);
    // Anche le serate che il bot mette solo nel weekend: il Mese non deve averne meno del Weekend.
    var viste = {};
    return dedupe([].concat(d.month || [], d.weekend || []).filter(function (e) {
      if (!e || !e.title || !e.day || e.day <= today || e.day > last) return false;
      var k = String(e.title).toLowerCase() + "|" + e.day, k2 = e.eid ? "id:" + e.eid + "|" + e.day : k;
      if (viste[k] || viste[k2]) return false;
      viste[k] = viste[k2] = 1;
      return true;
    }).sort(function (a, b) { return a.day === b.day ? String(a.start).localeCompare(String(b.start)) : (a.day < b.day ? -1 : 1); }));
  }
  function monthFeatured() {
    var today = romeToday(), last = addDays(romeToday(), 30);
    return state.featured.filter(function (f) { return f && f.title && f.from && f.from > today && f.from <= last; });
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
    if (!view || !Mese) return;
    viewMode = mode || "mese";
    // Dalla home: il genere scelto in Oggi vale anche qui (e "Tutti" lo toglie anche qui).
    if (!document.body.classList.contains("show-month") && viewMode !== "evidenza") {
      state.wkDay = "";
      if (genreKeyOf(state.filter)) state.moFilter = "g-" + genreKeyOf(state.filter); // la categoria no: qui può non esserci
      else if (genreKeyOf(state.moFilter)) state.moFilter = "tutti";
    }
    renderMonthView();
    document.body.classList.add("show-month");
    view.hidden = false;
    var h1m = view.querySelector("h1.hd-title");
    if (h1m) fitHeadTitle(h1m);
    window.scrollTo(0, 0);
    if (push) { try { history.pushState({ mese: 1, push: true }, "", "#" + viewMode); } catch (err) {} trackPath("clic/" + viewMode + "/apri"); }
  }
  function closeMonth() {
    var view = $("month-view");
    if (!view) return;
    var was = document.body.classList.contains("show-month");
    document.body.classList.remove("show-month");
    view.hidden = true;
    // Di ritorno in Oggi: stesso genere del Weekend/Mese.
    if (was && viewMode !== "evidenza") {
      var gm = genreKeyOf(state.moFilter), gh = genreKeyOf(state.filter);
      var f = gm === gh ? state.filter : gm ? "g-" + gm : "tutti";
      if (f !== state.filter) { state.filter = f; render(); }
    }
  }
  window.addEventListener("popstate", function () {
    // Una finestra sopra il pannello (Condividi, Prenota, Ci andiamo?, locandina): «indietro» chiude solo quella.
    var sopra = document.querySelectorAll(".bk-overlay, .story-back, .poster-full");
    if (sopra.length && Pannello && Pannello.aperto()) {
      sopra[sopra.length - 1].dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      try { history.pushState({ serata: 1 }, "", location.href); } catch (err) {}
      return;
    }
    if (closeEvent(true)) return; // "indietro" con il pannello aperto: chiude solo il pannello
    var h = location.hash.slice(1);
    if (Barra && Barra.torna(h)) return;
    if (h === "mese" || h === "weekend" || h === "evidenza") openMonth(false, h); else closeMonth();
  });
  // Il disegno delle viste Weekend, Mese e In evidenza e il richiamo «Questo mese» stanno
  // in mese.js (21/12), caricato prima di questo file. Qui restano apri e chiudi.
  // «Condividi» accanto a ogni giorno (giorno.js, 23/12). Senza, resta solo il titolo del giorno.
  var Giorno = window.KairosGiorno || null;
  if (Giorno) Giorno.collega({
    SITE: SITE, SHARE_SVG: SHARE_SVG, el: el, t: t, lang: function () { return lang; }, isNight: isNight, romeToday: romeToday, addDays: addDays,
    weekendDay: weekendDay, eventTime: eventTime, eventKeys: eventKeys, normKey: function () { return normKey.apply(null, arguments); },
    posterUrl: function (u) { return posterUrl(u); }, openStory: openStory, dayStoryBlob: dayStoryBlob, shareAppLink: shareAppLink, mandaLink: mandaLink, scheda: scheda, trackPath: trackPath,
    openMonth: function (p, m) { return openMonth(p, m); }
  });
  var Mese = window.KairosMese || null;
  if (Mese) Mese.collega({
    el: function () { return el.apply(null, arguments); },
    t: function () { return t.apply(null, arguments); },
    romeToday: function () { return romeToday.apply(null, arguments); },
    monthItems: function () { return inZona(monthItems()); },
    zona: function (box, n, vista) { if (Zone) Zone.monta(box, n, (vista === "weekend" ? weekendItems() : monthItems()).length); },
    monthFeatured: function () { return monthFeatured.apply(null, arguments); },
    openMonth: function () { return openMonth.apply(null, arguments); },
    allFeatured: function () { return allFeatured.apply(null, arguments); },
    weekendItems: function () { return inZona(weekendItems()); },
    wkNext: function () { return wkNext.apply(null, arguments); },
    eventKeys: function () { return eventKeys.apply(null, arguments); },
    moodLabel: function () { return moodLabel.apply(null, arguments); },
    genreLabel: function () { return genreLabel.apply(null, arguments); },
    moodDefs: function () { return moodDefs.apply(null, arguments); },
    genreKeyOf: function () { return genreKeyOf.apply(null, arguments); },
    genreDef: function () { return genreDef.apply(null, arguments); },
    genreTag: function () { return genreTag.apply(null, arguments); },
    normKey: function () { return normKey.apply(null, arguments); },
    gText: function () { return gText.apply(null, arguments); },
    nSerate: function () { return nSerate.apply(null, arguments); },
    weekendDays: function () { return weekendDays.apply(null, arguments); },
    weekendDay: function () { return weekendDay.apply(null, arguments); },
    whenSeg: function () { return whenSeg.apply(null, arguments); },
    setHeadTitle: function () { return setHeadTitle.apply(null, arguments); },
    inOlbia: inOlbia,
    featuredCard: function () { return featuredCard.apply(null, arguments); },
    trackPath: function () { return trackPath.apply(null, arguments); },
    safeUrl: function () { return safeUrl.apply(null, arguments); },
    keepScroll: function () { return keepScroll.apply(null, arguments); },
    moodFilters: function () { return moodFilters.apply(null, arguments); },
    showPressed: function () { return showPressed.apply(null, arguments); },
    genreNone: function () { return genreNone.apply(null, arguments); },
    openWeekendStory: function () { return openWeekendStory.apply(null, arguments); },
    rigaGiorno: function (h2) { return Giorno ? Giorno.riga.apply(null, arguments) : h2; },
    card: function () { return card.apply(null, arguments); },
    SECTION_ORDER: SECTION_ORDER, GENRE_ORDER: GENRE_ORDER, SHARE_SVG: SHARE_SVG,
    state: function () { return state; }, lang: function () { return lang; }, viewMode: function () { return viewMode; }
  });
  if (Giorno && Mese) Giorno.arrivo(); // ?giorno=2026-12-24: apre il Mese su quel giorno
  function renderMonthTeaser() {
    if (Mese) return Mese.renderMonthTeaser();
    var b = $("month-teaser"); if (b) b.hidden = true;
  }
  function renderMonthView() { if (Mese) Mese.renderMonthView(); }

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

  // La barra in basso con Cerca e Le mie serate (barra.js, 26/12). Se manca, resta la pagina di prima.
  var Barra = window.KairosBarra || null;
  if (Barra) Barra.collega({
    el: el, t: t, lang: function () { return lang; }, romeToday: romeToday, addDays: addDays, weekendDay: weekendDay, todayWord: todayWord, nSerate: nSerate,
    shortPlace: shortPlace, normKey: normKey, slugify: slugify, eventKeys: eventKeys, isVivo: isVivo, visibleEvents: visibleEvents, monthItems: monthItems,
    inEvidenza: function (oggi) { return Evidenza && Evidenza.featuredEvent ? allFeatured().map(function (f) { return Evidenza.featuredEvent(f, oggi); }) : []; },
    card: card, openEvent: openEvent, openMonth: openMonth, closeMonth: closeMonth, renderMine: renderMine, trackPath: trackPath, Salvate: function () { return Salvate; }
  });

  if (Zone) Zone.collega({
    el: el, t: t, lang: function () { return lang; }, trackPath: trackPath, render: function () { render(); },
    tutte: function () { return visibleEvents().concat(monthItems()); },
    shortPlace: shortPlace, normKey: normKey
  });

  function render() {
    document.documentElement.classList.add("k-ready");
    if (Barra) Barra.render();
    renderMeta();
    if (ComEra) ComEra.render();
    renderMine();
    renderWeekend();
    renderNatale();
    renderMonthTeaser();
    if (document.body.classList.contains("show-month")) {
      // Di ritorno da un'altra app si ridisegna: si resta dove si era.
      var y = window.pageYOffset || 0;
      renderMonthView();
      if (y && window.pageYOffset !== y) window.scrollTo(0, y);
    }
    var senzaZona = visibleEvents().length, events = inZona(visibleEvents());
    if (window.KairosPrenota && window.KairosPrenota.attivo()) events = [window.KairosPrenota.demo()].concat(events);
    var current = renderFilters(events);
    if (Zone) Zone.monta($("filters"), events.length, senzaZona);
    renderFeatured();
    if (PerTe) PerTe.render(events, state.filter);
    if (Lista) { Lista.renderLista(events, current); return; }
    var list = $("list");
    list.textContent = "";
    events.filter(current.test).forEach(function (e) { list.appendChild(card(e, null, false)); });
    focusShared();
  }

  // Cinema (9/12): il riquadro sta in cinema.js (21/12), caricato prima di questo file.
  // Se manca, la lista funziona lo stesso, senza il riquadro del cinema.
  var Cinema = window.KairosCinema || null;
  if (Cinema) Cinema.collega({ el: el, t: t, isNight: isNight, normKey: normKey, eventTime: eventTime, mapsUrl: mapsUrl,
    safeUrl: safeUrl, trackClick: trackClick, trackPath: trackPath });
  function filmGroups(list) { return Cinema ? Cinema.filmGroups(list) : list; }
  function cinemaBox(films, open) { return Cinema ? Cinema.cinemaBox(films, open) : document.createComment("cinema"); }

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
    var found = clean && (document.querySelector('.card[data-slug="' + clean + '"]') || document.querySelector('#featured .hx[data-slug="' + clean + '"]'));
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
      })[0] || (state.featured || []).filter(function (f) { return f && f.slug === clean && (f.from || "") > today; })[0];
      if (later) {
        openMonth(false, "mese");
        inMonth = true;
        var wrapRow = document.querySelector('#month-view [data-row-slug="' + clean + '"], #month-view .hx[data-slug="' + clean + '"]');
        if (wrapRow) {
          var btn = wrapRow.querySelector(".ev-open, .mo-row");
          if (btn) btn.click();
          found = wrapRow;
        }
      }
    }
    // Un film di oggi: si apre il riquadro del cinema.
    if (!found && clean && (state.data.events || []).some(function (e) { return e && e.section === "cinema" && e.slug === clean; })) {
      var cine = document.querySelector("#list .cine");
      if (cine) {
        if (!cine.classList.contains("open")) cine.querySelector(".cine-head").click();
        found = cine;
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
    var shown = inZona(visibleEvents()).filter(function (e) { return e && e.kind !== "demo" && (!gk || e.genre === gk); }).length;
    var count = gk ? " · " + (shown ? gText(shown === 1 ? "gOne" : "gMany", gk, shown) : gText("gNoneOggi", gk))
      : shown ? " · " + nSerate(shown) : "";
    var oldTag = $("home-tag");
    if (oldTag) oldTag.parentNode.removeChild(oldTag);
    if (gk && $("home-title") && !riquadri()) { // con i riquadri il genere scelto si legge già lì
      var tag = genreTag(gk, function () { state.filter = "tutti"; render(); });
      tag.id = "home-tag";
      $("home-title").parentNode.insertBefore(tag, $("home-title").nextSibling); // sotto il titolo
    }
    function metaLines(first, second) {
      $("meta").hidden = false;
      $("meta").classList.remove("riga-vuota", "riga-attesa");
      $("meta").textContent = first;
      if (second) $("meta").appendChild(el("span", "meta-up", second));
    }
    var Riga = window.KairosRiga || null; // riga.js: sotto il titolo si scrive solo quando serve
    if (Riga) Riga.aggiornato("");
    if (morningWait() && navigator.onLine !== false) {
      if (Riga) Riga.scrivi($("meta"), gk && !shown ? gText("gNoneOggi", gk) : t("waitNoon"));
      else metaLines(inOlbia(dateLabel(romeToday()) + count), t("waitNoon"));
      $("notice").hidden = true;
      return;
    }
    var notte = isNight() && d.date === romeToday() ? " · " + t("nightMark") : "";
    if (Riga && d.date === romeToday()) {
      // La frase a effetto solo se oggi non c'era proprio niente: a serata finita non si dice.
      var vuota = !d.events.some(function (e) { return e && e.kind !== "demo"; }) && !Object.keys(featuredTodayKeys()).length;
      Riga.scrivi($("meta"), gk ? (shown ? "" : gText("gNoneOggi", gk)) : vuota ? t("noneToday") : "", !gk);
      Riga.aggiornato(time ? t("updated") + " " + time : "");
    } else metaLines(inOlbia(label + notte + count), time ? t("updated") + " " + time : "");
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

  // Evidenza "solo link": se nel foglio c'è solo il link (post Instagram o link
  // "Condividi" di Kairos), il resto si prende dall'evento che il bot ha già trovato.
  function linkKey(u) {
    u = String(u || "").trim().toLowerCase().split("#")[0].split("?")[0].replace(/\/+$/, "");
    // Link "Condividi" di Kairos (anche invito -i e inglese -en): la serata è quella dello slug.
    var share = u.match(/\/e\/([a-z0-9-]+?)(?:-i)?(?:-en)?(?:\.html)?$/);
    if (share) return "slug:" + share[1];
    return u.replace(/^https?:\/\/(www\.)?/, "");
  }
  // "Con cena" / "Con pranzo": si entra solo mangiando.
  function pastoLabel(e) {
    if (!e || !e.pasto) return "";
    return t(e.pasto === "pranzo" ? "conPranzo" : "conCena");
  }

  // Fogli Google, correzioni dell'admin e In evidenza dal foglio stanno in dati.js (21/12),
  // caricato prima di questo file. Se manca, si vedono gli eventi del bot così come sono.
  var Dati = window.KairosDati || null;
  if (Dati) Dati.collega({ normKey: function () { return normKey.apply(null, arguments); }, posterUrl: function () { return posterUrl.apply(null, arguments); }, romeToday: function () { return romeToday.apply(null, arguments); }, safeUrl: function () { return safeUrl.apply(null, arguments); }, serataDay: function () { return serataDay.apply(null, arguments); }, serataStart: function () { return serataStart.apply(null, arguments); }, slugify: function () { return slugify.apply(null, arguments); }, weekendDays: function () { return weekendDays.apply(null, arguments); }, addDays: function () { return addDays.apply(null, arguments); }, linkKey: function () { return linkKey.apply(null, arguments); },
    ADMIN_RPC: ADMIN_RPC, ADMIN_KEY: ADMIN_KEY, FEATURED_SHEET_CSV: FEATURED_SHEET_CSV });
  function featuredFromSheet() { return Dati ? Dati.featuredFromSheet() : Promise.resolve([]); }
  function featuredFromAdmin(data) { return Dati ? Dati.featuredFromAdmin(data) : []; }
  function unaVolta(list) { return Dati ? Dati.unaVolta(list) : list; }
  function enrichFeatured(list, data) { return Dati ? Dati.enrichFeatured(list, data) : []; }
  function adminRows() { return Dati ? Dati.adminRows() : Promise.resolve([]); }
  function mergeAdminFixes(sheet, admin) { return Dati ? Dati.mergeAdminFixes(sheet, admin) : sheet; }
  function sheetRows(url) { return Dati ? Dati.sheetRows(url) : Promise.resolve([]); }
  function applyFixes(data, fixRows, okRows, addRows) { return Dati ? Dati.applyFixes(data, fixRows, okRows, addRows) : data; }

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
  // Dalla seconda apertura non si aspettano: valgono le ultime ricordate (ricordo.js).
  var ATTESA_MS = 10000;       // senza risposta dopo questo tempo si dice, con «Riprova»
  // Una riga rovinata non deve togliere tutta la lista: si scarta solo quella.
  function pulisci(data) {
    if (!data || !Array.isArray(data.events)) throw new Error("events.json rovinato");
    ["events", "weekend", "month"].forEach(function (g) {
      data[g] = (Array.isArray(data[g]) ? data[g] : []).filter(function (e) { return e && typeof e === "object" && e.title; });
      data[g].forEach(function (e) { if (!Array.isArray(e.times)) e.times = typeof e.times === "string" && e.times ? [e.times] : []; });
    });
    return data;
  }
  function nonCarica() {
    if (state.data) return;
    document.documentElement.classList.add("k-ready");
    // In cima alla lista: sotto restano le serate già scritte nella pagina, se ci sono.
    var vecchio = document.getElementById("non-carica"), box = el("div", "non-carica");
    if (vecchio) vecchio.parentNode.removeChild(vecchio);
    box.id = "non-carica";
    box.appendChild(el("p", null, t("loadError")));
    var b = el("button", "riprova", t("riprova"));
    b.type = "button";
    b.addEventListener("click", function () { b.disabled = true; b.textContent = t("loading"); load(); });
    box.appendChild(b);
    $("list").insertBefore(box, $("list").firstChild);
  }
  function load() {
    setTimeout(function () { if (loadId === lastLoad) nonCarica(); }, ATTESA_MS); // se poi arrivano, si vedono
    lastLoad = Date.now();
    var loadId = lastLoad;
    var base = Promise.all([
      getJSON("data/events.json").then(pulisci),
      withTimeout(getJSON("featured.json"), 2500, { items: [] }), // facoltativi: non fermano la lista
      withTimeout(getJSON("natale.json"), 2500, null)
    ]);
    var Ricordo = window.KairosRicordo || null, ricordate = Ricordo ? Ricordo.leggi() : null;
    var lento = []; lento.fallito = true;
    var arrivate = null;
    var sheets = Promise.all([
      withTimeout(featuredFromSheet(), SHEETS_MAX_MS, lento),
      withTimeout(sheetRows(CORREZIONI_CSV), SHEETS_MAX_MS, lento),
      withTimeout(sheetRows(APPROVATI_CSV), SHEETS_MAX_MS, lento),
      withTimeout(sheetRows(AGGIUNTI_CSV), SHEETS_MAX_MS, lento),
      withTimeout(adminRows(), SHEETS_MAX_MS, lento)
    ]).then(function (s) { arrivate = Ricordo ? Ricordo.aggiorna(s) : s; return arrivate; });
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
      if (ricordate) {
        if (!arrivate) show(b, ricordate, false);
        return sheets.then(function (s) { show(b, s, true); });
      }
      return early.then(function (s) {
        if (s) { show(b, s, true); return; }
        show(b, [[], [], [], [], []], false);
        return sheets.then(function (s2) { show(b, s2, true); });
      });
    }).catch(function () {
      if (loadId === lastLoad) nonCarica();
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
    if (!state.data || Date.now() - lastLoad > 10 * 60000) load();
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
