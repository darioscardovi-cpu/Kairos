/* Kairos · weekend.js (21/12): il richiamo «Questo weekend» in home e il riquadro
   «Natale a Olbia». Pezzo staccato da app.js. Si carica prima di app.js e offre
   window.KairosWeekend. Se non si carica, l'app funziona lo stesso: senza i due riquadri
   (il Weekend resta raggiungibile dal pulsante in alto).
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function $(id) { return document.getElementById(id); }
  function weekendDay(d, l) { return app.weekendDay(d, l); }
  function weekendItems() { return app.weekendItems(); }
  function wkNext() { return app.wkNext(); }
  function openMonth(p, m) { return app.openMonth(p, m); }
  function openEvent(e, l) { return app.openEvent(e, l); }
  function mapsUrl(w) { return app.mapsUrl(w); }
  function safeUrl(u) { return app.safeUrl(u); }
  function slugify(x) { return app.slugify(x); }
  function trackPath(p) { return app.trackPath(p); }
  function romeToday() { return app.romeToday(); }
  var PIN_SVG = null; // dato dall'app con collega()

  var TREE_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l5 7h-3l4 6H6l4-6H7z"/><path d="M12 15v6"/><path d="M9 21h6"/></svg>';
  var CHEVRON_SVG = '<svg class="wk-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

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
    var n = app.state().natale;
    var today = romeToday();
    var show = !!(n && n.luoghi && (!n.dal || n.dal <= today) && (!n.al || n.al >= today));
    box.hidden = !show;
    if (!show) return;
    var en = app.lang() === "en";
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

  window.KairosWeekend = {
    collega: function (ponte) { app = ponte; PIN_SVG = ponte.PIN_SVG; },
    renderWeekend: renderWeekend, renderNatale: renderNatale
  };
})();
