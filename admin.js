/* Kairos · pagina admin (14/12). Dario corregge le serate dal telefono.
   Le correzioni vanno in Supabase (correzioni_admin); il bot le legge al giro dopo.
   Regole: i dati delle serate si scrivono solo con textContent (mai come HTML);
   nessun segreto qui: solo la chiave pubblica di Supabase e il login di Dario. */
(function () {
  "use strict";
  var M = window.KairosMandati || null;
  var AV = window.KairosAvvisi || null;
  var URL_SB = "https://mjpyyvculoxcpdsymezd.supabase.co";
  var KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw";
  var SKEY = "kairos_admin_sessione";
  var FOGLIO = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?single=true&output=csv&gid=";
  var CORREZIONI_CSV = FOGLIO + "2", INDIRIZZI_CSV = FOGLIO + "5";
  var CATEGORIE = [["day", "Giorno"], ["aperitivo", "Aperitivo & cena"], ["night", "Dopocena & notte"],
    ["club", "Club"], ["cultura", "Cultura"], ["cinema", "Cinema"]];
  // Generi: il catalogo è il pacchetto generi.js (17/12), lo stesso dell'app.
  var KG = window.KairosGeneri || null;
  var SITO_IMG = /^https:\/\/kairosolbia\.it\/data\/img\/([A-Za-z0-9._-]+)$/;
  var IG_POST = /^https?:\/\/(www\.|m\.)?instagram\.com\/([\w.]+\/)?(p|reel|reels|tv)\/[\w-]{5,40}/i;
  var MAX_LATO = 1200, QUALITA = 0.85, MAX_FILE = 30 * 1024 * 1024, MAX_JPEG = 5 * 1024 * 1024;

  var box = document.getElementById("ad");
  var sess = null;
  var st = { data: null, serate: [], perId: {}, admin: {}, foglio: {}, livelli: {}, controlli: {},
             filtro: "oggi", cerca: "", aperta: null, scroll: 0,
             vista: "oggi", visti: {}, localiAdmin: {}, erroriV3: [] };

  try { sess = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { sess = null; }
  function salvaSess() { try { if (sess) localStorage.setItem(SKEY, JSON.stringify(sess)); else localStorage.removeItem(SKEY); } catch (e) {} }

  // ---- piccoli aiuti -------------------------------------------------------
  function n(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  function bottone(cls, text, fn) { var b = n("button", cls, text); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  var ICONE = {
    cerca: ["M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14", "M20 20l-4-4"],
    indietro: ["M15 5l-7 7l7 7"],
    foto: ["M4 6h16v12H4z", "M4 15l5-5l4 4l3-3l4 4", "M15.5 9.5h.01"],
    link: ["M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1", "M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"],
    togli: ["M6 6l12 12", "M18 6L6 18"],
    esci: ["M14 4h5v16h-5", "M10 8l-4 4l4 4", "M6 12h10"],
    chiave: ["M8 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8", "M11 13l9-9", "M17 7l3 3", "M15 9l2 2"],
    "v-oggi": ["M3 11l9-7l9 7", "M5 10v10h14V10"],
    "v-serate": ["M8 6h13", "M8 12h13", "M8 18h13", "M4 6h.01", "M4 12h.01", "M4 18h.01"],
    "v-locali": ["M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z", "M12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5"],
    "v-pren": ["M3 5h18v16H3z", "M3 10h18", "M8 3v4", "M16 3v4"],
    "v-numeri": ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"]
  };
  function icona(nome) {
    var ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "20"); s.setAttribute("height", "20");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    s.setAttribute("class", "ad-ic");
    (ICONE[nome] || []).forEach(function (d) { var p = document.createElementNS(ns, "path"); p.setAttribute("d", d); s.appendChild(p); });
    return s;
  }
  // "Oggi" è la serata: cambia alle 05:00 (come in gestione.html e nel bot).
  function oggi() { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - 5 * 3600000)); } catch (e) { return new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); } }
  function addGiorni(iso, k) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); }
  function nomeGiorno(iso) {
    var o = oggi();
    if (iso === o) return "Oggi";
    if (iso === addGiorni(o, 1)) return "Domani";
    try { var t = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z")); return t.charAt(0).toUpperCase() + t.slice(1); } catch (e) { return iso; }
  }
  function quando(ts) {
    if (!ts) return "";
    var d = new Date(ts); if (isNaN(d)) return "";
    var ora = "", giorno = "";
    try {
      ora = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
      giorno = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(d);
    } catch (e) { return ""; }
    var oggiCal = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
    if (giorno === oggiCal) return "oggi alle " + ora;
    if (giorno === addGiorni(oggiCal, -1)) return "ieri alle " + ora;
    return nomeGiorno(giorno).toLowerCase() + " alle " + ora;
  }
  function vuoto(v) { return v == null || String(v).trim() === ""; }
  function testo(v) { return vuoto(v) ? null : String(v).trim(); }
  function maiuscolo(v) { return String(v || "").trim().toUpperCase(); }

  // ---- CSV dei fogli pubblicati --------------------------------------------
  function parseCSV(t) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function righeFoglio(url) {
    return fetch(url + "&t=" + Date.now(), { cache: "no-store", credentials: "omit" }).then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) {
        var rows = parseCSV(t || ""), head = (rows.shift() || []).map(function (h) { return String(h).trim(); });
        return rows.map(function (r) { var o = {}; head.forEach(function (h, i) { o[h] = String(r[i] || "").trim(); }); return o; });
      }).catch(function () { return null; });
  }
  function json(url) {
    return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }

  // ---- Supabase ------------------------------------------------------------
  function auth(path, body) {
    return fetch(URL_SB + "/auth/v1/" + path, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) { var e = new Error(b.error_description || b.msg || b.message || "Accesso non riuscito"); e.stato = r.status; throw e; } return b; }); });
  }
  // Password: con il controllo «non sono un robot» acceso (umano.js) si aggiunge la prova.
  function authU(path, body) { var U = window.KairosUmano; return U ? U.conProva(body).then(function (b) { return auth(path, b); }) : auth(path, body); }
  function tieni(b) { sess = { at: b.access_token, rt: b.refresh_token, exp: Date.now() + (b.expires_in || 3600) * 1000 }; salvaSess(); }
  function fresco() {
    if (!sess) return Promise.reject(new Error("fuori"));
    if (Date.now() < sess.exp - 120000) return Promise.resolve();
    return auth("token?grant_type=refresh_token", { refresh_token: sess.rt }).then(tieni)
      .catch(function (e) {
        // Senza rete o con il server fermo si resta dentro: si esce solo se l'accesso è rifiutato.
        if ([400, 401, 403].indexOf(e && e.stato) < 0) throw e;
        sess = null; salvaSess(); throw new Error("fuori");
      });
  }
  function api(method, path, body, extra) {
    return fresco().then(function () {
      var h = { apikey: KEY, Authorization: "Bearer " + sess.at };
      if (!(body instanceof Blob)) h["Content-Type"] = "application/json";
      Object.keys(extra || {}).forEach(function (k) { h[k] = extra[k]; });
      return fetch(URL_SB + path, { method: method, headers: h, body: body == null ? undefined : (body instanceof Blob ? body : JSON.stringify(body)) });
    }).then(function (r) {
      return r.text().then(function (t) {
        var b = null; try { b = t ? JSON.parse(t) : null; } catch (e) { b = null; }
        if (r.status === 401 || (r.status === 403 && /jwt|token/i.test(t))) { sess = null; salvaSess(); throw new Error("fuori"); }
        if (!r.ok) throw new Error((b && (b.message || b.msg || b.error)) || ("Errore " + r.status));
        return b;
      });
    });
  }
  function senzaRete(e) { return navigator.onLine === false || /fetch|network|load/i.test(String(e && e.message)); }
  function esci() { sess = null; salvaSess(); st.aperta = null; login(); }

  // ---- Accesso -------------------------------------------------------------
  function moduloAccesso(msg, fatto) {
    var f = n("form", "ad-card ad-form");
    function campo(lab, inp) { var l = n("label", "bk-field"); l.appendChild(n("span", null, lab)); l.appendChild(inp); return l; }
    var em = n("input"); em.type = "email"; em.autocomplete = "username"; em.required = true;
    var pw = n("input"); pw.type = "password"; pw.autocomplete = "current-password"; pw.required = true;
    f.appendChild(campo("Email", em)); f.appendChild(campo("Password", pw));
    var err = n("p", "ad-err", msg || ""); err.setAttribute("role", "alert"); f.appendChild(err);
    var b = n("button", "ad-btn main", "Entra"); b.type = "submit"; f.appendChild(b);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = ""; b.disabled = true; b.textContent = "Accesso…";
      authU("token?grant_type=password", { email: em.value.trim(), password: pw.value }).then(function (r) {
        tieni(r); return secondoPasso(f, fatto);
      }).catch(function (e) {
        err.textContent = /invalid/i.test(e.message) ? "Email o password sbagliate." : (senzaRete(e) ? "Senza connessione: riprova appena sei online." : e.message);
        b.disabled = false; b.textContent = "Entra";
      });
    });
    return f;
  }
  // Verifica in due passaggi (due-passaggi.js): se è attiva, dopo la password si chiede il codice del telefono.
  var D = window.KairosDuePassi;
  var viaD = { api: api, tieni: tieni, n: n, bottone: bottone };
  function secondoPasso(al_posto_di, fatto) {
    if (!D) { fatto(); return null; }
    return D.serve(viaD, sess.at).then(function (tel) {
      if (tel.length) al_posto_di.replaceWith(D.chiedi(viaD, tel, fatto)); else fatto();
    });
  }
  function login(msg) {
    senzaBarra();
    document.getElementById("who").textContent = "";
    box.textContent = "";
    box.appendChild(n("h1", "ad-h1", "Kairos Admin"));
    box.appendChild(n("p", "ad-sub", "Correzioni delle serate. Solo per chi gestisce Kairos."));
    box.appendChild(moduloAccesso(msg, avvia));
  }
  // Sessione scaduta mentre si modifica: si rientra sopra la scheda, i campi restano.
  function riaccedi() {
    return new Promise(function (ok, no) {
      var velo = n("div", "ad-velo"); velo.setAttribute("role", "dialog"); velo.setAttribute("aria-modal", "true");
      var dentro = n("div", "ad-velo-box");
      dentro.appendChild(n("h2", "ad-h2", "Sessione scaduta"));
      dentro.appendChild(n("p", "ad-sub", "Entra di nuovo: le modifiche restano come le hai lasciate."));
      dentro.appendChild(moduloAccesso("", function () {
        api("POST", "/rest/v1/rpc/e_admin", {}).then(function (si) {
          velo.remove();
          if (si === true) ok(); else { esci(); login("Accesso non consentito."); no(new Error("non admin")); }
        }).catch(function (e) { velo.remove(); no(e); });
      }));
      dentro.appendChild(bottone("ad-btn link", "Annulla", function () { velo.remove(); no(new Error("annullato")); }));
      velo.appendChild(dentro);
      document.body.appendChild(velo);
      var primo = velo.querySelector("input"); if (primo) primo.focus();
    });
  }
  function conAccesso(fn) {
    return fn().catch(function (e) { if (e && e.message === "fuori") return riaccedi().then(fn); throw e; });
  }

  function avvia() {
    box.textContent = "";
    box.appendChild(n("p", "ad-sub", "Carico le serate…"));
    api("POST", "/rest/v1/rpc/e_admin", {}).then(function (si) {
      if (si === true) return carica();
      // Il server dice no: o non è l'admin, o manca ancora il codice del telefono.
      function no() { sess = null; salvaSess(); login(D ? "Accesso non consentito." : "Accesso non consentito. Se usi il codice sul telefono, ricarica la pagina."); }
      if (!D) return no();
      return D.serve(viaD, sess.at).then(function (tel) {
        if (!tel.length) return no();
        senzaBarra(); box.textContent = "";
        box.appendChild(n("h1", "ad-h1", "Kairos Admin"));
        box.appendChild(D.chiedi(viaD, tel, avvia));
        box.appendChild(bottone("ad-btn link", "Esci", esci));
      });
    }).catch(function (e) {
      if (e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); return; }
      box.textContent = "";
      box.appendChild(n("p", "ad-err", senzaRete(e) ? "Senza connessione. Riprova appena sei online." : "Errore: " + e.message));
      box.appendChild(bottone("ad-btn", "Riprova", avvia));
    });
  }

  // ---- Dati ----------------------------------------------------------------
  function carica() {
    return Promise.all([
      json("data/events.json"),
      json("data/controlli.json").catch(function () { return null; }),
      api("GET", "/rest/v1/correzioni_admin?select=*"),
      righeFoglio(CORREZIONI_CSV),
      righeFoglio(INDIRIZZI_CSV),
      forse(rpc("admin_segnalazioni")),
      forse(rpc("admin_promemoria")),
      forse(rpc("admin_prenotazioni")),
      forse(rpc("admin_locali")),
      forse(rpc("admin_conti")),
      forse(api("GET", "/rest/v1/controlli_ok?select=eid,messaggio")),
      forse(api("GET", "/rest/v1/locali_admin?select=profilo,locandine,indirizzo")),
      forse(api("GET", "/rest/v1/statistiche_giorni?select=*&order=giorno.asc")),
      forse(rpc("admin_proposte")),
      forse(rpc("admin_errori")),
      forse(rpc("admin_errori_conti")),
      M ? M.carica() : null
    ]).then(function (r) {
      st.data = r[0] || {};
      st.controlli = (r[1] && r[1].serate) || {};
      st.admin = {};
      (r[2] || []).forEach(function (x) { st.admin[x.id] = x; });
      st.foglio = {}; st.foglioLetto = r[3] !== null;
      (r[3] || []).forEach(function (x) { if (x.ID) st.foglio[x.ID] = x; });
      st.livelli = {}; st.livelliLetti = r[4] !== null;
      (r[4] || []).forEach(function (x) {
        var slug = String(x["Instagram del locale"] || "").trim().replace(/^@/, "").toLowerCase();
        if (slug) st.livelli[slug] = maiuscolo(x.Locandine);
      });
      st.indirizzi = r[4];
      st.segnalazioni = r[5]; st.promemoria = r[6]; st.prenotazioni = r[7]; st.localiSb = r[8];
      st.conti = r[9] && r[9][0] ? r[9][0] : null;
      st.visti = {}; (r[10] || []).forEach(function (x) { st.visti[x.eid] = x.messaggio; });
      st.localiAdmin = {};
      (r[11] || []).forEach(function (x) {
        var slug = slugDi(x.profilo);
        st.localiAdmin[slug] = { locandine: x.locandine || null, indirizzo: x.indirizzo || null };
        // La scelta della pagina vale più del foglio anche per il permesso sulle locandine.
        if (x.locandine) st.livelli[slug] = x.locandine === "KAIROS" ? "" : x.locandine;
      });
      st.statistiche = r[12];
      st.proposte = r[13] || [];
      st.errori = r[14]; st.erroriConti = r[15] && r[15][0] ? r[15][0] : null;
      st.erroriV3 = [];
      [[5, "segnalazioni"], [6, "promemoria"], [7, "prenotazioni"], [8, "locali delle prenotazioni"], [12, "numeri"], [14, "errori dell'app"]]
        .forEach(function (x) { if (r[x[0]] === null) st.erroriV3.push(x[1]); });
      costruisci();
      // Dal link dell'avviso (admin.html#errori) si apre subito la pagina degli errori.
      if (location.hash === "#errori") { try { history.replaceState(null, "", location.pathname); } catch (e) {} vistaErrori(); }
      else if (st.aperta && st.perId[st.aperta]) apri(st.perId[st.aperta]); else mostra(st.vista);
    });
  }
  function costruisci() {
    var d = st.data, visti = {}, out = [];
    function aggiungi(lista, gruppo) {
      (lista || []).forEach(function (e) {
        if (!e || !e.eid || !e.title || e.kind === "demo") return;
        var s = visti[e.eid];
        if (!s) {
          var day = e.day || (gruppo === "oggi" ? d.date : String(e.start || "").slice(0, 10));
          s = visti[e.eid] = { eid: e.eid, e: e, day: day, ora: (e.times && e.times[0]) || "", gruppi: {} };
          out.push(s);
        }
        s.gruppi[gruppo] = true;
      });
    }
    aggiungi(d.events, "oggi"); aggiungi(d.weekend, "weekend"); aggiungi(d.month, "mese");
    out.sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : (a.ora || "99") < (b.ora || "99") ? -1 : (a.ora || "99") > (b.ora || "99") ? 1 : 0; });
    st.serate = out;
    st.perId = visti;
  }
  function passata(s) { return s.day < oggi(); }
  function nelFiltro(s) {
    if (st.filtro === "oggi") return s.gruppi.oggi || s.day === oggi();
    if (st.filtro === "weekend") return !!s.gruppi.weekend;
    return true;
  }
  function trovata(s) {
    var q = st.cerca.trim().toLowerCase();
    if (!q) return true;
    return [s.e.title, s.e.where, s.e.venue, s.e.section_label].join(" ").toLowerCase().indexOf(q) >= 0;
  }
  function haCorrezioneFoglio(eid) {
    var f = st.foglio[eid];
    if (!f) return false;
    return ["Titolo giusto", "Ora giusta", "Luogo giusto", "Categoria giusta", "Nascondi", "Con cena/pranzo", "Con cena", "Locandina", "Genere giusto"]
      .some(function (k) { return !vuoto(f[k]); });
  }

  // ---- Admin v3 (15/12): Oggi, Locali, Prenotazioni, Numeri ------------------
  var VISTE = [["oggi", "Oggi"], ["serate", "Serate"], ["locali", "Locali"], ["pren", "Prenotazioni"], ["numeri", "Numeri"]];
  var LIVELLI = [["SI", "Sempre le sue", "Mostriamo la locandina del locale."],
    ["PRENOTA", "Sue solo con Prenota", "La sua locandina solo sulle serate con Prenota."],
    ["KAIROS", "Locandina Kairos", "Non ha ancora dato il permesso: locandina Kairos."],
    ["NO", "Il locale ha detto no", "Sempre Kairos, anche se ne scegli una per la serata."]];
  var STATI = { in_attesa: ["In attesa", "oro", "in attesa", "in attesa"], confermata: ["Confermata", "verde", "confermata", "confermate"],
    rifiutata: ["Rifiutata", "rosso", "rifiutata", "rifiutate"], annullata: ["Annullata", "", "annullata", "annullate"],
    nessuna_risposta: ["Senza risposta", "", "senza risposta", "senza risposta"] };
  var FOGLIO_STATISTICHE = "https://docs.google.com/spreadsheets/d/1u8fgShSTKwfuqt8P4zSQQmCgd-GP-JGkwe9TM26Bc9Q/edit";
  var MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
  var MESI_LUNGHI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre",
    "ottobre", "novembre", "dicembre"];

  function rpc(nome, corpo) { return api("POST", "/rest/v1/rpc/" + nome, corpo || {}); }
  function forse(p) { return p.catch(function (e) { if (e && e.message === "fuori") throw e; return null; }); }
  function giornoCorto(iso) { var p = String(iso || "").slice(0, 10).split("-"); return p.length === 3 ? (+p[2]) + " " + MESI[+p[1] - 1] : ""; }
  function giornoIso(ts) { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(ts)); } catch (e) { return String(ts).slice(0, 10); } }
  // Come nel foglio: 1.233 e 13,7 (toLocaleString non mette il punto sotto 10.000).
  function numero(x, dec) {
    var t = Number(x).toFixed(dec || 0).split("."), i = t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return t[1] ? i + "," + t[1] : i;
  }
  function slugDi(v) { return String(v || "").trim().replace(/^@/, "").toLowerCase(); }
  function sezione(titolo, conto) {
    var h = n("div", "ad-sez"); h.appendChild(n("h2", null, titolo));
    if (conto != null) h.appendChild(n("span", null, String(conto)));
    return h;
  }
  function tag(testo, cls) { return n("span", "ad-tag2" + (cls ? " " + cls : ""), testo); }
  function torna(lab, fn) { var b = bottone("ad-btn link back", lab, fn); b.insertBefore(icona("indietro"), b.firstChild); return b; }
  function riquadri(voci) {
    var r = n("div", "ad-conti");
    voci.forEach(function (v) { var d = n("div"); d.appendChild(n("b", null, v[0])); d.appendChild(n("span", null, v[1])); r.appendChild(d); });
    return r;
  }
  function voceLista(titolo, sotto, extra, fn) {
    var c = n(fn ? "button" : "div", "ad-voce"); if (fn) { c.type = "button"; c.addEventListener("click", fn); }
    var t = n("span", "ad-voce-t"); t.appendChild(n("span", "ad-voce-tit", titolo));
    (Array.isArray(sotto) ? sotto : [sotto]).forEach(function (s) { if (s) t.appendChild(n("span", "ad-voce-m", s)); });
    c.appendChild(t);
    if (extra) c.appendChild(extra);
    return c;
  }
  function testata(titolo) {
    var testa = n("div", "ad-testa");
    testa.appendChild(n("h1", "ad-h1", titolo));
    var tasti = n("div", "ad-tasti");
    tasti.appendChild(bottone("ad-btn icon", null, cambiaPassword)).appendChild(icona("chiave"));
    tasti.lastChild.setAttribute("aria-label", "Password e verifica in due passaggi");
    tasti.appendChild(bottone("ad-btn icon", null, esci)).appendChild(icona("esci"));
    tasti.lastChild.setAttribute("aria-label", "Esci");
    testa.appendChild(tasti);
    return testa;
  }
  function pulisci(vista, titolo) {
    st.aperta = null; st.vista = vista;
    document.title = titolo + " · Kairos Admin";
    document.getElementById("who").textContent = "";
    box.textContent = "";
    barra();
  }

  // Barra in basso: si crea una volta, si aggiorna a ogni schermata.
  function barra() {
    var nav = document.getElementById("ad-nav");
    if (!nav) {
      nav = n("nav", "ad-nav"); nav.id = "ad-nav"; nav.setAttribute("aria-label", "Sezioni");
      VISTE.forEach(function (v) {
        var b = bottone("ad-nav-b", null, function () { st.scroll = 0; mostra(v[0]); window.scrollTo(0, 0); });
        b.dataset.vista = v[0];
        b.appendChild(icona("v-" + v[0])); b.appendChild(n("span", null, v[1]));
        var badge = n("span", "ad-badge"); badge.hidden = true; b.appendChild(badge);
        nav.appendChild(b);
      });
      document.body.appendChild(nav);
      document.body.classList.add("ad-con-nav");
    }
    nav.hidden = false;
    Array.prototype.forEach.call(nav.children, function (b) {
      var on = b.dataset.vista === st.vista;
      b.classList.toggle("on", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    var k = daControllare().length + (M ? M.quanti() : 0), badge = nav.querySelector('[data-vista="oggi"] .ad-badge');
    badge.textContent = k ? String(k) : ""; badge.hidden = !k;
    badge.setAttribute("aria-label", k + " da controllare");
  }
  function senzaBarra() { var nav = document.getElementById("ad-nav"); if (nav) nav.hidden = true; }
  function mostra(vista) {
    if (vista === "serate") elenco();
    else if (vista === "locali") vistaLocali();
    else if (vista === "pren") vistaPrenotazioni();
    else if (vista === "numeri") vistaNumeri();
    else vistaOggi();
  }

  // ---- Oggi ----
  function cercaSerata(titolo, giorno) {
    var t = String(titolo || "").trim().toLowerCase();
    for (var i = 0; i < st.serate.length; i++) {
      var s = st.serate[i];
      if (s.day === giorno && String(s.e.title).trim().toLowerCase() === t) return s;
    }
    return null;
  }
  function daControllare() {
    var out = [];
    Object.keys(st.controlli).forEach(function (eid) {
      var s = st.perId[eid], ok = st.visti[eid];
      if (!s || passata(s) || (ok != null && ok === st.controlli[eid])) return;
      out.push({ tipo: "bot", s: s, msg: st.controlli[eid] });
    });
    (st.segnalazioni || []).forEach(function (x) {
      if (x.giorno && x.giorno >= oggi()) out.push({ tipo: "utente", x: x, s: cercaSerata(x.evento_titolo, x.giorno) });
    });
    // Titolo e ora proposti da un locale nell'app dei locali: si approvano qui.
    (st.proposte || []).forEach(function (x) {
      if (!x.giorno || x.giorno >= oggi()) out.push({ tipo: "locale", x: x, s: st.perId[x.eid] || null });
    });
    return out;
  }
  var MOTIVI = { data_ora: "data e ora", luogo: "luogo", altro: "altro" };
  function vistaOggi() {
    pulisci("oggi", "Oggi");
    var o = oggi(), t = o;
    try { t = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(o + "T12:00:00Z")); } catch (e) { t = o; }
    box.appendChild(testata(t.charAt(0).toUpperCase() + t.slice(1)));
    var gen = st.data.generated_at ? new Date(st.data.generated_at) : null;
    var fresco = gen && !isNaN(gen) && (Date.now() - gen.getTime()) < 26 * 3600000;
    var giro = n("p", "ad-stato");
    giro.appendChild(n("span", "ad-stato-dot" + (fresco ? " ok" : "")));
    giro.appendChild(document.createTextNode(gen ? "Ultimo giro del bot " + quando(st.data.generated_at) + (fresco ? "" : " · più di un giorno fa") : "Ultimo giro del bot non noto"));
    box.appendChild(giro);
    rigaErrori();
    if (AV) AV.disegna(box);

    var dc = daControllare();
    box.appendChild(sezione("Da controllare", dc.length));
    if (!dc.length) box.appendChild(n("p", "ad-card ad-sub", "Niente da controllare."));
    dc.forEach(function (d) {
      var c = n("div", "ad-item");
      if (d.tipo === "bot") {
        c.appendChild(tag("DAL BOT", "oro"));
        c.appendChild(n("div", "ad-item-t", d.s.e.title));
        c.appendChild(n("div", "ad-item-m", [nomeGiorno(d.s.day), d.s.e.where].filter(Boolean).join(" · ")));
        c.appendChild(n("div", "ad-item-q", d.msg));
      } else if (d.tipo === "locale") {
        c.appendChild(tag("DAL LOCALE", "oro"));
        c.appendChild(n("div", "ad-item-t", d.x.titolo_attuale || (d.s && d.s.e.title) || "Serata"));
        c.appendChild(n("div", "ad-item-m", [nomeGiorno(d.x.giorno), d.x.locale].filter(Boolean).join(" · ")));
        if (d.x.titolo) c.appendChild(n("div", "ad-item-q", "Titolo: " + d.x.titolo));
        if (d.x.ora) c.appendChild(n("div", "ad-item-q", "Ora: " + (d.x.ora_attuale ? d.x.ora_attuale + " → " : "") + d.x.ora));
        if (d.x.nota) c.appendChild(n("div", "ad-item-q", "Nota: " + d.x.nota));
      } else {
        c.appendChild(tag("SEGNALAZIONE"));
        c.appendChild(n("div", "ad-item-t", d.x.evento_titolo || "Serata"));
        c.appendChild(n("div", "ad-item-m", [nomeGiorno(d.x.giorno), d.x.evento_luogo, MOTIVI[d.x.motivo] || d.x.motivo].filter(Boolean).join(" · ")));
        if (d.x.nota) c.appendChild(n("div", "ad-item-q", d.x.nota));
      }
      var az = n("div", "ad-item-az"), msg = n("p", "ad-msg");
      if (d.tipo === "locale") {
        var esito = function (ok) {
          return function (ev) {
            var b = ev.currentTarget, lab = b.textContent; b.disabled = true; b.textContent = "…";
            conAccesso(function () { return rpc("admin_proposta_esito", { p_id: d.x.id, p_ok: ok }); })
              .then(function () { return ok ? carica() : (st.proposte = st.proposte.filter(function (y) { return y.id !== d.x.id; }), vistaOggi()); })
              .catch(function (e) {
                b.disabled = false; b.textContent = lab;
                msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
              });
          };
        };
        az.appendChild(bottone("ad-btn main", "Approva", esito(true)));
        az.appendChild(bottone("ad-btn", "Rifiuta", esito(false)));
        c.appendChild(az); c.appendChild(msg);
        box.appendChild(c);
        return;
      }
      if (d.s) az.appendChild(bottone("ad-btn main", "Correggi", function () { st.ritorno = vistaOggi; st.ritornoLab = "Oggi"; apri(d.s); }));
      az.appendChild(bottone("ad-btn", d.tipo === "bot" ? "Va bene così" : "Gestita", function (ev) {
        var b = ev.currentTarget; b.disabled = true; b.textContent = "…";
        var fatto = d.tipo === "bot"
          ? conAccesso(function () { return api("POST", "/rest/v1/controlli_ok", { eid: d.s.eid, messaggio: d.msg }, { Prefer: "resolution=merge-duplicates" }); })
            .then(function () { st.visti[d.s.eid] = d.msg; })
          : conAccesso(function () { return rpc("admin_segnalazioni_gestite", { ids: [d.x.id] }); })
            .then(function () { st.segnalazioni = st.segnalazioni.filter(function (y) { return y.id !== d.x.id; }); });
        fatto.then(function () { vistaOggi(); }).catch(function (e) {
          b.disabled = false; b.textContent = d.tipo === "bot" ? "Va bene così" : "Gestita";
          msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        });
      }));
      c.appendChild(az); c.appendChild(msg);
      box.appendChild(c);
    });

    if (M) M.disegna(box);

    var nOggi = 0, nWe = 0, nMese = 0, kWe = 0, lWe = 0;
    st.serate.forEach(function (s) {
      if (s.gruppi.oggi || s.day === o) nOggi++;
      if (s.gruppi.mese) nMese++;
      if (s.gruppi.weekend) {
        nWe++;
        var img = String(s.e.image || "");
        if (img && (img === s.e.kairos || /(^|\/)k-[^\/]*$/.test(img.split("?")[0]))) kWe++; else if (img) lWe++;
      }
    });
    var attesa = (st.prenotazioni || []).filter(function (p) { return p.stato === "in_attesa"; }).length;
    box.appendChild(riquadri([[String(nOggi), "oggi"], [String(nWe), "weekend"], [String(nMese), "30 giorni"],
      [st.prenotazioni ? String(attesa) : "—", "prenot. in attesa"]]));
    if (nWe) box.appendChild(n("p", "ad-nota ad-stretta", "Locandine del weekend: " + kWe + " Kairos, " + lWe + " del locale."));

    var pm = st.promemoria || [];
    if (pm.length) {
      box.appendChild(sezione("Promemoria in coda", pm.length));
      var l = n("div", "ad-elenco");
      pm.forEach(function (p) {
        var invio = p.ora && /^\d\d:\d\d$/.test(p.ora) ? ("0" + Math.max(0, +p.ora.slice(0, 2) - 2)).slice(-2) + p.ora.slice(2) : "";
        l.appendChild(voceLista(p.titolo, "Serata del " + giornoCorto(p.giorno) + (p.ora ? " alle " + p.ora : "") + (invio ? " · parte il " + (+p.giorno.slice(8, 10)) + " alle " + invio : "")));
      });
      box.appendChild(l);
    }

    var vecchie = (st.segnalazioni || []).filter(function (x) { return !x.giorno || x.giorno < o; });
    if (vecchie.length) {
      box.appendChild(sezione("Segnalazioni su serate passate", vecchie.length));
      var lv = n("div", "ad-elenco");
      vecchie.forEach(function (x) {
        lv.appendChild(voceLista(x.evento_titolo || "Serata", [giornoCorto(x.giorno), MOTIVI[x.motivo] || x.motivo, x.nota ? "«" + x.nota + "»" : ""].filter(Boolean).join(" · ")));
      });
      box.appendChild(lv);
      box.appendChild(n("p", "ad-nota ad-stretta", "Le serate sono finite: non serve più correggerle, ma le note aiutano a capire cosa sbaglia il bot."));
      var msgA = n("p", "ad-msg");
      box.appendChild(bottone("ad-btn ad-sx", "Archivia le " + vecchie.length + " passate", function (ev) {
        var b = ev.currentTarget; b.disabled = true; b.textContent = "Archivio…";
        conAccesso(function () { return rpc("admin_segnalazioni_gestite", { ids: vecchie.map(function (x) { return x.id; }) }); })
          .then(function () {
            var via = {}; vecchie.forEach(function (x) { via[x.id] = 1; });
            st.segnalazioni = st.segnalazioni.filter(function (y) { return !via[y.id]; });
            vistaOggi();
          }).catch(function (e) {
            b.disabled = false; b.textContent = "Archivia le " + vecchie.length + " passate";
            msgA.className = "ad-msg ad-err"; msgA.textContent = "Non archiviate: " + (senzaRete(e) ? "senza connessione" : e.message);
          });
      }));
      box.appendChild(msgA);
    }
    if (st.erroriV3.length) box.appendChild(n("p", "ad-avviso", "Non letti: " + st.erroriV3.join(", ") + ". Riapri la pagina per riprovare."));
  }

  // ---- Errori dell'app (17/12) ----
  // L'app manda gli errori a Supabase (web/errori.js). Qui si vedono in parole, uno per problema.
  var PARTI_ERRORE = { pannello: "Pannello della serata", condividi: "Condividi", storia: "Cartolina Storia",
    cinema: "Cinema", evidenza: "In evidenza", weekend: "Weekend", mese: "Mese", viste: "Oggi · Weekend · Mese",
    salvate: "Le mie serate", promemoria: "Promemoria", installa: "Metti Kairos sul telefono", lista: "Lista delle serate",
    prenota: "Prenota", ciandiamo: "«Ci andiamo?»", tema: "Tema chiaro e scuro", locali: "Kairos Locali", app: "App", altro: "Altro" };
  function parteErrore(x) { return PARTI_ERRORE[x.parte] || "App"; }
  function tornato(x) { return x.stato === "risolto" && x.stato_at && new Date(x.ultimo_at) > new Date(x.stato_at); }
  function daGuardareErr(x) { return !x.stato || tornato(x); }
  function erroriAperti() { return (st.errori || []).filter(daGuardareErr); }
  function volte(k, un, molti) { return k + " " + (k === 1 ? un : molti); }
  function rigaErrori() {
    if (!st.errori) return;
    var nuovi = erroriAperti().filter(function (x) { return +x.volte_24h > 0; })
      .sort(function (a, b) { return b.volte_24h - a.volte_24h; });
    if (!nuovi.length) {
      var r = bottone("ad-stato ad-stato-b", null, vistaErrori);
      r.appendChild(n("span", "ad-stato-dot ok"));
      r.appendChild(document.createTextNode("App: nessun errore nelle ultime 24 ore"));
      r.appendChild(n("span", "ad-apri", "Vedi"));
      box.appendChild(r);
      return;
    }
    var x = nuovi[0], c = bottone("ad-item ad-item-b", null, vistaErrori);
    var su = n("span", "ad-item-su");
    su.appendChild(tag("APP · " + (nuovi.length === 1 ? "1 ERRORE" : nuovi.length + " ERRORI"), "rosso"));
    su.appendChild(n("span", "ad-apri", "Vedi"));
    c.appendChild(su);
    c.appendChild(n("span", "ad-item-t", parteErrore(x)));
    c.appendChild(n("span", "ad-item-m", volte(+x.volte_24h, "volta", "volte") + " · " + volte(+x.telefoni_24h, "telefono", "telefoni") + " · ultima " + quando(x.ultimo_at)));
    box.appendChild(c);
  }
  function vistaErrori() {
    pulisci("oggi", "Errori dell'app");
    box.appendChild(torna("Oggi", vistaOggi));
    box.appendChild(n("h1", "ad-h1 ad-tit", "Errori dell'app"));
    if (!st.errori) { box.appendChild(n("p", "ad-avviso", "Non sono riuscito a leggere gli errori. Riapri la pagina per riprovare.")); return; }
    var aperti = erroriAperti(), visti = (st.errori || []).filter(function (x) { return !daGuardareErr(x); });
    var k = st.erroriConti || {}, stato = n("p", "ad-stato");
    stato.appendChild(n("span", "ad-stato-dot" + (aperti.length ? "" : " ok")));
    stato.appendChild(document.createTextNode(aperti.length ? "Ultimi 7 giorni · " + volte(aperti.length, "problema da guardare", "problemi da guardare") : "Ultimi 7 giorni · niente da guardare"));
    box.appendChild(stato);
    var ap = +k.aperture || 0;
    box.appendChild(riquadri([
      [k.errori != null ? numero(k.errori) : "—", "errori in 24 ore"],
      [k.telefoni != null ? numero(k.telefoni) : "—", "telefoni"],
      [k.ms_mediana != null ? numero(k.ms_mediana / 1000, 1) + " s" : "—", "apertura tipica"],
      [ap ? numero(100 * (+k.aperture_con_errore || 0) / ap, 1) + "%" : "—", "aperture con errore"]]));

    box.appendChild(sezione("Da guardare", aperti.length));
    if (!aperti.length) box.appendChild(n("p", "ad-card ad-sub", "Nessun errore da guardare."));
    aperti.forEach(function (x) {
      var c = n("div", "ad-item");
      var nuovo = Date.now() - new Date(x.primo_at).getTime() < 24 * 3600000;
      c.appendChild(tag(tornato(x) ? "TORNATO" : nuovo ? "NUOVO" : "APERTO", "rosso"));
      c.appendChild(n("div", "ad-item-t", parteErrore(x)));
      c.appendChild(n("div", "ad-item-m", [[x.telefono, x.browser].filter(Boolean).join(", "), x.versione ? "versione " + x.versione : ""].filter(Boolean).join(" · ")));
      c.appendChild(n("div", "ad-item-q", "Ultime 24 ore: " + volte(+x.volte_24h, "volta", "volte") + " su " + volte(+x.telefoni_24h, "telefono", "telefoni") +
        " · in 7 giorni: " + volte(+x.volte_7g, "volta", "volte") + " · prima " + quando(x.primo_at) + ", ultima " + quando(x.ultimo_at)));
      c.appendChild(n("div", "ad-item-q ad-mono", x.messaggio + (x.file ? " · " + x.file + (x.riga ? ":" + x.riga : "") : "")));
      var az = n("div", "ad-item-az"), msg = n("p", "ad-msg");
      az.appendChild(bottone("ad-btn main", "Risolto", cambiaStatoErr(x, "risolto", msg)));
      az.appendChild(bottone("ad-btn", "Ignora", cambiaStatoErr(x, "ignorato", msg)));
      c.appendChild(az); c.appendChild(msg);
      box.appendChild(c);
    });
    if (visti.length) {
      box.appendChild(sezione("Già visti", visti.length));
      var l = n("div", "ad-elenco");
      visti.forEach(function (x) {
        var msg = n("p", "ad-msg"), b = bottone("ad-btn ad-mini", "Riapri", cambiaStatoErr(x, "", msg));
        l.appendChild(voceLista(parteErrore(x), [x.messaggio, volte(+x.volte_7g, "volta", "volte") + " in 7 giorni · " + (x.stato === "ignorato" ? "ignorato " : "risolto ") + quando(x.stato_at)], b));
        l.appendChild(msg);
      });
      box.appendChild(l);
    }
    box.appendChild(n("p", "ad-nota ad-stretta", "Si salva solo cosa si è rotto, dove, su che telefono e a che ora. Niente nomi, niente numeri, niente dati personali. Gli errori si cancellano dopo 30 giorni."));
  }
  function cambiaStatoErr(x, stato, msg) {
    return function (ev) {
      var b = ev.currentTarget, lab = b.textContent, y = window.scrollY; b.disabled = true; b.textContent = "…";
      conAccesso(function () { return rpc("admin_errore_stato", { p_firma: x.firma, p_stato: stato }); })
        .then(function () {
          x.stato = stato || null; x.stato_at = stato ? new Date().toISOString() : null;
          vistaErrori(); window.scrollTo(0, y);
        }).catch(function (e) {
          b.disabled = false; b.textContent = lab;
          msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        });
    };
  }

  // ---- Locali ----
  function localeDi(slug) {
    var ls = st.localiSb || [];
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i];
      if (slugDi(l.slug) === slug || (l.profili || []).map(slugDi).indexOf(slug) >= 0) return l;
    }
    return null;
  }
  function livelloFoglio(v) { v = maiuscolo(v); return v === "SÌ" || v === "SI" || v === "SÍ" ? "SI" : v === "PRENOTA" ? "PRENOTA" : v === "NO" ? "NO" : "KAIROS"; }
  function costruisciLocali() {
    var out = [], visti = {};
    (st.indirizzi || []).forEach(function (r) {
      var slug = slugDi(r["Instagram del locale"]);
      if (!slug || visti[slug]) return;
      visti[slug] = 1;
      out.push({ slug: slug, nome: r.Nome || slug, indirizzo: r.Indirizzo || "", paese: r.Paese || "", note: r["Note (da dove viene l'indirizzo)"] || "",
                 foglio: livelloFoglio(r.Locandine) });
    });
    Object.keys(st.localiAdmin).forEach(function (slug) {
      if (!visti[slug]) out.push({ slug: slug, nome: slug, indirizzo: "", paese: "", note: "", foglio: "KAIROS" });
    });
    out.forEach(function (l) {
      var a = st.localiAdmin[l.slug] || {};
      l.admin = a;
      l.livello = a.locandine || l.foglio;
      l.via = a.indirizzo || l.indirizzo;
      l.daCompletare = !a.indirizzo && /da completare/i.test(l.note);
      l.serate = st.serate.filter(function (s) { return !passata(s) && slugDi(s.e.venue) === l.slug; });
      l.sb = localeDi(l.slug);
    });
    out.sort(function (a, b) { return b.serate.length - a.serate.length || a.nome.localeCompare(b.nome, "it"); });
    return out;
  }
  function testoPrenota(l) { return !l.sb ? "senza Prenota" : l.sb.tutte ? "Prenota su tutte le serate" : "Prenota sulle serate scelte"; }
  function testoLivello(v) { for (var i = 0; i < LIVELLI.length; i++) if (LIVELLI[i][0] === v) return LIVELLI[i][1]; return v; }
  function salvaLocale(slug, campi) {
    var corpo = { profilo: slug };
    Object.keys(campi).forEach(function (k) { corpo[k] = campi[k]; });
    return conAccesso(function () {
      return api("POST", "/rest/v1/locali_admin?on_conflict=profilo", corpo, { Prefer: "resolution=merge-duplicates,return=representation" });
    }).then(function (righe) {
      var r = (righe && righe[0]) || corpo;
      st.localiAdmin[slug] = { locandine: r.locandine || null, indirizzo: r.indirizzo || null };
      var l = st.localiAdmin[slug];
      // Il permesso nella scheda di una serata usa subito la scelta nuova.
      if (l.locandine) st.livelli[slug] = l.locandine === "KAIROS" ? "" : l.locandine;
    });
  }
  function modificaIndirizzo(l, dopo) {
    var d = n("div", "ad-ind");
    var inp = n("input"); inp.type = "text"; inp.value = l.via || ""; inp.autocomplete = "off"; inp.maxLength = 200;
    inp.setAttribute("aria-label", "Indirizzo di " + l.nome); inp.placeholder = "Via e numero, CAP, paese";
    d.appendChild(inp);
    var az = n("div", "ad-item-az"), msg = n("p", "ad-msg");
    az.appendChild(bottone("ad-btn main", "Salva indirizzo", function (ev) {
      var v = inp.value.trim(), b = ev.currentTarget;
      if (v.length < 3) { msg.className = "ad-msg ad-err"; msg.textContent = "Scrivi almeno via e paese."; return; }
      b.disabled = true; b.textContent = "Salvo…";
      salvaLocale(l.slug, { indirizzo: v }).then(function () {
        msg.className = "ad-msg ad-ok"; msg.textContent = "Salvato · vale dal prossimo giro del bot.";
        b.disabled = false; b.textContent = "Salva indirizzo";
        if (dopo) dopo();
      }).catch(function (e) {
        b.disabled = false; b.textContent = "Salva indirizzo";
        msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
      });
    }));
    var maps = n("a", "ad-btn", "Apri in Maps"); maps.target = "_blank"; maps.rel = "noopener noreferrer";
    function link() { maps.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([l.nome, inp.value || l.paese].join(", ")); }
    inp.addEventListener("input", link); link();
    az.appendChild(maps);
    d.appendChild(az); d.appendChild(msg);
    return d;
  }
  function vistaLocali() {
    pulisci("locali", "Locali");
    box.appendChild(testata("Locali"));
    if (st.indirizzi === null) box.appendChild(n("p", "ad-avviso", "Foglio «Indirizzi locali» non letto: riapri la pagina per riprovare."));
    var tutti = costruisciLocali();
    var cerca = n("label", "ad-cerca"); cerca.appendChild(icona("cerca"));
    var inp = n("input"); inp.type = "search"; inp.placeholder = "Cerca un locale"; inp.value = st.cercaLoc || "";
    inp.setAttribute("aria-label", "Cerca un locale"); inp.autocomplete = "off";
    cerca.appendChild(inp); box.appendChild(cerca);
    var filtri = [["tutti", "Tutti", tutti.length], ["serate", "Con serate", tutti.filter(function (l) { return l.serate.length; }).length],
      ["indirizzo", "Indirizzo da completare", tutti.filter(function (l) { return l.daCompletare; }).length]];
    var chips = n("div", "ad-chips ad-scorre"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Quali locali");
    filtri.forEach(function (f) {
      var b = bottone("ad-chip", f[1] + " " + f[2], function () { st.filtroLoc = f[0]; vistaLocali(); });
      b.setAttribute("aria-pressed", String((st.filtroLoc || "tutti") === f[0]));
      chips.appendChild(b);
    });
    box.appendChild(chips);
    var lista = n("div", "ad-elenco");
    box.appendChild(lista);
    function disegna() {
      lista.textContent = "";
      var q = (st.cercaLoc || "").trim().toLowerCase(), filtro = st.filtroLoc || "tutti";
      var vis = tutti.filter(function (l) {
        if (filtro === "serate" && !l.serate.length) return false;
        if (filtro === "indirizzo" && !l.daCompletare) return false;
        return !q || (l.nome + " " + l.slug + " " + l.via).toLowerCase().indexOf(q) >= 0;
      });
      if (!vis.length) lista.appendChild(voceLista(q ? "Nessun locale con questo nome." : "Nessun locale qui.", ""));
      vis.forEach(function (l) {
        var k = l.serate.length;
        var riga = n("div", "ad-voce-box");
        var v = voceLista(l.nome, [k + (k === 1 ? " serata" : " serate") + " in 30 giorni · " + testoPrenota(l) + " · " + testoLivello(l.livello).toLowerCase()],
          n("span", "ad-freccia", "›"), function () { st.scroll = window.scrollY; schedaLocale(l.slug); });
        riga.appendChild(v);
        if (l.daCompletare) {
          var r = n("div", "ad-voce-ind");
          r.appendChild(n("span", "ad-oro", "Indirizzo da completare"));
          var apriB = bottone("ad-btn link", "Completa", function () { apriB.replaceWith(modificaIndirizzo(l, function () { l.daCompletare = false; })); });
          r.appendChild(apriB);
          riga.appendChild(r);
        }
        lista.appendChild(riga);
      });
    }
    inp.addEventListener("input", function () { st.cercaLoc = inp.value; disegna(); });
    disegna();
    window.scrollTo(0, st.scroll || 0);
  }
  function schedaLocale(slug) {
    var l = null;
    costruisciLocali().forEach(function (x) { if (x.slug === slug) l = x; });
    if (!l) { vistaLocali(); return; }
    pulisci("locali", l.nome);
    box.appendChild(torna("Locali", vistaLocali));
    box.appendChild(n("h1", "ad-h1 ad-tit", l.nome));
    box.appendChild(n("p", "ad-sub", [l.via, l.paese, "@" + l.slug].filter(Boolean).join(" · ")));
    if (l.daCompletare) box.appendChild(n("p", "ad-avviso", "Indirizzo da completare: nel foglio c'è scritto «" + (l.note.replace(/^\s*da completare\s*[:\-–]?\s*/i, "") || l.note) + "»."));

    // Locandine
    var cl = n("fieldset", "ad-card ad-scelte");
    cl.appendChild(n("legend", null, "Locandine nell'app"));
    var msgL = n("p", "ad-msg");
    LIVELLI.forEach(function (o) {
      var lab = n("label", "ad-scelta");
      var r = n("input"); r.type = "radio"; r.name = "livello"; r.value = o[0]; r.checked = l.livello === o[0];
      var t = n("span", "ad-scelta-t"); t.appendChild(n("span", null, o[1])); t.appendChild(n("small", "ad-nota", o[2]));
      lab.appendChild(r); lab.appendChild(t);
      r.addEventListener("change", function () {
        if (!r.checked) return;
        msgL.className = "ad-msg"; msgL.textContent = "Salvo…";
        salvaLocale(l.slug, { locandine: o[0] }).then(function () {
          msgL.className = "ad-msg ad-ok"; msgL.textContent = "Salvato · vale dal prossimo giro del bot.";
        }).catch(function (e) {
          msgL.className = "ad-msg ad-err"; msgL.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        });
      });
      cl.appendChild(lab);
    });
    cl.appendChild(n("p", "ad-nota", l.admin.locandine ? "Scelto qui: vale più del foglio (nel foglio: " + testoLivello(l.foglio).toLowerCase() + ")."
      : "Oggi lo decide la colonna «Locandine» del foglio. Se scegli qui, vale questa pagina."));
    cl.appendChild(msgL);
    box.appendChild(cl);

    // Indirizzo
    var ci = n("div", "ad-card ad-colonna");
    ci.appendChild(n("div", "ad-lab", "Indirizzo"));
    ci.appendChild(modificaIndirizzo(l));
    box.appendChild(ci);

    // Prenotazioni
    var cp = n("div", "ad-card ad-colonna");
    if (l.sb) {
      cp.appendChild(n("div", "ad-lab", "Account prenotazioni: " + l.sb.nome));
      var sw = n("label", "ad-switch");
      var cb = n("input"); cb.type = "checkbox"; cb.checked = !!l.sb.tutte;
      var tt = n("span", "ad-switch-t"); tt.appendChild(n("span", null, "Prenota su tutte le serate"));
      var spiega = n("small", "ad-nota");
      function aggiorna() { spiega.textContent = cb.checked ? "Ogni serata del locale ha Prenota." : "Prenota solo sulle serate con Prenota = SÌ."; }
      aggiorna(); tt.appendChild(spiega);
      sw.appendChild(tt); sw.appendChild(cb); sw.appendChild(n("span", "ad-switch-ui"));
      var msgP = n("p", "ad-msg");
      cb.addEventListener("change", function () {
        var v = cb.checked; cb.disabled = true; aggiorna();
        conAccesso(function () { return rpc("admin_locale_tutte", { lid: l.sb.id, tutte: v }); }).then(function () {
          l.sb.tutte = v; cb.disabled = false;
          msgP.className = "ad-msg ad-ok"; msgP.textContent = "Salvato · nell'app vale da subito, nella mail del giro dal prossimo.";
        }).catch(function (e) {
          cb.checked = !v; cb.disabled = false; aggiorna();
          msgP.className = "ad-msg ad-err"; msgP.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        });
      });
      cp.appendChild(sw); cp.appendChild(msgP);
      if (window.KairosPosti) cp.appendChild(window.KairosPosti.riquadro(l.sb.nome, {
        leggi: function () { return conAccesso(function () { return rpc("admin_posti", { lid: l.sb.id }); }); },
        salva: function (k) { return conAccesso(function () { return rpc("admin_posti_salva", { lid: l.sb.id, p_posti: k }); }); },
        giorno: nomeGiorno, senzaRete: senzaRete
      }));
      cp.appendChild(voceLista("WhatsApp del titolare", l.sb.whatsapp ? "Impostato" : "Non impostato"));
      cp.appendChild(voceLista("Accesso a gestione", l.sb.email ? "Email impostata" : "Email non impostata"));
      var altri = (l.sb.profili || []).concat([l.sb.slug]).map(slugDi).filter(function (p, i, a) { return p && p !== l.slug && a.indexOf(p) === i; });
      if (altri.length) cp.appendChild(n("p", "ad-nota", "Vale anche per @" + altri.join(", @") + "."));
    } else {
      cp.appendChild(n("div", "ad-lab", "Prenotazioni"));
      cp.appendChild(n("p", "ad-sub", "Questo locale non ha un account per le prenotazioni."));
    }
    box.appendChild(cp);

    box.appendChild(sezione("Prossime serate", l.serate.length));
    var ls = n("div", "ad-elenco");
    if (!l.serate.length) ls.appendChild(voceLista("Nessuna serata nei prossimi 30 giorni.", ""));
    l.serate.forEach(function (s) {
      var img = String(s.e.image || ""), kp = img && (img === s.e.kairos || /(^|\/)k-[^\/]*$/.test(img.split("?")[0]));
      ls.appendChild(voceLista(s.e.title, nomeGiorno(s.day) + (s.ora ? " · " + s.ora : "") + (img ? (kp ? " · locandina Kairos" : " · locandina del locale") : ""),
        n("span", "ad-freccia", "›"), function () { st.ritorno = function () { schedaLocale(slug); }; st.ritornoLab = l.nome; apri(s); }));
    });
    box.appendChild(ls);

    if (l.sb && st.prenotazioni) {
      var mie = st.prenotazioni.filter(function (p) { return p.locale_id === l.sb.id; });
      box.appendChild(sezione("Prenotazioni", mie.length));
      var conta = function (x) { return mie.filter(function (p) { return p.stato === x; }).length; };
      box.appendChild(riquadri(["confermata", "rifiutata", "annullata", "in_attesa"].map(function (x) {
        var k = conta(x); return [String(k), STATI[x][k === 1 ? 2 : 3]];
      })));
    }
    window.scrollTo(0, 0);
  }

  // ---- Prenotazioni ----
  function prova(p) { var l = (st.localiSb || []).filter(function (x) { return x.id === p.locale_id; })[0]; return !!(l && l.slug === "kairos_prova"); }
  function durata(ms) {
    var s = Math.round(ms / 1000);
    if (s < 60) return s + " secondi";
    var m = Math.round(s / 60); if (m < 60) return m === 1 ? "1 minuto" : m + " minuti";
    var h = Math.round(m / 60); return h === 1 ? "1 ora" : h + " ore";
  }
  function vistaPrenotazioni() {
    pulisci("pren", "Prenotazioni");
    box.appendChild(testata("Prenotazioni"));
    if (!st.prenotazioni) { box.appendChild(n("p", "ad-avviso", "Prenotazioni non lette: riapri la pagina per riprovare.")); return; }
    var conProve = !!st.conProve;
    var tutte = st.prenotazioni.filter(function (p) { return conProve || !prova(p); });
    var tempi = tutte.filter(function (p) { return p.risposta_at; }).map(function (p) { return new Date(p.risposta_at) - new Date(p.created_at); })
      .filter(function (x) { return x >= 0; }).sort(function (a, b) { return a - b; });
    var med = tempi.length ? (tempi.length % 2 ? tempi[(tempi.length - 1) / 2] : (tempi[tempi.length / 2 - 1] + tempi[tempi.length / 2]) / 2) : null;
    box.appendChild(riquadri([[String(tutte.length), "richieste"], [String(tutte.filter(function (p) { return p.stato === "in_attesa"; }).length), "in attesa"],
      [med == null ? "—" : med < 60000 ? "<1 min" : durata(med).replace(" minuti", " min").replace(" minuto", " min"), "risposta tipica"]]));
    var filtro = st.filtroPren || "tutte";
    var chips = n("div", "ad-chips ad-scorre"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Quali richieste");
    [["tutte", "Tutte"], ["in_attesa", "In attesa"], ["confermata", "Confermate"], ["rifiutata", "Rifiutate"], ["annullata", "Annullate"]].forEach(function (f) {
      var k = f[0] === "tutte" ? tutte.length : tutte.filter(function (p) { return p.stato === f[0]; }).length;
      if (!k && f[0] !== "tutte" && f[0] !== filtro) return;
      var b = bottone("ad-chip", f[1] + " " + k, function () { st.filtroPren = f[0]; vistaPrenotazioni(); });
      b.setAttribute("aria-pressed", String(filtro === f[0]));
      chips.appendChild(b);
    });
    box.appendChild(chips);
    var vis = tutte.filter(function (p) { return filtro === "tutte" || p.stato === filtro; });
    var gruppi = [], perChiave = {};
    vis.forEach(function (p) {
      var k = [p.locale_id, p.evento_data, p.orario, String(p.evento_titolo || "").trim().toLowerCase()].join("|");
      if (!perChiave[k]) { perChiave[k] = { p: p, righe: [] }; gruppi.push(perChiave[k]); }
      perChiave[k].righe.push(p);
    });
    var lista = n("div", "ad-elenco");
    if (!gruppi.length) lista.appendChild(voceLista("Nessuna richiesta qui.", ""));
    st.aperti = st.aperti || {};
    gruppi.forEach(function (g, i) {
      var p = g.p, k = [p.locale_id, p.evento_data, p.orario, p.evento_titolo].join("|");
      var conti = {}; g.righe.forEach(function (r) { conti[r.stato] = (conti[r.stato] || 0) + 1; });
      var riassunto = g.righe.length + (g.righe.length === 1 ? " richiesta" : " richieste") + Object.keys(STATI).filter(function (s) { return conti[s]; })
        .map(function (s) { return " · " + conti[s] + " " + STATI[s][conti[s] === 1 ? 2 : 3]; }).join("");
      var aperto = st.aperti[k] != null ? st.aperti[k] : (i === 0 || conti.in_attesa > 0);
      var freccia = n("span", "ad-freccia", aperto ? "⌃" : "⌄");
      var testa = voceLista(p.evento_titolo || "Serata", [[p.locale, nomeGiorno(p.evento_data), p.orario].filter(Boolean).join(" · "), riassunto], freccia, function () {
        st.aperti[k] = !aperto; var y = window.scrollY; vistaPrenotazioni(); window.scrollTo(0, y);
      });
      testa.classList.add("ad-gruppo"); testa.setAttribute("aria-expanded", String(aperto));
      lista.appendChild(testa);
      if (!aperto) return;
      g.righe.forEach(function (r) {
        var s = STATI[r.stato] || [r.stato, ""];
        var dopo = r.risposta_at ? " · risposta in " + durata(new Date(r.risposta_at) - new Date(r.created_at)) : "";
        var riga = n("div", "ad-voce-box ad-dentro");
        riga.appendChild(voceLista(r.persone + (r.persone === 1 ? " persona" : " persone") + (prova(r) ? " · prova" : ""),
          "Chiesta il " + giornoCorto(giornoIso(r.created_at)) + dopo, tag(s[0].toUpperCase(), s[1])));
        var contatto = n("div", "ad-contatto");
        var b = bottone("ad-btn link", "Mostra nome e telefono", function () {
          b.disabled = true; b.textContent = "…";
          conAccesso(function () { return rpc("admin_prenotazione_contatto", { pid: r.id }); }).then(function (x) {
            var c = (x && x[0]) || {};
            b.remove();
            contatto.appendChild(n("span", null, c.nome_cliente || "Nome non indicato"));
            if (c.telefono_cliente) {
              var a = n("a", "ad-link", c.telefono_cliente);
              a.href = "tel:" + String(c.telefono_cliente).replace(/[^\d+]/g, "");
              contatto.appendChild(a);
            }
            if (c.note) contatto.appendChild(n("span", "ad-nota", "Note: " + c.note));
          }).catch(function (e) { b.disabled = false; b.textContent = "Non letto · riprova"; if (senzaRete(e)) b.textContent = "Senza connessione · riprova"; });
        });
        contatto.appendChild(b);
        riga.appendChild(contatto);
        lista.appendChild(riga);
      });
    });
    box.appendChild(lista);
    var nProve = st.prenotazioni.filter(prova).length;
    if (nProve) {
      var sw = n("label", "ad-switch ad-card");
      var cb = n("input"); cb.type = "checkbox"; cb.checked = conProve;
      var t = n("span", "ad-switch-t"); t.appendChild(n("span", null, "Mostra prove"));
      t.appendChild(n("small", "ad-nota", nProve + " richieste di Kairos Prova" + (conProve ? "" : ", nascoste")));
      sw.appendChild(t); sw.appendChild(cb); sw.appendChild(n("span", "ad-switch-ui"));
      cb.addEventListener("change", function () { st.conProve = cb.checked; vistaPrenotazioni(); });
      box.appendChild(sw);
    }
    box.appendChild(n("p", "ad-nota", "Nome e telefono dei clienti restano nascosti: si vedono solo con «Mostra nome e telefono»."));
  }

  // ---- Numeri ----
  function media(lista, k) { var v = lista.map(function (x) { return x[k]; }).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; }
  function somma(lista, k) { var v = lista.map(function (x) { return x[k]; }).filter(function (x) { return x != null; }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) : null; }
  function grafico(giorni) {
    var ns = "http://www.w3.org/2000/svg", W = 326, H = 120;
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H); svg.setAttribute("class", "ad-graf");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Aperture della home al giorno dal " + giornoCorto(giorni[0].giorno) + " al " + giornoCorto(giorni[giorni.length - 1].giorno));
    var mx = Math.max.apply(null, giorni.map(function (g) { return g.aperture; }).concat([1])) * 1.05, bw = W / giorni.length, punti = [];
    giorni.forEach(function (g, i) {
      var h = g.aperture / mx * H, r = document.createElementNS(ns, "rect");
      r.setAttribute("x", (i * bw + Math.min(2, bw * 0.15)).toFixed(1)); r.setAttribute("y", (H - h).toFixed(1));
      r.setAttribute("width", Math.max(1, bw - 2 * Math.min(2, bw * 0.15)).toFixed(1)); r.setAttribute("height", h.toFixed(1));
      r.setAttribute("rx", "2"); r.setAttribute("class", "ad-graf-b");
      var tt = document.createElementNS(ns, "title"); tt.textContent = giornoCorto(g.giorno) + ": " + g.aperture; r.appendChild(tt);
      svg.appendChild(r);
      var fin = giorni.slice(Math.max(0, i - 6), i + 1), m = media(fin, "aperture");
      punti.push((i * bw + bw / 2).toFixed(1) + "," + (H - m / mx * H).toFixed(1));
    });
    var pl = document.createElementNS(ns, "polyline");
    pl.setAttribute("points", punti.join(" ")); pl.setAttribute("class", "ad-graf-l");
    svg.appendChild(pl);
    return svg;
  }
  function vistaNumeri() {
    pulisci("numeri", "Numeri");
    box.appendChild(testata("Numeri"));
    var g = (st.statistiche || []).slice().sort(function (a, b) { return a.giorno < b.giorno ? -1 : 1; });
    if (!g.length) {
      box.appendChild(n("p", "ad-avviso", st.statistiche === null ? "Numeri non letti: riapri la pagina per riprovare." : "Ancora nessun numero: arrivano con le statistiche di domattina."));
      return;
    }
    var ultimo = g[g.length - 1].giorno, mese = ultimo.slice(0, 7);
    var d = new Date(mese + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 1);
    var prima = d.toISOString().slice(0, 7);
    var gm = g.filter(function (x) { return x.giorno.slice(0, 7) === mese; }), gp = g.filter(function (x) { return x.giorno.slice(0, 7) === prima; });
    var nomeMese = MESI_LUNGHI[+mese.slice(5, 7) - 1], nomePrima = MESI_LUNGHI[+prima.slice(5, 7) - 1];
    box.appendChild(n("p", "ad-sub", nomeMese.charAt(0).toUpperCase() + nomeMese.slice(1) + " " + mese.slice(0, 4) + " · dati di GoatCounter, aggiornati ogni mattina (ultimo giorno: " + giornoCorto(ultimo) + ")"));
    var mm = media(gm, "aperture"), mp = media(gp, "aperture");
    var varia = mp ? Math.round((mm - mp) / mp * 100) : null;
    var r = riquadri([[numero(mm, 1), "aperture al giorno"], [numero(somma(gm, "aperture")), "aperture nel mese"],
      [numero(somma(gm, "interazioni") - somma(gm, "aperture")), "clic dentro l'app"]]);
    if (varia != null) {
      var sp = r.firstChild.lastChild;
      sp.appendChild(n("span", varia < 0 ? "ad-giu" : "ad-su", " " + (varia > 0 ? "+" : varia < 0 ? "−" : "") + Math.abs(varia) + "%"));
      sp.appendChild(document.createTextNode(" su " + nomePrima));
    }
    box.appendChild(r);

    var ult = g.slice(-30);
    var c = n("div", "ad-card");
    c.appendChild(n("div", "ad-lab", "Aperture della home · " + giornoCorto(ult[0].giorno) + " – " + giornoCorto(ult[ult.length - 1].giorno)));
    c.appendChild(grafico(ult));
    var asse = n("div", "ad-asse");
    asse.appendChild(n("span", null, giornoCorto(ult[0].giorno)));
    asse.appendChild(n("span", null, giornoCorto(ult[Math.floor((ult.length - 1) / 2)].giorno)));
    asse.appendChild(n("span", null, giornoCorto(ult[ult.length - 1].giorno)));
    c.appendChild(asse);
    var leg = n("div", "ad-leg");
    leg.appendChild(n("span", "ad-leg-b")); leg.appendChild(n("span", null, "aperture del giorno"));
    leg.appendChild(n("span", "ad-leg-l")); leg.appendChild(n("span", null, "media di 7 giorni"));
    c.appendChild(leg);
    box.appendChild(c);
    if (g.length >= 14) {
      var a7 = media(g.slice(-7), "aperture"), p7 = media(g.slice(-14, -7), "aperture");
      var fr = n("p", "ad-frase");
      fr.appendChild(document.createTextNode("Ultimi 7 giorni: "));
      fr.appendChild(n("b", null, numero(a7, 1) + " aperture al giorno"));
      var dv = p7 ? Math.round((a7 - p7) / p7 * 100) : 0;
      fr.appendChild(document.createTextNode(". I 7 giorni prima: " + numero(p7, 1) + ". " + (dv < 0 ? "È un calo del " + (-dv) + "%." : dv > 0 ? "È una crescita del " + dv + "%." : "Sono uguali.")));
      box.appendChild(fr);
    }
    var lista = n("div", "ad-card ad-righe");
    function riga(lab, val, nota) {
      var x = n("div", "ad-num"); x.appendChild(n("span", null, lab));
      var b = n("b", null, val); if (nota) b.appendChild(n("small", null, nota)); x.appendChild(b); lista.appendChild(x);
    }
    var fe = somma(gm, "fonti_esterne"), fp = somma(gp, "fonti_esterne");
    riga("Visite da fonti esterne", fe == null ? "—" : numero(fe), fp == null ? "" : nomePrima + " " + numero(fp));
    if (st.conti) riga("«Ci andiamo?» · gruppi creati", numero(st.conti.gruppi), numero(st.conti.risposte) + " risposte");
    var cd = somma(gm, "condividi"); riga("Condivisioni", cd == null ? "—" : numero(cd), "a " + nomeMese);
    if (st.prenotazioni) {
      var vere = st.prenotazioni.filter(function (p) { return !prova(p); });
      riga("Richieste di prenotazione", numero(vere.length), vere.filter(function (p) { return p.stato === "confermata"; }).length + " confermate, senza prove");
    }
    var pr = somma(gm, "prenota"); riga("Clic su Prenota", pr == null ? "—" : numero(pr), pr == null ? "si conta dal 15/12" : "a " + nomeMese);
    box.appendChild(lista);
    var f = n("a", "ad-btn ad-sx", "Locali contattati e costi: apri il foglio");
    f.href = FOGLIO_STATISTICHE; f.target = "_blank"; f.rel = "noopener noreferrer";
    box.appendChild(f);
  }

  // ---- Cambia password (15/12) ----------------------------------------------
  var MIN_PW = 10;
  function cambiaPassword() {
    st.scroll = window.scrollY;
    document.title = "Cambia password · Kairos Admin";
    box.textContent = "";
    var torna = bottone("ad-btn link back", "Indietro", function () { mostra(st.vista); }); torna.insertBefore(icona("indietro"), torna.firstChild);
    box.appendChild(torna);
    box.appendChild(n("h1", "ad-h1", "Cambia password"));
    box.appendChild(n("p", "ad-sub", "Almeno " + MIN_PW + " caratteri. Vale da subito, anche per entrare da altri telefoni."));
    var f = n("form", "ad-card ad-form"); f.noValidate = true;
    function campo(lab, inp) { var l = n("label", "bk-field"); l.appendChild(n("span", null, lab)); l.appendChild(inp); return l; }
    var p1 = n("input"); p1.type = "password"; p1.autocomplete = "new-password"; p1.minLength = MIN_PW;
    var p2 = n("input"); p2.type = "password"; p2.autocomplete = "new-password"; p2.minLength = MIN_PW;
    f.appendChild(campo("Nuova password", p1)); f.appendChild(campo("Ripeti la nuova password", p2));
    var vedi = n("label", "ad-vedi"); var cb = n("input"); cb.type = "checkbox";
    vedi.appendChild(cb); vedi.appendChild(n("span", null, "Mostra le password"));
    cb.addEventListener("change", function () { p1.type = p2.type = cb.checked ? "text" : "password"; });
    f.appendChild(vedi);
    var msg = n("p", "ad-msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite"); f.appendChild(msg);
    var b = n("button", "ad-btn main", "Cambia password"); b.type = "submit"; f.appendChild(b);
    box.appendChild(f);
    if (D) box.appendChild(D.riquadro(viaD));
    window.scrollTo(0, 0);
    p1.focus();
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      msg.className = "ad-msg ad-err";
      if (p1.value.length < MIN_PW) { msg.textContent = "Troppo corta: servono almeno " + MIN_PW + " caratteri."; p1.focus(); return; }
      if (p1.value !== p2.value) { msg.textContent = "Le due password non sono uguali."; p2.focus(); return; }
      msg.className = "ad-msg"; msg.textContent = ""; b.disabled = true; b.textContent = "Cambio…";
      conAccesso(function () { return api("PUT", "/auth/v1/user", { password: p1.value }); }).then(function () {
        p1.value = p2.value = "";
        msg.className = "ad-msg ad-ok"; msg.textContent = "Password cambiata. La prossima volta entra con quella nuova.";
        b.textContent = "Cambia password"; b.disabled = false;
      }).catch(function (e) {
        var t = String(e && e.message || "");
        msg.className = "ad-msg ad-err";
        if (t === "annullato") msg.textContent = "Non cambiata.";
        else if (/same|different from the old/i.test(t)) msg.textContent = "È uguale a quella di adesso: scegline un'altra.";
        else if (/weak|short|characters/i.test(t)) msg.textContent = "Password troppo debole: allungala o aggiungi numeri e simboli.";
        else if (/reauth/i.test(t)) msg.textContent = "Supabase chiede una conferma via email per cambiarla: cambiala dal pannello di Supabase.";
        else msg.textContent = senzaRete(e) ? "Senza connessione: riprova appena sei online." : "Non cambiata: " + t;
        b.textContent = "Cambia password"; b.disabled = false;
      });
    });
  }

  // ---- Elenco --------------------------------------------------------------
  function elenco() {
    st.aperta = null; st.vista = "serate"; st.ritorno = null;
    document.title = "Serate · Kairos Admin";
    document.getElementById("who").textContent = "";
    box.textContent = "";
    barra();
    var testa = n("div", "ad-testa");
    testa.appendChild(n("h1", "ad-h1", "Serate"));
    var tasti = n("div", "ad-tasti");
    tasti.appendChild(bottone("ad-btn icon", null, cambiaPassword)).appendChild(icona("chiave"));
    tasti.lastChild.setAttribute("aria-label", "Password e verifica in due passaggi");
    tasti.appendChild(bottone("ad-btn icon", null, esci)).appendChild(icona("esci"));
    tasti.lastChild.setAttribute("aria-label", "Esci");
    testa.appendChild(tasti);
    box.appendChild(testa);
    var giro = n("p", "ad-sub", "Ultimo giro del bot: " + (quando(st.data.generated_at) || "non noto") + ".");
    box.appendChild(giro);
    if (!st.foglioLetto) box.appendChild(n("p", "ad-avviso", "Foglio delle correzioni non letto: l'avviso «correzione nel foglio» oggi non compare."));

    var cerca = n("label", "ad-cerca");
    cerca.appendChild(icona("cerca"));
    var inp = n("input"); inp.type = "search"; inp.placeholder = "Cerca titolo o locale"; inp.value = st.cerca;
    inp.setAttribute("aria-label", "Cerca titolo o locale"); inp.autocomplete = "off";
    cerca.appendChild(inp);
    box.appendChild(cerca);

    var chips = n("div", "ad-chips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Quali serate");
    [["oggi", "Oggi"], ["weekend", "Weekend"], ["mese", "Mese"]].forEach(function (c) {
      var b = bottone("ad-chip", c[1], function () { st.filtro = c[0]; elenco(); });
      b.setAttribute("aria-pressed", String(st.filtro === c[0]));
      chips.appendChild(b);
    });
    box.appendChild(chips);

    var lista = n("div", "ad-lista");
    box.appendChild(lista);
    inp.addEventListener("input", function () { st.cerca = inp.value; righe(lista); });
    righe(lista);
    window.scrollTo(0, st.scroll || 0);
  }

  function righe(lista) {
    lista.textContent = "";
    var tutte = st.serate.filter(function (s) { return nelFiltro(s) && trovata(s); });
    var dc = tutte.filter(function (s) { return st.controlli[s.eid]; });
    if (dc.length) {
      lista.appendChild(n("h2", "ad-giorno", "Da controllare"));
      dc.forEach(function (s) { lista.appendChild(riga(s, true)); });
    }
    var giorno = null;
    tutte.forEach(function (s) {
      if (s.day !== giorno) { giorno = s.day; lista.appendChild(n("h2", "ad-giorno", nomeGiorno(giorno))); }
      lista.appendChild(riga(s, false));
    });
    if (!tutte.length) {
      var v = n("div", "ad-card");
      v.appendChild(n("p", "ad-sub", st.cerca ? "Nessuna serata con questo nome." : "Nessuna serata qui."));
      lista.appendChild(v);
    }
    // Serate nascoste dalla pagina: non sono più in events.json, si ritrovano qui.
    var nascoste = Object.keys(st.admin).map(function (k) { return st.admin[k]; })
      .filter(function (r) { return r.nascondi && !st.perId[r.id]; })
      .sort(function (a, b) { return String(a.rif_giorno) < String(b.rif_giorno) ? -1 : 1; });
    if (nascoste.length && st.filtro === "mese" && !st.cerca) {
      lista.appendChild(n("h2", "ad-giorno", "Nascoste dalla pagina"));
      nascoste.forEach(function (r) {
        var c = n("div", "ad-riga ad-riga-off");
        var t = n("div", "ad-riga-t");
        t.appendChild(n("span", "ad-riga-tit", r.rif_titolo || r.id));
        t.appendChild(n("span", "ad-riga-dove", [r.rif_giorno ? nomeGiorno(r.rif_giorno) : "", r.rif_luogo || ""].filter(Boolean).join(" · ")));
        c.appendChild(t);
        c.appendChild(bottone("ad-btn small", "Mostra di nuovo", function (ev) {
          var b = ev.currentTarget; b.disabled = true; b.textContent = "…";
          conAccesso(function () { return api("PATCH", "/rest/v1/correzioni_admin?id=eq." + encodeURIComponent(r.id), { nascondi: false }); })
            .then(function () { r.nascondi = false; b.textContent = "Tornerà al prossimo giro"; })
            .catch(function () { b.disabled = false; b.textContent = "Non riuscito · riprova"; });
        }));
        lista.appendChild(c);
      });
    }
  }

  function riga(s, controllo) {
    var b = n("button", "ad-riga"); b.type = "button";
    var ora = n("span", "ad-riga-ora", s.ora || "—");
    var t = n("span", "ad-riga-t");
    var tit = n("span", "ad-riga-tit", s.e.title);
    if (st.admin[s.eid]) { var dot = n("span", "ad-dot-on", "●"); dot.setAttribute("aria-label", "corretta"); tit.insertBefore(dot, tit.firstChild); }
    t.appendChild(tit);
    var dove = [controllo ? nomeGiorno(s.day) : "", s.e.where || ""].filter(Boolean).join(" · ");
    t.appendChild(n("span", "ad-riga-dove", dove));
    if (controllo) t.appendChild(n("span", "ad-riga-motivo", st.controlli[s.eid]));
    b.appendChild(ora); b.appendChild(t);
    if (passata(s)) b.appendChild(n("span", "ad-pill", "passata"));
    else if (s.e.evidenza) b.appendChild(n("span", "ad-pill oro", "In evidenza"));
    b.addEventListener("click", function () { st.scroll = window.scrollY; apri(s); });
    return b;
  }

  // ---- Scheda di una serata ------------------------------------------------
  function apri(s) {
    st.aperta = s.eid;
    window.scrollTo(0, 0);
    var e = s.e, r = st.admin[s.eid] || null;
    document.title = e.title + " · Kairos Admin";
    box.textContent = "";
    var dietro = st.ritorno || elenco;
    var torna = bottone("ad-btn link back", st.ritorno ? st.ritornoLab : "Serate", function () { st.ritorno = null; dietro(); });
    torna.insertBefore(icona("indietro"), torna.firstChild);
    box.appendChild(torna);
    var h = n("h1", "ad-h1 ad-tit", e.title);
    box.appendChild(h);
    box.appendChild(n("p", "ad-sub", [nomeGiorno(s.day), s.ora, e.where].filter(Boolean).join(" · ")));
    if (passata(s)) box.appendChild(n("p", "ad-avviso", "Serata passata: puoi correggerla, ma non è più nell'app di oggi."));
    if (st.controlli[s.eid]) box.appendChild(n("p", "ad-avviso", "Da controllare: " + st.controlli[s.eid]));
    if (haCorrezioneFoglio(s.eid)) box.appendChild(n("p", "ad-avviso", "C'è anche una correzione nel foglio: vale questa pagina."));
    if (r) box.appendChild(n("p", "ad-nota", "Corretta dalla pagina " + quando(r.aggiornato_at) + "."));

    var f = n("form", "ad-card ad-form"); f.noValidate = true;
    f.addEventListener("submit", function (ev) { ev.preventDefault(); });
    function campo(lab, el, nota) {
      var l = n("label", "bk-field"); l.appendChild(n("span", null, lab)); l.appendChild(el);
      if (nota) l.appendChild(n("small", "ad-nota", nota));
      f.appendChild(l); return el;
    }
    function input(val, ph) { var i = n("input"); i.type = "text"; i.value = val || ""; if (ph) i.placeholder = ph; i.autocomplete = "off"; return i; }
    function menu(opzioni, val) {
      var m = n("select");
      opzioni.forEach(function (o) { var op = n("option", null, o[1]); op.value = o[0]; m.appendChild(op); });
      m.value = val || ""; return m;
    }
    // Menu dei generi diviso per famiglie; un nome di prima del 17/12 diventa quello nuovo.
    function menuGeneri(val) {
      var m = menu([["", "Come lo mette il bot"]], "");
      if (KG) KG.famiglie.forEach(function (f) {
        var gr = n("optgroup"); gr.label = f.it;
        KG.ordine.forEach(function (k) {
          var g = KG.dati(k);
          if (g.famiglia === f.id) { var op = n("option", null, g.it); op.value = k; gr.appendChild(op); }
        });
        m.appendChild(gr);
      });
      var no = n("option", null, "Nessuno"); no.value = "nessuno"; m.appendChild(no);
      var v = val === "nessuno" ? val : (KG && val ? KG.id(val) : "");
      if (val && !v) { var op = n("option", null, val); op.value = val; m.appendChild(op); v = val; }
      m.value = v || ""; return m;
    }
    var c = {};
    c.titolo = campo("Titolo", input(r && r.titolo || e.title));
    c.ora = campo("Ora", input(r && r.ora || s.ora, "es. 22:30"), "Vuota = come la trova il bot. Bastano le cifre: 2230 = 22:30. 00:30 vale per la notte di questa serata.");
    c.ora.inputMode = "numeric";
    c.luogo = campo("Luogo", input(r && r.luogo || e.where));
    c.categoria = campo("Categoria", menu([["", "Come la mette il bot"]].concat(CATEGORIE), r && r.categoria));
    c.genere = campo("Genere", menuGeneri(r && r.genere));
    c.pasto = campo("Con cena o pranzo", menu([["", "Come lo mette il bot"], ["cena", "Con cena"], ["pranzo", "Con pranzo"], ["no", "No"]], r && r.pasto));
    // Prenota sulla serata (19/12): vuoto = vale il foglio o la scelta del locale; SI / NO vince.
    var sbPren = localeDi(slugDi(e.venue));
    c.prenota = campo("Prenota", menu([["", "Non scelto: vale il foglio o il locale"], ["SI", "Sì, con Prenota"], ["NO", "No, senza Prenota"]], r && r.prenota),
      !sbPren ? "Questo locale non ha un account per le prenotazioni: con Sì il tasto non compare."
        : (sbPren.tutte ? "Il locale ha Prenota su tutte le serate." : "Il locale ha Prenota solo sulle serate scelte.") + " Non scelto = vale la colonna Prenota del foglio. Lo può cambiare anche il locale dalla sua pagina.");

    function interruttore(lab, val, nota) {
      var l = n("label", "ad-switch");
      var cb = n("input"); cb.type = "checkbox"; cb.checked = !!val;
      var t = n("span", "ad-switch-t"); t.appendChild(n("span", null, lab)); if (nota) t.appendChild(n("small", "ad-nota", nota));
      l.appendChild(t); l.appendChild(cb); l.appendChild(n("span", "ad-switch-ui"));
      f.appendChild(l); return cb;
    }
    c.nascondi = interruttore("Nascondi", r && r.nascondi, "La serata sparisce dall'app.");
    c.evidenza = interruttore("In evidenza", r ? r.evidenza : !!e.evidenza, "Scheda grande in cima, con la sua locandina.");

    // Locandina
    var loc = n("fieldset", "ad-loc");
    loc.appendChild(n("legend", null, "Locandina"));
    var anteprima = n("img", "ad-prev"); anteprima.alt = ""; anteprima.decoding = "async";
    var vuota = n("div", "ad-prev ad-prev-vuota", "Nessuna locandina");
    var stato = n("p", "ad-nota");
    var attuale = r && r.locandina_url;
    var scelta = { modo: "uguale", blob: null, url: "" };
    function mostra(src, nota) {
      if (src) { anteprima.src = src; anteprima.hidden = false; vuota.hidden = true; }
      else { anteprima.removeAttribute("src"); anteprima.hidden = true; vuota.hidden = false; }
      stato.textContent = nota || "";
    }
    // Immagini del sito: in events.json "img/…", sul sito in data/img/ (come in app.js).
    function sicura(u) {
      u = String(u || "");
      var m = u.match(SITO_IMG); if (m) u = "img/" + m[1];
      if (/^img\/[A-Za-z0-9._-]+$/.test(u)) return "data/" + u;
      return /^https:\/\//.test(u) ? u : "";
    }
    // Locandina del locale tenuta nascosta dal bot (15/12): si rimette con un tasto.
    var nascosta = /^img\/[A-Za-z0-9._-]+$/.test(e.locandina_nascosta || "") ? e.locandina_nascosta : "";
    function iniziale() {
      if (attuale === "NO") mostra("", "Tolta dalla pagina: resta la locandina di Kairos.");
      else if (attuale && /\/storage\/v1\/object\/public\//.test(attuale)) mostra(sicura(attuale), "Caricata dalla pagina.");
      else if (attuale && SITO_IMG.test(attuale)) mostra(sicura(attuale), "Locandina del locale, rimessa dalla pagina.");
      else if (attuale) mostra(sicura(e.image), "Dal post Instagram: " + attuale);
      else mostra(sicura(e.image), e.image && e.image === e.kairos ? "Locandina di Kairos." : "");
    }
    iniziale();
    loc.appendChild(anteprima); loc.appendChild(vuota); loc.appendChild(stato);
    var file = n("input"); file.type = "file"; file.accept = "image/jpeg,image/png,image/webp,image/heic,image/heif"; file.hidden = true;
    var link = n("input"); link.type = "url"; link.placeholder = "https://www.instagram.com/p/…"; link.hidden = true; link.autocomplete = "off";
    link.setAttribute("aria-label", "Link al post Instagram");
    var azioni = n("div", "ad-loc-azioni");
    var bFoto = bottone("ad-btn", "Carica foto", function () { file.click(); }); bFoto.insertBefore(icona("foto"), bFoto.firstChild);
    var bLink = bottone("ad-btn", "Link Instagram", function () { link.hidden = false; link.focus(); scelta.modo = "link"; });
    bLink.insertBefore(icona("link"), bLink.firstChild);
    var bTogli = bottone("ad-btn", "Togli locandina", function () { scelta = { modo: "no" }; link.hidden = true; mostra("", "Al salvataggio: niente locandina del locale, resta quella di Kairos."); });
    bTogli.insertBefore(icona("togli"), bTogli.firstChild);
    if (nascosta && !SITO_IMG.test(attuale || "")) {
      var bLocale = bottone("ad-btn", "Usa la locandina del locale", function () {
        scelta = { modo: "locale", url: "https://kairosolbia.it/data/" + nascosta }; link.hidden = true;
        mostra(sicura(nascosta), "Al salvataggio torna la locandina del locale: nell'app subito.");
      });
      bLocale.insertBefore(icona("foto"), bLocale.firstChild);
      azioni.appendChild(bLocale);
    } else if (!nascosta && IG_POST.test(e.url || "") && String(e.venue || "") && attuale !== String(e.url).split("?")[0]) {
      // 15/12: il bot non ha il file, ma ha il post del locale. Al giro dopo la prende da lì.
      var bPost = bottone("ad-btn", "Usa la locandina del locale", function () {
        scelta = { modo: "link", url: String(e.url) }; link.hidden = true;
        mostra(sicura(e.image), "Al salvataggio il bot prende la locandina dal post del locale: compare al prossimo giro.");
      });
      bPost.insertBefore(icona("foto"), bPost.firstChild);
      azioni.appendChild(bPost);
    }
    azioni.appendChild(bFoto); azioni.appendChild(bLink); azioni.appendChild(bTogli);
    if (attuale) azioni.appendChild(bottone("ad-btn link", "Come la trova il bot", function () { scelta = { modo: "bot" }; link.hidden = true; mostra("", "Al salvataggio: la locandina torna quella che trova il bot."); }));
    loc.appendChild(azioni); loc.appendChild(file); loc.appendChild(link);
    file.addEventListener("change", function () {
      var fl = file.files && file.files[0]; file.value = "";
      if (!fl) return;
      link.hidden = true;
      mostra("", "Preparo la foto…");
      preparaFoto(fl).then(function (blob) {
        scelta = { modo: "foto", blob: blob };
        mostra(URL.createObjectURL(blob), "Foto pronta (" + Math.round(blob.size / 1024) + " KB). Si carica quando salvi.");
      }).catch(function (err) { scelta = { modo: "uguale" }; iniziale(); stato.textContent = err.message; stato.className = "ad-err"; });
    });
    link.addEventListener("input", function () { scelta = { modo: "link", url: link.value.trim() }; });
    f.appendChild(loc);

    var msg = n("p", "ad-msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite");
    var salva = n("button", "ad-btn main", "Salva"); salva.type = "submit";
    f.appendChild(msg);
    f.appendChild(salva);
    var bRip = bottone("ad-btn warn", "Ripristina originale", function () { ripristina(s, msg); });
    bRip.hidden = !r;
    f.appendChild(bRip);
    box.appendChild(f);

    var occupato = false;
    salva.addEventListener("click", function () {
      if (occupato) return;
      msg.className = "ad-msg"; msg.textContent = "";
      var riga;
      try { riga = valori(s, c, r); } catch (err) { msg.className = "ad-msg ad-err"; msg.textContent = err.message; return; }
      occupato = true; salva.disabled = true; salva.textContent = "Salvo…";
      locandina(s, scelta, msg).then(function (url) {
        if (url !== undefined) riga.locandina_url = url;
        else riga.locandina_url = r ? r.locandina_url || null : null;
        return conAccesso(function () {
          return api("POST", "/rest/v1/correzioni_admin?on_conflict=id", riga, { Prefer: "resolution=merge-duplicates,return=representation" });
        });
      }).then(function (out) {
        var nuova = (out && out[0]) || riga;
        st.admin[s.eid] = nuova; r = nuova; attuale = nuova.locandina_url; bRip.hidden = false;
        msg.className = "ad-msg ad-ok";
        msg.textContent = "Salvato · nell'app subito (riapri l'app). Genere e locandina da link Instagram: al prossimo giro del bot.";
      }).catch(function (err) {
        if (err && err.message === "annullato") { msg.className = "ad-msg"; msg.textContent = "Non salvato: le modifiche sono ancora qui."; return; }
        if (err && err.message === "fermo") return;  // messaggio già scritto (permessi)
        msg.className = "ad-msg ad-err";
        msg.textContent = senzaRete(err) ? "Senza connessione: non salvato. Le modifiche sono ancora qui, riprova." : "Non salvato: " + err.message;
      }).then(function () { occupato = false; salva.disabled = false; salva.textContent = "Salva"; });
    });
  }

  // Valori da salvare: un campo uguale a quello pubblicato (e non corretto prima) resta vuoto.
  function valori(s, c, r) {
    var e = s.e;
    function scelto(val, pubblicato, prima) {
      val = testo(val);
      if (val === null) return null;
      if (prima) return val;
      return val === testo(pubblicato) ? null : val;
    }
    var ora = testo(c.ora.value);
    if (ora) {
      // Due punti o punto facoltativi: dal telefono la tastiera dei numeri non li ha (2230 = 22:30).
      var m = ora.match(/^([01]?\d|2[0-3])[:.]?([0-5]\d)$/);
      if (!m) throw new Error("Ora non valida: scrivi per esempio 22:30 o 2230.");
      ora = ("0" + m[1]).slice(-2) + ":" + m[2];
    }
    return {
      id: s.eid,
      titolo: scelto(c.titolo.value, e.title, r && r.titolo),
      ora: scelto(ora, s.ora, r && r.ora),
      luogo: scelto(c.luogo.value, e.where, r && r.luogo),
      categoria: c.categoria.value || null,
      genere: c.genere.value || null,
      pasto: c.pasto.value || null,
      nascondi: c.nascondi.checked,
      evidenza: c.evidenza.checked,
      prenota: c.prenota.value || null,
      senza_prenota: !!(r && r.senza_prenota),
      rif_giorno: s.day || null,
      rif_titolo: e.title || null,
      rif_luogo: e.where || null
    };
  }

  // Locandina: undefined = non cambia; null = come la trova il bot; "NO"; oppure il link.
  function locandina(s, scelta, msg) {
    if (scelta.modo === "uguale") return Promise.resolve(undefined);
    if (scelta.modo === "bot") return Promise.resolve(null);
    if (scelta.modo === "no") return Promise.resolve("NO");
    if (scelta.modo === "link" && !IG_POST.test(scelta.url || "")) {
      if (!scelta.url) return Promise.resolve(undefined);
      return Promise.reject(new Error("Il link deve essere un post Instagram (instagram.com/p/… o /reel/…)."));
    }
    return permesso(s, msg).then(function () {
      if (scelta.modo === "link") return scelta.url.split("?")[0];
      if (scelta.modo === "locale") return scelta.url;
      return conAccesso(function () {
        return api("POST", "/storage/v1/object/locandine/" + s.eid + ".jpg", scelta.blob,
          { "Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "300" });
      }).then(function () { return URL_SB + "/storage/v1/object/public/locandine/" + s.eid + ".jpg?v=" + Date.now(); });
    });
  }

  // Permesso del locale (colonna «Locandine» degli Indirizzi) e NO sulla serata nel foglio.
  function permesso(s, msg) {
    var f = st.foglio[s.eid];
    if (f && maiuscolo(f.Locandina) === "NO") {
      msg.className = "ad-msg ad-err";
      msg.textContent = "Per questa serata il foglio dice Locandina = NO: non salvo la locandina, resta quella di Kairos.";
      return Promise.reject(new Error("fermo"));
    }
    var venue = String(s.e.venue || "").replace(/^@/, "").toLowerCase();
    var liv = st.livelli[venue] || "";
    if (liv === "NO") {
      msg.className = "ad-msg ad-err";
      msg.textContent = "Il locale ha detto NO alle locandine: non salvo la locandina, resta quella di Kairos.";
      return Promise.reject(new Error("fermo"));
    }
    if (liv === "SÌ" || liv === "SI" || liv === "SÍ" || (liv === "PRENOTA" && (s.e.prenota || s.e.locandina_ok))) return Promise.resolve();
    var testoAvviso = !st.livelliLetti ? "Non riesco a leggere i permessi dei locali. Salvare comunque?"
      : "Questo locale non ha dato il permesso sulle locandine. Salvare comunque?";
    return chiedi(msg, testoAvviso, "Salva comunque");
  }
  function chiedi(dove, domanda, si) {
    return new Promise(function (ok, no) {
      var d = n("div", "ad-chiedi"); d.setAttribute("role", "alertdialog");
      d.appendChild(n("p", null, domanda));
      var riga = n("div", "ad-chiedi-b");
      riga.appendChild(bottone("ad-btn main", si, function () { d.remove(); ok(); }));
      riga.appendChild(bottone("ad-btn", "Annulla", function () { d.remove(); no(new Error("annullato")); }));
      d.appendChild(riga);
      dove.parentNode.insertBefore(d, dove);
      d.querySelector("button").focus();
    });
  }

  function ripristina(s, msg) {
    chiedi(msg, "Togliere tutte le correzioni della pagina per questa serata? Torna com'era col bot (e col foglio).", "Ripristina")
      .then(function () {
        return conAccesso(function () { return api("DELETE", "/rest/v1/correzioni_admin?id=eq." + encodeURIComponent(s.eid)); });
      }).then(function () {
        delete st.admin[s.eid];
        apri(s);
        var m = box.querySelector(".ad-msg");
        if (m) { m.className = "ad-msg ad-ok"; m.textContent = "Ripristinata · compare al prossimo giro del bot."; }
      }).catch(function (err) {
        if (err && err.message === "annullato") return;
        msg.className = "ad-msg ad-err"; msg.textContent = "Non ripristinata: " + err.message;
      });
  }

  // ---- Foto dal telefono: max 1200 px sul lato lungo, JPEG 0,85, senza EXIF ----
  function apriImmagine(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return conImg(file); });
    }
    return conImg(file);
  }
  function conImg(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("non si apre")); };
      im.src = u;
    });
  }
  function preparaFoto(file) {
    if (file.size > MAX_FILE) return Promise.reject(new Error("Foto troppo grande (più di 30 MB). Scegline una più leggera."));
    var heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || "");
    return apriImmagine(file).catch(function () {
      throw new Error(heic ? "Questa foto è in formato HEIC e qui non si apre. Scegli una foto JPG o PNG (su iPhone: Impostazioni › Fotocamera › Formati › Più compatibile)."
        : "Questa foto non si apre. Scegli una foto JPG, PNG o WEBP.");
    }).then(function (img) {
      var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
      if (!w || !h) throw new Error("Questa foto non si apre. Scegli una foto JPG, PNG o WEBP.");
      var k = Math.min(1, MAX_LATO / Math.max(w, h));
      var cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      if (img.close) img.close();
      return new Promise(function (ok, no) {
        cv.toBlob(function (b) { if (b) ok(b); else no(new Error("Foto non preparata. Riprova con un'altra foto.")); }, "image/jpeg", QUALITA);
      });
    }).then(function (blob) {
      if (blob.size > MAX_JPEG) throw new Error("Foto ancora troppo pesante dopo il ridimensionamento. Scegline un'altra.");
      // Alcuni telefoni (Safari) rimettono un piccolo blocco EXIF nella foto ridotta: si toglie qui.
      return togliMetadati(blob).then(function (pulito) {
        return senzaExif(pulito).then(function (ok) {
          if (!ok) throw new Error("Non riesco a togliere i dati nascosti da questa foto. Scegline un'altra.");
          return pulito;
        });
      });
    });
  }
  // Toglie dal JPEG i blocchi APP1 (EXIF, XMP: posizione, telefono) e APP13 (IPTC). Restano immagine e colori.
  function togliMetadati(blob) {
    return new Promise(function (ok) {
      var fr = new FileReader();
      fr.onload = function () {
        var b = new Uint8Array(fr.result), parti = [b.subarray(0, 2)], i = 2;
        if (b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) { ok(blob); return; }
        while (i + 4 <= b.length && b[i] === 0xFF) {
          var m = b[i + 1];
          if (m === 0xDA) break;  // da qui in poi c'è l'immagine
          var len = (b[i + 2] << 8) | b[i + 3];
          if (m !== 0xE1 && m !== 0xED) parti.push(b.subarray(i, i + 2 + len));
          i += 2 + len;
        }
        parti.push(b.subarray(i));
        ok(new Blob(parti, { type: "image/jpeg" }));
      };
      fr.onerror = function () { ok(blob); };
      fr.readAsArrayBuffer(blob);
    });
  }
  // JPEG senza blocco APP1 "Exif" (dove stanno posizione GPS e modello del telefono).
  function senzaExif(blob) {
    return new Promise(function (ok) {
      var fr = new FileReader();
      fr.onload = function () {
        var v = new DataView(fr.result), i = 2;
        if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) { ok(false); return; }
        while (i + 4 <= v.byteLength) {
          var m = v.getUint16(i);
          if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
          var len = v.getUint16(i + 2);
          if (m === 0xFFE1 && i + 10 <= v.byteLength && v.getUint32(i + 4) === 0x45786966) { ok(false); return; }
          i += 2 + len;
        }
        ok(true);
      };
      fr.onerror = function () { ok(false); };
      fr.readAsArrayBuffer(blob.slice(0, 256 * 1024));
    });
  }

  // Prove automatiche (tests/test_admin_pagina.py): funzioni pure esposte solo se richiesto.
  if (window.__KAIROS_ADMIN_TEST__) window.__KAIROS_ADMIN_TEST__ = { senzaExif: senzaExif, preparaFoto: preparaFoto, valori: valori, parseCSV: parseCSV };

  // Eventi mandati da locali e organizzatori: pacchetto a parte (mandati.js).
  if (M) M.collega({ n: n, bottone: bottone, tag: tag, sezione: sezione, nomeGiorno: nomeGiorno, senzaRete: senzaRete, api: api, rpc: rpc, conAccesso: conAccesso, urlSb: URL_SB,
    serate: function () { return st.serate || []; },
    apri: function (s) { st.ritorno = vistaOggi; st.ritornoLab = "Oggi"; apri(s); },
    dopo: function (t) { vistaOggi(); var a = n("p", "ad-card ad-sub mn-fatto", t); a.setAttribute("role", "status"); box.insertBefore(a, box.children[1] || null); } });
  // Avvisi sul telefono (avvisi-admin.js). Tornando sulla pagina si rilegge chi ha mandato eventi, senza toccare quello che si sta scrivendo.
  function aggiornaMandati() {
    if (!M || !sess || st.vista !== "oggi" || st.aperta || document.querySelector(".mn-form, .ad-velo")) return;
    var prima = M.quali();
    M.carica().then(function () { if (M.quali() !== prima && st.vista === "oggi" && !st.aperta && !document.querySelector(".mn-form, .ad-velo")) vistaOggi(); }).catch(function () {});
  }
  if (AV) AV.collega({ n: n, bottone: bottone, rpc: rpc, conAccesso: conAccesso, aggiorna: aggiornaMandati });
  if (sess) avvia(); else login();
})();
