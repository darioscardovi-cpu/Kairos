/* Kairos Admin · verifica in due passaggi (28/12).
   Dopo la password serve anche un codice di 6 numeri, che cambia ogni 30 secondi, preso da un'app sul
   telefono (Google Authenticator, Password di iPhone…). Chi ruba solo la password non entra.
   I codici li controlla Supabase; la chiave dell'app si vede una volta sola, all'attivazione.
   Il blocco vero sta nel database (supabase/due_passaggi.sql): questa è solo la finestra.
   via: { api(metodo, strada, corpo), tieni(sessione), n(tag, classe, testo), bottone(classe, testo, fn) } */
(function () {
  "use strict";
  var MAX = 5; // telefoni al massimo

  // Il livello scritto nella sessione: aal2 = il codice è già stato dato.
  function livello(at) {
    try { return JSON.parse(atob(String(at).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).aal || "aal1"; } catch (e) { return "aal1"; }
  }
  function telefoni(via) {
    return via.api("GET", "/auth/v1/user").then(function (u) {
      return ((u && u.factors) || []).filter(function (f) { return f.factor_type === "totp"; });
    });
  }
  function attivi(lista) { return lista.filter(function (f) { return f.status === "verified"; }); }
  // I telefoni a cui chiedere il codice; vuoto = non serve (mai attivata, o codice già dato).
  function serve(via, at) {
    if (livello(at) === "aal2") return Promise.resolve([]);
    return telefoni(via).then(attivi);
  }
  function prova(via, id, codice) {
    return via.api("POST", "/auth/v1/factors/" + encodeURIComponent(id) + "/challenge", {}).then(function (c) {
      return via.api("POST", "/auth/v1/factors/" + encodeURIComponent(id) + "/verify", { challenge_id: c.id, code: codice });
    }).then(function (r) { via.tieni(r); });
  }
  // Con più telefoni il codice può venire da uno qualunque: si provano uno alla volta.
  function provaTutti(via, lista, codice, i) {
    return prova(via, lista[i || 0].id, codice).catch(function (e) {
      if (!sbagliato(e) || (i || 0) + 1 >= lista.length) throw e;
      return provaTutti(via, lista, codice, (i || 0) + 1);
    });
  }
  function sbagliato(e) { return /invalid|expired|totp code|verification failed/i.test(String(e && e.message)); }
  function spiega(e) {
    var t = String(e && e.message || "");
    if (t === "fuori") return "Sessione scaduta: esci ed entra di nuovo.";
    if (navigator.onLine === false || /fetch|network|load failed/i.test(t)) return "Senza connessione: riprova appena sei online.";
    if (sbagliato(e)) return "Codice sbagliato o scaduto. Scrivi quello che vedi adesso.";
    if (/rate|too many|429/i.test(t)) return "Troppi tentativi: aspetta un minuto e riprova.";
    if (/disabled/i.test(t)) return "La verifica in due passaggi è spenta su Supabase: va accesa dal pannello.";
    if (/aal2/i.test(t)) return "Esci, entra di nuovo con il codice e riprova.";
    return "Non è andata: " + t;
  }

  function modulo(via, tasto, invia) {
    var n = via.n, f = n("form", "ad-form"); f.noValidate = true;
    var l = n("label", "bk-field"); l.appendChild(n("span", null, "Codice di 6 numeri"));
    var i = n("input", "dp-codice"); i.type = "text"; i.inputMode = "numeric"; i.autocomplete = "one-time-code"; i.maxLength = 7;
    l.appendChild(i); f.appendChild(l);
    var err = n("p", "ad-err"); err.setAttribute("role", "alert"); f.appendChild(err);
    var b = n("button", "ad-btn main", tasto); b.type = "submit"; f.appendChild(b);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var c = i.value.replace(/\D/g, "");
      if (c.length !== 6) { err.textContent = "Scrivi tutti e 6 i numeri."; i.focus(); return; }
      err.textContent = ""; b.disabled = true; b.textContent = "Controllo…";
      invia(c).catch(function (e) { err.textContent = spiega(e); b.disabled = false; b.textContent = tasto; i.select(); });
    });
    return f;
  }

  // Secondo passo dell'accesso, al posto del modulo con la password.
  function chiedi(via, lista, fatto) {
    var d = via.n("div", "ad-card ad-form");
    d.appendChild(via.n("p", "ad-sub", "Apri l'app dei codici sul telefono e scrivi quello di Kairos."));
    d.appendChild(modulo(via, "Entra", function (c) { return provaTutti(via, lista, c).then(fatto); }));
    setTimeout(function () { var i = d.querySelector("input"); if (i) i.focus(); }, 0);
    return d;
  }

  // Il riquadro sotto «Cambia password»: attiva, aggiungi un secondo telefono, togli.
  function riquadro(via) {
    var n = via.n, d = n("section", "ad-card ad-form dp");
    function vuota(sotto) { d.textContent = ""; d.appendChild(n("h2", "ad-h2", "Verifica in due passaggi")); if (sotto) d.appendChild(n("p", "ad-sub", sotto)); }
    function sbaglio(e) { vuota(); var p = n("p", "ad-err", spiega(e)); p.setAttribute("role", "alert"); d.appendChild(p); d.appendChild(via.bottone("ad-btn", "Riprova", mostra)); }

    function mostra() {
      vuota("Carico…");
      telefoni(via).then(function (tutti) {
        var ok = attivi(tutti);
        vuota(ok.length ? "Attiva: per entrare servono la password e il codice sul telefono." : "Oltre alla password serve un codice che cambia sul tuo telefono. Chi ruba la password non entra.");
        ok.forEach(function (f) {
          var r = n("div", "dp-riga"); r.appendChild(n("span", null, f.friendly_name || "Telefono"));
          var b = via.bottone("ad-btn link", "Togli", function () {
            if (!b.dataset.sicuro) { b.dataset.sicuro = "1"; b.textContent = "Togli davvero"; return; }
            b.disabled = true;
            // Dopo aver tolto il telefono la sessione resta buona: si torna all'elenco.
            via.api("DELETE", "/auth/v1/factors/" + encodeURIComponent(f.id)).then(mostra).catch(sbaglio);
          });
          r.appendChild(b); d.appendChild(r);
        });
        if (ok.length === 1) d.appendChild(n("p", "ad-sub", "Aggiungi un secondo telefono: se perdi il primo, entri lo stesso."));
        if (ok.length < MAX) d.appendChild(via.bottone(ok.length ? "ad-btn" : "ad-btn main", ok.length ? "Aggiungi un telefono" : "Attiva", function () { nuovo(tutti); }));
      }).catch(sbaglio);
    }

    function nuovo(tutti) {
      vuota("Preparo il codice…");
      // Le attivazioni lasciate a metà si buttano, poi se ne comincia una nuova.
      Promise.all(tutti.filter(function (f) { return f.status !== "verified"; }).map(function (f) {
        return via.api("DELETE", "/auth/v1/factors/" + encodeURIComponent(f.id)).catch(function () {});
      })).then(function () {
        var quando = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
        return via.api("POST", "/auth/v1/factors", { factor_type: "totp", friendly_name: "Telefono del " + quando, issuer: "Kairos Admin" });
      }).then(function (f) {
        vuota("1. Apri un'app per i codici (Google Authenticator, o Password su iPhone). 2. Inquadra il disegno. 3. Scrivi qui i 6 numeri.");
        var q = f.totp.qr_code || "";
        if (/^\s*(<\?xml[^>]*>\s*)?<svg/.test(q)) q = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(q);
        if (/^data:image\/svg\+xml/.test(q)) { var im = n("img", "dp-qr"); im.alt = "Codice QR da inquadrare con l'app dei codici"; im.src = q; d.appendChild(im); }
        d.appendChild(n("p", "ad-sub", "Dal telefono non puoi inquadrare? Nell'app scegli «Inserisci chiave» e incolla questa:"));
        d.appendChild(n("p", "dp-chiave", f.totp.secret));
        var copia = via.bottone("ad-btn", "Copia la chiave", function () {
          navigator.clipboard.writeText(f.totp.secret).then(function () { copia.textContent = "Copiata"; }, function () { copia.textContent = "Copiala a mano"; });
        });
        d.appendChild(copia);
        d.appendChild(modulo(via, "Attiva", function (c) { return prova(via, f.id, c).then(mostra); }));
        d.appendChild(via.bottone("ad-btn link", "Annulla", mostra));
      }).catch(sbaglio);
    }
    mostra();
    return d;
  }

  window.KairosDuePassi = { livello: livello, serve: serve, chiedi: chiedi, riquadro: riquadro };
})();
