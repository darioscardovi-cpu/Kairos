/* Kairos · filtri.js (26/12): Categoria e Genere: due riquadri, e le scelte salgono dal basso
   («tocca, scegli, si richiude»).
   Prende il posto della fila di filtri in Oggi, Weekend e Mese. Le due scelte si sommano:
   il filtro è «night», «g-jazz» oppure «night+g-jazz». I numeri di un riquadro seguono l'altra scelta.
   Si carica prima di app.js e offre window.KairosFiltri. Se manca questo file o il suo foglio
   di stile, app.js usa la fila di filtri di prima. */
(function () {
  "use strict";
  var app = null;
  var aperta = ""; // «home:cat», «mese:gen»… resta aperta se intanto la lista si aggiorna da sola
  function linea(d, cl) {
    var s = document.createElement("span");
    s.className = cl;
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
    return s;
  }
  var GIU = '<path d="M6 9l6 6 6-6"/>', X = '<path d="M6 6l12 12M18 6L6 18"/>', TUTTI = '<path d="M4 6h16M4 12h16M4 18h16"/>';

  function parti(id) {
    var p = { cat: "", gen: "" };
    String(id || "").split("+").forEach(function (x) { if (x.indexOf("g-") === 0) p.gen = x; else if (x && x !== "tutti") p.cat = x; });
    return p;
  }
  function insieme(cat, gen) { return cat && gen ? cat + "+" + gen : cat || gen || "tutti"; }
  function trova(defs, id) { return defs.filter(function (d) { return d.id === id; })[0]; }

  // Due scelte insieme: aggiunge la regola che vale per tutte e due. Se quella combinazione non c'è
  // più (la serata è finita), resta solo il genere. Restituisce il filtro da usare.
  function unisci(defs, id, eventi) {
    var p = parti(id);
    if (!p.cat || !p.gen) return id;
    var c = trova(defs, p.cat), g = trova(defs, p.gen);
    if (!c || !g) return c ? p.cat : p.gen;
    var test = function (e) { return c.test(e) && g.test(e); };
    if (!eventi.some(test)) return p.gen;
    defs.push({ id: id, genre: true, label: c.label + " · " + g.label, test: test });
    return id;
  }

  function attivo() {
    if (!app) return false;
    // Senza filtri.css sarebbero elenchi nudi: meglio la fila di prima.
    return getComputedStyle(document.documentElement).getPropertyValue("--filtri").trim() === "1";
  }

  var foglio = null; // la finestra dal basso, una sola alla volta
  function togliFoglio() {
    if (foglio && foglio.parentNode) foglio.parentNode.removeChild(foglio);
    foglio = null;
    document.documentElement.classList.remove("fz-ferma");
  }
  function chiudi(torna) {
    var id = aperta;
    if (!id) return;
    aperta = "";
    togliFoglio();
    var b = document.querySelector('.fz [data-filtro="' + id + '"]');
    if (!b) return;
    b.setAttribute("aria-expanded", "false");
    b.parentNode.classList.remove("su");
    if (torna) b.focus({ preventScroll: true });
  }
  document.addEventListener("keydown", function (ev) {
    if (!aperta || !foglio) return;
    if (ev.key === "Escape") { ev.stopPropagation(); chiudi(true); return; }
    if (ev.key !== "Tab") return;
    // Con la tastiera si resta dentro la finestra.
    var tasti = foglio.querySelectorAll("button:not(:disabled)"), primo = tasti[0], ultimo = tasti[tasti.length - 1];
    if (ev.shiftKey && document.activeElement === primo) { ev.preventDefault(); ultimo.focus(); }
    else if (!ev.shiftKey && document.activeElement === ultimo) { ev.preventDefault(); primo.focus(); }
  });

  // Tirare giù la finestra col dito la chiude.
  function trascina(f, chiudi) {
    var y0 = null, dy = 0;
    f.addEventListener("touchstart", function (ev) { y0 = f.scrollTop > 0 ? null : ev.touches[0].clientY; dy = 0; }, { passive: true });
    f.addEventListener("touchmove", function (ev) {
      if (y0 === null) return;
      dy = Math.max(0, ev.touches[0].clientY - y0);
      f.style.transform = dy ? "translateY(" + dy + "px)" : "";
    }, { passive: true });
    f.addEventListener("touchend", function () {
      if (dy > 80) chiudi(true); else f.style.transform = "";
      y0 = null;
    });
  }

  function disegna(box, defs, eventi, cur, scegli) {
    var dove = box.id === "filters" ? "home" : "mese", el = app.el, t = app.t, p = parti(cur);
    box.textContent = "";
    box.classList.remove("mood");
    box.classList.add("fz");
    var singole = defs.filter(function (d) { return d.id !== "tutti" && d.id !== "vivo" && d.id.indexOf("+") < 0; });
    function conta(d, altra) {
      var l = eventi.filter(function (e) { return d.test(e) && (!altra || altra.test(e)); });
      return d.id === "cinema" ? app.film(l) : l.length;
    }
    var gruppi = [
      { tipo: "cat", nome: t("fCat"), tutti: t("allF"), ora: p.cat, altra: trova(defs, p.gen),
        voci: singole.filter(function (d) { return !d.genre && (d.id !== "stasera" || d.id === p.cat || conta(d) < eventi.length); }) },
      { tipo: "gen", nome: t("fGen"), tutti: t("all"), ora: p.gen, altra: trova(defs, p.cat),
        voci: singole.filter(function (d) { return d.genre; }) }
    ].filter(function (g) {
      g.voci = g.voci.filter(function (d) { return d.id === g.ora || conta(d) > 0; });
      return g.ora || g.voci.length > (g.tipo === "cat" ? 1 : 0); // una categoria sola è già tutto
    });
    if (!gruppi.length) { box.classList.remove("fz"); return false; }

    var riga = el("div", "fz-riga" + (gruppi.length === 1 ? " una" : ""));
    gruppi.forEach(function (g) {
      var id = dove + ":" + g.tipo, scelta = g.ora && trova(defs, g.ora);
      var pill = el("div", "fz-p" + (scelta ? " on" : ""));
      var b = el("button", "fz-b");
      b.type = "button";
      b.setAttribute("data-filtro", id);
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-expanded", "false");
      var v = el("span", "fz-v");
      v.appendChild(el("small", null, g.nome));
      v.appendChild(document.createTextNode(" "));
      v.appendChild(el("span", "fz-s", scelta ? scelta.label : g.tutti));
      b.appendChild(v);
      if (!scelta) b.appendChild(linea(GIU, "fz-giu"));
      b.addEventListener("click", function () {
        aperta = id;
        mostra(g, false);
      });
      pill.appendChild(b);
      if (scelta) {
        var via = el("button", "fz-x");
        via.type = "button";
        via.setAttribute("aria-label", t("fVia") + " " + scelta.label);
        via.appendChild(linea(X, "fz-ic"));
        via.addEventListener("click", function () { prendi(g, ""); });
        pill.appendChild(via);
      }
      riga.appendChild(pill);
      g.id = id; g.bottone = b;
    });
    box.appendChild(riga);

    function prendi(g, id) {
      aperta = "";
      togliFoglio();
      var nuovo = g.tipo === "cat" ? insieme(id, p.gen) : insieme(p.cat, id);
      if (id) app.trackPath("clic/filtro/" + (g.tipo === "cat" ? "categoria" : "genere"));
      app.keepScroll(function () {
        scegli(nuovo);
        var b = document.querySelector('.fz [data-filtro="' + g.id + '"]');
        if (b) b.focus({ preventScroll: true });
      }, dove === "home" ? "#filters" : "#month-view .mo-filters");
    }
    function voce(g, d) {
      var on = d ? d.id === g.ora : !g.ora, n = d ? conta(d, g.altra) : 0;
      var o = el("button", "fz-o");
      o.type = "button";
      o.setAttribute("aria-pressed", on ? "true" : "false");
      o.appendChild(linea(d ? app.icona(d) || TUTTI : TUTTI, "fz-ic"));
      o.appendChild(el("span", "fz-n", d ? d.label : g.tutti));
      if (d) o.appendChild(el("span", "fz-q", String(n)));
      if (d && !n && !on) o.disabled = true; // con l'altra scelta non c'è niente
      o.addEventListener("click", function () { if (on) chiudi(true); else prendi(g, d ? d.id : ""); });
      return o;
    }
    function mostra(g, rinfresca) {
      togliFoglio();
      g.bottone.setAttribute("aria-expanded", "true");
      g.bottone.parentNode.classList.add("su");
      foglio = el("div", "fz-velo" + (rinfresca ? " fermo" : ""));
      var f = el("div", "fz-foglio");
      f.setAttribute("role", "dialog");
      f.setAttribute("aria-modal", "true");
      f.setAttribute("aria-label", g.nome);
      var testa = el("div", "fz-testa");
      testa.appendChild(el("h2", null, g.tipo === "cat" ? t("fCatD") : t("fGenD")));
      var x = el("button", "fz-chiudi");
      x.type = "button";
      x.setAttribute("aria-label", t("instClose"));
      x.appendChild(linea(X, "fz-ic"));
      x.addEventListener("click", function () { chiudi(true); });
      testa.appendChild(x);
      f.appendChild(testa);
      var griglia = el("div", "fz-griglia");
      griglia.appendChild(voce(g, null));
      g.voci.forEach(function (d) { griglia.appendChild(voce(g, d)); });
      f.appendChild(griglia);
      foglio.appendChild(f);
      foglio.addEventListener("click", function (ev) { if (ev.target === foglio) chiudi(true); });
      trascina(f, chiudi);
      document.body.appendChild(foglio);
      document.documentElement.classList.add("fz-ferma");
      var ora = griglia.querySelector('[aria-pressed="true"]');
      if (ora) ora.focus({ preventScroll: true });
    }
    // La lista si è aggiornata da sola mentre si sceglieva: la finestra resta, con i numeri nuovi.
    var suo = gruppi.filter(function (g) { return g.id === aperta; })[0];
    if (suo) mostra(suo, true);
    else if (aperta.indexOf(dove + ":") === 0) { aperta = ""; togliFoglio(); }
    return true;
  }

  window.KairosFiltri = {
    collega: function (ponte) { app = ponte; },
    attivo: attivo, unisci: unisci, disegna: disegna, trascina: trascina
  };
})();
