/* Kairos – "Ci andiamo?": andare a una serata in gruppo.
   Senza account: ogni telefono ha un codice casuale (token) e un nome.
   Sugli eventi: bottone tx("title") → crea il gruppo → link da mandare su WhatsApp.
   Pagina g.html?c=CODICE: chi c'è, Ci sono / Forse / No, Prenota per N, Invita altri.
   In prova finché non si accende per tutti: ?prova=gruppi (spegnere con ?prova=off). */
(function () {
  "use strict";

  var SUPABASE_URL = "https://mjpyyvculoxcpdsymezd.supabase.co";
  var SUPABASE_KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica
  var FN_PUSH = SUPABASE_URL + "/functions/v1/notifica-prenotazione";
  var SITE = "https://kairosolbia.it/";
  var PER_TUTTI = true; // acceso per tutti il 3/12 sera (Dario)
  var FLAG = "kairos_prova_gruppi";

  try {
    var q = new URLSearchParams(location.search).get("prova");
    if (q === "gruppi") localStorage.setItem(FLAG, "1");
    if (q === "off") localStorage.removeItem(FLAG);
  } catch (err) { /* niente memoria: resta spento */ }

  // Lingua scelta in Kairos (kairos-lang); se non c'è, quella del telefono:
  // l'amico straniero che apre il link del gruppo da WhatsApp lo legge in inglese.
  function inglese() {
    try {
      var saved = localStorage.getItem("kairos-lang");
      if (saved === "it" || saved === "en") return saved === "en";
    } catch (err) { /* niente memoria */ }
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "it";
    return !/^it/i.test(nav);
  }
  // Errori del server (in italiano) tradotti da prenota.js quando serve.
  function errTesto(er) {
    var m = er && er.message;
    if (window.KairosPrenota && window.KairosPrenota.errore) return window.KairosPrenota.errore(m);
    return m || tx("errore");
  }
  var T = {
    it: { btn: "Ci andiamo?", persone: "persone ci vanno", title: "Ci andiamo?", intro: "Crei il gruppo e lo mandi agli amici su WhatsApp: ognuno risponde Ci sono, Forse o No, e vedi subito chi c'è.",
      nome: "Il tuo nome", crea: "Crea il gruppo", attimo: "Un attimo…", small: "Il gruppo lo vede solo chi ha il link. Si cancella da solo qualche settimana dopo la serata.",
      creato: "Gruppo creato", creatoSub: "Ora mandalo ai tuoi amici: aprono il link e rispondono con un tocco.", manda: "Manda su WhatsApp", apri: "Apri il gruppo",
      scrivi: "Scrivi il tuo nome.", errore: "Qualcosa non ha funzionato. Riprova.", tuo: "Il tuo gruppo", di: "IL GRUPPO DI ", ci: "ci sono", forse: "forse", no: "no",
      si_: "Ci sono", forse_: "Forse", no_: "No", tu: " (tu)", tuaRisp: "LA TUA RISPOSTA", eTu: "E TU?", prenotaPer: "Prenota per ", invita: "Invita altri su WhatsApp",
      arrivare: "Come arrivare", altre: "Guarda le altre serate su Kairos →", passata: "La serata è passata.", post: "Vedi il post del locale ›", dettagli: "Dettagli e biglietti ›",
      tutto: "Leggi tutto", nonTrovato: "Gruppo non trovato", nonTrovatoTx: "Il link non è giusto oppure il gruppo è stato cancellato dopo la serata.", oggi: "Guarda cosa c'è oggi a Olbia",
      caricaErr: "Non riesco a caricare il gruppo. Controlla la connessione e riprova.", elimina: "Elimina il gruppo", eliminaDue: "Tocca di nuovo per eliminarlo", eliminato: "Gruppo eliminato", eliminatoTx: "Chi apre il link vedrà che il gruppo non c'è più.", eliminaErr: "Non sono riuscito a eliminarlo. Riprova.", linkErr: "Questo link non è completo. Chiedi agli amici di rimandartelo.", vaiOggi: "Vai agli eventi di oggi", 
      avviso: "Avvisami quando qualcuno risponde", avvisoOk: "Fatto: ti arriva una notifica quando qualcuno risponde.", attiva: "Attiva l'avviso",
      avvisoIos: "Su iPhone le notifiche arrivano solo dentro Kairos aperto dall'icona sulla schermata Home: la prossima volta crea il gruppo da lì e potrai attivare l'avviso.",
      avvisoNo: "Questo browser non riceve notifiche: ricontrolla qui chi ha risposto.", bloccate: "Le notifiche sono bloccate: puoi riattivarle dalle impostazioni del telefono.",
      avvisoErr: "Non sono riuscito ad attivarlo. Riprova tra poco." },
    en: { btn: "Who's in?", persone: "people going", title: "Who's in?", intro: "Create a group and send it to your friends on WhatsApp: everyone answers In, Maybe or Out, and you see who's coming.",
      nome: "Your name", crea: "Create the group", attimo: "One moment…", small: "Only people with the link can see the group. It deletes itself a few weeks after the night.",
      creato: "Group created", creatoSub: "Now send it to your friends: they open the link and answer with one tap.", manda: "Send on WhatsApp", apri: "Open the group",
      scrivi: "Write your name.", errore: "Something went wrong. Please try again.", tuo: "Your group", di: "", ci: "in", forse: "maybe", no: "out",
      si_: "I'm in", forse_: "Maybe", no_: "Out", tu: " (you)", tuaRisp: "YOUR ANSWER", eTu: "ARE YOU IN?", prenotaPer: "Book for ", invita: "Invite more on WhatsApp",
      arrivare: "Directions", altre: "See more nights on Kairos →", passata: "This night is over.", post: "See the venue's post ›", dettagli: "Details and tickets ›",
      tutto: "Read more", nonTrovato: "Group not found", nonTrovatoTx: "The link is wrong or the group was deleted after the night.", oggi: "See what's on in Olbia today",
      caricaErr: "I can't load the group. Check your connection and try again.", elimina: "Delete group", eliminaDue: "Tap again to delete it", eliminato: "Group deleted", eliminatoTx: "Anyone opening the link will see the group is gone.", eliminaErr: "I couldn't delete it. Try again.", linkErr: "This link is not complete. Ask your friends to send it again.", vaiOggi: "See today's events", 
      avviso: "Tell me when someone answers", avvisoOk: "Done: you'll get a notification when someone answers.", attiva: "Turn on alerts",
      avvisoIos: "On iPhone, notifications only work in Kairos opened from the Home Screen icon: next time create the group from there.",
      avvisoNo: "This browser can't get notifications: check back here to see who answered.", bloccate: "Notifications are blocked: you can turn them on in your phone settings.",
      avvisoErr: "I couldn't turn it on. Try again shortly." }
  };
  var PIN = '<svg class="ic-line" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
  var USERS = '<svg class="ic-line" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
  var BELL = '<svg class="ic-bell" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#F26B3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
  function tx(k) { return (inglese() ? T.en : T.it)[k]; }
  var GIORNI_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MESI_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var OMINI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2c3 .2 5.5 2.6 5.5 5.8"/></svg>';

  function attivo() {
    if (PER_TUTTI) return true;
    try {
      if (new URLSearchParams(location.search).get("prova") === "gruppi") return true;
      return localStorage.getItem(FLAG) === "1";
    } catch (err) { return false; }
  }

  function token() {
    try {
      var t = localStorage.getItem("kairos_token");
      if (t && t.length >= 16) return t;
      var a = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(a);
      t = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem("kairos_token", t);
      return t;
    } catch (err) {
      return "t" + Date.now() + Math.random().toString(16).slice(2, 12);
    }
  }
  // Gruppi creati o a cui ho risposto da questo telefono (per "I tuoi gruppi").
  function ricorda(codice, giorno, titolo) {
    try {
      var l = JSON.parse(localStorage.getItem("kairos_miei_gruppi") || "[]").filter(function (x) { return x && x.c !== codice; });
      l.unshift({ c: codice, d: giorno, t: titolo });
      localStorage.setItem("kairos_miei_gruppi", JSON.stringify(l.slice(0, 10)));
      document.dispatchEvent(new CustomEvent("kairos-mie")); // la barra in basso aggiorna il numero
    } catch (err) {}
  }
  function dimentica(codice) {
    try {
      var l = JSON.parse(localStorage.getItem("kairos_miei_gruppi") || "[]").filter(function (x) { return x && x.c !== codice; });
      localStorage.setItem("kairos_miei_gruppi", JSON.stringify(l));
    } catch (err) {}
  }
  // "Oggi" della serata: cambia alle 05:00 (lo stesso di app.js e prenota.js).
  function oggiSerata() {
    if (window.KairosPrenota && window.KairosPrenota.oggi) return window.KairosPrenota.oggi();
    if (window.KairosOggi) return window.KairosOggi();
    try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - 5 * 3600000)); }
    catch (err) { return new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10); }
  }
  function miei() {
    try {
      var oggi = oggiSerata();
      return JSON.parse(localStorage.getItem("kairos_miei_gruppi") || "[]").filter(function (x) { return x && x.c && x.d >= oggi; });
    } catch (err) { return []; }
  }
  function nomeSalvato() { try { return localStorage.getItem("kairos_nome") || ""; } catch (err) { return ""; } }
  function salvaNome(n) { try { localStorage.setItem("kairos_nome", n); } catch (err) {} }

  function rpc(nome, args) {
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + nome, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      body: JSON.stringify(args)
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (body) {
        if (!r.ok) throw new Error((body && body.message) || "Qualcosa non ha funzionato. Riprova.");
        return body;
      });
    });
  }

  function node(tag, attrs, text) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") el.className = attrs[k]; else el.setAttribute(k, attrs[k]);
    });
    if (text != null) el.textContent = text;
    return el;
  }
  function track(path) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, event: true }); } catch (err) {}
  }

  var GIORNI = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
  var MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  function giornoLungo(iso) {
    var p = String(iso || "").split("-");
    if (p.length !== 3) return iso || "";
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12));
    if (inglese()) return GIORNI_EN[d.getUTCDay()] + " " + (+p[2]) + " " + MESI_EN[+p[1] - 1];
    return GIORNI[d.getUTCDay()] + " " + (+p[2]) + " " + MESI[+p[1] - 1];
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function locale(luogo) { return String(luogo || "").split(/\s[—–-]\s|,/)[0].trim(); }

  function immagineAssoluta(e) {
    var v = String(e.localImage || e.image || "");
    if (/^img\/[A-Za-z0-9._-]+$/.test(v)) return SITE + "data/" + v;
    if (/^data\/img\/[A-Za-z0-9._-]+$/.test(v)) return SITE + v;
    return /^https:\/\//.test(v) ? v : "";
  }
  function corta(t, n) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    return t.length > n ? t.slice(0, n).replace(/\s+\S*$/, "") + "…" : t;
  }

  function linkGruppo(codice, slug) {
    return slug ? SITE + "e/" + slug + "-i" + (inglese() ? "-en" : "") + ".html?g=" + codice : SITE + "g.html?c=" + codice;
  }
  // Solo il link: WhatsApp mostra la scheda «Ci andiamo?» della serata (26/12).
  function waHref(link) { return "https://wa.me/?text=" + encodeURIComponent(link); }
  // Sul telefono usa la condivisione del sistema (WhatsApp, Messaggi…):
  // su iPhone il link wa.me a volte arriva a WhatsApp con l'indirizzo della pagina invece del messaggio.
  function collegaInvio(a, link) {
    a.addEventListener("click", function (ev) {
      track("gruppi/whatsapp");
      if (!navigator.share) return;
      ev.preventDefault();
      navigator.share({ url: link }).catch(function (er) {
        if (er && er.name !== "AbortError") location.href = waHref(link);
      });
    });
  }

  // ---- Quanti gruppi per serata (mostrato solo da 2 in su) ----
  var conteggi = null;
  var attesa = [];
  function caricaConteggi() {
    if (conteggi || !attivo()) return;
    conteggi = {};
    rpc("conta_gruppi", {}).then(function (rows) {
      (rows || []).forEach(function (r) { if (r && r.slug) conteggi[r.slug] = { gruppi: r.gruppi, persone: r.persone }; });
      attesa.forEach(function (f) { f(); });
      attesa = [];
    }).catch(function () {});
  }

  // ---- Bottone sull'evento (stile DICE: pillola bianca + omini; accanto al Prenota) ----
  var COLORI = ["#F26B3A", "#FFC46B", "#8AB4F8"];
  function bottone(e, giorno, slug, book) {
    if (!attivo() || !e || e.kind === "cinema" || e.kind === "demo" || !e.title) return null;
    caricaConteggi();
    var box = node("div", { class: "grp-box" });
    var row = node("div", { class: "grp-row" });
    var b = node("button", { type: "button", class: "grp-btn" });
    b.innerHTML = OMINI;
    b.appendChild(node("span", null, tx("btn")));
    b.addEventListener("click", function () { apri(e, giorno, slug); });
    row.appendChild(b);
    if (book) { book.classList.add("grp-book-btn"); row.appendChild(book); }
    box.appendChild(row);
    var info = node("div", { class: "grp-go" });
    box.appendChild(info);
    function mostra() {
      var c = slug && conteggi ? conteggi[slug] : null;
      info.textContent = "";
      if (!c) return;
      var st = node("span", { class: "grp-stack", "aria-hidden": "true" });
      for (var i = 0; i < Math.min(3, c.gruppi); i++) {
        var ic = node("i");
        ic.style.background = COLORI[i];
        ic.innerHTML = OMINI;
        st.appendChild(ic);
      }
      if (c.gruppi > 3) st.appendChild(node("i", { class: "grp-plus" }, "+" + (c.gruppi - 3)));
      info.appendChild(st);
      info.appendChild(node("span", null, c.persone + " " + tx("persone")));
    }
    if (conteggi && Object.keys(conteggi).length) mostra(); else attesa.push(mostra);
    return box;
  }

  // Nella lista: "5 persone ci vanno" sotto la serata (solo se ci sono gruppi).
  function persone(slug) {
    if (!attivo() || !slug) return null;
    caricaConteggi();
    var s = node("span", { class: "ev-going" });
    function mostra() {
      var c = conteggi ? conteggi[slug] : null;
      if (!c || !c.persone) return;
      s.innerHTML = OMINI;
      s.appendChild(node("span", null, c.persone + " " + tx("persone")));
    }
    if (conteggi && Object.keys(conteggi).length) mostra(); else attesa.push(mostra);
    return s;
  }

  var dlg = null;
  function chiudi() {
    if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg);
    dlg = null;
    document.body.classList.remove("no-scroll");
  }

  function apri(e, giorno, slug) {
    chiudi();
    track("gruppi/apri/" + (slug || "evento"));
    dlg = node("div", { class: "bk-overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "grp-title" });
    var sheet = node("form", { class: "bk-sheet", novalidate: "" });
    sheet.appendChild(node("div", { class: "bk-handle", "aria-hidden": "true" }));
    var head = node("div", { class: "bk-head" });
    var titles = node("div");
    titles.appendChild(node("h2", { id: "grp-title" }, tx("title")));
    titles.appendChild(node("p", { class: "bk-sub" }, tx("intro")));
    head.appendChild(titles);
    var x = node("button", { type: "button", class: "bk-x", "aria-label": inglese() ? "Close" : "Chiudi" }, "×");
    x.addEventListener("click", chiudi);
    head.appendChild(x);
    sheet.appendChild(head);
    sheet.appendChild(node("div", { class: "grp-ev" }, e.title + " · " + cap(giornoLungo(giorno)) + (e.where ? " · " + locale(e.where) : "")));
    var lab = node("label", { class: "bk-field" });
    lab.appendChild(node("span", null, tx("nome")));
    var nome = node("input", { type: "text", name: "nome", autocomplete: "given-name", maxlength: "30", required: "" });
    nome.value = nomeSalvato();
    lab.appendChild(nome);
    sheet.appendChild(lab);
    var err = node("p", { class: "bk-err", role: "alert" });
    sheet.appendChild(err);
    var go = node("button", { type: "submit", class: "bk-send" }, tx("crea"));
    sheet.appendChild(go);
    sheet.appendChild(node("p", { class: "grp-small" }, tx("small")));
    sheet.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var n = nome.value.trim();
      if (n.length < 2) { err.textContent = tx("scrivi"); nome.focus(); return; }
      go.disabled = true; go.textContent = tx("attimo"); err.textContent = "";
      salvaNome(n);
      var ora = (e.times && e.times[0]) ? String(e.times[0]).slice(0, 5) : "";
      var U = window.KairosUmano, invia = U ? function (nome, args) { return U.manda(nome, args, rpc); } : rpc; // umano.js: spento, va dritto
      invia("crea_gruppo", {
        p_slug: slug || "", p_titolo: e.title, p_giorno: giorno, p_ora: ora,
        p_luogo: e.where || "", p_venue: e.venue || "", p_nome: n, p_token: token(),
        p_desc: String(e.desc || e.caption || "").slice(0, 400), p_link: /^https:\/\//.test(e.url || "") ? e.url : "",
        p_img: immagineAssoluta(e)
      }).then(function (codice) {
        track("gruppi/creato/" + (slug || "evento"));
        ricorda(codice, giorno, e.title);
        var g = { titolo: e.title, giorno: giorno, luogo: e.where || "", descrizione: e.desc || "" };
        var link = linkGruppo(codice, slug);
        sheet.textContent = "";
        sheet.appendChild(node("div", { class: "bk-handle", "aria-hidden": "true" }));
        sheet.appendChild(node("h2", { class: "grp-ok" }, tx("creato")));
        sheet.appendChild(node("p", { class: "bk-sub" }, tx("creatoSub")));
        var wa = node("a", { class: "bk-send grp-wa", href: waHref(link), target: "_blank", rel: "noopener" }, tx("manda"));
        collegaInvio(wa, link);
        sheet.appendChild(wa);
        var vai = node("a", { class: "pr-btn grp-open", href: "g.html?c=" + encodeURIComponent(codice) }, tx("apri"));
        sheet.appendChild(vai);
      }).catch(function (er) {
        go.disabled = false; go.textContent = tx("crea");
        err.textContent = errTesto(er);
      });
    });
    dlg.addEventListener("click", function (ev) { if (ev.target === dlg) chiudi(); });
    dlg.appendChild(sheet);
    document.body.appendChild(dlg);
    document.body.classList.add("no-scroll");
    if (!nome.value) nome.focus();
  }

  // ---- Pagina del gruppo (g.html) ----
  function b64ToBytes(b64) {
    var pad = "=".repeat((4 - b64.length % 4) % 4);
    var raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  function avvisoCreatore(g) {
    var wrap = node("div", { class: "pr-save" });
    var at = node("div", { class: "pr-save-t bell" }); at.innerHTML = BELL; at.appendChild(node("span", null, tx("avviso"))); wrap.appendChild(at);
    var supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var standalone = window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
    if (g.notifiche) { wrap.appendChild(node("div", { class: "pr-save-s" }, tx("avvisoOk"))); return wrap; }
    if (!supported || (ios && !standalone)) {
      wrap.appendChild(node("div", { class: "pr-save-s" }, ios
        ? tx("avvisoIos")
        : tx("avvisoNo")));
      return wrap;
    }
    var b = node("button", { type: "button", class: "pr-btn" }, tx("attiva"));
    var msg = node("div", { class: "pr-save-s" }, "");
    b.addEventListener("click", function () {
      b.disabled = true; b.textContent = tx("attimo");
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
        return rpc("salva_notifica_gruppo", { p_codice: g.codice, p_token: token(), p_sub: sub.toJSON() });
      }).then(function () {
        b.remove(); msg.textContent = tx("avvisoOk");
      }).catch(function (er) {
        b.disabled = false; b.textContent = tx("attiva");
        msg.textContent = er && er.message === "negato"
          ? tx("bloccate")
          : tx("avvisoErr");
      });
    });
    wrap.appendChild(b); wrap.appendChild(msg);
    return wrap;
  }

  function pagina(root, codice) {
    var tok = token();
    function errore(testo) {
      root.textContent = "";
      var box = node("div", { class: "pr-top" });
      box.appendChild(node("h1", null, tx("nonTrovato")));
      box.appendChild(node("p", null, testo || tx("nonTrovatoTx")));
      root.appendChild(box);
      root.appendChild(node("a", { class: "pr-btn", href: "./" }, tx("oggi")));
    }
    function disegna(g) {
      root.textContent = "";
      document.title = g.titolo + " · " + tx("title") + " · Kairos";
      var mia = null, conta = { si: 0, forse: 0, no: 0 };
      (g.risposte || []).forEach(function (r) { conta[r.risposta] = (conta[r.risposta] || 0) + 1; if (r.mia) mia = r; });
      var passato = g.giorno < oggiSerata();
      root.appendChild(node("div", { class: "grp-lbl" }, inglese() ? String(g.creatore || "").toUpperCase() + "'S GROUP" : tx("di") + String(g.creatore || "").toUpperCase()));
      root.appendChild(node("h1", { class: "grp-title" }, g.titolo));
      root.appendChild(node("div", { class: "grp-when" }, cap(giornoLungo(g.giorno)) + (g.ora ? " · " + g.ora : "") + (g.luogo ? " · " + locale(g.luogo) : "")));
      if (g.immagine || g.descrizione || g.link) {
        var ev = node("div", { class: "grp-evcard" });
        if (g.immagine) {
          var im = node("img", { class: "grp-img", src: g.immagine, alt: "", loading: "lazy" });
          im.addEventListener("error", function () { if (im.parentNode) im.parentNode.removeChild(im); });
          ev.appendChild(im);
        }
        var evtx = node("div", { class: "grp-evtx" });
        if (g.descrizione) {
          var p = node("p", { class: "grp-desc" }, corta(g.descrizione, 260));
          evtx.appendChild(p);
          if (g.descrizione.length > 260) {
            var more = node("button", { type: "button", class: "grp-more" }, tx("tutto"));
            more.addEventListener("click", function () { p.textContent = g.descrizione; more.remove(); });
            evtx.appendChild(more);
          }
        }
        if (g.link) evtx.appendChild(node("a", { class: "grp-post", href: g.link, target: "_blank", rel: "noopener" }, /instagram\.com/.test(g.link) ? tx("post") : tx("dettagli")));
        ev.appendChild(evtx);
        root.appendChild(ev);
      }
      var cnt = node("div", { class: "grp-cnt" });
      [["si", tx("ci"), "ok"], ["forse", tx("forse"), "mb"], ["no", tx("no"), ""]].forEach(function (c) {
        var d = node("div");
        d.appendChild(node("b", { class: c[2] }, String(conta[c[0]] || 0)));
        d.appendChild(node("span", null, c[1]));
        cnt.appendChild(d);
      });
      root.appendChild(cnt);
      var list = node("div", { class: "grp-list" });
      (g.risposte || []).forEach(function (r) {
        var row = node("div", { class: "grp-who" });
        row.appendChild(node("span", null, r.nome + (r.mia ? tx("tu") : "")));
        row.appendChild(node("span", { class: r.risposta === "si" ? "ok" : r.risposta === "forse" ? "mb" : "no" },
          r.risposta === "si" ? tx("si_") : r.risposta === "forse" ? tx("forse_") : tx("no_")));
        list.appendChild(row);
      });
      root.appendChild(list);

      if (!passato) {
        root.appendChild(node("div", { class: "grp-lbl" }, mia ? tx("tuaRisp") : tx("eTu")));
        var nome = null;
        if (!mia) {
          var lab = node("label", { class: "bk-field" });
          lab.appendChild(node("span", null, tx("nome")));
          nome = node("input", { type: "text", maxlength: "30", autocomplete: "given-name" });
          nome.value = nomeSalvato();
          lab.appendChild(nome);
          root.appendChild(lab);
        }
        var err = node("p", { class: "bk-err", role: "alert" });
        var rs = node("div", { class: "grp-rsvp" });
        [["si", tx("si_")], ["forse", tx("forse_")], ["no", tx("no_")]].forEach(function (o) {
          var b = node("button", { type: "button", class: mia && mia.risposta === o[0] ? "on " + o[0] : "" }, o[1]);
          b.addEventListener("click", function () {
            var n = mia ? mia.nome : (nome.value || "").trim();
            if (n.length < 2) { err.textContent = tx("scrivi"); if (nome) nome.focus(); return; }
            salvaNome(n);
            Array.prototype.forEach.call(rs.children, function (c) { c.disabled = true; });
            rpc("rispondi_gruppo", { p_codice: codice, p_token: tok, p_nome: n, p_risposta: o[0] }).then(function (g2) {
              track("gruppi/risposta/" + o[0]);
              ricorda(codice, g.giorno, g.titolo);
              disegna(g2);
            }).catch(function (er) {
              Array.prototype.forEach.call(rs.children, function (c) { c.disabled = false; });
              err.textContent = errTesto(er);
            });
          });
          rs.appendChild(b);
        });
        root.appendChild(rs);
        root.appendChild(err);

        // Prenota per N (se il locale ha il Prenota)
        var spazio = node("div", { class: "grp-book" });
        root.appendChild(spazio);
        var persone = Math.max(1, conta.si || 1);
        function prenota() {
          if (!window.KairosPrenota || !g.venue) return;
          var ev = { title: g.titolo, where: g.luogo, venue: g.venue, times: g.ora ? [g.ora] : [], prenota: sceltaPrenota, day: g.giorno };
          var b = window.KairosPrenota.bottone(ev, g.giorno, persone);
          spazio.textContent = "";
          if (b) { b.textContent = tx("prenotaPer") + persone; spazio.appendChild(b); }
        }
        // SI o NO del locale per questa serata; undefined = vale la sua scelta per tutte le serate.
        var sceltaPrenota;
        prenota();
        document.addEventListener("kairos-prenota-pronto", prenota);
        prenotaDellaSerata(g).then(function (v) { if (v !== undefined) { sceltaPrenota = v; prenota(); } });

        var link = linkGruppo(codice, g.slug);
        var inv = node("a", { class: "pr-btn", href: waHref(link), target: "_blank", rel: "noopener" }, tx("invita"));
        collegaInvio(inv, link);
        root.appendChild(inv);
        if (g.sei_creatore) root.appendChild(avvisoCreatore(g));
      } else {
        root.appendChild(node("p", { class: "pr-note" }, tx("passata")));
      }
      if (g.luogo) {
        var mappa = node("a", { class: "pr-btn pr-btn-ic", href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(g.luogo), target: "_blank", rel: "noopener" });
        mappa.innerHTML = PIN; mappa.appendChild(node("span", null, tx("arrivare")));
        root.appendChild(mappa);
      }
      if (g.sei_creatore) root.appendChild(elimina(g));
      root.appendChild(node("a", { class: "grp-home", href: g.slug ? "./?evento=" + encodeURIComponent(g.slug) : "./" }, tx("altre")));
    }
    // Solo per chi ha creato il gruppo: doppio tocco per eliminarlo.
    function elimina(g) {
      var b = node("button", { type: "button", class: "grp-del" }, tx("elimina"));
      var pronto = false, timer = null;
      b.addEventListener("click", function () {
        if (!pronto) {
          pronto = true; b.classList.add("on"); b.textContent = tx("eliminaDue");
          timer = setTimeout(function () { pronto = false; b.classList.remove("on"); b.textContent = tx("elimina"); }, 4000);
          return;
        }
        clearTimeout(timer);
        b.disabled = true; b.textContent = tx("attimo");
        rpc("elimina_gruppo", { p_codice: codice, p_token: tok }).then(function (ok) {
          if (!ok) throw new Error("no");
          dimentica(codice);
          track("gruppi/eliminato");
          root.textContent = "";
          root.appendChild(node("h1", { class: "grp-title" }, tx("eliminato")));
          root.appendChild(node("p", { class: "pr-note" }, tx("eliminatoTx")));
          root.appendChild(node("a", { class: "grp-home", href: "./" }, tx("altre")));
        }).catch(function () {
          pronto = false; b.disabled = false; b.classList.remove("on"); b.textContent = tx("eliminaErr");
        });
      });
      return b;
    }
    rpc("gruppo", { p_codice: codice, p_token: tok }).then(function (g) {
      if (!g || !g.codice) return errore();
      track("gruppi/pagina");
      disegna(g);
    }).catch(function () { errore(tx("caricaErr")); });
  }

  window.KairosGruppi = { attivo: attivo, miei: miei, bottone: bottone, pagina: pagina, persone: persone };

  // Interruttore nascosto per Kairos aperto dall'icona (lì non c'è la barra degli indirizzi):
  // 5 tocchi veloci sul titolo "Cosa fare oggi a Olbia" accendono/spengono le prove (gruppi + prenota).
  document.addEventListener("DOMContentLoaded", function () {
    var h1 = document.querySelector(".app > header.top > h1");
    if (!h1) return;
    var n = 0, t0 = 0;
    h1.addEventListener("click", function () {
      var now = Date.now();
      if (now - t0 > 3000) { n = 0; t0 = now; }
      n++;
      if (n < 5) return;
      n = 0;
      var on = false;
      try {
        on = localStorage.getItem(FLAG) === "1";
        if (on) { localStorage.removeItem(FLAG); localStorage.removeItem("kairos_prova_prenota"); }
        else { localStorage.setItem(FLAG, "1"); localStorage.setItem("kairos_prova_prenota", "1"); }
      } catch (err) {}
      var toast = node("div", { class: "grp-toast" }, on ? "Prove spente" : "Prove accese: Ci andiamo? e Prenota");
      document.body.appendChild(toast);
      setTimeout(function () { location.reload(); }, 1200);
    });
  });

  document.addEventListener("DOMContentLoaded", function () {
    var list = document.getElementById("list");
    var l = miei();
    if (list && l.length) {
      // Tutti i gruppi delle prossime serate (al massimo 4), in ordine di data.
      l.sort(function (x, y) { return String(x.d).localeCompare(String(y.d)); }).slice(0, 4).forEach(function (x) {
        var a = node("a", { class: "bk-mine grp-mine", href: "g.html?c=" + encodeURIComponent(x.c) });
        var quando = cap(giornoLungo(x.d)).split(" ").slice(0, 2).join(" ");
        var lab = node("span", { class: "grp-mine-t" });
        lab.innerHTML = USERS; lab.appendChild(node("span", null, quando + " · " + x.t));
        a.appendChild(lab);
        a.appendChild(node("span", { class: "bk-mine-go", "aria-hidden": "true" }, "›"));
        list.parentNode.insertBefore(a, list);
      });
    }
  });

  // Il locale ha scelto SI o NO a Prenota per questa serata? undefined = nessuna scelta, o non si riesce a leggere.
  function prenotaDellaSerata(g) {
    if (!g.slug || !window.KairosPrenota || !g.venue) return Promise.resolve(undefined);
    return fetch("data/events.json").then(function (r) { return r.ok ? r.json() : {}; }).then(function (d) {
      var e = [].concat(d.events || [], d.weekend || [], d.month || []).filter(function (x) { return x && x.slug === g.slug; })[0];
      if (!e || !e.eid) return undefined;
      return KairosPrenota.rpc("correzioni_pubbliche", {}).then(function (righe) {
        var r = (righe || []).filter(function (x) { return x && x.id === e.eid; })[0];
        var v = String(r && r.prenota || "").toUpperCase();
        return v === "SI" ? true : v === "NO" ? false : undefined;
      });
    }).catch(function () { return undefined; });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("grp");
    if (!root) return;
    // Pagina g.html: intestazione e lingua della pagina come quelle scelte.
    document.documentElement.lang = inglese() ? "en" : "it";
    document.title = tx("title") + " · Kairos";
    var head = document.querySelector(".brand-row .meta");
    if (head) head.textContent = tx("title");
    if (inglese()) {
      var load = root.querySelector(".pr-note");
      if (load) load.textContent = "Loading the group…";
      var brand = document.querySelector(".brand");
      if (brand) brand.setAttribute("aria-label", "Kairos, home page");
    }
    var c = "";
    // g.html sposta il codice da ?c= a #c= prima delle statistiche: il codice del gruppo non deve arrivare a nessuno.
    try { c = new URLSearchParams(location.search).get("c") || new URLSearchParams(location.hash.slice(1)).get("c") || ""; } catch (err) {}
    if (!/^[A-Za-z0-9]{4,12}$/.test(c)) {
      root.textContent = "";
      root.appendChild(node("p", { class: "pr-note" }, tx("linkErr")));
      root.appendChild(node("a", { class: "pr-btn", href: "./" }, tx("vaiOggi")));
      return;
    }
    // Arrivo da un invito al gruppo (link e/<slug>-i.html?g=…): contato una volta.
    try {
      var qs = new URLSearchParams(location.search);
      var da = qs.get("da");
      if (da && /^[a-z0-9_-]{1,30}$/i.test(da)) {
        setTimeout(function () { track("arrivo/" + da.toLowerCase()); }, 1500);
        qs.delete("da");
        history.replaceState(null, "", location.pathname + "?" + qs.toString() + location.hash);
      }
    } catch (err) { /* facoltativo */ }
    pagina(root, c);
  });
})();
