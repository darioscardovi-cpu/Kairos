/* Kairos · mandati.js (26/12): nella pagina admin, gli eventi mandati da locali e organizzatori («Aggiungi un evento»).
   Dario vede locandina, dati, chi manda e se il locale ha confermato; poi Pubblica o Rifiuta con il motivo.
   Pubblicare: la locandina va nel bucket «locandine», si cerca il punto sulla mappa se il posto è nuovo, e il bot
   la prende al giro dopo. Pacchetto a parte: se manca, la pagina admin resta com'era.
   I dati si scrivono solo con textContent. */
(function () {
  "use strict";
  var P = null, lista = null, errore = false;
  var CAT = { giorno: "Giorno", aperitivo: "Aperitivo & cena", dopocena: "Dopocena & notte", club: "Club", cultura: "Cultura" };
  var MOTIVI = ["i dati non tornano", "non è un evento adatto a Kairos", "c'è già su Kairos", "la locandina non va bene"];
  function n(t, c, x) { return P.n(t, c, x); }
  function semplice(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }

  // Il codice della serata, uguale a correzioni.event_id del bot: sha1 di «link|giorno|titolo», 10 caratteri.
  function chiaveEid(x) { return (x.link || "") + "|" + x.giorno + "|" + String(x.titolo || "").toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, ""); }
  function eid(x) {
    return crypto.subtle.digest("SHA-1", new TextEncoder().encode(chiaveEid(x))).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (k) { return k.toString(16).padStart(2, "0"); }).join("").slice(0, 10);
    });
  }
  // Il punto sulla mappa (OpenStreetMap). Parte solo l'indirizzo. Se non si trova, l'evento esce senza punto.
  function punto(x) {
    // Chi manda dal sito il punto l'ha già messo sulla mappa: vale quello.
    if (x.lat && x.lon) return Promise.resolve({ lat: x.lat, lon: x.lon });
    if (!x.via) return Promise.resolve(null);
    var paese = String(x.dove).split(",").slice(1).join(",").trim() || "Olbia", c = new AbortController(), t = setTimeout(function () { c.abort(); }, 6000);
    return fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&viewbox=8.8,41.35,9.9,40.6&bounded=1&q=" + encodeURIComponent(x.via + ", " + paese), { signal: c.signal })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (r) { var a = r && r[0] && +r[0].lat, o = r && r[0] && +r[0].lon; return a && o ? { lat: a, lon: o } : null; })
      .catch(function () { return null; }).then(function (r) { clearTimeout(t); return r; });
  }
  function blob(dati) {
    var b = atob(dati.split(",")[1]), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return new Blob([a], { type: "image/jpeg" });
  }
  // Forse c'è già: stesso giorno e un nome del posto, o del titolo, in comune. Solo un avviso: decide Dario.
  var VUOTE = /^(olbia|club|disco|discoteca|bar|cafe|caffe|ristorante|beach|spiaggia|party|festa|serata|evento|live|music|musica|dalle|della|delle|degli|nella|with|night|notte|via|piazza|aperitivo|capodanno|natale|con)$/;
  function parole(s) { return semplice(s).split(" ").filter(function (w) { return w.length > 2 && !VUOTE.test(w); }); }
  function comune(a, b) { a = parole(a); b = parole(b); return a.some(function (w) { return b.indexOf(w) >= 0; }); }
  function somiglia(x, t, dove, venue) {
    var qui = String(x.dove).split(",")[0], la = String(dove || "").split(",")[0];
    return semplice(qui) === semplice(la) || comune(qui, la + " " + String(venue || "").replace(/[_.]/g, " ")) || comune(x.titolo, t);
  }
  function simili(x) {
    var out = [];
    P.serate().forEach(function (s) {
      // La versione già online dello stesso evento non è un doppione.
      if (s.day !== x.giorno || (lista || []).some(function (y) { return y.eid && y.eid === s.eid && (y.id === x.sostituisce || y.id === x.id); })) return;
      if (somiglia(x, s.e.title, s.e.where, s.e.venue)) out.push({ testo: [s.ora, s.e.title, String(s.e.where || "").split(",")[0]].filter(Boolean).join(" · "), apri: function () { P.apri(s); } });
    });
    (lista || []).forEach(function (y) {
      if (y.id === x.id || y.id === x.sostituisce || y.sostituisce === x.id || y.giorno !== x.giorno || !somiglia(x, y.titolo, y.dove, "")) return;
      if (y.eid && P.serate().some(function (s) { return s.eid === y.eid; })) return;
      out.push({ testo: [y.ora, y.titolo, String(y.dove).split(",")[0]].join(" · ") + (y.stato === "approvata" ? " (già approvato)" : " (mandato anche questo)") });
    });
    return out;
  }
  function foto(x) { return x.ha_foto ? P.conAccesso(function () { return P.rpc("admin_evento_foto", { p_id: x.id }); }) : Promise.resolve(null); }
  function pubblica(x) {
    var url = null, codice, dove;
    return Promise.all([eid(x), punto(x), foto(x)]).then(function (r) {
      codice = r[0]; dove = r[1];
      if (!r[2]) return;
      if (!/^data:image\/jpeg;base64,/.test(r[2])) throw new Error("locandina non leggibile");
      var via = "eventi/" + x.id + ".jpg";
      return P.conAccesso(function () {
        return P.api("POST", "/storage/v1/object/locandine/" + via, blob(r[2]), { "Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "300" });
      }).then(function () { url = P.urlSb + "/storage/v1/object/public/locandine/" + via + "?v=" + Date.now(); });
    }).then(function () {
      return P.conAccesso(function () {
        return P.rpc("admin_evento_esito", { p_id: x.id, p_ok: true, p_motivo: null, p_eid: codice, p_categoria: x.scelta || x.categoria, p_foto_url: url, p_lat: dove && dove.lat, p_lon: dove && dove.lon, p_titolo: x.titolo, p_giorno: x.giorno });
      });
    }).then(function (ok) { if (ok !== true) throw new Error("già deciso, ricarica"); return { punto: !x.via || !!dove }; });
  }

  function carica() {
    return P.rpc("admin_eventi_proposti").then(function (r) { lista = r || []; errore = false; })
      .catch(function (e) { if (e && e.message === "fuori") throw e; lista = null; errore = true; });
  }
  function attesa() { return (lista || []).filter(function (x) { return x.stato === "attesa"; }); }
  function ingrandisci(x, im) {
    foto(x).then(function (f) {
      var src = f || x.foto_url; if (!src || !/^(data:image\/jpeg;base64,|https:\/\/)/.test(src)) return;
      var v = n("button", "mn-velo"); v.type = "button"; v.setAttribute("aria-label", "Chiudi la locandina");
      var g = n("img"); g.alt = "Locandina di " + x.titolo; g.src = src; v.appendChild(g);
      function via() { v.remove(); document.removeEventListener("keydown", esc); im.focus(); }
      function esc(e) { if (e.key === "Escape") via(); }
      v.addEventListener("click", via); document.addEventListener("keydown", esc); document.body.appendChild(v); v.focus();
    }).catch(function () {});
  }
  function carta(x) {
    var c = n("div", "ad-item mn"), testa = n("div", "mn-testa"), dx = n("div", "mn-dx"), msg = n("p", "ad-msg");
    if (/^data:image\/jpeg;base64,/.test(x.mini || "")) {
      var b = n("button", "mn-foto"); b.type = "button"; b.setAttribute("aria-label", "Ingrandisci la locandina");
      var im = n("img"); im.alt = ""; im.src = x.mini; b.appendChild(im); b.addEventListener("click", function () { ingrandisci(x, b); }); testa.appendChild(b);
    }
    dx.appendChild(P.tag(x.sostituisce ? "MODIFICA" : x.tipo === "locale" ? "DAL LOCALE" : "DA UN ORGANIZZATORE", "oro"));
    dx.appendChild(n("div", "ad-item-t", x.titolo));
    dx.appendChild(n("div", "ad-item-m", P.nomeGiorno(x.giorno) + " · " + x.ora + (x.ora < "05:00" ? " (dopo mezzanotte)" : "")));
    dx.appendChild(n("div", "ad-item-m", [x.dove, x.via].filter(Boolean).join(" · ")));
    var G = window.KairosGeneri, tipo = window.KairosTipi ? window.KairosTipi.nome(x.cosa) : x.cosa;
    dx.appendChild(n("div", "ad-item-m", [x.cosa === "altro" ? "Altro" : tipo || CAT[x.categoria], x.voce, x.genere && (G && G.etichetta(x.genere, "it") || x.genere), x.dress && "Dress code: " + x.dress].filter(function (t, i, l) { return t && l.indexOf(t) === i; }).join(" · ")));
    testa.appendChild(dx); c.appendChild(testa);
    if (x.link && /^https?:\/\//i.test(x.link)) { var a = n("a", "mn-link", x.link); a.href = x.link; a.target = "_blank"; a.rel = "noopener noreferrer"; c.appendChild(a); }
    if (x.prima) c.appendChild(n("div", "ad-item-q", "Prima era: " + x.prima.replace(/\d{4}-\d\d-\d\d/, P.nomeGiorno)));
    if (x.tipo === "org") {
      c.appendChild(n("div", "ad-item-q", "Chi: " + x.chi + (x.verificato ? " (verificato)" : "") + " · " + (x.approvati ? x.approvati + " già approvati" : "primo evento")));
      var con = n("div", "ad-item-m mn-chi");
      if (x.telefono) { var t = n("a", null, x.telefono); t.href = "tel:" + x.telefono.replace(/[^\d+]/g, ""); con.appendChild(t); }
      if (x.email) con.appendChild(n("span", null, x.email));
      c.appendChild(con);
    } else c.appendChild(n("div", "ad-item-q", "Chi: " + x.chi));
    if (x.conferma) c.appendChild(n("div", "ad-item-q mn-" + x.conferma, { chiesta: "Aspetta la conferma di ", si: "Confermato da ", no: "Non è da loro, dice " }[x.conferma] + (x.conferma_nome || "un locale")));
    var g0 = simili(x);
    if (g0.length) {
      var av = n("div", "mn-doppio"); av.setAttribute("role", "note");
      av.appendChild(n("b", null, "Attenzione, forse c'è già"));
      g0.forEach(function (d) {
        var r = n("div", "mn-gem"); r.appendChild(n("span", null, d.testo));
        if (d.apri) r.appendChild(P.bottone("ad-btn link", "Guarda", d.apri)); av.appendChild(r);
      });
      c.appendChild(av);
    }
    // Dove compare nell'app: lo propone l'orario, lo decide Dario (un club l'orario non lo dice).
    var dove = n("label", "mn-dove"), sez = n("select"); dove.appendChild(n("span", null, "Compare in")); dove.appendChild(sez);
    Object.keys(CAT).forEach(function (k) { var o = n("option", null, CAT[k]); o.value = k; sez.appendChild(o); });
    sez.value = x.categoria; sez.addEventListener("change", function () { x.scelta = sez.value; }); if (x.scelta) sez.value = x.scelta; c.appendChild(dove);
    var az = n("div", "ad-item-az");
    function rotto(e, dopo) { msg.className = "ad-msg ad-err"; msg.textContent = "Non salvato: " + (P.senzaRete(e) ? "senza connessione" : e.message); if (dopo) dopo(); }
    function tasti() {
      az.textContent = "";
      az.appendChild(P.bottone("ad-btn main", "Pubblica", function (ev) {
        var b = ev.currentTarget; Array.prototype.forEach.call(az.children, function (y) { y.disabled = true; }); b.textContent = "…"; msg.textContent = "";
        pubblica(x).then(function (r) {
          return carica().then(function () { P.dopo(r.punto ? "Approvato: esce al prossimo giro." : "Approvato: esce al prossimo giro, ma la via non si trova sulla mappa."); });
        }).catch(function (e) { rotto(e, tasti); });
      }));
      az.appendChild(P.bottone("ad-btn", "Correggi", function () { c.replaceWith(modulo(x)); }));
      az.appendChild(P.bottone("ad-btn", "Rifiuta", motivi));
    }
    function motivi() {
      az.textContent = ""; msg.className = "ad-msg"; msg.textContent = "Perché? Lo legge chi l'ha mandato.";
      MOTIVI.forEach(function (m) {
        az.appendChild(P.bottone("ad-btn", m.charAt(0).toUpperCase() + m.slice(1), function () {
          Array.prototype.forEach.call(az.children, function (y) { y.disabled = true; });
          P.conAccesso(function () { return P.rpc("admin_evento_esito", { p_id: x.id, p_ok: false, p_motivo: m, p_eid: null, p_foto_url: null, p_lat: null, p_lon: null, p_titolo: x.titolo, p_giorno: x.giorno }); })
            .then(carica).then(function () { P.dopo("Rifiutato."); }).catch(function (e) { rotto(e, tasti); });
        }));
      });
      az.appendChild(P.bottone("ad-btn link", "Indietro", function () { msg.textContent = ""; tasti(); }));
    }
    tasti(); c.appendChild(az);
    if (x.tipo === "org") {
      var g = n("div", "mn-org");
      g.appendChild(P.bottone("ad-btn link", x.verificato ? "Togli la verifica" : "Segna verificato", function () { organizzatore({ p_verificato: !x.verificato, p_bloccato: null }); }));
      var bl = P.bottone("ad-btn link", "Blocca chi manda", function () {
        if (!bl.dataset.sicuro) { bl.dataset.sicuro = "1"; bl.textContent = "Sicuro? Non potrà più mandare eventi"; return; }
        organizzatore({ p_verificato: null, p_bloccato: true });
      });
      g.appendChild(x.bloccato ? P.bottone("ad-btn link", "Sblocca chi manda", function () { organizzatore({ p_verificato: null, p_bloccato: false }); }) : bl);
      c.appendChild(g);
    }
    function organizzatore(k) {
      k.p_uid = x.uid;
      P.conAccesso(function () { return P.rpc("admin_organizzatore", k); }).then(carica).then(function () { P.dopo("Salvato."); }).catch(function (e) { rotto(e); });
    }
    c.appendChild(msg); return c;
  }
  // Correggere prima di pubblicare: chi ha mandato l'evento vede la versione corretta tra le sue.
  function modulo(x) {
    var f = n("form", "ad-item ad-form mn-form"), campi = {}, msg = n("p", "ad-msg"), G = window.KairosGeneri;
    function campo(nome, lab, inp, val, max) {
      var l = n("label", "bk-field"); l.appendChild(n("span", null, lab)); l.appendChild(inp); inp.name = nome; inp.value = val || ""; if (max) inp.maxLength = max;
      campi[nome] = inp; f.appendChild(l); return inp;
    }
    function input(tipo) { var i = n("input"); i.type = tipo; return i; }
    f.appendChild(n("div", "ad-item-t", "Correggi l'evento"));
    var t = campo("titolo", "Titolo", input("text"), x.titolo, 120); t.required = true; t.minLength = 2;
    campo("giorno", "Giorno", input("date"), x.giorno).required = true;
    campo("ora", "Ora", input("time"), x.ora).required = true;
    var d = campo("dove", "Posto e paese", input("text"), x.dove, 160); d.required = true; d.minLength = 3;
    campo("via", "Via", input("text"), x.via, 120);
    if (G) {
      var s = n("select"), vuota = n("option", null, "Nessuno"); vuota.value = ""; s.appendChild(vuota);
      G.ordine.forEach(function (k) { var o = n("option", null, G.etichetta(k, "it")); o.value = k; s.appendChild(o); });
      if (x.genere && !G.etichetta(x.genere, "it")) { var o = n("option", null, x.genere); o.value = x.genere; s.appendChild(o); }
      campo("genere", "Genere", s, x.genere && (G.id(x.genere) || x.genere));
    }
    campo("dress", "Dress code", input("text"), x.dress, 40);
    campo("link", "Link", input("url"), x.link, 300);
    var az = n("div", "ad-item-az"), b = n("button", "ad-btn main", "Salva"); b.type = "submit"; az.appendChild(b);
    az.appendChild(P.bottone("ad-btn", "Annulla", function () { f.replaceWith(carta(x)); }));
    f.appendChild(az); f.appendChild(msg);
    f.addEventListener("submit", function (ev) {
      ev.preventDefault(); b.disabled = true; b.textContent = "…"; msg.textContent = "";
      var v = function (k) { return campi[k].value.trim() || null; };
      P.conAccesso(function () {
        return P.rpc("admin_evento_correggi", { p_id: x.id, p_era_titolo: x.titolo, p_era_giorno: x.giorno, p_titolo: v("titolo"), p_giorno: v("giorno"),
          p_ora: v("ora").slice(0, 5), p_dove: v("dove"), p_via: v("via"), p_genere: campi.genere ? v("genere") : x.genere || null, p_dress: v("dress"), p_link: v("link") });
      }).then(function () { var scelta = x.scelta; return carica().then(function () { (lista || []).forEach(function (y) { if (y.id === x.id) y.scelta = scelta; }); P.dopo("Corretto. Ora puoi pubblicarlo."); }); })
        .catch(function (e) {
          b.disabled = false; b.textContent = "Salva"; msg.className = "ad-msg ad-err";
          msg.textContent = "Non salvato: " + (P.senzaRete(e) ? "senza connessione" : /check constraint/.test(e.message) ? "un campo non va bene, ricontrolla" : e.message);
        });
    });
    return f;
  }
  // Approvato ma non ancora uscito: si può rimettere tra quelli da approvare, per correggerlo o rifiutarlo.
  function daUscire(x) { return !x.sostituisce && !P.serate().some(function (s) { return s.eid === x.eid; }); }
  function riapri(x) {
    var r = n("div", "mn-gem mn-riapri"), e0 = n("span", null, x.titolo + " · " + P.nomeGiorno(x.giorno) + ": approvato, esce al prossimo giro");
    r.appendChild(e0);
    r.appendChild(P.bottone("ad-btn link", "Rimetti da approvare", function (ev) {
      var b = ev.currentTarget; b.disabled = true;
      P.conAccesso(function () { return P.rpc("admin_evento_riapri", { p_id: x.id }); }).then(function (ok) { if (ok !== true) throw new Error("ricarica la pagina"); return carica(); })
        .then(function () { P.dopo("È di nuovo da approvare."); }).catch(function (e) { b.disabled = false; e0.textContent = "Non riuscito: " + (P.senzaRete(e) ? "senza connessione" : e.message); });
    }));
    return r;
  }
  function disegna(box) {
    if (errore) { box.appendChild(n("p", "ad-card ad-sub", "Gli eventi mandati da locali e organizzatori non si leggono. Ricarica tra poco.")); return; }
    var a = attesa(), ok = (lista || []).filter(function (x) { return x.stato === "approvata"; });
    if (!a.length && !ok.length) return;
    box.appendChild(P.sezione("Eventi mandati", a.length));
    if (!a.length) box.appendChild(n("p", "ad-card ad-sub", "Niente da approvare."));
    a.forEach(function (x) { box.appendChild(carta(x)); });
    // Il bot può trovare lo stesso evento dopo l'approvazione, con un titolo diverso: lo si vede qui.
    ok.forEach(function (x) {
      var d = simili(x).filter(function (k) { return k.apri; }); if (!d.length) return;
      var av = n("div", "ad-item mn-doppio"); av.appendChild(n("b", null, "Attenzione, forse esce due volte: " + x.titolo)); av.appendChild(n("div", "ad-item-m", P.nomeGiorno(x.giorno) + " · " + x.dove));
      d.forEach(function (k) { var r = n("div", "mn-gem"); r.appendChild(n("span", null, k.testo)); r.appendChild(P.bottone("ad-btn link", "Guarda", k.apri)); av.appendChild(r); });
      box.appendChild(av);
    });
    var usciti = ok.filter(function (x) { return !daUscire(x); });
    ok.filter(daUscire).forEach(function (x) { box.appendChild(riapri(x)); });
    if (usciti.length) box.appendChild(n("p", "ad-sub mn-ok", "Già approvati: " + usciti.map(function (x) { return x.titolo + " (" + P.nomeGiorno(x.giorno) + ")"; }).join(", ") + "."));
  }
  window.KairosMandati = { collega: function (ponte) { P = ponte; }, carica: carica, quanti: function () { return attesa().length; }, quali: function () { return attesa().map(function (x) { return x.id + x.titolo + x.giorno; }).join(); }, disegna: disegna, eid: eid, chiaveEid: chiaveEid };
})();
