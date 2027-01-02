/* Kairos · sito-pagine.js (26/12): le altre pagine del sito per computer. Va insieme a sito.js.
   - Per i locali (con il modulo per la serata), Diventa Founder, Kairos sul telefono.
   - Le guide e le zone, Privacy e Note legali: testi ed elenco sono quelli scritti nella pagina.
   - Prenotazione, «Ci andiamo?» e risposta del locale: la pagina di sempre, dentro testata e fondo del sito.
   I testi di serate e moduli si scrivono solo come testo (funzione h di sito.js). */
(function () {
  "use strict";
  const K = window.KairosSito;
  if (!K) return;
  const { h, T, $, pagine, testata, piede, sezione, bottone, vuoto, titolone, copertina, maiuscola, data } = K;
  const MAIL = "info@kairosolbia.it";
  const posta = (oggetto, testo) => h("a.ml", { href: "mailto:" + MAIL + "?subject=" + encodeURIComponent("Kairos - " + oggetto) }, testo || MAIL);
  const eroe = (cls, titolo, testo, ...x) => [testata("su", location.pathname.endsWith("locali.html") ? "locali" : ""), h("section.er." + cls, null, h("div.w", null, h("h1.n", null, titolo), h("p", null, testo), x))];
  const passi = (l, cls) => h("ol.pa" + (cls ? "." + cls : ""), null, l.map(([t, p]) => h("li", null, h("h3", null, t), h("p", null, p))));

  // ---- Per i locali ----
  const bozza = {};
  function anteprima() {
    const e = { title: bozza.evento || T("Il tuo evento", "Your event"), section: "night" };
    const c = copertina(e);
    if (bozza.foto) { c.classList.add("foto"); c.append(h("img", { src: bozza.foto, alt: T("La tua immagine", "Your image") })); }
    return h("div.g.uno", null, h("div", null, c, h("div.i", null,
      h("div.q", null, (bozza.data ? maiuscola(data(bozza.data)) : T("Il giorno", "The day")) + (bozza.ora ? T(", ore ", ", ") + bozza.ora : "")),
      h("h3", null, e.title), h("div.p", null, [bozza.locale || T("Il tuo locale", "Your venue"), bozza.citta].filter(Boolean).join(", ")))));
  }
  // manda.js: l'evento arriva nella pagina admin di Kairos. Se manca, il modulo prepara la mail.
  const TIPI = () => (window.KairosManda ? window.KairosManda.tipi() : []);
  function testoMail() {
    return [[T("Locale o organizzatore", "Venue or organiser"), bozza.locale], [T("Via", "Street"), bozza.via], [T("Città", "Town"), bozza.citta], [T("Punto sulla mappa", "Map pin"), bozza.punto && window.KairosTrova ? window.KairosTrova.link(bozza.punto) : ""], [T("Evento", "Event"), bozza.evento], [T("Data", "Date"), bozza.data && data(bozza.data) + " " + bozza.data.slice(0, 4)],
      [T("Orario", "Time"), bozza.ora], [T("Tipo di evento", "Event type"), bozza.nomi ? bozza.nomi[0] : (TIPI().find(x => x[0] === bozza.categoria) || [])[1]], [bozza.nomi ? bozza.nomi[1] : T("Genere", "Genre"), bozza.nomi ? bozza.nomi[2] : bozza.genere && window.KairosGeneri ? window.KairosGeneri.etichetta(bozza.genere, T("it", "en")) : ""], ["Dress code", bozza.dress], [T("Immagine", "Image"), bozza.nomeFoto]].filter(x => (x[1] || "").trim()).map(x => x.join(": ")).join("\n");
  }
  pagine.locali = function () {
    const campo = (k, nome, attr) => h("label", null, nome, h("input", { ...attr, name: k, value: bozza[k] || "", oninput: ev => { bozza[k] = ev.target.value; $("#an .uno").replaceWith(anteprima()); }, onchange: () => { if (mappa && (k === "via" || k === "citta")) mappa.cerca(); if (k === "ora") tipoDallOra(); } }));
    // Il tipo si mette da solo con l'orario, finché chi scrive non ne sceglie uno.
    function tipoDallOra() {
      if (!Manda || Tipi || bozza.tipoScelto) return;
      const t = Manda.tipoDaOra(bozza.ora); if (!t) return;
      bozza.categoria = modulo.elements.categoria.value = t;
    }
    // tipi.js: prima il tipo (musica, sport, all'aperto…), poi la voce. Il momento della giornata lo dice l'orario.
    const Tipi = window.KairosManda && window.KairosTipi ? window.KairosTipi.crea(bozza, K.lingua(), window.KairosManda.generi()) : null;
    const mappa = window.KairosTrova ? window.KairosTrova.campo(bozza) : null; // trova.js: la via sulla mappa
    const errore = h("p.er2", { role: "alert" });
    // L'immagine si controlla e si vede qui: parte solo con «Manda l'evento».
    function campoFoto() {
      const dice = h("span.dc", { role: "status" }), nome = h("span.nf"), letta = h("p.nt.letta", { role: "status" }), legge = h("button.bt", { type: "button", hidden: true, onclick: () => leggi() }, T("Leggi la locandina e riempi i campi", "Read the poster and fill in the form")), via = h("button.lk", { type: "button", hidden: true, onclick: () => togli("") }, T("Togli", "Remove"));
      const file = h("input", { type: "file", name: "foto", accept: "image/jpeg,image/png,image/webp", "aria-describedby": "foto-regole", onchange: () => scegli(file.files[0]) });
      const aggiorna = () => { nome.textContent = bozza.nomeFoto || T("Scegli un'immagine o trascinala qui", "Choose an image or drop it here"); via.hidden = !bozza.foto; legge.hidden = !Manda || !bozza.file; $("#an .uno") && $("#an .uno").replaceWith(anteprima()); };
      function togli(perche) {
        if (bozza.foto) URL.revokeObjectURL(bozza.foto);
        delete bozza.foto; delete bozza.nomeFoto; delete bozza.file; perm.hidden = true; perm.querySelector("input").checked = false; file.value = ""; dice.textContent = perche; letta.textContent = ""; aggiorna();
      }
      function scegli(f) {
        if (!f) return;
        if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { togli(T("Questo file non va bene. Usa JPG, PNG o WebP.", "This file won't work. Use JPG, PNG or WebP.")); return; }
        if (f.size > 5 * 1024 * 1024) { togli(T("L'immagine pesa più di 5 MB. Scegline una più leggera.", "The image is over 5 MB. Choose a lighter one.")); return; }
        const u = URL.createObjectURL(f), prova = new Image();
        prova.onerror = () => { URL.revokeObjectURL(u); togli(T("Questa immagine non si apre. Provane un'altra.", "This image won't open. Try another one.")); };
        prova.onload = () => {
          if (prova.naturalWidth < 1080) { URL.revokeObjectURL(u); togli(T("L'immagine è larga ", "The image is ") + prova.naturalWidth + T(" pixel: ne servono almeno 1080.", " pixels wide: it needs at least 1080.")); return; }
          togli(""); bozza.foto = u; bozza.nomeFoto = f.name; bozza.file = f; perm.hidden = !Manda; aggiorna();
          if (Manda && Manda.entrato()) leggi();
        };
        prova.src = u;
      }
      // Quello che c'è già scritto resta: la lettura riempie solo i campi vuoti.
      function leggi() {
        const mio = bozza.file;
        Manda.leggi(mio, (letti, testo) => {
          const quanti = Object.keys(letti).length;
          if (bozza.file !== mio) return;
          const f = file.form.elements;
          if (Tipi) { Tipi.letto(letti); delete letti.genere; delete letti.categoria; }
          Object.keys(letti).forEach(k => { if (!(bozza[k] || "").trim() && f[k]) { bozza[k] = f[k].value = letti[k]; if (k === "categoria") bozza.tipoScelto = "1"; if (k === "dress") f[k].dispatchEvent(new Event("input")); } });
          tipoDallOra();
          letta.textContent = testo; legge.hidden = quanti > 0; $("#an .uno").replaceWith(anteprima());
          if (mappa && bozza.via && bozza.citta && !bozza.punto) mappa.cerca();
          const v = ["evento", "locale", "via", "citta", "data", "ora", Tipi ? "cosa" : "categoria"].find(k => !(bozza[k] || "").trim()); (v ? f[v] : f.evento).focus();
        });
      }
      nome.textContent = bozza.nomeFoto || T("Scegli un'immagine o trascinala qui", "Choose an image or drop it here"); via.hidden = !bozza.foto; legge.hidden = !Manda || !bozza.file;
      return h("div.cf", null, h("label", null, Manda ? T("Parti dalla locandina: la leggiamo e riempiamo i campi", "Start with your poster: we read it and fill in the form") : T("Metti la tua immagine", "Add your image"), h("span.ff", null, nome, file)),
        h("p.nt", { id: "foto-regole" }, T("JPG, PNG o WebP, fino a 5 MB, larga almeno 1080 pixel. Meglio verticale, 1080 × 1350: se è diversa la ritagliamo.", "JPG, PNG or WebP, up to 5 MB, at least 1080 pixels wide. Portrait works best, 1080 × 1350: other shapes are cropped.")), dice, h("div.az", null, legge, via), letta, perm);
    }
    const Manda = window.KairosManda || null, perm = h("label.pm", { hidden: !Manda || !bozza.file }, h("input", { type: "checkbox", name: "permesso" }), h("span", null, T("La locandina è mia, o ho il permesso di usarla su Kairos.", "The poster is mine, or I have permission to use it on Kairos.")));
    const oggi = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date(Date.now() - 5 * 36e5)), limite = Manda && new Date(Date.parse(oggi) + Manda.giorni * 864e5).toISOString().slice(0, 10);
    function mail(perche) {
      const testo = testoMail(), area = h("textarea", { rows: 6, readonly: true, "aria-label": T("Testo della mail", "Email text") }, testo);
      K.finestra(T("La mail è pronta", "Your email is ready"), perche && h("p", null, perche), h("p", null, T("Mandala a ", "Send it to "), h("b", null, MAIL), bozza.nomeFoto ? [T(" e allega ", " and attach "), h("b", null, bozza.nomeFoto), T(": l'immagine non parte da sola.", ": the image isn't added automatically.")] : T(" con la locandina allegata, se ce l'hai.", " with the poster attached, if you have one.")), area,
        h("div.az", null, h("a.bt", { href: "mailto:" + MAIL + "?subject=" + encodeURIComponent("Kairos - " + bozza.evento) + "&body=" + encodeURIComponent(testo) }, T("Apri la posta", "Open email")), bottone(T("Copia il testo", "Copy the text"), () => K.copia(testo, area), "lk")));
    }
    const tipo = Manda && h("label", null, T("Tipo di evento", "Event type"), h("select", { name: "categoria", onchange: ev => { bozza.categoria = ev.target.value; bozza.tipoScelto = ev.target.value && "1"; } }, h("option", { value: "" }, T("Scegli", "Choose")), Manda.tipi().map(([k, n]) => h("option", { value: k, selected: bozza.categoria === k }, n))));
    const generi = Manda ? Manda.generi() : [];
    const genere = generi.length ? h("label", null, T("Genere", "Genre"), h("select", { name: "genere", onchange: ev => { bozza.genere = ev.target.value; } }, h("option", { value: "" }, T("Nessuno", "None")), generi.map(([fam, l]) => h("optgroup", { label: fam }, l.map(([k, n]) => h("option", { value: k, selected: bozza.genere === k }, n)))))) : null;
    const modulo = h("form.fo", { novalidate: true, onsubmit: ev => {
      ev.preventDefault();
      const f = ev.target.elements, vuoto = ["locale", "evento", "via", "citta", "data"].concat(Manda ? ["ora", Tipi ? "cosa" : "categoria"] : []).find(k => !(bozza[k] || "").trim());
      const no = (k, testo) => { errore.textContent = testo; f[k].focus(); };
      errore.textContent = "";
      if (vuoto) return no(vuoto, Manda ? T("Scrivi il locale, il nome dell'evento, la via, la città, la data, l'orario e il tipo.", "Add the venue, the event name, the street, the town, the date, the time and the type.") : T("Scrivi il locale, il nome dell'evento, la via, la città e la data.", "Add the venue, the event name, the street, the town and the date."));
      if (!Manda) { K.conta("clic/locali/prepara-mail"); return mail(); }
      if (bozza.evento.trim().length < 2) return no("evento", T("Scrivi il nome dell'evento.", "Add the event name."));
      if (bozza.via.trim().length < 3) return no("via", T("Scrivi via e numero.", "Add the street and number."));
      if (bozza.data < oggi) return no("data", T("Questo giorno è passato.", "This day has passed."));
      if (bozza.data > limite) return no("data", T("Si può mandare fino a due mesi prima.", "You can send it up to two months ahead."));
      if (Tipi && Tipi.manca()) return no("voceMano", T("Scrivi che cos'è, oppure scegli una voce.", "Type what it is, or choose an option."));
      if (bozza.file && !f.permesso.checked) return no("permesso", T("Serve la conferma sulla locandina, oppure toglila.", "Confirm the poster is yours, or remove it."));
      const tp = Tipi ? Tipi.manda() : { genere: bozza.genere };
      if (Tipi) { bozza.nomi = Tipi.nomi(); bozza.categoria = Tipi.categoria(Manda.tipoDaOra(bozza.ora)); }
      K.conta("clic/locali/manda-evento");
      const puliti = k => bozza[k].replace(/\s+/g, " ").trim();
      Manda.manda({ titolo: puliti("evento"), giorno: bozza.data, ora: bozza.ora, dove: puliti("locale") + ", " + puliti("citta"), via: puliti("via"), categoria: bozza.categoria, cosa: tp.cosa, voce: tp.voce, genere: tp.genere, dress: (bozza.dress || "").trim(), file: bozza.file, punto: bozza.punto },
        () => mail(T("Adesso l'invio non funziona. I tuoi dati sono qui sotto.", "Sending isn't working right now. Your details are below.")),
        () => { if (bozza.foto) URL.revokeObjectURL(bozza.foto); Object.keys(bozza).forEach(k => delete bozza[k]); K.disegna(); $("#manda").scrollIntoView(); });
    } }, Manda ? campoFoto() : null, campo("locale", T("Locale o organizzatore", "Venue or organiser"), { autocomplete: "organization", maxlength: 80 }), campo("evento", T("Nome dell'evento", "Event name"), { maxlength: 80 }),
      h("div.co", null, campo("via", T("Via e numero", "Street and number"), { autocomplete: "street-address", maxlength: 120 }), campo("citta", T("Città", "Town"), { autocomplete: "address-level2", maxlength: 60 })), mappa ? mappa.nodo : null,
      h("div.co", null, campo("data", T("Data", "Date"), { type: "date", min: oggi, max: limite }), campo("ora", T("Orario", "Time"), { type: "time" })), Tipi ? h("div.co", null, Tipi.primo, Tipi.secondo) : genere ? h("div.co", null, tipo, genere) : tipo, Manda ? campo("dress", "Dress code", { maxlength: 40, placeholder: T("Scrivi il dress code", "Type the dress code") }) : null, Manda ? null : campoFoto(),
      errore, h("div.az", null, h("button.bt", { type: "submit" }, Manda ? T("Manda l'evento", "Send your event") : T("Prepara la mail", "Prepare the email"))), h("p.nt", null, Manda ? T("Kairos lo controlla prima di pubblicarlo.", "Kairos checks it before publishing.") : T("Si apre la tua posta con tutto già scritto. Allega l'immagine e invia.", "Your email opens with everything filled in. Attach the image and send.")));
    if (Manda && window.KairosDress) window.KairosDress.collega(modulo.elements.dress, K.lingua()); // dress.js: l'elenco pronto, o si scrive
    return [eroe("sf", T("I tuoi eventi su Kairos", "Your events on Kairos"), T("Chi apre Kairos cerca proprio una cosa: cosa fare oggi. Pubblicare è gratis per tutti.", "People open Kairos for one thing: what to do today. Listing is free for everyone."),
      bottone(T("Pubblica il tuo evento", "List your event"), () => $("#manda").scrollIntoView({ behavior: "smooth" }))),
    h("section.s.w.due", null, h("div", null, h("h2", null, T("Pubblicare è gratis", "Listing is free")), h("p", null, T("Metti tutti i tuoi eventi e ricevi le prenotazioni. Vale per i locali e per chi organizza un evento.", "List all your events and receive bookings. For venues and for anyone organising an event."))),
      h("div", null, h("h2", null, T("Vuoi di più?", "Want more?")), h("ul.pu", null, [T("I tuoi eventi in evidenza, in cima a Kairos", "Your events featured at the top of Kairos"), T("Pagina Numeri: gradimento, giorni e generi migliori", "Numbers page: ratings, best days and genres"), T("Profilo del locale con foto e badge", "Venue profile with photos and badge")].map(x => h("li", null, x)), h("li.no", null, T("Vendita dei biglietti", "Ticket sales"), h("span", null, T("Non ancora disponibile", "Not available yet")))),
        h("p", null, h("b", null, T("Presto disponibile. ", "Coming soon. ")), T("Scrivici e ti mandiamo l'offerta per i locali: ", "Write to us and we'll send you the offer for venues: "), posta("offerta per i locali")))),
    sezione(T("Come funziona", "How it works"), null, passi([[T("Scrivi l'evento", "Describe the event"), T("Nome del locale, evento con l'orario e data, o le date.", "Venue name, event with its time, and the date or dates.")], [T("Aggiungi la locandina", "Add the poster"), T("La leggiamo noi e riempiamo i campi. Tu controlli e vedi subito come appare.", "We read it and fill in the form. You check it and see how it looks right away.")],
      [T("La controlliamo", "We check it"), T("Guardiamo che sia tutto giusto, di solito in giornata.", "We make sure everything is right, usually the same day.")], [T("È su Kairos", "It's on Kairos"), T("Esce con l'aggiornamento dopo. Vedi sempre a che punto è.", "It goes live with the next update. You can always check its status.")]])),
    h("section.s.w", { id: "manda" }, h("div.sh", null, h("h2", null, T("Pubblica il tuo evento", "List your event"))), h("div.mo", null, modulo, h("div", { id: "an" }, h("p.nt", null, T("Così appare su Kairos", "How it looks on Kairos")), anteprima()))),
    h("section.s.w.nt2", null, h("p", null, T("Non promettiamo un numero di clienti. Gli eventi in evidenza hanno la scritta «Sponsorizzata». Quelli scelti da noi hanno «Consigliata da Kairos». Se un evento non è adatto (contenuti non appropriati o fuori dalla zona coperta da Kairos) non lo pubblichiamo e ti spieghiamo il perché.", "We don't promise a number of customers. Featured events are marked “Sponsored”. The ones we pick are marked “Recommended by Kairos”. If an event isn't suitable (inappropriate content or outside the area Kairos covers) we don't list it and we tell you why.")),
      h("p", null, T("Domande? Scrivi a ", "Questions? Write to "), posta("domanda di un locale"), ".")),
    piede(true)];
  };

  // ---- Diventa Founder ----
  pagine.founders = function () {
    const livello = (nome, prezzo, testo, oggetto) => h("div", null, h("h2", null, nome), h("p.cs", null, prezzo, h("small", null, T(" all'anno", " a year"))), h("p", null, testo),
      h("p", null, h("b", null, T("Presto disponibile. ", "Coming soon. ")), T("Scrivici a ", "Write to "), posta(oggetto)));
    return [eroe("sw", T("Diventa Founder", "Become a Founder"), T("Kairos è gratis per tutti. I Founders lo tengono vivo: ogni giorno cerchiamo gli eventi della zona per te, e questo ha un costo.", "Kairos is free for everyone. Founders keep it alive: every day we gather the area's events for you, and that has a cost.")),
      sezione(T("Cosa vuol dire essere Founder", "What being a Founder means"), null, passi([[T("Nato a Olbia", "Born in Olbia"), T("Sostieni un progetto indipendente e senza pubblicità invadente.", "You support an independent project without intrusive ads.")], [T("Il tuo nome", "Your name"), T("Se vuoi, compare nella pagina Grazie ai Founders.", "If you like, it appears on the Thanks to our Founders page.")],
        [T("Prezzo bloccato", "Locked price"), T("Chi entra adesso lo tiene anche quando aumenterà.", "Join now and keep it even when it goes up.")]], "tre")),
      h("section.s.w.due", null, livello("Founder", "25 €", T("Il tuo nome tra i Founders e il prezzo bloccato.", "Your name among the Founders and a locked price."), "Founder founder"),
        livello(T("Founder Sostenitore", "Supporting Founder"), "59 €", T("Nome in cima, 3 eventi in evidenza e 20% di sconto sui pacchetti.", "Name at the top, 3 featured nights and 20% off packages."), "Founder sostenitore")),
      h("section.s.w.nt2", null, h("p", null, T("I Founders sostengono il progetto: non è un abbonamento per vedere gli eventi, che restano gratis per tutti.", "Founders support the project: it is not a subscription to see the events, which stay free for everyone."))), piede()];
  };

  // ---- Kairos sul telefono ----
  pagine.installa = function () {
    return [eroe("sm", T("Kairos sul telefono", "Kairos on your phone"), T("Inquadra il codice con la fotocamera: Kairos si apre sul telefono. Poi la metti sulla schermata Home, come un'app. Gratis, niente da scaricare dagli store.", "Scan the code with your camera and Kairos opens on your phone. Then add it to your Home Screen, like an app. Free, nothing to download from the stores."),
      h("img.qr", { src: "qr.svg", alt: T("Codice QR di Kairos", "Kairos QR code"), width: 210, height: 210 })),
    sezione("iPhone", null, passi([[T("Apri Safari", "Open Safari"), T("Da Instagram o WhatsApp tocca prima «Apri in Safari».", "From Instagram or WhatsApp, tap “Open in Safari” first.")], [T("Tocca Condividi", "Tap Share"), T("È il quadrato con la freccia in su.", "It's the square with the arrow pointing up.")], [T("Aggiungi alla schermata Home", "Add to Home Screen"), T("Scorri il menu per trovarlo.", "Scroll the menu to find it.")], [T("Tocca Aggiungi", "Tap Add"), T("Trovi la K di Kairos tra le tue app.", "You'll find the Kairos K among your apps.")]])),
    sezione("Android", null, passi([[T("Apri Chrome", "Open Chrome"), T("Da Instagram o WhatsApp tocca prima «Apri in Chrome».", "From Instagram or WhatsApp, tap “Open in Chrome” first.")], [T("Tocca i tre puntini", "Tap the three dots"), T("Sono in alto a destra.", "They're at the top right.")], [T("Installa app", "Install app"), T("Oppure «Aggiungi a schermata Home».", "Or “Add to Home screen”.")], [T("Conferma", "Confirm"), T("Trovi la K di Kairos tra le tue app.", "You'll find the Kairos K among your apps.")]])), piede()];
  };

  // ---- Privacy e Note legali: gli stessi testi della pagina, uno per lingua ----
  ["privacy", "note-legali"].forEach(n => {
    pagine[n] = () => [testata("su.sf"), h("article.w.le", { lang: K.lingua() }, [...$('.app article[lang="' + K.lingua() + '"]').cloneNode(true).childNodes]), piede()];
  });

  // ---- Prenotazione, «Ci andiamo?» e risposta del locale: la pagina vive com'è, cambia quello che ha intorno ----
  ["prenotazione", "g", "rispondi"].forEach(n => { pagine[n] = () => [testata("su.sf"), piede(n === "rispondi")]; pagine[n].dentro = true; });

  // ---- Guide e zone: titolo, testi ed elenco li scrive il bot nella pagina; da events.json arrivano le locandine ----
  const principale = $("main.st");
  if (principale) {
    const pagina = location.pathname.split("/").pop().replace(/\.html$/, "");
    const mia = K.GUIDE.find(g => g[1] === pagina || g[3] === pagina), gruppo = mia ? mia[0] : "olbia";
    const testo = n => n.textContent.replace(/\s+/g, " ").trim();
    // Parole scelte da Dario per il sito (27/12): «vicino a te», «oggi e nei prossimi giorni», niente orari di aggiornamento.
    // Le pagine scritte dal bot, quelle che leggono Google e i telefoni, restano come sono.
    const ORG = " Kairos li raccoglie dagli organizzatori e l'elenco si aggiorna da solo.", LOC = " Kairos li raccoglie dai locali e l'elenco si aggiorna da solo.",
      TUTTI = " Kairos li raccoglie dai locali e dagli organizzatori e l'elenco si aggiorna da solo.", AGG = " The list updates itself.";
    const PAROLE = {
      "musica-live-olbia": ["Concerti, band e jam session nei locali della zona, oggi e nei prossimi giorni." + ORG, "Musica dal vivo vicino a te"],
      "olbia-live-music": ["Concerts, bands and jam sessions in local venues, today and in the coming days." + AGG],
      "club-dj-olbia": ["Club, discoteche e DJ set in zona, oggi e nei prossimi giorni." + LOC],
      "olbia-nightlife-clubs": ["Clubs, discos and DJ sets in the area, today and in the coming days." + AGG, "Clubs and DJ sets near you"],
      "aperitivi-olbia": ["Aperitivi con musica, apericene e cene con spettacolo in zona, oggi e nei prossimi giorni." + LOC],
      "olbia-aperitivo": ["Aperitivo with music, apericena and dinner shows in the area, today and in the coming days." + AGG],
      "weekend-olbia": ["Gli eventi di venerdì, sabato e domenica in zona: musica dal vivo, club, aperitivi, cultura e cinema." + TUTTI],
      "olbia-weekend": ["Friday, Saturday and Sunday events in the area: live music, clubs, aperitivo, culture and cinema." + AGG],
      "things-to-do-olbia-tonight": ["Tonight's events in the area: live music, DJ sets, clubs, aperitivo, culture and cinema." + AGG],
      "natale-olbia": ["Luci, mercatini ed eventi delle feste in zona, dall'8 dicembre al 6 gennaio." + TUTTI],
      "olbia-christmas": ["Lights, Christmas markets and holiday events in the area, from 8 December to 6 January." + AGG],
      "capodanno-olbia": ["Feste, cenoni ed eventi della notte di Capodanno in zona." + TUTTI],
      "olbia-new-years-eve": ["Parties, gala dinners and club nights for New Year's Eve in the area." + AGG],
      "estate-olbia": ["Concerti all'aperto, aperitivi al tramonto, eventi in spiaggia e club in zona, da giugno a settembre." + TUTTI, "Cosa fare d'estate vicino a te"],
      "olbia-summer": ["Open-air concerts, sunset aperitivo, beach parties and clubs in the area, from June to September." + AGG, "Things to do near you in summer"],
      "ferragosto-olbia": ["Feste, concerti ed eventi di Ferragosto in zona, dal 14 al 16 agosto." + TUTTI],
      "olbia-ferragosto": ["Parties, concerts and nights out for Ferragosto, the Italian mid-August holiday, in the area, from 14 to 16 August." + AGG],
      "eventi-spiaggia-olbia": ["Beach party, aperitivi al tramonto, DJ set e musica dal vivo sul mare, sulle spiagge della zona." + LOC],
      "olbia-beach-parties": ["Beach parties, sunset aperitivo, DJ sets and live music by the sea, on the beaches in the area." + AGG],
      "eventi-porto-rotondo": ["Club, aperitivi e concerti a Porto Rotondo, oggi e nei prossimi giorni." + LOC],
      "porto-rotondo-events": ["Clubs, aperitivo and concerts in Porto Rotondo, today and in the coming days." + AGG],
      "eventi-porto-cervo": ["Club, aperitivi e concerti a Porto Cervo e in Costa Smeralda, oggi e nei prossimi giorni." + TUTTI],
      "porto-cervo-events": ["Clubs, aperitivo and concerts in Porto Cervo and on the Costa Smeralda, today and in the coming days." + AGG],
      "eventi-san-teodoro": ["Club, aperitivi e concerti a San Teodoro, oggi e nei prossimi giorni." + LOC],
      "san-teodoro-events": ["Clubs, aperitivo and concerts in San Teodoro, today and in the coming days." + AGG],
      "eventi-golfo-aranci": ["Concerti, sagre e aperitivi a Golfo Aranci, oggi e nei prossimi giorni." + TUTTI],
      "golfo-aranci-events": ["Concerts, food fairs and aperitivo in Golfo Aranci, today and in the coming days." + AGG],
      "festival-sagre-gallura": ["Festival di musica, sagre, fiere e feste di paese in zona, con data, orario e luogo." + TUTTI, "Festival e sagre vicino a te"],
      "gallura-festivals": ["Music festivals, food fairs and village feasts in the area, with date, time and place." + AGG, "Festivals and food fairs near you"]
    }[pagina] || [];
    const ritocca = t => t.replace(/si aggiorna(?: da solo)?(?: ogni giorno)? alle 12/g, "si aggiorna da solo").replace(/ every day at noon/g, "").replace(/ raccoglie ogni giorno/g, " raccoglie")
      .replace(/serate annunciate/g, "eventi annunciati").replace(/serate club annunciate/g, "eventi nei club annunciati").replace(/tutte le serate di oggi/g, "tutti gli eventi di oggi").replace(/le serate di oggi/g, "gli eventi di oggi").replace(/della serata su Kairos/, "dell'evento su Kairos").replace(/Per ogni serata/, "Per ogni evento").replace(/prime serate/, "prime date");
    // Se è già scritto sopra, non si ripete nella frase «Per ora non ci sono…».
    const unaVolta = t => ritocca(t).replace(/ L'elenco si aggiorna da solo\.| The list updates itself\./, "").replace(/ L'elenco si aggiorna da solo: intanto/, " Intanto").replace(/, l'elenco si aggiorna da solo\./, ".");
    const titolo = (PAROLE[1] || testo($("h1", principale)).replace(/ a Olbia\b/, " vicino a te").replace(/ in Olbia\b/, " near you")).replace("a te", "a\u00a0te").replace("near you", "near\u00a0you");
    const intro = [...principale.querySelectorAll("article > p:not(.st-app)")].map(x => ritocca(testo(x)));
    if (PAROLE[0]) intro[0] = PAROLE[0];
    const giorni = [...principale.querySelectorAll(".st-day")].filter(s => $(".st-ev", s)).map(s => ({ nome: testo($("h2", s)), serate: [...s.querySelectorAll(".st-ev")].map(x => {
      const a = $("a", x), m = $(".st-meta", x), slug = ((a && a.getAttribute("href")) || "").match(/^e\/([a-z0-9-]+?)(?:-en)?\.html/), meta = m ? testo(m) : "", o = meta.match(/^((?:\d\d:\d\d\S*(?: · )?)+)(.*)$/);
      return { title: testo($("h3", x)), where: o ? o[2] : meta, times: o ? [o[1].replace(/ · $/, "")] : [], slug: slug ? slug[1] : "" };
    }) }));
    // Tutto il resto dell'elenco (il programma di Natale, la frase quando non c'è niente).
    const resto = [];
    (function raccogli(n) {
      for (const x of n.children) {
        if ($(".st-ev", x) || x.matches(".st-ev, .st-altre, article, .brand, .st-cta, .st-links")) continue;
        if (/^(H2|H3|P|UL|OL)$/.test(x.tagName)) resto.push(x); else raccogli(x);
      }
    })(principale);
    const altre = $(".st-altre", principale), perSlug = {};
    if (giorni.length) fetch("data/events.json").then(r => r.json()).then(d => {
      [].concat(d.month || [], d.weekend || [], d.events || []).forEach(e => { if (e && e.slug) perSlug[e.slug] = e; });
      K.disegna();
    }).catch(() => {}); // senza, restano i nomi e gli orari della pagina
    pagine[pagina] = function () {
      const n = giorni.reduce((s, g) => s + g.serate.length, 0);
      const scheda = (e, nome) => {
        const v = { ...(perSlug[e.slug] || {}), title: e.title, where: e.where, times: e.times, all_day: !e.times.length };
        return h(e.slug ? "a" : "div", e.slug ? { href: "./?evento=" + e.slug } : null, copertina(v), h("div.i", null, h("div.q", null, nome + (e.times.length ? T(", ore ", ", ") + e.times[0] : "")), h("h3", null, e.title), h("div.p", null, e.where.split(/\s[—–-]\s|,/)[0])));
      };
      const riga = e => h((e.slug ? "a" : "div") + ".r", e.slug ? { href: "./?evento=" + e.slug } : null, h("h3", null, e.title), h("span.p", null, e.where.split(/\s[—–-]\s|,/)[0]), h("span.p", null, ""), h("span.o.z", null, e.times[0] || ""));
      return [eroe({ olbia: "sf", costa: "sm", estate: "sw" }[gruppo], titolo, intro[0] || ""),
        resto.length ? h("section.s.w.re", null, resto.map(x => {
          const c = x.cloneNode(true), giro = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
          while (giro.nextNode()) giro.currentNode.data = (PAROLE[0] ? unaVolta : ritocca)(giro.currentNode.data);
          return c;
        })) : null,
        n && n < 13 ? sezione(T("I prossimi eventi", "Coming up"), null, h("div.g", null, giorni.map(g => g.serate.map(e => scheda(e, g.nome))))) : giorni.map(g => sezione(g.nome, null, g.serate.map(riga))),
        altre ? h("p.w.vu", null, h("a.lk", { href: "./#mese" }, testo(altre))) : null,
        !n ? h("p.w", null, h("a.lk", { href: "./" }, T("Guarda gli eventi di oggi", "See today's events"))) : null,
        intro.length > 1 ? h("section.s.w.nt2", null, intro.slice(1).map(x => h("p", null, x))) : null,
        sezione(T("Guarda anche", "See also"), null, h("p.an", null, K.GUIDE.filter(g => g[0] === gruppo && g !== mia).map(g => h("a.lk", { href: K.guida(g[1]) }, T(g[2], g[4]))))), piede()];
    };
  }

  K.parti(); // è l'ultimo file del sito: adesso c'è tutto
})();
