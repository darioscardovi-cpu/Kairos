/* Kairos · barra.js (26/12): la barra in basso con tre tasti, Serate, Cerca e Le mie serate, e le due pagine nuove.
   Cerca: serate, locali e generi scritti a parole, tra quelle già sul telefono (niente di quello che scrivi parte da qui).
   Le mie serate: prenotazioni e «Ci andiamo?» fatti da questo telefono, più le serate salvate con ♡.
   Pacchetto a parte: si carica prima di app.js e offre window.KairosBarra. Se manca questo file o barra.css,
   l'app funziona come prima, con «Le mie serate» e i link alle prenotazioni in Home. */
(function () {
  "use strict";
  var app = null, barra = null, pagina = null, aperta = "", daDove = null, fermo = null, dopo = null, testo = "", campo = null, esito = null, cambi = 0;
  var NOMI = ["cerca", "mie"];
  function M() { return window.KairosMappa || null; } // la mappa in Cerca (mappa.js): se manca, niente mappa
  function linea(d, n, w) { // w: quanto è largo il disegno, se non è quadrato
    return '<svg viewBox="0 0 ' + (w || 24) + ' 24" width="' + Math.round(n * (w || 24) / 24) + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
  }
  var CASA = '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
    LENTE = '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    // Il biglietto con il punto di Kairos: i miei eventi (Dario, 27/12).
    BIGLIETTO = '<path d="M5 5h18a2 2 0 0 1 2 2v2.6a2.4 2.4 0 0 0 0 4.8V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.6a2.4 2.4 0 0 0 0-4.8V7a2 2 0 0 1 2-2z"/><circle cx="14" cy="12" r="2.7" fill="#F26B3A" stroke="none"/>',
    SPILLO = '<path d="M12 21.5s7-6.6 7-11.8a7 7 0 1 0-14 0c0 5.2 7 11.8 7 11.8z"/><circle cx="12" cy="9.7" r="2.5"/>',
    X = '<path d="M6 6l12 12M18 6L6 18"/>';
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function tasto(cls, scritta, fare) {
    var b = el("button", cls, scritta);
    b.type = "button";
    b.addEventListener("click", fare);
    return b;
  }

  function attivo() {
    // Senza barra.css sarebbero tre tasti nudi in fondo alla pagina.
    return !!app && getComputedStyle(document.documentElement).getPropertyValue("--barra").trim() === "1";
  }

  // ---- Le serate in cui si cerca: oggi, i prossimi 30 giorni e quelle in evidenza ----
  function tutte() {
    var oggi = app.romeToday(), visti = {}, out = [];
    function metti(e, giorno) {
      if (!e || !e.title || !giorno) return;
      var chiavi = app.eventKeys(e).map(function (k) { return k + "|" + giorno; });
      if (chiavi.some(function (k) { return k[0] !== "u" && visti[k]; })) return;
      chiavi.forEach(function (k) { visti[k] = 1; });
      out.push({ e: e, g: giorno });
    }
    app.visibleEvents().forEach(function (e) { metti(e, oggi); });
    app.monthItems().forEach(function (e) { metti(e, e.day); });
    app.inEvidenza(oggi).forEach(function (e) { metti(e, e.day); });
    return out.sort(function (a, b) {
      return a.g === b.g ? String(a.e.start || "").localeCompare(String(b.e.start || "")) : (a.g < b.g ? -1 : 1);
    });
  }

  // ---- Cerca ----
  var VUOTE = /^(a|ad|al|alla|allo|ai|agli|alle|di|da|dal|del|della|e|ed|il|lo|la|le|i|gli|in|un|una|con|per|the|at|of|and|to)$/;
  function parole(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
  }
  var formati = {};
  function data(iso, lingua, opz) {
    // Un formato per ogni modo di scrivere la data: «gio», «31» e «dic» sono tre formati diversi (27/12).
    var k = [lingua, opz.weekday, opz.day, opz.month].join("|");
    if (!formati[k]) { opz.timeZone = "UTC"; formati[k] = new Intl.DateTimeFormat(lingua, opz); }
    return formati[k].format(new Date(iso + "T12:00:00Z"));
  }
  // «domani» cerca le serate di domani, non quelle che hanno «domani» nel nome (quelle solo se non c'è altro).
  var QUANDO = /^(oggi|stasera|stanotte|today|tonight|domani|tomorrow|weekend)$/;
  // Tutto quello con cui si può trovare una serata, nelle due lingue. Solo cose scritte nella serata, più il giorno.
  // Si prepara una volta sola per serata: si rifà solo se cambia qualcosa di scritto o il giorno.
  var pronti = window.WeakMap ? new WeakMap() : null;
  function indice(x, oggi) {
    var e = x.e, k = [x.g, oggi, e.title, e.title_en, e.where, e.section, e.genre, e.pasto].join("|"), p = pronti && pronti.get(x.e);
    if (p && p.k === k) return p.i;
    var i = calcola(x, oggi);
    if (pronti) pronti.set(x.e, { k: k, i: i });
    return i;
  }
  function calcola(x, oggi) {
    var e = x.e, T = window.KairosTesti || {}, G = window.KairosGeneri, d = [], p = [e.title, e.title_en, e.where];
    ["it", "en"].forEach(function (l) {
      var y = T[l] || {};
      p.push(y["sec_" + e.section], y["mood_" + e.section]);
      if (e.genre && G) p.push(G.etichetta(e.genre, l));
      p.push(data(x.g, l === "en" ? "en-GB" : "it-IT", { weekday: "long", day: "numeric", month: "long" }));
      if (app.isVivo(e)) p.push(y.mood_vivo);
    });
    if (app.isVivo(e)) p.push("live concerto concert");
    if (e.section === "club") p.push("discoteca club nightclub");
    if (e.pasto) p.push(e.pasto);
    if (x.g === oggi) d.push("oggi", "stasera", "stanotte", "today", "tonight");
    if (x.g === app.addDays(oggi, 1)) d.push("domani", "tomorrow");
    if ([5, 6, 0].indexOf(new Date(x.g + "T12:00:00Z").getUTCDay()) >= 0 && x.g <= app.addDays(oggi, 7)) d.push("weekend");
    if (x.g.slice(5) === "12-31") p.push("capodanno san silvestro new year eve");
    return { w: parole(p.join(" ")).concat(d), d: d };
  }
  // Una lettera sbagliata, in più o in meno («numn» trova Numen), solo per parole di almeno quattro lettere.
  function vicine(a, b) {
    if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, m = Math.min(a.length, b.length);
    while (i < m && a[i] === b[i]) i++;
    if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
    return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
  }
  function trova(domanda, elenco) {
    var q = parole(domanda), utili = q.filter(function (w) { return !VUOTE.test(w); });
    if (utili.length) q = utili;
    if (!q.length) return { serate: [], circa: false };
    var oggi = app.romeToday(), voci = elenco.map(function (x) { var i = indice(x, oggi); return { x: x, w: i.w, d: i.d }; });
    function cerca(uguale, largo) {
      return voci.filter(function (p) { return q.every(function (w) { return (!largo && QUANDO.test(w) ? p.d : p.w).some(function (y) { return uguale(w, y); }); }); })
        .map(function (p) { return p.x; });
    }
    var inizio = function (w, y) { return /^\d+$/.test(w) ? w === y : y.indexOf(w) === 0; };
    var esatte = cerca(inizio);
    if (!esatte.length) esatte = cerca(inizio, true);
    if (esatte.length) return { serate: esatte, circa: false };
    var circa = cerca(function (w, y) { return inizio(w, y) || vicine(w, y); }, true);
    return { serate: circa, circa: circa.length > 0 };
  }
  function maiuscola(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function nomeGiorno(g) {
    var oggi = app.romeToday();
    if (g === oggi) return app.todayWord("todayW");
    if (g === app.addDays(oggi, 1)) return t("baDomani");
    return maiuscola(app.weekendDay(g, true));
  }
  function scheda(x) { return app.card(x.e, x.g === app.romeToday() ? null : app.weekendDay(x.g)); }
  function perGiorno(box, serate) {
    var giorni = [], di = {};
    serate.forEach(function (x) { if (!di[x.g]) { di[x.g] = []; giorni.push(x.g); } di[x.g].push(x); });
    giorni.forEach(function (g) {
      box.appendChild(el("h2", "ba-h", nomeGiorno(g)));
      var l = el("div", "list ba-list"), C = window.KairosClub;
      if (C && C.attivo()) C.righe(l, di[g], scheda);
      else di[g].forEach(function (x) { l.appendChild(scheda(x)); });
      box.appendChild(l);
    });
  }
  function scrivi(s) {
    testo = s;
    campo.value = s;
    disegnaEsito();
    window.scrollTo(0, 0);
  }
  function disegnaEsito() {
    var elenco = tutte();
    esito.textContent = "";
    pagina.querySelector(".ba-via").hidden = !testo;
    if (!testo.trim()) {
      // Solo scorciatoie che oggi trovano qualcosa.
      var pronte = [t("baStasera"), t("baDomani"), "Weekend", t("mood_vivo"), "DJ set", "Aperitivo", t("mood_cultura"), t("baCapodanno")]
        .filter(function (s) { var r = trova(s, elenco); return r.serate.length && !r.circa; });
      if (pronte.length) {
        esito.appendChild(el("h2", "ba-h", t("baVolo")));
        var c = el("div", "ba-chips");
        pronte.forEach(function (s) { c.appendChild(tasto("ba-chip", s, function () { app.trackPath("clic/cerca/al-volo"); scrivi(s); })); });
        esito.appendChild(c);
      }
      if (M()) { var posto = el("div"); esito.appendChild(posto); M().carta(posto, elenco, app); }
      var locali = {}, nomi = [];
      elenco.forEach(function (x) {
        var n = app.shortPlace(x.e.where), k = app.normKey(n);
        // Un indirizzo o il nome della città non è un locale.
        if (!k || x.e.kind === "cinema" || /^(olbia|via|viale|piazza|corso|lungomare|centro|localita)\b/i.test(n)) return;
        if (!locali[k]) { locali[k] = { n: n, q: 0 }; nomi.push(k); }
        locali[k].q++;
      });
      nomi.sort(function (a, b) { return locali[b].q - locali[a].q; });
      if (nomi.length) {
        esito.appendChild(el("h2", "ba-h", t("baLocali")));
        var u = el("div", "ba-locali");
        nomi.slice(0, 8).forEach(function (k) {
          var b = tasto("ba-locale", "", function () { app.trackPath("clic/cerca/locale"); scrivi(locali[k].n); });
          b.appendChild(el("b", null, locali[k].n));
          b.appendChild(el("span", null, app.nSerate(locali[k].q)));
          u.appendChild(b);
        });
        esito.appendChild(u);
      }
      return;
    }
    var r = trova(testo, elenco);
    if (!r.serate.length) {
      var n = el("div", "ba-vuoto");
      n.appendChild(el("p", "ba-vuoto-t", t("baNiente").replace("{q}", testo.trim())));
      n.appendChild(el("p", null, t("baNienteSub")));
      n.appendChild(tasto("ba-vai", t("gSeeMo"), function () { vista("mese"); }));
      esito.appendChild(n);
      return;
    }
    esito.appendChild(el("p", "ba-quante", (r.circa ? t("baForse") + " " : "") + app.nSerate(r.serate.length)));
    perGiorno(esito, r.serate);
  }
  function disegnaCerca() {
    pagina.textContent = "";
    pagina.appendChild(el("h1", "ba-nascosto", t("baCerca")));
    var f = el("form", "ba-campo");
    f.setAttribute("role", "search");
    var ic = el("span", "ba-lente");
    ic.innerHTML = linea(LENTE, 22);
    campo = el("input");
    campo.type = "text"; campo.id = "ba-q"; campo.value = testo; campo.maxLength = 60;
    campo.setAttribute("enterkeyhint", "search"); campo.setAttribute("autocomplete", "off"); campo.setAttribute("spellcheck", "false");
    campo.placeholder = t("baCampo"); campo.setAttribute("aria-label", t("baCampo"));
    var via = tasto("ba-via", "", function () { scrivi(""); campo.focus(); });
    via.innerHTML = linea(X, 20); via.setAttribute("aria-label", t("fVia"));
    var attesa = 0;
    campo.addEventListener("input", function () { testo = campo.value; clearTimeout(attesa); attesa = setTimeout(disegnaEsito, 120); });
    // Scorrendo i risultati la tastiera si chiude; la barra resta sempre al suo posto.
    esito = el("div", "ba-esito");
    esito.addEventListener("touchmove", function () { if (document.activeElement === campo) campo.blur(); }, { passive: true });
    f.addEventListener("submit", function (ev) { ev.preventDefault(); clearTimeout(attesa); disegnaEsito(); campo.blur(); });
    f.appendChild(ic); f.appendChild(campo); f.appendChild(via);
    pagina.appendChild(f);
    esito.setAttribute("aria-live", "polite");
    pagina.appendChild(esito);
    disegnaEsito();
  }

  // ---- Le mie serate ----
  function mie() {
    var P = window.KairosPrenota, G = window.KairosGruppi, S = app.Salvate(), elenco = tutte(), per = {}, prog = [];
    function viva(nome, giorno, slug) {
      return elenco.filter(function (x) { return x.g === giorno && ((slug && x.e.slug === slug) || (nome && app.normKey(x.e.title) === app.normKey(nome))); })[0];
    }
    // Prenotazione e invito per la stessa serata stanno nella stessa scheda.
    function voce(nome, giorno, slug) {
      var v = viva(nome, giorno, slug), k = nome ? giorno + "|" + app.normKey(v ? v.e.title : nome) : "?" + prog.length;
      if (!per[k]) { per[k] = { nome: v ? v.e.title : nome, g: giorno, x: v, link: [] }; prog.push(per[k]); }
      return per[k];
    }
    (P && P.mie ? P.mie() : []).forEach(function (p) {
      var v = voce(p.n, p.d, p.s);
      if (!v.dove) { v.dove = p.w; v.ora = p.o; }
      v.link.push({ t: t("baPren"), u: "prenotazione.html?t=" + encodeURIComponent(p.t) });
    });
    (G && G.miei ? G.miei() : []).forEach(function (g) {
      voce(g.t, g.d).link.push({ t: t("baGruppo"), u: "g.html?c=" + encodeURIComponent(g.c) });
    });
    var salvate = (S && S.lette ? S.lette() : []).map(function (e) {
      // Orario e luogo di adesso, se la serata è ancora in programma.
      var v = viva(e.title, e.day, e.slug);
      if (v) ["times", "start", "all_day", "where", "image", "desc"].forEach(function (f) { if (v.e[f] != null) e[f] = v.e[f]; });
      return { e: e, g: e.day };
    }).filter(function (x) { return !per[x.g + "|" + app.normKey(x.e.title)]; }); // se è già in programma non si ripete
    function ordine(a, b) { return a.g === b.g ? 0 : a.g < b.g ? -1 : 1; }
    return { prog: prog.sort(ordine), salvate: salvate.sort(ordine) };
  }
  function dataTile(g) {
    var loc = app.lang() === "en" ? "en-GB" : "it-IT", d = el("span", "ba-data");
    d.appendChild(el("span", null, data(g, loc, { weekday: "short" }).slice(0, 3)));
    d.appendChild(el("b", null, data(g, loc, { day: "numeric" })));
    d.appendChild(el("span", null, data(g, loc, { month: "short" }).slice(0, 3)));
    d.setAttribute("aria-hidden", "true");
    return d;
  }
  function riga(g, nome, dove, apri) {
    var r = el("article", "ba-riga"), su = el("div", "ba-su"), tx = el("div", "ba-tx"), h = el("h3");
    su.appendChild(dataTile(g));
    h.appendChild(el("span", "ba-nascosto", app.weekendDay(g, true) + ": "));
    if (apri) { var b = tasto("ba-apri", nome, apri); b.setAttribute("aria-haspopup", "dialog"); h.appendChild(b); }
    else h.appendChild(document.createTextNode(nome));
    tx.appendChild(h);
    if (dove) tx.appendChild(el("p", null, dove));
    su.appendChild(tx); r.appendChild(su);
    return r;
  }
  function luogo(e) { return [e.times && !e.all_day ? e.times[0] : "", app.shortPlace(e.where)].filter(Boolean).join(" · "); }
  function apriSerata(e, g) { app.openEvent(e, g === app.romeToday() ? null : app.weekendDay(g)); }
  function disegnaMie() {
    pagina.textContent = "";
    pagina.appendChild(el("h1", "ba-nascosto", t("mine")));
    var m = mie(), S = app.Salvate();
    if (m.prog.length) {
      pagina.appendChild(el("h2", "ba-h", t("baProg")));
      m.prog.forEach(function (v) {
        var r = riga(v.g, v.nome || t("baPren"), v.x ? luogo(v.x.e) : [v.ora, app.shortPlace(v.dove)].filter(Boolean).join(" · "),
          v.x ? function () { apriSerata(v.x.e, v.g); } : null);
        var giu = el("div", "ba-giu");
        v.link.forEach(function (l) { var a = el("a", "ba-link", v.nome ? l.t : t("baApri")); a.href = l.u; giu.appendChild(a); });
        r.appendChild(giu);
        pagina.appendChild(r);
      });
    }
    if (m.salvate.length) {
      pagina.appendChild(el("h2", "ba-h", t("baSalvate")));
      m.salvate.forEach(function (x) {
        var r = riga(x.g, x.e.title, luogo(x.e), function () { apriSerata(x.e, x.g); });
        var b = tasto("ba-cuore", "", function () {
          var on = S.toggleSaved(x.e);
          app.trackPath("clic/salva/" + (on ? "si/" : "no/") + app.slugify(x.e.title || ""));
          segna(); app.renderMine();
          var si = false;
          try { si = localStorage.getItem("kairos-promemoria") === "si"; } catch (err) {}
          if (!on || si) S.promemoriaDopoCuore(x.e, on, el("div"));
        });
        // Tolto per sbaglio: la riga resta finché non si cambia pagina, basta ritoccare il cuore.
        function segna() {
          var on = S.isSaved(x.e);
          b.innerHTML = on ? S.HEART_ON : S.HEART_SVG;
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.setAttribute("aria-label", t("save") + ": " + x.e.title);
        }
        r._segna = segna;
        segna();
        r.firstChild.appendChild(b);
        pagina.appendChild(r);
      });
    }
    if (!m.prog.length && !m.salvate.length) {
      var n = el("div", "ba-vuoto");
      n.appendChild(el("p", "ba-vuoto-t", t("baMieVuoto")));
      n.appendChild(el("p", null, t("baMieVuotoSub")));
      n.appendChild(tasto("ba-vai", t("baTrova"), function () { vista(""); }));
      pagina.appendChild(n);
    }
    // Chi organizza trova qui la sua porta: Kairos Locali, dritto su «Aggiungi un evento».
    var o = el("div", "ba-org"), a = el("a", "ba-org-t", t("promoBtn"));
    a.href = "gestione.html#aggiungi";
    a.addEventListener("click", function () { app.trackPath("clic/aggiungi-evento/miei"); });
    o.appendChild(el("h2", "ba-org-h", t("baOrg"))); o.appendChild(el("p", null, t("promoText"))); o.appendChild(a);
    pagina.appendChild(o);
  }

  // ---- Aprire, chiudere, «indietro» ----
  function mostra(quale) {
    if (aperta === quale) return;
    if (!aperta) daDove = { y: window.pageYOffset || 0, hash: location.hash };
    app.closeMonth();
    aperta = quale;
    pagina.className = "ba-pag ba-" + quale;
    pagina.hidden = false;
    document.body.classList.add("show-barra");
    if (quale === "cerca") disegnaCerca(); else disegnaMie();
    window.scrollTo(0, 0);
    conta();
    segnaTasti();
  }
  function nascondi() {
    if (!aperta) return;
    aperta = ""; testo = "";
    document.body.classList.remove("show-barra");
    pagina.hidden = true;
    pagina.textContent = "";
    campo = esito = null;
    segnaTasti();
  }
  // La mappa si apre sopra la pagina dove si è: chiusa, si è ancora lì, allo stesso punto.
  var tocchi = 0, sotto = null;
  function mappa() {
    if (M().aperta()) return;
    var mio = ++tocchi, h = location.hash;
    function valida() { return mio === tocchi && location.hash === h; }
    app.trackPath("clic/barra/mappa");
    M().avvia(tutte(), app, function () {
      if (!valida()) return false;
      sotto = aperta ? null : h.slice(1);
      return true;
    }).catch(function () { if (valida()) vai("cerca"); }); // senza la mappa si cerca per nome
  }
  function vai(quale) {
    if (quale === "mappa") { mappa(); return; }
    tocchi++;
    // Un tasto toccato con la mappa aperta: prima si chiude la mappa, poi si va.
    if (M() && M().aperta()) {
      if (history.state && history.state.mappa) { dopo = quale; history.back(); return; }
      M().chiudi();
      try { history.replaceState({ barra: 1 }, "", "#cerca"); } catch (err) {}
      if (quale === "cerca") return;
    }
    if (aperta === quale) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    app.trackPath("clic/barra/" + (quale || "serate"));
    var primo = !aperta, st = history.state;
    if (!quale) {
      // Torna dov'era: Oggi, Weekend o Mese. Se la pagina è stata aperta da un link, va in Oggi.
      if (st && st.barra && st.push) {
        // Se si torna in Oggi la lista è già pronta sotto: si mostra subito, senza aspettare il telefono.
        if (daDove && !daDove.hash) { fermo = daDove; nascondi(); window.scrollTo(0, fermo.y); }
        history.back();
        return;
      }
      nascondi();
      try { history.replaceState(null, "", location.pathname + location.search); } catch (err) {}
      window.scrollTo(0, 0);
      return;
    }
    mostra(quale);
    try { history[primo ? "pushState" : "replaceState"]({ barra: 1, push: primo || !!(st && st.push) }, "", "#" + quale); } catch (err) {}
  }
  function vista(nome) {
    nascondi();
    try { history.replaceState(nome ? { mese: 1 } : null, "", location.pathname + location.search + (nome ? "#" + nome : "")); } catch (err) {}
    if (nome) app.openMonth(false, nome); else window.scrollTo(0, 0);
  }
  // «Indietro» del telefono: true se la pagina la gestisce la barra.
  function torna(hash) {
    if (!barra) return false;
    var poi = dopo; dopo = null;
    if (hash === "mappa") { mostra("cerca"); if (M() && !M().aperta()) M().apri(tutte(), app); return true; }
    var cera = M() && M().aperta(), prima = sotto;
    sotto = null;
    if (M()) M().chiudi();
    // Mappa aperta sopra Oggi, Weekend o Mese: la pagina sotto è rimasta com'era, non si ridisegna.
    if (cera && !aperta && prima === hash) { if (poi) vai(poi); return true; }
    if (poi !== null && poi !== hash && NOMI.indexOf(hash) >= 0) { mostra(hash); vai(poi); return true; }
    if (NOMI.indexOf(hash) >= 0) { mostra(hash); return true; }
    if (aperta || fermo) {
      var d = aperta ? daDove : fermo;
      fermo = null;
      nascondi();
      // Dopo che app.js ha rimesso la vista di prima: stesso punto della pagina.
      if (d && d.hash.slice(1) === hash) setTimeout(function () { window.scrollTo(0, d.y); }, 0);
    }
    return false;
  }

  function segnaTasti() {
    if (!barra) return;
    Array.prototype.forEach.call(barra.children, function (b) {
      var on = b.getAttribute("data-b") === (M() && M().aperta() ? "mappa" : aperta);
      b.classList.toggle("on", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  function conta() {
    var m = mie(), n = m.prog.length + m.salvate.length, s = barra.querySelector(".ba-n");
    s.hidden = !n;
    s.textContent = String(n);
    barra.lastChild.setAttribute("aria-label", t("mine") + (n ? ": " + n : ""));
  }
  function scritte() {
    barra.setAttribute("aria-label", t("baAria"));
    var nomi = { "": t("baSerate"), mappa: t("baMappa"), cerca: t("baCerca"), mie: t("mine") };
    Array.prototype.forEach.call(barra.children, function (b) { b.querySelector(".ba-et").textContent = nomi[b.getAttribute("data-b")]; });
  }
  function crea() {
    barra = el("nav", "ba");
    var voci = [["", CASA], ["cerca", LENTE], ["mie", BIGLIETTO]];
    if (M() && M().avvia && M().attiva()) voci.splice(1, 0, ["mappa", SPILLO]); // senza mappa.js restano tre tasti
    voci.forEach(function (v) {
      var b = tasto("ba-t", "", function () { if (!v[0] && !aperta && !(M() && M().aperta())) { if (cimaOggi()) return; } vai(v[0]); });
      b.setAttribute("data-b", v[0]);
      var i = el("span", "ba-i");
      i.innerHTML = v[0] === "mie" ? linea(v[1], 28, 28) : linea(v[1], 28);
      if (v[0] === "mie") i.appendChild(el("span", "ba-n"));
      b.appendChild(i);
      b.appendChild(el("span", "ba-et ba-nascosto"));
      barra.appendChild(b);
    });
    pagina = el("section", "ba-pag");
    pagina.hidden = true;
    var testata = document.querySelector(".app > header.top");
    testata.parentNode.insertBefore(pagina, testata.nextSibling);
    document.body.appendChild(barra);
    document.documentElement.classList.add("con-barra");
    segnaTasti();
  }
  // «Serate» toccato mentre si è già lì: su in cima.
  function cimaOggi() { window.scrollTo({ top: 0, behavior: "smooth" }); return true; }

  // La chiama app.js ogni volta che ridisegna la pagina (dati nuovi, lingua).
  function render() {
    if (!barra) return;
    scritte();
    conta();
    if (!aperta) return;
    var y = window.pageYOffset || 0;
    if (aperta === "mie") disegnaMie();
    else if (cambi !== app.lang()) disegnaCerca();
    else disegnaEsito(); // mentre si scrive il campo non si tocca
    cambi = app.lang();
    window.scrollTo(0, y);
  }
  // Un ♡ toccato: il numero sulla barra e i cuori della pagina seguono.
  function salvate() {
    if (!barra) return;
    conta();
    Array.prototype.forEach.call(pagina.children, function (r) { if (r._segna) r._segna(); });
  }

  window.KairosBarra = {
    collega: function (ponte) {
      app = ponte;
      if (ponte.sito || !attivo() || !document.querySelector(".app > header.top")) return;
      cambi = app.lang();
      crea(); scritte(); conta();
      // Un invito appena creato, o il ritorno dalla pagina della prenotazione: il numero segue.
      document.addEventListener("kairos-mie", conta);
      document.addEventListener("kairos-mappa", segnaTasti);
      window.addEventListener("pageshow", function (ev) { if (ev.persisted) render(); });
      var h = location.hash.slice(1);
      if (NOMI.indexOf(h) >= 0) mostra(h);
      else if (h === "mappa") torna(h);
    },
    aperta: function () { return aperta; },
    render: render, salvate: salvate, torna: torna, trova: trova,
    // Per il sito da computer (sito.js): cerca tra tutte le serate, e quelle di chi usa Kairos.
    cerca: function (q) { return trova(q, tutte()); }, mie: mie
  };
})();
