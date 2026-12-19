// Kairos · storia.js (17/12): disegna le immagini per le storie Instagram
// (una serata, la giornata, il weekend). È il primo pezzo staccato da app.js:
// è un modulo, si scarica solo quando qualcuno tocca «Storia» o «Condividi».
//
// Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro.
// Cosa offre: storyBlob(evento) e dayStoryBlob(opzioni), che danno un'immagine JPEG.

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

const STORY_FONT = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const TAG_COLORS = { day: "#FFC46B", aperitivo: "#F26B3A", night: "#F5F5F5", club: "#B48CFF", cultura: "#9CC5A1" };

function loadImg(src, cors) {
  return new Promise(function (resolve) {
    if (!src) return resolve(null);
    var im = new Image();
    if (cors) im.crossOrigin = "anonymous";
    im.onload = function () { resolve(im); };
    im.onerror = function () { resolve(null); };
    im.src = src;
  });
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrapLines(ctx, text, width, max) {
  var words = String(text || "").split(/\s+/), lines = [], line = "";
  words.forEach(function (w) {
    var test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > width && line) { lines.push(line); line = w; } else { line = test; }
  });
  if (line) lines.push(line);
  if (lines.length > max) { lines = lines.slice(0, max); lines[max - 1] = lines[max - 1].replace(/\s*\S*$/, "") + "…"; }
  return lines;
}

export function storyBlob(e) {
  var src = safeUrl(e.localImage || e.image);
  var cors = !!src && /^https?:/i.test(src) && src.indexOf(location.origin) !== 0;
  // Locandina Kairos (fatta dal bot, 14/12): nella storia senza lo sfondo sfocato.
  var isKp = isKairos(e);
  return Promise.all([loadImg(src, cors), loadImg("wordmark.svg?v=1", false)]).then(function (res) {
    var poster = res[0], logo = res[1];
    var W = 1080, H = 1920, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
    function drawAll(withPoster) {
      ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
      if (withPoster && !isKp) {
        // Sfondo: la locandina rimpicciolita e ingrandita = sfocata, poi scurita.
        var small = document.createElement("canvas"); small.width = 27; small.height = 48;
        var sc = small.getContext("2d"), r = Math.max(27 / poster.width, 48 / poster.height);
        sc.drawImage(poster, (27 - poster.width * r) / 2, (48 - poster.height * r) / 2, poster.width * r, poster.height * r);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
        ctx.drawImage(small, 0, 0, W, H);
        ctx.fillStyle = "rgba(10,10,10,0.62)"; ctx.fillRect(0, 0, W, H);
      }
      // Logo: scritta KAIR●S (wordmark.svg, lettere bianche e punto arancione).
      if (logo) {
        var lh = 60, lw = logo.width && logo.height ? lh * logo.width / logo.height : lh * 5.39;
        ctx.drawImage(logo, 72, 132, lw, lh);
      }
      var y = 290;
      if (withPoster) {
        var s = Math.min(880 / poster.width, 1000 / poster.height), pw = poster.width * s, ph = poster.height * s, px = (W - pw) / 2;
        ctx.save(); roundRect(ctx, px, y, pw, ph, 36); ctx.clip(); ctx.drawImage(poster, px, y, pw, ph); ctx.restore();
        y += ph + 56;
      } else {
        y = 560;
      }
      // Categoria + Con cena/pranzo
      ctx.textBaseline = "middle"; ctx.font = "800 30px " + STORY_FONT;
      var x = 72, label = String(sectionLabel(e) || "").toUpperCase();
      if (label) {
        var tw = ctx.measureText(label).width + 40, color = TAG_COLORS[e.section];
        roundRect(ctx, x, y, tw, 54, 12);
        if (color) { ctx.fillStyle = color; ctx.fill(); ctx.fillStyle = "#0A0A0A"; }
        else { ctx.lineWidth = 3; ctx.strokeStyle = "#F26B3A"; ctx.stroke(); ctx.fillStyle = "#F26B3A"; }
        ctx.fillText(label, x + 20, y + 28);
        x += tw + 14;
      }
      var meal = pastoLabel(e);
      if (meal) {
        meal = meal.toUpperCase(); var mw = ctx.measureText(meal).width + 40;
        roundRect(ctx, x, y, mw, 54, 12); ctx.lineWidth = 3; ctx.strokeStyle = "#F5F5F5"; ctx.stroke();
        ctx.fillStyle = "#F5F5F5"; ctx.fillText(meal, x + 20, y + 28);
      }
      y += label || meal ? 84 : 0;
      ctx.textBaseline = "top"; ctx.font = "800 64px " + STORY_FONT; ctx.fillStyle = "#F5F5F5";
      wrapLines(ctx, e.title, W - 144, 3).forEach(function (l) { ctx.fillText(l, 72, y); y += 76; });
      y += 14;
      var day = e.day || romeToday(), when = weekendDay(day, true);
      when = when.charAt(0).toUpperCase() + when.slice(1) + (eventTime(e) ? " · " + eventTime(e) : "");
      ctx.font = "800 42px " + STORY_FONT; ctx.fillStyle = "#F26B3A"; ctx.fillText(when, 72, y); y += 58;
      if (e.where) {
        ctx.font = "500 38px " + STORY_FONT; ctx.fillStyle = "#C8C8C8";
        wrapLines(ctx, e.where, W - 144, 2).forEach(function (l) { ctx.fillText(l, 72, y); y += 48; });
      }
      y += 42;
      var cta = t(canBook(e) ? "storyBook" : "storyMore");
      ctx.font = "800 40px " + STORY_FONT; var cw = ctx.measureText(cta).width + 72;
      roundRect(ctx, 72, y, cw, 88, 44); ctx.fillStyle = "#F26B3A"; ctx.fill();
      ctx.textBaseline = "middle"; ctx.fillStyle = "#0A0A0A"; ctx.fillText(cta, 108, y + 45);
    }
    function toBlob() {
      return new Promise(function (resolve, reject) {
        try { c.toBlob(function (b) { b ? resolve(b) : reject(new Error("blob")); }, "image/jpeg", 0.9); }
        catch (err) { reject(err); }
      });
    }
    drawAll(!!poster);
    // Locandina di un altro sito che non si lascia copiare: storia senza locandina.
    return toBlob().catch(function () { drawAll(false); return toBlob(); });
  });
}

