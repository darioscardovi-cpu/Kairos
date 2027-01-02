/* Kairos · aggiungi.js (26/12): «Aggiungi un evento» in Kairos Locali.
   Lo usano i locali (sezione Serate) e gli organizzatori senza locale (stessa pagina, solo le loro serate).
   Si parte dalla locandina: l'AI, sul server, riempie i campi; quello che non legge resta vuoto.
   Controlla chi manda, poi approva Kairos. Qui non si pubblica niente.
   Pacchetto a parte: si carica prima di gestione.js e offre window.KairosAggiungi. Se manca, Kairos Locali resta com'era.
   Il testo delle serate e quello letto dall'AI si scrivono solo con textContent. */
(function () {
  "use strict";
  var P = null; // il ponte: rpc, leggi, oggi, organizzatore(), nomeLocale(), indirizzo(), fatto()
  var GIORNI_AVANTI = 60; // come il bot (MANUAL_DAYS_AHEAD)
  var BOZZA = "kairos_aggiungi_bozza";
  var CATEGORIE = [["giorno", "Giorno"], ["aperitivo", "Aperitivo & cena"], ["dopocena", "Dopocena & notte"], ["club", "Club"], ["cultura", "Cultura"]];
  var STATI = { attesa: ["In controllo", "oro"], approvata: ["Approvato", "si"], online: ["Online", "si"], no: ["Non pubblicato", ""], annullata: ["Annullato", ""] };
  var IC = {
    foto: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
    no: '<path d="M18 6 6 18M6 6l12 12"/>', ok: '<path d="M20 6 9 17l-5-5"/>', piu: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
  };
  function n(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function ic(k) { var s = n("span"); s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg>"; return s.firstChild; }
  function tasto(cls, testo, fn, icona) {
    var b = n("button", cls); b.type = "button";
    if (icona) b.appendChild(ic(icona));
    if (testo) b.appendChild(document.createTextNode(testo));
    if (fn) b.addEventListener("click", fn);
    return b;
  }
  function piu(iso, k) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); }
  function data(iso) {
    try { var t = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z")); return t.charAt(0).toUpperCase() + t.slice(1); }
    catch (e) { return iso; }
  }
  // Il momento che va con l'orario (stesse fasce del bot, serate.py). Club e cultura l'orario non li dice.
  function daOra(o) { return !/^\d\d:\d\d$/.test(o || "") ? "" : o < "05:00" || o >= "21:00" ? "dopocena" : o < "17:00" ? "giorno" : "aperitivo"; }
  function notte(ora) { return /^\d\d:\d\d$/.test(ora) && ora < "05:00"; }

  // ---- La foto: più piccola prima di partire ---------------------------------------
  var mini = null; // la miniatura dell'ultima foto scelta, per gli elenchi
  function prepara(file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type || "")) { no(new Error("Serve una foto o un'immagine.")); return; }
      if (file.size > 25e6) { no(new Error("La foto è troppo pesante.")); return; }
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1500 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        try {
          var grande = c.toDataURL("image/jpeg", 0.84), p = document.createElement("canvas"), h = Math.min(1, 300 / Math.max(c.width, c.height));
          p.width = Math.max(1, Math.round(c.width * h)); p.height = Math.max(1, Math.round(c.height * h)); p.getContext("2d").drawImage(c, 0, 0, p.width, p.height);
          mini = { di: grande, dati: p.toDataURL("image/jpeg", 0.7) }; ok(grande);
        } catch (e) { no(new Error("Questa foto non si apre. Provane un'altra.")); }
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("Questa foto non si apre. Provane un'altra.")); };
      im.src = u;
    });
  }
  // Quello che torna dall'AI vale solo se è scritto bene: il resto resta vuoto.
  function pulisci(r) {
    var o = {}, G = window.KairosGeneri, t = function (v, k) { return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, k) : ""; };
    r = r && typeof r === "object" ? r : {};
    if (t(r.titolo, 120).length > 1) o.titolo = t(r.titolo, 120);
    var g = t(r.giorno, 10); if (/^\d{4}-\d\d-\d\d$/.test(g) && !isNaN(new Date(g + "T12:00:00Z")) && new Date(g + "T12:00:00Z").toISOString().slice(0, 10) === g) o.giorno = g;
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(t(r.ora, 5))) o.ora = t(r.ora, 5);
    if (t(r.dove, 160).length > 1) o.dove = t(r.dove, 160);
    if (t(r.via, 120).length > 2) o.via = t(r.via, 120);
    if (t(r.citta, 60).length > 2) o.citta = t(r.citta, 60);
    if (t(r.dress, 40).length > 1) o.dress = t(r.dress, 40);
    if (G && t(r.genere, 30) && G.dati(t(r.genere, 30))) o.genere = G.dati(t(r.genere, 30)).id;
    if (CATEGORIE.some(function (c) { return c[0] === r.categoria; })) o.categoria = r.categoria;
    return o;
  }

  // ---- Il foglio a tutto schermo ---------------------------------------------------
  var foglio = null, corpo = null, prima = null, turno = 0;
  function apriFoglio(titolo) {
    prima = document.activeElement;
    foglio = n("div", "ag-foglio"); foglio.setAttribute("role", "dialog"); foglio.setAttribute("aria-modal", "true"); foglio.setAttribute("aria-label", titolo);
    var alto = n("div", "ag-alto"); alto.appendChild(n("b", null, titolo));
    var x = tasto("g-x", null, chiudi, "no"); x.setAttribute("aria-label", "Chiudi"); alto.appendChild(x);
    corpo = n("div", "ag-corpo"); foglio.appendChild(alto); foglio.appendChild(corpo);
    document.body.appendChild(foglio); document.body.classList.add("ag-aperto");
    document.addEventListener("keydown", tasti); x.focus();
  }
  function tasti(e) {
    if (e.key === "Escape") { chiudi(); return; }
    if (e.key !== "Tab" || !foglio) return;
    var f = Array.prototype.filter.call(foglio.querySelectorAll("button, input, select, textarea, a[href]"), function (x) { return !x.disabled && x.offsetParent; });
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  function chiudi() {
    turno++;
    if (!foglio) return;
    foglio.remove(); foglio = corpo = null; document.body.classList.remove("ag-aperto");
    document.removeEventListener("keydown", tasti);
    if (prima && prima.isConnected) prima.focus();
  }
  function pulisciCorpo() { corpo.textContent = ""; foglio.scrollTop = 0; }

  function apri(vecchia) {
    if (foglio) return;
    apriFoglio(vecchia ? "Cambia l'evento" : "Aggiungi un evento");
    if (vecchia) { modulo(vecchia, {}, vecchia.id); return; }
    var b = null; try { b = JSON.parse(localStorage.getItem(BOZZA) || "null"); } catch (e) {}
    if (b && (b.titolo || b.dove)) passoBozza(b); else passoFoto();
  }
  function passoBozza(b) {
    pulisciCorpo();
    corpo.appendChild(n("h1", null, "Riprendi da dove eri"));
    corpo.appendChild(n("p", "g-nota", "C'è un evento iniziato e non mandato: «" + (b.titolo || b.dove) + "». La foto va scelta di nuovo."));
    corpo.appendChild(tasto("g-btn main", "Riprendi", function () { modulo(b, {}); }));
    corpo.appendChild(tasto("g-btn", "Ricomincia", function () { via(); passoFoto(); }));
  }
  function via() { try { localStorage.removeItem(BOZZA); } catch (e) {} }
  function sceglie(cls, testo, fn, icona) {
    var l = n("label", cls); if (icona) l.appendChild(ic(icona)); l.appendChild(n("span", null, testo));
    var i = n("input"); i.type = "file"; i.accept = "image/*"; i.addEventListener("change", function () { if (i.files && i.files[0]) fn(i.files[0]); i.value = ""; });
    l.appendChild(i); return l;
  }
  function passoFoto(msg) {
    pulisciCorpo();
    corpo.appendChild(n("h1", null, "Parti dalla locandina"));
    corpo.appendChild(n("p", "g-nota", "La leggiamo e riempiamo i campi. Poi controlli tu, prima di mandare."));
    corpo.appendChild(sceglie("ag-foto", "Scegli la locandina", leggi, "foto"));
    var err = n("p", "g-err", msg || ""); err.setAttribute("role", "alert"); corpo.appendChild(err);
    corpo.appendChild(tasto("g-btn", "Scrivi tutto a mano", function () { modulo({}, {}); }));
    if (P.esempio) corpo.appendChild(P.esempio(leggi));
    corpo.appendChild(n("p", "g-nota", "Usa solo una locandina tua, o che hai il permesso di usare."));
  }
  function leggi(file) {
    var mio = ++turno;
    prepara(file).then(function (foto) {
      if (mio !== turno || !corpo) return;
      pulisciCorpo();
      var im = n("img", "ag-grande"); im.alt = "La locandina scelta"; im.src = foto; corpo.appendChild(im);
      var s = n("p", "ag-leggo", "Leggo la locandina…"); s.setAttribute("role", "status"); corpo.appendChild(s);
      corpo.appendChild(tasto("g-btn", "Non aspettare, scrivo io", function () { turno++; modulo({ foto: foto }, {}); }));
      Promise.resolve().then(function () { return P.leggi(foto); }).then(pulisci).then(function (r) {
        if (mio !== turno || !corpo) return;
        var letti = {}; Object.keys(r).forEach(function (k) { letti[k] = 1; }); r.foto = foto;
        modulo(r, letti, null, Object.keys(letti).length ? "Abbiamo letto la locandina. Controlla ogni riga: l'AI può sbagliare." : "Non siamo riusciti a leggerla. Scrivi tu i dati, la locandina resta.");
      }).catch(function () {
        if (mio !== turno || !corpo) return;
        modulo({ foto: foto }, {}, null, "Adesso la lettura non risponde. Scrivi tu i dati, la locandina resta.");
      });
    }).catch(function (e) { if (mio === turno && corpo) passoFoto(e.message); });
  }

  // ---- Il modulo ----------------------------------------------------------------------
  function modulo(v, letti, id, testo) {
    pulisciCorpo();
    v = Object.assign({}, v); var prima0 = v.foto || "";
    var chiusoIn = !P.organizzatore();
    if (!v.dove && chiusoIn) v.dove = P.nomeLocale();
    corpo.appendChild(n("h1", null, "Controlla e manda"));
    if (testo) corpo.appendChild(n("p", "g-nota", testo));
    var f = n("form", "ag-form"); f.noValidate = true; corpo.appendChild(f);
    // Locandina
    var loc = n("div", "ag-loc"); f.appendChild(loc);
    var perm = n("label", "ag-perm"), pc = n("input"); pc.type = "checkbox"; pc.checked = !!(id && v.foto); perm.appendChild(pc);
    perm.appendChild(n("span", null, "La locandina è mia, o ho il permesso di usarla su Kairos."));
    function disegnaFoto() {
      loc.textContent = "";
      if (v.foto) { var im = n("img"); im.alt = "Locandina"; im.src = v.foto; loc.appendChild(im); }
      var d = n("div"); d.appendChild(n("b", null, v.foto ? "La locandina" : "Senza locandina"));
      if (!v.foto) d.appendChild(n("p", "g-nota", "Kairos ne disegna una con titolo, giorno e luogo."));
      d.appendChild(sceglie("lc-b", v.foto ? "Cambia" : "Aggiungi", function (file) {
        prepara(file).then(function (x) { v.foto = x; pc.checked = false; disegnaFoto(); }).catch(function (e) { dici(e.message); });
      }));
      if (v.foto) d.appendChild(tasto("g-btn link", "Togli", function () { v.foto = ""; disegnaFoto(); }));
      loc.appendChild(d); perm.hidden = !v.foto;
    }
    // Campi
    var campi = {};
    function campo(k, lab, el, dopo) {
      var l = n("label", "ag-campo"), t = n("span", "ag-lab"); t.appendChild(n("span", null, lab));
      var s = n("small"); t.appendChild(s); l.appendChild(t); l.appendChild(el);
      var e = n("span", "ag-err"); e.id = "ag-e-" + k; l.appendChild(e); el.setAttribute("aria-describedby", e.id);
      function segno() {
        var manca = ["titolo", "giorno", "ora", "dove", "categoria"].indexOf(k) >= 0 && !el.value;
        s.textContent = letti[k] && el.value ? "Letto" : manca && Object.keys(letti).length ? "Manca" : "";
        s.className = letti[k] ? "si" : ""; l.classList.toggle("manca", s.textContent === "Manca");
      }
      function cambia() { v[k] = el.value; if (letti[k]) delete letti[k]; e.textContent = ""; el.removeAttribute("aria-invalid"); segno(); salva(); if (dopo) dopo(); }
      el.addEventListener("input", cambia); el.addEventListener("change", cambia);
      campi[k] = { el: el, err: e }; segno();
      return l;
    }
    function testoIn(k, max, seg) { var i = n("input", "g-in"); i.type = "text"; i.maxLength = max; i.value = v[k] || ""; if (seg) i.placeholder = seg; return i; }
    function scelta(voci, k, vuota) {
      var s = n("select", "g-in"); var o0 = n("option", null, vuota); o0.value = ""; s.appendChild(o0);
      voci.forEach(function (c) {
        if (c.gruppo) { var g = n("optgroup"); g.label = c.gruppo; c.voci.forEach(function (d) { var o = n("option", null, d[1]); o.value = d[0]; g.appendChild(o); }); s.appendChild(g); return; }
        var o = n("option", null, c[1]); o.value = c[0]; s.appendChild(o);
      });
      s.value = v[k] || ""; if (s.selectedIndex < 0) s.value = ""; return s;
    }
    f.appendChild(campo("titolo", "Nome dell'evento", testoIn("titolo", 120)));
    var due = n("div", "ag-due");
    var g = n("input", "g-in"); g.type = "date"; g.min = P.oggi(); g.max = piu(P.oggi(), GIORNI_AVANTI); g.value = v.giorno || "";
    var o = n("input", "g-in"); o.type = "time"; o.value = v.ora || "";
    due.appendChild(campo("giorno", "Giorno", g, quando)); due.appendChild(campo("ora", "Inizio", o, quando)); f.appendChild(due);
    var q = n("p", "ag-quando"); f.appendChild(q);
    function quando() {
      q.textContent = !g.value ? "" : notte(o.value) ? "La notte di " + data(g.value).toLowerCase() + ", alle " + o.value + " dopo mezzanotte." : data(g.value) + (o.value ? " alle " + o.value : "") + ".";
    }
    f.appendChild(campo("dove", "Dove", testoIn("dove", 160, "Locale o via, e paese")));
    var vi = testoIn("via", 120, "Via e numero"); f.appendChild(campo("via", "Via, se il posto è nuovo", vi));
    f.appendChild(n("p", "g-nota ag-via", "Serve a metterlo sulla mappa. Se è un locale che c'è già su Kairos, lascia vuoto."));
    var G = window.KairosGeneri, fam = G ? G.famiglie.map(function (fa) {
      return [fa.it, G.ordine.filter(function (k) { return G.dati(k).famiglia === fa.id; }).map(function (k) { return [k, G.etichetta(k, "it")]; })];
    }) : [], Tipi = null;
    if (window.KairosTipi) { // tipi.js: prima il tipo, poi la voce che dipende dal tipo
      var segni = {}, daLetto = !!(letti.genere || letti.categoria);
      Tipi = window.KairosTipi.crea(v, "it", fam, {
        classe: "g-in",
        veste: function (nome, k) { var l = n("label", "ag-campo"), t = n("span", "ag-lab"), x = n("span", null, nome), s = n("small"); t.appendChild(x); t.appendChild(s); l.appendChild(t); segni[k] = { l: l, s: s }; return { nodo: l, nome: x }; },
        cambia: function () { daLetto = false; campi.cosa.err.textContent = campi.voce.err.textContent = ""; [campi.cosa.el, campi.voce.el].forEach(function (x) { x.removeAttribute("aria-invalid"); }); segnaTipo(); salva(); }
      });
      if (!v.cosa) Tipi.letto({ genere: v.genere, categoria: v.categoria });
      [["cosa", Tipi.primo, Tipi.scelta], ["voce", Tipi.secondo, Tipi.mano]].forEach(function (d) {
        var e = n("span", "ag-err"); e.id = "ag-e-" + d[0]; d[1].appendChild(e); d[2].setAttribute("aria-describedby", e.id); campi[d[0]] = { el: d[2], err: e }; f.appendChild(d[1]);
      });
      segnaTipo();
    } else {
      f.appendChild(campo("categoria", "Tipo di evento", scelta(CATEGORIE, "categoria", "Scegli")));
      if (G) f.appendChild(campo("genere", "Genere", scelta(fam.map(function (x) { return { gruppo: x[0], voci: x[1] }; }), "genere", "Nessuno")));
    }
    function segnaTipo() {
      var c = segni.cosa; c.s.textContent = v.cosa ? daLetto ? "Letto" : "" : Object.keys(letti).length ? "Manca" : "";
      c.s.className = v.cosa ? "si" : ""; c.l.classList.toggle("manca", c.s.textContent === "Manca");
      segni.voce.s.textContent = daLetto && (v.genere || v.voce) ? "Letto" : ""; segni.voce.s.className = "si";
    }
    var dr = testoIn("dress", 40, "Scrivi il dress code"); f.appendChild(campo("dress", "Dress code", dr));
    if (window.KairosDress) window.KairosDress.collega(dr, "it"); // dress.js: l'elenco pronto
    var li = testoIn("link", 300, "https://"); li.type = "url"; li.inputMode = "url"; f.appendChild(campo("link", "Link, se c'è", li));
    f.appendChild(perm);
    disegnaFoto(); quando();
    var err = n("p", "g-err"); err.setAttribute("role", "alert"); f.appendChild(err);
    function dici(t) { err.textContent = t; }
    var b = n("button", "g-btn main", id ? "Manda la modifica" : "Manda l'evento"); b.type = "submit"; f.appendChild(b);
    f.appendChild(n("p", "g-nota", "Kairos lo controlla prima di pubblicarlo."));
    function salva() { if (id) return; try { var c = Object.assign({}, v); delete c.foto; localStorage.setItem(BOZZA, JSON.stringify(c)); } catch (e) {} }
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); dici("");
      var x = {}, primo = null;
      ["titolo", "giorno", "ora", "dove", "via", "categoria", "genere", "dress", "link"].forEach(function (k) { x[k] = campi[k] ? campi[k].el.value.trim() : ""; if (campi[k]) { campi[k].err.textContent = ""; campi[k].el.removeAttribute("aria-invalid"); } });
      function no(k, t) { campi[k].err.textContent = t; campi[k].el.setAttribute("aria-invalid", "true"); primo = primo || campi[k].el; }
      if (x.titolo.length < 2) no("titolo", "Scrivi il nome dell'evento.");
      if (!x.giorno) no("giorno", "Scegli il giorno.");
      else if (x.giorno < P.oggi()) no("giorno", "Questo giorno è passato.");
      else if (x.giorno > piu(P.oggi(), GIORNI_AVANTI)) no("giorno", "Si può mandare fino a due mesi prima.");
      if (!x.ora) no("ora", "Scegli l'ora.");
      if (x.dove.length < 3) no("dove", "Scrivi dove si va.");
      if (x.via && x.via.length < 3) no("via", "Scrivi via e numero, oppure lascia vuoto.");
      if (Tipi) {
        var tp = Tipi.manda(); x.cosa = tp.cosa; x.voce = tp.voce; x.genere = tp.genere; x.categoria = Tipi.categoria(daOra(x.ora));
        if (!x.cosa) no("cosa", "Scegli il tipo di evento.");
        else if (Tipi.manca()) no("voce", "Scrivi che cos'è, oppure scegli una voce.");
      } else if (!x.categoria) no("categoria", "Scegli il tipo di evento.");
      if (x.link && !/^https?:\/\/[^\s]+\.[^\s]{2,}$/i.test(x.link)) no("link", "Il link deve iniziare con https://");
      if (primo) { dici("Manca ancora qualcosa."); primo.focus(); return; }
      if (v.foto && !pc.checked) { dici("Serve la conferma sulla locandina, oppure toglila."); pc.focus(); return; }
      b.disabled = true; b.textContent = "Invio…";
      var mio = turno, stessa = !!(id && v.foto && v.foto === prima0);
      P.rpc("proponi_serata", Object.assign(Tipi ? { p_cosa: x.cosa, p_voce: x.voce || null } : {}, { p_id: id || null, p_titolo: x.titolo, p_giorno: x.giorno, p_ora: x.ora, p_dove: x.dove, p_via: x.via || null, p_categoria: x.categoria,
        p_genere: x.genere || null, p_dress: x.dress || null, p_link: x.link || null, p_locandina: stessa ? null : v.foto || null, p_mini: stessa || !v.foto || !mini || mini.di !== v.foto ? null : mini.dati, p_foto_stessa: stessa, p_permesso: !!(v.foto && pc.checked) }))
        .then(function () { via(); if (mio === turno && corpo) fatto(x, v.foto, id); P.fatto(); })
        .catch(function (e) {
          b.disabled = false; b.textContent = id ? "Manda la modifica" : "Manda l'evento";
          dici(/troppe/i.test(e && e.message) ? "Ci sono già troppi eventi in controllo. Aspetta la risposta su quelli." : navigator.onLine === false ? "Senza connessione: non è partita. I dati restano qui." : "Non è partita. I dati restano qui, riprova.");
        });
    });
  }
  function fatto(x, foto, id) {
    pulisciCorpo();
    var c = n("div", "ag-fatto"); c.appendChild(ic("ok")); corpo.appendChild(c);
    corpo.appendChild(n("h1", null, id ? "Modifica mandata" : "Evento mandato"));
    corpo.appendChild(riga({ titolo: x.titolo, giorno: x.giorno, ora: x.ora, dove: x.dove, foto: foto, stato: "attesa" }));
    corpo.appendChild(n("p", "g-nota", "Adesso lo controlliamo. Kairos si aggiorna alle 12 e alle 19: se lo approviamo prima, esce a quell'ora. Qui vedi sempre a che punto è."));
    var b = tasto("g-btn main", "Ho capito", chiudi); corpo.appendChild(b); b.focus();
  }

  // ---- L'elenco ------------------------------------------------------------------------
  function riga(s) {
    var r = n("div", "lc-ev");
    if (/^data:image\/(jpeg|png|webp);|^https:\/\//.test(s.foto || "")) { var im = n("img"); im.alt = ""; im.src = s.foto; r.appendChild(im); } else r.appendChild(n("div", "ph"));
    var x = n("div", "x"), st = STATI[s.stato === "approvata" && P.online(s) ? "online" : s.stato] || STATI.attesa;
    x.appendChild(n("div", "d", data(s.giorno) + (s.ora ? " · " + s.ora : "")));
    x.appendChild(n("div", "t", s.titolo)); x.appendChild(n("div", "m", s.dove));
    x.appendChild(n("span", "ag-st " + st[1], st[0])); r.appendChild(x);
    return r;
  }
  function carta(s) {
    var c = n("div", "lc-card"); c.appendChild(riga(s));
    var r = n("div", "lc-row");
    var t = { attesa: "Lo stiamo controllando.", approvata: "Esce al prossimo aggiornamento, alle 12 o alle 19.", online: "Si vede su Kairos.", annullata: "Non si vede più su Kairos.",
      no: "Motivo: " + (s.motivo || "scrivici per saperlo") + "." }[s.stato === "approvata" && P.online(s) ? "online" : s.stato] || "";
    if (s.stato === "attesa" && s.sostituisce) t = "È una modifica. Finché non la approviamo resta la versione di prima.";
    else if (s.stato === "attesa" && s.conferma === "chiesta") t = "Lo stiamo controllando. Abbiamo chiesto conferma al locale.";
    r.appendChild(n("div", "m", t));
    if (s.stato !== "annullata" && s.giorno >= P.oggi()) {
      var az = n("div", "ag-az"), msg = n("p", "g-err");
      az.appendChild(tasto("lc-b", s.stato === "no" ? "Correggi e rimanda" : "Cambia", function () { apri(s); }, "edit"));
      if (s.stato !== "no") az.appendChild(tasto("lc-b", "Annulla evento", function () {
        az.textContent = "";
        az.appendChild(n("p", "g-nota", "L'evento non si fa più?"));
        var si = tasto("lc-b forte", "Sì, annulla", function () {
          si.disabled = true;
          P.rpc("annulla_serata_proposta", { p_id: s.id }).then(function () { P.fatto(); }).catch(function () { si.disabled = false; msg.textContent = "Non è partita. Riprova."; });
        });
        az.appendChild(si); az.appendChild(tasto("lc-b", "No, resta", function () { P.fatto(true); })); si.focus();
      }));
      r.appendChild(az); r.appendChild(msg);
    }
    c.appendChild(r); return c;
  }
  // In un locale: un organizzatore dice che la sua serata è qui.
  function daConfermare(s) {
    var c = n("div", "lc-card ag-chiede"); c.appendChild(riga(s));
    var r = n("div", "lc-row"); r.appendChild(n("div", "h", "Questo evento è da voi?"));
    r.appendChild(n("div", "m", s.chi + " vuole pubblicarlo su Kairos e scrive che si fa da voi."));
    var az = n("div", "ag-az"), msg = n("p", "g-err");
    [["Sì, è da noi", true, "lc-b forte"], ["No", false, "lc-b"]].forEach(function (d) {
      var b = tasto(d[2], d[0], function () {
        Array.prototype.forEach.call(az.children, function (x) { x.disabled = true; });
        P.rpc("conferma_serata_da_noi", { p_id: s.id, p_si: d[1] }).then(function () { P.fatto(); })
          .catch(function () { Array.prototype.forEach.call(az.children, function (x) { x.disabled = false; }); msg.textContent = "Non è partita. Riprova."; });
      }); az.appendChild(b);
    });
    r.appendChild(az); r.appendChild(msg); c.appendChild(r); return c;
  }
  // Disegna il tasto e le serate mandate. dati: { mie: [...], chieste: [...] }
  function sezione(box, dati) {
    if (!attivo()) return false;
    (dati && dati.chieste || []).forEach(function (s) { box.appendChild(daConfermare(s)); });
    box.appendChild(tasto("g-btn main", "Aggiungi un evento", function () { apri(); }, "piu"));
    var mie = (dati && dati.mie || []).filter(function (s) { return s.giorno >= P.oggi(); });
    if (mie.length) {
      var h = n("div", "g-sez"); h.appendChild(n("h2", null, "Aggiunti da " + (P.organizzatore() ? "te" : "voi"))); h.appendChild(n("span", null, String(mie.length))); box.appendChild(h);
      mie.forEach(function (s) { box.appendChild(carta(s)); });
    }
    return true;
  }

  // ---- Organizzatori: entrano con un codice via email ------------------------------------
  // via: { manda(email), verifica(email, codice), iscrivi(nome, telefono), entrato(), indietro() }
  function ingresso(box, via) {
    box.textContent = "";
    box.appendChild(n("h1", null, "Organizzi eventi?"));
    box.appendChild(n("p", "g-nota", "Aggiungili su Kairos, è gratis. Scrivi la tua email: ti mandiamo un codice per entrare, senza password."));
    var f = n("form", "g-form"), l = n("label", "bk-field"), em = n("input"); em.type = "email"; em.autocomplete = "email"; em.required = true;
    l.appendChild(n("span", null, "Email")); l.appendChild(em); f.appendChild(l);
    var err = n("p", "g-err"); err.setAttribute("role", "alert"); f.appendChild(err);
    var b = n("button", "g-btn main", "Mandami il codice"); b.type = "submit"; f.appendChild(b); box.appendChild(f);
    box.appendChild(tasto("g-btn link", "Ho un locale: entra con la password", via.indietro));
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = ""; b.disabled = true;
      var e = em.value.trim();
      via.manda(e).then(function () { codice(box, via, e); }).catch(function () { b.disabled = false; err.textContent = "Il codice non è partito. Controlla l'email e riprova tra poco."; });
    });
    setTimeout(function () { em.focus(); }, 0);
  }
  function codice(box, via, email) {
    box.textContent = "";
    box.appendChild(n("h1", null, "Scrivi il codice"));
    box.appendChild(n("p", "g-nota", "L'abbiamo mandato a " + email + ". Se non lo vedi, guarda nella posta indesiderata."));
    var f = n("form", "g-form"), i = n("input", "g-in ag-codice"); i.type = "text"; i.inputMode = "numeric"; i.autocomplete = "one-time-code"; i.maxLength = 10; i.setAttribute("aria-label", "Il codice ricevuto via email");
    f.appendChild(i); var err = n("p", "g-err"); err.setAttribute("role", "alert"); f.appendChild(err);
    var b = n("button", "g-btn main", "Entra"); b.type = "submit"; f.appendChild(b); box.appendChild(f);
    box.appendChild(tasto("g-btn link", "Cambia email", function () { ingresso(box, via); }));
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = "";
      if (!/^\d{6,10}$/.test(i.value.trim())) { err.textContent = "Scrivi tutti i numeri del codice."; i.focus(); return; }
      b.disabled = true;
      via.verifica(email, i.value.trim()).then(via.entrato).catch(function () { b.disabled = false; err.textContent = "Codice sbagliato o scaduto."; i.select(); });
    });
    setTimeout(function () { i.focus(); }, 0);
  }
  function iscrizione(box, via) {
    box.textContent = "";
    box.appendChild(n("h1", null, "Come ti chiami?"));
    box.appendChild(n("p", "g-nota", "Il tuo nome, o quello del gruppo o dell'azienda che organizza. Il telefono serve solo a noi, se c'è un dubbio su un evento."));
    var f = n("form", "g-form"), c = {};
    [["nome", "Nome di chi organizza", "text", "organization"], ["tel", "Telefono", "tel", "tel"]].forEach(function (d) {
      var l = n("label", "bk-field"), i = n("input"); i.type = d[2]; i.autocomplete = d[3]; i.maxLength = 80; l.appendChild(n("span", null, d[1])); l.appendChild(i); f.appendChild(l); c[d[0]] = i;
    });
    var err = n("p", "g-err"); err.setAttribute("role", "alert"); f.appendChild(err);
    var b = n("button", "g-btn main", "Continua"); b.type = "submit"; f.appendChild(b); box.appendChild(f);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = "";
      if (c.nome.value.trim().length < 2) { err.textContent = "Scrivi il nome di chi organizza."; c.nome.focus(); return; }
      if (c.tel.value.replace(/\D/g, "").length < 8) { err.textContent = "Scrivi un numero di telefono valido."; c.tel.focus(); return; }
      b.disabled = true;
      via.iscrivi(c.nome.value.trim(), c.tel.value.trim()).then(via.entrato).catch(function () { b.disabled = false; err.textContent = "Non salvato. Riprova."; });
    });
    setTimeout(function () { c.nome.focus(); }, 0);
  }
  function attivo() { return !!P && getComputedStyle(document.documentElement).getPropertyValue("--aggiungi").trim() === "1"; }

  window.KairosAggiungi = {
    // Per manda.js (il modulo del sito): stessa foto più piccola, stessi tipi, stesso limite di giorni.
    prepara: function (file) { return prepara(file).then(function (f) { return { foto: f, mini: mini.dati }; }); }, pulisci: pulisci, categorie: CATEGORIE, daOra: daOra, giorni: GIORNI_AVANTI,
    collega: function (ponte) { P = ponte; }, attivo: attivo, sezione: sezione, ingresso: ingresso, iscrizione: iscrizione, chiudi: chiudi,
    aperto: function () { return !!foglio; }
  };
})();
