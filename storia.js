// Kairos · storia.js (17/12, disegno nuovo 26/12 «mareggiata»): le immagini per le storie Instagram
// (una serata, la giornata, il weekend). È un modulo: si scarica solo quando qualcuno tocca «Storia» o «Condividi».
//
// Il fondo sono tre onde piene. Una serata ha il colore della sua categoria: tinte piene per giorno, aperitivo,
// cultura e cinema, scure per dopocena e club. Una giornata ha il colore del suo giorno della settimana.
// La data è sempre il foglietto in alto a destra. Si usano solo locandine vere, mai i disegni di Kairos.
//
// Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro.
// Cosa offre: storyBlob(evento) e dayStoryBlob(opzioni; giorno: true = un giorno solo), che danno un'immagine JPEG.

let app = null;
export function collega(ponte) { app = ponte; }

const t = (k) => app.t(k);
const safeUrl = (u) => app.safeUrl(u);
const isKairos = (e) => app.isKairos(e);
const sectionLabel = (e) => app.sectionLabel(e);
const pastoLabel = (e) => app.pastoLabel(e);
const romeToday = () => app.romeToday();
const weekendDay = (d, lungo) => app.weekendDay(d, lungo);
const eventTime = (e) => app.eventTime(e);
const canBook = (e) => app.canBook(e);
const visibleEvents = () => app.visibleEvents();


const W = 1080, H = 1920, SX = 72, LARGO = W - SX * 2;
const TESTO = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const NOMI = "'Kairos Nomi', 'Kairos Display', Inter, system-ui, sans-serif"; // solo maiuscole
const CHIARO = "#F5F5F5", NERO = "#0A0A0A";

// [fondo, tre onde dalla più lontana alla più vicina, linee, colore di ora ed etichetta]
const SERATA = {
  day: ["#B27000", ["#BC6212", "#C65420", "#D0462C"], "#FFE0A0", CHIARO],
  aperitivo: ["#B8331A", ["#C94F1A", "#DB6F1A", "#E8901A"], "#FFE0B0", CHIARO],
  cultura: ["#0B6E60", ["#2B7F57", "#74903A", "#C99A1A"], "#FFF0B0", CHIARO],
  cinema: ["#8A1848", ["#A32248", "#BF3447", "#DB5045"], "#FFC2D0", CHIARO],
  night: ["#0A1C42", ["#0F2F66", "#15468C", "#1D62B8"], "#6FB2FF", "#6FB2FF"],
  club: ["#1E0F3F", ["#33185E", "#4D1C72", "#7A2386"], "#E58CFF", "#E58CFF"]
};
// Da domenica a sabato.
const GIORNO = [
  ["#9C1B6B", ["#B02560", "#C73453", "#DE4A40"], "#FFC2D0", CHIARO],
  ["#0B6E60", ["#0C7C7E", "#1284A0", "#1C8CC4"], "#B8F5E8", CHIARO],
  ["#3A2FA0", ["#5A34A8", "#7F39AC", "#A83FAA"], "#D9C2FF", CHIARO],
  ["#2C661F", ["#44771F", "#66891E", "#909B1C"], "#E4FF9A", CHIARO],
  ["#54289A", ["#7A2FA6", "#A32C92", "#C82F78"], "#FFB3E0", CHIARO],
  ["#1B4FA8", ["#1D6FB0", "#1E8F8A", "#5E9E1E"], "#D8FF9A", CHIARO],
  ["#B8331A", ["#C94F1A", "#DB6F1A", "#E8901A"], "#FFE0B0", CHIARO]
];
const WEEKEND = ["#5B2A9E", ["#7A2FA6", "#A32C92", "#D4317F"], "#FFB3E0", CHIARO];

