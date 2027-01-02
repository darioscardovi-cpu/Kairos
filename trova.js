/* Kairos · trova.js (27/12): nel modulo «Pubblica il tuo evento» trova la via su OpenStreetMap e la fa vedere sulla mappa.
   Si cerca una volta sola quando via e città sono scritte (mai a ogni lettera: sono le regole di Nominatim).
   Il punto lo dà OpenStreetMap; se è sbagliato si tocca la mappa e si sposta. Il disegno è quello di mappa.js.
   Pacchetto a parte, usato da sito-pagine.js: se manca, il modulo funziona lo stesso senza mappa. */
(function () {
  "use strict";
  const K = window.KairosSito;
  if (!K) return;
  const { h, T } = K, CERCA = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=it&viewbox=9.12,41.30,9.90,40.70";
  const trovati = {};
  let mappa = null;
  const conMappa = () => mappa || (mappa = window.KairosMappa ? Promise.resolve(window.KairosMappa) : new Promise((si, no) => {
    const s = document.createElement("script");
    s.src = "mappa.js?v=5"; s.onload = () => (window.KairosMappa ? si(window.KairosMappa) : no(new Error("mappa"))); s.onerror = () => no(new Error("mappa"));
    document.head.append(s);
  }).catch(e => { mappa = null; throw e; }));
  const chiedi = q => (trovati[q] ? Promise.resolve(trovati[q]) : fetch(CERCA + q + "&accept-language=" + T("it", "en")).then(r => { if (!r.ok) throw new Error("osm " + r.status); return r.json(); })
    .then(l => { const x = l[0], p = x ? [+x.lat, +x.lon] : null; return p && isFinite(p[0]) && isFinite(p[1]) ? (trovati[q] = p) : null; }));
  // Prima la via con la città. Se la via non c'è, solo la città: il punto lo mette chi scrive.
  async function trova(via, citta) {
    const v = encodeURIComponent(via), c = encodeURIComponent(citta);
    const p = (await chiedi("&street=" + v + "&city=" + c)) || (await chiedi("&q=" + v + "%2C%20" + c));
    if (p) return { p: p, via: true };
    const z = await chiedi("&city=" + c);
    return z ? { p: z, via: false } : null;
  }
  // bozza: i dati del modulo. bozza.punto c'è solo se la via è stata trovata o il punto è stato messo a mano.
  function campo(bozza) {
    const cv = h("canvas"), segno = h("span.pin", { "aria-hidden": "true" }), quadro = h("div.tm", { hidden: true }, cv, segno), dice = h("p.nt", { role: "status" });
    const tutto = h("div.tr", null, dice, quadro);
    let giro = 0, dove = null, coord = null, scala = .5;
    async function mostra() {
      coord = await (await conMappa()).disegna(cv, dove[0], dove[1], scala);
      if (!coord) quadro.hidden = true;
    }
    async function cerca() {
      const via = (bozza.via || "").trim(), citta = (bozza.citta || "").trim(), io = ++giro;
      delete bozza.punto; segno.hidden = true;
      if (via.length < 3 || citta.length < 2) { quadro.hidden = true; dice.textContent = ""; return; }
      dice.textContent = T("Cerco la via…", "Looking for the street…");
      try {
        const x = await trova(via, citta);
        if (io !== giro) return;
        if (!x) { quadro.hidden = true; dice.textContent = T("Non trovo questo indirizzo. Controlla via e città: puoi inviare lo stesso.", "We can't find this address. Check the street and the town: you can still send it."); return; }
        dove = x.p; scala = x.via ? .5 : .08; quadro.hidden = false;
        await mostra();
        if (io !== giro) return;
        // Fuori dalla zona disegnata il punto non si può controllare: non si scrive nella mail.
        if (!coord) { dice.textContent = T("Questo indirizzo è fuori dalla nostra mappa. Controllalo: puoi inviare lo stesso.", "This address is outside our map. Check it: you can still send it."); return; }
        if (x.via) bozza.punto = x.p;
        segno.hidden = !x.via;
        dice.textContent = x.via ? T("È qui? Se il punto è sbagliato, tocca la mappa dove si trova.", "Is this it? If the pin is wrong, tap the map where it should be.") : T("Non trovo la via. Tocca la mappa dove si trova.", "We can't find the street. Tap the map where it is.");
      } catch (e) {
        if (io === giro) { quadro.hidden = true; dice.textContent = T("La mappa non si carica. Puoi inviare lo stesso.", "The map won't load. You can still send it."); }
      }
    }
    cv.addEventListener("click", async ev => {
      if (!coord) return;
      const r = cv.getBoundingClientRect();
      dove = coord(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2);
      scala = Math.max(scala, .3); bozza.punto = dove; segno.hidden = false; giro++;
      await mostra();
      dice.textContent = T("Punto spostato.", "Pin moved.");
    });
    quadro.append(h("small", null, "© ", h("a", { href: "https://www.openstreetmap.org/copyright", target: "_blank", rel: "noopener" }, "OpenStreetMap")));
    addEventListener("resize", () => { if (coord && cv.isConnected) mostra().catch(() => {}); });
    if (bozza.via && bozza.citta) setTimeout(cerca);
    return { nodo: tutto, cerca: cerca };
  }
  const link = p => "https://www.openstreetmap.org/?mlat=" + p[0].toFixed(6) + "&mlon=" + p[1].toFixed(6) + "#map=18/" + p[0].toFixed(6) + "/" + p[1].toFixed(6);
  window.KairosTrova = { campo: campo, link: link };
})();
