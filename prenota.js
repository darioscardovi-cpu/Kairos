/* Kairos – prenotazioni.
   Il pulsante Prenota compare solo sugli eventi dei locali con la "spunta"
   (prenotazioni_attive in Supabase). Con ?prova=prenota compare su tutti gli
   eventi e le richieste vanno al locale finto Kairos Prova.
   Il cliente prenota senza account: la richiesta passa dalla funzione
   crea_prenotazione di Supabase, che applica i limiti anti-scherzo. */
(function () {
  "use strict";

  var SUPABASE_URL = "https://mjpyyvculoxcpdsymezd.supabase.co";
  var SUPABASE_KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica
  var LOCALE_PROVA = "kairos_prova";
  var FLAG = "kairos_prova_prenota";

  // Accensione / spegnimento della prova dal link
  try {
    var q = new URLSearchParams(location.search).get("prova");
    if (q === "prenota") localStorage.setItem(FLAG, "1");
    if (q === "off") localStorage.removeItem(FLAG);
  } catch (err) { /* niente memoria del browser: la prova resta spenta */ }

  function attivo() {
    try {
      if (new URLSearchParams(location.search).get("prova") === "prenota") return true;
      return localStorage.getItem(FLAG) === "1";
    } catch (err) { return false; }
  }

  // Lingua: quella scelta in Kairos (kairos-lang); altrimenti quella del telefono,
  // così anche l'amico straniero che apre un link da WhatsApp legge in inglese.
  function EN() {
    try {
      var saved = localStorage.getItem("kairos-lang");
      if (saved === "it" || saved === "en") return saved === "en";
    } catch (err) { /* niente memoria */ }
    var nav = (navigator.languages && navigator.languages[0]) || navigator.language || "it";
    return !/^it/i.test(nav);
  }
  var BK = {
    it: { book: "Prenota", title: "Prenota · {L}", venue: "locale", sub: "La richiesta arriva al locale da Kairos. Ti avvisiamo appena risponde.",
          close: "Chiudi", name: "Nome", phone: "Telefono", prefix: "Prefisso", people: "Persone", time: "Orario",
          notes: "Note (facoltative)", notesPh: "Es. tavolo fuori",
          info: "Inviando la richiesta, nome e telefono vanno al locale per confermare la prenotazione. Come trattiamo i dati: ",
          infoLink: "privacy", privacy: "privacy.html",
          send: "Invia richiesta", sending: "Invio…", test: "Versione di prova: la richiesta arriva a Kairos Prova.",
          errName: "Scrivi il tuo nome.", errPhone: "Scrivi un numero di telefono valido.",
          errGeneric: "Qualcosa non ha funzionato. Riprova.",
          errNet: "Connessione debole: non so se è arrivata. Riprova, non si crea un doppione.",
          mine: "La tua prenotazione", mineOn: "Prenotazione · {D}" },
    en: { book: "Book", title: "Book · {L}", venue: "the venue", sub: "Kairos sends your request to the venue. We'll let you know as soon as they reply.",
          close: "Close", name: "Name", phone: "Phone", prefix: "Country code", people: "People", time: "Time",
          notes: "Notes (optional)", notesPh: "E.g. table outside",
          info: "When you send the request, your name and phone number go to the venue so it can confirm. How we handle your data: ",
          infoLink: "privacy", privacy: "privacy.html?lang=en",
          send: "Send request", sending: "Sending…", test: "Test version: the request goes to Kairos Prova.",
          errName: "Please write your name.", errPhone: "Please write a valid phone number.",
          errGeneric: "Something went wrong. Please try again.",
          errNet: "Weak connection: we can't tell if it arrived. Try again, it won't be booked twice.",
          mine: "Your booking", mineOn: "Booking · {D}" }
  };
  function bk(k) { return BK[EN() ? "en" : "it"][k]; }

  // I messaggi di errore del server (Supabase) sono in italiano: in inglese si traducono qui.
  var SERVER_EN = {
    "locale non disponibile per le prenotazioni": "This venue isn't taking bookings right now.",
    "data passata": "This date has already passed.",
    "data troppo lontana": "This date is too far ahead to book.",
    "serve il consenso privacy": "We need your consent to send the request.",
    "numero di telefono non valido": "Please write a valid phone number.",
    "non è possibile prenotare con questo numero": "It isn't possible to book with this number.",
    "hai già 3 richieste in attesa: aspetta una risposta": "You already have 3 requests waiting: wait for a reply.",
    "troppe richieste: riprova più tardi": "Too many requests: please try again later.",
    "hai già una prenotazione per questo locale in questa data": "You already have a booking at this venue on this date.",
    "troppe richieste in questo momento: riprova tra poco": "Too many requests right now: please try again shortly.",
    "telefono non riconosciuto. ricarica la pagina.": "Phone not recognised. Please reload the page.",
    "controllo di sicurezza non riuscito. riprova.": "The security check didn't work. Please try again.",
    "scrivi il tuo nome.": "Please write your name.",
    "serata non valida.": "Invalid night.",
    "questa serata non è più disponibile.": "This night is no longer available.",
    "hai creato tanti gruppi oggi. riprova domani.": "You've created lots of groups today. Try again tomorrow.",
    "troppe richieste in questo momento. riprova tra poco.": "Too many requests right now. Please try again shortly.",
    "riprova.": "Please try again.",
    "gruppo non trovato.": "Group not found.",
    "risposta non valida.": "Invalid answer.",
    "la serata è passata.": "This night is over.",
    "il gruppo è pieno.": "The group is full.",
    "posti esauriti per questa serata": "This night is fully booked.",
    "resta solo 1 posto per questa serata": "Only 1 place left for this night.",
    "motivo non valido": "Invalid reason.",
    "evento mancante": "Missing event.",
    "troppe segnalazioni: riprova più tardi": "Too many reports: please try again later.",
    "qualcosa non ha funzionato. riprova.": "Something went wrong. Please try again."
  };
  function msg(m) {
    m = String(m || "").trim();
    // Senza rete il browser dà "Load failed" (Safari) o "Failed to fetch": meglio un messaggio chiaro.
    if (/load failed|failed to fetch|networkerror|network request|abort|tempo scaduto/i.test(m)) return bk("errNet");
    if (!m) return bk("errGeneric");
    if (!EN()) return m;
    var r = /^restano solo (\d+) posti per questa serata$/i.exec(m);
    if (r) return "Only " + r[1] + " places left for this night.";
    return SERVER_EN[m.toLowerCase()] || bk("errGeneric");
  }

  // Locali con la spunta: { profilo Instagram: { nome, tutte, locale } }.
  // "Altri profili Instagram" (6/12): @velvetolbia vale per numen_experience, quindi la
  // serata del Velvet ha Prenota e la richiesta va al Numen (vale_per). Senza vale_per
  // (funzione vecchia) il profilo è il locale stesso.
  var prenotabili = {};
  function caricaPrenotabili() {
    return rpc("locali_prenotabili", {}).then(function (rows) {
      prenotabili = {};
      (rows || []).forEach(function (r) {
        if (!r || !r.slug) return;
        var slug = String(r.slug).toLowerCase();
        prenotabili[slug] = { nome: r.nome, tutte: r.tutte !== false, locale: String(r.vale_per || slug).toLowerCase() };
      });
      riprove = 0;
    }).catch(function () { // un buco di rete all'apertura non deve togliere Prenota fino alla prossima volta
      if (riprove < 3) setTimeout(function () { caricaPrenotabili().then(avvisa); }, [4000, 15000, 45000][riprove++]);
    });
  }
  var riprove = 0;
  function avvisa() {
    try { document.dispatchEvent(new CustomEvent("kairos-prenota-pronto")); } catch (err) {}
  }

  // A quale locale va la richiesta per questo evento (null = niente Prenota)
  function slugPer(e) {
    if (!e) return null;
    if (attivo()) return LOCALE_PROVA;
    var v = String(e.venue || "").toLowerCase();
    var l = v && prenotabili[v];
    // Locale registrato: Prenota su tutte le serate (spunta) tranne quelle con Prenota = NO,
    // o solo su quelle con Prenota = SI (foglio o app dei locali).
    return l && ((l.tutte && e.prenota !== false) || e.prenota === true) ? l.locale : null;
  }

  function rpc(nome, args) {
    // Con la rete debole la richiesta può restare appesa: dopo 20 secondi si smette di aspettare.
    var stop = window.AbortController ? new AbortController() : null;
    var orologio = stop && setTimeout(function () { stop.abort(); }, 20000);
    function fine(x) { clearTimeout(orologio); return x; }
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + nome, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
      body: JSON.stringify(args),
      signal: stop ? stop.signal : undefined
    }).then(fine, function (e) { fine(); throw e; }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (body) {
        if (!r.ok) throw new Error((body && body.message) || "Qualcosa non ha funzionato. Riprova.");
        return body;
      });
    });
  }

  // Con il controllo «non sono un robot» acceso (umano.js) si passa dalla porta; se no, dritti come sempre.
  function invia(nome, args) { var U = window.KairosUmano; return U ? U.manda(nome, args, rpc) : rpc(nome, args); }

  // Ora di Roma: giorno di calendario e ora (0-23).
  function romeClock() {
    try {
      var p = {};
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Rome", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return { day: p.year + "-" + p.month + "-" + p.day, hour: parseInt(p.hour, 10) % 24 };
    } catch (err) { return { day: new Date().toISOString().slice(0, 10), hour: 12 }; }
  }
  // "Oggi" è il giorno della serata: cambia alle 05:00, non a mezzanotte (come l'app e il bot).
  function romeToday() {
    var c = romeClock();
    if (c.hour >= 5) return c.day;
    var d = new Date(c.day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  function node(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    if (text != null) n.textContent = text;
    return n;
  }

  function nomeLocale(e) {
    return String(e.where || bk("venue")).split(/[,·—]/)[0].trim();
  }

  // Prefissi: Italia per prima, poi i paesi dei turisti più frequenti
  var PREFISSI = [
    ["\uD83C\uDDEE\uD83C\uDDF9", "39"], ["\uD83C\uDDE9\uD83C\uDDEA", "49"], ["\uD83C\uDDEB\uD83C\uDDF7", "33"],
    ["\uD83C\uDDEC\uD83C\uDDE7", "44"], ["\uD83C\uDDEA\uD83C\uDDF8", "34"], ["\uD83C\uDDE8\uD83C\uDDED", "41"],
    ["\uD83C\uDDE6\uD83C\uDDF9", "43"], ["\uD83C\uDDF3\uD83C\uDDF1", "31"], ["\uD83C\uDDE7\uD83C\uDDEA", "32"],
    ["\uD83C\uDDF5\uD83C\uDDF1", "48"], ["\uD83C\uDDF8\uD83C\uDDEA", "46"], ["\uD83C\uDDE9\uD83C\uDDF0", "45"],
    ["\uD83C\uDDF3\uD83C\uDDF4", "47"], ["\uD83C\uDDEE\uD83C\uDDEA", "353"], ["\uD83C\uDDF5\uD83C\uDDF9", "351"],
    ["\uD83C\uDDFA\uD83C\uDDF8", "1"]
  ];

  // Numero completo: se la persona scrive già +44… o 0044… vale quello che ha scritto
  function numeroCompleto(prefisso, valore) {
    var v = String(valore || "").trim();
    if (/^(\+|00)/.test(v)) return v;
    var cifre = v.replace(/\D/g, "");
    if (prefisso !== "39") cifre = cifre.replace(/^0+/, ""); // es. UK 07700… → +44 7700…
    return "+" + prefisso + " " + cifre;
  }

  // ---- Modulo di prenotazione -------------------------------------------
  var dlg = null;

  function chiudi() {
    if (!dlg) return;
    dlg.remove();
    dlg = null;
    document.body.classList.remove("no-scroll");
  }

  // Conta i clic su Prenota (GoatCounter, senza cookie) per il foglio Statistiche.
  function conta(path) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, event: true }); } catch (err) {}
  }

  function apri(e, dataEvento, slugLocale, quanti) {
    chiudi();
    if (e.kind !== "demo") conta("prenota/apri/" + (slugLocale || "locale"));
    var orario = (e.times && e.times[0]) ? String(e.times[0]).slice(0, 5) : "21:00";
    dlg = node("div", { class: "bk-overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "bk-title" });
    var sheet = node("form", { class: "bk-sheet", novalidate: "" });
    sheet.appendChild(node("div", { class: "bk-handle", "aria-hidden": "true" }));
    var head = node("div", { class: "bk-head" });
    var titles = node("div");
    titles.appendChild(node("h2", { id: "bk-title" }, bk("title").replace("{L}", nomeLocale(e))));
    titles.appendChild(node("p", { class: "bk-sub" }, bk("sub")));
    head.appendChild(titles);
    var x = node("button", { type: "button", class: "bk-x", "aria-label": bk("close") }, "×");
    x.addEventListener("click", chiudi);
    head.appendChild(x);
    sheet.appendChild(head);

    function campo(label, input) {
      var l = node("label", { class: "bk-field" });
      l.appendChild(node("span", null, label));
      l.appendChild(input);
      return l;
    }
    var nome = node("input", { type: "text", name: "nome", autocomplete: "given-name", maxlength: "80", required: "" });
    var pref = node("select", { name: "prefisso", "aria-label": bk("prefix") });
    PREFISSI.forEach(function (p) { pref.appendChild(node("option", { value: p[1] }, p[0] + " +" + p[1])); });
    pref.value = "39";
    var tel = node("input", { type: "tel", name: "tel", autocomplete: "tel-national", inputmode: "tel", maxlength: "20", required: "", placeholder: "333 123 4567" });
    var telRow = node("div", { class: "bk-tel" });
    telRow.appendChild(pref);
    telRow.appendChild(tel);
    var persone = node("select", { name: "persone" });
    for (var i = 1; i <= 12; i++) persone.appendChild(node("option", { value: String(i) }, String(i)));
    persone.value = quanti ? String(Math.min(12, Math.max(1, quanti))) : "2";
    var ora = node("input", { type: "time", name: "orario", value: orario, required: "" });
    var note = node("input", { type: "text", name: "note", maxlength: "300", placeholder: bk("notesPh") });
    sheet.appendChild(campo(bk("name"), nome));
    sheet.appendChild(campo(bk("phone"), telRow));
    var row = node("div", { class: "bk-row" });
    row.appendChild(campo(bk("people"), persone));
    row.appendChild(campo(bk("time"), ora));
    sheet.appendChild(row);
    sheet.appendChild(campo(bk("notes"), note));
    var err = node("p", { class: "bk-err", role: "alert" });
    sheet.appendChild(err);
    var send = node("button", { type: "submit", class: "bk-send" }, bk("send"));
    sheet.appendChild(send);
    // Informativa breve sotto il tasto (niente casella: la richiesta stessa è la base).
    // Il link si apre in una nuova scheda, così il modulo non perde quello che è stato scritto.
    var info = node("p", { class: "bk-info" }, bk("info"));
    info.appendChild(node("a", { href: bk("privacy"), target: "_blank", rel: "noopener" }, bk("infoLink")));
    info.appendChild(document.createTextNode("."));
    sheet.appendChild(info);
    if (slugLocale === LOCALE_PROVA) sheet.appendChild(node("p", { class: "bk-test" }, bk("test")));

    sheet.addEventListener("submit", function (ev) {
      ev.preventDefault();
      err.textContent = "";
      if (!nome.value.trim()) { err.textContent = bk("errName"); nome.focus(); return; }
      var numero = numeroCompleto(pref.value, tel.value);
      if (numero.replace(/\D/g, "").length < 8) { err.textContent = bk("errPhone"); tel.focus(); return; }
      send.disabled = true;
      send.textContent = bk("sending");
      invia("crea_prenotazione", {
        p_locale_slug: slugLocale,
        p_evento_titolo: e.title || "",
        p_evento_data: dataEvento || romeToday(),
        p_orario: ora.value || orario,
        p_persone: parseInt(persone.value, 10),
        p_nome: nome.value,
        p_telefono: numero,
        p_note: note.value,
        p_consenso: true
      }).then(function (token) {
        try {
          var mie = JSON.parse(localStorage.getItem("kairos_mie_prenotazioni") || "[]");
          // Nome, luogo e ora restano solo su questo telefono: servono a «Le mie serate».
          mie.unshift({ t: token, d: dataEvento || romeToday(), n: e.title || "", w: e.where || "", o: (!e.all_day && e.times && e.times[0]) || "", s: e.slug || "" });
          localStorage.setItem("kairos_mie_prenotazioni", JSON.stringify(mie.slice(0, 20)));
        } catch (x2) { /* facoltativo */ }
        location.href = "prenotazione.html?t=" + encodeURIComponent(token);
      }).catch(function (x3) {
        err.textContent = msg(x3.message);
        send.disabled = false;
        send.textContent = bk("send");
      });
    });

    dlg.addEventListener("click", function (ev) { if (ev.target === dlg) chiudi(); });
    dlg.addEventListener("keydown", function (ev) { if (ev.key === "Escape") chiudi(); });
    dlg.appendChild(sheet);
    document.body.appendChild(dlg);
    document.body.classList.add("no-scroll");
    nome.focus();
  }

  function bottone(e, dataEvento, quanti) {
    var slugLocale = slugPer(e);
    if (!slugLocale) return null;
    // Dopo mezzanotte niente Prenota per la serata in corso: il locale leggerebbe la richiesta domani.
    if (romeClock().hour < 5 && (dataEvento || romeToday()) <= romeToday()) return null;
    var b = node("button", { type: "button", class: "book" }, bk("book"));
    b.addEventListener("click", function () { apri(e, dataEvento, slugLocale, quanti); });
    return b;
  }

  function demo() {
    return {
      title: "Serata di prova (booking)",
      where: "Kairos Prova",
      times: ["22:00"],
      section: "night",
      kind: "demo"
    };
  }

  // "La tua prenotazione": link in cima all'app per tornare alla pagina della richiesta
  // Solo le prenotazioni per oggi o per i prossimi giorni: dopo la serata il link sparisce.
  function giornoBreve(iso) {
    try {
      return new Intl.DateTimeFormat(EN() ? "en-GB" : "it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
        .format(new Date(iso + "T12:00:00Z"));
    } catch (err) { return iso; }
  }
  function mie() {
    try {
      var oggi = romeToday();
      var tutte = JSON.parse(localStorage.getItem("kairos_mie_prenotazioni") || "[]");
      var valide = tutte.filter(function (p) { return p && p.t && p.d && p.d >= oggi; });
      if (valide.length !== tutte.length) localStorage.setItem("kairos_mie_prenotazioni", JSON.stringify(valide));
      return valide.sort(function (x, y) { return String(x.d).localeCompare(String(y.d)); });
    } catch (err) { return []; }
  }
  document.addEventListener("DOMContentLoaded", function () {
    var lista = mie();
    var list = document.getElementById("list");
    if (!lista.length || !list) return;
    // Una riga per prenotazione, la più vicina per prima (al massimo 4, come i gruppi). Con più di una c'è il giorno.
    lista.slice(0, 4).forEach(function (p) {
      var a = node("a", { class: "bk-mine", href: "prenotazione.html?t=" + encodeURIComponent(p.t) });
      a.appendChild(node("span", null, lista.length > 1 ? bk("mineOn").replace("{D}", giornoBreve(p.d)) : bk("mine")));
      a.appendChild(node("span", { class: "bk-mine-go", "aria-hidden": "true" }, "›"));
      list.parentNode.insertBefore(a, list);
    });
  });

  // ---- "Segnala un errore" -------------------------------------------------
  var TXT = {
    it: { title: "Segnala un errore", sub: "Cosa non va in questo evento?", data_ora: "Data o ora sbagliata",
          annullato: "Non c'è più / annullato", luogo: "Luogo sbagliato", altro: "Altro",
          nota: "Dettagli (facoltativo)", send: "Invia", sending: "Invio…", thanks: "Grazie. Lo controlliamo subito.",
          close: "Chiudi", pick: "Scegli cosa non va." },
    en: { title: "Report a mistake", sub: "What's wrong with this event?", data_ora: "Wrong date or time",
          annullato: "Not on anymore / cancelled", luogo: "Wrong place", altro: "Other",
          nota: "Details (optional)", send: "Send", sending: "Sending…", thanks: "Thanks. We'll check it right away.",
          close: "Close", pick: "Choose what's wrong." }
  };

  function segnala(e) {
    chiudi();
    var tx = TXT[EN() ? "en" : "it"];
    dlg = node("div", { class: "bk-overlay", role: "dialog", "aria-modal": "true", "aria-labelledby": "sg-title" });
    var sheet = node("form", { class: "bk-sheet", novalidate: "" });
    sheet.appendChild(node("div", { class: "bk-handle", "aria-hidden": "true" }));
    var head = node("div", { class: "bk-head" });
    var titles = node("div");
    titles.appendChild(node("h2", { id: "sg-title" }, tx.title));
    titles.appendChild(node("p", { class: "bk-sub" }, (e.title || "") + (e.where ? " · " + e.where : "")));
    head.appendChild(titles);
    var x = node("button", { type: "button", class: "bk-x", "aria-label": tx.close }, "×");
    x.addEventListener("click", chiudi);
    head.appendChild(x);
    sheet.appendChild(head);
    var fs = node("fieldset", { class: "sg-opts" });
    fs.appendChild(node("legend", { class: "bk-sub" }, tx.sub));
    ["data_ora", "annullato", "luogo", "altro"].forEach(function (k) {
      var l = node("label", { class: "sg-opt" });
      l.appendChild(node("input", { type: "radio", name: "motivo", value: k }));
      l.appendChild(node("span", null, tx[k]));
      fs.appendChild(l);
    });
    sheet.appendChild(fs);
    var nl = node("label", { class: "bk-field" });
    nl.appendChild(node("span", null, tx.nota));
    var nota = node("input", { type: "text", maxlength: "300" });
    nl.appendChild(nota);
    sheet.appendChild(nl);
    var err = node("p", { class: "bk-err", role: "alert" });
    sheet.appendChild(err);
    var send = node("button", { type: "submit", class: "bk-send" }, tx.send);
    sheet.appendChild(send);
    sheet.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var picked = sheet.querySelector('input[name="motivo"]:checked');
      if (!picked) { err.textContent = tx.pick; return; }
      send.disabled = true; send.textContent = tx.sending;
      rpc("segnala_errore", { p_titolo: e.title || "", p_luogo: e.where || "", p_link: e.url || "",
        p_motivo: picked.value, p_nota: nota.value }).then(function () {
        sheet.textContent = "";
        sheet.appendChild(node("div", { class: "bk-handle", "aria-hidden": "true" }));
        sheet.appendChild(node("h2", { class: "sg-thanks" }, tx.thanks));
        var ok = node("button", { type: "button", class: "bk-send" }, tx.close);
        ok.addEventListener("click", chiudi);
        sheet.appendChild(ok);
      }).catch(function (x2) { err.textContent = msg(x2.message); send.disabled = false; send.textContent = tx.send; });
    });
    dlg.addEventListener("click", function (ev) { if (ev.target === dlg) chiudi(); });
    dlg.addEventListener("keydown", function (ev) { if (ev.key === "Escape") chiudi(); });
    dlg.appendChild(sheet);
    document.body.appendChild(dlg);
    document.body.classList.add("no-scroll");
  }

  window.KairosSegnala = { apri: segnala };
  window.KairosPrenota = { oggi: romeToday, mie: mie, attivo: attivo, bottone: bottone, demo: demo, rpc: rpc, inglese: EN, errore: msg };
  // Appena arriva l'elenco dei locali con la spunta, l'app ridisegna gli eventi
  caricaPrenotabili().then(avvisa);
})();
