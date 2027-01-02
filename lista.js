/* Kairos · lista.js (21/12): la lista delle serate della Home. Le schede (piccole e
   grandi), le etichette (categoria, genere, «Con cena»), le serate di oggi in ordine di
   momento, poi i giorni dopo fino a domenica e «Tutto il mese».
   Pezzo staccato da app.js. Si carica prima di app.js e offre window.KairosLista.
   Se non si carica, app.js mostra le serate in una lista semplice.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function el() { return app.el.apply(null, arguments); }
  function safeUrl() { return app.safeUrl.apply(null, arguments); }
  function t() { return app.t.apply(null, arguments); }
  function fadeIn() { return app.fadeIn.apply(null, arguments); }
  function todayWord() { return app.todayWord.apply(null, arguments); }
  function openEvent() { return app.openEvent.apply(null, arguments); }
  function shortPlace() { return app.shortPlace.apply(null, arguments); }
  function isLive() { return app.isLive.apply(null, arguments); }
  function romeToday() { return app.romeToday.apply(null, arguments); }
  function storySlug() { return app.storySlug.apply(null, arguments); }
  function sectionLabel() { return app.sectionLabel.apply(null, arguments); }
  function genreOk() { return app.genreOk.apply(null, arguments); }
  function genreLabel() { return app.genreLabel.apply(null, arguments); }
  function genreIcon() { return app.genreIcon.apply(null, arguments); }
  function pastoLabel() { return app.pastoLabel.apply(null, arguments); }
  function genreKeyOf() { return app.genreKeyOf.apply(null, arguments); }
  function weekendItems() { return app.weekendItems.apply(null, arguments); }
  function genreNone() { return app.genreNone.apply(null, arguments); }
  function trackPath() { return app.trackPath.apply(null, arguments); }
  function openMonth() { return app.openMonth.apply(null, arguments); }
  function render() { return app.render.apply(null, arguments); }
  function morningWait() { return app.morningWait.apply(null, arguments); }
  function featuredTodayKeys() { return app.featuredTodayKeys.apply(null, arguments); }
  function eventKeys() { return app.eventKeys.apply(null, arguments); }
  function cinemaBox() { return app.cinemaBox.apply(null, arguments); }
  function promoSlot() { return app.promoSlot.apply(null, arguments); }
  function openDayStory() { return app.openDayStory.apply(null, arguments); }
  function focusShared() { return app.focusShared.apply(null, arguments); }
  function addDays() { return app.addDays.apply(null, arguments); }
  function dedupe() { return app.dedupe.apply(null, arguments); }
  function announcedOn() { return app.announcedOn.apply(null, arguments); }
  function weekendDay() { return app.weekendDay.apply(null, arguments); }
  function isNight() { return app.isNight.apply(null, arguments); }
  // club.js (25/12): le serate come locandine. Se manca, la grafica di prima.
  function club() { var c = window.KairosClub; return c && c.attivo() ? c : null; }
  var SHARE_SVG = "";
  var state = {};

  // ---- Scheda della serata nella lista: compatta, si tocca tutta e apre il pannello ----
  function card(e, dayLabel, hero) {
    var article = el("article", "card ev" + (dayLabel ? " wk-card" : "") + (hero ? " hero" : ""));
    var pic = safeUrl(e.image), C = club();
    if (C) {
      article.classList.remove("hero");
      article.appendChild(C.copertina(e, pic, genreOk(e.genre) ? genreLabel(e.genre) : sectionLabel(e)));
    } else if (pic && hero) {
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
    // Il luogo sta in uno <span> suo: nella lista ha il colore del momento (club.css, 26/12).
    var luogo = shortPlace(e.where), ore = "";
    // Senza orario si vede solo il luogo: niente «orario da confermare» (Dario, 26/12).
    if ((pic || C) && e.times && e.times.length) ore = e.times.join(" · ") + (luogo ? " · " : "");
    if (ore || luogo) {
      var dove = el("p", "where", ore);
      if (luogo) dove.appendChild(el("span", "k-dove", luogo));
      // Con «Vicino a me» (zone.js, 26/12) si legge anche quanto è lontano.
      var V = app.vicino && app.vicino(), km = V ? V(e) : "";
      if (km) dove.appendChild(document.createTextNode("\u00a0·\u00a0" + km.replace(" ", "\u00a0")));
      body.appendChild(dove);
    }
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
    if (C) {
      C.vesti(article, e);
      var S = app.Salvate();
      if (S && e.start && e.kind !== "demo") C.cuore(article, e, S, { salva: t("save") }, function (on) {
        trackPath("clic/salva/" + (on ? "si/" : "no/") + app.slugify(e.title || ""));
        // «Le mie serate» compare sopra la lista: la scheda toccata resta ferma sotto il dito.
        var y0 = article.getBoundingClientRect().top;
        app.renderMine();
        var salto = article.getBoundingClientRect().top - y0;
        if (Math.abs(salto) > 0.5) window.scrollBy(0, salto);
        // Promemoria come nel pannello, ma senza domande: solo se sono già accesi (o per toglierli).
        var si = false;
        try { si = localStorage.getItem("kairos-promemoria") === "si"; } catch (err) {}
        if (!on || si) S.promemoriaDopoCuore(e, on, el("div"));
      });
    }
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
      var items = app.inZona(dedupe(announcedOn(day))).filter(function (e) { return e.section !== "cinema" && test(e); });
      if (!items.length) return;
      var sec = el("section", "next-day");
      var head = el("h2", "next-head");
      var long = weekendDay(day, true);
      long = long.charAt(0).toUpperCase() + long.slice(1);
      if (idx === 0 && !isNight()) head.appendChild(el("b", null, t("tomorrow") + " · "));
      head.appendChild(document.createTextNode(long));
      var conto = el("small", null, items.length + " " + (items.length === 1 ? t("wkNight") : t("wkNights")));
      sec.appendChild(head);
      // «Condividi» quel giorno (giorno.js): riga sotto il titolo, con il conto. Senza, il conto resta nel titolo.
      var riga = app.rigaCondividi(conto, day, app.inZona(dedupe(announcedOn(day))), state.featured);
      if (riga) sec.appendChild(riga); else head.appendChild(conto);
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

  // Le serate di oggi nella lista (#list). current è il filtro scelto, events le serate visibili.
  function renderLista(events, current) {
    var list = document.getElementById("list");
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
      focusShared();
      return;
    }
    if (!shown.length) {
      // Con una serata in evidenza stasera non si scrive che non c'è niente: è lì sopra.
      // Con una zona scelta lo dice già «Dove» (zone.js), sopra la lista.
      if (!document.querySelector("#filters + .zn-no") && (!Object.keys(featuredTodayKeys()).length || current.id !== "tutti")) list.appendChild(el("p", "empty", morningWait() ? t("emptyWait")
        : state.data && state.data.events.length ? t("emptyEnded") : t("emptyNone")));
      appendNextDays(list, current);
      focusShared(); // il link di una serata dei prossimi giorni si apre anche se oggi non c'è niente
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
      // Con «Vicino a me» comanda la distanza, non il momento della giornata.
      var qui = !!(app.vicino && app.vicino());
      if (!qui) serate = serate.map(function (e, i) { return [e, i]; })
        .sort(function (a, b) { return pos(a[0]) - pos(b[0]) || a[1] - b[1]; })
        .map(function (x) { return x[0]; });
      var heroes = {}, conGrande = {};
      serate.forEach(function (e, i) {
        if (!conGrande[pos(e)] && e.kind !== "demo" && safeUrl(e.image)) { conGrande[pos(e)] = 1; heroes[i] = 1; }
      });
      var C = club();
      if (C && serate.length) {
        var oggi = weekendDay(romeToday(), true);
        list.appendChild(el("h2", "k-oggi", oggi.charAt(0).toUpperCase() + oggi.slice(1)));
        C.giorno(list, serate, function (e) { return card(e, null); }, qui);
        if (state.promoInList && serate.length >= 6) list.appendChild(promoSlot());
      } else serate.forEach(function (e, i) {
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

  window.KairosLista = {
    collega: function (ponte) { app = ponte; SHARE_SVG = ponte.SHARE_SVG; state = ponte.state(); },
    renderLista: renderLista,
    card: card,
    tagsRow: tagsRow
  };
})();
