/* Kairos: service worker. Prima prova sempre la rete (gli eventi devono essere quelli
   di oggi); tiene una copia dell'ultima versione scaricata solo per quando manca la
   connessione: così senza rete si vede l'ultima lista invece di una pagina vuota. */
// v2 (9/12, privacy e note legali): le copie vecchie (modulo Prenota con la casella) si buttano.
// Le pagine, comprese privacy.html e note-legali.html, si prendono sempre prima dalla rete.
var CACHE = "kairos-v2";
var MAX_IMG = 80; // locandine tenute per l'uso senza rete

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("kairos-") === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return caches.open(CACHE); }).then(function (c) {
    // Le copie con l'ora nell'indirizzo (?t=…) non si ritrovavano più e si accumulavano: via (26/12).
    return c.keys().then(function (reqs) {
      return Promise.all(reqs.filter(function (r) { return /[?&]t=\d+(&|$)/.test(r.url) || /docs\.google\.com/.test(r.url); })
        .map(function (r) { return c.delete(r); }));
    });
  }).then(function () { return self.clients.claim(); }));
});

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Kairos · offline</title>' +
    '<style>@font-face{font-family:"Kairos Inter";src:url("/fonts/Inter-Regular.woff") format("woff");font-weight:400}' +
    '@font-face{font-family:"Kairos Inter";src:url("/fonts/Inter-ExtraBold.woff") format("woff");font-weight:700 800}</style>' +
    '<body style="background:#0A0A0A;color:#F5F5F5;font-family:\'Kairos Inter\',system-ui,sans-serif;padding:40px 20px">' +
    '<svg xmlns="http://www.w3.org/2000/svg" height="24" style="display:block;height:24px;width:auto;margin:0 0 28px" viewBox="0 0 392.5 75.2" role="img" aria-label="Kairos"><g transform="translate(0 1.2)"><path fill="#F5F5F5" d="M3.90625 72.75390625H24.21875V55.859375L33.056640625 45.01953125L49.658203125 72.75390625H72.900390625L46.142578125 31.25L71.533203125 0.0H48.046875L33.59375 18.701171875C30.46875 22.75390625 27.34375 26.7578125 24.21875 30.810546875V0.0H3.90625Z M72.900390625 72.75390625H95.1171875L98.681640625 60.791015625H122.998046875L126.46484375 72.75390625H149.31640625L124.658203125 0.0H97.314453125ZM103.369140625 45.166015625 103.564453125 44.53125C106.201171875 35.7421875 108.642578125 27.24609375 111.03515625 18.408203125C113.37890625 27.24609375 115.771484375 35.7421875 118.310546875 44.53125L118.505859375 45.166015625Z M173.53515625 0.0H153.22265625V72.75390625H173.53515625Z M181.34765625 72.75390625H201.66015625V50.0H210.7421875L221.630859375 72.75390625H242.7734375L229.443359375 45.60546875C236.5234375 41.40625 240.52734375 34.423828125 240.52734375 25.390625C240.52734375 9.814453125 229.638671875 0.0 212.255859375 0.0H181.34765625ZM201.66015625 34.27734375V16.50390625H210.7421875C216.845703125 16.50390625 220.703125 20.068359375 220.703125 25.390625C220.703125 30.712890625 216.845703125 34.27734375 210.7421875 34.27734375Z M358.369140625 73.92578125C378.095703125 73.92578125 389.375 65.234375 389.375 50.0C389.375 38.37890625 382.294921875 31.93359375 365.595703125 28.857421875L359.736328125 27.783203125C352.16796875 26.416015625 348.896484375 24.560546875 348.896484375 21.09375C348.896484375 17.431640625 352.900390625 14.84375 358.61328125 14.84375C364.66796875 14.84375 368.720703125 17.96875 369.208984375 23.046875H387.861328125C387.373046875 7.8125 376.38671875 -1.171875 358.22265625 -1.171875C340.546875 -1.171875 328.486328125 8.251953125 328.486328125 22.0703125C328.486328125 32.861328125 336.103515625 40.33203125 350.166015625 43.017578125L357.392578125 44.384765625C365.595703125 45.947265625 369.306640625 47.998046875 369.306640625 51.513671875C369.306640625 55.322265625 365.009765625 57.91015625 358.61328125 57.91015625C351.240234375 57.91015625 346.6015625 54.443359375 346.30859375 48.53515625H327.119140625C327.119140625 64.892578125 338.203125 73.92578125 358.369140625 73.92578125Z"/><circle cx="284.0" cy="35.8" r="37.0" fill="#F26B3A"/></g></svg>' +
    '<h1 style="font-size:22px">Sei offline</h1><p>Kairos ha bisogno di internet per mostrarti gli eventi di oggi. Riprova appena sei connesso.</p></body></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

