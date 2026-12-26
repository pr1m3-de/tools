/*
 * 3D-Modelle zwischen Seiten weitergeben (3D-Betrachter <-> Druckkosten-Rechner)
 * ================================================================================
 * Uebergabe3D.senden(ziel, { modelle, von }) -> Promise;  danach die Zielseite mit Uebergabe3D.adresse(pfad) öffnen
 * Uebergabe3D.erwartet() -> true, wenn die Seite so geöffnet wurde (der Zusatz verschwindet aus der Adresse)
 * Uebergabe3D.holen(ziel) -> Promise<{ modelle, von } | null>; das Paket wird dabei gelöscht
 *   ziel: 'betrachter' oder 'druckkosten';  Modelle wie aus Formate3D.lesen
 * Das Paket liegt nur kurz in IndexedDB dieses Browsers und geht nie über das Netz. Liegen gebliebene Pakete
 * werden nach einer Stunde beim nächsten Zugriff gelöscht.
 */
(function () {
  'use strict';
  const DB = '3d-uebergabe', FACH = 'pakete', FRIST = 3600000, MAX = 1.5e9;
  const GCODE = ['n', 'strecke', 'mass', 'typ', 'werkzeug', 'tempo', 'fahrten', 'fahrtNach', 'schichtStart', 'schichtZ', 'filament', 'zeitRoh', 'tDuese', 'tBett', 'mitTyp', 'info', 'teil', 'alles'];

  function oeffnen() {
    return new Promise(function (ok, nein) {
      if (!window.indexedDB) { nein(new Error('Dieser Browser hat keinen Zwischenspeicher.')); return; }
      const a = indexedDB.open(DB, 1);
      a.onupgradeneeded = function () { a.result.createObjectStore(FACH); };
      a.onsuccess = function () { ok(a.result); };
      a.onerror = function () { nein(a.error || new Error('Zwischenspeicher gesperrt.')); };
    });
  }
  function vorgang(arbeit) {
    return oeffnen().then(function (db) {
      return new Promise(function (ok, nein) {
        const t = db.transaction(FACH, 'readwrite'); let r = null;
        arbeit(t.objectStore(FACH), function (w) { r = w; });
        t.oncomplete = function () { db.close(); ok(r); };
        t.onerror = t.onabort = function () { db.close(); nein(t.error || new Error('Zwischenspeicher voll.')); };
      });
    });
  }
  function kurz(t, n) { return String(t === undefined || t === null ? '' : t).slice(0, n); }
  function feld(a, teiler) { return a instanceof Float32Array && a.length % teiler === 0 ? a : null; }
  function vier(g) { return Array.isArray(g) && g.length >= 3 && g.every(function (x) { return typeof x === 'number' && isFinite(x); }) ? g.slice(0, 4) : [0.72, 0.74, 0.78, 1]; }
  // Nur bekannte Angaben mit passendem Typ durchlassen (beim Senden und beim Holen)
  function sauber(m) {
    if (!m || typeof m !== 'object') return null;
    const r = { name: kurz(m.name || 'Modell', 120), format: kurz(m.format, 40), einheit: ['mm', 'cm', 'm', 'in'].indexOf(m.einheit) >= 0 ? m.einheit : 'mm', oben: m.oben === 'y' ? 'y' : 'z', hinweise: (Array.isArray(m.hinweise) ? m.hinweise : []).slice(0, 6).map(function (h) { return kurz(h, 400); }), teile: [] };
    (Array.isArray(m.teile) ? m.teile : []).forEach(function (t) {
      const pos = t && !t.aus && feld(t.pos, t.punkte ? 3 : 9); if (!pos || !pos.length) return;
      const n = pos.length / 3, passt = function (a, k) { const f = feld(a, k); return f && f.length === n * k ? f : null; }, x = t.textur;
      r.teile.push({ name: kurz(t.name || 'Teil', 120), pos: pos, nor: passt(t.nor, 3), farbe: passt(t.farbe, 3), uv: passt(t.uv, 2), grund: vier(t.grund), textur: x && x.daten instanceof ArrayBuffer && /^image\/[a-z+]+$/.test(x.mime) ? { daten: x.daten, mime: x.mime } : null, punkte: !!t.punkte });
    });
    const g = m.gcode;
    if (g && g.strecke instanceof Float32Array && g.mass instanceof Float32Array && g.schichtZ instanceof Float32Array && g.schichtStart instanceof Uint32Array && g.info && g.teil && g.alles && g.n * 6 === g.strecke.length) { r.gcode = {}; GCODE.forEach(function (k) { r.gcode[k] = g[k]; }); }
    return r.teile.length || r.gcode ? r : null;
  }
  function paket(p) { const l = (p && Array.isArray(p.modelle) ? p.modelle : []).slice(0, 200).map(sauber).filter(Boolean); return l.length ? { modelle: l, von: kurz(p.von, 80) } : null; }
  function groesse(p) { let s = 0; p.modelle.forEach(function (m) { m.teile.forEach(function (t) { ['pos', 'nor', 'farbe', 'uv'].forEach(function (k) { if (t[k]) s += t[k].byteLength; }); if (t.textur) s += t.textur.daten.byteLength; }); if (m.gcode) s += m.gcode.strecke.byteLength * 2; }); return s; }

  function senden(ziel, p) {
    const q = paket(p);
    if (!q) return Promise.reject(new Error('Kein Modell zum Weitergeben.'));
    if (groesse(q) > MAX) return Promise.reject(new Error('Das Modell ist zu groß zum Weitergeben. Bitte die Datei auf der anderen Seite direkt öffnen.'));
    return vorgang(function (f) { f.clear(); f.put({ zeit: Date.now(), paket: q }, ziel); });
  }
  function holen(ziel) {
    return vorgang(function (f, fertig) {
      const a = f.get(ziel);
      a.onsuccess = function () { const w = a.result; f.clear(); fertig(w && Date.now() - w.zeit < FRIST ? w.paket : null); };
    }).then(paket);
  }
  let da = null;
  function erwartet() {
    if (da !== null) return da;
    da = /[?&]modell=uebergabe(&|$)/.test(location.search);
    if (da) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* egal */ } }
    return da;
  }
  window.Uebergabe3D = { senden: senden, holen: holen, erwartet: erwartet, adresse: function (pfad) { return pfad + '?modell=uebergabe'; } };
})();
