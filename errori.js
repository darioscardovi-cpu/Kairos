/* Kairos · registro degli errori (17/12).
   Se sul telefono di qualcuno qualcosa si rompe, lo scrive su Supabase (errore_app) e Dario
   lo vede nella pagina admin, sotto «Errori dell'app». Misura anche quanto ci mette la home
   ad aprirsi (registra_apertura).
   Si salva solo: cosa si è rotto (messaggio, file, riga), la parte dell'app, il tipo di
   telefono e di browser, la versione e l'ora. Niente nomi, niente numeri, niente user agent
   intero. «did» è un numero a caso che cambia ogni giorno (conta i telefoni), «sid» uno a
   caso per ogni apertura.
   È un file a parte e non deve mai rompere l'app: tutto è dentro try, e se l'invio non
   riesce non succede niente. */
(function () {
  "use strict";
  try {
    var SB = "https://mjpyyvculoxcpdsymezd.supabase.co/rest/v1/rpc/";
    var KEY = "sb_publishable_yofh_0Ho-MvXMz1I6aPAgg_GOMGfaQw"; // chiave pubblica, come in app.js
    var MAX = 5; // errori al massimo per apertura
    var attivo = location.hostname === "kairosolbia.it" || window.__kairosErroriProva === true;
    if (!attivo || !window.fetch) return;

    // Parte dell'app, dal nome della funzione dove si è rotto (app.js) o dal file.
    var PARTI = {
      pannello: ["openEvent", "closeEvent", "evIconBtn", "mapBox", "mapsUrl", "caricaMappe", "addToCalendar", "posterFull"],
      condividi: ["shareEvent", "shareAppLink", "copyText"],
      storia: ["storyBlob", "dayStoryBlob", "openStory", "openDayStory", "openWeekendStory", "storyChip", "loadImg", "wrapLines"],
      cinema: ["cinemaBox", "filmGroups", "filmTitle"],
      evidenza: ["featuredCard", "renderFeatured", "featuredEvent", "promoSlot", "posterUrl"],
      weekend: ["renderWeekend", "renderWeekendTeaser", "weekendItems", "renderNatale"],
      mese: ["renderMonthView", "openMonth", "closeMonth", "renderMonthTeaser", "monthItems"],
      viste: ["goView", "whenSeg", "keepScroll"],
      salvate: ["toggleSaved", "renderMine", "readSaved", "writeSaved"],
      promemoria: ["promemoriaDopoCuore", "salvaProm", "iscrivi"],
      installa: ["modTelefono", "mostra", "nascondi", "pronto"],
      lista: ["card", "tagsRow", "render", "appendNextDays", "renderFilters", "moodFilters", "filterDefs", "renderHeadTitle"]
    };
    var PER_FILE = { "prenota.js": "prenota", "gruppi.js": "ciandiamo", "tema.js": "tema", "storia.js": "storia", "giorno.js": "storia", "pannello.js": "pannello", "lista.js": "lista", "filtri.js": "lista", "barra.js": "viste", "trova.js": "sito", "mappa.js": "viste", "zone.js": "viste", "club.js": "lista", "comera.js": "comera", "perte.js": "lista", "numeri.js": "locali", "aggiungi.js": "locali", "dress.js": "locali", "tipi.js": "locali", "mandati.js": "app", "manda.js": "sito", "posti.js": "locali", "dati.js": "app", "ricordo.js": "app", "mese.js": "mese", "weekend.js": "weekend", "evidenza.js": "evidenza", "salvate.js": "salvate", "cinema.js": "cinema", "testi.js": "app", "titolo.js": "app", "riga.js": "app", "mappe.js": "pannello", "telefono.js": "installa", "gestione.js": "locali", "generi.js": "app", "sito-avvio.js": "sito", "sito.js": "sito", "sito-pagine.js": "sito", "sito-mappa.js": "sito", "conta.js": "app", "due-passaggi.js": "app", "umano.js": "app", "avvisi-admin.js": "app" };
    var perNome = {};
    Object.keys(PARTI).forEach(function (p) { PARTI[p].forEach(function (f) { perNome[f] = p; }); });

    function caso() {
      var a = new Uint8Array(8);
      window.crypto.getRandomValues(a);
      return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
    }
    var sid = caso();
    function did() {
      var oggi = new Date().toISOString().slice(0, 10);
      try {
        var v = JSON.parse(localStorage.getItem("kairos-err-giorno") || "null");
        if (v && v.d === oggi && /^[0-9a-f]{16}$/.test(v.id)) return v.id;
        v = { d: oggi, id: caso() };
        localStorage.setItem("kairos-err-giorno", JSON.stringify(v));
        return v.id;
      } catch (e) { return sid; }
    }
    function telefono() {
      var u = navigator.userAgent || "";
      if (/iPhone|iPod/.test(u)) return "iPhone";
      if (/iPad/.test(u) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "iPad";
      if (/Android/.test(u)) return "Android";
      if (/Windows|Macintosh|Linux|CrOS/.test(u)) return "Computer";
      return "Altro";
    }
    function browser() {
      var u = navigator.userAgent || "";
      if (/Instagram/.test(u)) return "Instagram";
      if (/FBAN|FBAV/.test(u)) return "Facebook";
      if (/SamsungBrowser/.test(u)) return "Samsung";
      if (/Edg\//.test(u)) return "Edge";
      if (/Firefox|FxiOS/.test(u)) return "Firefox";
      if (/Chrome|CriOS/.test(u)) return "Chrome";
      if (/Safari/.test(u)) return "Safari";
      return "Altro";
    }
    function versione() {
      var s = document.querySelector('script[src*="app.js"]') || document.querySelector('script[src*="gruppi.js"]') ||
        document.querySelector('script[src*="gestione.js"]');
      var m = s && /[?&]v=(\d{1,6})/.exec(s.getAttribute("src") || "");
      return m ? m[1] : null;
    }
    function pagina() {
      var p = location.pathname;
      if (p === "/" || /\/index\.html$/.test(p)) return "app";
      if (/\/g\.html$/.test(p)) return "g";
      if (/\/gestione\.html$/.test(p)) return "locali";
      return "altro";
    }
    function invia(nome, corpo) {
      try {
        fetch(SB + nome, {
          method: "POST", keepalive: true, credentials: "omit",
          headers: { "Content-Type": "application/json", apikey: KEY },
          body: JSON.stringify({ p: corpo })
        }).catch(function () {});
      } catch (e) {}
    }

    // Righe dello stack che vengono dai nostri file: «nome@https://kairosolbia.it/app.js?v=112:1398:20»
    // (Safari, Firefox) o «at nome (https://kairosolbia.it/app.js?v=112:1398:20)» (Chrome).
    var RIGA = /^\s*(?:at\s+)?(?:([^\s@(]*?)\s*(?:@|\())?\s*(?:async\s+)?(https?:\/\/[^\s)]+?)\/([\w.-]+\.js)(?:\?[^:\s)]*)?:(\d+)(?::\d+)?\)?\s*$/;
    function nostriFrame(stack) {
      var out = [];
      String(stack || "").split("\n").forEach(function (r) {
        var m = RIGA.exec(r);
        if (!m || m[2].indexOf(location.origin) !== 0) return;
        var nome = /^[\w$]+/.exec(String(m[1] || "").split(".").pop());
        out.push({ fn: nome ? nome[0] : "", file: m[3], riga: +m[4] });
      });
      return out;
    }
    var visti = {}, mandati = 0;
    function registra(msg, file, riga, stack) {
      try {
        if (mandati >= MAX) return;
        msg = String(msg || "").replace(/^Uncaught\s+/, "").trim();
        // Alcuni messaggi riportano un pezzo del testo letto (es. «"Anna…" is not valid JSON»):
        // via tutto ciò che è tra virgolette, così non parte mai un nome o un numero.
        msg = msg.replace(/"[^"]*("|$)/g, '"…"').replace(/“[^”]*(”|$)/g, "“…”");
        if (!msg || /^Script error\.?$/i.test(msg) || /ResizeObserver loop/i.test(msg)) return;
        // Rete assente o lenta: non è un errore dell'app.
        if (/^(TypeError: )?(Failed to fetch|Load failed|NetworkError|The network connection was lost|cancelled|annullato)/i.test(msg)) return;
        var fr = nostriFrame(stack);
        if (!fr.length && file) {
          var mf = /^(https?:\/\/[^?#]+?)\/([\w.-]+\.js)(?:[?#].*)?$/.exec(String(file));
          if (mf && mf[1].indexOf(location.origin) === 0) fr.push({ fn: "", file: mf[2], riga: +riga || 0 });
        }
        if (!fr.length) return; // estensioni del browser, pubblicità, script di altri
        var parte = null;
        for (var i = 0; i < fr.length && !parte; i++) parte = perNome[fr[i].fn] || null;
        parte = parte || PER_FILE[fr[0].file] || (fr[0].file === "app.js" ? "app" : "altro");
        var chiave = msg + "|" + fr[0].file + "|" + fr[0].riga;
        if (visti[chiave]) return;
        visti[chiave] = true; mandati++;
        invia("errore_app", {
          parte: parte, messaggio: msg.slice(0, 300), file: fr[0].file, riga: fr[0].riga, pagina: pagina(),
          telefono: telefono(), browser: browser(), versione: versione(), did: did(), sid: sid
        });
      } catch (e) {}
    }
    window.addEventListener("error", function (ev) {
      if (!ev || ev.target !== window && ev.target && ev.target.tagName) return; // immagini e file che non arrivano
      var er = ev.error;
      registra(er && er.message ? (er.name ? er.name + ": " : "") + er.message : ev.message, ev.filename, ev.lineno, er && er.stack);
    });
    window.addEventListener("unhandledrejection", function (ev) {
      var r = ev && ev.reason;
      if (!r || !r.stack) return;
      registra((r.name ? r.name + ": " : "") + (r.message || ""), "", 0, r.stack);
    });

    // Tempo di apertura della home: da quando parte la pagina a quando compaiono le serate
    // (la riga sotto il titolo cambia e non dice più «Carico gli eventi…»).
    if (pagina() === "app" && document.visibilityState !== "hidden" && window.performance && window.MutationObserver) {
      var fatto = false, nascosta = false;
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") nascosta = true; });
      var guarda = function () {
        var meta = document.getElementById("meta");
        if (!meta) return false;
        var prima = meta.textContent;
        var mo = new MutationObserver(function () {
          var t = meta.textContent.trim();
          if (fatto || t === prima.trim() || !t || /^(Carico gli eventi|Loading events)/.test(t)) return;
          fatto = true; mo.disconnect();
          var ms = Math.round(performance.now());
          if (!nascosta && ms >= 0 && ms <= 120000) invia("registra_apertura", { ms: ms, versione: versione(), sid: sid });
        });
        mo.observe(meta, { childList: true, characterData: true, subtree: true });
        setTimeout(function () { if (!fatto) { fatto = true; mo.disconnect(); } }, 60000);
        return true;
      };
      if (!guarda()) document.addEventListener("DOMContentLoaded", guarda);
    }
  } catch (e) {}
})();