// "La storia di oggi" (e del weekend): le serate in un'immagine per Instagram,
// con in alto fino a 3 locandine affiancate (8/12: prima era solo testo, mezza vuota).
export function dayStoryBlob(opt) {
  opt = opt || {};
  var all = (opt.items || visibleEvents()).filter(function (e) { return e && e.title && e.kind !== "demo"; });
  var films = opt.items ? [] : all.filter(function (e) { return e.section === "cinema"; });
  var rest = all.filter(function (e) { return e.section !== "cinema"; });
  if (!opt.items) rest.sort(function (a, b) { return String(eventTime(a) || "99").localeCompare(String(eventTime(b) || "99")); });
  var withPic = rest.filter(function (e) { return safeUrl(e.localImage || e.image); }).slice(0, 3);
  var picLoads = withPic.map(function (e) {
    var src = safeUrl(e.localImage || e.image);
    return loadImg(src, /^https?:/i.test(src) && src.indexOf(location.origin) !== 0);
  });
  return Promise.all([loadImg("wordmark.svg?v=1", false)].concat(picLoads)).then(function (res) {
    var logo = res[0], pics = res.slice(1).filter(Boolean);
    var W = 1080, H = 1920, c = document.createElement("canvas");
    c.width = W; c.height = H;
    var ctx = c.getContext("2d");
    ctx.fillStyle = "#0A0A0A"; ctx.fillRect(0, 0, W, H);
    if (logo) {
      var lh = 60, lw = logo.width && logo.height ? lh * logo.width / logo.height : lh * 5.39;
      ctx.drawImage(logo, 72, 132, lw, lh);
    }
    ctx.textBaseline = "top";
    ctx.fillStyle = "#F26B3A"; ctx.font = "800 34px " + STORY_FONT;
    var d = opt.when || weekendDay(romeToday(), true); d = d.charAt(0).toUpperCase() + d.slice(1);
    ctx.fillText(d.toUpperCase(), 72, 280);
    var headTxt = opt.head || t("dayHead"), hs = 112;
    ctx.font = "900 " + hs + "px " + STORY_FONT;
    while (hs > 60 && ctx.measureText(headTxt).width > W - 144) { hs -= 4; ctx.font = "900 " + hs + "px " + STORY_FONT; }
    ctx.fillStyle = "#F5F5F5";
    ctx.fillText(headTxt, 72, 328 + (112 - hs) / 2);
    var y = 500, bottom = 1700, shown = 0;
    function drawPics() {
      if (!pics.length) return;
      var gap = 24, n = pics.length, pw = (W - 144 - gap * (n - 1)) / n, ph = Math.min(pw * 1.25, 420);
      pics.forEach(function (im, i) {
        var x = 72 + i * (pw + gap);
        ctx.save(); roundRect(ctx, x, y, pw, ph, 24); ctx.clip();
        ctx.fillStyle = "#1C1C1C"; ctx.fillRect(x, y, pw, ph);
        var r = Math.max(pw / im.width, ph / im.height);
        ctx.drawImage(im, x + (pw - im.width * r) / 2, y + (ph - im.height * r) / 2, im.width * r, im.height * r);
        ctx.restore();
      });
      y += ph + 36;
    }
    try { drawPics(); } catch (err) { /* locandina non disegnabile: solo testo */ }
    function row(time, title, where) {
      ctx.font = "800 44px " + STORY_FONT;
      var lines = wrapLines(ctx, title, W - 144 - 170, 2);
      var h = 26 + lines.length * 54 + (where ? 48 : 0) + 26;
      if (y + h > bottom) return false;
      ctx.fillStyle = "#2A2A2A"; ctx.fillRect(72, y, W - 144, 2);
      var yy = y + 26;
      ctx.fillStyle = "#F26B3A"; ctx.font = "800 " + (String(time).length > 5 ? 34 : 44) + "px " + STORY_FONT; if (time) ctx.fillText(time, 72, yy + 4);
      ctx.fillStyle = "#F5F5F5"; ctx.font = "800 44px " + STORY_FONT;
      lines.forEach(function (l) { ctx.fillText(l, 242, yy); yy += 54; });
      if (where) { ctx.fillStyle = "#A8A8A8"; ctx.font = "500 34px " + STORY_FONT; ctx.fillText(wrapLines(ctx, where, W - 144 - 170, 1)[0], 242, yy + 4); }
      y += h;
      return true;
    }
    if (films.length) bottom -= 140;
    for (var i = 0; i < rest.length; i++) {
      var e = rest[i];
      var tm = opt.items ? weekendDay(e.day).replace(/\.$/, "").toUpperCase() : eventTime(e);
      var wh = String(e.where || "").split(/\s[—–-]\s|,/)[0];
      if (opt.items && eventTime(e)) wh = eventTime(e) + " · " + wh;
      if (!row(tm, e.title, wh)) break;
      shown++;
    }
    var left = rest.length - shown;
    if (films.length) { bottom += 140; row("", t("dayCinema").replace("{n}", films.length), ""); }
    if (left > 0) {
      ctx.fillStyle = "#A8A8A8"; ctx.font = "600 36px " + STORY_FONT;
      ctx.fillText(left === 1 ? t("dayMoreOne") : t("dayMore").replace("{n}", left), 72, y + 30); y += 80;
    }
    ctx.fillStyle = "#2A2A2A"; ctx.fillRect(72, y, W - 144, 2);
    var cy = y + 60, cta = t("storyMore");
    ctx.font = "800 44px " + STORY_FONT; var cw = ctx.measureText(cta).width + 80;
    roundRect(ctx, 72, cy, cw, 96, 48); ctx.fillStyle = "#F26B3A"; ctx.fill();
    ctx.textBaseline = "middle"; ctx.fillStyle = "#0A0A0A"; ctx.fillText(cta, 112, cy + 49);
    ctx.textBaseline = "top"; ctx.fillStyle = "#8A8A8A"; ctx.font = "600 34px " + STORY_FONT;
    ctx.fillText("kairosolbia.it", 72, cy + 130);
    return new Promise(function (resolve, reject) {
      try { c.toBlob(function (b) { b ? resolve(b) : reject(new Error("blob")); }, "image/jpeg", 0.9); }
      catch (err) { reject(err); }
    });
  });
}
