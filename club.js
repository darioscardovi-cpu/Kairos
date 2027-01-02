/* Kairos · club.js (25/12): le serate come locandine. Le prime di ogni giorno in griglia, le altre in una
   lista con il nome bianco e il locale colorato; in evidenza a tutta larghezza; filtri in una riga sola.
   Dove il locale ha dato il permesso si vede la sua locandina, altrimenti una copertina con il nome e le onde del colore del momento.
   Pacchetto a parte: veste le schede che fanno già lista.js, evidenza.js e pannello.js. Si carica prima di
   app.js e offre window.KairosClub. Senza club.js o club.css resta la grafica di prima. */
(function () {
  "use strict";
  // Quanto è larga ogni lettera del font (centesimi dell'altezza): così il nome sta nella copertina senza misurarlo a schermo.
  var LARG = { "\u00a0": 25, A: 81, B: 75, C: 77, D: 76, E: 66, F: 65, G: 77, H: 78, I: 36, J: 53, K: 78, L: 66, M: 94, N: 76, O: 77, P: 74, Q: 81, R: 75, S: 73, T: 75, U: 74, V: 77, W: 103, X: 80, Y: 76, Z: 71, "0": 72, "1": 72, "2": 72, "3": 72, "4": 72, "5": 72, "6": 72, "7": 72, "8": 72, "9": 72, "&": 81, ".": 30, ",": 29, "'": 27, "!": 35, "?": 67, "-": 40 };
  var GRIGLIA = 4, acceso = null;

  // Acceso solo se è arrivato anche il foglio di stile.
  function attivo() {
    if (acceso === null) {
      acceso = false;
      try { acceso = getComputedStyle(document.documentElement).getPropertyValue("--k-club").trim() === "1"; } catch (err) {}
      if (acceso) document.documentElement.classList.add("club");
    }
    return acceso;
  }
  function el(tag, cls, testo) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (testo != null) n.textContent = testo;
    return n;
  }
  function momento(e) { return /^(day|aperitivo|night|club|cultura|cinema)$/.test(e.section || "") ? " s-" + e.section : ""; }
  // La locandina del locale; quelle fatte da Kairos sono "img/k-….jpg".
  function vera(e) {
    var img = String(e.image || "");
    return !!img && img !== e.kairos && !/(^|\/)k-[^\/]*$/.test(img.split("?")[0]);
  }
  function lungo(parola) {
    var p = parola.toUpperCase(), s = 0, i, c;
    try { p = p.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (err) {}
    for (i = 0; i < p.length; i++) { c = LARG[p.charAt(i)]; s += c || 70; }
    return s / 100;
  }
  // Sulla copertina il nome intero. Se è lungo si toglie la coda dopo il trattino, e allora sotto resta tutto.
  function corto(titolo) {
    var tutto = String(titolo || "").trim();
    if (tutto.length <= 34) return tutto;
    var p = tutto.split(/\s+[-–—|·]\s+/)[0].trim();
    return p.length >= 3 ? p : tutto;
  }
  // «e», «di», «la»… vanno a capo con la parola dopo: mai una «E» da sola su una riga.
  function unite(testo) { return testo.replace(/(^|\s)(e|o|a|i|il|lo|la|le|di|da|al|un|in|the|of|by|at) (?=\S)/gi, "$1$2\u00a0"); }
  // Grandezza del nome in centesimi della larghezza: la più grande con cui sta nello spazio.
  function misura(testo, alto) {
    var parole = testo.split(/[^\S\u00a0]+/).map(lungo), sp = 0.25, f;
    for (f = 25; f > 7; f -= 0.5) {
      var righe = 1, x = 0, ok = true;
      for (var i = 0; i < parole.length; i++) {
        var w = parole[i] * f;
        if (w > 85) { ok = false; break; }
        if (x && x + sp * f + w > 85) { righe++; x = w; } else x += (x ? sp * f : 0) + w;
      }
      if (ok && righe <= 5 && righe * f * 0.95 <= alto) return f;
    }
    return 7;
  }

  // alto: spazio per il nome, in centesimi della larghezza. etichetta: genere o momento, solo sulle copertine a colori.
  function copertina(e, pic, etichetta, alto) {
    var c = el("span", "k-cop" + momento(e));
    var scritto = unite(corto(e.title)), f = misura(scritto, alto || 48);
    if (f < 9) { scritto = corto(e.title); f = misura(scritto, alto || 48); } // parole troppo lunghe insieme
    if (corto(e.title) === String(e.title || "").trim() && f > 7) c.className += " intero"; // ci sta tutto: sotto non si ripete
    var nome = el("span", "k-nome", scritto);
    nome.setAttribute("aria-hidden", "true");
    nome.style.setProperty("--f", String(f));
    c.appendChild(nome);
    if (etichetta) c.appendChild(el("span", "k-bol", etichetta));
    if (pic && vera(e)) {
      c.classList.add("vera");
      var img = el("img");
      img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      // Se la locandina non arriva, sotto c'è già la copertina a colori.
      img.addEventListener("error", function () { img.remove(); c.classList.remove("vera");
        ["role", "tabindex", "aria-label"].forEach(function (a) { c.removeAttribute(a); }); // niente più da aprire a tutto schermo
      });
      img.src = pic;
      c.appendChild(img);
    }
    return c;
  }

  // Veste la scheda come riga del cartellone. griglia() ne fa una locandina.
  function vesti(scheda, e) {
    scheda.className += " k-ev k-riga" + momento(e);
    var h3 = scheda.querySelector("h3"), titolo = String(e.title || "");
    var max = Math.max.apply(null, titolo.split(/\s+/).map(lungo).concat(1));
    // Una parola lunghissima si rimpicciolisce invece di spezzarsi.
    h3.style.setProperty("--w", String(Math.floor((vera(e) ? 48 : 66) / max * 10) / 10));
    return scheda;
  }
  function cuore(scheda, e, S, testi, dopo) {
    var b = el("button", "k-cuore");
    b.type = "button";
    function segna(on) {
      b.innerHTML = on ? S.HEART_ON : S.HEART_SVG;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.setAttribute("aria-label", testi.salva + ": " + (e.title || ""));
    }
    segna(S.isSaved(e));
    b._kSegna = function () { var on = S.isSaved(e); if (b.getAttribute("aria-pressed") !== String(on)) segna(on); };
    b.addEventListener("click", function (ev) { ev.stopPropagation(); var on = S.toggleSaved(e); segna(on); dopo(on); });
    scheda.appendChild(b);
  }

  // Il ♡ si può cambiare anche dal pannello: tutti i cuori sullo schermo seguono «Le mie serate».
  function cuori() {
    Array.prototype.forEach.call(document.querySelectorAll(".k-cuore"), function (b) { if (b._kSegna) b._kSegna(); });
  }

  // Le serate di un giorno: fino a quattro in griglia (prima quelle con la locandina vera), poi il cartellone.
  // Tre serate: due in griglia e una sotto, così non resta un buco. fare(e) crea la scheda.
  function giorno(box, serate, fare, inOrdine) {
    var n = serate.length >= GRIGLIA ? GRIGLIA : serate.length === 3 ? 2 : serate.length;
    var ordine = inOrdine ? serate : serate.filter(vera).concat(serate.filter(function (e) { return !vera(e); }));
    var sopra = ordine.slice(0, n), sotto = serate.filter(function (e) { return sopra.indexOf(e) < 0; });
    if (sopra.length) {
      var g = el("div", "k-griglia");
      sopra.forEach(function (e) {
        var s = fare(e);
        s.classList.remove("k-riga"); s.classList.add("k-tile");
        g.appendChild(s);
      });
      box.appendChild(g);
    }
    righe(box, sotto, fare);
  }
  function righe(box, serate, fare) {
    if (!serate.length) return;
    var r = el("div", "k-righe");
    serate.forEach(function (e) { r.appendChild(fare(e)); });
    box.appendChild(r);
  }

  // Filtri in una riga: in testa «Tutte», e quello scelto resta in vista.
  function filtri(box, testo, scelto, tutte) {
    var b = el("button", "k-tutte", testo);
    b.type = "button";
    b.setAttribute("aria-pressed", scelto === "tutti" ? "true" : "false");
    b.addEventListener("click", tutte);
    box.insertBefore(b, box.firstChild);
    requestAnimationFrame(function () {
      var on = box.querySelector('[aria-pressed="true"]');
      if (on) box.scrollLeft = Math.max(0, on.offsetLeft - box.offsetLeft - 20);
    });
  }

  window.KairosClub = { attivo: attivo, copertina: copertina, vera: vera, vesti: vesti, cuore: cuore, cuori: cuori, giorno: giorno, righe: righe, filtri: filtri };
})();