// Cosa vale la pena tenere: le pagine e i file di Kairos, gli eventi, le locandine.
function keep(url, req) {
  if (req.method !== "GET") return false;
  if (url.origin === self.location.origin) {
    return !/\/e\//.test(url.pathname) && !/\.ics$/.test(url.pathname);
  }
  return false; // i fogli Google: senza rete bastano gli eventi già salvati
}

function trimImages(cache) {
  return cache.keys().then(function (reqs) {
    var imgs = reqs.filter(function (r) { return /\/data\/img\//.test(r.url); });
    return Promise.all(imgs.slice(0, Math.max(0, imgs.length - MAX_IMG)).map(function (r) { return cache.delete(r); }));
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (!keep(url, req)) return;
  var nav = req.mode === "navigate";
  // La pagina principale si salva senza "?evento=…": offline si apre comunque l'ultima lista.
  var home = nav && (url.pathname === "/" || /\/index\.html$/.test(url.pathname));
  var key = home ? new Request(url.origin + url.pathname) : req;
  // «?t=» con l'ora serve solo a saltare la cache della rete: la copia si tiene una volta sola, senza.
  if (/[?&]t=\d+(&|$)/.test(url.search)) key = new Request(url.origin + url.pathname);
  // I file con ?v= e i caratteri (26/12): se il telefono li ha già si usano subito, così l'app si apre
  // prima. Intanto si riscaricano per la volta dopo. Una versione nuova ha un ?v= nuovo: si prende dalla rete.
  if (url.origin === self.location.origin && (/\.(js|css)$/.test(url.pathname) && /[?&]v=\d/.test(url.search) || /^\/fonts\//.test(url.pathname))) {
    event.respondWith(caches.open(CACHE).then(function (c) {
      return c.match(req, { ignoreVary: true }).then(function (hit) {
        var rete = fetch(req).then(function (res) {
          if (res && res.ok) event.waitUntil(c.put(req, res.clone()).catch(function () {}));
          return res;
        });
        if (!hit) return rete;
        event.waitUntil(rete.catch(function () {}));
        return hit;
      });
    }));
    return;
  }
  // La lista e la pagina (26/12): se la rete non risponde in 3 secondi e mezzo, o il sito dà errore, si usa
  // l'ultima copia salvata. Una lista rovinata non prende il posto di quella buona.
  var lista = /\/data\/events\.json$/.test(url.pathname);
  if (home || lista) {
    var salvata = caches.match(key, { ignoreVary: true });
    var rete = fetch(req).then(function (res) {
      if (!res || !res.ok) return salvata.then(function (hit) { return hit || res; });
      var copia = res.clone();
      var intera = lista ? res.clone().json().then(function (d) { return !!d && Array.isArray(d.events); }, function () { return false; }) : Promise.resolve(true);
      event.waitUntil(intera.then(function (si) {
        return si ? caches.open(CACHE).then(function (c) { return c.put(key, copia); }) : null;
      }).catch(function () {}));
      return res;
    }).catch(function (err) {
      return salvata.then(function (hit) { if (hit) return hit; if (nav) return offlinePage(); throw err; });
    });
    var attesa = new Promise(function (ok) { setTimeout(ok, 3500); }).then(function () { return salvata; })
      .then(function (hit) { return hit || rete; });
    event.respondWith(Promise.race([rete, attesa]));
    event.waitUntil(rete.catch(function () {}));
    return;
  }
  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && (res.type === "basic" || res.type === "cors")) {
        var copy = res.clone();
        event.waitUntil(caches.open(CACHE).then(function (c) {
          return c.put(key, copy).then(function () { return /\/data\/img\//.test(url.pathname) ? trimImages(c) : null; });
        }).catch(function () {}));
      }
      return res;
    }).catch(function (err) {
      return caches.match(key, { ignoreVary: true }).then(function (hit) {
        if (hit) return hit;
        if (nav) return offlinePage();
        throw err;
      });
    })
  );
});

// Notifiche (risposta del locale alla prenotazione): mostra l'avviso e al tocco apre la pagina.
self.addEventListener("push", function (event) {
  var d = {};
  try { d = event.data ? event.data.json() : {}; } catch (err) { d = { title: "Kairos", body: event.data ? event.data.text() : "" }; }
  // Le notifiche per il locale (aprono gestione.html) hanno l'icona arancio di Kairos Locali.
  var perLocale = /gestione\.html/.test(d.url || "");
  event.waitUntil(self.registration.showNotification(d.title || "Kairos", {
    body: d.body || "",
    icon: perLocale ? "icon-locali-192.png" : "icon-192.png",
    badge: "badge-96.png?v=2",
    tag: d.tag || "kairos",
    data: { url: d.url || "/" }
  }));
});
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf(url) === 0 && "focus" in list[i]) return list[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});