// La K● in grigio e nero (stesso disegno di icon.svg), alta h pixel.
const K_LETTERA = "M108.4 370.592H174.96V315.232L203.92 279.712L258.32 370.592H334.48L246.8 234.592L330 132.192H253.04L205.68 193.472C195.44 206.752 185.2 219.872 174.96 233.152V132.192H108.4Z";
function disegnaK(ctx, x, y, h) {
  var s = h / 249.7;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.translate(-108.4, -132.192);
  ctx.fillStyle = "#C4C4C4"; ctx.fill(new Path2D(K_LETTERA));
  ctx.fillStyle = "#000000"; ctx.beginPath(); ctx.arc(394.2, 338.4, 43.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// I font si aspettano poco: se non arrivano, l'immagine esce con quelli del telefono.
function carica() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  var tutti = Promise.all(["400 100px 'Kairos Nomi'", "800 40px Inter", "600 40px Inter"].map(function (f) {
    return document.fonts.load(f, "Aè1").catch(function () {});
  }));
  return Promise.race([tutti, new Promise(function (r) { setTimeout(r, 3000); })]);
}
function loadImg(src, cors) {
  return new Promise(function (resolve) {
    if (!src) return resolve(null);
    var im = new Image();
    if (cors) im.crossOrigin = "anonymous";
    im.onload = function () { resolve(im.width && im.height ? im : null); };
    im.onerror = function () { resolve(null); };
    im.src = src;
  });
}
// Solo la locandina vera; quelle fatte da Kairos sono «img/k-….jpg».
function locandina(e) {
  var src = safeUrl(e.localImage || e.image);
  if (!src || isKairos(e) || /(^|\/)k-[^\/]*$/.test(String(src).split("?")[0])) return Promise.resolve(null);
  return loadImg(src, /^https?:/i.test(src) && src.indexOf(location.origin) !== 0);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// A capo tra le parole. Se le righe sono troppe, l'ultima finisce con «…».
function wrapLines(ctx, text, width, max) {
  var words = String(text || "").trim().split(/[^\S\u00a0]+/), lines = [], line = "";
  words.forEach(function (w) {
    var test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > width && line) { lines.push(line); line = w; } else { line = test; }
  });
  if (line) lines.push(line);
  if (lines.length > max) {
    lines = lines.slice(0, max);
    var u = lines[max - 1].replace(/[\s.,;:·–—-]+$/, "");
    while (u && ctx.measureText(u + "…").width > width) u = u.slice(0, -1);
    lines[max - 1] = u.replace(/[\s.,;:·–—-]+$/, "") + "…";
  }
  return lines;
}
// «e», «di», «la»… vanno a capo con la parola dopo.
function unite(testo) { return testo.replace(/ ([-–—]) /g, "\u00a0$1 ").replace(/(^|\s)(e|o|a|i|il|lo|la|le|di|da|al|un|in|&|the|of|by|at) (?=\S)/gi, "$1$2\u00a0"); }
// Il nome sulla cartolina: se è lungo si toglie la coda dopo il trattino (come nell'app).
function corto(titolo) {
  var tutto = String(titolo || "").replace(/\s+/g, " ").replace(/ \| /g, " – ").trim();
  if (tutto.length <= 34) return tutto;
  var p = tutto.split(/\s+[-–—|·]\s+/)[0].trim();
  return p.length >= 3 ? p : tutto;
}
// La misura più grande con cui il nome sta nello spazio, senza spezzare parole.
function nomeGrande(ctx, testo, largo, alto, max, righe) {
  testo = unite(testo.toUpperCase());
  for (var giro = 0; giro < 2; giro++) {
    for (var fs = max; fs >= 56; fs -= 4) {
      ctx.font = "400 " + fs + "px " + NOMI;
      var l = wrapLines(ctx, testo, largo, 99);
      if (l.length <= righe && l.length * fs * 0.92 <= alto && l.every(function (x) { return ctx.measureText(x).width <= largo; })) return { fs: fs, righe: l };
    }
    testo = testo.replace(/\u00a0/g, " ");
  }
  // Una parola larghissima si rimpicciolisce, un nome infinito finisce con «…».
  ctx.font = "400 56px " + NOMI;
  var max1 = Math.max.apply(null, testo.split(/\s+/).map(function (w) { return ctx.measureText(w).width; }));
  fs = Math.max(24, Math.min(56, Math.floor(56 * largo / max1)));
  ctx.font = "400 " + fs + "px " + NOMI;
  return { fs: fs, righe: wrapLines(ctx, testo, largo, Math.max(1, Math.min(righe, Math.floor(alto / (fs * 0.92))))) };
}
function scriviNome(ctx, n, x, y) {
  ctx.font = "400 " + n.fs + "px " + NOMI; ctx.fillStyle = CHIARO; ctx.textBaseline = "alphabetic";
  n.righe.forEach(function (l, i) { ctx.fillText(l, x, y + n.fs * (0.78 + i * 0.92)); });
  return y + n.fs * (0.78 + (n.righe.length - 1) * 0.92);
}
// Il locale, senza via e CAP: «Pineta, Porto Rotondo», «Coquito Olbia».
function posto(where) {
  var p = String(where || "").split(/\s[—–-]\s|,/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (p.length < 2) return p[0] || "";
  var fine = p[p.length - 1];
  if (/\d/.test(fine) || /^(via|viale|v\.|piazza|corso|loc|localit)/i.test(fine) || p[0].toLowerCase().indexOf(fine.toLowerCase()) >= 0) return p[0];
  return p[0] + ", " + fine;
}

// ---- Il fondo: tre onde piene una sull'altra e le linee dell'app sull'ultima. giu: più in basso quando c'è una lista.
function curva(ctx, y, a, f) {
  for (var x = -20; x <= W + 20; x += 20) {
    var u = x / W * 5.4, yy = y - 130 * x / W + a * Math.sin(u + f) + a * 0.35 * Math.sin(u * 2.1 + f * 1.6);
    if (x === -20) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
}
function mare(ctx, c, giu) {
  ctx.fillStyle = c[0]; ctx.fillRect(0, 0, W, H);
  [[1320, 95, 0.2], [1430, 85, 1.5], [1540, 70, 2.9]].forEach(function (o, i) {
    ctx.beginPath(); curva(ctx, o[0] + giu, o[1], o[2]); ctx.lineTo(W + 20, H + 20); ctx.lineTo(-20, H + 20); ctx.closePath();
    ctx.fillStyle = c[1][i]; ctx.fill();
  });
  ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = c[2]; ctx.lineWidth = 4;
  for (var q = 0; q < 5; q++) { ctx.beginPath(); curva(ctx, 1575 + giu + q * 26, 70 - q * 5, 2.9 + q * 0.1); ctx.stroke(); }
  ctx.restore();
}
function lucente(hex) {
  var v = [1, 3, 5].map(function (i) { var x = parseInt(hex.substr(i, 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
// In fondo l'indirizzo grande: chi guarda la foto deve sapere dove andare (23/12).
function piede(ctx, c, sotto) {
  var cta = "kairosolbia.it", y = 1640;
  ctx.font = "800 52px " + TESTO; ctx.textBaseline = "middle";
  var cw = ctx.measureText(cta).width + 96;
  roundRect(ctx, SX, y, cw, 112, 56); ctx.fillStyle = CHIARO; ctx.fill();
  ctx.fillStyle = NERO; ctx.fillText(cta, SX + 48, y + 58);
  ctx.font = "800 36px " + TESTO; ctx.fillStyle = lucente(c[1][2]) > 0.24 ? NERO : CHIARO;
  ctx.fillText(sotto, SX, y + 156);
}
// Il foglietto del calendario in alto a destra.
function breve(day, cosa) {
  var o = { timeZone: "UTC" }; o[cosa] = "short";
  var s = "";
  try { s = new Intl.DateTimeFormat(/^en/.test(document.documentElement.lang) ? "en-GB" : "it-IT", o).format(new Date(day + "T12:00:00Z")); } catch (err) { /* resta vuoto */ }
  return s.replace(/\.$/, "").slice(0, 3).toUpperCase();
}
const FX = W - SX - 190, FY = 186, FH = 226;
function foglietto(ctx, days) {
  var a = days[0], z = days[days.length - 1], uno = a === z;
  var due = function (cosa) { var p = breve(a, cosa), u = breve(z, cosa); return p === u ? p : p + "–" + u; };
  roundRect(ctx, FX, FY, 190, FH, 34); ctx.fillStyle = CHIARO; ctx.fill();
  ctx.fillStyle = NERO; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
  var cx = FX + 95, num = String(+a.slice(8)) + (uno ? "" : "–" + +z.slice(8)), fs = 108;
  ctx.font = "800 " + (uno ? 38 : 32) + "px " + TESTO;
  ctx.fillText(due("weekday"), cx, FY + 54); ctx.fillText(due("month"), cx, FY + FH - 24);
  do { fs -= 4; ctx.font = "400 " + fs + "px " + NOMI; } while (fs > 40 && ctx.measureText(num).width > 166);
  ctx.fillText(num, cx, FY + 118 + fs * 0.38);
  ctx.textAlign = "left";
}
function tela() {
  var c = document.createElement("canvas");
  c.width = W; c.height = H;
  return c;
}
function inJpeg(c) {
  return new Promise(function (resolve, reject) {
    try { c.toBlob(function (b) { if (b) resolve(b); else reject(new Error("blob")); }, "image/jpeg", 0.9); }
    catch (err) { reject(err); }
  });
}

// ---- Una serata ----
export function storyBlob(e) {
  return Promise.all([locandina(e), carica()]).then(function (res) {
    var c = tela(), ctx = c.getContext("2d");
    function disegna(foto) {
      var col = SERATA[e.section] || SERATA.night, y;
      var ora = eventTime(e), pasto = pastoLabel(e), dove = posto(e.where);
      mare(ctx, col, 0);
      disegnaK(ctx, SX, FY + 4, 104);
      foglietto(ctx, [e.day || romeToday()]);
      // Righe sotto il nome: ora (con la foto anche «Con cena»), poi il locale.
      ctx.font = "600 46px " + TESTO;
      var righeDove = dove ? wrapLines(ctx, dove, LARGO, 2) : [];
      var primaRiga = [ora ? t("storyOre") + " " + ora : "", foto && pasto].filter(Boolean).join(" · ");
      var sotto = (primaRiga ? 88 : 16) + righeDove.length * 58 + 24;
      if (foto) {
        var n = nomeGrande(ctx, corto(e.title), LARGO, 230, 132, 2), alto = n.righe.length * n.fs * 0.92;
        // Le foto larghe vanno sotto il foglietto, le altre accanto.
        var larga = foto.width / foto.height > 0.95, fy = larga ? FY + FH + 34 : FY + 144;
        var spazio = 1450 - fy - 44 - alto - sotto;
        var s = Math.min((larga ? LARGO : FX - SX - 34) / foto.width, Math.min(spazio, 800) / foto.height), pw = foto.width * s, ph = foto.height * s;
        ctx.save(); ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
        roundRect(ctx, SX, fy, pw, ph, 32); ctx.fillStyle = "#1C1C1C"; ctx.fill(); ctx.restore();
        ctx.save(); roundRect(ctx, SX, fy, pw, ph, 32); ctx.clip(); ctx.drawImage(foto, SX, fy, pw, ph); ctx.restore();
        y = scriviNome(ctx, n, SX, fy + ph + 44);
      } else {
        // Etichette: categoria e, se c'è, «Con cena».
        ctx.font = "800 38px " + TESTO; ctx.textBaseline = "middle";
        var x = SX;
        [String(sectionLabel(e) || ""), pasto || ""].forEach(function (et, i) {
          if (!et) return;
          ctx.font = "800 38px " + TESTO;
          var w = ctx.measureText(et).width + 60;
          if (x + w > FX - 20) return;
          roundRect(ctx, x, FY + 160, w, 72, 36);
          if (i) { ctx.lineWidth = 4; ctx.strokeStyle = CHIARO; ctx.stroke(); } else { ctx.fillStyle = col[3]; ctx.fill(); }
          ctx.fillStyle = i ? CHIARO : NERO; ctx.fillText(et, x + 30, FY + 198);
          x += w + 14;
        });
        y = scriviNome(ctx, nomeGrande(ctx, corto(e.title), LARGO, 640, 300, 5), SX, FY + FH + 54);
      }
      ctx.textBaseline = "alphabetic";
      if (primaRiga) { y += 88; ctx.font = "800 56px " + TESTO; ctx.fillStyle = col[3]; ctx.fillText(primaRiga, SX, y); }
      ctx.font = "600 46px " + TESTO; ctx.fillStyle = CHIARO;
      righeDove.forEach(function (l, i) { y += i ? 54 : primaRiga ? 64 : 80; ctx.fillText(l, SX, y); });
      piede(ctx, col, t(canBook(e) ? "storyBook" : "storyMore"));
    }
    disegna(res[0]);
    // Locandina di un altro sito che non si lascia copiare: si rifà senza.
    return inJpeg(c).catch(function () { c = tela(); ctx = c.getContext("2d"); disegna(null); return inJpeg(c); });
  });
}

// ---- La giornata e il weekend: l'elenco delle serate ----
// opt.items: le serate (senza = oggi). opt.giorno: un giorno solo; se no è il weekend, diviso per giorno.
export function dayStoryBlob(opt) {
  opt = opt || {};
  var all = (opt.items || visibleEvents()).filter(function (e) { return e && e.title && e.kind !== "demo"; });
  var piuGiorni = !!(opt.items && !opt.giorno);
  var films = piuGiorni ? [] : all.filter(function (e) { return e.section === "cinema"; });
  var rest = all.filter(function (e) { return e.section !== "cinema"; });
  var ora = function (e) { var h = eventTime(e); return !h ? "99" : h < "05:00" ? "3" + h : h; };
  if (!opt.items) rest.sort(function (a, b) { return ora(a).localeCompare(ora(b)); });
  // Nel weekend i giorni si danno il cambio, così ci sono tutti.
  var giorni = [];
  rest.forEach(function (e) { if (piuGiorni && giorni.indexOf(e.day) < 0) giorni.push(e.day); });
  giorni.sort();
  if (piuGiorni) {
    var giri = giorni.map(function (g) { return rest.filter(function (e) { return e.day === g; }); }), misti = [];
    for (var k = 0; misti.length < rest.length; k++) giri.forEach(function (l) { if (l[k]) misti.push(l[k]); });
    rest = misti;
  }
  var uno = piuGiorni ? "" : (opt.items && all[0] && all[0].day) || romeToday();
  var foto = rest.slice(0, 7).map(locandina);
  return Promise.all([Promise.all(foto), carica()]).then(function (res) {
    var pics = res[0], c = tela(), ctx = c.getContext("2d");
    var col = piuGiorni ? WEEKEND : GIORNO[new Date(uno + "T12:00:00Z").getUTCDay()];
    function disegna(conFoto) {
      mare(ctx, col, 110);
      disegnaK(ctx, SX, FY + 4, 104);
      foglietto(ctx, piuGiorni ? (giorni.length ? giorni : [romeToday()]) : [uno]);
      var testa = String(opt.head || t("dayHead")).replace(/ (A|IN) OLBIA/, " $1\u00a0OLBIA");
      var y = scriviNome(ctx, nomeGrande(ctx, testa, FX - SX - 30, 320, 158, 2), SX, FY + 154);
      y = Math.max(y, FY + FH) + 46;
      var fine = 1500, coda = films.length ? 96 : 0;
      var pochi = rest.length + (films.length ? 1 : 0), s = piuGiorni ? 0.92 : pochi <= 2 ? 1.4 : pochi === 3 ? 1.2 : 1;
      var orari = !piuGiorni && rest.some(function (e) { return eventTime(e); });
      function prepara(e, i) {
        var im = conFoto && pics[i], xt = orari ? SX + 178 * s : SX, wt = W - SX - xt - (im ? 124 * s : 0);
        ctx.font = "800 " + Math.round(46 * s) + "px " + TESTO;
        var r = { e: e, im: im, xt: xt, titolo: wrapLines(ctx, unite(String(e.title)), wt, 2) };
        ctx.font = "600 " + Math.round(35 * s) + "px " + TESTO;
        r.dove = wrapLines(ctx, (piuGiorni && eventTime(e) ? eventTime(e) + " · " : "") + posto(e.where), wt, 1)[0] || "";
        r.h = (23 + r.titolo.length * 54 + (r.dove ? 46 : 0) + 22) * s;
        if (im) r.h = Math.max(r.h, 142 * s);
        return r;
      }
      function riga(r) {
        ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.fillRect(SX, y, LARGO, 3);
        ctx.textBaseline = "alphabetic";
        var yy = y + 23 * s + 42 * s, h = orari && eventTime(r.e);
        if (h) { ctx.font = "800 " + Math.round(46 * s) + "px " + TESTO; ctx.fillStyle = CHIARO; ctx.fillText(h, SX, yy); }
        ctx.font = "800 " + Math.round(46 * s) + "px " + TESTO; ctx.fillStyle = CHIARO;
        r.titolo.forEach(function (l) { ctx.fillText(l, r.xt, yy); yy += 54 * s; });
        if (r.dove) { ctx.font = "600 " + Math.round(35 * s) + "px " + TESTO; ctx.fillStyle = "rgba(245,245,245,.86)"; ctx.fillText(r.dove, r.xt, yy - 6 * s); }
        if (r.im) {
          var pw = 94 * s, ph = 116 * s, px = W - SX - pw, py = y + 14 * s, k2 = Math.max(pw / r.im.width, ph / r.im.height);
          ctx.save(); roundRect(ctx, px, py, pw, ph, 14 * s); ctx.clip();
          ctx.drawImage(r.im, px + (pw - r.im.width * k2) / 2, py + (ph - r.im.height * k2) * 0.3, r.im.width * k2, r.im.height * k2);
          ctx.restore();
        }
        y += r.h;
      }
      // Quante ci stanno: se ne restano fuori, serve posto anche per «e altre N».
      var scelte = [], usato = 0, visti = {};
      for (var i = 0; i < rest.length; i++) {
        var r = prepara(rest[i], i), capo = piuGiorni && !visti[rest[i].day] ? 74 : 0;
        if (y + usato + r.h + capo > fine - coda - (i === rest.length - 1 ? 0 : 62)) break;
        visti[rest[i].day] = 1; usato += r.h + capo; scelte.push(r);
      }
      if (piuGiorni) {
        giorni.forEach(function (g) {
          var sue = scelte.filter(function (r) { return r.e.day === g; });
          if (!sue.length) return;
          sue.sort(function (a, b) { return ora(a.e).localeCompare(ora(b.e)); });
          var nome = weekendDay(g, true); nome = nome.charAt(0).toUpperCase() + nome.slice(1);
          ctx.font = "800 34px " + TESTO; ctx.textBaseline = "middle";
          roundRect(ctx, SX, y + 6, ctx.measureText(nome).width + 48, 54, 27); ctx.fillStyle = CHIARO; ctx.fill();
          ctx.fillStyle = NERO; ctx.fillText(nome, SX + 24, y + 34);
          y += 74;
          sue.forEach(riga);
        });
      } else if (pochi === 1 && rest.length) {
        // Una serata sola: il suo nome grande, come nella sua cartolina.
        var e1 = rest[0], h1 = eventTime(e1), luogo = posto(e1.where), im1 = conFoto && pics[0];
        ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.fillRect(SX, y, LARGO, 3); y += 46;
        if (im1) {
          var k1 = Math.min(LARGO / im1.width, 480 / im1.height);
          ctx.save(); roundRect(ctx, SX, y, im1.width * k1, im1.height * k1, 28); ctx.clip(); ctx.drawImage(im1, SX, y, im1.width * k1, im1.height * k1); ctx.restore();
          y += im1.height * k1 + 36;
        }
        y = scriviNome(ctx, nomeGrande(ctx, corto(e1.title), LARGO, im1 ? 190 : 480, 190, im1 ? 2 : 4), SX, y);
        ctx.textBaseline = "alphabetic"; ctx.fillStyle = CHIARO;
        if (h1) { y += 84; ctx.font = "800 56px " + TESTO; ctx.fillText(t("storyOre") + " " + h1, SX, y); }
        ctx.font = "600 46px " + TESTO;
        if (luogo) ctx.fillText(wrapLines(ctx, luogo, LARGO, 1)[0], SX, y + (h1 ? 64 : 80));
      } else scelte.forEach(riga);
      if (films.length) {
        s = Math.min(s, 1);
        riga({ e: {}, xt: orari ? SX + 178 : SX, titolo: [t("dayCinema").replace("{n}", films.length)], dove: "", h: 96 });
      }
      var altre = pochi === 1 ? 0 : rest.length - scelte.length;
      if (altre > 0) {
        ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.fillRect(SX, y, LARGO, 3);
        ctx.fillStyle = CHIARO; ctx.font = "800 38px " + TESTO; ctx.textBaseline = "alphabetic";
        ctx.fillText(altre === 1 ? t("dayMoreOne") : t("dayMore").replace("{n}", altre), SX, y + 52);
      }
      piede(ctx, col, t("dayInfo"));
    }
    disegna(true);
    return inJpeg(c).catch(function () { c = tela(); ctx = c.getContext("2d"); disegna(false); return inJpeg(c); });
  });
}
