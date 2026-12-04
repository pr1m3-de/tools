/*
 * Offline-Speicher für die ganze Sammlung
 * ========================================
 * Seiten, Skripte, Stile und Daten: erst aus dem Netz (damit alles zusammenpasst), ohne Netz aus dem Speicher.
 * Schriften, Bilder, KaTeX: sofort aus dem Speicher, im Hintergrund aufgefrischt.
 * DATEIEN und STAND füllt werkzeuge/bauen.js beim Bauen (nicht von Hand ändern).
 */
const STAND = 'quelle';
const SPEICHER = 'rechner-' + STAND;
// wird von werkzeuge/bauen.js aus allen Dateien der Seite gefüllt
const DATEIEN = [
  "./"
];

// Beim Installieren am Browser-Speicher vorbei laden: sonst landen bis zu 10 min alte Dateien (oder ein altes 404) im App-Speicher.
// Jede Datei einzeln: scheitert eine (Funkloch, Zeitüberschreitung), wird die neue Version trotzdem aktiv; die fehlende
// Datei kommt dann beim ersten Aufruf aus dem Netz. Früher blieb das Gerät in diesem Fall auf der alten Version hängen.
self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(SPEICHER).then(function (c) {
    return Promise.all(DATEIEN.map(function (d) {
      return fetch(new Request(d, { cache: 'reload' })).then(function (a) { if (a.ok) return Promise.resolve(sauber(a)).then(function (r) { return c.put(d, r); }); }).catch(function () { /* fehlt eben */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n.indexOf('rechner-') === 0 && n !== SPEICHER; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// Umgeleitete Antworten neu verpacken: Safari lädt eine Seite nicht, wenn der Offline-Speicher eine Umleitung zurückgibt
function sauber(a) {
  if (!a || !a.redirected) return a;
  return a.blob().then(function (b) { return new Response(b, { status: a.status, statusText: a.statusText, headers: a.headers }); });
}
function merken(anfrage, a) {
  if (a && a.ok && a.type === 'basic') { const kopie = a.clone(); Promise.all([caches.open(SPEICHER), sauber(kopie)]).then(function (x) { return x[0].put(anfrage, x[1]); }).catch(function () { /* Speicher voll */ }); }
}
// Ohne Netz und ohne gespeicherte Fassung: kurzer Hinweis statt einer fremden Seite
function offlineSeite() {
  return new Response('<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline</title>' +
    '<body style="font-family:system-ui,sans-serif;background:#0E0F11;color:#EDEDEF;padding:32px;line-height:1.5"><h1 style="font-size:1.4rem">Diese Seite ist noch nicht auf dem Gerät gespeichert</h1>' +
    '<p>Ohne Internet können nur Seiten geöffnet werden, die schon einmal geladen wurden. Bitte später mit Netz erneut versuchen.</p><p><a style="color:#C3E27A" href="./">Zur Startseite</a></p></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', function (ev) {
  const anfrage = ev.request;
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== self.location.origin) return;
  const pfad = new URL(anfrage.url).pathname;
  const seite = anfrage.mode === 'navigate' || (anfrage.headers.get('accept') || '').indexOf('text/html') >= 0;
  // Seiten, Skripte, Stile, Daten und Aufgabenblätter: zuerst das Netz, damit Seite und Skripte immer zusammenpassen;
  // ohne Netz der Speicher. Nur Schriften, Bilder und KaTeX kommen sofort aus dem Speicher.
  const netzZuerst = seite || /\.(js|css|json|md|webmanifest)$/.test(pfad) && pfad.indexOf('/assets/katex/') < 0;
  if (netzZuerst) {
    ev.respondWith(fetch(anfrage).then(function (a) {
      if (a.ok) { merken(anfrage, a); return sauber(a); }
      return caches.match(anfrage, { ignoreSearch: true }).then(function (t) { return t || sauber(a); });
    }).catch(function () {
      return caches.match(anfrage, { ignoreSearch: true }).then(function (t) { return t || (seite ? offlineSeite() : Response.error()); });
    }));
    return;
  }
  ev.respondWith(caches.match(anfrage).then(function (treffer) {
    const frisch = fetch(anfrage).then(function (a) { merken(anfrage, a); return a; })
      .catch(function () { return treffer || caches.match(anfrage, { ignoreSearch: true }).then(function (t) { return t || Response.error(); }); });
    return treffer || frisch;
  }));
});

// Notausgang aus der Seite (basis.js): Offline-Speicher leeren
self.addEventListener('message', function (ev) {
  if (ev.data === 'speicher-leeren') ev.waitUntil(caches.keys().then(function (n) { return Promise.all(n.map(function (x) { return caches.delete(x); })); }));
});
