// Kairos · mappe.js (21/12): il riquadro con la mappa del locale nella scheda della serata.
// Pezzo staccato da app.js. È un modulo: app.js lo scarica alla prima serata aperta.
// Le mappe sono in web/mappe/ (mappe.json e le immagini), preparate a mano da tools/mappe.py.
// Se il modulo o mappe.json non arrivano: niente mappa e nessun messaggio.
//
// Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro.
// Cosa offre: carica(), mappaDi(evento), mapBox(x, seNonSiVede).

let app = null;
export function collega(ponte) { app = ponte; }

let mappe = null, richiesta = null;
export function carica() {
  if (mappe) return Promise.resolve(mappe);
  if (!richiesta) {
    richiesta = fetch("mappe/mappe.json")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { mappe = (d && d.locali) || {}; return mappe; })
      .catch(function () { richiesta = null; return null; });
  }
  return richiesta;
}

export function mappaDi(e) {
  // Solo l'indirizzo del locale stesso (non vale_per). Cinema, Natale e aggiunti senza profilo: niente.
  const slug = String(e.venue || "").replace(/^@/, "").toLowerCase();
  const m = slug && mappe && mappe[slug];
  if (!m || (m.stato !== "ok" && m.stato !== "a_mano") || !m.file || m.lat == null || m.lon == null) return null;
  return { slug: slug, m: m };
}

const MAP_GO_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>';
const MAP_PIN_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F26B3A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';
const MAP_CHEV_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8C8C8C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';

// Riquadro con la mappa: tocco = percorso in Apple Mappe (iPhone) o Google Maps (altrove).
export function mapBox(x, onFail) {
  const t = app.t, el = app.el;
  const m = x.m, ll = m.lat + "," + m.lon;
  const a = el("a", "ev-map");
  a.href = app.isIOS()
    ? "https://maps.apple.com/?daddr=" + ll + "&q=" + encodeURIComponent(m.nome)
    : "https://www.google.com/maps/dir/?api=1&destination=" + ll;
  a.target = "_blank"; a.rel = "noopener";
  a.setAttribute("aria-label", t("mapAria").replace("{L}", m.nome));
  a.addEventListener("click", function () { app.trackPath("clic/mappa-img/" + x.slug); });
  const ph = el("span", "ev-map-ph");
  const img = el("img");
  img.src = "mappe/" + encodeURIComponent(m.file);
  img.width = 800; img.height = 500;
  img.loading = "lazy"; img.decoding = "async";
  img.alt = t("mapAlt").replace("{L}", m.nome).replace("{A}", m.indirizzo);
  img.addEventListener("error", onFail);
  ph.appendChild(img);
  const go = el("span", "ev-map-go");
  go.innerHTML = MAP_GO_SVG;
  go.appendChild(document.createTextNode(t("mapOpen")));
  ph.appendChild(go);
  a.appendChild(ph);
  const bd = el("span", "ev-map-bd");
  const ic = el("span", "ev-map-i"); ic.innerHTML = MAP_PIN_SVG; bd.appendChild(ic);
  const tx = el("span");
  tx.appendChild(el("b", null, m.nome));
  tx.appendChild(el("small", null, m.indirizzo + (m.quartiere ? " · " + m.quartiere : "")));
  bd.appendChild(tx);
  const ch = el("span", "ev-map-i"); ch.innerHTML = MAP_CHEV_SVG; bd.appendChild(ch);
  a.appendChild(bd);
  const attr = el("p", "ev-map-attr", "© ");
  const osm = el("a", null, "OpenStreetMap");
  osm.href = "https://www.openstreetmap.org/copyright"; osm.target = "_blank"; osm.rel = "noopener";
  attr.appendChild(osm);
  return [a, attr];
}
