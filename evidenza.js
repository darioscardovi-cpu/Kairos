/* Kairos · evidenza.js (21/12): «In evidenza», la serata consigliata da Kairos o sponsorizzata dal locale (scheda grande
   in cima e nelle viste Weekend e Mese), e il richiamo per i locali nella lista.
   Pezzo staccato da app.js. Si carica prima di app.js e offre window.KairosEvidenza.
   Se non si carica, l'app funziona lo stesso: senza la scheda In evidenza.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function $(id) { return document.getElementById(id); }
  function weekendDay(d, l) { return app.weekendDay(d, l); }
  function todayWord(k) { return app.todayWord(k); }
  function posterUrl(u) { return app.posterUrl(u); }
  function safeUrl(u) { return app.safeUrl(u); }
  function shortPlace(w) { return app.shortPlace(w); }
  function storySlug(e) { return app.storySlug(e); }
  function slugify(x) { return app.slugify(x); }
  function openEvent(e) { return app.openEvent(e); }
  function trackPath(p) { return app.trackPath(p); }
  function romeToday() { return app.romeToday(); }

  // Chi l'ha scelta: Kairos («Consigliata da Kairos») o un locale che paga («Sponsorizzata»).
  // Le serate a pagamento vanno sempre segnalate: basta «Pagata» = SI nel foglio In evidenza.
  function etichetta(f) { return t(f && f.pagata ? "sponsorLabel" : "featuredLabel"); }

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

  // Evento in evidenza (consigliato da Kairos o a pagamento): scheda grande in cima, con locandina e didascalia.
  function featuredWhen(f, today) {
    var time = String(f.when || "").match(/\b(\d{1,2})[:.](\d{2})\b/);
    var label;
    if (f.from && f.from > today) label = weekendDay(f.from, true);
    else label = time && (parseInt(time[1], 10) >= 18 || parseInt(time[1], 10) < 5) ? t("tonight") : todayWord("todayW");
    return label + (time ? " · " + (time[1].length < 2 ? "0" : "") + time[1] + ":" + time[2] : (f.when ? " · " + f.when : ""));
  }

  // ---- "In evidenza": la serata consigliata o sponsorizzata. Grande, colorata con la sua
  // locandina, un solo bottone; toccandola si apre il pannello della serata. ----
  function featuredEvent(f, today) {
    var en = app.lang() === "en";
    var title = (en && f.title_en) || f.nice || f.title;
    var caption = (en && f.caption_en) || f.caption || "";
    // Per Condividi, Calendario e Prenota serve un evento "vero": giorno + ora.
    var day = f.from && f.from > today ? f.from : today;
    var hm = String(f.when || "").match(/\b(\d{1,2})[:.](\d{2})\b/);
    return {
      title: title, where: f.where, url: f.url, desc: caption, kind: "featured", featured: true, pagata: !!f.pagata, venue: f.venue, prenota: !!f.prenota, share: f.share,
      image: f.localImage || posterUrl(f.image), kairos: f.kairos || null, section: f.section, section_label: f.section_label, pasto: f.pasto, slug: f.slug,
      start: app.serataStart(day, hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : ""), // dopo mezzanotte è il giorno dopo
      times: hm ? [("0" + hm[1]).slice(-2) + ":" + hm[2]] : [], all_day: !hm, day: day
    };
  }

  function featuredCard(f, today) {
    var ev = featuredEvent(f, today);
    var art = el("article", "hx");
    if (storySlug(ev)) art.setAttribute("data-slug", storySlug(ev)); // per i link condivisi (?evento=)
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
    bd.appendChild(el("span", "hx-badge", "★ " + etichetta(f)));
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
    // club.js (25/12): la locandina a tutta larghezza. Se manca, la scheda di prima.
    var C = window.KairosClub;
    if (C && C.attivo()) {
      art.classList.add("k-hx");
      art.insertBefore(C.copertina(ev, safeUrl(ev.image) || pic, "", 50), art.firstChild);
    }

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

  function renderFeatured() {
    var box = $("featured");
    box.textContent = "";
    var today = romeToday();
    var items = app.state().featured.filter(function (f) {
      return f && f.title && (!f.from || f.from <= today) && (!f.to || f.to >= today);
    });
    // Nessun evento pagato: al suo posto, piccolo, il richiamo per i locali.
    if (!items.length) {
      box.hidden = true;
      app.state().promoInList = true;
      return;
    }
    app.state().promoInList = false;
    box.hidden = false;
    box.classList.toggle("many", items.length > 1);
    items.forEach(function (f) { box.appendChild(featuredCard(f, today)); });
  }

  window.KairosEvidenza = {
    collega: function (ponte) { app = ponte; },
    etichetta: etichetta, promoSlot: promoSlot, featuredCard: featuredCard, featuredEvent: featuredEvent, renderFeatured: renderFeatured
  };
})();
