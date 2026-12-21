/*
 * Offline-Speicher für die ganze Sammlung
 * ========================================
 * Seiten, Skripte, Stile und Daten: erst aus dem Netz (damit alles zusammenpasst), ohne Netz aus dem Speicher.
 * Schriften, Bilder, KaTeX: sofort aus dem Speicher, im Hintergrund aufgefrischt.
 * Große Seiten (Simulatoren, Flasher …) stehen nicht in DATEIEN, sondern in AUF_WUNSCH: Sie kommen erst in den
 * Speicher WUNSCH, wenn man es auf der Seite bestätigt (Nachricht von basis.js), und werden sonst nie gespeichert.
 * DATEIEN, AUF_WUNSCH und STAND füllt werkzeuge/bauen.js beim Bauen (nicht von Hand ändern).
 */
const STAND = 'quelle';
const SPEICHER = 'rechner-' + STAND;
// wrid von werkzeuge/bauen.js aus allen Dateien der Seite gefüllt
const DATEIEN = [
  "./"
];
// wird von werkzeuge/bauen.js gefüllt: { "pfad/seite.html": ["pfad/seite.html", "assets/nur-fuer-diese-seite.js", …] }
const AUF_WUNSCH = {};
const WUNSCH = 'auf-wunsch';
const GETEILT = 'geteilt-3d';   // an die App geteilte Dateien, die der 3D-Betrachter gleich wieder abholt
// Datei (Pfad ab der Wurzel) -> große Seite, zu der sie gehört
const WUNSCH_DATEI = {};
Object.keys(AUF_WUNSCH).forEach(function (s) { AUF_WUNSCH[s].forEach(function (d) { WUNSCH_DATEI[d] = s; }); });
function wurzelPfad(url) { const w = new URL(self.registration.scope).pathname, p = new URL(url).pathname; return p.indexOf(w) === 0 ? p.slice(w.length) : null; }
function voll(d) { return new URL(d, self.registration.scope).href; }
// Ist die große Seite auf Wunsch gespeichert? (Merkmal: die Seite selbst liegt im Speicher WUNSCH)
function gewuenscht(seite) { return caches.open(WUNSCH).then(function (c) { return c.match(voll(seite)); }).then(function (t) { return !!t; }); }
// alle Dateien einer großen Seite frisch laden und speichern; Promise mit true, wenn alle da sind
function wunschSpeichern(seite) {
  const liste = AUF_WUNSCH[seite]; if (!liste) return Promise.resolve(false);
  return caches.open(WUNSCH).then(function (c) {
    return Promise.all(liste.map(function (d) {
      return fetch(new Request(voll(d), { cache: 'reload' })).then(function (a) { if (!a.ok) return false; return Promise.resolve(sauber(a)).then(function (r) { return c.put(voll(d), r); }).then(function () { return true; }); }).catch(function () { return false; });
    }));
  }).then(function (ok) { return ok.every(Boolean); });
}
function wunschEntfernen(seite) {
  const liste = AUF_WUNSCH[seite] || [];
  return caches.open(WUNSCH).then(function (c) { return Promise.all(liste.map(function (d) { return c.delete(voll(d)); })); }).then(function () { return true; });
}
// aus dem Speicher: zu erst der automatische, dann der auf Wunsch
function ausSpeicher(anfrage, o) {
  return caches.open(SPEICHER).then(function (c) { return c.match(anfrage, o); }).then(function (t) { return t || caches.open(WUNSCH).then(function (c) { return c.match(anfrage, o); }); });
}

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
  }).then(function () { return self.clients.claim(); }).then(function () {
    // auf Wunsch gespeicherte Seiten: Fremdes entfernen, Gewünschtes auf den neuen Stand bringen
    return caches.open(WUNSCH).then(function (c) {
      return c.keys().then(function (alle) {
        const gespeichert = {};
        return Promise.all(alle.map(function (a) {
          const d = wurzelPfad(a.url);
          if (d === null || !WUNSCH_DATEI[d]) return c.delete(a);
          if (d === WUNSCH_DATEI[d]) gespeichert[d] = 1;
        })).then(function () { return Promise.all(Object.keys(gespeichert).map(wunschSpeichern)); });
      });
    }).catch(function () { /* egal */ });
  }));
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

