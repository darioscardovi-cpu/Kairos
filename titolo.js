/* Kairos · titolo.js (25/12): il titolo della Home, «Si esce?» / «You in?».
   Dal 26/12 sta sulla riga del logo, nero sul colore (posto e misura: titolo.css).
   Qui si aspetta il font, si stringe il titolo se non ci sta e si disegnano le righe dietro logo e tasti.
   - I titoli troppo lunghi o con lettere che il font non ha restano quelli semplici di app.js.
   - Finché il font arriva il titolo aspetta, al massimo ATTESA; poi compare quello semplice.
   Pacchetto a parte: si carica prima di app.js e offre window.KairosTitolo.
   Se non si carica (o il telefono è troppo vecchio), resta il titolo semplice di app.js. */
(function () {
  "use strict";
  var MAX = 12;        // lettere
  var ATTESA = 1200;   // ms
  var NS = "http://www.w3.org/2000/svg", GIRO = Math.PI * 2;
  if (!document.fonts || !document.fonts.load) return;

  var stato = "attesa"; // attesa → pronto (font arrivato) oppure no (troppo lento o non arriva)
  var coda = [];

  function pulisci(h1) { h1.classList.remove("hd-fest"); h1.removeAttribute("data-largo"); }

  function disegnaOra(h1, testo) {
    testo = String(testo || "").replace(/\s+/g, " ").trim();
    if (!testo || testo.length > MAX || /[^A-Za-z0-9ÀÈÉÌÒÙàèéìòù '’?!.]/.test(testo)) return false;
    var s = document.createElement("span");
    s.className = "hd-t"; s.textContent = testo;
    h1.textContent = "";
    h1.appendChild(s);
    h1.removeAttribute("data-largo");
    h1.classList.add("hd-fest", "hd-pronto");
    adatta(h1);
    return true;
  }

  // Se il titolo non ci sta tra logo e tasti si stringe. Si rifà quando cambia la larghezza.
  function adatta(h1) {
    if (!h1.classList.contains("hd-fest")) return false;
    var posto = h1.clientWidth, W = h1.parentNode ? h1.parentNode.clientWidth : 0, misura = posto + "x" + W;
    if (!posto || !W || h1.getAttribute("data-largo") === misura) return true; // vista nascosta: si misura quando si apre
    h1.setAttribute("data-largo", misura);
    h1.style.fontSize = "";
    var largo = h1.querySelector(".hd-t").getBoundingClientRect().width;
    if (largo > posto) h1.style.fontSize = Math.floor(parseFloat(getComputedStyle(h1).fontSize) * posto / largo * 2) / 2 + "px";
    onde(h1, W);
    return true;
  }

  // Dieci righe sottili sul colore: leggere dietro il titolo, più piene dietro i tasti.
  function onde(h1, W) {
    var vecchie = h1.querySelector("svg");
    if (vecchie) h1.removeChild(vecchie);
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "hd-onde"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    svg.setAttribute("width", W); svg.setAttribute("height", 142); svg.setAttribute("viewBox", "0 0 " + W + " 142");
    for (var k = 0; k < 10; k++) {
      var lontano = Math.abs(k - 7) / 7, d = "";
      for (var x = -4; x <= W + 6; x += 6)
        d += (d ? "L" : "M") + x + " " + (8 + k * 12.5 + 8 * (1 - .35 * lontano) *
          (Math.sin(x / W * GIRO + k * .09) + .45 * Math.sin(x / W * 11.8 + 1.4 + k * .12))).toFixed(1);
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d); p.setAttribute("stroke-width", (3 - 2.1 * lontano).toFixed(1)); p.setAttribute("opacity", (.75 - .6 * lontano).toFixed(2));
      svg.appendChild(p);
    }
    h1.insertBefore(svg, h1.firstChild);
  }

  // semplice(h1, testo): il titolo di app.js, quando questo non si può disegnare.
  function disegna(h1, testo, semplice) {
    if (stato !== "pronto") {
      coda = coda.filter(function (x) { return x[0] !== h1 && x[0].isConnected; });
      coda.push([h1, testo, semplice]);
      if (stato === "attesa") return;
    } else if (disegnaOra(h1, testo)) return;
    pulisci(h1);
    semplice(h1, testo);
  }
  function passa(nuovo) {
    var tutti = coda;
    stato = nuovo; coda = [];
    tutti.forEach(function (x) { disegna(x[0], x[1], x[2]); });
  }
  // Font arrivato (anche in ritardo): si ridisegna quello che c'è. Non arriva: titolo semplice.
  document.fonts.load('400 27px "Kairos Titolo"', "SI ESCE?").then(function (f) { passa(f && f.length ? "pronto" : "no"); }, function () { passa("no"); });
  setTimeout(function () { if (stato === "attesa") passa("no"); }, ATTESA);

  window.KairosTitolo = { disegna: disegna, adatta: adatta };
})();
