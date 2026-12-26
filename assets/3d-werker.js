/*
 * Worker für den 3D-Betrachter: liest Modelldateien im Hintergrund, damit die Seite nicht stockt.
 * Nachricht: { dateien: [{ name, daten: ArrayBuffer }] } -> Antwort: { modelle, fehler } (Arrays werden übertragen, nicht kopiert)
 */
/* global importScripts, Formate3D */
importScripts('3d-gcode.js', '3d-formate.js');
self.onmessage = function (ev) {
  const dateien = ev.data && ev.data.dateien;
  if (!Array.isArray(dateien)) return;
  Formate3D.lesen(dateien).then(function (r) {
    const weg = [];
    r.modelle.forEach(function (m) {
      m.teile.forEach(function (t) {
        ['pos', 'nor', 'farbe', 'uv'].forEach(function (k) { if (t[k] && weg.indexOf(t[k].buffer) < 0) weg.push(t[k].buffer); });
      });
      if (m.gcode) ['strecke', 'mass', 'typ', 'werkzeug', 'tempo', 'fahrten', 'fahrtNach'].forEach(function (k) { weg.push(m.gcode[k].buffer); });
    });
    self.postMessage({ nr: ev.data.nr, ok: true, modelle: r.modelle, fehler: r.fehler }, weg);
  }).catch(function (e) { self.postMessage({ nr: ev.data.nr, ok: false, fehler: [e && e.message || 'Unbekannter Fehler beim Lesen.'] }); });
};