// Ohne Netz: große Seite, die nicht auf Wunsch gespeichert wurde
function wunschOfflineSeite() {
  return new Response('<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline</title>' +
    '<body style="font-family:system-ui,sans-serif;background:#0E0F11;color:#EDEDEF;padding:32px;line-height:1.5"><h1 style="font-size:1.4rem">Diese große Seite ist nicht auf dem Gerät gespeichert</h1>' +
    '<p>Simulatoren und andere große Seiten werden nur offline gespeichert, wenn man es auf der Seite mit „Offline speichern“ bestätigt. Bitte mit Netz öffnen und dort speichern.</p><p><a style="color:#C3E27A" href="' + voll('') + '">Zur Startseite</a></p></body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

self.addEventListener('fetch', function (ev) {
  const anfrage = ev.request;
  // Teilen an die App (Handy): Dateien für den 3D-Betrachter kurz ablegen und die Seite öffnen
  if (anfrage.method === 'POST' && /\/3d-betrachter\.html$/.test(new URL(anfrage.url).pathname)) {
    const ziel = new URL('3d-betrachter.html', anfrage.url).href;
    ev.respondWith(anfrage.formData().then(function (fd) {
      const dateien = fd.getAll('dateien').filter(function (f) { return f && typeof f !== 'string'; }).slice(0, 50);
      return caches.delete(GETEILT).then(function () { return caches.open(GETEILT); }).then(function (c) {
        return Promise.all(dateien.map(function (f, i) { return c.put(new Request(ziel + '?geteilt-datei=' + i + '&name=' + encodeURIComponent(f.name || 'modell')), new Response(f)); }));
      }).then(function () { return Response.redirect(ziel + '?geteilt=' + dateien.length, 303); });
    }).catch(function () { return Response.redirect(ziel, 303); }));
    return;
  }
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== self.location.origin) return;
  const pfad = new URL(anfrage.url).pathname;
  const seite = anfrage.mode === 'navigate' || (anfrage.headers.get('accept') || '').indexOf('text/html') >= 0;
  // Dateien großer Seiten: immer zuerst das Netz; gespeichert wird nur, wenn die Seite auf Wunsch gespeichert ist
  const rel = wurzelPfad(anfrage.url), gross = rel !== null ? WUNSCH_DATEI[rel] : null;
  if (gross) {
    ev.respondWith(fetch(anfrage).then(function (a) {
      if (a.ok && a.type === 'basic') { const k = a.clone(); gewuenscht(gross).then(function (ja) { if (!ja) return; return Promise.all([caches.open(WUNSCH), sauber(k)]).then(function (x) { return x[0].put(voll(rel), x[1]); }); }).catch(function () { /* egal */ }); }
      return sauber(a);
    }).catch(function () {
      return caches.open(WUNSCH).then(function (c) { return c.match(voll(rel)); }).then(function (t) { return t || (seite ? wunschOfflineSeite() : Response.error()); });
    }));
    return;
  }
  // Seiten, Skripte, Stile, Daten und Aufgabenblätter: zuerst das Netz, damit Seite und Skripte immer zusammenpassen;
  // ohne Netz der Speicher. Nur Schriften, Bilder und KaTeX kommen sofort aus dem Speicher.
  const netzZuerst = seite || /\.(js|css|json|md|webmanifest)$/.test(pfad) && pfad.indexOf('/assets/katex/') < 0;
  if (netzZuerst) {
    ev.respondWith(fetch(anfrage).then(function (a) {
      if (a.ok) { merken(anfrage, a); return sauber(a); }
      return ausSpeicher(anfrage, { ignoreSearch: true }).then(function (t) { return t || sauber(a); });
    }).catch(function () {
      return ausSpeicher(anfrage, { ignoreSearch: true }).then(function (t) { return t || (seite ? offlineSeite() : Response.error()); });
    }));
    return;
  }
  ev.respondWith(ausSpeicher(anfrage).then(function (treffer) {
    const frisch = fetch(anfrage).then(function (a) { merken(anfrage, a); return a; })
      .catch(function () { return treffer || ausSpeicher(anfrage, { ignoreSearch: true }).then(function (t) { return t || Response.error(); }); });
    return treffer || frisch;
  }));
});

// Nachrichten aus basis.js: Notausgang (Offline-Speicher leeren) und große Seiten auf Wunsch speichern oder entfernen.
// Antwort über den mitgeschickten Kanal: { ok: true/false, gespeichert: true/false }
self.addEventListener('message', function (ev) {
  if (ev.data === 'speicher-leeren') { ev.waitUntil(caches.keys().then(function (n) { return Promise.all(n.map(function (x) { return caches.delete(x); })); })); return; }
  const d = ev.data, antwort = ev.ports && ev.ports[0];
  if (!d || typeof d !== 'object' || typeof d.seite !== 'string' || !AUF_WUNSCH[d.seite] || !antwort) return;
  const arbeit = d.art === 'wunsch-speichern' ? wunschSpeichern(d.seite).then(function (ok) { return ok ? { ok: true, gespeichert: true } : wunschEntfernen(d.seite).then(function () { return { ok: false, gespeichert: false }; }); })
    : d.art === 'wunsch-entfernen' ? wunschEntfernen(d.seite).then(function () { return { ok: true, gespeichert: false }; })
      : d.art === 'wunsch-stand' ? gewuenscht(d.seite).then(function (ja) { return { ok: true, gespeichert: ja }; }) : null;
  if (!arbeit) return;
  ev.waitUntil(arbeit.catch(function () { return { ok: false, gespeichert: false }; }).then(function (r) { antwort.postMessage(r); }));
});
