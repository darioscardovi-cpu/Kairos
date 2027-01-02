/* Kairos Locali (gestione.html): la pagina dei locali per le prenotazioni.
   Spostato dalla pagina in un file suo il 17/12, senza cambiare niente. */
(function () {
  "use strict";
  var URL_SB = "https://mjpyyvculoxcpdsymezd.supabase.co";
  var KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw";
  var SKEY = "kairos_gestione_sessione", VKEY = "kairos_locali_vista";
  var FOGLIO = "https://docs.google.com/spreadsheets/d/e/2PACX-1vT3W7zGgmQX7y8B5Bwvc8NO58LFZl34iYatN3uy3QKwWRxI7RQm3jvvb1OqBIy3jESI1mrvK5biCdDf/pub?single=true&output=csv&gid=";
  var CORREZIONI_CSV = FOGLIO + "2", INDIRIZZI_CSV = FOGLIO + "5";
  var IG_POST = /^https?:\/\/(www\.|m\.)?instagram\.com\/([\w.]+\/)?(p|reel|reels|tv)\/[\w-]{5,40}/i;
  var box = document.getElementById("g"), nav = document.getElementById("nav"), prof = document.getElementById("prof");
  var velo = document.getElementById("velo");
  var sess = null, timer = null, visti = {}, primoGiro = true, ultimoOk = null;
  // Dati: il locale, le prenotazioni, le sue serate su Kairos e come sono adesso.
  var loc = null, righe = [], serate = [], corr = {}, foglio = {}, indFoglio = null, proposte = [];
  // Chi organizza senza avere un locale (aggiungi.js, 26/12): vede solo le sue serate, mai prenotazioni o clienti.
  var org = null, aggiunte = null, usciti = {}, A = window.KairosAggiungi || null;
  var vista = "stasera", filtro = "prossime";
  try { vista = sessionStorage.getItem(VKEY) || "stasera"; } catch (e) {}

  try { sess = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) { sess = null; }
  function salva() { try { if (sess) localStorage.setItem(SKEY, JSON.stringify(sess)); else localStorage.removeItem(SKEY); } catch (e) {} }

  // ---- Piccoli aiuti --------------------------------------------------------
  function n(tag, cls, text) { var x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; }
  var IC = {
    stasera: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    pren: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    serate: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    numeri: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    prof: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
    msg: '<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 21l2.1-5.5A8.4 8.4 0 1 1 21 11.5z"/>',
    ok: '<path d="M20 6 9 17l-5-5"/>',
    no: '<path d="M18 6 6 18M6 6l12 12"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    piu: '<path d="M12 5v14M5 12h14"/>'
  };
  function ic(k) { var s = n("span"); s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + IC[k] + "</svg>"; return s.firstChild; }
  function bottone(cls, testo, fn, icona) {
    var b = n("button", cls); b.type = "button";
    if (icona) b.appendChild(ic(icona));
    if (testo) b.appendChild(document.createTextNode(testo));
    if (fn) b.addEventListener("click", fn);
    return b;
  }
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  // "Oggi" è la serata: cambia alle 05:00, così all'01:00 le richieste di stasera sono ancora "Stasera".
  function oggi() { try { var d = new Date(Date.now() - 5 * 3600000); return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(d); } catch (e) { return new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); } }
  function piuGiorni(iso, k) { var d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); }
  function data(iso, lungo) {
    if (iso === oggi()) return "Stasera";
    if (iso === piuGiorni(oggi(), 1)) return "Domani";
    try { return new Intl.DateTimeFormat("it-IT", lungo ? { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" } : { weekday: "short", day: "numeric", month: "numeric", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z")); } catch (e) { return iso; }
  }
  function dataLunga(iso) {
    try { var t = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(iso + "T12:00:00Z")); return t.charAt(0).toUpperCase() + t.slice(1); } catch (e) { return iso; }
  }
  function fa(ts) {
    var m = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
    if (m < 1) return "adesso"; if (m < 60) return m + " min fa";
    var h = Math.round(m / 60); return h < 24 ? h + " h fa" : data(String(ts).slice(0, 10));
  }
  function persone(k) { return k + (k === 1 ? " persona" : " persone"); }
  function iniziale(nome) { var t = String(nome || "").trim(); return t ? t.charAt(0).toUpperCase() : "·"; }
  function telefono(p) { return String(p.telefono_cliente || "").replace(/[^\d+]/g, ""); }
  function whatsapp(p) {
    var d = String(p.telefono_norm || p.telefono_cliente || "").replace(/\D/g, "");
    if (d.indexOf("00") === 0) d = d.slice(2);
    if (d.length === 10 && d.charAt(0) === "3") d = "39" + d;
    return d.length >= 8 ? "https://wa.me/" + d : "";
  }
  function senzaRete(e) { return navigator.onLine === false || /fetch|network|load/i.test(String(e && e.message)); }

  // ---- Supabase -------------------------------------------------------------
  function auth(path, body) {
    return fetch(URL_SB + "/auth/v1/" + path, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify(body)
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { if (!r.ok) { var e = new Error(b.error_description || b.msg || b.message || "Accesso non riuscito"); e.stato = r.status; throw e; } return b; }); });
  }
  // Codice e password: con il controllo «non sono un robot» acceso (umano.js) si aggiunge la prova.
  function authU(path, body) { var U = window.KairosUmano; return U ? U.conProva(body).then(function (b) { return auth(path, b); }) : auth(path, body); }
  function tieni(b) { sess = { at: b.access_token, rt: b.refresh_token, exp: Date.now() + (b.expires_in || 3600) * 1000 }; salva(); }
  function fresco() {
    if (!sess) return Promise.reject(new Error("fuori"));
    if (Date.now() < sess.exp - 120000) return Promise.resolve();
    return auth("token?grant_type=refresh_token", { refresh_token: sess.rt }).then(tieni).catch(function (e) {
      // Si esce solo se Supabase rifiuta l'accesso (400, 401, 403): senza rete o con il server fermo si resta dentro.
      if ([400, 401, 403].indexOf(e && e.stato) < 0) throw e;
      sess = null; salva(); throw new Error("fuori");
    });
  }
  function api(method, path, body) {
    return fresco().then(function () {
      return fetch(URL_SB + path, {
        method: method,
        headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + sess.at },
        body: body ? JSON.stringify(body) : undefined
      });
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (r.status === 401) { sess = null; salva(); throw new Error("fuori"); }
        if (!r.ok) throw new Error((b && (b.message || b.msg || b.error_description)) || "Errore");
        return b;
      });
    });
  }
  function rpc(nome, corpo) { return api("POST", "/rest/v1/rpc/" + nome, corpo || {}); }
  function pubblico(nome) {
    return fetch(URL_SB + "/rest/v1/rpc/" + nome, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + KEY }, body: "{}" })
      .then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function parseCSV(t) {
    var rows = [], row = [], cell = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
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
      }).catch(function () { return []; });
  }

  // ---- Accesso --------------------------------------------------------------
  function testata(nome, sotto) {
    document.getElementById("who-n").textContent = nome || "";
    document.getElementById("who-s").textContent = sotto || "";
  }
  function esci() {
    clearTimeout(timer);
    // Un altro locale sullo stesso telefono non deve vedere i numeri o il «Notifiche attive» di prima.
    try { localStorage.removeItem(NOTI_KEY); } catch (e) {}
    if (window.KairosNumeri && KairosNumeri.dimentica) KairosNumeri.dimentica();
    if (A) A.chiudi();
    scordaApp(); sess = null; salva(); loc = null; org = null; aggiunte = null; chiudiProfilo(); login(); }
  function daApp() { return location.hash === "#aggiungi"; }
  function scordaApp() { if (daApp()) try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  function login(msg) {
    clearTimeout(timer);
    testata("", ""); nav.hidden = true; prof.hidden = true;
    document.title = "Kairos Locali";
    box.textContent = "";
    // Chi arriva da «Aggiungi un evento» nell'app vede subito la porta degli organizzatori.
    if (!msg && daApp() && A && A.attivo()) { A.ingresso(box, viaOrg); return; }
    box.appendChild(n("h1", null, "Kairos Locali"));
    box.appendChild(n("p", "g-nota", "Le prenotazioni arrivate da Kairos, i vostri ospiti di stasera e le vostre serate. Entra con l'email e la password che hai ricevuto."));
    var f = n("form", "g-form");
    function campo(lab, inp) { var l = n("label", "bk-field"); l.appendChild(n("span", null, lab)); l.appendChild(inp); return l; }
    var em = n("input"); em.type = "email"; em.autocomplete = "username"; em.required = true;
    var pw = n("input"); pw.type = "password"; pw.autocomplete = "current-password"; pw.required = true;
    f.appendChild(campo("Email", em)); f.appendChild(campo("Password", pw));
    var err = n("p", "g-err", msg || ""); f.appendChild(err);
    var b = n("button", "g-btn main", "Entra"); b.type = "submit"; f.appendChild(b);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = ""; b.disabled = true; b.textContent = "Accesso…";
      authU("token?grant_type=password", { email: em.value.trim(), password: pw.value }).then(function (r) {
        tieni(r); avvia();
      }).catch(function (e) {
        err.textContent = /invalid/i.test(e.message) ? "Email o password sbagliate." : (senzaRete(e) ? "Senza connessione: riprova appena sei online." : e.message);
        b.disabled = false; b.textContent = "Entra";
      });
    });
    box.appendChild(f);
    if (A && A.attivo()) {
      box.appendChild(n("p", "g-nota", "Organizzi eventi e non hai un locale?"));
      box.appendChild(bottone("g-btn", "Entra come organizzatore", function () { A.ingresso(box, viaOrg); }));
    }
    var come = n("p", "g-nota"), la = n("a", null, "Come funziona Kairos per i locali"); la.href = "locali.html"; come.appendChild(la); box.appendChild(come);
  }
  var viaOrg = {
    manda: function (email) { return authU("otp", { email: email, create_user: true }); },
    verifica: function (email, codice) { return auth("verify", { type: "email", email: email, token: codice }).then(tieni); },
    iscrivi: function (nome, tel) { return rpc("organizzatore_iscrivi", { p_nome: nome, p_telefono: tel }); },
    entrato: function () { avvia(); }, indietro: function () { scordaApp(); login(); }
  };

  // ---- Caricamento ------------------------------------------------------------
  function json(url) {
    return fetch(url + (url.indexOf("?") < 0 ? "?" : "&") + "t=" + Date.now(), { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  // Le serate del locale su Kairos (dal sito, come le vede la gente), da stasera in poi.
  function leSerate(d, profili) {
    var visti = {}, out = [], o = oggi();
    ["events", "weekend", "month"].forEach(function (k) {
      (d && d[k] || []).forEach(function (e) {
        if (!e || !e.eid || visti[e.eid]) return;
        var v = String(e.venue || "").toLowerCase().replace(/^@/, "");
        var day = e.day || String(e.start || "").slice(0, 10);
        if (!v || profili.indexOf(v) < 0 || !day || day < o) return;
        visti[e.eid] = 1;
        out.push({ e: e, day: day, venue: v, ora: (e.times && e.times[0]) || String(e.start || "").slice(11, 16) });
      });
    });
    return out.sort(function (a, b) { return (a.day + a.ora).localeCompare(b.day + b.ora); });
  }
  function caricaTutto() {
    return Promise.all([
      rpc("locale_dati"),
      json("data/events.json").catch(function () { return null; }),
      pubblico("correzioni_pubbliche"),
      righeFoglio(CORREZIONI_CSV),
      righeFoglio(INDIRIZZI_CSV),
      rpc("locale_proposte").catch(function () { return []; }),
      caricaAggiunte()
    ]).then(function (r) {
      loc = r[0] && r[0][0];
      if (!loc) throw new Error("nessun locale");
      loc.profili = (loc.profili || []).map(function (x) { return String(x).toLowerCase(); });
      serate = leSerate(r[1], loc.profili);
      corr = {}; (r[2] || []).forEach(function (x) { corr[x.id] = x; });
      foglio = {}; (r[3] || []).forEach(function (x) { if (x.ID) foglio[x.ID] = x; });
      indFoglio = null;
      (r[4] || []).forEach(function (x) {
        var s = String(x["Instagram del locale"] || "").trim().replace(/^@/, "").toLowerCase();
        if (!indFoglio && loc.profili.indexOf(s) >= 0) indFoglio = x;
      });
      proposte = r[5] || [];
      testata(loc.nome, loc.profili.filter(function (p) { return p !== loc.slug; }).map(function (p) { return "@" + p; }).join(" · "));
    });
  }
  // Le serate mandate con «Aggiungi un evento». Se Supabase non risponde, il resto della pagina va come prima.
  function caricaAggiunte() {
    if (!A) return Promise.resolve();
    // Uscito davvero = il suo codice è nei dati dell'app.
    return Promise.all([rpc("serate_proposte"), json("data/events.json").catch(function () { return null; })]).then(function (r) {
      aggiunte = r[0] || null; usciti = {};
      ["events", "weekend", "month"].forEach(function (g) { (r[1] && r[1][g] || []).forEach(function (e) { if (e.eid) usciti[e.eid] = true; }); });
    }).catch(function () { aggiunte = null; });
  }
  function caricaPren() {
    var dal = piuGiorni(oggi(), -60);
    return api("GET", "/rest/v1/prenotazioni?select=id,evento_titolo,evento_data,orario,persone,nome_cliente,telefono_cliente,telefono_norm,note,stato,messaggio_locale,created_at,falsa,arrivato_at"
      + "&evento_data=gte." + dal + "&order=evento_data.asc,orario.asc").then(function (rs) {
      var nuove = (rs || []).filter(function (p) { return p.stato === "in_attesa" && !visti[p.id]; });
      (rs || []).forEach(function (p) { visti[p.id] = true; });
      righe = rs || [];
      ultimoOk = new Date();
      if (!primoGiro && nuove.length) avvisoNuova(nuove[0]);
      primoGiro = false;
    });
  }
  function giro() {
    clearTimeout(timer);
    caricaPren().then(function () {
      // Se il locale sta scrivendo (un modulo aperto) non ridisegno: aggiorno solo i numeri.
      if (box.querySelector("form") || document.activeElement && document.activeElement.tagName === "INPUT") aggiornaNav(); else disegna();
      timer = setTimeout(giro, 10000);
    }).catch(errore(function () { timer = setTimeout(giro, 20000); }));
  }
  function errore(dopo) {
    return function (e) {
      if (e && e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); return; }
      if (e && /nessun locale/i.test(e.message)) { senzaLocale(); return; }
      mostraSenzaRete();
      if (dopo) dopo();
    };
  }
  // Un tocco che non arriva (Conferma, No, Arrivato, Falsa): non si riprova da soli, quindi si dice chiaro.
  function erroreTocco(dopo) {
    return function (e) {
      if (e && e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); return; }
      if (dopo) dopo();
      avvisoTocco(senzaRete(e) ? "Senza connessione: non è partita. Tocca di nuovo." : "Non è partita: " + ((e && e.message) || "riprova") + ".");
    };
  }
  function avvisoTocco(testo) {
    var old = document.querySelector(".g-toast"); if (old) old.remove();
    var t = n("div", "g-toast"); t.setAttribute("role", "alert");
    t.appendChild(n("b", null, testo));
    t.addEventListener("click", function () { t.remove(); });
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 9000);
  }
  function senzaLocale() {
    clearTimeout(timer); nav.hidden = true; prof.hidden = true;
    if (A && A.attivo()) {
      rpc("organizzatore_dati").then(function (r) {
        org = r && r[0] || null;
        if (!org) { A.iscrizione(box, viaOrg); return; }
        return caricaAggiunte().then(disegnaOrg);
      }).catch(chiusoFuori);
      return;
    }
    chiusoFuori();
  }
  function disegnaOrg() {
    nav.hidden = true; prof.hidden = false; testata(org.nome, "");
    box.textContent = "";
    box.appendChild(n("h1", null, "I tuoi eventi"));
    A.sezione(box, aggiunte);
    if (!(aggiunte && aggiunte.mie && aggiunte.mie.length)) box.appendChild(vuoto("Qui trovi gli eventi che mandi, e a che punto sono."));
  }
  function chiusoFuori() {
    box.textContent = "";
    box.appendChild(n("h1", null, "Account senza locale"));
    box.appendChild(n("p", "g-nota", "Questo account non è ancora collegato a un locale. Scrivi a Kairos."));
    box.appendChild(bottone("g-btn", "Esci", esci));
  }
  // Senza rete: un avviso in alto con l'ora dell'ultimo aggiornamento riuscito; sparisce al primo giro buono.
  function mostraSenzaRete() {
    var t = "Senza connessione";
    if (ultimoOk) {
      try { t += " · ultimo aggiornamento alle " + new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ultimoOk); } catch (e) {}
    }
    t += ". Riprovo da solo.";
    var off = box.querySelector(".g-off");
    if (!off) { off = n("p", "g-off"); off.setAttribute("role", "status"); box.insertBefore(off, box.firstChild); }
    off.textContent = t;
  }
  function avvisoNuova(p) {
    var old = document.querySelector(".g-toast"); if (old) old.remove();
    var t = n("div", "g-toast"); t.setAttribute("role", "status");
    t.appendChild(n("b", null, "Nuova richiesta da Kairos"));
    t.appendChild(document.createTextNode(p.nome_cliente + " · " + persone(p.persone) + " · " + data(p.evento_data) + " " + p.orario));
    t.addEventListener("click", function () { t.remove(); vai("stasera"); });
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, 7000);
    try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
  }

  // ---- Barra in basso ---------------------------------------------------------------
  var VISTE = [["stasera", "Stasera"], ["pren", "Prenotazioni"], ["serate", "Serate"], ["numeri", "Numeri"]];
  function costruisciNav() {
    nav.textContent = "";
    VISTE.forEach(function (v) {
      var b = n("button"); b.type = "button"; b.dataset.vista = v[0];
      b.appendChild(ic(v[0])); b.appendChild(n("span", null, v[1]));
      if (v[0] === "stasera" || v[0] === "pren") b.appendChild(n("span", "g-badge"));
      b.addEventListener("click", function () { vai(v[0]); });
      nav.appendChild(b);
    });
  }
  function inAttesa() { return righe.filter(function (p) { return p.stato === "in_attesa"; }); }
  function aggiornaNav() {
    var k = inAttesa().length;
    document.title = (k ? "(" + k + ") " : "") + "Kairos Locali";
    Array.prototype.forEach.call(nav.querySelectorAll("button"), function (b) {
      b.setAttribute("aria-current", b.dataset.vista === vista ? "page" : "false");
      var bd = b.querySelector(".g-badge");
      if (bd) bd.textContent = b.dataset.vista === "stasera" && k ? String(k) : "";
    });
  }
  function animato() { return !!document.startViewTransition && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function vai(v) {
    if (v !== vista) window.scrollTo(0, 0);
    vista = v; try { sessionStorage.setItem(VKEY, v); } catch (e) {}
    if (animato()) document.startViewTransition(disegna); else disegna();
  }
  function disegna() {
    var off = box.querySelector(".g-off");
    box.textContent = "";
    if (off && !ultimoOk) box.appendChild(off);
    nav.hidden = false; prof.hidden = false;
    aggiornaNav();
    ({ stasera: vStasera, pren: vPren, serate: vSerate, numeri: vNumeri }[vista] || vStasera)();
  }

  // ---- La serata (scheda in alto) ----------------------------------------------------
  function serataDi(p) {
    var stessi = serate.filter(function (s) { return s.day === p.evento_data; });
    if (stessi.length === 1) return stessi[0];
    var t = norm(p.evento_titolo);
    for (var i = 0; i < stessi.length; i++) if (norm(titolo(stessi[i])) === t || norm(stessi[i].e.title) === t) return stessi[i];
    return null;
  }
  function titolo(s) { var c = corr[s.e.eid]; return (c && c.titolo) || s.e.title; }
  function ora(s) { var c = corr[s.e.eid]; return (c && c.ora) || s.ora; }
  function evidenza(s) { var c = corr[s.e.eid]; return c ? !!c.evidenza || !!s.e.evidenza : !!s.e.evidenza; }
  function immagine(s) {
    var c = corr[s.e.eid], img = String(s.e.image || "");
    if (c && c.locandina_url === "NO" && s.e.kairos) img = s.e.kairos;
    return /^img\/[A-Za-z0-9._-]+$/.test(img) ? "data/" + img : "";
  }
  function schedaSerata(s, meta) {
    var r = n("div", "lc-ev");
    var src = s ? immagine(s) : "";
    if (src) { var im = n("img"); im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.src = src; r.appendChild(im); }
    else r.appendChild(n("div", "ph"));
    var x = n("div", "x");
    x.appendChild(n("div", "d", dataLunga(s.day) + (ora(s) ? " · " + ora(s) : "")));
    x.appendChild(n("div", "t", titolo(s)));
    x.appendChild(n("div", "m", meta != null ? meta : (evidenza(s) ? "In evidenza su Kairos" : String(s.e.where || "").split(",")[0])));
    r.appendChild(x);
    return r;
  }
  function testaGruppo(g) {
    var r = n("div", "lc-ev");
    r.appendChild(n("div", "ph"));
    var x = n("div", "x");
    x.appendChild(n("div", "d", dataLunga(g.day)));
    x.appendChild(n("div", "t", g.titolo || "Serata"));
    r.appendChild(x);
    return { r: r, m: x };
  }

  // ---- Richiesta da rispondere -------------------------------------------------------
  function rispondi(p, conferma, testo, btn) {
    btn.disabled = true;
    rpc("rispondi_prenotazione", { p_id: p.id, p_conferma: conferma, p_messaggio: testo || null })
      .then(function (ok) {
        if (ok === false) avvisoTocco("Questa richiesta non è più in attesa: forse il cliente l'ha annullata.");
        // La risposta è partita: se manca solo l'elenco aggiornato, ci pensa il giro dopo.
        return caricaPren().then(disegna, errore());
      }).catch(erroreTocco(function () { btn.disabled = false; }));
  }
  function risposte() {
    return (loc && loc.risposte || []).map(function (t) {
      var no = /^NO\|/.test(t);
      return { no: no, testo: no ? t.slice(3) : t, raw: t };
    }).filter(function (r) { return r.testo; });
  }
  function contatti(p) {
    var c = n("div", "cont");
    var tel = telefono(p);
    if (tel) { var a = n("a", "lc-i"); a.href = "tel:" + tel; a.setAttribute("aria-label", "Chiama " + p.nome_cliente); a.appendChild(ic("tel")); c.appendChild(a); }
    var wa = whatsapp(p);
    if (wa) { var w = n("a", "lc-i"); w.href = wa; w.target = "_blank"; w.rel = "noopener noreferrer"; w.setAttribute("aria-label", "WhatsApp a " + p.nome_cliente); w.appendChild(ic("msg")); c.appendChild(w); }
    return c;
  }
  function richiesta(p) {
    var c = n("article", "g-req");
    var r1 = n("div", "r1"), x = n("div");
    x.appendChild(n("div", "who", p.nome_cliente + " · " + persone(p.persone)));
    x.appendChild(n("div", "line", data(p.evento_data) + " · " + p.orario + (p.evento_titolo ? " · " + p.evento_titolo : "")));
    r1.appendChild(x); r1.appendChild(n("span", "lc-st o", "NUOVA · " + fa(p.created_at).toUpperCase()));
    c.appendChild(r1);
    if (p.note) c.appendChild(n("div", "note", p.note));
    var acts = n("div", "g-acts");
    var ok = bottone("g-btn main", "Conferma", function () { rispondi(p, true, null, ok); }, "ok");
    var no = bottone("g-btn", "No, al completo", function () { rispondi(p, false, null, no); });
    acts.appendChild(ok); acts.appendChild(no); c.appendChild(acts);
    var rp = risposte();
    if (rp.length) {
      c.appendChild(n("div", "g-lab", "Oppure rispondi con un messaggio:"));
      var w = n("div", "lc-rp");
      rp.forEach(function (r) {
        var b = bottone(r.no ? "no" : "si", r.testo, function () { rispondi(p, !r.no, r.testo, b); }, r.no ? "no" : "ok");
        b.setAttribute("aria-label", (r.no ? "Rifiuta con: " : "Conferma con: ") + r.testo);
        w.appendChild(b);
      });
      c.appendChild(w);
    }
    var basso = n("div", "g-top");
    basso.appendChild(contatti(p));
    var scrivi = bottone("g-btn link", "Scrivi tu", function () {
      var f = n("form", "g-form piatto");
      var inp = n("input", "g-in"); inp.type = "text"; inp.maxLength = 300; inp.placeholder = "Es. ok, vi teniamo un tavolo fuori";
      inp.setAttribute("aria-label", "Messaggio per il cliente");
      f.appendChild(inp);
      var a2 = n("div", "g-acts");
      var s1 = bottone("g-btn main", "Conferma e invia", function () { rispondi(p, true, inp.value, s1); });
      var s2 = bottone("g-btn", "Rifiuta e invia", function () { rispondi(p, false, inp.value, s2); });
      a2.appendChild(s1); a2.appendChild(s2); f.appendChild(a2);
      f.addEventListener("submit", function (ev) { ev.preventDefault(); rispondi(p, true, inp.value, s1); });
      basso.replaceWith(f); inp.focus();
    });
    basso.appendChild(scrivi);
    c.appendChild(basso);
    var fake = bottone("g-btn warn", "Segnala come falsa", function () {
      if (fake.dataset.sure !== "1") { fake.dataset.sure = "1"; fake.textContent = "Tocca di nuovo: il numero verrà bloccato"; return; }
      fake.disabled = true;
      rpc("segnala_prenotazione_falsa", { p_id: p.id }).then(function () { return caricaPren(); }).then(disegna)
        .catch(erroreTocco(function () { fake.disabled = false; }));
    });
    fake.style.alignSelf = "flex-start";
    c.appendChild(fake);
    return c;
  }

  // ---- Ospite (riga) ---------------------------------------------------------------------
  function ospite(p, opz) {
    opz = opz || {};
    var arrivato = !!p.arrivato_at;
    var r = n("div", "lc-g" + (arrivato ? " arr" : ""));
    r.appendChild(n("span", "lc-av", iniziale(p.nome_cliente)));
    var x = n("div", "x");
    x.appendChild(n("div", "t", p.nome_cliente));
    var m = persone(p.persone) + " · " + (opz.giorno ? data(p.evento_data) + " " : "") + p.orario;
    if (p.note) m += " · " + p.note;
    x.appendChild(n("div", "m", m));
    if (opz.stato && p.messaggio_locale) x.appendChild(n("div", "m", "Risposta: " + p.messaggio_locale));
    r.appendChild(x);
    if (opz.stato) {
      var s = statoDi(p);
      r.appendChild(n("span", "lc-st " + s[1], s[0]));
    }
    if (opz.contatti) {
      var tel = telefono(p);
      if (tel) { var a = n("a", "lc-i"); a.href = "tel:" + tel; a.setAttribute("aria-label", "Chiama " + p.nome_cliente); a.appendChild(ic("tel")); r.appendChild(a); }
      var wa = whatsapp(p);
      if (wa && !opz.arrivo) { var w = n("a", "lc-i"); w.href = wa; w.target = "_blank"; w.rel = "noopener noreferrer"; w.setAttribute("aria-label", "WhatsApp a " + p.nome_cliente); w.appendChild(ic("msg")); r.appendChild(w); }
    }
    if (opz.arrivo) {
      var b = bottone("lc-chk", arrivato ? "Arrivato" : "Arrivato?", null, "ok");
      b.setAttribute("aria-pressed", arrivato ? "true" : "false");
      b.setAttribute("aria-label", (arrivato ? "Arrivato: " : "Segna arrivato: ") + p.nome_cliente);
      b.addEventListener("click", function () {
        var si = !p.arrivato_at;
        p.arrivato_at = si ? new Date().toISOString() : null; disegna();
        rpc("segna_arrivato", { p_id: p.id, p_si: si }).catch(function (e) { p.arrivato_at = si ? null : new Date().toISOString(); disegna(); erroreTocco()(e); });
      });
      r.appendChild(b);
    }
    return r;
  }
  function statoDi(p) {
    if (p.stato === "in_attesa") return ["DA RISPONDERE", "o"];
    if (p.stato === "confermata") return [p.arrivato_at ? "ARRIVATO" : "CONFERMATA", "v"];
    if (p.stato === "annullata") return ["ANNULLATA", ""];
    if (p.falsa) return ["SEGNALATA", "r"];
    if (p.stato === "nessuna_risposta") return ["SENZA RISPOSTA", ""];
    return ["RIFIUTATA", "r"];
  }

  // ---- Stasera -------------------------------------------------------------------------------
  function vStasera() {
    var o = oggi();
    box.appendChild(n("h1", null, "Stasera"));
    box.appendChild(n("p", "g-sub", dataLunga(o)));
    var mie = serate.filter(function (s) { return s.day === o; });
    mie.forEach(function (s) { box.appendChild(schedaSerata(s)); });
    if (!mie.length) {
      var prossima = serate[0];
      box.appendChild(n("p", "g-nota", prossima ? "Stasera non avete serate su Kairos. La prossima: " + data(prossima.day).toLowerCase() + ", " + titolo(prossima) + "."
        : "Stasera non avete serate su Kairos."));
    }
    var att = inAttesa();
    if (att.length) {
      var h = n("div", "g-sez"); h.appendChild(n("h2", null, "Da rispondere")); h.appendChild(n("span", null, String(att.length))); box.appendChild(h);
      att.forEach(function (p) { box.appendChild(richiesta(p)); });
    } else {
      var v = n("div", "lc-vuoto"); v.appendChild(n("i"));
      v.appendChild(n("span", null, "Nessuna richiesta da rispondere. Quando ne arriva una, compare qui in cima e ti arriva la notifica."));
      box.appendChild(v);
    }
    var conf = righe.filter(function (p) { return p.stato === "confermata" && p.evento_data === o; });
    var arr = conf.filter(function (p) { return p.arrivato_at; });
    var h2 = n("div", "g-sez"); h2.appendChild(n("h2", null, "Ospiti da Kairos"));
    h2.appendChild(n("span", null, conf.length ? arr.length + " di " + conf.length + " arrivati" : "")); box.appendChild(h2);
    if (!conf.length) { box.appendChild(n("p", "g-nota", "Nessuna prenotazione confermata per stasera.")); return; }
    var tot = conf.reduce(function (s, p) { return s + (p.persone || 0); }, 0);
    var big = n("div", "lc-big"); big.appendChild(n("b", null, String(tot)));
    big.appendChild(n("span", null, (tot === 1 ? "persona attesa" : "persone attese") + " · " + conf.length + (conf.length === 1 ? " prenotazione" : " prenotazioni")));
    box.appendChild(big);
    var l = n("div", "lc-lista");
    conf.forEach(function (p) { l.appendChild(ospite(p, { arrivo: true, contatti: true })); });
    box.appendChild(l);
    box.appendChild(n("p", "g-nota", "Tocca «Arrivato?» alla porta: così sapete chi è venuto davvero con Kairos."));
  }

  // ---- Prenotazioni -----------------------------------------------------------------------
  function gruppi(lista) {
    var g = {}, out = [];
    lista.forEach(function (p) {
      var k = p.evento_data + "|" + norm(p.evento_titolo);
      if (!g[k]) { g[k] = { day: p.evento_data, titolo: p.evento_titolo, righe: [] }; out.push(g[k]); }
      g[k].righe.push(p);
    });
    return out;
  }
  function vPren() {
    var o = oggi(), att = inAttesa();
    var prossime = righe.filter(function (p) { return p.evento_data >= o && p.stato !== "in_attesa"; });
    var passate = righe.filter(function (p) { return p.evento_data < o && p.stato !== "in_attesa"; }).reverse();
    box.appendChild(n("h1", null, "Prenotazioni"));
    var chips = n("div", "g-chips");
    [["prossime", "Prossime", prossime.length], ["attesa", "Da rispondere", att.length], ["passate", "Passate", null]].forEach(function (d) {
      var b = n("button", "g-chip"); b.type = "button";
      b.appendChild(document.createTextNode(d[1]));
      if (d[2]) b.appendChild(n("b", null, String(d[2])));
      b.setAttribute("aria-pressed", filtro === d[0] ? "true" : "false");
      b.addEventListener("click", function () { filtro = d[0]; disegna(); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    if (filtro === "attesa") {
      if (!att.length) box.appendChild(vuoto("Nessuna richiesta da rispondere."));
      att.forEach(function (p) { box.appendChild(richiesta(p)); });
    } else {
      var lista = filtro === "passate" ? passate : prossime;
      if (!lista.length) box.appendChild(vuoto(filtro === "passate" ? "Nessuna prenotazione negli ultimi 60 giorni." : "Nessuna prenotazione per le prossime serate."));
      gruppi(lista).forEach(function (g) { box.appendChild(cartaGruppo(g, filtro === "passate")); });
    }
    risposteBox();
  }
  function vuoto(t) { var v = n("div", "lc-vuoto"); v.appendChild(n("span", null, t)); return v; }
  function cartaGruppo(g, passata) {
    var card = n("div", "lc-card");
    var conf = g.righe.filter(function (p) { return p.stato === "confermata"; });
    var altre = g.righe.filter(function (p) { return p.stato !== "confermata"; });
    var pers = conf.reduce(function (s, p) { return s + (p.persone || 0); }, 0);
    var arr = conf.filter(function (p) { return p.arrivato_at; }).length;
    var meta = g.righe.length + (g.righe.length === 1 ? " richiesta" : " richieste") + " · " + conf.length + (conf.length === 1 ? " confermata" : " confermate") + " · " + persone(pers)
      + (passata && conf.length ? " · " + arr + " arrivati" : "");
    var s = serataDi({ evento_data: g.day, evento_titolo: g.titolo });
    if (s) card.appendChild(schedaSerata(s, meta));
    else { var t = testaGruppo(g); t.m.appendChild(n("div", "m", meta)); card.appendChild(t.r); }
    if (conf.length) {
      var h = n("div", "lc-subh"); h.appendChild(n("span", null, "Confermate")); h.appendChild(n("span", null, String(conf.length))); card.appendChild(h);
      conf.forEach(function (p) { card.appendChild(ospite(p, passata ? { stato: true } : { contatti: true, arrivo: g.day === oggi() })); });
    }
    if (altre.length) {
      var h2 = n("div", "lc-subh"); h2.appendChild(n("span", null, "Non confermate")); h2.appendChild(n("span", null, String(altre.length))); card.appendChild(h2);
      altre.forEach(function (p) { card.appendChild(ospite(p, { stato: true })); });
    }
    return card;
  }
  function risposteBox() {
    var h = n("div", "g-sez"); h.appendChild(n("h2", null, "Risposte pronte")); h.appendChild(n("span", null, "un tocco per rispondere")); box.appendChild(h);
    var w = n("div", "lc-rp"), msg = n("p", "g-err");
    var rp = risposte();
    function salvaTutte(lista, btn) {
      if (btn) btn.disabled = true;
      rpc("salva_risposte", { p_risposte: lista }).then(function () { loc.risposte = lista; disegna(); })
        .catch(function (e) { if (btn) btn.disabled = false; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message); });
    }
    rp.forEach(function (r, i) {
      var s = n("span", r.no ? "no" : "si"); s.appendChild(ic(r.no ? "no" : "ok")); s.appendChild(document.createTextNode(r.testo));
      var via = bottone("via", null, function () { salvaTutte(rp.filter(function (_, j) { return j !== i; }).map(function (x) { return x.raw; }), via); }, "no");
      via.setAttribute("aria-label", "Togli: " + r.testo);
      s.appendChild(via);
      w.appendChild(s);
    });
    var add = bottone("add", "Scrivi la tua", function () {
      var f = n("form", "g-form");
      var inp = n("input", "g-in"); inp.type = "text"; inp.maxLength = 120; inp.required = true; inp.placeholder = "Es. Confermato, tavolo vicino alla consolle";
      inp.setAttribute("aria-label", "Nuova risposta pronta");
      f.appendChild(inp);
      var no = false, seg = n("div", "lc-seg");
      [["Per confermare", false], ["Per dire di no", true]].forEach(function (d) {
        var b = bottone("", d[0], function () { no = d[1]; Array.prototype.forEach.call(seg.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); });
        b.setAttribute("aria-pressed", d[1] === no ? "true" : "false"); seg.appendChild(b);
      });
      f.appendChild(seg);
      var ok = n("button", "g-btn main", "Salva"); ok.type = "submit"; f.appendChild(ok);
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var t = inp.value.trim(); if (!t) return;
        salvaTutte(rp.map(function (x) { return x.raw; }).concat([(no ? "NO|" : "") + t]), ok);
      });
      w.replaceWith(f); inp.focus();
    }, "piu");
    if (rp.length < 6) w.appendChild(add);
    box.appendChild(w); box.appendChild(msg);
    box.appendChild(n("p", "g-nota", "Le trovi sotto ogni richiesta: con la spunta confermano, con la croce dicono di no. Il cliente legge il messaggio."));
  }

  // ---- Le vostre serate -----------------------------------------------------------------
  function livello() {
    if (loc.locandine) return loc.locandine;
    var v = String(indFoglio && indFoglio.Locandine || "").trim().toUpperCase();
    return v === "SI" || v === "SÌ" || v === "SÍ" ? "SI" : v === "PRENOTA" || v === "NO" ? v : "";
  }
  function prenotaDi(s) {
    var c = corr[s.e.eid], pr = c && c.prenota ? c.prenota : (String(foglio[s.e.eid] && foglio[s.e.eid].Prenota || "").toUpperCase() === "SI" ? "SI" : "");
    return (loc.tutte && pr !== "NO") || pr === "SI";
  }
  function eKairos(s) {
    var img = String(s.e.image || "");
    return !img || img === s.e.kairos || /(^|\/)k-[^\/]*$/.test(img.split("?")[0]);
  }
  // La locandina del locale per questa serata: quella che il bot tiene da parte, la foto sul sito o il post Instagram.
  function laLoro(s) {
    if (/^img\/[A-Za-z0-9._-]+$/.test(s.e.locandina_nascosta || "")) return "https://kairosolbia.it/data/" + s.e.locandina_nascosta;
    if (!eKairos(s) && /^img\/[A-Za-z0-9._-]+$/.test(s.e.image || "")) return "https://kairosolbia.it/data/" + s.e.image;
    return IG_POST.test(s.e.url || "") ? String(s.e.url).split("?")[0] : "";
  }
  function salvaSerata(s, prenota, locandina, url, msg, poi) {
    msg.className = "g-ok"; msg.textContent = "Salvo…";
    return rpc("locale_serata", { p_id: s.e.eid, p_profilo: s.venue, p_giorno: s.day, p_titolo: s.e.title, p_luogo: s.e.where || null,
                                  p_prenota: prenota, p_locandina: locandina, p_url: url || null })
      .then(function () {
        var c = corr[s.e.eid] || (corr[s.e.eid] = { id: s.e.eid });
        c.prenota = prenota;
        if (locandina === "kairos") c.locandina_url = "NO";
        else if (locandina === "loro") c.locandina_url = url;
        if (poi) poi();
        msg.className = "g-ok"; msg.textContent = "Salvato.";
      }).catch(function (e) {
        if (e && e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); return; }
        msg.className = "g-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        throw e;
      });
  }
  function interruttore(titoloT, nota, on, fn) {
    var l = n("label", "lc-sw");
    var t = n("div"); t.appendChild(n("div", "h", titoloT)); var m = n("div", "m", nota); t.appendChild(m);
    var cb = n("input"); cb.type = "checkbox"; cb.checked = !!on;
    l.appendChild(t); l.appendChild(cb); l.appendChild(n("i"));
    cb.addEventListener("change", function () { fn(cb.checked, cb, m); });
    return l;
  }
  function segmento(voci, scelto, fn) {
    var seg = n("div", "lc-seg");
    voci.forEach(function (v) {
      var b = bottone("", v[1], function () { fn(v[0], b); });
      b.setAttribute("aria-pressed", v[0] === scelto ? "true" : "false");
      if (v[2]) b.disabled = true;
      seg.appendChild(b);
    });
    return seg;
  }
  function cartaSerata(s) {
    var card = n("div", "lc-card"), c = corr[s.e.eid] || {};
    card.appendChild(schedaSerata(s));
    if (c.nascondi) { var hd = n("div", "lc-row"); hd.appendChild(n("div", "m lc-gold", "Nascosta da Kairos: non si vede nell'app. Per rimetterla scrivete a Kairos.")); card.appendChild(hd); }
    // Prenota
    var r1 = n("div", "lc-row"), m1 = n("p", "g-ok");
    r1.appendChild(interruttore("Prenota con Kairos", "Le persone chiedono un posto dall'app, voi confermate.", prenotaDi(s), function (si, cb) {
      cb.disabled = true;
      salvaSerata(s, si ? "SI" : "NO", null, null, m1).then(function () { cb.disabled = false; }, function () { cb.checked = !si; cb.disabled = false; });
    }));
    r1.appendChild(m1); card.appendChild(r1);
    // Locandina
    var r2 = n("div", "lc-row"), m2 = n("p", "g-ok"), lv = livello();
    r2.appendChild(n("div", "h", "Locandina su Kairos"));
    var loro = laLoro(s);
    var ora = c.locandina_url === "NO" ? "kairos" : c.locandina_url ? "loro" : (eKairos(s) ? "kairos" : "loro");
    var spiega = n("div", "m");
    function testoLoc(v) {
      if (lv === "NO") return "Avete scelto «Mai» per tutte le serate: si vede quella di Kairos.";
      if (v === "kairos") return "Si vede quella di Kairos, con titolo, data e locale.";
      return c.locandina_url && c.locandina_url !== "NO" ? "Si vede la vostra. Se è appena cambiata, la vedete su Kairos dal prossimo aggiornamento." : "Si vede la vostra, presa dal vostro post.";
    }
    r2.appendChild(segmento([["loro", "La vostra", lv === "NO" || (!loro && ora !== "loro")], ["kairos", "Quella di Kairos", lv === "NO"]], lv === "NO" ? "kairos" : ora, function (v, b) {
      if (v === ora) return;
      var seg = b.parentNode;
      Array.prototype.forEach.call(seg.children, function (x) { x.disabled = true; });
      salvaSerata(s, (corr[s.e.eid] || {}).prenota || null, v, v === "loro" ? loro : null, m2).then(function () {
        ora = v;
        Array.prototype.forEach.call(seg.children, function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); x.disabled = false; });
        spiega.textContent = testoLoc(v);
        if (v === "loro") spiega.textContent = "Fatto: la vedete su Kairos dal prossimo aggiornamento.";
      }, function () { Array.prototype.forEach.call(seg.children, function (x) { x.disabled = false; }); });
    }));
    spiega.textContent = testoLoc(lv === "NO" ? "kairos" : ora);
    if (!loro && ora !== "loro" && lv !== "NO") spiega.textContent += " Non troviamo una vostra locandina per questa serata.";
    r2.appendChild(spiega); r2.appendChild(m2); card.appendChild(r2);
    // In evidenza
    var r3 = n("div", "lc-row");
    r3.appendChild(n("div", "h", "In evidenza"));
    var ev = n("div", "m");
    if (evidenza(s)) { ev.appendChild(n("span", "lc-gold", "Sì")); ev.appendChild(document.createTextNode(", in cima a Kairos fino alla serata.")); }
    else ev.textContent = "No. Per metterla in cima a Kairos scrivete a Kairos.";
    r3.appendChild(ev); card.appendChild(r3);
    // Correzione
    var r4 = n("div", "lc-row");
    var pend = proposte.filter(function (q) { return q.eid === s.e.eid; })[0];
    if (pend && pend.stato === "attesa") r4.appendChild(n("div", "m lc-gold", "In attesa di Kairos: " + [pend.titolo, pend.ora].filter(Boolean).join(" · ")));
    else if (pend && pend.stato === "ok") r4.appendChild(n("div", "m", "Correzione approvata da Kairos."));
    else if (pend && pend.stato === "no") r4.appendChild(n("div", "m", "Correzione non approvata: per dubbi scrivete a Kairos."));
    var corr4 = bottone("lc-b", "Correggi orario o titolo", function () { r4.replaceChild(modulo(s, r4), corr4); }, "edit");
    r4.appendChild(corr4);
    card.appendChild(r4);
    return card;
  }
  function modulo(s, riga) {
    var f = n("form", "g-form piatto");
    var two = n("div", "g-two");
    var t = n("input", "g-in"); t.type = "text"; t.maxLength = 120; t.value = titolo(s); t.setAttribute("aria-label", "Titolo");
    var o = n("input", "g-in"); o.type = "text"; o.inputMode = "numeric"; o.maxLength = 5; o.value = ora(s) || ""; o.placeholder = "23:00"; o.setAttribute("aria-label", "Ora");
    two.appendChild(t); two.appendChild(o); f.appendChild(two);
    var nota = n("input", "g-in"); nota.type = "text"; nota.maxLength = 300; nota.placeholder = "Nota per Kairos (se serve)"; nota.setAttribute("aria-label", "Nota per Kairos");
    f.appendChild(nota);
    var err = n("p", "g-err"); f.appendChild(err);
    var b = n("button", "g-btn main", "Manda a Kairos"); b.type = "submit"; f.appendChild(b);
    f.appendChild(n("p", "g-nota", "Kairos controlla e approva: la correzione si vede di solito dal giro successivo."));
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); err.textContent = "";
      var oo = o.value.trim(), m = oo.match(/^([01]?\d|2[0-3])[:.]([0-5]\d)$/);
      if (oo && !m) { err.textContent = "Ora non valida: scrivete per esempio 23:30."; return; }
      if (m) oo = ("0" + m[1]).slice(-2) + ":" + m[2];
      b.disabled = true; b.textContent = "Invio…";
      rpc("proponi_correzione", { p_id: s.e.eid, p_profilo: s.venue, p_giorno: s.day, p_titolo_attuale: titolo(s), p_ora_attuale: ora(s) || null,
                                  p_titolo: t.value.trim(), p_ora: oo || null, p_nota: nota.value.trim() || null })
        .then(function () { return rpc("locale_proposte"); }).then(function (q) { proposte = q || []; disegna(); })
        .catch(function (e) {
          if (e && e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); return; }
          b.disabled = false; b.textContent = "Manda a Kairos";
          err.textContent = /niente da cambiare/.test(e.message) ? "Non avete cambiato niente." : "Non inviata: " + (senzaRete(e) ? "senza connessione" : e.message);
        });
    });
    setTimeout(function () { t.focus(); }, 0);
    return f;
  }
  function vSerate() {
    box.appendChild(n("h1", null, "Le vostre serate"));
    if (A) A.sezione(box, aggiunte);
    var h = n("div", "g-sez"); h.appendChild(n("h2", null, "Prossime")); h.appendChild(n("span", null, String(serate.length))); box.appendChild(h);
    if (!serate.length) box.appendChild(vuoto("Nessuna vostra serata su Kairos nei prossimi 30 giorni. Kairos le prende dai vostri post su Instagram."));
    serate.forEach(function (s) { box.appendChild(cartaSerata(s)); });
    var h2 = n("div", "g-sez"); h2.appendChild(n("h2", null, "Per tutte le serate")); box.appendChild(h2);
    var card = n("div", "lc-card");
    var r1 = n("div", "lc-row"), m1 = n("p", "g-ok");
    function salvaImp(tutte, liv, ind, msg) {
      msg.className = "g-ok"; msg.textContent = "Salvo…";
      return rpc("locale_impostazioni", { p_tutte: tutte, p_locandine: liv || null, p_indirizzo: ind || null }).then(function () {
        loc.tutte = tutte; loc.locandine = liv || null; loc.indirizzo = ind || null;
        msg.className = "g-ok"; msg.textContent = "Salvato.";
      }).catch(function (e) {
        if (e && e.message === "fuori") { login("Sessione scaduta: entra di nuovo."); throw e; }
        msg.className = "g-err"; msg.textContent = "Non salvato: " + (senzaRete(e) ? "senza connessione" : e.message);
        throw e;
      });
    }
    r1.appendChild(interruttore("Prenota su tutte le serate", "Spento: Prenota c'è solo sulle serate dove lo accendete voi.", loc.tutte, function (si, cb) {
      cb.disabled = true;
      salvaImp(si, loc.locandine, loc.indirizzo, m1).then(function () { cb.disabled = false; disegna(); }, function () { cb.checked = !si; cb.disabled = false; });
    }));
    r1.appendChild(m1); card.appendChild(r1);
    var r2 = n("div", "lc-row"), m2 = n("p", "g-ok"), lv = livello();
    r2.appendChild(n("div", "h", "Le vostre locandine su Kairos"));
    r2.appendChild(segmento([["SI", "Sempre"], ["PRENOTA", "Con Prenota"], ["NO", "Mai"]], lv, function (v, b) {
      salvaImp(loc.tutte, v, loc.indirizzo, m2).then(function () { disegna(); }, function () { /* il messaggio c'è già */ });
    }));
    r2.appendChild(n("div", "m", lv === "SI" ? "Su ogni serata si vede la vostra locandina."
      : lv === "PRENOTA" ? "La vostra locandina si vede sulle serate con Prenota. Sulle altre, quella di Kairos."
      : lv === "NO" ? "Kairos disegna la sua locandina con titolo, data e locale."
      : "Non ci avete ancora detto niente: per ora si vede quella di Kairos."));
    r2.appendChild(m2); card.appendChild(r2);
    var r3 = n("div", "lc-row"), m3 = n("p", "g-ok");
    r3.appendChild(n("div", "h", "Indirizzo"));
    var ind = loc.indirizzo || (indFoglio && [indFoglio.Indirizzo, indFoglio.Paese].filter(Boolean).join(", ")) || "";
    var daFare = !ind || /da completare/i.test(String(indFoglio && indFoglio["Note (da dove viene l'indirizzo)"] || "")) && !loc.indirizzo;
    var testoInd = n("div", "m" + (daFare ? " lc-gold" : ""), ind ? ind + (daFare ? " · da controllare" : "") : "Da completare: serve per «Come arrivare» e per la mappa.");
    r3.appendChild(testoInd);
    var bi = bottone("lc-b", ind ? "Cambia indirizzo" : "Scrivi l'indirizzo", function () {
      var f = n("form", "g-form piatto");
      var inp = n("input", "g-in"); inp.type = "text"; inp.maxLength = 200; inp.value = ind; inp.placeholder = "Via e numero, CAP, paese"; inp.setAttribute("aria-label", "Indirizzo");
      f.appendChild(inp);
      var ok = n("button", "g-btn main", "Salva indirizzo"); ok.type = "submit"; f.appendChild(ok);
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var v = inp.value.trim();
        if (v.length < 3) { m3.className = "g-err"; m3.textContent = "Scrivete almeno via e paese."; return; }
        ok.disabled = true;
        salvaImp(loc.tutte, loc.locandine, v, m3).then(function () { disegna(); }, function () { ok.disabled = false; });
      });
      bi.replaceWith(f); inp.focus();
    }, "edit");
    r3.appendChild(bi); r3.appendChild(m3); card.appendChild(r3);
    box.appendChild(card);
    box.appendChild(n("p", "g-nota", "Prenota cambia subito nell'app. Locandine, indirizzo e correzioni si vedono dal prossimo aggiornamento di Kairos."));
  }

  // ---- Numeri ---------------------------------------------------------------------------------
  function vNumeri() {
    var dal = piuGiorni(oggi(), -30);
    box.appendChild(n("h1", null, "Numeri"));
    box.appendChild(n("p", "g-sub", "Ultimi 30 giorni con Kairos"));
    var mese = righe.filter(function (p) { return p.evento_data >= dal && p.evento_data <= oggi(); });
    var conf = mese.filter(function (p) { return p.stato === "confermata"; });
    var pers = conf.reduce(function (s, p) { return s + (p.persone || 0); }, 0);
    var arr = conf.filter(function (p) { return p.arrivato_at; });
    var k = n("div", "g-kpi");
    [[mese.length, mese.length === 1 ? "richiesta" : "richieste"], [conf.length, conf.length === 1 ? "confermata" : "confermate"],
     [pers, pers === 1 ? "persona portata" : "persone portate"], [arr.length, "segnati «Arrivato»"]].forEach(function (x) {
      var d = n("div"); d.appendChild(n("b", null, String(x[0]))); d.appendChild(n("span", null, x[1])); k.appendChild(d);
    });
    box.appendChild(k);
    // «Com'era?» e «Ci andiamo?»: stanno in numeri.js (21/12). Se manca, resta la nota di prima.
    if (!(window.KairosNumeri && window.KairosNumeri.disegna(box, rpc)))
      box.appendChild(n("p", "g-nota", "Altri numeri (quante persone vedono le vostre serate su Kairos) arrivano presto."));
  }

  // ---- Profilo ----------------------------------------------------------------------------
  function apriProfilo() {
    var sh = velo.querySelector(".g-sheet");
    sh.textContent = "";
    var top = n("div", "g-top"); var w = n("div", "g-who");
    w.appendChild(n("h2", null, loc ? loc.nome : org ? org.nome : "Kairos Locali"));
    if (loc) w.appendChild(n("small", null, loc.profili.map(function (p) { return "@" + p; }).join(" · ")));
    top.appendChild(w);
    var x = bottone("g-x", null, chiudiProfilo, "no"); x.setAttribute("aria-label", "Chiudi"); top.appendChild(x);
    sh.appendChild(top);
    if (loc) sh.appendChild(boxNotifiche());
    var pw = bottone("g-btn", "Cambia password", function () { pw.replaceWith(moduloPassword(false)); });
    if (loc) sh.appendChild(pw); // chi organizza entra con il codice, non ha password
    sh.appendChild(bottone("g-btn link", "Esci", esci));
    var leg = n("p", "g-nota"); var a = n("a", null, "Privacy"); a.href = "privacy.html"; var b = n("a", null, "Note legali"); b.href = "note-legali.html";
    leg.appendChild(a); leg.appendChild(document.createTextNode(" · ")); leg.appendChild(b); sh.appendChild(leg);
    velo.hidden = false;
    setTimeout(function () { x.focus(); }, 0);
  }
  function chiudiProfilo() { velo.hidden = true; }
  prof.addEventListener("click", apriProfilo);
  velo.addEventListener("click", function (e) { if (e.target === velo) chiudiProfilo(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !velo.hidden) chiudiProfilo(); });

  // ---- Password -------------------------------------------------------------------------------
  function moduloPassword(primo) {
    var f = n("form", "g-form");
    var pw = n("input", "g-in"); pw.type = "password"; pw.autocomplete = "new-password"; pw.minLength = 8; pw.required = true;
    var l = n("label", "bk-field"); l.appendChild(n("span", null, "Nuova password (almeno 8 caratteri)")); l.appendChild(pw); f.appendChild(l);
    var err = n("p", "g-err", ""); f.appendChild(err);
    var b = n("button", "g-btn main", primo ? "Salva e continua" : "Salva password"); b.type = "submit"; f.appendChild(b);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); b.disabled = true; err.textContent = "";
      api("PUT", "/auth/v1/user", { password: pw.value, data: { cambia_password: false } }).then(function () {
        if (primo) { primoGiro = true; avvia(true); return; }
        var ok = n("p", "g-ok", "Password cambiata."); f.replaceWith(ok);
      }).catch(function (e) {
        b.disabled = false;
        err.textContent = /same|different/i.test(e.message) ? "Scegli una password diversa da quella di prima." : (e.message === "fuori" ? "Sessione scaduta: entra di nuovo." : "Non riesco a salvarla: " + e.message);
      });
    });
    setTimeout(function () { pw.focus(); }, 0);
    return f;
  }
  function nuovaPassword() {
    clearTimeout(timer); nav.hidden = true;
    box.textContent = "";
    box.appendChild(n("h1", null, "Scegli la tua password"));
    box.appendChild(n("p", "g-nota", "Stai usando la password provvisoria arrivata per email. Scegline una tua: la userete per entrare in Kairos Locali."));
    box.appendChild(moduloPassword(true));
  }

  // ---- Notifiche sul telefono del locale ---------------------------------------
  var FN_PUSH = URL_SB + "/functions/v1/notifica-prenotazione";
  var NOTI_KEY = "kairos_locali_notifiche";
  function b64ToBytes(b64) {
    var pad = "=".repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function notificheAttive() {
    try { return localStorage.getItem(NOTI_KEY) === "1" && Notification.permission === "granted"; } catch (e) { return false; }
  }
  var BELL = '<svg class="g-bell" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#F26B3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  function rigaAttive() {
    var r = n("div", "g-noti-on"); r.innerHTML = BELL;
    r.appendChild(n("span", null, "Notifiche attive su questo telefono"));
    return r;
  }
  function boxNotifiche() {
    if (notificheAttive()) return rigaAttive();
    var c = n("div", "g-noti");
    var h = n("div", "g-noti-h"); h.innerHTML = BELL; h.appendChild(n("span", null, "Notifiche delle prenotazioni"));
    c.appendChild(h);
    var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    if (!supported || (ios && !standalone)) {
      c.appendChild(n("div", "g-nota", ios
        ? "Su iPhone le notifiche arrivano solo dall'icona sulla schermata Home: in Safari tocca Condividi → Aggiungi alla schermata Home, poi apri Kairos Locali da lì ed entra."
        : "Questo browser non riceve notifiche. Apri questa pagina con Chrome sul telefono."));
      return c;
    }
    c.appendChild(n("div", "g-nota", "Su questo telefono ti arriva una notifica per ogni nuova richiesta, anche con Kairos chiusa. Attivale su ogni telefono dello staff che deve rispondere."));
    var b = n("button", "g-btn main", "Attiva le notifiche"); b.type = "button";
    c.appendChild(b);
    var msg = n("p", "g-err"); c.appendChild(msg);
    b.addEventListener("click", function () {
      b.disabled = true; b.textContent = "Un attimo…"; msg.textContent = "";
      Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") throw new Error("negato");
        return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; });
      }).then(function (reg) {
        return fetch(FN_PUSH).then(function (r) { return r.json(); }).then(function (j) {
          return reg.pushManager.getSubscription().then(function (old) {
            return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(j.publicKey) });
          });
        });
      }).then(function (sub) {
        return api("POST", "/rest/v1/rpc/salva_notifica_locale", { p_sub: sub.toJSON() });
      }).then(function () {
        try { localStorage.setItem(NOTI_KEY, "1"); } catch (e) {}
        c.replaceWith(rigaAttive());
      }).catch(function (err) {
        b.disabled = false; b.textContent = "Attiva le notifiche";
        msg.textContent = err && err.message === "negato"
          ? "Le notifiche sono bloccate: riattivale dalle impostazioni del telefono per kairosolbia.it."
          : "Non sono riuscito ad attivarle. Riprova tra poco.";
      });
    });
    return c;
  }

  // ---- Aggiungi un evento (aggiungi.js) ------------------------------------------------
  if (A) A.collega({
    rpc: rpc, oggi: oggi, organizzatore: function () { return !!org; },
    nomeLocale: function () { return loc ? [loc.nome, loc.indirizzo].filter(Boolean).join(", ") : ""; },
    online: function (s) { return !!(s.eid && usciti[s.eid]); },
    // La legge una funzione sul server: la chiave dell'AI non arriva mai qui.
    leggi: function (foto) { return api("POST", "/functions/v1/leggi-locandina", { foto: foto, oggi: oggi() }); },
    esempio: window.KairosProva && window.KairosProva.esempio,
    fatto: function (solo) { (solo ? Promise.resolve() : caricaAggiunte()).then(function () { if (org) disegnaOrg(); else if (loc) disegna(); }); }
  });

  // ---- Avvio ---------------------------------------------------------------------------
  function attesa() {
    box.textContent = "";
    var a = n("div", "sk"); a.style.height = "32px"; a.style.width = "50%"; box.appendChild(a);
    var b = n("div", "sk"); b.style.height = "100px"; box.appendChild(b);
    var c = n("div", "sk"); c.style.height = "160px"; box.appendChild(c);
  }
  function avvia(saltaUtente) {
    attesa(); costruisciNav();
    (saltaUtente ? Promise.resolve(null) : api("GET", "/auth/v1/user")).then(function (u) {
      if (u && u.user_metadata && u.user_metadata.cambia_password) { nuovaPassword(); return; }
      return Promise.all([caricaTutto(), caricaPren()]).then(function () {
        disegna();
        timer = setTimeout(giro, 10000);
      });
    }).catch(errore(function () { timer = setTimeout(function () { avvia(); }, 20000); }));
  }
  var ultimaVisita = Date.now();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible" || !sess || !loc) return;
    // Tornando sulla pagina: prenotazioni subito, il resto se è passato un po'.
    if (Date.now() - ultimaVisita > 5 * 60000) { ultimaVisita = Date.now(); caricaTutto().then(giro, errore()); } else giro();
  });
  if ("serviceWorker" in navigator) { try { navigator.serviceWorker.register("sw.js").catch(function () {}); } catch (e) {} }
  if (sess && daApp()) vista = "serate"; // un locale già entrato: dritto su Serate, dove c'è il tasto
  if (sess) avvia(); else login();
})();
