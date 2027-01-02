/* Kairos · pannello.js (21/12): il pannello della serata (si apre toccando una scheda):
   quando, dove, Prenota e «Ci andiamo?», mappa, locandina, Condividi, Calendario, ♡.
   Pezzo staccato da app.js. Si carica prima di app.js e offre window.KairosPannello.
   Se non si carica, la lista si vede lo stesso ma le schede non si aprono.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function addToCalendar() { return app.addToCalendar.apply(null, arguments); }
  function el() { return app.el.apply(null, arguments); }
  function isKairos() { return app.isKairos.apply(null, arguments); }
  function mapsUrl() { return app.mapsUrl.apply(null, arguments); }
  function modMappe() { return app.modMappe.apply(null, arguments); }
  function openStory() { return app.openStory.apply(null, arguments); }
  function renderMine() { return app.renderMine.apply(null, arguments); }
  function romeToday() { return app.romeToday.apply(null, arguments); }
  function safeUrl() { return app.safeUrl.apply(null, arguments); }
  function shareEvent() { return app.shareEvent.apply(null, arguments); }
  function shortPlace() { return app.shortPlace.apply(null, arguments); }
  function slugify() { return app.slugify.apply(null, arguments); }
  function storySlug() { return app.storySlug.apply(null, arguments); }
  function t() { return app.t.apply(null, arguments); }
  function tagsRow() { return app.tagsRow.apply(null, arguments); }
  function todayWord() { return app.todayWord.apply(null, arguments); }
  function trackClick() { return app.trackClick.apply(null, arguments); }
  function trackPath() { return app.trackPath.apply(null, arguments); }
  function weekendDay() { return app.weekendDay.apply(null, arguments); }
  // club.js (25/12): le serate come locandine. Se manca, la grafica di prima.
  function club() { var c = window.KairosClub; return c && c.attivo() ? c : null; }
  var SHARE_SVG = "", CLOCK_SVG = "", PIN_SVG = "";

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
    var ph = null, C = club(), cop = null;
    if (C) {
      // La copertina in alto (club.js). Quella del locale si tocca e si vede intera.
      cop = C.copertina(e, pic, "", 44);
      sheet.classList.add("k-sheet");
      if (cop.classList.contains("vera")) {
        cop.setAttribute("role", "button");
        cop.setAttribute("tabindex", "0");
        cop.setAttribute("aria-label", t("poster") + ": " + e.title);
        var intera = function () { if (cop.classList.contains("vera")) posterFull(pic, e.title); };
        cop.addEventListener("click", intera);
        cop.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); intera(); } });
      }
      sheet.appendChild(cop);
    } else if (pic) {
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
    if (e.featured) tr.insertBefore(el("span", "tag hx-tag", "★ " + t(e.pagata ? "sponsorLabel" : "featuredLabel")), tr.firstChild);
    bd.appendChild(tr);
    bd.appendChild(el("h2", "ev-title", e.title));

    // Quando e dove
    var info = el("div", "ev-info");
    // Nel pannello il giorno per intero: "Sabato 5 dicembre" (oggi: "Oggi").
    var whenTxt = todayWord("todayW");
    if (e.day && e.day !== romeToday()) { whenTxt = weekendDay(e.day, true); whenTxt = whenTxt.charAt(0).toUpperCase() + whenTxt.slice(1); }
    else if (dayLabel) whenTxt = dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
    if (e.times && e.times.length) whenTxt += " · " + e.times.join(" · ");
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
    var vestito = dress(e);
    if (vestito) {
      var r3 = el("div", "ev-row"), i3 = el("span", "ev-row-i"), dt = el("span", "ev-where");
      i3.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3l4 3 4-3 5 4-2.5 4L17 10v11H7V10l-1.5 1L3 7z"/></svg>';
      dt.appendChild(el("b", null, vestito)); dt.appendChild(el("small", null, "Dress code"));
      r3.appendChild(i3); r3.appendChild(dt); info.appendChild(r3);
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
    modMappe().then(function (mm) {
      var x = mm.mappaDi(e);
      if (!x || !mapSlot.parentNode) return;
      var nodi = mm.mapBox(x, function () {
        nodi.forEach(function (n) { n.remove(); });
        if (goRow) goRow.style.display = "";
      });
      nodi.forEach(function (n) { mapSlot.parentNode.insertBefore(n, mapSlot); });
      if (goRow) goRow.style.display = "none";
    }).catch(function () {});

    // Prima quando, dove e il tasto; poi la locandina (prima occupava metà schermo sopra a tutto).
    if (cop && !cop.classList.contains("vera")) {
      // copertina di Kairos: niente avviso "è tua?"
    } else if (ph && isKairos(e)) {
      bd.appendChild(ph); // locandina di Kairos: niente avviso "è tua?"
    } else if (ph || cop) {
      if (ph) bd.appendChild(ph);
      // Chi ha i diritti sulla locandina può chiederne la rimozione (si toglie con Locandina = NO nel foglio).
      var phNote = el("p", "ev-ph-note", t("posterBy"));
      var phMail = el("a", null, t("posterWrite"));
      phMail.href = "mailto:info@kairosolbia.it?subject=" + encodeURIComponent((app.lang() === "en" ? "Poster removal: " : "Rimozione locandina: ") + (e.title || ""));
      phNote.appendChild(phMail);
      bd.appendChild(phNote);
      (ph || cop).querySelector("img:not(.ev-ph-bg)").addEventListener("error", function () { phNote.remove(); });
    }

    var desc = cleanDesc(e.desc);
    if (desc && app.lang() === "en" && !e.desc_en) {
      // In inglese il testo del locale è in italiano: si apre solo se serve.
      var det = el("details", "ev-orig");
      det.appendChild(el("summary", null, t("origText")));
      det.appendChild(el("p", "ev-desc", desc));
      bd.appendChild(det);
    } else if (app.lang() === "en" && e.desc_en) {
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
      // Un solo "Condividi": prima il link per gli amici (WhatsApp ne fa una scheda), sotto l'immagine per la storia.
      icons.appendChild(evIconBtn(SHARE_SVG, t("share"), function () {
        openStory(e, { title: t("share"), amici: function () { shareEvent(e); } });
      }));
      icons.appendChild(evIconBtn(app.CAL_SVG(), t("calendar"), function () { addToCalendar(e); }));
      // ♡ Salva: la serata va in "Le mie serate", in cima alla home (solo su questo telefono).
      if (app.Salvate()) {
        var S = app.Salvate();
        var saveBtn = evIconBtn(S.isSaved(e) ? S.HEART_ON : S.HEART_SVG, t(S.isSaved(e) ? "saved" : "save"), function () {
          var on = S.toggleSaved(e);
          saveBtn.querySelector(".ev-ic-i").innerHTML = on ? S.HEART_ON : S.HEART_SVG;
          saveBtn.lastChild.textContent = t(on ? "saved" : "save");
          saveBtn.setAttribute("aria-pressed", on ? "true" : "false");
          trackPath("clic/salva/" + (on ? "si/" : "no/") + slugify(e.title || ""));
          renderMine();
          S.promemoriaDopoCuore(e, on, rem);
        });
        saveBtn.setAttribute("aria-pressed", S.isSaved(e) ? "true" : "false");
        icons.appendChild(saveBtn);
      }
      // Con club.js Condividi, Calendario e ♡ stanno subito sotto il tasto, prima della mappa.
      if (C) bd.insertBefore(icons, mapSlot); else bd.appendChild(icons);
      // Promemoria (15/12): al primo ♡ chiede se mandare una notifica 2 ore prima.
      var rem = el("div", "ev-rem"); rem.hidden = true; rem.setAttribute("aria-live", "polite");
      if (C) bd.insertBefore(rem, mapSlot); else bd.appendChild(rem);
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

  // Il dress code è la prima riga della descrizione («Dress code: elegante.», eventi_mandati.py): va in una riga sua.
  // Un evento in evidenza ha la didascalia di Kairos: si cerca nello stesso evento dell'elenco.
  var DRESS = /^Dress code: ([^\n]{2,40})\.(\n|$)/;
  function dress(e) {
    var m = DRESS.exec(String(e.desc || "")), d = !m && e.featured && e.slug && app.state && (app.state() || {}).data;
    if (d) [].concat(d.events || [], d.month || [], d.weekend || []).some(function (x) { return x && x.slug === e.slug && (m = DRESS.exec(String(x.desc || ""))); });
    return m ? m[1] : "";
  }
  function cleanDesc(text) {
    var d = String(text || "").replace(DRESS, "").replace(/\s+/g, " ").trim();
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

  window.KairosPannello = {
    collega: function (ponte) { app = ponte; SHARE_SVG = ponte.SHARE_SVG; CLOCK_SVG = ponte.CLOCK_SVG; PIN_SVG = ponte.PIN_SVG; },
    openEvent: openEvent, closeEvent: closeEvent, cleanDesc: cleanDesc, dress: dress, posterFull: posterFull, aperto: function () { return !!evOpen; }
  };
})();
