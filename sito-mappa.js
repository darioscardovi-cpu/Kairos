/* Kairos · sito-mappa.js (27/12): la pagina «Mappa» del sito per computer. Elenco a sinistra, mappa a destra.
   Strade, posizioni dei locali e segnaposto sono quelli dell'app (mappa.js, KairosMappa.foglio): nessun servizio esterno.
   La posizione si chiede solo con «Vicino a me», resta in memoria finché la pagina è aperta e non va da nessuna parte.
   Pacchetto a parte: se questo file o mappa.js mancano, nel menu non c'è «Mappa» e il resto del sito va lo stesso. */
(function () {
  "use strict";
  const K = window.KairosSito;
  if (!K || !K.viste || !window.KairosMappa || !window.KairosMappa.foglio || !window.Path2D) return;
  const h = K.h, T = K.T, $ = K.$;
  let F = null, quando = "oggi", io = null, scelto = "", v = null, posti = [], cv = null, strato = null, fotogramma = 0, corsa = 0, detto = null, toccata = false;
  const GIORNI = [["oggi", "Oggi", "Today"], ["domani", "Domani", "Tomorrow"], ["weekend", "Weekend", "Weekend"], ["tutti", "Tutti", "All"]];

  function delGiorno() {
    const A = window.KairosApp, o = A.romeToday(), d = A.addDays(o, 1), w = A.addDays(o, 7);
    return K.prossime().filter(x => quando === "tutti" || (quando === "oggi" ? x.g === o : quando === "domani" ? x.g === d
      : [5, 6, 0].includes(new Date(x.g + "T12:00:00Z").getUTCDay()) && x.g < w));
  }

  // ---- La mappa ----
  function ridisegna() {
    if (fotogramma) return;
    fotogramma = requestAnimationFrame(() => {
      fotogramma = 0;
      if (!F || !v || !cv || !cv.isConnected || !cv.clientWidth) return;
      F.limita(v);
      F.dipingi(cv, v);
      F.segni(strato, v, cv.clientWidth, cv.clientHeight, posti, tocca, scelto);
    });
  }
  function vola(w) {
    cancelAnimationFrame(corsa);
    F.limita(w);
    if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) { v = w; ridisegna(); return; }
    const a = { ...v };
    let da = 0;
    (function passo(ora) {
      if (ora && !da) da = ora;
      const k = da ? Math.min(1, (ora - da) / 380) : 0, e = 1 - Math.pow(1 - k, 3);
      v = { s: a.s * Math.pow(w.s / a.s, e), x: a.x + (w.x - a.x) * e, y: a.y + (w.y - a.y) * e };
      ridisegna();
      if (k < 1) corsa = requestAnimationFrame(passo);
    })(0);
  }
  // Chi ha dato la posizione vede sé e i posti più vicini; altrimenti il gruppo di locali più fitto.
  function inquadra() {
    const l = io ? [io].concat(posti.slice().sort((a, b) => F.metri(a) - F.metri(b)).slice(0, 5)) : F.centro(posti);
    return F.inquadra(l, cv.clientWidth, cv.clientHeight, 110, l.length > 1 ? .7 : .22);
  }
  function zoom(k, x, y) {
    const dx = x == null ? 0 : x - cv.clientWidth / 2, dy = y == null ? 0 : y - cv.clientHeight / 2, w = F.limita({ x: v.x, y: v.y, s: v.s * k });
    return { x: v.x + dx / v.s - dx / w.s, y: v.y + dy / v.s - dy / w.s, s: w.s };
  }
  function tocca(r) {
    toccata = true;
    if (r.p.length > 1 && v.s < 1.7) { const i = F.inquadra(r.p, cv.clientWidth, cv.clientHeight, 110, 1.8); i.s = Math.max(i.s, v.s * 1.6); vola(i); return; }
    accendi(r.p[0].k);
    const c = $('#sm-l a[data-k="' + r.p[0].k + '"]'), box = $("#sm-l");
    if (c) box.scrollTo({ top: c.offsetTop - 12, behavior: "smooth" });
    const b = strato.querySelector(".mp-pin.su"); // il segnaposto si è ridisegnato: chi usa la tastiera resta lì
    if (b && document.activeElement === document.body) b.focus({ preventScroll: true });
  }
  function accendi(k) {
    if (k === scelto) return;
    scelto = k;
    document.querySelectorAll("#sm-l a").forEach(a => a.classList.toggle("acc", !!k && a.dataset.k === k));
    ridisegna();
  }
  // Dall'elenco: se il posto è fuori dalla vista, la mappa ci va.
  function guarda(k) {
    accendi(k);
    const p = posti.find(q => q.k === k);
    if (!p || !v || !cv) return;
    const x = (p.x - v.x) * v.s + cv.clientWidth / 2, y = (p.y - v.y) * v.s + cv.clientHeight / 2;
    if (x < 40 || y < 60 || x > cv.clientWidth - 40 || y > cv.clientHeight - 30) vola({ x: p.x, y: p.y, s: v.s });
  }
  function gesti() {
    let giu = null, mosso = 0;
    const qui = ev => { const r = cv.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; };
    cv.addEventListener("pointerdown", ev => { if (ev.button) return; cancelAnimationFrame(corsa); try { cv.setPointerCapture(ev.pointerId); } catch (err) {} giu = [ev.clientX, ev.clientY]; mosso = 0; });
    cv.addEventListener("pointermove", ev => {
      if (!giu || !v) return;
      const dx = ev.clientX - giu[0], dy = ev.clientY - giu[1];
      mosso += Math.abs(dx) + Math.abs(dy); giu = [ev.clientX, ev.clientY];
      v = { x: v.x - dx / v.s, y: v.y - dy / v.s, s: v.s }; toccata = true; cv.classList.add("tira"); ridisegna();
    });
    const su = () => { if (giu && mosso < 6) accendi(""); giu = null; cv.classList.remove("tira"); };
    cv.addEventListener("pointerup", su); cv.addEventListener("pointercancel", su);
    cv.addEventListener("dblclick", ev => { if (v) { toccata = true; vola(zoom(2, ...qui(ev))); } });
    cv.addEventListener("wheel", ev => { ev.preventDefault(); if (!v) return; cancelAnimationFrame(corsa); toccata = true; v = zoom(Math.pow(ev.ctrlKey ? 1.01 : 1.0018, -ev.deltaY), ...qui(ev)); ridisegna(); }, { passive: false });
    cv.addEventListener("keydown", ev => {
      const m = { ArrowLeft: [-90, 0], ArrowRight: [90, 0], ArrowUp: [0, -90], ArrowDown: [0, 90] }[ev.key];
      if (!v || ev.metaKey || ev.ctrlKey || ev.altKey || !(m || ev.key === "+" || ev.key === "-")) return;
      ev.preventDefault(); toccata = true;
      vola(m ? { x: v.x + m[0] / v.s, y: v.y + m[1] / v.s, s: v.s } : zoom(ev.key === "+" ? 1.6 : 1 / 1.6));
    });
  }

  // ---- L'elenco ----
  // Gli eventi in corso adesso, con la regola dell'app (orario di inizio e di fine veri). Ogni mezzo minuto si riguarda.
  let vivi = "";
  function inCorso() { const A = window.KairosApp; return delGiorno().filter(x => A.isLive(x.e)).map(x => x.e.title + x.g).join("|"); }
  setInterval(() => { if (F && cv && cv.isConnected && !finestra && !document.hidden && inCorso() !== vivi) { elenco(); ridisegna(); } }, 30000);
  function elenco() {
    const box = $("#sm-l"), A = window.KairosApp;
    if (!box || !F) return;
    let l = delGiorno();
    // Oggi non c'è niente sulla mappa: si parte da tutti i prossimi eventi, non da una mappa vuota.
    if (!l.length && quando === "oggi" && !elenco.scelta) { quando = "tutti"; l = delGiorno(); }
    posti = F.posti(l);
    vivi = inCorso();
    const righe = [], senza = posti.senza;
    const tempo = x => x.g + (x.e.start || "");
    // Lo stesso evento in più giorni è una riga sola: la prima data, e quante altre ce ne sono.
    posti.forEach(p => {
      const gia = {};
      p.l.slice().sort((a, b) => tempo(a).localeCompare(tempo(b))).forEach(x => {
        const k = String(x.e.title).toLowerCase();
        if (gia[k]) gia[k].altre++; else righe.push(gia[k] = { p, x, altre: 0, m: io ? F.metri(p) : 0 });
      });
    });
    righe.sort((a, b) => a.m - b.m || tempo(a.x).localeCompare(tempo(b.x)));
    document.querySelectorAll("#sm-g button").forEach(b => { const on = b.dataset.g === quando; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
    box.replaceChildren(...righe.map(r => {
      const e = r.x.e, ora = !e.all_day && e.times && e.times[0], g = r.x.g === A.romeToday() ? T("Oggi", "Today") : K.maiuscola(K.data(r.x.g, { weekday: "short", day: "numeric", month: "short" }));
      return h("a.sm-c" + (r.p.k === scelto ? ".acc" : ""), { href: K.indirizzo(e), "data-k": r.p.k, onmouseenter: () => accendi(r.p.k), onfocus: () => guarda(r.p.k), onclick: ev => apri(ev, e) },
        K.copertina(e), h("div.i", null, h("div.q", null, A.isLive(e) ? h("em", null, T("In corso", "On now") + (ora ? T(", dalle ", ", since ") + ora : "")) : g + (ora ? ", " + ora : ""), (r.altre ? " · " + (r.altre === 1 ? T("un'altra data", "1 more date") : r.altre + T(" altre date", " more dates")) : "")), h("h3", null, e.title), h("div.p", null, r.p.n + (io ? " · " + F.distanza(r.m) : ""))));
    }), ...(righe.length ? [] : [h("p.sm-v", null, quando === "oggi" ? T("Oggi non c'è niente sulla mappa. Prova domani o il weekend.", "Nothing on the map today. Try tomorrow or the weekend.") : T("Non c'è ancora niente sulla mappa per questi giorni.", "Nothing on the map for these days yet."))]),
    ...(senza ? [h("p.sm-v", null, T(K.nSerate(senza) + " senza un punto preciso: " + (senza === 1 ? "lo trovi" : "li trovi") + " nel ", K.nSerate(senza) + " without an exact spot: see "), h("a.lk", { href: "./#mese" }, T("mese", "the month")), ".")] : []));
  }
  // ---- L'evento in una finestra sopra la mappa: chiusa, si è ancora lì, con lo stesso punto e lo stesso elenco ----
  // Dentro ci sono gli stessi pezzi e gli stessi tasti della pagina dell'evento. Prenota e «Ci andiamo?» si aprono sopra.
  const SOPRA = ".bk-overlay, .story-back, .poster-full, .ev-back.on, dialog[open]";
  let finestra = null, dietro = "";
  function apri(ev, e) {
    K.conta("clic/mappa/serata");
    if (ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return; // in una scheda nuova: la pagina intera
    const pezzo = K.paginaSerata(e).flat(3).find(n => n && n.classList && n.classList.contains("e"));
    if (!pezzo) return;
    ev.preventDefault();
    chiudi();
    dietro = ev.currentTarget.getAttribute("href");
    const x = h("button.ch", { type: "button", "aria-label": T("Chiudi e torna alla mappa", "Close and go back to the map"), onclick: esci }, "×");
    finestra = h("div.kz.mf", { onclick: v => { if (v.target === finestra) esci(); } }, h("div.mf-b", { role: "dialog", "aria-modal": "true", "aria-label": e.title }, x, h("div.mf-s", { tabindex: "-1" }, pezzo)));
    finestra.addEventListener("wheel", v => { if (v.target === finestra) v.preventDefault(); }, { passive: false });
    document.body.append(finestra);
    x.focus({ preventScroll: true });
    try { history.pushState({ finestra: 1, y: window.pageYOffset }, ""); } catch (err) {} // «indietro» del browser chiude la finestra
  }
  function chiudi() {
    if (!finestra) return;
    finestra.remove(); finestra = null;
    const c = [...document.querySelectorAll("#sm-l a")].find(a => a.getAttribute("href") === dietro);
    if (c) c.focus({ preventScroll: true });
  }
  function esci() { if (history.state && history.state.finestra) history.back(); else chiudi(); }
  addEventListener("popstate", chiudi);
  document.addEventListener("keydown", ev => {
    if (!finestra || document.querySelector(SOPRA)) return;
    if (ev.key === "Escape") { ev.preventDefault(); esci(); return; }
    if (ev.key !== "Tab") return;
    const l = [...finestra.querySelectorAll("a[href], button, summary, input")].filter(n => n.offsetParent), i = l.indexOf(document.activeElement);
    if (i < 0 || (ev.shiftKey ? i === 0 : i === l.length - 1)) { ev.preventDefault(); l[ev.shiftKey ? l.length - 1 : 0].focus(); }
  }, true); // prima degli altri: Esc su Prenota chiude solo Prenota
  function scrivi(it, en) { detto = [it, en]; const m = $("#sm-m"); if (m) m.textContent = T(it, en); } // le due lingue: chi cambia lingua lo ritrova tradotto
  function vicino(ev) {
    const b = ev.currentTarget;
    K.conta("clic/mappa/vicino");
    if (!navigator.geolocation) { scrivi("Questo browser non dà la posizione.", "This browser can't share your location."); return; }
    b.disabled = true; scrivi("Ti cerco…", "Finding you…");
    const fine = () => { document.querySelectorAll("#sm-me").forEach(x => { x.disabled = false; }); };
    navigator.geolocation.getCurrentPosition(g => {
      fine();
      const p = F.punto(g.coords.latitude, g.coords.longitude);
      F.io(p);
      if (F.metri({ x: 0, y: 0 }) > 60000) { io = null; F.io(null); scrivi("Sei lontano da Olbia: vedi tutti gli eventi della zona.", "You're far from Olbia: here are all the events in the area."); }
      else { io = p; scrivi("Prima i più vicini a te.", "Closest to you first."); }
      scelto = ""; elenco(); vola(inquadra());
      const l = $("#sm-l"); if (l) l.scrollTop = 0;
    }, e => {
      fine();
      if (e && e.code === 1) scrivi("Il browser non ha il permesso. Attivalo dall'icona accanto all'indirizzo.", "Your browser doesn't have permission. Turn it on from the icon next to the address."); else scrivi("Non riesco a trovare la tua posizione. Riprova.", "We can't find your location. Try again.");
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }

  K.viste.mappa = function () {
    const tasto = (x, nome, k) => h("button", { type: "button", "aria-label": nome, onclick: () => { if (v) { toccata = true; vola(zoom(k)); } } }, x);
    const lista = h("div.sm-l", { id: "sm-l" }, h("p.sm-v", null, T("Carico la mappa…", "Loading the map…"))), su = $("#sm-l") ? $("#sm-l").scrollTop : 0;
    cv = h("canvas", { tabindex: "0", role: "img", "aria-label": T("Mappa degli eventi. Frecce per spostarti, più e meno per lo zoom.", "Map of events. Arrow keys to move, plus and minus to zoom.") });
    strato = h("div.mp-strato");
    const io2 = [K.testata("su.sf", "mappa"), h("section.mq", null,
      h("div.sm-s", null, h("h1.n", null, T("Attorno a te", "Around you")),
        h("div.fi", { id: "sm-g", role: "group", "aria-label": T("Quando", "When") }, GIORNI.map(([g, it, en]) => h("button", { type: "button", "data-g": g, "aria-pressed": "false", onclick: () => { quando = g; elenco.scelta = true; scelto = ""; elenco(); if (F) vola(inquadra()); lista.scrollTop = 0; } }, T(it, en)))),
        h("div.sm-r", null, h("button.bt", { type: "button", id: "sm-me", onclick: vicino, disabled: !F }, T("Vicino a me", "Near me")), h("p", { id: "sm-m", role: "status" }, detto && T(...detto))), lista),
      h("div.sm-m", null, cv, strato, h("div.sm-z", null, tasto("+", T("Ingrandisci", "Zoom in"), 1.8), tasto("−", T("Rimpicciolisci", "Zoom out"), 1 / 1.8)),
        h("small", null, "© ", h("a", { href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener" }, "OpenStreetMap"))))];
    gesti();
    const mia = cv;
    window.KairosMappa.foglio({ ...window.KairosApp, nSerate: K.nSerate, el: (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; } }).then(f => {
      if (cv !== mia) return;
      F = f; F.io(io);
      if ($("#sm-me")) $("#sm-me").disabled = false;
      const n = posti.length;
      elenco(); lista.scrollTop = su;
      if (!v || (!toccata && n !== posti.length)) v = inquadra(); // chi ha già spostato la mappa la ritrova dov'era
      ridisegna(); F.palazzi(ridisegna);
    }).catch(() => { if (cv === mia) lista.replaceChildren(h("p.sm-v", null, T("La mappa non si carica. Controlla la connessione e riprova.", "The map won't load. Check your connection and try again."))); });
    return io2;
  };
  addEventListener("resize", ridisegna);
})();
