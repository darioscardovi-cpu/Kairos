/* Kairos · controllo «non sono un robot» (28/12). Cloudflare Turnstile, acceso il 29/12. Se SERVIZIO è vuoto è spento.
   Serve per: Prenota, «Ci andiamo?», il codice via email e l'accesso con la password.
   Di solito non si vede: la casella esce solo se il servizio ha un dubbio.
   La prova la controlla sempre il server, mai il telefono: la porta dei moduli (supabase/functions/porta)
   per prenotazioni e gruppi, Supabase Auth per codici e password.
   Per accenderlo, in quest'ordine (serve il sì di Dario):
     1. SERVIZIO e SITO qui; gli indirizzi del servizio in UMANO di costa_today/csp.py e nella regola della pagina di chi gestisce;
        poi python tools/csp.py; una riga nella pagina privacy.
     2. la chiave segreta (la mette Dario) su Supabase: UMANO_CHIAVE e UMANO_SERVIZIO per «porta», e in Auth > Bot protection.
     3. supabase/porta.sql, che chiude la strada senza controllo. */
(function () {
  "use strict";
  var SERVIZIO = "turnstile"; // "turnstile" oppure "hcaptcha"
  var SITO = "0x4AAAAAAHGmEpVk_Jn8ZbF1"; // chiave pubblica del sito, data dal servizio
  var PORTA = "https://mjpyyvculoxcpdsymezd.supabase.co/functions/v1/porta";
  var KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica, come in app.js
  var NO = "Controllo di sicurezza non riuscito. Riprova.";
  var SERVIZI = {
    turnstile: { js: "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit", nome: "turnstile", extra: { appearance: "interaction-only" } },
    hcaptcha: { js: "https://js.hcaptcha.com/1/api.js?render=explicit", nome: "hcaptcha", extra: {} }
  };
  if (window.__kairosUmanoProva) { SERVIZIO = window.__kairosUmanoProva.servizio; SITO = "prova"; } // solo nelle prove: il server controlla comunque
  var S = SERVIZI[SERVIZIO], carica = null;

  function attivo() { return !!(S && SITO); }
  function servizio() {
    if (window[S.nome]) return Promise.resolve(window[S.nome]);
    if (!carica) carica = new Promise(function (si, no) {
      var s = document.createElement("script"); s.src = S.js; s.async = true;
      var stop = setTimeout(function () { fallito(); }, 15000);
      function fallito() { clearTimeout(stop); carica = null; s.remove(); no(new Error(NO)); }
      s.onerror = fallito;
      s.onload = function () { clearTimeout(stop); if (window[S.nome]) si(window[S.nome]); else fallito(); };
      document.head.appendChild(s);
    });
    return carica;
  }
  // Una prova nuova ogni volta: vale per un solo invio.
  function prova() {
    if (!attivo()) return Promise.resolve("");
    return servizio().then(function (w) {
      return new Promise(function (si, no) {
        var aperte = document.querySelectorAll("dialog[open]"), d = document.createElement("div"), id = null;
        d.style.position = "fixed"; d.style.left = "0"; d.style.right = "0"; d.style.bottom = "24px"; d.style.zIndex = "2147483000";
        d.style.display = "flex"; d.style.justifyContent = "center"; d.style.pointerEvents = "none";
        var dentro = document.createElement("div"); dentro.style.pointerEvents = "auto"; d.appendChild(dentro);
        (aperte[aperte.length - 1] || document.body).appendChild(d);
        var stop = setTimeout(function () { fine(no, new Error(NO)); }, 90000);
        function fine(f, x) { clearTimeout(stop); try { if (id != null) w.remove(id); } catch (e) { /* già tolta */ } d.remove(); f(x); }
        function male() { fine(no, new Error(NO)); }
        var o = { sitekey: SITO, theme: "dark", callback: function (t) { fine(si, t); }, "error-callback": male, "expired-callback": male };
        Object.keys(S.extra).forEach(function (k) { o[k] = S.extra[k]; });
        try { id = w.render(dentro, o); } catch (e) { male(); }
      });
    });
  }
  // Codice via email e password: Supabase Auth vuole la prova dentro la richiesta.
  function conProva(corpo) {
    return prova().then(function (t) {
      if (!t) return corpo;
      var c = {}; Object.keys(corpo).forEach(function (k) { c[k] = corpo[k]; });
      c.gotrue_meta_security = { captcha_token: t };
      return c;
    });
  }
  // Prenotazioni e gruppi: si passa dalla porta. Con il controllo spento resta la strada di prima (dritta).
  function manda(cosa, dati, dritta) {
    if (!attivo()) return dritta(cosa, dati);
    return prova().then(function (t) {
      return fetch(PORTA, { method: "POST", headers: { "Content-Type": "application/json", apikey: KEY }, body: JSON.stringify({ cosa: cosa, dati: dati, prova: t }) });
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (!r.ok) throw new Error((b && b.message) || "Qualcosa non ha funzionato. Riprova.");
        return b;
      });
    });
  }
  window.KairosUmano = { attivo: attivo, prova: prova, conProva: conProva, manda: manda };
})();
