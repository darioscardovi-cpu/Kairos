/* Kairos · avvisi-admin.js (29/12): «Avvisami» nella pagina di chi gestisce Kairos.
   Un avviso sul telefono quando arriva un evento da approvare. Pacchetto a parte: se manca, la pagina resta com'era. */
(function () {
  "use strict";
  var P = null, CHIAVE = "https://mjpyyvculoxcpdsymezd.supabase.co/functions/v1/notifica-prenotazione", SEGNO = "kairos_admin_avvisi", ultimo = Date.now();
  function byte(b64) {
    var r = atob((b64 + "=".repeat((4 - b64.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), a = new Uint8Array(r.length);
    for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i);
    return a;
  }
  function segna(si) { try { if (si) localStorage.setItem(SEGNO, "1"); else localStorage.removeItem(SEGNO); } catch (e) {} }
  function attivi() { try { return localStorage.getItem(SEGNO) === "1" && Notification.permission === "granted"; } catch (e) { return false; } }
  function iscrizione(crea) {
    return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (gia) {
        if (gia || !crea) return gia;
        return fetch(CHIAVE).then(function (r) { return r.json(); }).then(function (j) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: byte(j.publicKey) });
        });
      });
    });
  }
  function disegna(box) {
    var n = P.n, c = n("div", "ad-card av"), msg = n("p", "ad-msg");
    function dice(t, errore) { msg.className = "ad-msg" + (errore ? " ad-err" : ""); msg.textContent = t; }
    function mostra() {
      c.textContent = ""; msg.textContent = "";
      if (attivi()) {
        var r = n("div", "av-riga"); r.appendChild(n("span", null, "Avvisi attivi su questo telefono"));
        r.appendChild(P.bottone("ad-btn link", "Spegni", spegni)); c.appendChild(r); c.appendChild(msg); return;
      }
      c.appendChild(n("div", "av-t", "Avvisi sul telefono"));
      var ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      var daHome = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
      if (ios && !daHome) { c.appendChild(n("p", "ad-sub", "Su iPhone arrivano solo dall'icona: in Safari tocca Condividi, poi Aggiungi alla schermata Home. Apri Kairos Admin da lì ed entra di nuovo.")); return; }
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) { c.appendChild(n("p", "ad-sub", "Questo browser non riceve avvisi. Apri questa pagina con Chrome sul telefono.")); return; }
      c.appendChild(n("p", "ad-sub", "Ti avviso quando arriva un evento da approvare, anche con Kairos chiusa."));
      c.appendChild(P.bottone("ad-btn main", "Avvisami", accendi)); c.appendChild(msg);
    }
    function accendi(ev) {
      var b = ev.currentTarget; b.disabled = true; b.textContent = "Un attimo…"; dice("");
      Notification.requestPermission().then(function (si) {
        if (si !== "granted") throw new Error("negato");
        return iscrizione(true);
      }).then(function (s) { return P.conAccesso(function () { return P.rpc("salva_notifica_admin", { p_sub: s.toJSON() }); }); })
        .then(function () { segna(true); mostra(); dice("Fatto: tra poco ti arriva un avviso di prova."); })
        .catch(function (e) {
          b.disabled = false; b.textContent = "Avvisami";
          dice(e && e.message === "negato" ? "Gli avvisi sono bloccati: riattivali dalle impostazioni del telefono per kairosolbia.it." : "Non sono riuscito ad attivarli. Riprova tra poco.", true);
        });
    }
    // L'iscrizione del telefono resta: può servire anche alle altre notifiche di Kairos.
    function spegni(ev) {
      var b = ev.currentTarget; b.disabled = true;
      iscrizione(false).then(function (s) { return s && P.conAccesso(function () { return P.rpc("togli_notifica_admin", { p_endpoint: s.endpoint }); }); })
        .then(function () { segna(false); mostra(); }).catch(function () { b.disabled = false; dice("Non sono riuscito a spegnerli. Riprova tra poco.", true); });
    }
    mostra(); box.appendChild(c);
  }
  // Si torna sulla pagina, per esempio toccando l'avviso: si guarda se è arrivato qualcosa.
  document.addEventListener("visibilitychange", function () {
    if (!P || document.visibilityState !== "visible" || Date.now() - ultimo < 5000) return;
    ultimo = Date.now(); P.aggiorna();
  });
  window.KairosAvvisi = { collega: function (ponte) { P = ponte; }, disegna: disegna };
})();
