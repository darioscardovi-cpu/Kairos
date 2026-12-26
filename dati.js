/* Kairos · dati.js (21/12): legge i fogli Google (Correzioni, Approvati, Aggiunti, In evidenza)
   e le correzioni della pagina admin, e le applica agli eventi del bot. Pezzo staccato da app.js.
   Si carica prima di app.js e offre window.KairosDati. Se non si carica, l'app mostra gli
   eventi del bot così come sono (senza correzioni dei fogli e senza In evidenza).
   Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro. */
(function () {
  "use strict";
  var app = null;
  function normKey() { return app.normKey.apply(null, arguments); }
  function posterUrl() { return app.posterUrl.apply(null, arguments); }
  function romeToday() { return app.romeToday.apply(null, arguments); }
  function safeUrl() { return app.safeUrl.apply(null, arguments); }
  function serataDay() { return app.serataDay.apply(null, arguments); }
  function serataStart() { return app.serataStart.apply(null, arguments); }
  function slugify() { return app.slugify.apply(null, arguments); }
  function weekendDays() { return app.weekendDays.apply(null, arguments); }
  function addDays() { return app.addDays.apply(null, arguments); }
  function linkKey() { return app.linkKey.apply(null, arguments); }
  var ADMIN_RPC = "", ADMIN_KEY = "", FEATURED_SHEET_CSV = "";

  // CSV semplice (virgolette doppie, virgole e a capo dentro le virgolette).
  function parseCSV(text) {
    var rows = [], row = [], field = "", quoted = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') quoted = false;
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  // Accetta 2026-12-05 oppure 05/12/2026.
  function isoDate(value) {
    var v = String(value || "").trim();
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + "-" + m[2] + "-" + m[3];
    m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
    return "";
  }

  // Una fonte che non risponde: nessuna riga, ma si sa che è un guasto e non un foglio vuoto (ricordo.js).
  function guasto() { var righe = []; righe.fallito = true; return righe; }

  function featuredFromSheet() {
    if (!FEATURED_SHEET_CSV) return Promise.resolve([]);
    return fetch(FEATURED_SHEET_CSV, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      var tutte = parseCSV(text), rows = tutte.slice(1);
      // Colonna «Pagata» (cercata per nome): SI = la paga il locale, l'app scrive «Sponsorizzata».
      var iPag = (tutte[0] || []).map(function (x) { return String(x || "").trim().toLowerCase(); }).indexOf("pagata");
      return rows.filter(function (r) { return r[0] || r[1] || r[5]; }).map(function (r) {
        var from = isoDate(r[2]);
        return {
          where: r[0], title: r[1], from: from, to: isoDate(r[3]) || from, when: r[4], url: r[5],
          nice: r[6], caption: r[7], title_en: r[8], caption_en: r[9], image: r[10],
          pagata: iPag >= 0 && /^s[iì]$/i.test(String(r[iPag] || "").trim()),
          venue: String(r[11] || "").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "").toLowerCase()
        };
      });
    }).catch(guasto);
  }

  // "In evidenza" scelto nella pagina admin (14/12): la serata ha evidenza = true in events.json.
  // Diventa una riga come quelle del foglio, collegata alla serata con il suo link Condividi.
  function featuredFromAdmin(data) {
    var out = [], seen = {};
    if (!data) return out;
    [].concat(data.events || [], data.weekend || [], data.month || []).forEach(function (e) {
      if (!e || !e.evidenza || !e.slug || seen[e.slug]) return;
      seen[e.slug] = 1;
      var day = serataDay(e, data) || data.date;
      out.push({ url: "https://kairosolbia.it/e/" + e.slug + ".html", from: day, to: day });
    });
    return out;
  }

  // Un post può annunciare più serate (es. il 19 e il 23): quale è quella in evidenza? (5/12)
  // Stessa regola del bot (costa_today/evidenza.py): «dal» scritto = la serata di quel giorno
  // (o la prima nel periodo dal–al; nessuna = nessuna); «dal» vuoto = l'unica serata,
  // o la più vicina da oggi se sono più di una (e il bot lo segnala nella mail).
  function scegliSerata(serate, dal, al, today) {
    serate = (serate || []).slice().sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : 0; });
    if (!serate.length) return null;
    if (dal) {
      var fine = al && al >= dal ? al : dal;
      var dentro = serate.filter(function (s) { return s.day >= dal && s.day <= fine; });
      return dentro.length ? dentro[0].e : null;
    }
    var giorni = {};
    serate.forEach(function (s) { giorni[s.day] = 1; });
    if (Object.keys(giorni).length === 1) return serate[0].e;
    var prossime = serate.filter(function (s) { return s.day >= today; });
    return (prossime[0] || serate[0]).e;
  }
  // La stessa serata in evidenza da più parti (due righe del foglio con lo stesso post, la pagina
  // admin) si mostra una volta sola: vale la prima, cioè quella del foglio con titolo e didascalia (15/12).
  function unaVolta(list) {
    var visti = {};
    return list.filter(function (f) {
      var k = (f.slug ? "slug:" + f.slug : linkKey(f.url) || normKey(f.title)) + "|" + (f.from || "");
      // Se una delle righe uguali è pagata, resta «Sponsorizzata».
      if (visti[k]) { if (f.pagata) visti[k].pagata = true; return false; }
      visti[k] = f;
      return true;
    });
  }
  function enrichFeatured(list, data) {
    var known = {};
    if (data) {
      [].concat(data.month || [], data.weekend || [], data.events || []).forEach(function (e) {
        var d = serataDay(e, data) || data.date;
        if (e.url) {
          var k = linkKey(e.url);
          known[k] = known[k] || [];
          if (!known[k].some(function (x) { return x.day === d; })) known[k].push({ day: d, e: e });
        }
        if (e.slug) known["slug:" + e.slug] = [{ day: d, e: e }];
      });
    }
    var today = romeToday();
    return list.map(function (f) {
      var e = f.url ? scegliSerata(known[linkKey(f.url)], f.from, f.to, today) : null;
      if (e) {
        var day = serataDay(e, data) || data.date;
        f.where = f.where || e.where;
        f.title = f.title || e.title;
        f.from = f.from || day;
        f.to = f.to || f.from;
        f.when = f.when || (e.times && e.times[0]) || "";
        // Senza permesso sulle locandine anche l'evidenza mostra quella di Kairos (14/12).
        f.image = (e.locandina_ok === false ? e.image : f.image || e.image) || "";
        if (e.image) f.localImage = e.image;
        if (e.kairos) f.kairos = e.kairos;
        f.venue = f.venue || e.venue || "";
        f.section = f.section || e.section || "";
        if (e.prenota) f.prenota = true;
        if (e.pasto) f.pasto = e.pasto;
        f.share = f.share || e.share || "";
        if (e.slug) f.slug = f.slug || e.slug;
        f.section_label = f.section_label || e.section_label || "";
        if (e.url) f.url = e.url;
      }
      return f;
    }).filter(function (f) {
      // Senza titolo o senza giorno (link non trovato) la riga non si mostra.
      return f.title && f.from;
    });
  }

  // Pagina admin: righe come quelle del foglio Correzioni. Supabase giù = nessuna riga.
  function adminRows() {
    return fetch(ADMIN_RPC, {
      method: "POST", headers: { apikey: ADMIN_KEY, Authorization: "Bearer " + ADMIN_KEY, "Content-Type": "application/json" }, body: "{}"
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (rows) {
      var LABELS = { day: "Giorno", aperitivo: "Aperitivo & cena", night: "Dopocena & notte", club: "Club", cultura: "Cultura", cinema: "Cinema" };
      return (Array.isArray(rows) ? rows : []).map(function (r) {
        var o = {
          ID: r.id, _admin: true,
          "Titolo giusto": r.titolo || "", "Ora giusta": r.ora || "", "Luogo giusto": r.luogo || "",
          "Categoria giusta": LABELS[r.categoria] || "", Nascondi: r.nascondi ? "SI" : "",
          "Con cena/pranzo": { cena: "CENA", pranzo: "PRANZO", no: "NO" }[r.pasto] || "", "Con cena": "",
          Locandina: r.locandina_url || "", Evidenza: r.evidenza ? "SI" : ""
        };
        // Prenota scelto dal locale sulla serata (SI / NO): vuoto = resta quello del foglio.
        if (r.prenota === "SI" || r.prenota === "NO") o.Prenota = r.prenota;
        return o;
      });
    }).catch(guasto);
  }
  // Per la stessa serata vince la pagina; le colonne che la pagina non ha (es. Prenota) restano del foglio.
  function mergeAdminFixes(sheet, admin) {
    if (!admin.length) return sheet;
    var byId = {}, out = [];
    admin.forEach(function (r) { byId[r.ID] = r; });
    sheet.forEach(function (r) {
      var a = byId[r.ID];
      if (!a) { out.push(r); return; }
      out.push(Object.assign({}, r, a));
      delete byId[r.ID];
    });
    Object.keys(byId).forEach(function (k) { out.push(byId[k]); });
    return out;
  }

  function sheetRows(url) {
    if (!url) return Promise.resolve([]);
    return fetch(url + (url.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now()).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      var rows = parseCSV(text || "");
      var head = rows.shift() || [];
      return rows.map(function (r) {
        var o = {};
        head.forEach(function (h, i) { o[String(h).trim()] = String(r[i] || "").trim(); });
        return o;
      });
    }).catch(guasto);
  }

  var CAT_KEYS = { "giorno": "day", "aperitivo & cena": "aperitivo", "dopocena & notte": "night", "club": "club", "cultura": "cultura", "cinema": "cinema" };
  // Le correzioni del foglio valgono subito, senza aspettare il giro del bot.
  function applyFixes(data, fixRows, okRows, addRows) {
    addRows = addRows || [];
    if (!data || (!fixRows.length && !okRows.length && !addRows.length)) return data;
    var fixes = {};
    fixRows.forEach(function (r) { if (r.ID) fixes[r.ID] = r; });
    var ok = {};
    okRows.forEach(function (r) { if (r.ID) ok[r.ID] = r; });
    var fix = function (list) {
      return (list || []).map(function (e) {
        var f = e && fixes[e.eid];
        if (!f) return e;
        if (String(f.Nascondi || "").toUpperCase() === "SI") return null;
        var c = Object.assign({}, e);
        var pr = String(f.Prenota || "").toUpperCase();
        if (pr === "SI") c.prenota = true; else if (pr === "NO") c.prenota = false;
        // Serata corretta dalla pagina admin (14/12): vale la pagina, non il foglio.
        if (e.admin && !f._admin) return c;
        if (f._admin) c.evidenza = f.Evidenza === "SI";
        if (f["Titolo giusto"]) c.title = f["Titolo giusto"];
        if (f["Luogo giusto"]) c.where = f["Luogo giusto"];
        // Locandina = NO: il titolare ha chiesto di toglierla. Sparisce subito, senza aspettare il giro
        // del bot: al suo posto la locandina Kairos (14/12). Un link vale solo se il locale ha il permesso.
        if (String(f.Locandina || "").trim().toUpperCase() === "NO") { c.image = c.kairos || null; c.localImage = null; }
        // Locandina caricata dalla pagina admin: si vede subito (il permesso l'ha già chiesto la pagina).
        else if (f._admin && /^https:\/\/mjpyyvculoxcpdsymezd\.supabase\.co\/storage\/v1\/object\/public\/locandine\//.test(f.Locandina || "")) { c.localImage = c.image; c.image = f.Locandina; }
        // Locandina del locale rimessa dalla pagina admin (15/12): il file è già nel sito.
        else if (f._admin && /^https:\/\/kairosolbia\.it\/data\/img\/[A-Za-z0-9._-]+$/.test(f.Locandina || "")) { c.localImage = c.image; c.image = "img/" + f.Locandina.split("/").pop(); }
        else if (f._admin) { /* link a un post Instagram: la copertina la prende il bot al giro dopo */ }
        else if (f.Locandina && c.locandina_ok && safeUrl(posterUrl(f.Locandina))) { c.localImage = c.image; c.image = posterUrl(f.Locandina); }
        var pasto = String(f["Con cena/pranzo"] || f["Con cena"] || "").toUpperCase();
        if (pasto === "CENA" || pasto === "SI") c.pasto = "cena";
        if (pasto === "PRANZO") c.pasto = "pranzo";
        if (pasto === "NO") c.pasto = null;
        var cat = CAT_KEYS[String(f["Categoria giusta"] || "").toLowerCase()];
        if (cat) { c.section = cat; c.section_label = f["Categoria giusta"]; }
        var hm = String(f["Ora giusta"] || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
        if (hm) {
          var hh = ("0" + hm[1]).slice(-2) + ":" + hm[2];
          c.times = [hh]; c.all_day = false;
          c.start = serataStart(serataDay(c, data), hh);
        }
        return c;
      }).filter(Boolean);
    };
    var out = Object.assign({}, data);
    var today = out.date;
    var extraToday = [], extraLater = [];
    // Uno o più giorni: "19/12", "3/12, 5/12" oppure "dal 3/12 al 16/12" / "3/12-16/12".
    function oneDay(txt) {
      var m;
      txt = String(txt || "").trim();
      if ((m = txt.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return m[0];
      if (!(m = txt.match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/))) return null;
      var y = m[3] ? (m[3].length === 2 ? "20" + m[3] : m[3]) : String(today).slice(0, 4);
      var iso = y + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
      if (!m[3] && iso.slice(0, 7) < String(today).slice(0, 7)) iso = (parseInt(y, 10) + 1) + iso.slice(4);
      return iso;
    }
    function manyDays(txt) {
      var out = [];
      String(txt || "").split(/[,;\n]+/).forEach(function (part) {
        part = part.trim();
        if (!part) return;
        var r = part.match(/^(?:dal\s+)?(\S+)\s*(?:-|–|al|fino al)\s*(\S+)$/i);
        var a = r && oneDay(r[1]), b = r && oneDay(r[2]);
        // A cavallo dell'anno: a gennaio «dal 28/12» è il dicembre appena passato (come parse_days nel bot).
        if (a && b && a > b && /^\d{1,2}[\/.]\d{1,2}$/.test(r[1])) a = (parseInt(a, 10) - 1) + a.slice(4);
        if (a && b && a <= b) {
          for (var d = a, n = 0; d <= b && n < 63; d = addDays(d, 1), n++) out.push(d);
        } else {
          var one = oneDay(part);
          if (one) out.push(one);
        }
      });
      return out;
    }
    // Eventi già presenti (es. il bot ha già messo le date approvate): niente doppioni.
    var have = {}, wkDays = {};
    [data.events, data.weekend, data.month].forEach(function (list) {
      (list || []).forEach(function (x) { have[(x.url || x.title) + "|" + serataDay(x, data)] = 1; });
    });
    (data.weekend || []).forEach(function (x) { if (x.day) wkDays[x.day] = 1; });
    var extraWeekend = [];
    (data.dubbi || []).forEach(function (e0) {
      var r = ok[e0.eid];
      if (!r) return;
      var days = manyDays(r["Giorno giusto"]);
      if (!days.length) days = [e0.day];
      var hm = String(r["Ora giusta"] || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
      var hh = hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : (e0.times && e0.times[0]) || "";
      days.forEach(function (day) {
        if (!day || day < today || have[(e0.url || e0.title) + "|" + day]) return;
        have[(e0.url || e0.title) + "|" + day] = 1;
        var e = Object.assign({}, e0, { day: day });
        if (hh) { e.times = [hh]; e.all_day = false; }
        e.start = serataStart(day, hh);
        (day === today ? extraToday : extraLater).push(e);
        if (wkDays[day]) extraWeekend.push(e);
      });
    });
    // Scheda "Aggiungi eventi": il foglio vince sempre sulla copia del bot (che serve
    // solo per la locandina salvata sul sito e per il link di condivisione).
    var isManual = function (x) { return x && String(x.source || "").toLowerCase() === "manuale"; };
    var norm = function (txt) { return String(txt || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); };
    var botCopy = {};
    [data.events, data.weekend, data.month].forEach(function (list) {
      (list || []).forEach(function (x) {
        if (isManual(x)) botCopy[norm(x.title) + "|" + serataDay(x, data)] = x;
      });
    });
    // Eventi scritti a mano: nel weekend con la stessa regola della scheda (anche sabato e domenica).
    var wkWindow = {};
    weekendDays(romeToday()).forEach(function (dk) { wkWindow[dk] = 1; });
    var realToday = romeToday();
    addRows.forEach(function (r) {
      if (String(r.Pubblica || "").toUpperCase() !== "SI" || !r.Titolo) return;
      var hm = String(r.Ora || "").match(/^([01]?\d|2[0-3])[:.]([0-5]\d)/);
      var hh = hm ? ("0" + hm[1]).slice(-2) + ":" + hm[2] : "";
      var sec = CAT_KEYS[String(r.Categoria || "").toLowerCase()];
      if (!sec) { var h = hh ? parseInt(hh, 10) : 12; sec = h < 17 ? "day" : h < 21 ? "aperitivo" : "night"; }
      var pasto = String(r["Con cena/pranzo"] || "").toUpperCase();
      var venue = String(r["Instagram del locale"] || "").trim().replace(/^@/, "").toLowerCase();
      manyDays(r.Giorno).forEach(function (day) {
        if (!day || day < realToday) return;
        var copy = botCopy[norm(r.Titolo) + "|" + day];
        // Locandina dal foglio solo se il locale ha il permesso (lo sa il bot: copy.locandina_ok), 14/12.
        var poster = copy && copy.locandina_ok && r.Locandina && safeUrl(posterUrl(r.Locandina)) ? posterUrl(r.Locandina) : "";
        var e = {
          id: "m-" + norm(r.Titolo).slice(0, 30) + "-" + day, eid: copy ? copy.eid : "m-" + norm(r.Titolo).slice(0, 30) + "-" + day,
          title: r.Titolo, kind: "web", source: "manuale", section: sec, section_label: r.Categoria || "",
          start: serataStart(day, hh), all_day: !hh, times: hh ? [hh] : [],
          where: r.Luogo || "", desc: r.Descrizione || null, url: r.Link || null,
          image: poster || (copy && copy.image) || null, localImage: copy && copy.image ? copy.image : null,
          kairos: copy ? copy.kairos : null, locandina_ok: !!(copy && copy.locandina_ok),
          venue: venue || null, day: day, pasto: pasto === "CENA" ? "cena" : pasto === "PRANZO" ? "pranzo" : null,
          prenota: String(r.Prenota || "").toUpperCase() === "SI",
          slug: copy && copy.slug ? copy.slug : slugify(r.Titolo) + "-" + day.replace(/-/g, ""),
          share: copy ? copy.share : null, ics: copy ? copy.ics : null
        };
        if (day === today) extraToday.push(e);
        else extraLater.push(e);
        if (wkWindow[day]) extraWeekend.push(e);
      });
    });
    var notManual = function (list) { return (list || []).filter(function (x) { return !isManual(x); }); };
    var byStart = function (a, b) { return String(a.start || "").localeCompare(String(b.start || "")); };
    var byDay = function (a, b) { return (a.all_day ? 1 : 0) - (b.all_day ? 1 : 0) || byStart(a, b); };
    out.events = fix(notManual(data.events).concat(extraToday)).sort(byDay);
    out.weekend = fix(notManual(data.weekend).concat(extraWeekend)).sort(byStart);
    out.month = fix(notManual(data.month).concat(extraLater)).sort(byStart);
    return out;
  }

  window.KairosDati = {
    collega: function (ponte) { app = ponte; ADMIN_RPC = ponte.ADMIN_RPC; ADMIN_KEY = ponte.ADMIN_KEY; FEATURED_SHEET_CSV = ponte.FEATURED_SHEET_CSV; },
    featuredFromSheet: featuredFromSheet, featuredFromAdmin: featuredFromAdmin, unaVolta: unaVolta, enrichFeatured: enrichFeatured,
    adminRows: adminRows, mergeAdminFixes: mergeAdminFixes, sheetRows: sheetRows, applyFixes: applyFixes
  };
})();
