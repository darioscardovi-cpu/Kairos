// Kairos · telefono.js (21/12): il riquadro «Metti Kairos sul telefono».
// Secondo pezzo staccato da app.js. È un modulo: app.js lo scarica dopo 4 secondi.
// Se non si scarica, l'app funziona lo stesso (senza il riquadro).
//
// Cosa usa dall'app: lo riceve con collega(), tutto qui sotto e niente altro.
// Cosa offre: mostra(), nascondi(giorni), pronto() (Chrome ha il tasto Installa).

let app = null;
export function collega(ponte) { app = ponte; }

const KEY = "kairos-install-hide";

function installata() {
  try { if (window.matchMedia("(display-mode: standalone)").matches) return true; } catch (err) {}
  return window.navigator.standalone === true;
}
function nascosto() {
  try { return Number(localStorage.getItem(KEY) || 0) > Date.now(); } catch (err) { return false; }
}

export function nascondi(giorni) {
  try { localStorage.setItem(KEY, String(Date.now() + giorni * 86400000)); } catch (err) {}
  const box = document.getElementById("inst");
  if (box) box.remove();
}

// Chrome rende disponibile il tasto Installa dopo: il riquadro già aperto lo usa.
export function pronto() {
  const go = document.querySelector("#inst .inst-go");
  if (go) go.textContent = app.t("instGo");
}

export function mostra() {
  if (installata() || nascosto() || document.getElementById("inst")) return;
  const t = app.t, el = app.el, IS_IOS = app.IS_IOS;
  const android = /Android/i.test(navigator.userAgent);
  if (!IS_IOS && !android) return; // su computer non serve
  const box = el("div", "inst");
  box.id = "inst";
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", t("instT"));
  const img = el("img");
  img.src = "apple-touch-icon.png?v=6";
  img.alt = "";
  box.appendChild(img);
  const txt = el("div", "inst-txt");
  txt.appendChild(el("div", "inst-t", t("instT")));
  const sub = el("div", "inst-s");
  if (IS_IOS) {
    // Testo fisso dell'app (non dati delle serate): può contenere <b> e l'icona.
    sub.innerHTML = t("instIos").replace("{S}", '<span class="inst-ico">' + app.SHARE_SVG.replace('stroke="currentColor"', 'stroke="#4DA3FF"') + "</span>");
  } else {
    sub.textContent = t("instA");
  }
  txt.appendChild(sub);
  box.appendChild(txt);
  if (!IS_IOS) {
    const go = el("button", "inst-go", app.prompt() ? t("instGo") : t("instHow"));
    go.type = "button";
    go.addEventListener("click", function () {
      app.trackPath("installa/tocco");
      const p = app.prompt();
      if (p) {
        p.prompt();
        p.userChoice.then(function (choice) {
          if (choice && choice.outcome === "accepted") nascondi(365);
        }).catch(function () {});
        app.usato();
      } else {
        location.href = "installa.html";
      }
    });
    box.appendChild(go);
  }
  const x = el("button", "inst-x", "×");
  x.type = "button";
  x.setAttribute("aria-label", t("instClose"));
  x.addEventListener("click", function () { app.trackPath("installa/chiuso"); nascondi(14); });
  box.appendChild(x);
  document.body.appendChild(box);
  app.trackPath("installa/mostrato");
}
