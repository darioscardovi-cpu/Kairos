/* Kairos · mese.js (21/12): le viste Weekend, Mese e In evidenza (pulsanti in alto) e il
   richiamo «Questo mese» in home. Pezzo staccato da app.js: qui c'è solo il disegno;
   aprire e chiudere la vista (openMonth, closeMonth) resta in app.js.
   Si carica prima di app.js e offre window.KairosMese. Se non si carica, l'app funziona
   lo stesso con la vista Oggi; i pulsanti Weekend e Mese non fanno niente.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function $(id) { return document.getElementById(id); }
  function el() { return app.el.apply(null, arguments); }
  function t() { return app.t.apply(null, arguments); }
  function romeToday() { return app.romeToday.apply(null, arguments); }
  function monthItems() { return app.monthItems.apply(null, arguments); }
  function monthFeatured() { return app.monthFeatured.apply(null, arguments); }
  function openMonth() { return app.openMonth.apply(null, arguments); }
  function allFeatured() { return app.allFeatured.apply(null, arguments); }
  function weekendItems() { return app.weekendItems.apply(null, arguments); }
  function wkNext() { return app.wkNext.apply(null, arguments); }
  function eventKeys() { return app.eventKeys.apply(null, arguments); }
  function moodLabel() { return app.moodLabel.apply(null, arguments); }
  function genreLabel() { return app.genreLabel.apply(null, arguments); }
  function moodDefs() { return app.moodDefs.apply(null, arguments); }
  function genreKeyOf() { return app.genreKeyOf.apply(null, arguments); }
  function genreDef() { return app.genreDef.apply(null, arguments); }
  function genreTag() { return app.genreTag.apply(null, arguments); }
  function normKey() { return app.normKey.apply(null, arguments); }
  function gText() { return app.gText.apply(null, arguments); }
  function nSerate() { return app.nSerate.apply(null, arguments); }
  function weekendDays() { return app.weekendDays.apply(null, arguments); }
  function weekendDay() { return app.weekendDay.apply(null, arguments); }
  function whenSeg() { return app.whenSeg.apply(null, arguments); }
  function setHeadTitle() { return app.setHeadTitle.apply(null, arguments); }
  function featuredCard() { return app.featuredCard.apply(null, arguments); }
  function trackPath() { return app.trackPath.apply(null, arguments); }
  function safeUrl() { return app.safeUrl.apply(null, arguments); }
  function keepScroll() { return app.keepScroll.apply(null, arguments); }
  function moodFilters() { return app.moodFilters.apply(null, arguments); }
  function showPressed() { return app.showPressed.apply(null, arguments); }
  function genreNone() { return app.genreNone.apply(null, arguments); }
  function openWeekendStory() { return app.openWeekendStory.apply(null, arguments); }
  function card() { return app.card.apply(null, arguments); }
  // club.js (25/12): le serate come locandine. Se manca, la grafica di prima.
  function club() { var c = window.KairosClub; return c && c.attivo() ? c : null; }
  var CAL_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01"/></svg>';
  var SECTION_ORDER = [], GENRE_ORDER = [], SHARE_SVG = "";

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
  function renderMonthView() {
    var view = $("month-view");
    view.textContent = "";
    var today = romeToday();
    var head = el("header", "top mo-head");
    head.setAttribute("data-vista", app.viewMode()); // il colore della testata (titolo.css)

    var items, feats, title, empty;
    if (app.viewMode() === "evidenza") {
      items = []; feats = allFeatured(); title = t("featViewTitle"); empty = t("featEmpty");
    } else if (app.viewMode() === "weekend") {
      items = weekendItems();
      var wdays = items.map(function (e) { return e.day; });
      feats = app.state().featured.filter(function (f) { return f && f.title && f.from && wdays.indexOf(f.from) >= 0; });
      title = t(wkNext() ? "wkNextViewTitle" : "wkViewTitle"); empty = t(wkNext() ? "wkNextEmpty" : "wkEmpty");
    } else {
      items = monthItems(); feats = monthFeatured(); title = t("monthTitle"); empty = t("monthEmpty");
    }
    // Stesso titolo della home (25/12). Il quando lo dicono i tasti e la riga sotto.
    if (app.viewMode() !== "evidenza") title = t("hdTitle");
    // La serata in evidenza è già in cima: nella lista sotto non si ripete (15/12).
    var tutte = items; // per «Condividi» di un giorno: anche la serata in evidenza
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
    var F = window.KairosFiltri && window.KairosFiltri.attivo() ? window.KairosFiltri : null;
    if (F) app.state().moFilter = F.unisci(mdefs, app.state().moFilter, all);
    // Genere scelto (anche con zero serate qui): resta, con l'etichetta e la scheda "niente".
    var gk = app.viewMode() !== "evidenza" ? genreKeyOf(app.state().moFilter) : "";
    if (gk && !mdefs.some(function (d) { return d.id === app.state().moFilter; })) mdefs.push(genreDef(gk));
    if (!mdefs.some(function (d) { return d.id === app.state().moFilter; })) app.state().moFilter = "tutti";
    var gn = gk ? all.filter(function (e) { return e.genre === gk; }).length : 0;
    // Stessi tre tasti, nello stesso punto della home: cambia solo quello che c'è sotto.
    var mseg = el("div", "seg");
    mseg.setAttribute("role", "group");
    mseg.appendChild(whenSeg(app.viewMode() === "evidenza" ? "" : app.viewMode()));
    head.appendChild(mseg);
    var h1m = el("h1", "hd-title");
    head.appendChild(h1m);
    if (gk && !F) head.appendChild(genreTag(gk, function () { app.state().moFilter = "tutti"; renderMonthView(); }));
    // La serata in evidenza che è anche nella lista si conta una volta sola.
    var fKeys = {};
    items.forEach(function (e) { eventKeys(e).forEach(function (k) { fKeys[k] = 1; }); fKeys["d:" + e.day + "|" + normKey(e.title)] = 1; });
    var extra = feats.filter(function (f) {
      return !fKeys["d:" + f.from + "|" + normKey(f.title)] && !eventKeys(f).some(function (k) { return fKeys[k]; });
    }).length;
    var tot = items.length + extra;
    var meta = tot + " " + (tot === 1 ? t("monthOne") : t("monthTeaser"));
    // Nel weekend: i giorni e le serate (es. "ven 11 · sab 12 · dom 13 · 4 serate").
    var gLine = gk ? (gn ? gText(gn === 1 ? "gOne" : "gMany", gk, gn) : gText(app.viewMode() === "weekend" ? "gNoneWk" : "gNoneMo", gk)) : "";
    if (app.viewMode() === "weekend") meta = weekendDays(today).map(function (x) { return weekendDay(x); }).join(" · ") + (gk ? " · " + gLine : tot ? " · " + nSerate(tot) : "");
    else if (gk) meta = gLine;
    if (app.viewMode() === "weekend" && wkNext()) meta = t("wkNextTitle") + " · " + meta; // di domenica
    else if (app.viewMode() !== "evidenza") meta = app.inOlbia(meta);
    var riga = el("p", "meta", meta);
    // riga.js (25/12): con le serate niente riga; resta per un genere senza serate e per «Il prossimo weekend».
    if (window.KairosRiga && app.viewMode() !== "evidenza")
      window.KairosRiga.scrivi(riga, gk && !gn ? gLine : app.viewMode() === "weekend" && wkNext() ? t("wkNextTitle") : "");
    head.appendChild(riga);
    view.appendChild(head);
    setHeadTitle(h1m, title);
    if (feats.length) {
      var fbox = el("div", "featured");
      feats.forEach(function (f) { fbox.appendChild(featuredCard(f, today)); });
      view.appendChild(fbox);
    }
    if (!items.length && !feats.length && !gk) {
      view.appendChild(el("p", "empty", empty));
      if (app.viewMode() === "weekend" && wkNext()) {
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
    var cur = mdefs.filter(function (d) { return d.id === app.state().moFilter; })[0];
    var wdList = app.viewMode() === "weekend" ? weekendDays(today) : [];
    if (wdList.indexOf(app.state().wkDay) < 0) app.state().wkDay = "";
    var onDay = function (e) { return !app.state().wkDay || e.day === app.state().wkDay; };
    if (wdList.length > 1 && all.length) {
      var tk = el("nav", "wk-days");
      tk.setAttribute("aria-label", t("wkDaysH"));
      view.appendChild(el("h2", "mood-h wk-days-h", t("wkDaysH")));
      wdList.forEach(function (day) {
        var list = all.filter(function (e) { return e.day === day && cur.test(e); });
        var on = app.state().wkDay === day, dd = new Date(day + "T12:00:00Z"), wd = "";
        try { wd = new Intl.DateTimeFormat(app.lang() === "en" ? "en-GB" : "it-IT", { weekday: "short", timeZone: "UTC" }).format(dd).replace(".", ""); } catch (err) {}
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
          app.state().wkDay = on ? "" : day;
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
      if (moodFilters(fbar, mdefs, dayAll, app.state().moFilter, function (id) { app.state().moFilter = id; renderMonthView(); })) {
        view.appendChild(fbar);
        showPressed(fbar.querySelector(".mood-genres"));
      }
    }
    // «Dove» (zone.js, 26/12): primo riquadro della riga, anche quando gli altri due non servono.
    if (app.zona && app.viewMode() !== "evidenza") {
      if (!fbar || !fbar.parentNode) {
        fbar = el("nav", "filters mo-filters");
        fbar.setAttribute("aria-label", t("filtersLabel"));
        view.appendChild(fbar);
      }
      app.zona(fbar, tutte.length, app.viewMode());
      var vuoto = view.querySelector(".empty");
      if (!fbar.firstChild) fbar.remove();
      else if (vuoto && view.querySelector(".zn-no")) vuoto.remove(); // lo dice già la riga della zona
    }
    items = dayAll.filter(cur.test);
    if (app.state().wkDay && !items.length) {
      view.appendChild(el("p", "empty", t("wkDayNone")));
      return;
    }
    if (gk && !items.length) {
      // Nel weekend l'invito al Mese, solo se nel mese ci sono serate di quel genere.
      var inMo = app.viewMode() === "weekend" ? monthItems().filter(cur.test).length : 0;
      view.appendChild(genreNone(gk, app.viewMode(), inMo ? { text: "gMoHas", label: "gSeeMo", open: function () {
        trackPath("clic/filtro-vuoto/mese");
        try { history.replaceState({ mese: 1 }, "", "#mese"); } catch (err) {}
        openMonth(false, "mese");
      } } : null, function () { app.state().moFilter = "tutti"; renderMonthView(); }));
      return;
    }
    var C = club(), wsh = null;
    if (app.viewMode() === "weekend" && all.length) {
      wsh = el("button", "day-share wk-share");
      wsh.type = "button";
      wsh.innerHTML = SHARE_SVG;
      wsh.appendChild(document.createTextNode(t("wkStory")));
      wsh.addEventListener("click", function () { trackPath("clic/storia-weekend"); openWeekendStory(all); });
      if (!C) view.appendChild(wsh); // con club.js sta in fondo: prima le serate
    }
    var groups = [];
    items.forEach(function (e) {
      var last = groups[groups.length - 1];
      if (!last || last.day !== e.day) groups.push({ day: e.day, list: [] });
      groups[groups.length - 1].list.push(e);
    });
    if (app.viewMode() === "mese" && groups.length > 1) {
      var strip = el("nav", "mo-strip");
      strip.setAttribute("aria-label", t("monthTitle"));
      groups.forEach(function (g) {
        var dd = new Date(g.day + "T12:00:00Z"), wd = "";
        try { wd = new Intl.DateTimeFormat(app.lang() === "en" ? "en-GB" : "it-IT", { weekday: "short", timeZone: "UTC" }).format(dd).replace(".", ""); } catch (err) {}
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
      var h2 = el("h2", null, long.charAt(0).toUpperCase() + long.slice(1));
      sec.appendChild(app.rigaGiorno(h2, g.day, tutte, feats, g.list.length));
      var list = el("div", "list mo-list");
      var fare = function (e) { return card(e, weekendDay(e.day)); };
      // Weekend: griglia e cartellone. Mese: solo il cartellone, un giorno sotto l'altro.
      if (C) C[app.viewMode() === "weekend" ? "giorno" : "righe"](list, g.list, fare);
      else g.list.forEach(function (e) { list.appendChild(fare(e)); });
      sec.appendChild(list);
      view.appendChild(sec);
    });
    if (C && wsh) view.appendChild(wsh);
  }

  window.KairosMese = {
    collega: function (ponte) { app = ponte; SECTION_ORDER = ponte.SECTION_ORDER; GENRE_ORDER = ponte.GENRE_ORDER; SHARE_SVG = ponte.SHARE_SVG; },
    renderMonthTeaser: renderMonthTeaser, renderMonthView: renderMonthView
  };
})();
