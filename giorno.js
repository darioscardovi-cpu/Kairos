/* Kairos · giorno.js (23/12): «Condividi» accanto a ogni giorno, in Mese e Weekend
   e nei giorni dopo oggi della Home.
   Prepara la stessa cartolina di «La storia di oggi», con le serate e la data di quel giorno.
   Il disegno è in storia.js. Senza questo file le pagine restano come prima, senza il tasto.
   Riceve dall'app quello che usa con collega(). I dati si scrivono solo con textContent. */
(function () {
  "use strict";
  var app = null;

  // «DOMANI A OLBIA», oppure il giorno: «VENERDÌ A OLBIA». Tra mezzanotte e le 5 «domani»
  // sarebbe ambiguo (la serata è ancora quella di ieri): si scrive il giorno.
  function titolo(day) {
    if (!app.isNight() && day === app.addDays(app.romeToday(), 1)) return app.t("dayHeadTom");
    var wd = "";
    try { wd = new Intl.DateTimeFormat(app.lang() === "en" ? "en-GB" : "it-IT", { weekday: "long", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z")); } catch (err) { wd = app.weekendDay(day); }
    return app.t("dayHeadOn").replace("{g}", wd.toUpperCase());
  }

  // Tutte le serate del giorno, anche quella in evidenza, in ordine di orario: prima quelle con
  // l'ora (dopo mezzanotte in fondo), poi quelle senza orario.
  function serate(day, items, feats) {
    var en = app.lang() === "en", chiave = function (x) { return app.normKey(x); }, visti = {}, chiavi = {};
    var out = items.filter(function (e) { return e.day === day; });
    out.forEach(function (e) { visti[chiave(e.title)] = 1; app.eventKeys(e).forEach(function (k) { chiavi[k] = 1; }); });
    (feats || []).forEach(function (f) {
      if (f.from !== day || visti[chiave(f.title)] || app.eventKeys(f).some(function (k) { return chiavi[k]; })) return;
      var hm = String(f.when || "").match(/\b(\d{1,2})[:.](\d{2})\b/);
      out.push({ title: (en && f.title_en) || f.nice || f.title, where: f.where, image: f.localImage || app.posterUrl(f.image), day: day,
        section: f.section, times: hm ? [("0" + hm[1]).slice(-2) + ":" + hm[2]] : [] });
    });
    return inOrdine(out);
  }
  function inOrdine(out) {
    var ora = function (e) { var h = app.eventTime(e); return !h ? "99" : h < "05:00" ? "3" + h : h; };
    return out.map(function (e, i) { return [e, i]; })
      .sort(function (a, b) { return ora(a[0]).localeCompare(ora(b[0])) || a[1] - b[1]; })
      .map(function (x) { return x[0]; });
  }

  function indirizzo(day, da) { return app.SITE + "?giorno=" + day + "&da=" + da; }

  // Il messaggio per gli amici: titolo, giorno, le prime serate con ora e locale, e il link da toccare.
  // Senza day (weekend) davanti a ogni serata c'è il suo giorno.
  var RIGHE = 5;
  function messaggio(testa, day, lista) {
    var buone = lista.filter(function (e) { return e && e.title && e.kind !== "demo" && e.section !== "cinema"; });
    if (day) buone = inOrdine(buone);
    var perGiorno = {}, scelte = day ? buone.slice(0, buone.length === RIGHE + 1 ? RIGHE + 1 : RIGHE)
      : buone.filter(function (e) { return (perGiorno[e.day] = (perGiorno[e.day] || 0) + 1) <= 2; }); // weekend: due per giorno
    var righe = scelte.map(function (e) {
      var prima = [day ? "" : app.weekendDay(e.day), app.eventTime(e)].filter(Boolean).join(" ");
      var dove = String(e.where || "").split(/\s[—–-]\s|,/)[0];
      return "• " + (prima ? prima + " " : "") + e.title + (dove ? ", " + dove : "");
    });
    var altre = buone.length - righe.length;
    if (altre) righe.push(altre === 1 ? app.t("dayMsgMoreOne") : app.t("dayMsgMore").replace("{n}", altre));
    return testa + (day ? "\n" + app.weekendDay(day, true) : "") + "\n\n" + righe.join("\n") + "\n\n" + app.t("dayMsg");
  }
  function manda(testa, day, lista, link) {
    app.trackPath("clic/manda-amici/" + (link.split("da=")[1] || "").split("#")[0]);
    // Come una serata: solo il link, e WhatsApp mostra la scheda (26/12). Se la scheda non c'è, il messaggio scritto.
    var carta = app.scheda(day);
    if (carta) { app.mandaLink(carta); return; }
    var testo = messaggio(testa, day, lista);
    if (navigator.share) { navigator.share({ text: testo, url: link }).catch(function () {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(testo + "\n" + link), "_blank", "noopener");
  }

  // Chi arriva da un link «?giorno=2026-12-24» trova il Mese aperto su quel giorno.
  // Se il giorno è oggi o è passato resta la Home, che mostra le serate di oggi.
  function arrivo() {
    var q, day;
    try { q = new URLSearchParams(location.search); day = q.get("giorno") || ""; } catch (err) { return; }
    if (!day) return;
    q.delete("giorno");
    var futuro = /^\d{4}-\d\d-\d\d$/.test(day) && day > app.romeToday(), resto = q.toString();
    try { history.replaceState(futuro ? { mese: 1 } : null, "", location.pathname + (resto ? "?" + resto : "") + (futuro ? "#mese" : "")); } catch (err) {}
    if (!futuro) return;
    var giri = 0, fermo = false, ferma = function () { fermo = true; };
    window.addEventListener("touchstart", ferma, { once: true, passive: true });
    window.addEventListener("wheel", ferma, { once: true, passive: true });
    setTimeout(function () { app.openMonth(false, "mese"); }, 0);
    (function cerca() {
      if (fermo || giri++ > 50) return;
      var sec = document.getElementById("giorno-" + day);
      if (sec && sec.offsetParent) sec.scrollIntoView({ block: "start" });
      // Mentre arrivano i dati la pagina si ridisegna: si ricontrolla per un paio di secondi.
      if (!sec || giri < 12) setTimeout(cerca, 200);
    })();
  }

  function apri(day, lista) {
    var lungo = app.weekendDay(day, true);
    app.openStory({ title: "giorno" }, {
      title: lungo.charAt(0).toUpperCase() + lungo.slice(1), link: indirizzo(day, "storia-giorno"), name: day,
      amici: function () { manda(titolo(day), day, lista, indirizzo(day, "amici-giorno")); },
      blob: function () { return app.dayStoryBlob({ items: lista, giorno: true, head: titolo(day), when: lungo }); }
    });
  }

  // Mese e Weekend: il numero del giorno grande, accanto il giorno, il mese e quanti eventi (Dario, 27/12).
  function numero(h2, day, quanti) {
    var d = new Date(day + "T12:00:00Z"), l = app.lang() === "en" ? "en-GB" : "it-IT", g, m, tx;
    try {
      g = new Intl.DateTimeFormat(l, { weekday: "long", timeZone: "UTC" }).format(d);
      m = new Intl.DateTimeFormat(l, { month: "long", timeZone: "UTC" }).format(d);
    } catch (err) { return; }
    h2.setAttribute("aria-label", h2.textContent); // la voce del telefono legge «Lunedì 28 dicembre»
    h2.textContent = "";
    h2.className = "gn";
    h2.appendChild(app.el("span", "gn-n", String(d.getUTCDate())));
    tx = app.el("span", "gn-t");
    tx.appendChild(app.el("b", null, g.charAt(0).toUpperCase() + g.slice(1)));
    tx.appendChild(app.el("small", null, m + (quanti ? " · " + app.nSerate(quanti) : "")));
    h2.appendChild(tx);
  }
  // Mette il tasto accanto al titolo del giorno (h2). Torna la riga da usare al posto del titolo.
  function riga(h2, day, items, feats, quanti) {
    var lista = serate(day, items, feats), box = app.el("div", "mo-day-head");
    numero(h2, day, quanti);
    box.appendChild(h2);
    if (lista.length) box.appendChild(tasto(day, lista));
    return box;
  }
  // Nella Home il titolo del giorno è lungo («Domani · Giovedì 24 dicembre»): il tasto va nella riga sotto.
  function rigaConto(conto, day, items, feats) {
    var lista = serate(day, items, feats);
    if (!lista.length) return null;
    var box = app.el("div", "next-share");
    box.appendChild(conto);
    box.appendChild(tasto(day, lista));
    return box;
  }
  function tasto(day, lista) {
    var b = app.el("button", "mo-share");
    b.type = "button";
    b.innerHTML = app.SHARE_SVG; // icona fissa, scritta da noi
    b.appendChild(document.createTextNode(app.t("share")));
    b.setAttribute("aria-label", app.t("share") + " " + app.weekendDay(day, true));
    b.addEventListener("click", function () { app.trackPath("clic/storia-giorno"); apri(day, lista); });
    return b;
  }

  window.KairosGiorno = { collega: function (ponte) { app = ponte; }, riga: riga, rigaConto: rigaConto, titolo: titolo, serate: serate, messaggio: messaggio, manda: manda, arrivo: arrivo };
})();
