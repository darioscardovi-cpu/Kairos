/* Kairos · sito.js (26/12): Kairos dal computer è un sito, con le sue pagine e la sua navigazione.
   Lo carica sito-avvio.js solo sui computer: telefoni e tablet non lo scaricano.
   Qui ci sono testata, fondo, serate, Oggi, Weekend, Mese, Cerca, Le mie serate e la pagina di una serata.
   Le altre pagine (locali, guide, prenotazione…) sono in sito-pagine.js.
   I dati, le prenotazioni e «Ci andiamo?» sono quelli dell'app: li offre app.js con window.KairosApp.
   Tutto quello che arriva dalle serate si scrive con textContent (funzione h), mai come HTML. */
(function () {
  "use strict";
  const Avvio = window.KairosAvvio;
  if (!Avvio || window.KairosSito) return;
  const PAGINA = Avvio.pagina, SITE = "https://kairosolbia.it/";
  let A = null;                                   // l'app (solo nella pagina principale)
  const pagine = {};                              // le pagine di sito-pagine.js, per nome del file
  const $ = (q, da) => (da || document).querySelector(q);

  // h("div.nome", { attributi }, figli…): crea un pezzo di pagina. I testi entrano sempre come testo.
  function h(cosa, attr, ...figli) {
    const p = cosa.split("."), n = document.createElement(p[0] || "div");
    if (p.length > 1) n.className = p.slice(1).join(" ");
    Object.entries(attr || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k === "style") Object.entries(v).forEach(([a, b]) => n.style.setProperty(a, b));
      else n.setAttribute(k, v === true ? "" : v);
    });
    n.append(...figli.flat(3).filter(x => x != null && x !== false && x !== ""));
    return n;
  }
  // Disegni nostri e fissi, mai dati delle serate.
  function svg(testo) { const d = document.createElement("div"); d.innerHTML = testo; return d.firstChild; }
  const LOGO = '<svg class="k" viewBox="0 0 512 512" aria-hidden="true"><path fill="#F5F5F5" d="M108.4 370.592H174.96V315.232L203.92 279.712L258.32 370.592H334.48L246.8 234.592L330 132.192H253.04L205.68 193.472C195.44 206.752 185.2 219.872 174.96 233.152V132.192H108.4Z"/><circle cx="394.2" cy="338.4" r="43.5" fill="#F26B3A"/></svg>';
  const LENTE = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>';

  // ---- Lingua ----
  let lingua = "it";
  const GUIDA = !!$("main.st") && !!$('link[hreflang="en"]'); // le pagine guida hanno un file per lingua
  function leggiLingua() {
    if (A) return A.lang();
    if (GUIDA) return document.documentElement.lang === "en" ? "en" : "it";
    let v = new URLSearchParams(location.search).get("lang");
    try { v = v || localStorage.getItem("kairos-lang"); } catch (err) {}
    if (v === "it" || v === "en") return v;
    return /^it/i.test((navigator.languages && navigator.languages[0]) || navigator.language || "it") ? "it" : "en";
  }
  const T = (it, en) => (lingua === "en" ? en : it);
  function cambiaLingua(l) {
    if (l === lingua) return;
    if (A) { A.setLang(l); if (!A.state.data) disegna(); return; }
    try { localStorage.setItem("kairos-lang", l); } catch (err) {}
    const gemella = GUIDA && $('link[rel="alternate"][hreflang="' + l + '"]');
    if (gemella) { location.href = gemella.href.split("/").pop(); return; }
    const q = new URLSearchParams(location.search);
    q.delete("lang");
    if (String(q) !== location.search.slice(1)) location.search = String(q); else location.reload();
  }
  function conta(path) {
    try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: path, title: path, event: true }); } catch (err) {}
  }

  // ---- Le guide: nomi e indirizzi in italiano e in inglese (uguali a costa_today/pagine_seo.py, lo controlla un test) ----
  const GUIDE = [
    ["olbia", "musica-live-olbia", "Musica live", "olbia-live-music", "Live music"],
    ["olbia", "club-dj-olbia", "Club e DJ", "olbia-nightlife-clubs", "Clubs & DJs"],
    ["olbia", "aperitivi-olbia", "Aperitivi", "olbia-aperitivo", "Aperitivo"],
    ["olbia", "natale-olbia", "Natale", "olbia-christmas", "Christmas"],
    ["olbia", "capodanno-olbia", "Capodanno", "olbia-new-years-eve", "New Year's Eve"],
    ["costa", "eventi-porto-rotondo", "Porto Rotondo", "porto-rotondo-events", "Porto Rotondo"],
    ["costa", "eventi-porto-cervo", "Porto Cervo", "porto-cervo-events", "Porto Cervo"],
    ["costa", "eventi-san-teodoro", "San Teodoro", "san-teodoro-events", "San Teodoro"],
    ["costa", "eventi-golfo-aranci", "Golfo Aranci", "golfo-aranci-events", "Golfo Aranci"],
    ["estate", "estate-olbia", "Estate", "olbia-summer", "Summer"],
    ["estate", "ferragosto-olbia", "Ferragosto", "olbia-ferragosto", "Ferragosto"],
    ["estate", "eventi-spiaggia-olbia", "Spiaggia", "olbia-beach-parties", "Beach"],
    ["estate", "festival-sagre-gallura", "Festival", "gallura-festivals", "Festivals"]
  ];
  const guida = id => { const g = GUIDE.find(x => x[1] === id); return (lingua === "en" ? g[3] : g[1]) + ".html"; };
  const linkGuide = gruppo => GUIDE.filter(g => g[0] === gruppo).map(g => h("a", { href: guida(g[1]) }, T(g[2], g[4])));

  // ---- Date e serate ----
  const maiuscola = s => s.charAt(0).toUpperCase() + s.slice(1);
  const formati = {};
  function data(iso, opz) {
    opz = opz || { weekday: "long", day: "numeric", month: "long" };
    const k = lingua + JSON.stringify(opz);
    try { return (formati[k] = formati[k] || new Intl.DateTimeFormat(lingua === "en" ? "en-GB" : "it-IT", { timeZone: "UTC", ...opz })).format(new Date(iso + "T12:00:00Z")); }
    catch (err) { return iso; }
  }
  const CORTA = { weekday: "short", day: "numeric", month: "short" };
  const oggi = () => A.romeToday();
  // Le serate di «events» non hanno il giorno: è quello del programma, che può essere ancora quello di ieri.
  const giornoDi = e => e.day || (!A ? String(e.start || "").slice(0, 10) : e.kind === "demo" ? oggi() : (A.state.data && A.state.data.date) || oggi());
  const ora = e => (!e.all_day && e.times && e.times[0]) || "";
  const locale = e => String(e.where || "").split(/\s[—–-]\s|,/)[0].trim();
  const via = e => String(e.where || "").slice(locale(e).length).replace(/^[\s,—–-]+/, "").replace(/\b\d{5}\s/, "").replace(/\s(OT|SS)\b/, "");
  const nSerate = n => n + " " + (n === 1 ? T("evento", "event") : T("eventi", "events"));
  const film = e => e.section === "cinema";
  const senzaFilm = l => l.filter(e => !film(e));
  const vera = e => !!e.image && e.image !== e.kairos && !/(^|\/)k-[^/]*$/.test(String(e.image).split("?")[0]);
  const primaLeFoto = l => l.filter(vera).concat(l.filter(e => !vera(e)));
  const etichetta = e => (A && e.genre && A.genreOk(e.genre) ? A.genreLabel(e.genre) : A ? A.sectionLabel(e) : e.section_label || "");
  const TIPO = /^(day|aperitivo|night|club|cultura|cinema)$/;
  const immagine = v => (/^https:\/\//.test(v || "") ? v : /^img\/[\w.-]+$/.test(v || "") ? "data/" + v : "");
  const codice = e => (A && A.storySlug(e)) || e.slug || (String(e.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + giornoDi(e).replace(/-/g, ""));
  const indirizzo = e => "./?evento=" + encodeURIComponent(codice(e));

  // La locandina del locale, se c'è il permesso; altrimenti la copertina di Kairos con il nome della serata.
  function copertina(e, grande) {
    const tutto = String(e.title || "").trim(), testa = tutto.split(/\s+[-–—|·]\s+/)[0].trim();
    const nome = tutto.length > 34 && testa.length >= 3 ? testa : tutto;
    const lunga = Math.max(1, ...nome.split(/\s+/).map(x => x.length));
    const f = Math.min(20, 117 / lunga, nome.length > 46 ? 9 : nome.length > 24 ? 12 : 20);
    const c = h("span.l.v" + (TIPO.test(e.section || "") ? "." + e.section : ""), { "aria-hidden": grande ? null : "true" }, h("b", { style: { "--f": f } }, nome));
    const src = vera(e) ? immagine(e.image) : "";
    if (src) {
      c.classList.add("foto");
      c.append(h("img", { src: src, alt: grande ? T("Locandina: ", "Poster: ") + tutto : "", loading: grande ? null : "lazy", onerror: ev => { ev.target.remove(); c.classList.remove("foto"); } }));
    }
    return c;
  }
  const quando = (e, conGiorno) => [conGiorno ? maiuscola(data(giornoDi(e), CORTA)) : "", ora(e) ? T("ore ", "") + ora(e) : ""].filter(Boolean).join(", ");
  function carta(e, conGiorno) {
    return h("a", { href: indirizzo(e) }, copertina(e), h("div.i", null,
      h("div.q", null, A && A.isLive(e) ? h("em", null, T("In corso", "On now")) : maiuscola(quando(e, conGiorno) || etichetta(e))),
      h("h3", null, e.title), h("div.p", null, locale(e))));
  }
  const griglia = (l, conGiorno) => h("div.g", null, l.map(e => carta(e, conGiorno)));
  const riga = (e, conGiorno) => h("a.r", { href: indirizzo(e) }, h("h3", null, e.title), h("span.p", null, locale(e)),
    h("span.p", null, conGiorno ? maiuscola(data(giornoDi(e), CORTA)) : etichetta(e)), h("span.o.z", null, ora(e)));
  const righeGiorno = e => h("a.r", { href: indirizzo(e) }, h("span.o", null, ora(e)), h("h3", null, e.title, h("span.z", null, etichetta(e))), h("span.p", null, locale(e)));
  // Ogni giorno si vede allo stesso modo: tutte le locandine in griglia, prima quelle con la foto (Dario, 27/12).
  const elenco = l => griglia(primaLeFoto(l));
  const sezione = (titolo, link, ...dentro) => h("section.s.w", null, h("div.sh", null, h("h2", null, titolo), link), dentro);
  const bottone = (testo, fare, cls) => h("button." + (cls || "bt"), { type: "button", onclick: fare }, testo);
  const titolone = (t, sotto, ...x) => h("div.w.ti", null, h("h1.n", null, t), sotto ? h("p", null, sotto) : null, x);
  const vuoto = (...x) => h("p.w.vu", null, x);

  // ---- Testata e fondo ----
  function testata(cls, qui) {
    const voci = [["./", "oggi", T("Oggi", "Today")], ["./#weekend", "weekend", "Weekend"], ["./#mese", "mese", T("Mese", "Month")], ...((PAGINA === "index" ? viste.mappa : window.Path2D) ? [["./#mappa", "mappa", T("Mappa", "Map")]] : []), ["./#mie", "mie", T("I miei eventi", "My events")]];
    const lin = l => h("button", { type: "button", "aria-pressed": String(lingua === l), class: lingua === l ? "on" : "", onclick: () => cambiaLingua(l) }, l.toUpperCase());
    return h("header.t" + (cls ? "." + cls : ""), null, h("div.w", null,
      h("a", { href: "./", "aria-label": T("Kairos, pagina iniziale", "Kairos, home page") }, svg(LOGO)),
      h("nav", { "aria-label": T("Pagine", "Pages") }, voci.map(([u, n, x]) => h("a", { href: u, class: n === qui ? "on" : "", "aria-current": n === qui ? "page" : null }, x))),
      h("div.d", null, h("a.c", { href: "./#cerca", "aria-current": qui === "cerca" ? "page" : null }, svg(LENTE), T("Cerca", "Search")),
        h("a", { href: "locali.html", "aria-current": qui === "locali" ? "page" : null }, T("Per locali e organizzatori", "For venues and organisers")),
        h("div.li", { role: "group", "aria-label": "Lingua / Language" }, lin("it"), lin("en")))));
  }
  function piede(senzaInvito) {
    const col = (t, ...x) => h("div", null, h("b", null, t), x), d = A && A.state.data;
    const agg = d && d.generated_at && d.date === oggi() ? T("Programma aggiornato alle ", "Programme updated at ") + d.generated_at.slice(11, 16) : "";
    return [senzaInvito ? null : h("section.lo", null, h("div.w", null, h("div", null, h("h2", null, T("Hai un locale o organizzi un evento?", "Do you run a venue or an event?")),
      h("p", null, T("Pubblicare i tuoi eventi su Kairos è gratis.", "Listing your events on Kairos is free."))), h("a.bt", { href: "locali.html" }, T("Scopri come", "Find out how")))),
    h("footer.f", null, h("div.w", null,
      col("Kairos", h("p", null, T("Gli eventi di Olbia e della costa. Ogni giorno, gratis.", "Events in Olbia and along the coast. Every day, free.")), agg ? h("small", null, agg) : null),
      col(T("Eventi", "Events"), h("a", { href: "./" }, T("Oggi", "Today")), h("a", { href: "./#weekend" }, "Weekend"), h("a", { href: "./#mese" }, T("Mese", "Month")), linkGuide("olbia")),
      col(T("Costa", "Coast"), linkGuide("costa")),
      col(T("Estate", "Summer"), linkGuide("estate")),
      col("Kairos", h("a", { href: "locali.html" }, T("Per locali e organizzatori", "For venues and organisers")), h("a", { href: "founders.html" }, T("Diventa Founder", "Become a Founder")), h("a", { href: "installa.html" }, T("Kairos sul telefono", "Kairos on your phone")),
        h("a", { href: "privacy.html" }, "Privacy"), h("a", { href: "note-legali.html" }, T("Note legali", "Legal notice")), h("a.nu", { href: "https://www.nudgeautomations.com", rel: "noopener" }, T("Un progetto di ", "A project by "), h("img", { src: "img/nudge.svg", alt: "Nudge Automation", width: 60, height: 18 }))),
      h("div", null, h("img", { src: "qr.svg", alt: T("Codice QR di Kairos", "Kairos QR code"), width: 120, height: 120 }), h("small", null, T("Kairos sul telefono", "Kairos on your phone")))))];
  }

  // ---- Finestre e avvisi ----
  function finestra(titolo, ...dentro) {
    const d = h("dialog", { "aria-label": titolo }, h("button.ch", { type: "button", "aria-label": T("Chiudi", "Close"), onclick: () => d.close() }, "×"), h("h2", null, titolo), dentro);
    d.addEventListener("close", () => d.remove());
    d.addEventListener("click", ev => { if (ev.target === d) d.close(); });
    $("#sito").append(d);
    d.showModal();
    return d;
  }
  let timer = 0;
  function avviso(testo) {
    let a = $("#sito-av");
    if (!a) { a = h("div.av", { id: "sito-av", role: "status" }); $("#sito").append(a); }
    a.textContent = testo; a.hidden = false;
    clearTimeout(timer); timer = setTimeout(() => { a.hidden = true; }, 5000);
  }
  function copia(testo, campo) {
    const male = () => { if (campo) campo.select(); avviso(T("Seleziona il testo e copialo.", "Select the text and copy it.")); };
    if (!navigator.clipboard) return male();
    navigator.clipboard.writeText(testo).then(() => avviso(T("Copiato.", "Copied.")), male);
  }
  function condividi(titolo, link, altro) {
    const campo = h("input", { readonly: true, value: link, "aria-label": "Link", onfocus: ev => ev.target.select() });
    finestra(titolo, h("p", null, T("Manda il link agli amici: si apre bene sia sul telefono sia sul computer.", "Send the link to your friends: it opens well on phones and computers.")), campo,
      h("div.az", null, bottone(T("Copia il link", "Copy the link"), () => copia(link, campo)),
        h("a.lk", { href: "https://wa.me/?text=" + encodeURIComponent(link), target: "_blank", rel: "noopener" }, "WhatsApp"), altro));
  }
  function schedaGiorno(g) {
    const s = (A.state.data && A.state.data.schede) || {}, l = (s.giorni || {})[g];
    return /^e\/[a-z0-9-]+\.html(\?v=[0-9a-f]+)?$/.test(l || "") ? SITE + A.shareLang(l) : "";
  }
  function condividiGiorno(g) {
    const l = schedaGiorno(g);
    return l ? bottone(T("Condividi", "Share"), () => { conta("clic/condividi-giorno/" + g); condividi(maiuscola(data(g)), l); }, "lk") : null;
  }

  // ---- Filtri: tipo di serata, genere, zona ----
  let filtro = {};
  function passa(e) {
    const Z = window.KairosZone;
    return (!filtro.tipo || e.section === filtro.tipo) && (!filtro.genere || e.genre === filtro.genere) && (!filtro.zona || !Z || Z.zonaDi(e) === filtro.zona);
  }
  function filtri(l) {
    const Z = window.KairosZone, tipi = A.sezioni.filter(s => s !== "cinema" && l.some(e => e.section === s));
    const generi = [...new Set(l.map(e => e.genre).filter(g => g && A.genreOk(g)))].map(g => [g, A.genreLabel(g)]).sort((a, b) => a[1].localeCompare(b[1]));
    const zone = Z ? Z.elenco.filter(z => l.some(e => Z.zonaDi(e) === z.id)).map(z => [z.id, z[lingua]]) : [];
    if (l.length < 3) return null;
    const metti = (k, v) => { filtro[k] = v; conta("clic/filtro/" + (v || "tutte")); disegna(k); };
    const tendina = (k, nome, tutte, voci) => voci.length < 2 && !filtro[k] ? null : h("label", null, h("span", null, nome),
      h("select", { "data-k": k, onchange: ev => metti(k, ev.target.value) }, h("option", { value: "" }, tutte), voci.map(([v, x]) => h("option", { value: v, selected: filtro[k] === v }, x))));
    const tasto = (v, x) => h("button", { type: "button", "aria-pressed": String((filtro.tipo || "") === v), class: (filtro.tipo || "") === v ? "on" : "", onclick: () => metti("tipo", v) }, x);
    return h("div.fi", { role: "group", "aria-label": T("Scegli gli eventi", "Choose events") }, tasto("", T("Tutti", "All")), tipi.map(s => tasto(s, A.sectionLabel(l.find(e => e.section === s)))),
      h("div.te2", null, tendina("genere", T("Musica", "Music"), T("Tutta", "All"), generi), tendina("zona", T("Zona", "Area"), T("Ovunque", "Everywhere"), zone)));
  }
  const nienteFiltro = () => vuoto(T("Nessun evento con questa scelta. ", "No events match this choice. "), bottone(T("Vedi tutti", "See all"), () => { filtro = {}; disegna(); }, "lk"));

  // ---- Le liste, dagli stessi dati dell'app ----
  function serateOggi() {
    const P = window.KairosPrenota, l = A.visibleEvents();
    return P && P.attivo() ? [P.demo()].concat(l) : l; // ?prova=prenota
  }
  function tutte() {
    const visti = new Set();
    return [].concat(A.inEvidenza(), serateOggi(), A.monthItems(), A.weekendItems(), A.Salvate ? A.Salvate.lette() : []).filter(e => {
      const k = codice(e) + "|" + giornoDi(e);
      return e.title && !visti.has(k) && visti.add(k);
    });
  }
  // Per la mappa: gli eventi da oggi in poi, ognuno con il suo giorno.
  const prossime = () => senzaFilm(tutte()).map(e => ({ e, g: giornoDi(e) })).filter(x => x.g >= oggi());
  const perGiorno = l => [...new Set(l.map(giornoDi))].sort().map(g => [g, l.filter(e => giornoDi(e) === g)]);
  const nomeGiorno = g => (g === oggi() ? T("Oggi, ", "Today, ") + data(g) : g === A.addDays(oggi(), 1) ? T("Domani, ", "Tomorrow, ") + data(g) : maiuscola(data(g)));
  function giorno(g, l) {
    return h("section.w.p2", { id: "g-" + g }, h("div.dt", null, h("b", null, String(+g.slice(8))), h("span", null, maiuscola(data(g, { weekday: "long" })) + (g === oggi() ? T(", oggi", ", today") : "")),
      h("span.m2", null, maiuscola(data(g, { month: "long" })) + " · " + nSerate(l.length)), condividiGiorno(g)), h("div", null, l.map(righeGiorno)));
  }
  function gruppiFilm(l) { return A.Cinema ? A.Cinema.filmGroups(l) : l; }
  const nomeFilm = e => (A.Cinema ? A.Cinema.filmTitle(e.title) : e.title);
  function cinema() {
    const l = gruppiFilm(A.visibleEvents().filter(film));
    return l.length ? sezione(T("Al cinema oggi", "At the cinema today"), null, h("div.g", null, l.map(e => { const t = (e.times || []).join(" · "); return h("a", { href: indirizzo(e) }, copertina({ ...e, title: nomeFilm(e) }), h("div.i", null, t ? h("div.q", null, T("Ore ", "") + t) : null, h("h3", null, nomeFilm(e)), h("div.p", null, locale(e)))); }))) : null;
  }
  function evidenza() {
    const l = A.inEvidenza().slice(0, 4);
    return l.length ? h("section.s.w.ev2" + (l.length === 1 ? ".una" : ""), { "aria-label": T("In evidenza", "Featured") }, l.map(e => h("a", { href: indirizzo(e), onclick: () => conta("clic/evidenza/" + codice(e)) }, copertina(e),
      h("div", null, h("span.et", null, marchio(e)), h("h2", null, e.title), h("p", null, maiuscola(data(giornoDi(e))) + (ora(e) ? T(", ore ", ", ") + ora(e) : "")), h("p", null, locale(e)))))) : null;
  }
  const marchio = e => (e.pagata ? T("Sponsorizzata", "Sponsored") : T("Consigliata da Kairos", "Recommended by Kairos"));
  // Senza rete, prima del giro delle 12, o se il programma non è di oggi: si dice.
  function stato() {
    const d = A.state.data;
    const x = navigator.onLine === false ? T("Sei senza connessione: vedi l'ultimo programma salvato.", "You're offline: this is the last saved programme.")
      : A.morningWait() ? T("Il programma di oggi si aggiorna alle 12.", "Today's programme is updated at 12.")
      : d.date !== oggi() ? T("Il programma di oggi non è ancora arrivato. Ultimo aggiornamento: ", "Today's programme hasn't arrived yet. Last update: ") + data(d.date) + "." : "";
    return x ? h("p.w.st2", { role: "status" }, x) : null;
  }
  const onde = () => {
    let p = "";
    for (let k = 0; k < 11; k++) {
      let q = "";
      for (let x = 0; x <= 1440; x += 20) q += (x ? "L" : "M") + x + " " + (234 + k * 36.6 + Math.sin(x / 210 + k * .32) * 24 + Math.sin(x / 97 + k * .2) * 7).toFixed(1);
      p += '<path d="' + q + '" stroke-width="' + (1.2 + k * .33) + '" stroke-opacity="' + (.18 + k * .05) + '"/>';
    }
    return svg('<svg class="on" viewBox="0 0 1440 650" preserveAspectRatio="none" fill="none" stroke="#0A0A0A" aria-hidden="true">' + p + "</svg>");
  };

  // ---- Pagine ----
  const viste = {
    oggi() {
      const g = oggi(), o = senzaFilm(serateOggi()), dopo = senzaFilm(A.monthItems()), n = o.length;
      const foto = primaLeFoto(o).filter(vera).concat(dopo.filter(vera)).slice(0, 2);
      const prossimi = perGiorno(dopo), domani = prossimi[0];
      // Il giorno più ricco tra i prossimi (Capodanno, un festival…): si segnala anche se è lontano.
      const ricco = prossimi.slice(1).sort((a, b) => b[1].length - a[1].length)[0], l = o.filter(passa);
      const perTe = A.PerTe && A.PerTe.scelte ? A.PerTe.scelte(A.visibleEvents()) : [];
      if (A.ComEra) A.ComEra.render(); // la domanda «Com'era?» è un pezzo dell'app: qui cambia solo posto
      const comera = document.getElementById("comera");
      return [testata("su", "oggi"),
        h("div.h1.sf", null, onde(), h("div.w", null, h("h1.n", null, T("Si esce?", "You in?")),
          h("p", null, n ? maiuscola(data(g)) + ": " + nSerate(n) + T(" a Olbia e dintorni. Scegli e vai.", " in and around Olbia. Pick one and go.") : T("Oggi non ci sono eventi annunciati. Guarda i prossimi giorni.", "No events announced for today. Have a look at the next few days.")),
          n ? bottone(T("Guarda gli eventi di oggi", "See today's events"), () => $("#lista").scrollIntoView({ behavior: "smooth" })) : h("a.bt", { href: "./#mese" }, T("Guarda i prossimi giorni", "See the next few days")))),
        h("div.h1b.w", { "aria-hidden": "true" }, foto.map((e, i) => h("a." + "yx"[i], { href: indirizzo(e), tabindex: "-1" }, h("img", { src: immagine(e.image), alt: "", onerror: ev => ev.target.parentNode.remove() })))),
        stato(), comera && !comera.hidden ? h("div.w.ce2", null, comera) : null, evidenza(),
        n ? h("section.s.w", { id: "lista" }, h("div.sh", null, h("h2", null, nomeGiorno(g)), condividiGiorno(g)), filtri(o), l.length ? elenco(l) : nienteFiltro()) : null,
        perTe.length ? sezione(T("Per te", "For you"), null, h("div.g", null, perTe.map(x => { const c = carta(x.e, true); c.lastChild.append(h("div.pq", null, x.perche)); return c; })), h("p.nt", null, T("Dai voti che hai dato agli eventi. Restano su questo computer.", "Based on how you rated your nights. It stays on this computer."))) : null,
        domani ? sezione(nomeGiorno(domani[0]), h("a.lk", { href: "./#mese" }, T("Tutto il mese", "Full month")), elenco(domani[1])) : null,
        cinema(),
        ricco && ricco[1].length > 2 ? sezione(ricco[0].slice(5) === "12-31" ? T("Capodanno vicino a\u00a0te", "New Year's Eve near you") : maiuscola(data(ricco[0])), h("a.lk", { href: ricco[0].slice(5) === "12-31" ? guida("capodanno-olbia") : "./?giorno=" + ricco[0] }, T("Vedi tutto", "See all")), griglia(primaLeFoto(ricco[1]).slice(0, 8))) : null];
    },
    weekend() {
      const w = new Date(oggi() + "T12:00:00Z").getUTCDay(), l = senzaFilm((w === 5 || w === 6 ? serateOggi() : []).concat(A.weekendItems())), v = l.filter(passa);
      return [testata("su.sw", "weekend"), titolone(A.wkNext() ? T("Il prossimo weekend", "Next weekend") : "Weekend", l.length ? nSerate(l.length) + T(" a Olbia e dintorni", " in and around Olbia") : "", filtri(l)), stato(),
        !l.length ? vuoto(T("Per il weekend non c'è ancora niente. Il programma si aggiorna ogni giorno alle 12 e alle 19.", "Nothing announced for the weekend yet. The programme is updated every day at 12 and 19."))
          : v.length ? perGiorno(v).map(([g, x]) => sezione(nomeGiorno(g), condividiGiorno(g), elenco(x))) : nienteFiltro()];
    },
    mese() {
      const l = senzaFilm(serateOggi().concat(A.monthItems())), v = l.filter(passa);
      return [testata("su.sm", "mese"), titolone(T("Il mese", "This month"), l.length && nSerate(l.length) + T(" da oggi, giorno per giorno", " from today, day by day"), filtri(l)), stato(),
        v.length ? perGiorno(v).map(([g, x]) => giorno(g, x)) : l.length ? nienteFiltro() : vuoto(T("Non ci sono ancora eventi annunciati.", "No events announced yet."))];
    },
    mie() {
      const m = A.Barra ? A.Barra.mie() : { prog: [], salvate: [] };
      return [testata("su.sf", "mie"), titolone(T("I miei eventi", "My events")),
        m.prog.length ? sezione(T("In programma", "Planned"), null, m.prog.map(v => h("div.r.pg", null, h("h3", null, v.x ? h("a", { href: indirizzo(v.x.e) }, v.nome) : v.nome || T("Il tuo evento", "Your event")), h("span.p", null, maiuscola(data(v.g))), h("span.z", null, v.link.map(l => h("a.lk", { href: l.u }, l.t)))))) : null,
        m.salvate.length ? sezione(T("Salvate", "Saved"), null, griglia(m.salvate.map(x => x.e), true)) : null,
        !m.prog.length && !m.salvate.length ? vuoto(T("Non hai ancora salvato eventi. Apri un evento e premi Salva: lo ritrovi qui. Trovi qui anche le prenotazioni e i «Ci andiamo?» fatti da questo computer.", "Nothing saved yet. Open an event and press Save: you'll find it here, with the bookings and invites made from this computer.")) : null];
    },
    cerca() {
      const campo = h("input.ce", { id: "ce", type: "search", autocomplete: "off", value: cercato, "aria-label": T("Cerca", "Search"), placeholder: T("Evento, locale, musica o giorno", "Event, venue, music or day"), oninput: ev => { cercato = ev.target.value; esito(); } });
      setTimeout(() => { esito(); if (!campo.isConnected) return; campo.focus(); campo.setSelectionRange(cercato.length, cercato.length); }, 0);
      return [testata("su.sf", "cerca"), h("div.w.ti", null, h("h1.n", null, T("Cerca", "Search")), campo), h("section.s.w.tro", { id: "tro", "aria-live": "polite" })];
    }
  };
  let cercato = "";
  function esito() {
    const box = $("#tro");
    if (!box) return;
    const scrivi = x => { cercato = x; $("#ce").value = x; $("#ce").focus(); esito(); };
    if (!cercato.trim() || !A.Barra) {
      const n = {};
      senzaFilm(tutte()).forEach(e => { const l = locale(e); if (l && !/^(olbia)$/i.test(l)) n[l] = (n[l] || 0) + 1; });
      const nomi = Object.keys(n).sort((a, b) => n[b] - n[a] || a.localeCompare(b)).slice(0, 18);
      box.replaceChildren(h("h2", null, T("Gli eventi di questi giorni", "Events in the coming days")), h("div.nl", null, nomi.map(x => h("button", { type: "button", onclick: () => scrivi(x) }, h("b", null, x), h("span", null, nSerate(n[x]))))));
      return;
    }
    const r = A.Barra.cerca(cercato), l = r.serate.map(x => ({ ...x.e, day: x.g }));
    box.replaceChildren(...(l.length ? [h("p.nt", null, r.circa ? T("Forse cercavi:", "Did you mean:") : nSerate(l.length)), ...l.map(e => riga(e, true))]
      : [h("p.vu", null, T("Nessun evento trovato. Prova con il nome di un locale, un genere o un giorno.", "No events found. Try a venue, a music genre or a day."))]));
  }

  function paginaSerata(e) {
    const g = giornoDi(e), qui = g === oggi(), cine = film(e), slug = A.storySlug(e), finta = e.kind === "demo";
    const S = A.Salvate, P = window.KairosPrenota, G = window.KairosGruppi;
    const spett = cine ? gruppiFilm(A.visibleEvents().filter(film)).find(x => A.normKey(x.title) === A.normKey(e.title)) || e : e;
    const nome = cine ? nomeFilm(e) : e.title, foto = copertina(e, true);
    if (foto.classList.contains("foto")) foto.addEventListener("click", () => { if (foto.classList.contains("foto") && window.KairosPannello) window.KairosPannello.posterFull(immagine(e.image), e.title); });
    // I tasti sono del sito, quello che fanno è dell'app: stesso modulo di prenotazione, stesso «Ci andiamo?».
    const pren = !cine && P ? P.bottone(e, g) : null, gru = !cine && G ? G.bottone(e, g, slug, null) : null, gruB = gru && $("button", gru);
    const promemoria = h("div.ev-rem", { hidden: true, "aria-live": "polite" });
    const salva = S && !cine && !finta ? bottone(S.isSaved(e) ? T("Salvata", "Saved") : T("Salva", "Save"), ev => {
      const on = S.toggleSaved(e), b = ev.currentTarget;
      b.textContent = on ? T("Salvata", "Saved") : T("Salva", "Save"); b.setAttribute("aria-pressed", String(on));
      conta("clic/salva/" + (on ? "si/" : "no/") + A.slugify(e.title));
      S.promemoriaDopoCuore(e, on, promemoria);
    }, "lk") : null;
    if (salva) salva.setAttribute("aria-pressed", String(S.isSaved(e)));
    const link = A.safeUrl(e.url), mappe = A.mapsUrl(e.where), testo = window.KairosPannello ? window.KairosPannello.cleanDesc(e.desc) : "", vestito = !cine && window.KairosPannello && window.KairosPannello.dress ? window.KairosPannello.dress(e) : "";
    const share = e.share ? SITE + A.shareLang(e.share) : slug ? SITE + "?evento=" + slug : SITE;
    const mappa = h("div.ma");
    if (!cine) A.modMappe().then(mm => {
      const x = mm.mappaDi(e);
      if (!x) return;
      const m = x.m, a = h("a", { href: "https://www.google.com/maps/dir/?api=1&destination=" + m.lat + "," + m.lon, target: "_blank", rel: "noopener", "aria-label": T("Come arrivare: ", "Directions: ") + m.nome, onclick: () => conta("clic/mappa-img/" + x.slug) },
        h("img", { src: "mappe/" + encodeURIComponent(m.file), alt: "", width: 800, height: 500, loading: "lazy", onerror: () => mappa.remove() }));
      mappa.append(a, h("small", null, "© ", h("a", { href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener" }, "OpenStreetMap")));
    }).catch(() => {});
    const altre = primaLeFoto(senzaFilm(qui ? serateOggi() : A.monthItems().filter(x => x.day === g)).filter(x => codice(x) !== codice(e) && x.kind !== "demo")).slice(0, 4);
    const orari = cine ? h("div.or", null, (spett.times || []).map(o => { const u = A.safeUrl((spett.tix && spett.tix[o]) || e.url); return u ? h("a", { href: u, target: "_blank", rel: "noopener", onclick: () => A.trackClick(e) }, o) : h("span", null, o); })) : null;
    const riga2 = (t, ...x) => h("div", null, h("dt", null, t), h("dd", null, x));
    const dett = [etichetta(e), e.pasto ? A.pastoLabel(e) : ""].filter(Boolean).join(" · ");
    const chi = gru && G.persone ? G.persone(slug) : null;
    return [testata("su.sf", qui ? "oggi" : "mese"),
      h("nav.w.br", { "aria-label": T("Sei qui", "You are here") }, h("a", { href: qui ? "./" : "./#mese" }, qui ? T("Oggi", "Today") : T("Mese", "Month")), " / ", nome),
      h("div.w.e", null, h("div.lo1", null, foto),
        h("div", null, h("span.et", null, [e.featured ? marchio(e) : "", dett].filter(Boolean).join(" · ")), h("h1.n", null, nome),
          h("dl", null, riga2(T("Quando", "When"), maiuscola(data(g)) + (!cine && (e.times || []).length && !e.all_day ? T(", ore ", ", ") + e.times.join(", ") : ""), A.isLive(e) ? h("small.vi", null, T("In corso adesso", "On now")) : null),
            e.where ? riga2(T("Dove", "Where"), locale(e), via(e) ? h("small", null, via(e)) : null) : null,
            vestito ? riga2("Dress code", vestito) : null,
            cine ? riga2(T("Spettacoli", "Showings"), orari, h("small", null, T("Tocca un orario per il biglietto", "Pick a time to get your ticket"))) : null),
          h("div.az", null, pren ? bottone(T("Prenota", "Book"), () => pren.click()) : null, gruB ? bottone(T("Ci andiamo?", "Shall we go?"), () => gruB.click(), pren ? "bt.due2" : "bt") : null),
          h("div.az.az2", null, mappe ? h("a.lk", { href: mappe, target: "_blank", rel: "noopener", onclick: () => conta("clic/mappa/" + A.slugify(e.where)) }, T("Come arrivarci", "Get directions")) : null,
            finta || !e.start ? null : bottone(T("Aggiungi al calendario", "Add to calendar"), () => A.addToCalendar(e), "lk"), salva,
            finta ? null : bottone(T("Condividi", "Share"), () => { conta("clic/condividi/" + A.slugify(e.title)); condividi(T("Condividi", "Share"), share, bottone(T("Immagine per le storie", "Image for stories"), ev => { ev.target.closest("dialog").close(); A.openStory(e); }, "lk")); }, "lk")),
          promemoria, chi, testo ? (lingua === "en" && !e.desc_en ? h("details.te", null, h("summary", null, T("", "Original text in Italian")), h("p", null, testo)) : h("p.te", null, lingua === "en" ? e.desc_en : testo)) : null,
          mappa,
          h("p.fo2", null, link && !cine ? h("a", { href: link, target: "_blank", rel: "noopener", onclick: () => A.trackClick(e) }, /instagram\.com/.test(link) ? T("Vedi il post su Instagram", "See the post on Instagram") : T("Vedi la fonte", "See the source")) : null,
            window.KairosSegnala && !finta ? bottone(T("Segnala un errore", "Report a mistake"), () => window.KairosSegnala.apri(e), "ap") : null,
            vera(e) ? h("a", { href: "mailto:info@kairosolbia.it?subject=" + encodeURIComponent(T("Rimozione locandina: ", "Poster removal: ") + e.title) }, T("La locandina è tua? Scrivici", "Is this your poster? Write to us")) : null))),
      altre.length ? sezione(qui ? T("Altri eventi di oggi", "More events today") : T("Altri eventi di ", "More on ") + data(g), h("a.lk", { href: qui ? "./" : "./?giorno=" + g }, T("Vedi tutti", "See all")), griglia(altre)) : null];
  }

  // ---- Navigazione della pagina principale ----
  let ultima = null, mira = "";
  function rotta() {
    const q = new URLSearchParams(location.search), hash = location.hash.slice(1);
    const ev = (q.get("evento") || "").replace(/[^\w%-]/g, ""), g = q.get("giorno") || "";
    if (viste[hash]) return { vista: hash };
    if (ev) return { evento: ev };
    if (/^\d{4}-\d\d-\d\d$/.test(g)) return { vista: "mese", giorno: g };
    return { vista: "oggi", scaduta: q.get("scaduto") === "1" };
  }
  function disegna(fuoco) {
    lingua = leggiLingua();
    document.documentElement.lang = lingua;
    const radice = $("#sito");
    if (PAGINA !== "index") {
      const P = pagine[PAGINA], pezzi = P().flat(3).filter(Boolean);
      if (P.dentro) $("#sito-fondo").replaceChildren(...pezzi.splice(1));
      radice.replaceChildren(...pezzi);
      Avvio.pronto();
      return;
    }
    const r = rotta(), chiave = location.search + location.hash, nuova = chiave !== ultima, y = window.pageYOffset;
    if (nuova && ultima !== null) filtro = {};
    let corpo, titolo = "";
    if (!A.state.data) corpo = [testata("su.sf", ""), A.state.guasto ? vuoto(T("Gli eventi non si caricano. Controlla la connessione. ", "The events didn't load. Check your connection. "), bottone(T("Riprova", "Try again"), () => { A.state.guasto = false; disegna(); A.load(); }, "lk")) : vuoto(T("Carico gli eventi…", "Loading events…"))];
    else if (r.evento) {
      const e = tutte().find(x => codice(x) === r.evento) || (A.state.data.date === oggi() ? [].concat(A.state.data.events).find(x => codice(x) === r.evento) : null); // finita, ma di oggi
      titolo = e ? e.title : "";
      corpo = e ? paginaSerata(e) : A.state.complete ? andata() : [testata("su.sf", ""), vuoto(T("Carico l'evento…", "Loading the event…"))];
    } else if (r.scaduta) corpo = andata();
    else { corpo = viste[r.vista](); titolo = { weekend: "Weekend", mese: T("Il mese", "This month"), mappa: T("Mappa", "Map"), mie: T("I miei eventi", "My events"), cerca: T("Cerca", "Search") }[r.vista] || ""; }
    const scrive = r.vista === "cerca" && !nuova && $("#ce") && document.activeElement === $("#ce"), aperte = [...radice.children].filter(x => x.matches("dialog[open], .av"));
    if (scrive) esito(); // mentre si scrive la pagina non si ridisegna
    else {
      radice.replaceChildren(...corpo.flat(3).filter(Boolean), ...piede().filter(Boolean), ...(nuova ? [] : aperte));
      if (nuova && ultima !== null) aperte.forEach(d => { if (d.close) d.close(); });
    }
    document.title = titolo ? titolo + " · Kairos" : T("Eventi e serate a Olbia oggi · Kairos", "Things to do in Olbia tonight · Kairos");
    ultima = chiave;
    if (!nuova && window.pageYOffset !== y) window.scrollTo(0, y);
    if (typeof fuoco === "string") { const f = $(fuoco === "tipo" ? ".fi button.on" : '.fi select[data-k="' + fuoco + '"]'); if (f) f.focus({ preventScroll: true }); }
    // ?giorno=…: ci si porta appena quel giorno è nella pagina (il mese può arrivare dopo oggi).
    if (nuova) mira = r.giorno || "";
    const meta = mira && document.getElementById("g-" + mira);
    if (meta) { setTimeout(() => meta.scrollIntoView(), 0); if (A.state.complete) mira = ""; }
    Avvio.pronto();
  }
  function andata() {
    const l = primaLeFoto(senzaFilm(A.visibleEvents())).slice(0, 8);
    return [testata("su.sf", ""), titolone(T("Questo evento è passato", "This event is over"), T("O non è più in programma. Guarda cosa c'è adesso.", "Or it's no longer scheduled. See what's on now.")), l.length ? sezione(nomeGiorno(oggi()), h("a.lk", { href: "./" }, T("Vedi tutto", "See all")), griglia(l)) : cinema()];
  }
  // I link tra le pagine del programma non ricaricano: cambia l'indirizzo e si ridisegna.
  function vai(url) {
    try { history.replaceState({ ...(history.state || {}), y: window.pageYOffset }, ""); history.pushState({}, "", url); } catch (err) { location.href = url; return; }
    disegna();
    if (!rotta().giorno) window.scrollTo(0, 0);
    const t = $("#sito h1");
    if (t && rotta().vista !== "cerca") { t.tabIndex = -1; t.focus({ preventScroll: true }); }
    conta("sito/" + (rotta().evento ? "serata" : rotta().vista));
  }
  document.addEventListener("click", ev => {
    if (PAGINA !== "index" || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    const a = ev.target.closest && ev.target.closest("#sito a[href^='./']");
    if (!a) return;
    ev.preventDefault();
    vai(a.getAttribute("href"));
  });

  function parti() {
    A = window.KairosApp || null;
    if (PAGINA === "index" ? !A : !pagine[PAGINA]) { Avvio.rotto(); return; }
    const radice = h("div.kz", { id: "sito" });
    // Le pagine «dentro» (prenotazione, invito, risposta) restano al loro posto: sopra la testata, sotto il fondo.
    if (pagine[PAGINA] && pagine[PAGINA].dentro) { document.documentElement.classList.add("sito-dentro"); document.body.prepend(radice); document.body.append(h("div.kz", { id: "sito-fondo" })); }
    else document.body.append(radice);
    if (PAGINA === "index") {
      try { history.scrollRestoration = "manual"; } catch (err) {}
      document.addEventListener("kairos-serate", () => disegna());
      document.addEventListener("kairos-non-carica", () => disegna());
      window.addEventListener("popstate", ev => { disegna(); const y = (ev.state && ev.state.y) || 0; if (!rotta().giorno) window.scrollTo(0, y); });
    }
    try { disegna(); } catch (err) { Avvio.rotto(); throw err; }
  }
  window.KairosSito = {
    viste, indirizzo, prossime, paginaSerata, h, svg, T, $, LOGO, GUIDE, guida, pagine, testata, piede, sezione, bottone, vuoto, titolone, finestra, copia, avviso, avviso, conta, data, maiuscola, copertina, carta, righeGiorno, griglia, nSerate, disegna, parti,
    lingua: () => lingua
  };
})();
