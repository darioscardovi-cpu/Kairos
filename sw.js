/* Kairos: service worker. Prima prova sempre la rete (gli eventi devono essere quelli
   di oggi); tiene una copia dell'ultima versione scaricata solo per quando manca la
   connessione: così senza rete si vede l'ultima lista invece di una pagina vuota. */
var CACHE = "kairos-v1";
var MAX_IMG = 80; // locandine tenute per l'uso senza rete

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("kairos-") === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function offlinePage() {
  return new Response(
    '<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Kairos · offline</title><body style="background:#0A0A0A;color:#F5F5F5;font-family:system-ui,sans-serif;padding:40px 20px">' +
    '<h1 style="font-size:22px">Sei offline</h1><p>Kairos ha bisogno di internet per mostrarti gli eventi di oggi. Riprova appena sei connesso.</p></body></html>',
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

// Cosa vale la pena tenere: le pagine e i file di Kairos, gli eventi, le locandine e i fogli Google.
function keep(url, req) {
  if (req.method !== "GET") return false;
  if (url.origin === self.location.origin) {
    return !/\/e\//.test(url.pathname) && !/\.ics$/.test(url.pathname);
  }
  return url.hostname === "docs.google.com" && /output=csv/.test(url.search);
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
  event.waitUntil(self.registration.showNotification(d.title || "Kairos", {
    body: d.body || "",
    icon: "icon-192.png",
    badge: "favicon-48.png",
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
