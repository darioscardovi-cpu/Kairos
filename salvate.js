/* Kairos · salvate.js (21/12): «Le mie serate» (♡) e i promemoria delle serate salvate.
   Pezzo staccato da app.js. Si carica prima di app.js e offre window.KairosSalvate.
   Se non si carica, l'app funziona lo stesso: senza ♡, senza «Le mie serate» e senza promemoria.
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function el(a, b, c) { return app.el(a, b, c); }
  function t(k) { return app.t(k); }
  function $(id) { return document.getElementById(id); }
  function romeToday() { return app.romeToday(); }
  function serataDay(e) { return app.serataDay(e); }
  function normKey(x) { return app.normKey(x); }
  function shortPlace(w) { return app.shortPlace(w); }
  function todayWord(k) { return app.todayWord(k); }
  function weekendDay(d) { return app.weekendDay(d); }
  function openEvent(e, l) { return app.openEvent(e, l); }
  function trackPath(p) { return app.trackPath(p); }

  // ---- "Le mie serate": serate salvate con ♡ (localStorage, niente account) ----
  var HEART_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  var HEART_ON = HEART_SVG.replace('fill="none"', 'fill="currentColor"');
  var SAVE_KEY = "kairos-salvate";
  function savedDay(e) { return e.day || serataDay(e) || (app.state().data && app.state().data.date) || romeToday(); }
  function savedKey(e) { return (e.slug || normKey(e.title) + "|" + normKey(shortPlace(e.where))) + "|" + savedDay(e); }
  function readSaved() {
    try { var l = JSON.parse(localStorage.getItem(SAVE_KEY) || "[]"); return Array.isArray(l) ? l : []; } catch (err) { return []; }
  }
  function writeSaved(l) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(l.slice(0, 40))); } catch (err) {} }
  function isSaved(e) { var k = savedKey(e); return readSaved().some(function (x) { return x && x.k === k; }); }
  function toggleSaved(e) {
    var k = savedKey(e), l = readSaved();
    if (l.some(function (x) { return x && x.k === k; })) { writeSaved(l.filter(function (x) { return x && x.k !== k; })); return false; }
    var copy = { k: k };
    ["title", "where", "times", "start", "all_day", "image", "slug", "share", "url", "section", "section_label", "venue", "kind", "desc", "pasto", "prenota", "eid", "genre"].forEach(function (f) { if (e[f] != null) copy[f] = e[f]; });
    copy.day = savedDay(e);
    l.push(copy);
    writeSaved(l);
    return true;
  }
  // Le serate salvate da oggi in poi, in ordine (per la pagina «Le mie serate» di barra.js).
  function lette() {
    var today = romeToday();
    return readSaved().filter(function (x) { return x && x.title && x.day >= today; })
      .sort(function (a, b) { return a.day === b.day ? String(a.start || "").localeCompare(String(b.start || "")) : (a.day < b.day ? -1 : 1); });
  }
  function renderMine() {
    var box = $("mine");
    if (!box) return;
    box.textContent = "";
    var today = romeToday();
    var l = readSaved().filter(function (x) { return x && x.title && x.day >= today; });
    // Le serate passate si tolgono da sole.
    if (l.length !== readSaved().length) writeSaved(l);
    l.sort(function (a, b) { return a.day === b.day ? String(a.start || "").localeCompare(String(b.start || "")) : (a.day < b.day ? -1 : 1); });
    box.hidden = !l.length;
    if (!l.length) return;
    box.appendChild(el("h2", null, t("mine")));
    var row = el("div", "mine-row");
    l.forEach(function (e) {
      var b = el("button", "mine-it");
      b.type = "button";
      var when = e.day === today ? todayWord("todayW") : weekendDay(e.day);
      b.appendChild(el("span", "mine-when", when + (e.times && e.times[0] ? " · " + e.times[0] : "")));
      b.appendChild(el("b", null, e.title));
      b.appendChild(el("span", "mine-where", shortPlace(e.where)));
      b.addEventListener("click", function () { openEvent(e, e.day !== today ? weekendDay(e.day) : null); });
      row.appendChild(b);
    });
    box.appendChild(row);
  }

  // ---- Promemoria delle serate salvate (15/12) ----
  // Al primo ♡ si chiede «Ti ricordo la serata?». Sì: il telefono si iscrive alle notifiche (stesse
  // chiavi di prenotazioni e gruppi) e Supabase tiene la serata; la notifica parte 2 ore prima
  // (alle 18:00 se non ha l'ora), con l'ora aggiornata. No: non si chiede più.
  var PROM_KEY = "kairos-promemoria", SB_URL = "https://mjpyyvculoxcpdsymezd.supabase.co";
  function promFlag() { try { return localStorage.getItem(PROM_KEY) || ""; } catch (err) { return "no"; } }
  function setPromFlag(v) { try { localStorage.setItem(PROM_KEY, v); } catch (err) {} }
  function pushOk() { return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; }
  function suIos() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); }
  function installata() { return window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches); }
  function devToken() {
    try {
      var tk = localStorage.getItem("kairos_token");
      if (tk && /^[A-Za-z0-9]{16,64}$/.test(tk)) return tk;
      var a = new Uint8Array(16);
      window.crypto.getRandomValues(a);
      tk = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
      localStorage.setItem("kairos_token", tk);
      return tk;
    } catch (err) { return ""; }
  }
  function rpcSb(nome, body) {
    return fetch(SB_URL + "/rest/v1/rpc/" + nome, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: app.ADMIN_KEY }, body: JSON.stringify(body)
    }).then(function (r) { if (!r.ok) throw new Error("rpc " + r.status); });
  }
  function chiaveB64(b64) {
    var pad = "=".repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function iscrivi() {
    return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (old) {
        if (old) return old;
        return fetch(SB_URL + "/functions/v1/notifica-prenotazione").then(function (r) { return r.json(); }).then(function (j) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chiaveB64(j.publicKey) });
        });
      });
    });
  }
  function oraProm(e) {
    var o = e.times && e.times[0];
    return !e.all_day && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(o || "") ? o : null;
  }
  function salvaProm(e) {
    var tk = devToken();
    if (!tk) return Promise.reject(new Error("token"));
    var share = String(e.share || "").split("?")[0];
    return iscrivi().then(function (sub) {
      return rpcSb("salva_promemoria", {
        p_token: tk, p_sub: sub.toJSON(), p_chiave: savedKey(e).slice(0, 300),
        p_eid: /^[0-9a-f]{6,20}$/.test(e.eid || "") ? e.eid : null,
        p_titolo: String(e.title || "Kairos").slice(0, 200), p_luogo: (shortPlace(e.where) || "").slice(0, 200) || null,
        p_giorno: savedDay(e), p_ora: oraProm(e),
        p_url: /^e\/[A-Za-z0-9-]+\.html$/.test(share) ? "https://kairosolbia.it/" + share : "https://kairosolbia.it/",
        p_lingua: app.lang()
      });
    });
  }
  function promemoriaDopoCuore(e, on, box) {
    box.textContent = ""; box.hidden = true;
    if (!on) {
      if (promFlag() === "si") rpcSb("togli_promemoria", { p_token: devToken(), p_chiave: savedKey(e).slice(0, 300) }).catch(function () {});
      return;
    }
    function vedi() { try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (err) {} }
    function nota(testo) { box.textContent = ""; box.appendChild(el("p", "ev-rem-t", testo)); box.hidden = false; vedi(); }
    var fatto = oraProm(e) ? t("remOk") : t("remOk18");
    var f = promFlag();
    if (f === "no") return;
    if (!pushOk() || (suIos() && !installata())) {
      try {
        if (suIos() && !localStorage.getItem(PROM_KEY + "-ios")) { localStorage.setItem(PROM_KEY + "-ios", "1"); nota(t("remIos")); }
      } catch (err) {}
      return;
    }
    if (f === "si") {
      if (Notification.permission === "granted") salvaProm(e).then(function () { nota(fatto); }).catch(function () {});
      return;
    }
    box.appendChild(el("p", "ev-rem-t", t("remAsk")));
    var riga = el("div", "ev-rem-b");
    var si = el("button", "ev-rem-si", t("remYes")); si.type = "button";
    var no = el("button", "ev-rem-no", t("remNo")); no.type = "button";
    si.addEventListener("click", function () {
      si.disabled = no.disabled = true;
      trackPath("clic/promemoria/si");
      Notification.requestPermission().then(function (perm) {
        if (perm !== "granted") { setPromFlag("no"); nota(t("remBlocked")); return; }
        return salvaProm(e).then(function () { setPromFlag("si"); nota(fatto); });
      }).catch(function () { si.disabled = no.disabled = false; nota(t("remErr")); });
    });
    no.addEventListener("click", function () { setPromFlag("no"); trackPath("clic/promemoria/no"); box.textContent = ""; box.hidden = true; });
    riga.appendChild(si); riga.appendChild(no);
    box.appendChild(riga);
    box.hidden = false;
    vedi();
  }

  window.KairosSalvate = {
    collega: function (ponte) { app = ponte; },
    HEART_SVG: HEART_SVG, HEART_ON: HEART_ON,
    lette: lette, isSaved: isSaved, toggleSaved: toggleSaved, renderMine: renderMine, promemoriaDopoCuore: promemoriaDopoCuore
  };
})();
