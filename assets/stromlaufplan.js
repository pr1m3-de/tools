/*
 * Stromlaufplan-Editor (Schütz- und Relaistechnik)
 * =================================================
 * Freies Zeichnen von Stromlaufplänen in aufgelöster Darstellung nach DIN EN 61082 mit
 * Schaltzeichen nach DIN EN 60617, Betriebsmittelkennzeichen nach DIN EN IEC 81346-2,
 * Strompfaden, automatischen Anschlussbezeichnungen (DIN EN 50005/50012/50013), Kontaktspiegel,
 * Querverweisen, mehreren Blättern, Schriftfeld, Listen, Prüfung und einer Simulation.
 * Koordinaten: Raster 5 mm, Blatt A3 quer (420 × 297 mm).
 */
(function () {
  'use strict';
  const SPEICHER = 'stromlaufplan-1';
  const G = 5;                                   // Raster in mm
  const BW = 420, BH = 297, RX0 = 20, RX1 = 410, RY0 = 10, RY1 = 287, SF = 262, KOPF = 16;
  const PX0 = 30, PB = 20, PFADE = 19;            // Strompfade
  const KS_Y = 236;                               // Kontaktspiegel-Band
  const XMAX = 84, YMAX = 58;                     // Rasterpunkte
  const SCHRIFT = 'Arial, Helvetica, sans-serif';
  const $ = function (id) { return document.getElementById(id); };
  function el(tag, klasse, text) { const k = document.createElement(tag); if (klasse) k.className = klasse; if (text !== undefined && text !== null) k.textContent = text; return k; }
  const runde = function (x, n) { const f = Math.pow(10, n || 0); return Math.round(x * f) / f; };
  const esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const zahl = function (x, n) { return isFinite(x) ? runde(x, n || 0).toFixed(n || 0).replace('.', ',') : '–'; };
  let idZaehler = 0;
  function neueId(p) { idZaehler++; return p + Date.now().toString(36).slice(-4) + idZaehler.toString(36); }
  function heute() { const d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }

  // ---------- Zeichenhilfen (mm) ----------
  function T(x, y, text, o) {
    o = o || {};
    return '<text x="' + runde(x, 2) + '" y="' + runde(y, 2) + '" font-size="' + (o.gr || 2.5) + '"' + (o.ausr ? ' text-anchor="' + o.ausr + '"' : '') + (o.fett ? ' font-weight="700"' : '') + ' fill="' + (o.farbe || '#000') + '" font-family="' + SCHRIFT + '"' + (o.mitte ? ' dominant-baseline="central"' : '') + '>' + esc(text) + '</text>';
  }
  const L = function (x1, y1, x2, y2, o) { o = o || {}; return '<line x1="' + runde(x1, 2) + '" y1="' + runde(y1, 2) + '" x2="' + runde(x2, 2) + '" y2="' + runde(y2, 2) + '" stroke="' + (o.farbe || 'currentColor') + '" stroke-width="' + (o.st || 0.35) + '"' + (o.strich ? ' stroke-dasharray="' + o.strich + '"' : '') + ' stroke-linecap="round"/>'; };
  const RE = function (x, y, w, h, o) { o = o || {}; return '<rect x="' + runde(x, 2) + '" y="' + runde(y, 2) + '" width="' + runde(w, 2) + '" height="' + runde(h, 2) + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.farbe || 'currentColor') + '" stroke-width="' + (o.st || 0.35) + '"/>'; };
  const KR = function (x, y, r, o) { o = o || {}; return '<circle cx="' + runde(x, 2) + '" cy="' + runde(y, 2) + '" r="' + r + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.farbe || 'currentColor') + '" stroke-width="' + (o.st || 0.35) + '"/>'; };
  const PF = function (d, o) { o = o || {}; return '<path d="' + d + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.farbe || 'currentColor') + '" stroke-width="' + (o.st || 0.35) + '"' + (o.strich ? ' stroke-dasharray="' + o.strich + '"' : '') + ' stroke-linejoin="round"/>'; };

  // Kontaktteile: x = Lage der Kontaktlinie, zu = geschlossen gezeichnet
  function schliesserTeil(x, zu, f) {
    return L(x, 0, x, 3.5, { farbe: f }) + L(x, 6.5, x, 10, { farbe: f }) + (zu ? L(x, 6.5, x - 0.5, 3.2, { farbe: f, st: 0.45 }) : L(x, 6.5, x - 2.4, 3.0, { farbe: f }));
  }
  function oeffnerTeil(x, zu, f) {
    return L(x, 0, x, 3.5, { farbe: f }) + L(x, 3.5, x + 2.2, 3.5, { farbe: f }) + L(x, 6.5, x, 10, { farbe: f }) + (zu ? L(x, 6.5, x + 2.45, 3.05, { farbe: f, st: 0.45 }) : L(x, 6.5, x + 3.1, 4.9, { farbe: f }));
  }
  function verzoegerung(x, y, art, f) {   // „Fallschirm“ an der Schaltstange
    return L(x, y, x - 2.2, y, { farbe: f }) + PF(art === 'an' ? 'M ' + (x - 2.2) + ' ' + (y - 1.3) + ' A 1.3 1.3 0 0 0 ' + (x - 2.2) + ' ' + (y + 1.3) : 'M ' + (x - 3.4) + ' ' + (y - 1.3) + ' A 1.3 1.3 0 0 1 ' + (x - 3.4) + ' ' + (y + 1.3), { farbe: f });
  }
  function betaetiger(art, xb, f) {   // gestrichelte Wirklinie vom Kontakt nach links zum Antrieb
    let s = L(xb, 5, -6, 5, { farbe: f, strich: '0.9 0.6' });
    if (art === 'druck') s += L(-6, 3.6, -6, 6.4, { farbe: f }) + L(-6, 3.6, -5.2, 3.6, { farbe: f }) + L(-6, 6.4, -5.2, 6.4, { farbe: f });
    if (art === 'dreh') s += PF('M -6.9 3.6 L -6 3.6 L -6 6.4 L -5.1 6.4', { farbe: f }) + PF('M -3.9 4.2 L -3.2 5 L -3.9 5.8', { farbe: f });
    if (art === 'pilz') s += L(-6, 3.4, -6, 6.6, { farbe: f }) + PF('M -6 3.4 A 1.8 1.6 0 0 0 -6 6.6', { farbe: f, fill: f === undefined ? 'currentColor' : f }) + PF('M -3.9 4.2 L -3.2 5 L -3.9 5.8', { farbe: f });
    if (art === 'rolle') s += PF('M -6 3.8 L -7.6 5 L -6 6.2 Z', { farbe: f });
    if (art === 'waerme') s += PF('M -7.4 6.2 L -7.4 4.4 L -6.2 4.4 L -6.2 6.2 L -5.2 6.2', { farbe: f });
    return s;
  }
  function polBlatt(x, art, zu, f) {   // ein Pol eines 3-poligen Geräts
    let s = schliesserTeil(x, zu, f);
    if (art === 'ls') s += L(x - 0.7, 2.8, x + 0.7, 4.2, { farbe: f }) + L(x + 0.7, 2.8, x - 0.7, 4.2, { farbe: f });
    if (art === 'hk') s += PF('M ' + (x) + ' 3.5 A 0.8 0.8 0 0 1 ' + (x - 0.01) + ' 3.5', { farbe: f }) + PF('M ' + (x + 0.8) + ' 2.7 A 0.8 0.8 0 0 0 ' + x + ' 3.5', { farbe: f });
    return s;
  }

  // ---------- Schaltzeichen ----------
  // pins: Anschlüsse im Raster (lokal, Drehung um 0/0), kz: Kennbuchstabe, serie: Paare für das Auftrennen von Leitungen
  const VIER = [[0, 0], [0, 2]];
  const SECHS = [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]];
  const SYM = {
    pot: { n: 'Potentialschiene', kat: 'Verbindungen', pins: [], kz: '' },
    verweis: { n: 'Potentialverweis', kat: 'Verbindungen', pins: [[0, 0]], kz: '', box: [0, -2, 9, 2] },
    klemme: { n: 'Klemme', kat: 'Verbindungen', pins: [[0, 0]], kz: 'X', box: [-1.5, -1.5, 1.5, 1.5] },
    text: { n: 'Text', kat: 'Verbindungen', pins: [], kz: '', box: [0, -3, 30, 1] },
    s_no: { n: 'Taster Schließer', kat: 'Befehlsgeber', pins: VIER, kz: 'S', hand: 'druck', box: [-7, 0, 3, 10], serie: [[0, 1]] },
    s_nc: { n: 'Taster Öffner', kat: 'Befehlsgeber', pins: VIER, kz: 'S', hand: 'druck', box: [-7, 0, 4, 10], serie: [[0, 1]] },
    r_no: { n: 'Schalter Schließer', kat: 'Befehlsgeber', pins: VIER, kz: 'S', hand: 'dreh', box: [-7.5, 0, 3, 10], serie: [[0, 1]] },
    r_nc: { n: 'Schalter Öffner', kat: 'Befehlsgeber', pins: VIER, kz: 'S', hand: 'dreh', box: [-7.5, 0, 4, 10], serie: [[0, 1]] },
    nh: { n: 'Not-Halt', kat: 'Befehlsgeber', pins: VIER, kz: 'S', hand: 'pilz', box: [-8, 0, 4, 10], serie: [[0, 1]] },
    p_no: { n: 'Positionsschalter Schließer', kat: 'Befehlsgeber', pins: VIER, kz: 'B', hand: 'rolle', box: [-8, 0, 3, 10], serie: [[0, 1]] },
    p_nc: { n: 'Positionsschalter Öffner', kat: 'Befehlsgeber', pins: VIER, kz: 'B', hand: 'rolle', box: [-8, 0, 4, 10], serie: [[0, 1]] },
    spule: { n: 'Schützspule', kat: 'Schütze und Relais', pins: VIER, kz: 'Q', box: [-4, 0, 4, 10], serie: [[0, 1]] },
    spule_an: { n: 'Zeitrelais anzugsverzögert', kat: 'Schütze und Relais', pins: VIER, kz: 'K', box: [-7, 0, 4, 10], serie: [[0, 1]] },
    spule_ab: { n: 'Zeitrelais abfallverzögert', kat: 'Schütze und Relais', pins: VIER, kz: 'K', box: [-7, 0, 4, 10], serie: [[0, 1]] },
    no: { n: 'Schließer', kat: 'Schütze und Relais', pins: VIER, kz: '', box: [-3, 0, 3, 10], serie: [[0, 1]] },
    nc: { n: 'Öffner', kat: 'Schütze und Relais', pins: VIER, kz: '', box: [-2, 0, 4, 10], serie: [[0, 1]] },
    co: { n: 'Wechsler', kat: 'Schütze und Relais', pins: [[0, 0], [0, 2], [1, 0]], kz: '', box: [-2, 0, 6, 10], serie: [[0, 1]] },
    nov: { n: 'Schließer verzögert', kat: 'Schütze und Relais', pins: VIER, kz: '', box: [-4.5, 0, 3, 10], serie: [[0, 1]] },
    ncv: { n: 'Öffner verzögert', kat: 'Schütze und Relais', pins: VIER, kz: '', box: [-4.5, 0, 4, 10], serie: [[0, 1]] },
    hk3: { n: 'Hauptkontakte 3-polig', kat: 'Schütze und Relais', pins: SECHS, kz: '', box: [-3, 0, 12, 10], serie: [[0, 1], [2, 3], [4, 5]] },
    sich: { n: 'Sicherung', kat: 'Schutz und Schalten', pins: VIER, kz: 'F', box: [-2, 0, 2, 10], serie: [[0, 1]] },
    ls1: { n: 'Leitungsschutzschalter', kat: 'Schutz und Schalten', pins: VIER, kz: 'F', box: [-9, 0, 3, 10], serie: [[0, 1]] },
    ls3: { n: 'Leitungsschutzschalter 3-polig', kat: 'Schutz und Schalten', pins: SECHS, kz: 'F', box: [-9, 0, 12, 10], serie: [[0, 1], [2, 3], [4, 5]] },
    mss: { n: 'Motorschutzschalter', kat: 'Schutz und Schalten', pins: SECHS, kz: 'Q', box: [-12, 0, 12, 10], serie: [[0, 1], [2, 3], [4, 5]] },
    mrel3: { n: 'Motorschutzrelais', kat: 'Schutz und Schalten', pins: SECHS, kz: 'F', box: [-8, 0, 12, 10], serie: [[0, 1], [2, 3], [4, 5]] },
    hs3: { n: 'Hauptschalter', kat: 'Schutz und Schalten', pins: SECHS, kz: 'Q', box: [-8, 0, 12, 10], serie: [[0, 1], [2, 3], [4, 5]] },
    lampe: { n: 'Meldeleuchte', kat: 'Verbraucher', pins: VIER, kz: 'P', box: [-3.5, 0, 3.5, 10], serie: [[0, 1]] },
    hupe: { n: 'Hupe', kat: 'Verbraucher', pins: VIER, kz: 'P', box: [-3.5, 0, 3.5, 10], serie: [[0, 1]] },
    motor3: { n: 'Motor 3~', kat: 'Verbraucher', pins: [[0, 0], [1, 0], [2, 0], [3, 0]], kz: 'M', box: [-1.5, 0, 16, 20] },
    motorYD: { n: 'Motor Stern-Dreieck', kat: 'Verbraucher', pins: [[0, 0], [1, 0], [2, 0], [0, 5], [1, 5], [2, 5], [3, 0]], kz: 'M', box: [-1.5, 0, 16, 25] },
    trafo: { n: 'Steuertrafo / Netzteil', kat: 'Verbraucher', pins: [[0, 0], [2, 0], [0, 4], [2, 4]], kz: 'T', box: [-1, 0, 11, 20] }
  };
  const KATEGORIEN = ['Verbindungen', 'Befehlsgeber', 'Schütze und Relais', 'Schutz und Schalten', 'Verbraucher'];
  const HAND = { s_no: 1, s_nc: 1, r_no: 1, r_nc: 1, nh: 1, p_no: 1, p_nc: 1 };
  const KONTAKT = { no: 1, nc: 1, co: 1, nov: 1, ncv: 1, s_no: 1, s_nc: 1, r_no: 1, r_nc: 1, nh: 1, p_no: 1, p_nc: 1 };
  const SPULE = { spule: 1, spule_an: 1, spule_ab: 1 };
  const DREIPOL = { hk3: 1, ls3: 1, mss: 1, mrel3: 1, hs3: 1 };
  const SPANNUNG = [['230AC', '230 V AC'], ['24DC', '24 V DC'], ['24AC', '24 V AC'], ['400AC', '400 V AC']];
  const FARBEN = [['rot', 'rot', '#E03131'], ['gruen', 'grün', '#2F9E44'], ['gelb', 'gelb', '#FAB005'], ['weiss', 'weiß', '#F1F3F5'], ['blau', 'blau', '#1C7ED6']];
  const TRAFO_AUS = [['230AC', '400/230 V AC'], ['24AC', '230/24 V AC'], ['24DC', 'Netzteil 230 V / 24 V DC']];
  const QUELLEN = { L1: { rolle: 'heiss', sys: 'netz', ph: 0, art: 'ac', u: 230 }, L2: { rolle: 'heiss', sys: 'netz', ph: 1, art: 'ac', u: 230 }, L3: { rolle: 'heiss', sys: 'netz', ph: 2, art: 'ac', u: 230 }, N: { rolle: 'null', sys: 'netz', art: 'ac' }, PE: { rolle: 'pe', sys: 'netz', art: 'ac' }, 'L+': { rolle: 'heiss', sys: 'dc', ph: 0, art: 'dc', u: 24 }, M: { rolle: 'null', sys: 'dc', art: 'dc' } };
  const POT_NAMEN = ['L1', 'L2', 'L3', 'N', 'PE', 'L+', 'M', 'L'];

  // ---------- Plan-Daten ----------
  let P = null;
  function leerPlan() {
    const b = neueId('b');
    return { v: 1, projekt: { name: '', anlage: '', ort: '', firma: '', ersteller: '', datum: heute(), zeichnung: '', revision: '', format: 'A3', spiegel: true, qHaupt: 2.5, qSteuer: 1, plaene: { uebersicht: true, anschluss: true, aufbau: true, verdrahtung: true } }, blaetter: [{ id: b, titel: 'Stromlaufplan' }], aktiv: b, el: [], ltg: [] };
  }
  const ID = /^[A-Za-z0-9_-]{1,24}$/;
  const BMK = /^[-=+][A-Za-z0-9.]{0,12}$/;
  function txt(v, n) { return typeof v === 'string' ? v.replace(/[\u0000-\u001F<>]/g, '').slice(0, n || 60) : ''; }
  function ganz(v, min, max, std) { return typeof v === 'number' && isFinite(v) && Math.round(v) === v && v >= min && v <= max ? v : std; }
  function num(v, min, max, std) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max ? v : std; }
  function eins(v, liste, std) { return liste.indexOf(v) >= 0 ? v : std; }
  function pruefePlan(q) {
    if (!q || typeof q !== 'object' || q.v !== 1 || !Array.isArray(q.blaetter) || !Array.isArray(q.el) || !Array.isArray(q.ltg)) return false;
    if (!q.blaetter.length || q.blaetter.length > 20 || q.el.length > 800 || q.ltg.length > 2000) return false;
    const pr = q.projekt && typeof q.projekt === 'object' ? q.projekt : {};
    q.projekt = { name: txt(pr.name, 80), anlage: txt(pr.anlage, 30), ort: txt(pr.ort, 30), firma: txt(pr.firma, 60), ersteller: txt(pr.ersteller, 60), datum: txt(pr.datum, 20) || heute(), zeichnung: txt(pr.zeichnung, 30), revision: txt(pr.revision, 6), format: eins(pr.format, ['A3', 'A4'], 'A3'), spiegel: pr.spiegel !== false, qHaupt: eins(pr.qHaupt, [1.5, 2.5, 4, 6, 10], 2.5), qSteuer: eins(pr.qSteuer, [0.5, 0.75, 1, 1.5], 1), plaene: (function (x) { x = x && typeof x === 'object' ? x : {}; return { uebersicht: x.uebersicht !== false, anschluss: x.anschluss !== false, aufbau: x.aufbau !== false, verdrahtung: x.verdrahtung !== false }; })(pr.plaene) };
    const bid = {};
    for (let i = 0; i < q.blaetter.length; i++) {
      const b = q.blaetter[i];
      if (!b || !ID.test(b.id) || bid[b.id]) return false;
      bid[b.id] = 1; q.blaetter[i] = { id: b.id, titel: txt(b.titel, 40) || 'Blatt ' + (i + 1) };
    }
    const eid = {};
    for (let i = 0; i < q.el.length; i++) {
      const e = q.el[i];
      if (!e || !ID.test(e.id) || eid[e.id] || !bid[e.b] || !Object.prototype.hasOwnProperty.call(SYM, e.t)) return false;
      eid[e.id] = 1;
      const x = ganz(e.x, 0, XMAX, null), y = ganz(e.y, 0, YMAX, null);
      if (x === null || y === null) return false;
      const n = { id: e.id, b: e.b, t: e.t, x: x, y: y, r: ganz(e.r, 0, 3, 0), bmk: typeof e.bmk === 'string' && BMK.test(e.bmk) ? e.bmk : '', txt: txt(e.txt, 40) };
      if (SPULE[e.t]) { n.us = eins(e.us, SPANNUNG.map(function (s) { return s[0]; }), '230AC'); }
      if (e.t === 'spule') { n.art = eins(e.art, ['schuetz', 'hilfs'], 'schuetz'); n.s = ganz(e.s, 0, 8, 2); n.o = ganz(e.o, 0, 8, 2); }
      if (e.t === 'spule_an' || e.t === 'spule_ab') n.zeit = num(e.zeit, 0.1, 3600, 3);
      if (e.t === 'lampe') n.farbe = eins(e.farbe, FARBEN.map(function (f) { return f[0]; }), 'gruen');
      if (e.t === 'trafo') n.aus = eins(e.aus, TRAFO_AUS.map(function (f) { return f[0]; }), '24DC');
      if (e.t === 'pot' || e.t === 'verweis') { n.name = typeof e.name === 'string' && /^[A-Za-z0-9+.\-]{1,8}$/.test(e.name) ? e.name : 'L1'; }
      if (e.t === 'pot') { n.len = ganz(e.len, 1, XMAX, 20); n.r = 0; }
      if (e.t === 'klemme') n.nr = txt(e.nr, 6);
      if (e.t === 'text') { n.txt = txt(e.txt, 80) || 'Text'; n.gr = eins(e.gr, [2.5, 3.5, 5], 3.5); n.r = 0; }
      if (KONTAKT[e.t] || DREIPOL[e.t]) n.oz = ganz(e.oz, 0, 9, 0);
      q.el[i] = n;
    }
    const lid = {};
    for (let i = 0; i < q.ltg.length; i++) {
      const w = q.ltg[i];
      if (!w || !ID.test(w.id) || lid[w.id] || !bid[w.b] || !Array.isArray(w.p) || w.p.length < 2 || w.p.length > 80) return false;
      lid[w.id] = 1;
      const p = [];
      for (let j = 0; j < w.p.length; j++) {
        const a = w.p[j];
        if (!Array.isArray(a) || a.length !== 2) return false;
        const x = ganz(a[0], 0, XMAX, null), y = ganz(a[1], 0, YMAX, null);
        if (x === null || y === null) return false;
        if (p.length && p[p.length - 1][0] !== x && p[p.length - 1][1] !== y) return false;
        p.push([x, y]);
      }
      q.ltg[i] = { id: w.id, b: w.b, p: p };
    }
    q.aktiv = bid[q.aktiv] ? q.aktiv : q.blaetter[0].id;
    delete q.extra;
    Object.keys(q).forEach(function (k) { if (['v', 'projekt', 'blaetter', 'aktiv', 'el', 'ltg'].indexOf(k) < 0) delete q[k]; });
    return true;
  }

  // ---------- Geometrie ----------
  function dreh(p, r) { let x = p[0], y = p[1]; for (let i = 0; i < r; i++) { const t = x; x = -y; y = t; } return [x, y]; }
  function pinsVon(e) { return (SYM[e.t].pins || []).map(function (p) { const q = dreh(p, e.r); return [e.x + q[0], e.y + q[1]]; }); }
  function boxVon(e) {
    if (e.t === 'pot') return [e.x * G - 5, e.y * G - 2, (e.x + e.len) * G, e.y * G + 2];
    if (e.t === 'text') return [e.x * G, e.y * G - e.gr, e.x * G + Math.max(6, e.txt.length * e.gr * 0.55), e.y * G + 1];
    const b = SYM[e.t].box, a = dreh([b[0], b[1]], e.r), c = dreh([b[2], b[3]], e.r);
    return [e.x * G + Math.min(a[0], c[0]), e.y * G + Math.min(a[1], c[1]), e.x * G + Math.max(a[0], c[0]), e.y * G + Math.max(a[1], c[1])];
  }
  const key = function (b, p) { return b + ':' + p[0] + ',' + p[1]; };
  function dicht(p) {   // alle Rasterpunkte einer Linie
    const o = [p[0].slice()];
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]);
      let x = a[0], y = a[1];
      while (x !== b[0] || y !== b[1]) { x += dx; y += dy; o.push([x, y]); }
    }
    return o;
  }
  function vereinfachen(p) {
    const o = [];
    p.forEach(function (q) { if (!o.length || o[o.length - 1][0] !== q[0] || o[o.length - 1][1] !== q[1]) o.push([q[0], q[1]]); });
    for (let i = o.length - 2; i > 0; i--) { const a = o[i - 1], b = o[i], c = o[i + 1]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) o.splice(i, 1); }
    return o;
  }
  function potPfad(e) { return [[e.x, e.y], [e.x + e.len, e.y]]; }
  function pfadVon(xmm) { return Math.max(1, Math.min(PFADE, Math.floor((xmm - PX0) / PB) + 1)); }
  function blattNr(id) { return Math.max(0, P.blaetter.map(function (b) { return b.id; }).indexOf(id)) + 1; }
  function lage(e) { const p = pinsVon(e)[0] || [e.x, e.y]; return (P.blaetter.length > 1 ? blattNr(e.b) + '.' : '') + pfadVon(p[0] * G); }

  // ---------- Betriebsmittel ----------
  const OZ = new WeakMap();   // Ordnungsziffer je Kontakt (nicht im Plan gespeichert)
  function geraete() {
    const g = {};
    P.el.forEach(function (e) {
      if (!e.bmk || e.t === 'pot' || e.t === 'verweis' || e.t === 'text') return;
      const d = g[e.bmk] || (g[e.bmk] = { bmk: e.bmk, el: [], art: 'ohne' });
      d.el.push(e);
    });
    const rang = { spule: 'schuetz', spule_an: 'zan', spule_ab: 'zab', mrel3: 'mrel', mss: 'mss', ls1: 'ls', ls3: 'ls', sich: 'sich', hs3: 'hs', trafo: 'trafo', lampe: 'last', hupe: 'last', motor3: 'motor', motorYD: 'motor', klemme: 'klemme' };
    Object.keys(g).forEach(function (k) {
      const d = g[k];
      const haupt = d.el.filter(function (e) { return rang[e.t]; })[0];
      d.haupt = haupt || null;
      d.art = haupt ? rang[haupt.t] : d.el.some(function (e) { return HAND[e.t]; }) ? 'hand' : 'ohne';
      d.spule = d.el.filter(function (e) { return SPULE[e.t]; })[0] || null;
      d.kontakte = d.el.filter(function (e) { return KONTAKT[e.t]; }).sort(function (a, b) { return blattNr(a.b) - blattNr(b.b) || a.x - b.x || a.y - b.y; });
      d.haupt3 = d.el.filter(function (e) { return e.t === 'hk3'; });
      // Ordnungsziffern
      const belegt = {};
      d.kontakte.forEach(function (e) { if (e.oz) belegt[e.oz] = 1; });
      let n = 1;
      d.kontakte.forEach(function (e) { if (e.oz) { OZ.set(e, e.oz); return; } while (belegt[n]) n++; OZ.set(e, n); belegt[n] = 1; n++; });
    });
    return g;
  }
  function anschluesse(e, d) {   // Anschlussbezeichnungen der Pins
    const o = String(OZ.get(e) || 1);
    if (KONTAKT[e.t] && d && d.art === 'mrel') return e.t === 'nc' ? ['95', '96'] : e.t === 'no' ? ['97', '98'] : e.t === 'co' ? ['96', '95', '98'] : [o + '1', o + '2'];
    switch (e.t) {
      case 'no': case 's_no': case 'r_no': case 'p_no': return [o + '3', o + '4'];
      case 'nc': case 's_nc': case 'r_nc': case 'p_nc': case 'nh': return [o + '1', o + '2'];
      case 'co': return [o + '2', o + '1', o + '4'];
      case 'nov': return [o + '7', o + '8'];
      case 'ncv': return [o + '5', o + '6'];
      case 'spule': case 'spule_an': case 'spule_ab': return ['A1', 'A2'];
      case 'lampe': return ['X1', 'X2'];
      case 'hupe': case 'sich': case 'ls1': return ['1', '2'];
      case 'hk3': case 'ls3': case 'mss': case 'mrel3': case 'hs3': return ['1', '2', '3', '4', '5', '6'];
      case 'motor3': return ['U1', 'V1', 'W1', 'PE'];
      case 'motorYD': return ['U1', 'V1', 'W1', 'U2', 'V2', 'W2', 'PE'];
      case 'trafo': return e.aus === '24DC' ? ['L', 'N', '+', '−'] : ['1U1', '1U2', '2U1', '2U2'];
      case 'klemme': return [e.nr || '?'];
      default: return [];
    }
  }

  // ---------- Netz ----------
  // Statische Verbindungen: Leitungen und Schienen verbinden alles, dessen Endpunkt oder Anschluss auf ihnen liegt.
  function netzStatisch() {
    const wichtig = {}, zaehl = {}, kanten = [];
    const merke = function (k, n) { wichtig[k] = 1; zaehl[k] = (zaehl[k] || 0) + n; };
    P.el.forEach(function (e) { pinsVon(e).forEach(function (p) { merke(key(e.b, p), 1); }); });
    P.ltg.forEach(function (w) { merke(key(w.b, w.p[0]), 0); merke(key(w.b, w.p[w.p.length - 1]), 0); });
    const linien = P.ltg.map(function (w) { return { k: 'w:' + w.id, b: w.b, p: w.p }; }).concat(P.el.filter(function (e) { return e.t === 'pot'; }).map(function (e) { return { k: 'w:' + e.id, b: e.b, p: potPfad(e), name: e.name }; }));
    linien.forEach(function (l) {
      const d = dicht(l.p);
      d.forEach(function (q, i) {
        const k = key(l.b, q);
        if (!wichtig[k]) return;
        kanten.push([l.k, k]);
        zaehl[k] += (i === 0 || i === d.length - 1) ? 1 : 2;
      });
      if (l.name) kanten.push([l.k, 'n:' + l.name]);
    });
    P.el.forEach(function (e) { if (e.t === 'verweis') kanten.push([key(e.b, pinsVon(e)[0]), 'n:' + e.name]); });
    return { kanten: kanten, zaehl: zaehl, linien: linien };
  }
  function UF() {
    const v = {};
    const f = function (a) { if (v[a] === undefined) { v[a] = a; return a; } let r = a; while (v[r] !== r) r = v[r]; let x = a; while (v[x] !== r) { const n = v[x]; v[x] = r; x = n; } return r; };
    return { f: f, u: function (a, b) { const ra = f(a), rb = f(b); if (ra !== rb) v[ra] = rb; } };
  }

  // ---------- Simulation ----------
  const SIM = { an: false, netz: true, dev: {}, meld: [], erg: null, uhr: 0, gehalten: {} };
  function devZ(bmk) { return SIM.dev[bmk] || (SIM.dev[bmk] = { ein: true, gedrueckt: false, ausgeloest: false, an: false, verz: false, anSeit: 0, ausSeit: 0 }); }
  function aktivVon(d) {
    const z = devZ(d.bmk);
    if (d.art === 'schuetz' || d.art === 'zan' || d.art === 'zab') return z.an;
    if (d.art === 'mss' || d.art === 'ls' || d.art === 'hs' || d.art === 'sich') return z.ein;
    if (d.art === 'mrel') return z.ausgeloest;
    if (d.art === 'hand') return z.gedrueckt;
    return false;
  }
  function kontaktZu(e, d) {   // geschlossene Pin-Paare eines Elements
    const z = d ? devZ(d.bmk) : null, a = d ? aktivVon(d) : false;
    switch (e.t) {
      case 'no': case 's_no': case 'r_no': case 'p_no': return a ? [[0, 1]] : [];
      case 'nc': case 's_nc': case 'r_nc': case 'p_nc': case 'nh': return a ? [] : [[0, 1]];
      case 'co': return a ? [[1, 2]] : [[1, 0]];
      case 'nov': return z && z.verz ? [[0, 1]] : [];
      case 'ncv': return z && z.verz ? [] : [[0, 1]];
      case 'hk3': return a ? [[0, 1], [2, 3], [4, 5]] : [];
      case 'ls3': case 'mss': case 'hs3': return z && z.ein ? [[0, 1], [2, 3], [4, 5]] : [];
      case 'mrel3': return [[0, 1], [2, 3], [4, 5]];
      case 'sich': case 'ls1': return z && z.ein ? [[0, 1]] : [];
      default: return [];
    }
  }
  function netzRechnen(S, G2, trafoAn) {
    const uf = UF();
    S.kanten.forEach(function (k) { uf.u(k[0], k[1]); });
    P.el.forEach(function (e) {
      const pins = pinsVon(e);
      kontaktZu(e, G2[e.bmk]).forEach(function (pp) { uf.u(key(e.b, pins[pp[0]]), key(e.b, pins[pp[1]])); });
    });
    // Quellen je Gruppe
    const q = {};
    const add = function (k, s) { const r = uf.f(k); (q[r] || (q[r] = [])).push(s); };
    if (SIM.netz) Object.keys(QUELLEN).forEach(function (n) { add('n:' + n, { id: n, rolle: QUELLEN[n].rolle, sys: QUELLEN[n].sys, ph: QUELLEN[n].ph, art: QUELLEN[n].art, u: QUELLEN[n].u }); });
    P.el.forEach(function (e) {
      if (e.t !== 'trafo' || !trafoAn[e.id]) return;
      const pins = pinsVon(e), dc = e.aus === '24DC', u = e.aus === '230AC' ? 230 : 24;
      add(key(e.b, pins[2]), { id: 'T' + e.id + '+', rolle: 'heiss', sys: 'T' + e.id, ph: 0, art: dc ? 'dc' : 'ac', u: u, trafo: e.bmk || 'T' });
      add(key(e.b, pins[3]), { id: 'T' + e.id + '-', rolle: 'null', sys: 'T' + e.id, art: dc ? 'dc' : 'ac', trafo: e.bmk || 'T' });
    });
    const kurz = [];
    Object.keys(q).forEach(function (r) {
      const l = q[r], heiss = {}; let hn = 0, neutral = false;
      l.forEach(function (s) { if (s.rolle === 'heiss') { if (!heiss[s.id]) hn++; heiss[s.id] = 1; } else neutral = true; });
      if (hn > 1 || (hn && neutral)) kurz.push(r);
    });
    return { uf: uf, q: q, kurz: kurz };
  }
  function spannung(N, a, b) {   // Spannung zwischen zwei Punkten
    const qa = N.q[N.uf.f(a)] || [], qb = N.q[N.uf.f(b)] || [];
    if (N.kurz.indexOf(N.uf.f(a)) >= 0 || N.kurz.indexOf(N.uf.f(b)) >= 0) return { u: 0, art: '' };
    const ha = qa.filter(function (s) { return s.rolle === 'heiss'; })[0], hb = qb.filter(function (s) { return s.rolle === 'heiss'; })[0];
    const rechne = function (h, andere) {
      let best = { u: 0, art: '' };
      andere.forEach(function (s) {
        if (s.rolle === 'heiss' && s.sys === h.sys && s.ph !== h.ph && h.art === 'ac') best = { u: Math.round(h.u * Math.sqrt(3)), art: 'ac' };
        else if (s.rolle === 'null' && s.sys === h.sys && best.u === 0) best = { u: h.u, art: h.art };
        else if (s.rolle === 'pe' && h.sys === 'netz' && best.u === 0) best = { u: h.u, art: h.art };
        else if (s.art !== h.art && best.u === 0 && s.rolle !== 'pe') best = { u: 0, art: 'gemischt' };
      });
      return best;
    };
    if (ha) return rechne(ha, qb);
    if (hb) return rechne(hb, qa);
    return { u: 0, art: '' };
  }
  function nennU(us) { return { '230AC': [230, 'ac'], '24DC': [24, 'dc'], '24AC': [24, 'ac'], '400AC': [400, 'ac'] }[us] || [230, 'ac']; }
  function simulieren() {
    const S = netzStatisch(), G2 = geraete(), jetzt = Date.now();
    const spulen = P.el.filter(function (e) { return SPULE[e.t] && e.bmk; });
    const trafos = P.el.filter(function (e) { return e.t === 'trafo'; });
    let N = null, stabil = false, i, trafoAn = {};
    const meld = [];
    for (i = 0; i < 40; i++) {
      N = netzRechnen(S, G2, trafoAn);
      if (N.kurz.length) {
        // Schutzorgan suchen, das den Kurzschluss abschaltet
        const kandidaten = Object.keys(G2).map(function (k) { return G2[k]; }).filter(function (d) { return (d.art === 'sich' || d.art === 'ls' || d.art === 'mss') && devZ(d.bmk).ein; })
          .sort(function (a, b) { return (a.haupt.t === 'sich' || a.haupt.t === 'ls1' ? 0 : 1) - (b.haupt.t === 'sich' || b.haupt.t === 'ls1' ? 0 : 1); });
        let geloest = false;
        for (let k = 0; k < kandidaten.length && !geloest; k++) {
          const z = devZ(kandidaten[k].bmk); z.ein = false;
          const N2 = netzRechnen(S, G2, trafoAn);
          if (N2.kurz.length < N.kurz.length) { geloest = true; z.ausgeloest = true; meld.push({ stufe: 'fehler', text: 'Kurzschluss: ' + kandidaten[k].bmk + ' hat ausgelöst.' }); } else z.ein = true;
        }
        if (geloest) continue;
      }
      let geaendert = false;
      const neuTrafo = {};
      trafos.forEach(function (e) { const p = pinsVon(e), u = spannung(N, key(e.b, p[0]), key(e.b, p[1])); neuTrafo[e.id] = u.u >= (e.aus === '230AC' ? 300 : 200) && u.art === 'ac'; if (neuTrafo[e.id] !== !!trafoAn[e.id]) geaendert = true; });
      trafoAn = neuTrafo;
      spulen.forEach(function (e) {
        const p = pinsVon(e), u = spannung(N, key(e.b, p[0]), key(e.b, p[1])), nenn = nennU(e.us);
        const an = u.u > 0 && u.art === nenn[1] && u.u >= nenn[0] * 0.8;
        const z = devZ(e.bmk);
        if (an !== z.an) { geaendert = true; if (an) z.anSeit = jetzt; else z.ausSeit = jetzt; z.an = an; }
        let verz = z.verz;
        if (e.t === 'spule_an') verz = z.an && jetzt - z.anSeit >= e.zeit * 1000;
        else if (e.t === 'spule_ab') verz = z.an || (z.ausSeit > 0 && jetzt - z.ausSeit < e.zeit * 1000);
        else verz = z.an;
        if (verz !== z.verz) { z.verz = verz; geaendert = true; }
      });
      if (!geaendert) { stabil = true; break; }
    }
    // Ergebnisse
    const last = {}, motor = {};
    spulen.forEach(function (e) {
      const p = pinsVon(e), u = spannung(N, key(e.b, p[0]), key(e.b, p[1])), nenn = nennU(e.us);
      if (u.u > 0 && (u.art !== nenn[1] || u.u > nenn[0] * 1.15)) meld.push({ stufe: 'fehler', text: e.bmk + ': Spule für ' + nenn[0] + ' V ' + nenn[1].toUpperCase() + ' liegt an ' + u.u + ' V ' + u.art.toUpperCase() + '.' });
      else if (u.u > 0 && u.u < nenn[0] * 0.8) meld.push({ stufe: 'hinweis', text: e.bmk + ': nur ' + u.u + ' V an der Spule (' + nenn[0] + ' V nötig), sie zieht nicht an.' });
    });
    P.el.forEach(function (e) {
      const p = pinsVon(e);
      if (e.t === 'lampe' || e.t === 'hupe') last[e.id] = spannung(N, key(e.b, p[0]), key(e.b, p[1])).u > 0;
      if (e.t === 'motor3' || e.t === 'motorYD') {
        const ph = function (i) { const l = (N.q[N.uf.f(key(e.b, p[i]))] || []).filter(function (s) { return s.rolle === 'heiss' && s.sys === 'netz'; }); return l.length && N.kurz.indexOf(N.uf.f(key(e.b, p[i]))) < 0 ? l[0].ph : null; };
        const a = [ph(0), ph(1), ph(2)];
        let zustand = 'steht', richtung = 0;
        const drei = a[0] !== null && a[1] !== null && a[2] !== null && a[0] !== a[1] && a[1] !== a[2] && a[0] !== a[2];
        const zwei = a.filter(function (x) { return x !== null; }).length >= 2 && !drei && (a[0] !== a[1] || a[1] !== a[2]);
        if (drei) richtung = (a[1] - a[0] + 3) % 3 === 1 ? 1 : -1;
        if (e.t === 'motor3') zustand = drei ? 'laeuft' : zwei ? 'zweiphasig' : 'steht';
        else {
          const g = function (i) { return N.uf.f(key(e.b, p[i])); };
          const stern = g(3) === g(4) && g(4) === g(5) && !(N.q[g(3)] || []).some(function (s) { return s.rolle === 'heiss'; });
          const b = [ph(3), ph(4), ph(5)];
          const dreieck = b.every(function (x, k) { return x !== null && x !== a[k]; }) && drei;
          zustand = drei && stern ? 'stern' : drei && dreieck ? 'dreieck' : drei ? 'falsch' : zwei ? 'zweiphasig' : 'steht';
        }
        motor[e.id] = { zustand: zustand, richtung: richtung };
        if (zustand === 'zweiphasig') meld.push({ stufe: 'fehler', text: (e.bmk || 'Motor') + ' liegt nur an zwei Außenleitern und brummt (Zweiphasenlauf).' });
        if (zustand === 'falsch') meld.push({ stufe: 'fehler', text: (e.bmk || 'Motor') + ': Wicklungsenden U2, V2, W2 weder im Stern noch im Dreieck verschaltet.' });
      }
    });
    if (N.kurz.length) meld.push({ stufe: 'fehler', text: 'Kurzschluss ohne passendes Schutzorgan! Leitungen sind rot markiert.' });
    if (!stabil) meld.push({ stufe: 'fehler', text: 'Die Schaltung kommt nicht zur Ruhe (Schütze flattern). Selbsthaltung und Verriegelung prüfen.' });
    const offen = Object.keys(SIM.dev).some(function (k) { const z = SIM.dev[k], d = G2[k]; return d && d.spule && ((d.spule.t === 'spule_an' && z.an && !z.verz) || (d.spule.t === 'spule_ab' && !z.an && z.verz)); });
    SIM.erg = { N: N, last: last, motor: motor, meld: SIM.meld.concat(meld), zeitLaeuft: offen, G2: G2, jetzt: jetzt };
    SIM.meld = SIM.meld.concat(meld.filter(function (m) { return /ausgelöst/.test(m.text); }));
    if (SIM.meld.length > 6) SIM.meld = SIM.meld.slice(-6);
    clearTimeout(SIM.uhr);
    if (SIM.an && offen) SIM.uhr = setTimeout(function () { if (SIM.an) { simulieren(); zeichnen(); bedienungZeigen(); } }, 100);
    return SIM.erg;
  }
  function potFarbe(N, k) {
    const r = N.uf.f(k);
    if (N.kurz.indexOf(r) >= 0) return '#E03131';
    const l = N.q[r] || [];
    const h = l.filter(function (s) { return s.rolle === 'heiss'; })[0];
    if (h) return h.sys === 'netz' ? ['#8B5A2B', '#1F1F1F', '#7B838C'][h.ph] : h.art === 'dc' ? '#C2255C' : '#E8590C';
    if (l.some(function (s) { return s.rolle === 'pe'; }) && !l.some(function (s) { return s.rolle === 'null'; })) return '#2F9E44';
    if (l.length) return '#1C7ED6';
    return null;
  }

  // ---------- Symbole zeichnen ----------
  function symbolInnen(e, d, sim) {
    const a = sim && d ? aktivVon(d) : false, z = sim && d ? devZ(d.bmk) : null;
    const ar = d ? d.art : 'ohne';
    let s = '';
    switch (e.t) {
      case 'no': s = schliesserTeil(0, a); if (ar === 'mrel') s += betaetiger('waerme', -1.2); break;
      case 'nc': s = oeffnerTeil(0, !a); if (ar === 'mrel') s += betaetiger('waerme', 1.2); break;
      case 'co': s = L(0, 0, 0, 3.5) + L(0, 3.5, 2.2, 3.5) + L(5, 0, 5, 3.5) + L(5, 3.5, 3.6, 3.5) + L(0, 6.5, 0, 10) + (a ? L(0, 6.5, 3.75, 3.65, { st: 0.45 }) : L(0, 6.5, 2.45, 3.05, { st: 0.45 })); break;
      case 'nov': s = schliesserTeil(0, z && z.verz) + verzoegerung(-1.2, 5, d && d.art === 'zab' ? 'ab' : 'an'); break;
      case 'ncv': s = oeffnerTeil(0, !(z && z.verz)) + verzoegerung(1.1, 5, d && d.art === 'zab' ? 'ab' : 'an'); break;
      case 's_no': case 'r_no': case 'p_no': s = schliesserTeil(0, a) + betaetiger(SYM[e.t].hand, -1.2); break;
      case 's_nc': case 'r_nc': case 'p_nc': case 'nh': s = oeffnerTeil(0, !a) + betaetiger(SYM[e.t].hand, 1.2); break;
      case 'spule': case 'spule_an': case 'spule_ab':
        s = L(0, 0, 0, 2.5) + L(0, 7.5, 0, 10) + RE(-4, 2.5, 8, 5, { fill: z && z.an ? '#FFE8CC' : '#fff' });
        if (e.t === 'spule_an') s += RE(-7, 2.5, 3, 5, { fill: '#fff' }) + L(-7, 2.5, -4, 7.5) + L(-4, 2.5, -7, 7.5);
        if (e.t === 'spule_ab') s += RE(-7, 2.5, 3, 5, { fill: 'currentColor' });
        break;
      case 'lampe': {
        const f = FARBEN.filter(function (x) { return x[0] === e.farbe; })[0] || FARBEN[1];
        const leuchtet = sim && SIM.erg && SIM.erg.last[e.id];
        s = L(0, 0, 0, 2) + L(0, 8, 0, 10) + (leuchtet ? KR(0, 5, 4.2, { fill: f[2], farbe: 'none' }).replace('fill=', 'fill-opacity="0.35" fill=') : '') + KR(0, 5, 3, { fill: leuchtet ? f[2] : '#fff' }) + L(-2.1, 2.9, 2.1, 7.1) + L(2.1, 2.9, -2.1, 7.1);
        break;
      }
      case 'hupe': { const an = sim && SIM.erg && SIM.erg.last[e.id]; s = L(0, 0, 0, 4.4) + PF('M -3 7.5 A 3 3 0 0 1 3 7.5 Z', { fill: an ? '#FAB005' : '#fff' }) + L(0, 7.5, 0, 10); if (an) s += PF('M 4 4 q 1.2 1.5 0 3 M 5.3 3 q 2 2.5 0 5'); break; }
      case 'sich': s = L(0, 0, 0, 10) + RE(-1.3, 2, 2.6, 6, { fill: z && !z.ein ? '#FFE3E3' : '#fff' }) + L(0, 2, 0, 8); if (z && !z.ein) s += L(-1.6, 3.5, 1.6, 6.5, { farbe: '#E03131' }); break;
      case 'ls1': {
        const ein = !sim || (z && z.ein);
        s = L(0, 0, 0, 3.5) + L(-0.7, 2.8, 0.7, 4.2) + L(0.7, 2.8, -0.7, 4.2) + L(0, 6.5, 0, 10) + (sim && ein ? L(0, 6.5, -0.5, 3.2, { st: 0.45 }) : L(0, 6.5, -2.4, 3.0)) + L(-1.2, 5, -5, 5, { strich: '0.9 0.6' }) + RE(-8.6, 3.4, 3.6, 3.2, { fill: '#fff' }) + T(-6.8, 5.05, 'I>', { gr: 1.7, ausr: 'middle', mitte: true });
        break;
      }
      case 'hk3': case 'ls3': case 'mss': case 'hs3': {
        const zu = sim && (e.t === 'hk3' ? a : z && z.ein);
        const art = e.t === 'hk3' ? 'hk' : e.t === 'hs3' ? '' : 'ls';
        s = polBlatt(0, art, zu) + polBlatt(5, art, zu) + polBlatt(10, art, zu) + L(8.8, 5, -1.2, 5, { strich: '0.9 0.6' });
        if (e.t === 'ls3') s += L(-1.2, 5, -4.6, 5, { strich: '0.9 0.6' }) + RE(-8.4, 3.4, 3.8, 3.2, { fill: '#fff' }) + T(-6.5, 5.05, 'I>', { gr: 1.7, ausr: 'middle', mitte: true });
        if (e.t === 'mss') s += L(-1.2, 5, -4.4, 5, { strich: '0.9 0.6' }) + RE(-8.2, 3.4, 3.8, 3.2, { fill: '#fff' }) + T(-6.3, 5.05, 'I>', { gr: 1.7, ausr: 'middle', mitte: true }) + RE(-12, 3.4, 3.8, 3.2, { fill: '#fff' }) + PF('M -11.4 5.9 L -11.4 4.2 L -10.1 4.2 L -10.1 5.9 L -8.8 5.9');
        if (e.t === 'hs3') { [0, 5, 10].forEach(function (x) { s += L(x - 0.8, 2.6, x + 0.8, 2.6) + KR(x, 3.2, 0.55, { fill: '#fff' }); }); s += betaetiger('dreh', -1.2); }   // Lasttrennschalter: Trennstrich und Lastschaltkreis
        break;
      }
      case 'mrel3': {
        const aus = sim && z && z.ausgeloest;
        [0, 5, 10].forEach(function (x) { s += L(x, 0, x, 3) + L(x, 7, x, 10) + RE(x - 1.6, 3, 3.2, 4, { fill: aus ? '#FFE3E3' : '#fff' }) + PF('M ' + x + ' 3 L ' + x + ' 4.2 L ' + (x + 1) + ' 4.2 L ' + (x + 1) + ' 5.8 L ' + x + ' 5.8 L ' + x + ' 7'); });
        s += L(-1.6, 5, -5, 5, { strich: '0.9 0.6' }) + PF('M -7.4 6.2 L -7.4 4.4 L -6.2 4.4 L -6.2 6.2 L -5.2 6.2');
        break;
      }
      case 'motor3': case 'motorYD': {
        const m = sim && SIM.erg && SIM.erg.motor[e.id];
        const cy = e.t === 'motor3' ? 13 : 12.5;
        const dy = Math.sqrt(36 - 25);
        s += L(0, 0, 0, cy - dy) + L(5, 0, 5, cy - 6) + L(10, 0, 10, cy - dy) + L(15, 0, 15, cy) + L(15, cy, 11, cy);
        if (e.t === 'motorYD') s += L(0, 25, 0, cy + dy) + L(5, 25, 5, cy + 6) + L(10, 25, 10, cy + dy);
        const laeuft = m && (m.zustand === 'laeuft' || m.zustand === 'stern' || m.zustand === 'dreieck');
        s += KR(5, cy, 6, { fill: laeuft ? '#D3F9D8' : m && m.zustand !== 'steht' ? '#FFE3E3' : '#fff' });
        s += T(5, cy - 0.6, 'M', { gr: 4.2, ausr: 'middle' }) + T(5, cy + 3.6, '3~', { gr: 2.4, ausr: 'middle' });
        if (laeuft) {
          const w = (SIM.erg.jetzt / (m.zustand === 'stern' ? 260 : 130)) % (2 * Math.PI) * m.richtung;
          const x2 = 5 + Math.cos(w) * 4.6, y2 = cy + Math.sin(w) * 4.6;
          s += KR(x2, y2, 0.7, { fill: '#2F9E44', farbe: '#2F9E44' });
        }
        break;
      }
      case 'trafo': s = PF('M 0 0 L 0 7.5 L 0.5 7.5 M 10 0 L 10 7.5 L 9.5 7.5 M 0 20 L 0 12.5 L 0.5 12.5 M 10 20 L 10 12.5 L 9.5 12.5') + KR(5, 7.5, 4.5, { fill: '#fff' }) + KR(5, 12.5, 4.5); if (e.aus === '24DC') s += T(5, 13.5, '=', { gr: 3, ausr: 'middle' }) + T(5, 8, '~', { gr: 3, ausr: 'middle' }); break;
      case 'klemme': s = KR(0, 0, 1, { fill: '#fff' }); break;
      case 'verweis': s = PF('M 0 0 L 1.6 -1.8 L 9 -1.8 L 9 1.8 L 1.6 1.8 Z', { fill: '#fff' }); break;
    }
    return s;
  }
  function elementSvg(e, d, ctx) {
    if (e.t === 'pot') {
      const x0 = e.x * G, x1 = (e.x + e.len) * G, y = e.y * G;
      let f = 'currentColor', st = 0.5;
      if (ctx.sim && SIM.erg) { const c = potFarbe(SIM.erg.N, 'w:' + e.id); f = c || '#ADB5BD'; st = c ? 0.8 : 0.5; }
      return '<g data-id="' + e.id + '">' + L(x0, y, x1, y, { farbe: f, st: st }) + T(x0 - 1.5, y, e.name, { gr: 2.6, ausr: 'end', mitte: true, fett: true }) + (ctx.edit ? RE(x0 - 8, y - 2, x1 - x0 + 8, 4, { farbe: 'transparent', fill: 'transparent' }) : '') + '</g>';
    }
    if (e.t === 'text') return '<g data-id="' + e.id + '">' + T(e.x * G, e.y * G, e.txt, { gr: e.gr }) + (ctx.edit ? RE(boxVon(e)[0], boxVon(e)[1], boxVon(e)[2] - boxVon(e)[0], boxVon(e)[3] - boxVon(e)[1], { farbe: 'transparent', fill: 'transparent' }) : '') + '</g>';
    const bx = boxVon(e);
    let o = '<g data-id="' + e.id + '">';
    o += '<g transform="translate(' + e.x * G + ' ' + e.y * G + ') rotate(' + e.r * 90 + ')">' + symbolInnen(e, d, ctx.sim) + '</g>';
    if (e.t === 'verweis') o += T(e.x * G + (e.r === 2 ? -5.3 : 5.3), e.y * G, e.name, { gr: 2, ausr: 'middle', mitte: true, fett: true });
    // Anschlussbezeichnungen
    const lab = anschluesse(e, d), pins = pinsVon(e);
    if (e.t !== 'verweis') {
      pins.forEach(function (p, i) {
        if (!lab[i]) return;
        const lp = SYM[e.t].pins[i];
        let ax, ay;   // Lage der Beschriftung lokal
        if (e.t === 'motor3' || e.t === 'motorYD' || e.t === 'trafo') { ax = lp[0] * G + 0.8; ay = lp[1] === 0 ? 2.6 : lp[1] * G - 1.2; }
        else if (e.t === 'klemme') { ax = 1.6; ay = -1.4; }
        else if (e.t === 'lampe' || e.t === 'hupe') { ax = 3.3; ay = lp[1] === 0 ? 2.2 : 9.6; }
        else if (SPULE[e.t]) { ax = 0.9; ay = lp[1] === 0 ? 2.0 : 9.8; }
        else { ax = lp[0] * G + (lp[0] && e.t === 'co' ? 0.8 : 0.9); ay = lp[1] === 0 ? 2.3 : 9.4; }
        const q = dreh([ax, ay], e.r);
        o += T(e.x * G + q[0], e.y * G + q[1], lab[i], { gr: 1.8, farbe: '#444' });
      });
    }
    // Kennzeichen, Funktion, Querverweis
    if (e.bmk || e.txt) {
      const senk = e.r % 2 === 0, links = senk;
      const extra = d && d.art === 'mrel' && (e.t === 'no' || e.t === 'nc') ? 6 : 0;
      const x = links ? bx[0] - 1 - extra : (bx[0] + bx[2]) / 2, y = links ? (bx[1] + bx[3]) / 2 - (e.txt ? 1.2 : 0) : bx[1] - (e.txt ? 4 : 1.2);
      if (e.bmk) o += T(x, y, e.bmk, { gr: 2.4, ausr: links ? 'end' : 'middle', fett: true, mitte: true });
      if (e.txt) o += T(x, y + 2.8, e.txt, { gr: 1.9, ausr: links ? 'end' : 'middle', mitte: true, farbe: '#333' });
      if (d && d.spule && d.spule !== e && (KONTAKT[e.t] || e.t === 'hk3') && !HAND[e.t]) o += T(x, y + (e.txt ? 5.4 : 2.8), '/' + lage(d.spule), { gr: 1.7, ausr: links ? 'end' : 'middle', mitte: true, farbe: '#555' });
    }
    if (ctx.sim && SPULE[e.t] && d) {
      const z = devZ(d.bmk);
      if ((e.t === 'spule_an' && z.an && !z.verz) || (e.t === 'spule_ab' && !z.an && z.verz)) {
        const rest = Math.max(0, e.zeit - ((SIM.erg ? SIM.erg.jetzt : Date.now()) - (e.t === 'spule_an' ? z.anSeit : z.ausSeit)) / 1000);
        o += T(bx[2] + 1, (bx[1] + bx[3]) / 2, zahl(rest, 1) + ' s', { gr: 2.2, farbe: '#E8590C', fett: true, mitte: true });
      }
    }
    if (ctx.sim && SIM.erg && (e.t === 'motor3' || e.t === 'motorYD')) {
      const m = SIM.erg.motor[e.id], t = { laeuft: m && m.richtung > 0 ? 'Rechtslauf' : 'Linkslauf', stern: 'Stern', dreieck: 'Dreieck', zweiphasig: 'brummt', falsch: 'falsch verschaltet', steht: 'steht' }[m ? m.zustand : 'steht'];
      o += T(bx[2] + 1.5, bx[1] + 22 + (e.t === 'motorYD' ? 4 : 0), t + (m && m.zustand !== 'laeuft' && m.zustand !== 'steht' && m.richtung ? (m.richtung > 0 ? ', rechts' : ', links') : ''), { gr: 2.2, fett: true, farbe: m && m.zustand !== 'steht' && m.zustand !== 'zweiphasig' && m.zustand !== 'falsch' ? '#2F9E44' : '#C92A2A' });
    }
    if (ctx.edit) o += RE(bx[0] - 0.6, bx[1] - 0.6, bx[2] - bx[0] + 1.2, bx[3] - bx[1] + 1.2, { farbe: 'transparent', fill: 'transparent' });
    return o + '</g>';
  }
  function kontaktspiegel(d, blatt) {
    if (!d || !d.spule || d.spule.b !== blatt || d.spule.r !== 0) return '';
    const liste = d.haupt3.map(function (e) { return { t: 'hk', e: e }; }).concat(d.kontakte.map(function (e) { return { t: e.t, e: e }; }));
    if (!liste.length) return '';
    const x0 = d.spule.x * G, n = liste.length, w = 5;
    let o = L(x0 - n * w / 2 - 1, KS_Y, x0 + n * w / 2 + 1, KS_Y, { st: 0.25 });
    liste.forEach(function (k, i) {
      const x = x0 - n * w / 2 + w * i + w / 2, y = KS_Y + 3;
      if (k.t === 'hk' || k.t === 'no' || k.t === 'nov') o += L(x, y, x, y + 1.2, { st: k.t === 'hk' ? 0.5 : 0.25 }) + L(x, y + 2.8, x, y + 4, { st: k.t === 'hk' ? 0.5 : 0.25 }) + L(x, y + 2.8, x - 0.9, y + 1.2, { st: k.t === 'hk' ? 0.5 : 0.25 });
      else if (k.t === 'nc' || k.t === 'ncv') o += L(x, y, x, y + 1.2, { st: 0.25 }) + L(x, y + 1.2, x + 0.8, y + 1.2, { st: 0.25 }) + L(x, y + 2.8, x, y + 4, { st: 0.25 }) + L(x, y + 2.8, x + 0.9, y + 1.1, { st: 0.25 });
      else o += L(x, y, x, y + 4, { st: 0.25 }) + L(x - 0.8, y + 2, x + 0.8, y + 2, { st: 0.25 });
      if (k.t === 'nov' || k.t === 'ncv') o += KR(x - 1.3, y + 2, 0.5, { st: 0.2 });
      const lab = k.t === 'hk' ? ['1', '2'] : anschluesse(k.e, d);
      o += T(x, y - 0.6, lab[0], { gr: 1.5, ausr: 'middle', farbe: '#444' }) + T(x, y + 6, lab[1], { gr: 1.5, ausr: 'middle', farbe: '#444' }) + T(x, y + 9, lage(k.e), { gr: 1.9, ausr: 'middle', fett: true });
    });
    return o;
  }
  function rahmen(blatt, inhalt, ctx) {
    const p = P.projekt, o = [];
    o.push('<rect x="0" y="0" width="' + BW + '" height="' + BH + '" fill="#fff"/>');
    o.push(RE(RX0, RY0, RX1 - RX0, RY1 - RY0, { st: 0.7, farbe: '#000' }));
    // Strompfade
    if (!ctx.ohnePfade) o.push(L(RX0, KOPF, RX1, KOPF, { st: 0.35, farbe: '#000' }));
    for (let i = 0; i <= PFADE && !ctx.ohnePfade; i++) { const x = PX0 + i * PB; o.push(L(x, RY0, x, KOPF, { st: 0.25, farbe: '#000' })); if (i < PFADE) o.push(T(x + PB / 2, RY0 + 3.3, String(i + 1), { gr: 2.6, ausr: 'middle', mitte: true, farbe: '#000' })); }
    if (ctx.raster) {
      let r = '';
      for (let x = 5; x <= 81; x++) for (let y = 4; y <= 52; y++) r += 'M' + x * G + ' ' + y * G + 'h0.01';
      o.push('<path d="' + r + '" stroke="#C9CED6" stroke-width="0.6" stroke-linecap="round"/>');
      for (let i = 1; i < PFADE; i++) { const x = PX0 + i * PB; o.push(L(x, KOPF, x, SF, { st: 0.15, farbe: '#E1E4E9' })); }
    }
    // Schriftfeld (angelehnt an DIN EN ISO 7200)
    o.push(L(RX0, SF, RX1, SF, { st: 0.7, farbe: '#000' }));
    const sp = [RX0, 105, 215, 305, 355, RX1];
    sp.slice(1, -1).forEach(function (x) { o.push(L(x, SF, x, RY1, { st: 0.5, farbe: '#000' })); });
    o.push(L(sp[3], SF + 12.5, RX1, SF + 12.5, { st: 0.25, farbe: '#000' }));
    const k = function (x, y, t) { o.push(T(x, y, t, { gr: 1.8, farbe: '#555' })); };
    k(sp[0] + 2, SF + 4, 'Ersteller');
    o.push(T(sp[0] + 2, SF + 10, p.firma || '—', { gr: 3, fett: true }));
    o.push(T(sp[0] + 2, SF + 16, p.ersteller || '', { gr: 2.5 }));
    o.push(T(sp[0] + 2, SF + 22, 'Datum ' + p.datum + (p.revision ? '  ·  Index ' + p.revision : ''), { gr: 2.2 }));
    k(sp[1] + 2, SF + 4, 'Projekt');
    o.push(T(sp[1] + 2, SF + 10, p.name || '—', { gr: 3, fett: true }));
    o.push(T(sp[1] + 2, SF + 16, (p.anlage ? '=' + p.anlage.replace(/^=/, '') : '') + (p.ort ? '  +' + p.ort.replace(/^\+/, '') : ''), { gr: 2.5 }));
    k(sp[2] + 2, SF + 4, 'Blattinhalt');
    o.push(T(sp[2] + 2, SF + 11, ctx.titel, { gr: 3.4, fett: true }));
    o.push(T(sp[2] + 2, SF + 18, ctx.unter || 'Stromlaufplan in aufgelöster Darstellung', { gr: 2.2 }));
    k(sp[3] + 2, SF + 4, 'Zeichnungs-Nr.');
    o.push(T(sp[3] + 2, SF + 10, p.zeichnung || '—', { gr: 2.8, fett: true }));
    k(sp[3] + 2, SF + 16.5, 'Format');
    o.push(T(sp[3] + 2, SF + 22, p.format + ' quer', { gr: 2.5 }));
    k(sp[4] + 2, SF + 4, 'Blatt');
    o.push(T(sp[4] + 27.5, SF + 10.5, ctx.nr + ' / ' + ctx.von, { gr: 4.5, fett: true, ausr: 'middle' }));
    k(sp[4] + 2, SF + 16.5, 'Norm');
    o.push(T(sp[4] + 2, SF + 22, 'DIN EN 61082 / 60617', { gr: 2 }));
    return o.join('') + '<g color="#000">' + inhalt + '</g>';
  }
  function blattInhalt(blatt, ctx) {
    const G2 = ctx.G2 || geraete(), S = ctx.S || netzStatisch();
    let o = '';
    // Leitungen
    P.ltg.filter(function (w) { return w.b === blatt; }).forEach(function (w) {
      let f = '#000', st = 0.35;
      if (ctx.sim && SIM.erg) { const c = potFarbe(SIM.erg.N, 'w:' + w.id); f = c || '#ADB5BD'; st = c ? 0.6 : 0.35; }
      const pts = w.p.map(function (q) { return q[0] * G + ',' + q[1] * G; }).join(' ');
      o += '<g data-w="' + w.id + '"><polyline points="' + pts + '" fill="none" stroke="' + f + '" stroke-width="' + st + '" stroke-linejoin="round" stroke-linecap="round"/>' + (ctx.edit ? '<polyline points="' + pts + '" fill="none" stroke="transparent" stroke-width="3"/>' : '') + '</g>';
    });
    // Elemente
    P.el.filter(function (e) { return e.b === blatt; }).forEach(function (e) { o += elementSvg(e, G2[e.bmk], ctx); });
    // Verbindungspunkte
    Object.keys(S.zaehl).forEach(function (k) {
      if (k.indexOf(blatt + ':') !== 0) return;
      const xy = k.slice(blatt.length + 1).split(',').map(Number);
      if (S.zaehl[k] >= 3) o += KR(xy[0] * G, xy[1] * G, 0.75, { fill: '#000', farbe: '#000', st: 0.1 });
      else if (ctx.edit && S.zaehl[k] === 1) o += KR(xy[0] * G, xy[1] * G, 0.9, { farbe: '#E03131', st: 0.3 });
    });
    // Kontaktspiegel
    if (P.projekt.spiegel) Object.keys(G2).forEach(function (k) { o += kontaktspiegel(G2[k], blatt); });
    return o;
  }
  function blattSvg(blatt, ctx) {
    const b = P.blaetter.filter(function (x) { return x.id === blatt; })[0];
    ctx.titel = b ? b.titel : '';
    ctx.nr = blattNr(blatt); ctx.von = P.blaetter.length + (ctx.listen || 0);
    return rahmen(blatt, blattInhalt(blatt, ctx), ctx);
  }

  // ---------- Prüfung ----------
  function pruefen() {
    const w = [], G2 = geraete(), S = netzStatisch();
    const add = function (stufe, text, id) { w.push({ stufe: stufe, text: text, id: id }); };
    Object.keys(G2).forEach(function (k) {
      const d = G2[k];
      const sp = d.el.filter(function (e) { return SPULE[e.t]; });
      if (sp.length > 1) add('fehler', k + ': ' + sp.length + ' Spulen mit demselben Kennzeichen.', sp[1].id);
      const haupt = d.el.filter(function (e) { return ['mss', 'ls3', 'ls1', 'sich', 'hs3', 'mrel3', 'lampe', 'hupe', 'motor3', 'motorYD', 'trafo'].indexOf(e.t) >= 0; });
      if (haupt.length > 1) add('fehler', k + ' ist mehrfach vergeben (' + haupt.map(function (e) { return SYM[e.t].n; }).join(', ') + ').', haupt[1].id);
      const gen = d.el.filter(function (e) { return ['no', 'nc', 'co', 'nov', 'ncv', 'hk3'].indexOf(e.t) >= 0; });
      if (gen.length && (d.art === 'ohne' || d.art === 'last' || d.art === 'motor' || d.art === 'klemme' || d.art === 'trafo')) add('fehler', k + ': Kontakt ohne Antrieb – zu diesem Kennzeichen gibt es keine Spule und kein Schaltgerät.', gen[0].id);
      if (d.el.some(function (e) { return e.t === 'nov' || e.t === 'ncv'; }) && d.art !== 'zan' && d.art !== 'zab') add('fehler', k + ': verzögerter Kontakt, aber keine Zeitrelais-Spule.', d.el.filter(function (e) { return e.t === 'nov' || e.t === 'ncv'; })[0].id);
      if (d.spule && d.el.some(function (e) { return HAND[e.t]; })) add('fehler', k + ': Taster oder Schalter tragen dasselbe Kennzeichen wie eine Spule.', d.spule.id);
      if (d.haupt3.length > 1) add('hinweis', k + ': ' + d.haupt3.length + ' Sätze Hauptkontakte – ein Schütz hat nur einen.', d.haupt3[1].id);
      if (d.haupt3.length && d.art === 'schuetz' && d.spule && d.spule.art === 'hilfs') add('hinweis', k + ': Hilfsschütz mit Hauptkontakten – für Motoren ein Leistungsschütz wählen.', d.spule.id);
      if (d.spule && d.spule.t === 'spule') {
        const s = d.kontakte.filter(function (e) { return e.t === 'no'; }).length, o = d.kontakte.filter(function (e) { return e.t === 'nc'; }).length;
        if (s > d.spule.s || o > d.spule.o) add('hinweis', k + ': ' + s + ' Schließer und ' + o + ' Öffner benutzt, das Schütz hat ' + d.spule.s + ' S + ' + d.spule.o + ' Ö. Hilfsschalterblock ergänzen oder in der Spule ändern.', d.spule.id);
      }
      const kn = {};
      d.kontakte.forEach(function (e) { const o = OZ.get(e); if (kn[o]) add('fehler', k + ': Ordnungsziffer ' + o + ' doppelt.', e.id); kn[o] = 1; });
    });
    P.el.forEach(function (e) {
      if (['pot', 'verweis', 'text'].indexOf(e.t) < 0 && !e.bmk) add('hinweis', SYM[e.t].n + ' ohne Betriebsmittelkennzeichen.', e.id);
      const bx = boxVon(e);
      if (bx[3] > SF || bx[1] < KOPF || bx[0] < RX0 || bx[2] > RX1) add('hinweis', (e.bmk || SYM[e.t].n) + ' liegt außerhalb der Zeichenfläche oder im Schriftfeld.', e.id);
      if (e.t !== 'pot' && e.t !== 'text') pinsVon(e).forEach(function (p, i) {
        if ((S.zaehl[key(e.b, p)] || 0) <= 1 && !(e.t === 'motor3' && i === 3) && !(e.t === 'motorYD' && i === 6) && !(e.t === 'co') && e.t !== 'verweis') add('hinweis', (e.bmk || SYM[e.t].n) + ': Anschluss ' + (anschluesse(e, G2[e.bmk])[i] || i + 1) + ' ist nicht angeschlossen.', e.id);
      });
      if (e.t === 'pot' && !QUELLEN[e.name] && !P.el.some(function (x) { return x !== e && (x.t === 'pot' || x.t === 'verweis') && x.name === e.name; })) {
        const k = 'w:' + e.id;
        if (!S.kanten.some(function (q) { return q[0] === k && q[1].indexOf('n:') !== 0; })) add('hinweis', 'Potential ' + e.name + ' hat keine Einspeisung. Über eine Sicherung mit L1 verbinden oder in L1 umbenennen.', e.id);
      }
    });
    let offen = 0;
    P.ltg.forEach(function (l) { [l.p[0], l.p[l.p.length - 1]].forEach(function (p) { if ((S.zaehl[key(l.b, p)] || 0) === 1) offen++; }); });
    if (offen) add('hinweis', offen + ' offene Leitungsenden (rot markiert).', null);
    // Kurzschluss in Ruhestellung
    const merk = { dev: SIM.dev, meld: SIM.meld, erg: SIM.erg, an: SIM.an, netz: SIM.netz };
    SIM.dev = {}; SIM.meld = []; SIM.an = false; SIM.netz = true;
    const e0 = simulieren();
    if (e0.N.kurz.length || e0.meld.some(function (m) { return /Kurzschluss/.test(m.text); })) add('fehler', 'In Ruhestellung entsteht ein Kurzschluss – ein Schutzorgan würde sofort auslösen.', null);
    SIM.dev = merk.dev; SIM.meld = merk.meld; SIM.erg = merk.erg; SIM.an = merk.an; SIM.netz = merk.netz;
    return w;
  }

  // ---------- Listen ----------
  const ARTNAME = { schuetz: 'Schütz', zan: 'Zeitrelais, anzugsverzögert', zab: 'Zeitrelais, abfallverzögert', mrel: 'Motorschutzrelais', mss: 'Motorschutzschalter', ls: 'Leitungsschutzschalter', sich: 'Sicherung', hs: 'Hauptschalter', trafo: 'Steuertrafo / Netzteil', last: 'Melder', motor: 'Motor', klemme: 'Klemmleiste', hand: 'Befehlsgeber', ohne: 'ohne Antrieb' };
  function bmListe() {
    const G2 = geraete();
    return Object.keys(G2).sort(function (a, b) { return a.localeCompare(b, 'de', { numeric: true }); }).filter(function (k) { return G2[k].art !== 'klemme'; }).map(function (k) {
      const d = G2[k], h = d.spule || d.haupt || d.el[0];
      const art = d.spule ? (d.spule.t === 'spule' ? (d.spule.art === 'hilfs' ? 'Hilfsschütz' : 'Leistungsschütz') + ' ' + SPANNUNG.filter(function (s) { return s[0] === d.spule.us; })[0][1] + ', ' + d.spule.s + ' S + ' + d.spule.o + ' Ö' : ARTNAME[d.art] + ' ' + zahl(d.spule.zeit, d.spule.zeit % 1 ? 1 : 0) + ' s') : d.art === 'hand' ? d.el.map(function (e) { return SYM[e.t].n; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(', ') : d.haupt ? SYM[d.haupt.t].n + (d.haupt.t === 'lampe' ? ' ' + FARBEN.filter(function (f) { return f[0] === d.haupt.farbe; })[0][1] : d.haupt.t === 'trafo' ? ' ' + TRAFO_AUS.filter(function (f) { return f[0] === d.haupt.aus; })[0][1] : '') : ARTNAME[d.art];
      const funk = d.el.map(function (e) { return e.txt; }).filter(function (t) { return t; })[0] || '';
      const ko = d.haupt3.map(function (e) { return '1-6 (' + lage(e) + ')'; }).concat(d.kontakte.map(function (e) { return anschluesse(e, d).join('-') + ' (' + lage(e) + ')'; })).join(', ');
      return [d.bmk, art, funk, lage(h), ko];
    });
  }
  function verbindungen() {
    const S = netzStatisch(), G2 = geraete(), uf = UF();
    S.kanten.forEach(function (k) { uf.u(k[0], k[1]); });
    const gruppen = {};
    P.el.forEach(function (e) {
      if (e.t === 'pot' || e.t === 'text' || e.t === 'verweis') return;
      const lab = anschluesse(e, G2[e.bmk]);
      pinsVon(e).forEach(function (p, i) { const r = uf.f(key(e.b, p)); (gruppen[r] || (gruppen[r] = [])).push({ e: e, t: (e.bmk || '?') + ':' + (lab[i] || i + 1) }); });
    });
    const namen = {};
    P.el.forEach(function (e) { if (e.t === 'pot') namen[uf.f('w:' + e.id)] = e.name; if (e.t === 'verweis') namen[uf.f('n:' + e.name)] = e.name; });
    let n = 0;
    return Object.keys(gruppen).filter(function (r) { return gruppen[r].length > 1 || namen[r]; }).map(function (r) {
      const l = gruppen[r].sort(function (a, b) { return blattNr(a.e.b) - blattNr(b.e.b) || a.e.x - b.e.x || a.e.y - b.e.y; });
      return [namen[r] || 'Potential ' + (++n), l.map(function (x) { return x.t; }).join(' – '), l.length];
    }).sort(function (a, b) { const ia = POT_NAMEN.indexOf(a[0]), ib = POT_NAMEN.indexOf(b[0]); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a[0].localeCompare(b[0], 'de', { numeric: true }); });
  }
  function klemmenListe() {
    const S = netzStatisch(), G2 = geraete(), uf = UF();
    S.kanten.forEach(function (k) { uf.u(k[0], k[1]); });
    const ziele = {};
    P.el.forEach(function (e) { if (e.t === 'pot' || e.t === 'text' || e.t === 'verweis') return; const lab = anschluesse(e, G2[e.bmk]); pinsVon(e).forEach(function (p, i) { const r = uf.f(key(e.b, p)); (ziele[r] || (ziele[r] = [])).push({ e: e, t: (e.bmk || '?') + ':' + (lab[i] || i + 1) }); }); });
    return P.el.filter(function (e) { return e.t === 'klemme'; }).sort(function (a, b) { return a.bmk.localeCompare(b.bmk, 'de', { numeric: true }) || String(a.nr).localeCompare(String(b.nr), 'de', { numeric: true }); }).map(function (e) {
      const r = uf.f(key(e.b, pinsVon(e)[0]));
      return [(e.bmk || '-X?') + ':' + (e.nr || '?'), lage(e), (ziele[r] || []).filter(function (x) { return x.e !== e; }).map(function (x) { return x.t; }).join(', ') || '–'];
    });
  }
  const BM_SPALTEN = [['BMK', 20], ['Betriebsmittel', 105], ['Funktion', 60], ['Lage', 16], ['Kontakte (Lage)', 174]];
  const VB_SPALTEN = [['Potential', 26], ['Anschlüsse', 335], ['Anz.', 14, 'end']];
  const KL_SPALTEN = [['Klemme', 30], ['Lage', 18], ['Ziele', 327]];
  function tabelleSvg(x, y, spalten, zeilen, zh) {
    let o = '', cx = x;
    const breite = spalten.reduce(function (s, c) { return s + c[1]; }, 0);
    o += RE(x, y, breite, zh, { fill: '#F1F3F5', farbe: '#000', st: 0.3 });
    spalten.forEach(function (c) { o += T(c[2] === 'end' ? cx + c[1] - 1.5 : cx + 1.5, y + zh / 2, c[0], { gr: 2.4, fett: true, mitte: true, ausr: c[2] === 'end' ? 'end' : null }); cx += c[1]; });
    zeilen.forEach(function (z, i) {
      const yy = y + zh * (i + 1);
      o += L(x, yy + zh, x + breite, yy + zh, { st: 0.15, farbe: '#000' });
      let xx = x;
      z.forEach(function (w, j) {
        const c = spalten[j], max = Math.floor(c[1] / 1.25);
        let t = String(w); if (t.length > max) t = t.slice(0, max - 1) + '…';
        o += T(c[2] === 'end' ? xx + c[1] - 1.5 : xx + 1.5, yy + zh / 2, t, { gr: 2.2, mitte: true, ausr: c[2] === 'end' ? 'end' : null });
        xx += c[1];
      });
    });
    cx = x; spalten.forEach(function (c) { o += L(cx, y, cx, y + zh * (zeilen.length + 1), { st: 0.15, farbe: '#000' }); cx += c[1]; });
    return o + L(cx, y, cx, y + zh * (zeilen.length + 1), { st: 0.15, farbe: '#000' });
  }
  // ======================================================================
  //  Weitere Pläne aus dem Stromlaufplan
  // ======================================================================
  const NAT = function (a, b) { return String(a).localeCompare(String(b), 'de', { numeric: true }); };
  // Alle Anschlüsse mit Netz (nur Leitungen und Schienen, nicht durch Geräte hindurch)
  function anschlussNetz() {
    const S = netzStatisch(), G2 = geraete(), uf = UF();
    S.kanten.forEach(function (k) { uf.u(k[0], k[1]); });
    const pins = [];
    P.el.forEach(function (e) {
      if (e.t === 'pot' || e.t === 'text' || e.t === 'verweis') return;
      const lab = anschluesse(e, G2[e.bmk]);
      pinsVon(e).forEach(function (p, i) { pins.push({ e: e, i: i, lab: lab[i] || String(i + 1), bmk: e.bmk || '?', netz: uf.f(key(e.b, p)), ziel: (e.bmk || '?') + ':' + (lab[i] || i + 1) }); });
    });
    const namen = {};
    P.el.forEach(function (e) { if (e.t === 'pot') namen[uf.f('w:' + e.id)] = e.name; if (e.t === 'verweis') namen[uf.f('n:' + e.name)] = e.name; });
    return { G2: G2, uf: uf, pins: pins, namen: namen, art: aderArten(uf, pins, namen) };
  }
  // Aderfarbe und Querschnitt je Netz (DIN EN 60204-1): Hauptstrom schwarz, Steuerstrom AC rot, DC dunkelblau, N hellblau, PE grün-gelb
  function aderArten(uf, pins, namen) {
    const haupt = {}, art = {};
    pins.forEach(function (x) { if (DREIPOL[x.e.t] || x.e.t === 'motor3' || x.e.t === 'motorYD') haupt[x.netz] = 1; });
    // Steuerstrom: Netze über geschlossen gedachte Kontakte und Schutzorgane verbinden (nicht durch Spulen und Lampen)
    const uf2 = UF();
    Object.keys(namen).forEach(function (r) { uf2.u(r, 'n:' + namen[r]); });
    pins.forEach(function (x) { uf2.u(x.netz, x.netz); });
    P.el.forEach(function (e) {
      const ser = SYM[e.t].serie || [];
      if (!(KONTAKT[e.t] || DREIPOL[e.t] || e.t === 'sich' || e.t === 'ls1')) return;
      const ps = pins.filter(function (x) { return x.e === e; });
      ser.forEach(function (pp) { const a = ps[pp[0]], b = ps[pp[1]]; if (a && b) uf2.u(a.netz, b.netz); });
    });
    const dc = {};
    ['L+', 'M'].forEach(function (n) { dc[uf2.f('n:' + n)] = 1; });
    P.el.forEach(function (e) { if (e.t === 'trafo' && e.aus === '24DC') { const ps = pins.filter(function (x) { return x.e === e; }); if (ps[2]) dc[uf2.f(ps[2].netz)] = 1; if (ps[3]) dc[uf2.f(ps[3].netz)] = 1; } });
    const qh = P.projekt.qHaupt, qs = P.projekt.qSteuer;
    pins.forEach(function (x) {
      const r = x.netz; if (art[r]) return;
      const n = namen[r];
      if (n === 'PE') art[r] = { farbe: 'grün-gelb', kurz: 'GNYE', q: haupt[r] || pins.some(function (y) { return y.netz === r && (y.e.t === 'motor3' || y.e.t === 'motorYD'); }) ? qh : qs, gruppe: 'PE' };
      else if (n === 'N') art[r] = { farbe: 'hellblau', kurz: 'BU', q: haupt[r] ? qh : qs, gruppe: 'N' };
      else if (n === 'M') art[r] = { farbe: 'dunkelblau (0 V)', kurz: 'DBU', q: qs, gruppe: 'DC' };
      else if (haupt[r]) art[r] = { farbe: 'schwarz', kurz: 'BK', q: qh, gruppe: 'Hauptstrom' };
      else if (dc[uf2.f(r)]) art[r] = { farbe: 'dunkelblau', kurz: 'DBU', q: qs, gruppe: 'DC' };
      else art[r] = { farbe: 'rot', kurz: 'RD', q: qs, gruppe: 'Steuerstrom' };
    });
    return art;
  }
  function qText(q) { return String(q).replace('.', ',') + ' mm²'; }
  // Verdrahtungsliste: je Netz die Anschlüsse in Reihenfolge (Blatt, Strompfad, von oben) Punkt für Punkt verbinden
  function verdrahtung() {
    const A = anschlussNetz(), gr = {};
    A.pins.forEach(function (x) { (gr[x.netz] || (gr[x.netz] = [])).push(x); });
    const z = [];
    Object.keys(gr).forEach(function (r) {
      const l = gr[r].sort(function (a, b) { return blattNr(a.e.b) - blattNr(b.e.b) || pinsVon(a.e)[a.i][0] - pinsVon(b.e)[b.i][0] || pinsVon(a.e)[a.i][1] - pinsVon(b.e)[b.i][1]; });
      // an einer Sammelschiene beginnt die Ader an der Schiene (Klemme oder Schiene im Schrank)
      if (A.namen[r]) l.unshift({ e: l[0].e, i: l[0].i, ziel: 'Schiene ' + A.namen[r] });
      const erst = l[l.length > 1 && A.namen[r] ? 1 : 0], ord = blattNr(erst.e.b) * 1e6 + pinsVon(erst.e)[erst.i][0] * 1e3 + pinsVon(erst.e)[erst.i][1];
      for (let i = 1; i < l.length; i++) z.push({ von: l[i - 1], nach: l[i], netz: r, ord: ord, i: i });
    });
    z.sort(function (a, b) { const o = ['PE', 'Hauptstrom', 'N', 'Steuerstrom', 'DC']; return o.indexOf(A.art[a.netz].gruppe) - o.indexOf(A.art[b.netz].gruppe) || a.ord - b.ord || a.i - b.i; });
    return z.map(function (x, i) { const a = A.art[x.netz]; return [String(i + 1), x.von.ziel, x.nach.ziel, A.namen[x.netz] || '', a.farbe, qText(a.q), lage(x.von.e)]; });
  }
  const VD_SPALTEN = [['Nr.', 12, 'end'], ['von', 52], ['nach', 52], ['Potential', 24], ['Farbe', 40], ['Querschnitt', 28], ['Lage', 18]];

  // ---------- Anschlussplan (Zielbezeichnung) ----------
  function anschlussplanSeiten() {
    const A = anschlussNetz(), geraeteListe = {};
    A.pins.forEach(function (x) {
      const k = x.e.t === 'klemme' ? (x.e.bmk || '-X?') : x.bmk;
      const g = geraeteListe[k] || (geraeteListe[k] = { bmk: k, zeilen: [], klemme: x.e.t === 'klemme' });
      const lab = x.e.t === 'klemme' ? (x.e.nr || '?') : x.lab;
      if (g.zeilen.some(function (z) { return z.lab === lab && z.netz === x.netz; })) return;
      const ziele = A.pins.filter(function (y) { return y.netz === x.netz && y !== x && !(y.e === x.e); }).map(function (y) { return y.ziel; });
      g.zeilen.push({ lab: lab, netz: x.netz, ziele: ziele, folge: x.e.t === 'motor3' || x.e.t === 'motorYD' || x.e.t === 'trafo' ? x.i : -1 });
    });
    const art = {}; bmListe().forEach(function (r) { art[r[0]] = r[1]; });
    const liste = Object.keys(geraeteListe).sort(NAT).map(function (k) { const g = geraeteListe[k]; g.zeilen.sort(function (a, b) { return a.folge >= 0 && b.folge >= 0 ? a.folge - b.folge : NAT(a.lab, b.lab); }); g.art = g.klemme ? 'Klemmleiste' : (art[k] || ''); return g; });
    const BREITE = 92, ZH = 4.6, KOPFH = 9, X0 = RX0 + 5, Y0 = 24, YMAXP = SF - 6, SPALTEN = 4, ABST = 3;
    const seiten = [];
    let s = '', spalte = 0, y = Y0;
    const neueSeite = function () { if (s) seiten.push(s); s = ''; spalte = 0; y = Y0; };
    liste.forEach(function (g) {
      let rest = g.zeilen.slice(), teil = 0;
      while (rest.length) {
        const platz = Math.floor((YMAXP - y - KOPFH) / ZH), ganz = Math.floor((YMAXP - Y0 - KOPFH) / ZH);
        if (platz < 2 || (platz < rest.length && rest.length <= ganz && y > Y0)) { spalte++; y = Y0; if (spalte >= SPALTEN) neueSeite(); continue; }
        const stueck = rest.slice(0, platz); rest = rest.slice(platz);
        const x = X0 + spalte * (BREITE + 3), h = KOPFH + stueck.length * ZH;
        s += RE(x, y, BREITE, h, { farbe: '#000', st: 0.35 }) + RE(x, y, BREITE, KOPFH - 2, { farbe: '#000', st: 0.35, fill: '#F1F3F5' });
        s += T(x + 2, y + 4.6, g.bmk, { gr: 3.2, fett: true }) + T(x + BREITE - 2, y + 4.6, (g.art + (teil ? ' (Forts.)' : '')).slice(0, 44), { gr: 1.9, ausr: 'end', farbe: '#444' });
        stueck.forEach(function (z, i) {
          const yy = y + KOPFH + i * ZH + ZH / 2 - 1.2, ad = A.art[z.netz];
          s += KR(x + 3.2, yy, 0.9, { farbe: '#000', st: 0.3, fill: '#fff' }) + T(x + 5.2, yy, z.lab, { gr: 2.2, fett: true, mitte: true });
          s += L(x + 11.5, yy, x + 16, yy, { st: 0.25, farbe: '#000' });
          let zt = z.ziele.slice(0, 3).join(', ') + (z.ziele.length > 3 ? ' …' : ''); if (!z.ziele.length) zt = A.namen[z.netz] ? 'Sammelschiene ' + A.namen[z.netz] : '– frei –';
          s += T(x + 17, yy, zt.slice(0, 40), { gr: 2.1, mitte: true, farbe: z.ziele.length || A.namen[z.netz] ? '#000' : '#888' });
          s += T(x + BREITE - 2, yy, (A.namen[z.netz] ? A.namen[z.netz] + ' · ' : '') + (ad ? ad.kurz + ' ' + String(ad.q).replace('.', ',') : ''), { gr: 1.7, ausr: 'end', mitte: true, farbe: '#555' });
          if (i) s += L(x, y + KOPFH + i * ZH - 1.2, x + BREITE, y + KOPFH + i * ZH - 1.2, { st: 0.1, farbe: '#999' });
        });
        y += h + ABST; teil++;
      }
    });
    if (s) seiten.push(s);
    return seiten.map(function (inhalt) { return { titel: 'Anschlussplan', unter: 'Zielbezeichnung nach DIN EN 61082 · Ader: Farbe und Querschnitt', inhalt: T(RX0 + 5, 19.5, 'Anschlussplan – Anschluss → Ziel (Betriebsmittel:Anschluss)', { gr: 3.2, fett: true }) + inhalt }; });
  }

  // ---------- Übersichtsschaltplan (einpolig, Hauptstromkreis) ----------
  const EINPOL = { ls3: 'Leitungsschutz', mss: 'Motorschutzschalter', hs3: 'Hauptschalter', hk3: 'Schütz', mrel3: 'Motorschutzrelais', motor3: 'Motor', motorYD: 'Motor Y/Δ' };
  function uebersichtSeiten() {
    const A = anschlussNetz(), knoten = [];
    P.el.forEach(function (e) {
      if (!EINPOL[e.t]) return;
      const ps = A.pins.filter(function (x) { return x.e === e; });
      const oben = e.t === 'motor3' ? ps.slice(0, 3) : e.t === 'motorYD' ? ps.slice(0, 6) : [ps[0], ps[2], ps[4]];
      const unten = e.t === 'motor3' || e.t === 'motorYD' ? [] : [ps[1], ps[3], ps[5]];
      knoten.push({ e: e, oben: oben.map(function (x) { return x.netz; }), unten: unten.map(function (x) { return x.netz; }), kinder: [], eltern: [] });
    });
    if (!knoten.length) return [];
    const quelle = {};
    ['L1', 'L2', 'L3'].forEach(function (n) { quelle[A.uf.f('n:' + n)] = 1; });
    const schnitt = function (a, b) { return a.some(function (x) { return b.indexOf(x) >= 0; }); };
    knoten.forEach(function (a) { knoten.forEach(function (b) { if (a !== b && schnitt(a.unten, b.oben)) { a.kinder.push(b); b.eltern.push(a); } }); });
    const wurzeln = knoten.filter(function (k) { return k.oben.some(function (n) { return quelle[n]; }); });
    knoten.filter(function (k) { return !k.eltern.length && wurzeln.indexOf(k) < 0; }).forEach(function (k) { wurzeln.push(k); });
    // Baum über den ersten Elternteil, Tiefe und Breite
    const im = [];
    const baum = function (k, tiefe) { if (im.indexOf(k) >= 0) return null; im.push(k); k.tiefe = tiefe; k.baum = []; k.kinder.forEach(function (c) { if (im.indexOf(c) < 0) { baum(c, tiefe + 1); k.baum.push(c); } }); return k; };
    wurzeln.forEach(function (w) { baum(w, 1); });
    knoten.forEach(function (k) { if (im.indexOf(k) < 0) baum(k, 1) && wurzeln.push(k); });
    let blatt = 0;
    const breite = function (k) { return k.baum.length ? k.baum.reduce(function (s, c) { return s + breite(c); }, 0) : 1; };
    const setze = function (k, x0) { const b = breite(k); k.x = x0 + b / 2; let x = x0; k.baum.forEach(function (c) { setze(c, x); x += breite(c); }); };
    wurzeln.forEach(function (w) { setze(w, blatt); blatt += breite(w); });
    const DX = 44, DY = 27, XA = RX0 + 30, YA = 36, H = 12;
    const px = function (k) { return XA + k.x * DX; }, py = function (k) { return YA + k.tiefe * DY; };
    let s = '';
    // Einspeisung
    const namen = Object.keys(A.namen).map(function (r) { return A.namen[r]; });
    const sys = ['L1', 'L2', 'L3'].filter(function (n) { return namen.indexOf(n) >= 0; }).length + (namen.indexOf('N') >= 0 ? '/N' : '') + (namen.indexOf('PE') >= 0 ? '/PE' : '');
    s += L(XA - 8, YA, XA + Math.max(1, blatt) * DX - DX / 2 + 8, YA, { st: 0.7, farbe: '#000' }) + T(XA - 8, YA - 2.5, sys + ' ~ 50 Hz 400/230 V', { gr: 2.6, fett: true });
    const striche = function (x, y) { return L(x - 1.6, y + 1.2, x + 1.6, y - 1.2, { st: 0.3, farbe: '#000' }) + L(x - 1.6, y + 2.4, x + 1.6, y + 0, { st: 0.3, farbe: '#000' }) + L(x - 1.6, y + 3.6, x + 1.6, y + 1.2, { st: 0.3, farbe: '#000' }); };
    const kante = function (x1, y1, x2, y2) { const ym = (y1 + y2) / 2; return (x1 === x2 ? L(x1, y1, x2, y2, { st: 0.35, farbe: '#000' }) : PF('M ' + x1 + ' ' + y1 + ' L ' + x1 + ' ' + ym + ' L ' + x2 + ' ' + ym + ' L ' + x2 + ' ' + y2, { st: 0.35, farbe: '#000' })) + striche(x2, y2 - 6); };
    knoten.forEach(function (k) {
      const x = px(k), y = py(k);
      if (wurzeln.indexOf(k) >= 0 && k.oben.some(function (n) { return quelle[n]; })) s += kante(x, YA, x, y) + KR(x, YA, 0.8, { fill: '#000', farbe: '#000' });
      k.kinder.forEach(function (c) {
        if (py(c) > y) { s += kante(x, y + H, px(c), py(c)); return; }
        // Rückverbindung auf gleiche Höhe (z. B. Dreieckschütz zu den Wicklungsenden U2, V2, W2): unten herum zum Ende des Geräts
        const yu = Math.max(y, py(c)) + H + 5, x2 = px(c), yb = py(c) + H;
        s += PF('M ' + x + ' ' + (y + H) + ' L ' + x + ' ' + yu + ' L ' + x2 + ' ' + yu + ' L ' + x2 + ' ' + yb, { st: 0.35, farbe: '#000' }) + striche((x + x2) / 2, yu - 1.2);
        if (c.e.t === 'motorYD') s += T(x2 - 1, yb + 3.2, 'U2 V2 W2', { gr: 1.6, ausr: 'end', farbe: '#555' });
      });
      // Symbol
      const e = k.e;
      if (e.t === 'motor3' || e.t === 'motorYD') s += KR(x, y + 6, 6, { farbe: '#000', fill: '#fff' }) + T(x, y + 5.4, 'M', { gr: 4, ausr: 'middle' }) + T(x, y + 9.4, e.t === 'motorYD' ? 'Y/Δ' : '3~', { gr: 2.2, ausr: 'middle' });
      else if (e.t === 'mrel3') s += L(x, y, x, y + 3, { farbe: '#000' }) + RE(x - 2, y + 3, 4, 6, { farbe: '#000', fill: '#fff' }) + PF('M ' + x + ' ' + (y + 3) + ' L ' + x + ' ' + (y + 4.6) + ' L ' + (x + 1.2) + ' ' + (y + 4.6) + ' L ' + (x + 1.2) + ' ' + (y + 7.4) + ' L ' + x + ' ' + (y + 7.4) + ' L ' + x + ' ' + (y + 9), { farbe: '#000' }) + L(x, y + 9, x, y + H, { farbe: '#000' });
      else {
        s += L(x, y, x, y + 3.5, { farbe: '#000' }) + L(x, y + 8.5, x, y + H, { farbe: '#000' }) + L(x, y + 8.5, x - 2.8, y + 3.2, { farbe: '#000' });
        if (e.t === 'ls3' || e.t === 'mss') s += L(x - 0.8, y + 2.7, x + 0.8, y + 4.3, { farbe: '#000' }) + L(x + 0.8, y + 2.7, x - 0.8, y + 4.3, { farbe: '#000' });
        if (e.t === 'hk3') s += PF('M ' + (x + 0.9) + ' ' + (y + 2.6) + ' A 0.9 0.9 0 0 0 ' + x + ' ' + (y + 3.5), { farbe: '#000' });
        if (e.t === 'mss') s += RE(x - 9, y + 4.4, 3.6, 3, { farbe: '#000', fill: '#fff' }) + T(x - 7.2, y + 5.9, 'I>', { gr: 1.5, ausr: 'middle', mitte: true }) + L(x - 5.4, y + 5.9, x - 1.6, y + 5.9, { strich: '0.8 0.5', farbe: '#000' });
      }
      const dx = e.t === 'motor3' || e.t === 'motorYD' ? 8 : 4, sp = A.G2[e.bmk] && A.G2[e.bmk].spule;
      s += T(x + dx, y + 4.2, e.bmk || '?', { gr: 2.6, fett: true }) + T(x + dx, y + 7.4, (e.txt || (sp && sp.txt) || EINPOL[e.t]).slice(0, 18), { gr: 1.9, farbe: '#333' }) + T(x + dx, y + 10.2, '/' + lage(e), { gr: 1.7, farbe: '#555' });
    });
    s += T(RX0 + 5, 19.5, 'Übersichtsschaltplan – Hauptstromkreis einpolig dargestellt', { gr: 3.2, fett: true });
    s += T(RX0 + 5, SF - 5, 'Drei Schrägstriche: dreiadrige Verbindung (L1, L2, L3). /Lage verweist auf Blatt und Strompfad im Stromlaufplan.', { gr: 2, farbe: '#555' });
    return [{ titel: 'Übersichtsschaltplan', unter: 'einpolige Darstellung nach DIN EN 61082', inhalt: s }];
  }

  // ---------- Aufbauplan (Montageplatte und Tür) ----------
  const MASSE = { ls1: [18, 90, 'LS 1-polig'], ls3: [54, 90, 'LS 3-polig'], sich: [18, 90, 'Sicherungssockel'], mss: [45, 90, 'Motorschutzschalter'], hs3: [45, 90, 'Hauptschalter'], mrel3: [45, 80, 'Motorschutzrelais'], trafo: [72, 90, 'Trafo / Netzteil'] };
  function aufbauSeiten() {
    const G2 = geraete(), reihen = [[], [], []], tuer = [], feld = [], kl = {};
    Object.keys(G2).sort(NAT).forEach(function (k) {
      const d = G2[k];
      if (d.art === 'klemme') { d.el.forEach(function (e) { (kl[k] || (kl[k] = [])).push(e.nr || '?'); }); return; }
      if (d.spule) { const zr = d.spule.t !== 'spule'; reihen[1].push({ bmk: k, b: zr ? 22.5 : 45, h: zr ? 90 : 85, n: zr ? 'Zeitrelais' : d.spule.art === 'hilfs' ? 'Hilfsschütz' : 'Leistungsschütz', txt: d.spule.txt }); return; }
      const h = d.haupt;
      if (h && MASSE[h.t]) { const m = MASSE[h.t]; reihen[h.t === 'mrel3' ? 1 : h.t === 'trafo' ? 2 : 0].push({ bmk: k, b: m[0], h: m[1], n: m[2], txt: h.txt }); return; }
      if (d.art === 'hand' && d.el.every(function (e) { return e.t === 'p_no' || e.t === 'p_nc'; })) { feld.push(k + ' Positionsschalter'); return; }
      if (d.art === 'hand' || (h && (h.t === 'lampe' || h.t === 'hupe'))) { const e = d.el[0]; tuer.push({ bmk: k, art: h ? h.t : d.el.some(function (x) { return x.t === 'nh'; }) ? 'nh' : d.el.some(function (x) { return x.t === 'r_no' || x.t === 'r_nc'; }) ? 'dreh' : 'taster', txt: d.el.map(function (x) { return x.txt; }).filter(Boolean)[0] || '', farbe: h && h.t === 'lampe' ? h.farbe : '' }); return; }
      if (h && (h.t === 'motor3' || h.t === 'motorYD')) feld.push(k + ' Motor' + (h.txt ? ' (' + h.txt + ')' : ''));
    });
    Object.keys(kl).sort(NAT).forEach(function (k) { const n = kl[k].sort(NAT); reihen.push([{ bmk: k, b: Math.max(20, n.length * 5.2 + 10), h: 45, n: n.length + ' Klemmen', txt: n.join(' '), klemme: n }]); });
    const zeilen = reihen.filter(function (r) { return r.length; });
    if (!zeilen.length && !tuer.length) return [];
    const KANAL = 60, RAND = 30;
    const rb = zeilen.map(function (r) { return r.reduce(function (s, g) { return s + g.b; }, 0) + (r.length - 1) * 0; });
    const pw = Math.max(220, Math.max.apply(null, rb.concat([0])) + 2 * RAND), ph = KANAL + zeilen.reduce(function (s, r) { return s + Math.max.apply(null, r.map(function (g) { return g.h; })) + KANAL; }, 0);
    const fl = [250, 225];
    const skal = [1, 0.5, 0.4, 0.25, 0.2].filter(function (f) { return pw * f <= fl[0] && ph * f <= fl[1]; })[0] || 0.1;
    const X = RX0 + 12, Y = 30;
    let s = T(RX0 + 5, 19.5, 'Aufbauplan – Montageplatte (Vorderansicht) und Schaltschranktür', { gr: 3.2, fett: true });
    s += RE(X, Y, pw * skal, ph * skal, { farbe: '#000', st: 0.5, fill: '#FAFAF7' });
    let y = Y + KANAL * skal;
    s += RE(X + 10 * skal, Y + 10 * skal, pw * skal - 20 * skal, (KANAL - 20) * skal, { farbe: '#868E96', st: 0.25, fill: '#E9ECEF' }) + T(X + pw * skal / 2, Y + KANAL / 2 * skal, 'Kabelkanal', { gr: 1.8, ausr: 'middle', mitte: true, farbe: '#495057' });
    zeilen.forEach(function (r, ri) {
      const hmax = Math.max.apply(null, r.map(function (g) { return g.h; }));
      const ym = y + hmax / 2 * skal;
      s += RE(X + 8 * skal, ym - 17.5 * skal, pw * skal - 16 * skal, 35 * skal, { farbe: '#ADB5BD', st: 0.2, fill: '#DEE2E6' });   // Hutschiene 35 mm
      let x = X + RAND * skal;
      r.forEach(function (g) {
        const w = g.b * skal, h = g.h * skal, y0 = ym - h / 2;
        s += RE(x, y0, w, h, { farbe: '#000', st: 0.3, fill: '#fff' });
        if (g.klemme) g.klemme.forEach(function (n, i) { const xx = x + 5 * skal + i * 5.2 * skal; s += L(xx, y0, xx, y0 + h, { st: 0.1, farbe: '#999' }); if (5.2 * skal >= 2) s += T(xx + 2.6 * skal, y0 + h / 2, n, { gr: Math.min(1.6, 5.2 * skal * 0.6), ausr: 'middle', mitte: true }); });
        else s += T(x + w / 2, y0 + h * 0.35, g.bmk, { gr: Math.min(2.6, w / 3.2), fett: true, ausr: 'middle', mitte: true }) + T(x + w / 2, y0 + h * 0.62, g.n.split(' ')[0], { gr: Math.min(1.6, w / 7), ausr: 'middle', mitte: true, farbe: '#555' });
        if (g.klemme) s += T(x, y0 - 1.2, g.bmk, { gr: 2.2, fett: true });
        x += w;
      });
      y += hmax * skal;
      s += RE(X + 10 * skal, y + 10 * skal, pw * skal - 20 * skal, (KANAL - 20) * skal, { farbe: '#868E96', st: 0.25, fill: '#E9ECEF' });
      y += KANAL * skal;
      s += T(X + pw * skal + 2, ym, 'Reihe ' + (ri + 1) + ': ' + zahl(rb[ri]) + ' mm' + (r[0].klemme ? '' : ' (' + zahl(rb[ri] / 18, 1) + ' TE)'), { gr: 1.9, mitte: true, farbe: '#495057' });
    });
    s += T(X, Y + ph * skal + 5, 'Montageplatte mind. ' + zahl(pw) + ' × ' + zahl(ph) + ' mm · Maßstab 1:' + zahl(1 / skal, (1 / skal) % 1 ? 1 : 0) + ' · Hutschiene TS 35, Kanäle 40 mm', { gr: 2.2 });
    // Tür
    const TX = 300, TY = 30, TW = 100;
    if (tuer.length) {
      const spalten = 3, abst = 30, th = Math.ceil(tuer.length / spalten) * abst + 20;
      s += RE(TX, TY, TW, th, { farbe: '#000', st: 0.5, fill: '#F8F9FA' }) + T(TX, TY - 2, 'Schaltschranktür (Bedienfeld)', { gr: 2.4, fett: true });
      tuer.forEach(function (g, i) {
        const cx = TX + 18 + (i % spalten) * abst, cy = TY + 16 + Math.floor(i / spalten) * abst;
        const fb = { rot: '#E03131', gruen: '#2F9E44', gelb: '#FAB005', weiss: '#fff', blau: '#1C7ED6' };
        if (g.art === 'nh') s += KR(cx, cy, 9, { fill: '#FAB005', farbe: '#000' }) + KR(cx, cy, 6.5, { fill: '#E03131', farbe: '#000' });
        else if (g.art === 'lampe') s += KR(cx, cy, 6, { fill: fb[g.farbe] || '#fff', farbe: '#000' }) + KR(cx, cy, 3.6, { fill: '#fff', farbe: '#000', st: 0.2 }).replace('fill="#fff"', 'fill="#fff" fill-opacity="0.45"');
        else if (g.art === 'hupe') s += KR(cx, cy, 6, { fill: '#343A40', farbe: '#000' }) + KR(cx, cy, 2, { fill: '#868E96', farbe: '#000' });
        else if (g.art === 'dreh') s += KR(cx, cy, 6, { fill: '#212529', farbe: '#000' }) + RE(cx - 1.2, cy - 5, 2.4, 10, { fill: '#ADB5BD', farbe: '#000', st: 0.2 });
        else s += KR(cx, cy, 6, { fill: /aus|stop|halt/i.test(g.txt) ? '#E03131' : /ein|start|rechts|links|auf|ab/i.test(g.txt) ? '#2F9E44' : '#212529', farbe: '#000' }) + KR(cx, cy, 4.4, { farbe: '#fff', st: 0.25 });
        s += T(cx, cy + 10.5, g.bmk, { gr: 2.2, fett: true, ausr: 'middle' }) + T(cx, cy + 13.3, (g.txt || '').slice(0, 14), { gr: 1.8, ausr: 'middle', farbe: '#444' });
      });
    }
    if (feld.length) {
      const fy = TY + (tuer.length ? Math.ceil(tuer.length / 3) * 30 + 34 : 0);
      s += T(TX, fy, 'Außerhalb des Schaltschranks (im Feld)', { gr: 2.4, fett: true });
      feld.forEach(function (f, i) { s += T(TX + 2, fy + 5 + i * 4, '• ' + f, { gr: 2.1 }); });
    }
    return [{ titel: 'Aufbauplan', unter: 'Geräteanordnung, Maße angenähert (Herstellerangaben prüfen)', inhalt: s }];
  }
  function planSeiten(welche) {
    const p = P.projekt.plaene, o = [];
    if (welche ? welche === 'uebersicht' : p.uebersicht) uebersichtSeiten().forEach(function (x) { o.push(x); });
    if (welche ? welche === 'anschluss' : p.anschluss) anschlussplanSeiten().forEach(function (x) { o.push(x); });
    if (welche ? welche === 'aufbau' : p.aufbau) aufbauSeiten().forEach(function (x) { o.push(x); });
    return o;
  }
  function seitenSvg(inhalt, ctx) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BW + ' ' + BH + '">' + rahmen('', inhalt, ctx) + '</svg>'; }

  function mappe() {
    const S = netzStatisch(), G2 = geraete();
    const listen = [];
    const proSeite = Math.floor((SF - 24) / 5) - 1;
    const pl = planSeiten();
    [['Betriebsmittelliste', BM_SPALTEN, bmListe()], ['Verdrahtungsliste', VD_SPALTEN, P.projekt.plaene.verdrahtung ? verdrahtung() : []], ['Verbindungsliste', VB_SPALTEN, verbindungen()], ['Klemmenplan', KL_SPALTEN, klemmenListe()]].forEach(function (x) {
      if (!x[2].length) return;
      for (let i = 0; i < x[2].length; i += proSeite) listen.push({ titel: x[0], spalten: x[1], zeilen: x[2].slice(i, i + proSeite) });
    });
    const von = P.blaetter.length + pl.length + listen.length;
    const seiten = P.blaetter.map(function (b) { return { titel: b.titel, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BW + ' ' + BH + '">' + blattSvg(b.id, { S: S, G2: G2, listen: pl.length + listen.length }) + '</svg>' }; });
    pl.forEach(function (x, i) { seiten.push({ titel: x.titel, svg: seitenSvg(x.inhalt, { ohnePfade: true, titel: x.titel, unter: x.unter, nr: P.blaetter.length + i + 1, von: von }) }); });
    listen.forEach(function (l, i) {
      const ctx = { ohnePfade: true, titel: l.titel, unter: 'aus dem Stromlaufplan erzeugt', nr: P.blaetter.length + pl.length + i + 1, von: von };
      seiten.push({ titel: l.titel, svg: seitenSvg(T(RX0 + 5, 26, l.titel, { gr: 5, fett: true }) + tabelleSvg(RX0 + 5, 32, l.spalten, l.zeilen, 5), ctx) });
    });
    return seiten;
  }

  // ======================================================================
  //  Editor
  // ======================================================================
  const ED = { werkzeug: 'wahl', typ: null, wahl: null, wahlL: null, passen: true, raster: true, linie: null, zeiger: null, ziehen: null, rahmen: null, letzte: {} };
  // Mehrfachauswahl über den Editor-Kern: Umschalt-Klick, Umschalt-Ziehen (Rahmen), Strg+A
  const AW = Editor.auswahl({ elemente: function () { return P.el.filter(function (e) { return e.b === P.aktiv; }); }, rahmen: boxVon, schluessel: function (e) { return e.id; } });
  function mehrfach() { return AW.anzahl() > 1; }
  function wahlUebernehmen() { ED.wahlL = null; ED.wahl = AW.anzahl() === 1 ? AW.liste()[0].id : null; eigenschaftenZeigen(); zeichnen(); }
  function wahlRahmen(b) { return '<rect x="' + (b[0] - 1.5) + '" y="' + (b[1] - 1.5) + '" width="' + (b[2] - b[0] + 3) + '" height="' + (b[3] - b[1] + 3) + '" fill="rgba(217,84,44,.06)" stroke="#D9542C" stroke-width="0.4" stroke-dasharray="1.5 1" pointer-events="none"/>'; }
  // Gruppe ziehen: Leitungen mit einem Ende an der Gruppe werden nachgeführt, Leitungen zwischen zwei Gruppenmitgliedern verschoben
  // Leitungen zu einer Gruppe: ganz = beide Enden an der Gruppe (auch über Abzweige), dran(q) = Punkt an einem Anschluss oder einer gewählten Schiene
  function gruppenLeitungen(liste) {
    const pins = {};
    liste.forEach(function (e) { pinsVon(e).forEach(function (q) { pins[q[0] + ',' + q[1]] = 1; }); });
    // Leitungsenden an einem Anschluss oder auf einer gewählten Potentialschiene
    const dran = function (q) { return !!pins[q[0] + ',' + q[1]] || liste.some(function (e) { return e.t === 'pot' && e.y === q[1] && q[0] >= e.x && q[0] <= e.x + e.len; }); };
    // Leitungen, die ganz mitwandern, nehmen Abzweige mit, die auf ihnen enden (wiederholen, bis sich nichts mehr ändert)
    const ganz = {}, punkte = {};
    let mehr = true;
    while (mehr) {
      mehr = false;
      P.ltg.forEach(function (w) {
        if (w.b !== P.aktiv || ganz[w.id]) return;
        const n = w.p.length - 1;
        if ((dran(w.p[0]) || punkte[w.p[0][0] + ',' + w.p[0][1]]) && (dran(w.p[n]) || punkte[w.p[n][0] + ',' + w.p[n][1]])) {
          ganz[w.id] = 1; mehr = true;
          dicht(w.p).forEach(function (q) { punkte[q[0] + ',' + q[1]] = 1; });
        }
      });
    }
    return { ganz: ganz, dran: function (q) { return dran(q) || !!punkte[q[0] + ',' + q[1]]; } };
  }
  function gruppeStart(g, geklickt, nur) {
    const liste = nur || AW.liste(), gl = gruppenLeitungen(liste), ganz = gl.ganz, dran = gl.dran, punkte = {};
    const ltg = [];
    P.ltg.forEach(function (w) {
      if (w.b !== P.aktiv) return;
      const n = w.p.length - 1, a = !!ganz[w.id] || dran(w.p[0]) || !!punkte[w.p[0][0] + ',' + w.p[0][1]], b = !!ganz[w.id] || dran(w.p[n]) || !!punkte[w.p[n][0] + ',' + w.p[n][1]];
      if (a || b) ltg.push({ w: w, a: a, b: b, orig: w.p.map(function (q) { return q.slice(); }) });
    });
    ED.ziehen = { gruppe: liste.map(function (e) { return { e: e, x: e.x, y: e.y }; }), ltg: ltg, start: g, geklickt: geklickt, bewegt: false };
  }
  // Kopieren, Einfügen, Duplizieren: Schaltzeichen samt Leitungen zwischen ihnen. Geräte (Spule, Motor, Schutzorgan …)
  // bekommen ein neues Kennzeichen; Kontakte einer mitkopierten Spule folgen ihr, andere behalten ihr Kennzeichen.
  function kopieren() {
    const liste = AW.anzahl() ? AW.liste() : ED.wahl && elVon(ED.wahl) ? [elVon(ED.wahl)] : [];
    if (!liste.length) return false;
    const ganz = gruppenLeitungen(liste).ganz;
    ED.ablage = { el: JSON.parse(JSON.stringify(liste)), ltg: JSON.parse(JSON.stringify(P.ltg.filter(function (w) { return ganz[w.id]; }))), mal: 0 };
    melde(liste.length === 1 ? '1 Schaltzeichen kopiert.' : liste.length + ' Schaltzeichen kopiert.');
    return true;
  }
  function einfuegen() {
    const A0 = ED.ablage; if (!A0 || !A0.el.length) return false;
    werkzeug('wahl');
    A0.mal++;
    let dx = 4 * A0.mal, dy = 4 * A0.mal;
    A0.el.forEach(function (e) { dx = Math.min(dx, XMAX - e.x - (e.t === 'pot' ? e.len : 0)); dy = Math.min(dy, YMAX - e.y); });
    dx = Math.max(0, dx); dy = Math.max(0, dy);
    const neuBmk = {}, neue = [];
    // erst die Geräte (neues Kennzeichen), dann Kontakte und Übriges
    const reihe = A0.el.filter(function (e) { return e.bmk && !KONTAKT[e.t] && e.t !== 'hk3' && e.t !== 'klemme' && SYM[e.t].kz; }).concat(A0.el.filter(function (e) { return !(e.bmk && !KONTAKT[e.t] && e.t !== 'hk3' && e.t !== 'klemme' && SYM[e.t].kz); }));
    reihe.forEach(function (e) {
      const c = JSON.parse(JSON.stringify(e)); c.id = neueId('e'); c.b = P.aktiv; c.x = e.x + dx; c.y = e.y + dy;
      if (c.bmk && !KONTAKT[c.t] && c.t !== 'hk3' && c.t !== 'klemme' && SYM[c.t].kz) { if (!neuBmk[e.bmk]) neuBmk[e.bmk] = naechstesBmk(c.t === 'spule' ? (e.bmk.charAt(1) || 'Q') : SYM[c.t].kz); c.bmk = neuBmk[e.bmk]; }
      else if (c.bmk && neuBmk[e.bmk]) c.bmk = neuBmk[e.bmk];
      P.el.push(c); neue.push(c);
    });
    A0.ltg.forEach(function (w) { P.ltg.push({ id: neueId('l'), b: P.aktiv, p: w.p.map(function (q) { return [q[0] + dx, q[1] + dy]; }) }); });
    neue.forEach(function (c) { auftrennen(c); });
    AW.setze(neue); ED.wahlL = null; ED.wahl = neue.length === 1 ? neue[0].id : null;
    neu();
    return true;
  }
  function gruppeZiehen(g) {
    const z = ED.ziehen;
    let dx = g[0] - z.start[0], dy = g[1] - z.start[1];
    if (!dx && !dy && !z.bewegt) return;
    z.gruppe.forEach(function (q) { dx = Math.min(XMAX - q.x, Math.max(-q.x, dx)); dy = Math.min(YMAX - q.y, Math.max(-q.y, dy)); });
    z.bewegt = true;
    z.gruppe.forEach(function (q) { q.e.x = q.x + dx; q.e.y = q.y + dy; });
    z.ltg.forEach(function (l) {
      let p0 = l.orig.map(function (q) { return q.slice(); });
      if (l.a && l.b) p0 = p0.map(function (q) { return [q[0] + dx, q[1] + dy]; });
      else {
        const i = l.a ? 0 : p0.length - 1, nb = i === 0 ? 1 : p0.length - 2;
        p0[i] = [p0[i][0] + dx, p0[i][1] + dy];
        if (p0[nb] && p0[nb][0] !== p0[i][0] && p0[nb][1] !== p0[i][1]) { const c = [p0[nb][0], p0[i][1]]; if (i === 0) p0.splice(1, 0, c); else p0.splice(p0.length - 1, 0, c); }
      }
      l.w.p = vereinfachen(p0);
    });
    zeichnen();
  }
  // Ausrichten und Verteilen (Editor-Kern): jedes Schaltzeichen einzeln aufs Raster schieben, angeschlossene Leitungen gehen mit
  function ausrichtSchieben(e, dx, dy) {
    const sx = Math.round(dx / G), sy = Math.round(dy / G);
    if (!sx && !sy) return;
    gruppeStart([0, 0], e, [e]); gruppeZiehen([sx, sy]); ED.ziehen = null;
  }
  function ausrichtFertig() {
    P.ltg = P.ltg.filter(function (w) { return w.p.length >= 2; });
    AW.liste().forEach(function (e) { auftrennen(e); });
    neu();
  }
  // Ansicht (Zoom, Verschieben, zwei Finger) und Verlauf kommen aus dem Editor-Kern (assets/editor.js)
  let A = null, V = null, imVerlauf = false, flaecheAlt = '';
  let uhr = 0, reiter = 'zeichnen';
  function svg() { return $('slp-flaeche'); }
  function melde(t) { const m = $('slp-meldung'); m.textContent = t; clearTimeout(melde.u); melde.u = setTimeout(function () { m.textContent = ''; }, 6000); }
  function speichern(sofort) {
    clearTimeout(uhr);
    const tu = function () { try { localStorage.setItem(SPEICHER, JSON.stringify(P)); } catch (e) { melde('Speichern im Browser nicht möglich. Plan als Datei sichern.'); } };
    if (sofort) tu(); else uhr = setTimeout(tu, 250);
  }
  function elVon(id) { return P.el.filter(function (e) { return e.id === id; })[0] || null; }
  function ltgVon(id) { return P.ltg.filter(function (w) { return w.id === id; })[0] || null; }
  function neu() {
    speichern();
    if (V && !imVerlauf) V.merke();
    if (SIM.an) simulieren();
    zeichnen(); eigenschaftenZeigen(); blattLeiste(); zaehler();
    if (reiter !== 'zeichnen') zeigeReiter(reiter);
  }
  function zaehler() {
    const w = pruefen(), f = w.filter(function (x) { return x.stufe === 'fehler'; }).length;
    const z = $('slp-zahl'); z.textContent = f ? String(f) : w.length ? String(w.length) : '✓'; z.className = 'zahl ' + (f ? 'schlecht' : w.length ? 'mittel' : 'gut');
    const G2 = geraete();
    $('slp-kurz').textContent = P.blaetter.length + (P.blaetter.length === 1 ? ' Blatt' : ' Blätter') + ' · ' + Object.keys(G2).filter(function (k) { return G2[k].art !== 'klemme'; }).length + ' Betriebsmittel · ' + P.ltg.length + ' Leitungen';
  }
  // Ausdehnung für „Einpassen“: das ganze Blatt, auf schmalen Flächen nur der gezeichnete Inhalt
  function inhaltRahmen() {
    const blatt = [RX0 - 4, RY0 - 4, RX1 + 4, RY1 + 4];
    const s = svg(), r = s ? s.getBoundingClientRect() : { width: 1000 };
    if (r.width >= 700) return blatt;
    // schmale Fläche: auf den gezeichneten Inhalt einpassen
    let x1 = -1, y1 = -1;
    P.el.forEach(function (e) { if (e.b !== P.aktiv) return; const b = boxVon(e); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); });
    P.ltg.forEach(function (w) { if (w.b !== P.aktiv) return; w.p.forEach(function (q) { x1 = Math.max(x1, q[0] * G); y1 = Math.max(y1, q[1] * G); }); });
    if (x1 < 0) return blatt;
    return [RX0 - 3, RY0 - 3, RX0 - 3 + Math.max(80, x1 + 10 - (RX0 - 3)), RY0 - 3 + Math.max(60, y1 + 8 - (RY0 - 3))];
  }
  // Ausschnitt auf einen Punkt (mm) mit gegebener Breite setzen
  function zeigeAuf(mx, my, breite) {
    const b = A.breite(), s2 = b / breite, h = A.sicht()[3] * A.s();
    ED.passen = false; A.setze(s2, b / 2 - mx * s2, h / 2 - my * s2);
  }
  function zeichnen() {
    const s = svg(), r = s ? s.getBoundingClientRect() : null; if (!r || !r.width || !A) return;
    // erst einpassen bzw. die viewBox an eine neue Flächengröße anpassen (der Kern ruft zeichnen dann erneut)
    if (ED.passen) { ED.passen = false; flaecheAlt = ''; A.passen(); A.neu(); return; }
    const groesse = Math.round(r.width) + 'x' + Math.round(r.height);
    if (groesse !== flaecheAlt) { flaecheAlt = groesse; A.neu(); return; }
    const ctx = { edit: !SIM.an, sim: SIM.an, raster: ED.raster && !SIM.an };
    let o = blattSvg(P.aktiv, ctx);
    // Auswahl
    AW.aufraeumen();
    if (mehrfach()) AW.liste().forEach(function (x) { o += wahlRahmen(boxVon(x)); });
    if (ED.rahmen) { const r0 = ED.rahmen, x0 = Math.min(r0[0], r0[2]), y0 = Math.min(r0[1], r0[3]); o += '<rect x="' + x0 + '" y="' + y0 + '" width="' + Math.abs(r0[2] - r0[0]) + '" height="' + Math.abs(r0[3] - r0[1]) + '" fill="rgba(28,126,214,.08)" stroke="#1C7ED6" stroke-width="0.4" stroke-dasharray="1.5 1" pointer-events="none"/>'; }
    const e = elVon(ED.wahl);
    if (e && e.b === P.aktiv) { const b = boxVon(e); o += '<rect x="' + (b[0] - 1.5) + '" y="' + (b[1] - 1.5) + '" width="' + (b[2] - b[0] + 3) + '" height="' + (b[3] - b[1] + 3) + '" fill="rgba(217,84,44,.06)" stroke="#D9542C" stroke-width="0.4" stroke-dasharray="1.2 0.8" pointer-events="none"/>'; }
    const w = ltgVon(ED.wahlL);
    if (w && w.b === P.aktiv) o += '<polyline points="' + w.p.map(function (q) { return q[0] * G + ',' + q[1] * G; }).join(' ') + '" fill="none" stroke="#D9542C" stroke-width="1.2" stroke-opacity=".45" pointer-events="none"/>';
    // Anschlusspunkte beim Zeichnen
    if (!SIM.an && (ED.werkzeug === 'leitung' || ED.werkzeug === 'setzen')) P.el.forEach(function (x) { if (x.b !== P.aktiv) return; pinsVon(x).forEach(function (p) { o += KR(p[0] * G, p[1] * G, 0.8, { farbe: '#1C7ED6', st: 0.25 }); }); });
    if (ED.linie && ED.linie.length) {
      const pts = ED.linie.concat(ED.zeiger ? ecke(ED.linie[ED.linie.length - 1], ED.zeiger) : []);
      o += '<polyline points="' + pts.map(function (q) { return q[0] * G + ',' + q[1] * G; }).join(' ') + '" fill="none" stroke="#D9542C" stroke-width="0.5" stroke-dasharray="1.2 0.8" pointer-events="none"/>';
    }
    if (ED.zeiger && !SIM.an && (ED.werkzeug === 'leitung' || ED.werkzeug === 'setzen')) o += KR(ED.zeiger[0] * G, ED.zeiger[1] * G, 1.2, { farbe: '#D9542C', st: 0.35 });
    s.innerHTML = o;
    $('slp-hinweis').textContent = SIM.an ? 'Simulation: Taster gedrückt halten, Schalter und Schutzgeräte antippen. Leitungsfarben zeigen das Potential (braun L1, schwarz L2, grau L3, blau N, rot Kurzschluss).'
      : ED.werkzeug === 'leitung' ? 'Leitung: Punkte antippen, rechtwinklig wird automatisch geknickt. Auf einem Anschluss oder einer Leitung endet sie, sonst Doppeltipp oder „Fertig“.'
        : ED.werkzeug === 'setzen' ? SYM[ED.typ].n + ': Stelle im Plan antippen. Auf eine Leitung gesetzt, wird sie aufgetrennt.'
          : 'Auswählen und Ziehen, Schaltzeichen auch direkt aus der Palette. Leere Fläche verschiebt die Ansicht, Strg + Mausrad zoomt. Umschalt + Klick oder Umschalt + Ziehen wählt mehrere, Strg + A alle. R dreht, Entf löscht.';
  }
  function ecke(a, b) { if (a[0] === b[0] || a[1] === b[1]) return [b]; return [[a[0], b[1]], b]; }
  function punkt(ev) {
    const s = svg(), m = s.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = s.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY;
    const q = p.matrixTransform(m.inverse());
    return { x: q.x, y: q.y };
  }
  const fang = function (p) { return [Math.max(0, Math.min(XMAX, Math.round(p.x / G))), Math.max(0, Math.min(YMAX, Math.round(p.y / G)))]; };
  function aufLeitung(b, p) {   // liegt der Punkt auf einer Leitung, Schiene oder an einem Anschluss?
    if (P.el.some(function (e) { return e.b === b && pinsVon(e).some(function (q) { return q[0] === p[0] && q[1] === p[1]; }); })) return true;
    return P.ltg.some(function (w) { return w.b === b && dicht(w.p).some(function (q) { return q[0] === p[0] && q[1] === p[1]; }); }) ||
      P.el.some(function (e) { return e.b === b && e.t === 'pot' && e.y === p[1] && p[0] >= e.x && p[0] <= e.x + e.len; });
  }
  function auftrennen(e) {   // Leitungen unter einem neu gesetzten Kontakt auftrennen
    const pins = pinsVon(e);
    (SYM[e.t].serie || []).forEach(function (pp) {
      const a = pins[pp[0]], b = pins[pp[1]];
      P.ltg.slice().forEach(function (w) {
        if (w.b !== e.b) return;
        const d = dicht(w.p);
        const ia = d.findIndex(function (q) { return q[0] === a[0] && q[1] === a[1]; }), ib = d.findIndex(function (q) { return q[0] === b[0] && q[1] === b[1]; });
        if (ia < 0 || ib < 0) return;
        const lo = Math.min(ia, ib), hi = Math.max(ia, ib);
        const teil1 = vereinfachen(d.slice(0, lo + 1)), teil2 = vereinfachen(d.slice(hi));
        P.ltg.splice(P.ltg.indexOf(w), 1);
        if (teil1.length >= 2) P.ltg.push({ id: neueId('l'), b: w.b, p: teil1 });
        if (teil2.length >= 2) P.ltg.push({ id: neueId('l'), b: w.b, p: teil2 });
      });
    });
  }
  function naechstesBmk(kz) {
    const G2 = geraete();
    let n = 1; while (G2['-' + kz + n]) n++;
    return '-' + kz + n;
  }
  function neuesElement(t, p) {
    const e = { id: neueId('e'), b: P.aktiv, t: t, x: p[0], y: p[1], r: 0, bmk: '', txt: '' };
    if (SPULE[t]) e.us = ED.letzte.us || '230AC';
    if (t === 'spule') { e.art = 'schuetz'; e.s = 2; e.o = 2; }
    if (t === 'spule_an' || t === 'spule_ab') e.zeit = 3;
    if (t === 'lampe') e.farbe = 'gruen';
    if (t === 'trafo') e.aus = '24DC';
    if (t === 'pot') { e.name = ED.letzte.pot || 'L1'; e.len = Math.max(1, Math.min(20, XMAX - p[0])); }
    if (t === 'verweis') e.name = ED.letzte.pot || 'L1';
    if (t === 'text') { e.txt = 'Text'; e.gr = 3.5; }
    if (t === 'klemme') { e.bmk = '-X1'; const n = P.el.filter(function (x) { return x.t === 'klemme' && x.bmk === '-X1'; }).map(function (x) { return parseInt(x.nr, 10) || 0; }); e.nr = String(n.length ? Math.max.apply(null, n) + 1 : 1); }
    else if (KONTAKT[t] && !HAND[t] || t === 'hk3') {
      const G2 = geraete();
      const passt = function (b) { const d = G2[b]; if (!d) return false; if (t === 'nov' || t === 'ncv') return d.art === 'zan' || d.art === 'zab'; if (t === 'hk3') return d.art === 'schuetz'; return ['schuetz', 'zan', 'zab', 'mrel', 'mss', 'hs', 'ls'].indexOf(d.art) >= 0; };
      e.bmk = passt(ED.letzte.spule) ? ED.letzte.spule : (Object.keys(G2).filter(passt)[0] || '-K1');
    } else if (SYM[t].kz) {
      const kz = t === 'spule' ? 'Q' : SYM[t].kz;
      e.bmk = naechstesBmk(kz);
    }
    return e;
  }
  // Schaltzeichen an einem Rasterpunkt einsetzen (Werkzeug „setzen“ oder aus der Palette gezogen)
  function setzeAn(typ, g) {
    const e = neuesElement(typ, g);
    P.el.push(e); auftrennen(e);
    ED.wahl = e.id; ED.wahlL = null; werkzeug('wahl'); neu();
  }
  function zeigerEinrichten() {
    const s = svg();
    let pan = null;
    s.addEventListener('pointerdown', function (ev) {
      if (ev.button !== undefined && ev.button > 0) return;
      // zwei Finger: zoomt und verschiebt der Editor-Kern
      if (A.gesten()) { pan = null; ED.ziehen = null; return; }
      const p = punkt(ev), g = fang(p);
      const tEl = ev.target.closest ? ev.target.closest('[data-id]') : null, tW = ev.target.closest ? ev.target.closest('[data-w]') : null;
      if (SIM.an) { if (tEl) simKlick(tEl.getAttribute('data-id'), ev); else startePan(ev); return; }
      if (ED.werkzeug === 'setzen') { setzeAn(ED.typ, g); return; }
      if (ED.werkzeug === 'leitung') {
        ev.preventDefault();
        if (!ED.linie) { ED.linie = [g]; zeichnen(); return; }
        const letzt = ED.linie[ED.linie.length - 1];
        if (letzt[0] === g[0] && letzt[1] === g[1]) { linieFertig(); return; }
        ED.linie = ED.linie.concat(ecke(letzt, g));
        if (aufLeitung(P.aktiv, g) && ED.linie.length >= 2) { linieFertig(); return; }
        zeichnen(); return;
      }
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
        if (tEl) { AW.klick(elVon(tEl.getAttribute('data-id')), true); wahlUebernehmen(); return; }
        AW.start(p.x, p.y, true); ED.rahmen = [p.x, p.y, p.x, p.y]; s.setPointerCapture(ev.pointerId); return;
      }
      if (tEl && mehrfach() && AW.ist(elVon(tEl.getAttribute('data-id')))) { gruppeStart(g, elVon(tEl.getAttribute('data-id'))); s.setPointerCapture(ev.pointerId); return; }
      if (tEl) {
        const e = elVon(tEl.getAttribute('data-id'));
        AW.setze([e]); ED.wahl = e.id; ED.wahlL = null;
        if (SPULE[e.t] || DREIPOL[e.t] && e.t !== 'hk3') ED.letzte.spule = e.bmk;
        const pins = pinsVon(e);
        const enden = [];
        P.ltg.forEach(function (w) { [0, w.p.length - 1].forEach(function (i) { if (w.b === e.b && pins.some(function (q) { return q[0] === w.p[i][0] && q[1] === w.p[i][1]; })) enden.push({ w: w, i: i }); }); });
        ED.ziehen = { e: e, start: g, x: e.x, y: e.y, enden: enden, orig: enden.map(function (z) { return z.w.p.map(function (q) { return q.slice(); }); }), bewegt: false };
        s.setPointerCapture(ev.pointerId);
        zeichnen(); eigenschaftenZeigen(); return;
      }
      if (tW) { AW.leeren(); ED.wahlL = tW.getAttribute('data-w'); ED.wahl = null; zeichnen(); eigenschaftenZeigen(); return; }
      if (ED.wahl || ED.wahlL || AW.anzahl()) { AW.leeren(); ED.wahl = null; ED.wahlL = null; eigenschaftenZeigen(); zeichnen(); }
      startePan(ev);
    });
    function startePan(ev) { pan = { x: ev.clientX, y: ev.clientY }; s.setPointerCapture(ev.pointerId); }
    s.addEventListener('pointermove', function (ev) {
      if (A.gesten()) { pan = null; return; }
      const p = punkt(ev);
      if (pan) { A.verschiebe(ev.clientX - pan.x, ev.clientY - pan.y); pan.x = ev.clientX; pan.y = ev.clientY; return; }
      if (ED.rahmen) { ED.rahmen[2] = p.x; ED.rahmen[3] = p.y; AW.ziehen(p.x, p.y); zeichnen(); return; }
      if (ED.ziehen && ED.ziehen.gruppe) { gruppeZiehen(fang(p)); return; }
      if (ED.ziehen) {
        const g = fang(p), z = ED.ziehen, dx = g[0] - z.start[0], dy = g[1] - z.start[1];
        if (!dx && !dy && !z.bewegt) return;
        z.bewegt = true;
        z.e.x = Math.max(0, Math.min(XMAX, z.x + dx)); z.e.y = Math.max(0, Math.min(YMAX, z.y + dy));
        const ddx = z.e.x - z.x, ddy = z.e.y - z.y;
        z.enden.forEach(function (en, k) {
          const p0 = z.orig[k].map(function (q) { return q.slice(); });
          p0[en.i] = [p0[en.i][0] + ddx, p0[en.i][1] + ddy];
          const nb = en.i === 0 ? 1 : p0.length - 2;
          if (p0[nb] && p0[nb][0] !== p0[en.i][0] && p0[nb][1] !== p0[en.i][1]) {
            const c = [p0[nb][0], p0[en.i][1]];
            if (en.i === 0) p0.splice(1, 0, c); else p0.splice(p0.length - 1, 0, c);
          }
          en.w.p = vereinfachen(p0);
        });
        zeichnen(); return;
      }
      if (ED.werkzeug === 'leitung' || ED.werkzeug === 'setzen') { const g = fang(p); if (!ED.zeiger || ED.zeiger[0] !== g[0] || ED.zeiger[1] !== g[1]) { ED.zeiger = g; zeichnen(); } }
    });
    const ende = function () {
      if (pan) { pan = null; return; }
      if (ED.rahmen) { ED.rahmen = null; AW.ende(); wahlUebernehmen(); return; }
      if (ED.ziehen && ED.ziehen.gruppe) {
        const z = ED.ziehen; ED.ziehen = null;
        if (z.bewegt) { P.ltg = P.ltg.filter(function (w) { return w.p.length >= 2; }); z.gruppe.forEach(function (q) { auftrennen(q.e); }); neu(); }
        else { AW.setze([z.geklickt]); wahlUebernehmen(); }
        return;
      }
      if (ED.ziehen) {
        const z = ED.ziehen; ED.ziehen = null;
        if (z.bewegt) {
          P.ltg = P.ltg.filter(function (w) { return w.p.length >= 2; });
          auftrennen(z.e); neu();
        }
      }
    };
    s.addEventListener('pointerup', ende);
    s.addEventListener('pointercancel', ende);
    s.addEventListener('pointerleave', function () { if (ED.zeiger) { ED.zeiger = null; zeichnen(); } });
    s.addEventListener('dblclick', function (ev) { if (ED.werkzeug === 'leitung' && ED.linie) { ev.preventDefault(); linieFertig(); } });
  }
  function linieFertig() {
    if (ED.linie && ED.linie.length >= 2) {
      const p = vereinfachen(ED.linie);
      if (p.length >= 2) { P.ltg.push({ id: neueId('l'), b: P.aktiv, p: p }); }
    }
    ED.linie = null; neu();
  }
  function werkzeug(w, typ) {
    if (ED.linie && w !== 'leitung') { ED.linie = null; }
    ED.werkzeug = w; ED.typ = typ || null;
    document.querySelectorAll('#slp-palette button').forEach(function (b) { b.setAttribute('aria-pressed', String((w === 'setzen' && b.getAttribute('data-typ') === typ) || (w !== 'setzen' && b.getAttribute('data-werkzeug') === w))); });
    $('slp-fertig').hidden = w !== 'leitung';
    zeichnen();
  }
  function loeschen() {
    if (mehrfach()) { const weg = AW.liste().map(function (e) { return e.id; }); P.el = P.el.filter(function (e) { return weg.indexOf(e.id) < 0; }); AW.leeren(); ED.wahl = null; neu(); return; }
    if (ED.wahl) { P.el = P.el.filter(function (e) { return e.id !== ED.wahl; }); ED.wahl = null; neu(); }
    else if (ED.wahlL) { P.ltg = P.ltg.filter(function (w) { return w.id !== ED.wahlL; }); ED.wahlL = null; neu(); }
  }
  function drehen() { const e = elVon(ED.wahl); if (!e || e.t === 'pot' || e.t === 'text') return; e.r = (e.r + 1) % 4; neu(); }
  // Tastenkürzel: Rückgängig, Löschen und Esc über den Editor-Kern; R, L und Enter bleiben seitenspezifisch
  function tastenEinrichten() {
    Editor.tasten($('slp-ansicht-zeichnen'), {
      zurueck: V.zurueck, vor: V.vor,
      loeschen: function () { if (SIM.an || (!ED.wahl && !ED.wahlL && !mehrfach())) return false; loeschen(); return true; },
      alle: function () { if (SIM.an) return false; werkzeug('wahl'); AW.alle(); wahlUebernehmen(); return true; },
      kopieren: function () { if (SIM.an) return false; return kopieren(); },
      einfuegen: function () { if (SIM.an) return false; return einfuegen(); },
      duplizieren: function () { if (SIM.an || !kopieren()) return false; return einfuegen(); },
      esc: function () { if (SIM.an) return; if (ED.linie) linieFertig(); else { werkzeug('wahl'); AW.leeren(); ED.wahl = null; ED.wahlL = null; eigenschaftenZeigen(); zeichnen(); } }
    });
    document.addEventListener('keydown', function (ev) {
      if (reiter !== 'zeichnen' || SIM.an || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target && ev.target.tagName;
      if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA' || t === 'BUTTON' && ev.key === 'Enter') return;
      if (ev.key === 'r' || ev.key === 'R') drehen();
      if (ev.key === 'l' || ev.key === 'L') werkzeug('leitung');
      if (ev.key === 'Enter' && ED.linie) linieFertig();
    });
  }

  // ---------- Simulation bedienen ----------
  function simKlick(id, ev) {
    const e = elVon(id); if (!e || !e.bmk) return;
    const G2 = geraete(), d = G2[e.bmk]; if (!d) return;
    const z = devZ(e.bmk);
    if (e.t === 's_no' || e.t === 's_nc') { druecken(e.bmk); if (ev) ev.preventDefault(); return; }
    if (HAND[e.t]) z.gedrueckt = !z.gedrueckt;
    else if (d.art === 'mss' || d.art === 'ls' || d.art === 'hs' || d.art === 'sich') { z.ein = !z.ein; z.ausgeloest = false; }
    else if (d.art === 'mrel') z.ausgeloest = !z.ausgeloest;
    else return;
    simulieren(); zeichnen(); bedienungZeigen();
  }
  function druecken(bmk) { devZ(bmk).gedrueckt = true; SIM.gehalten[bmk] = 1; simulieren(); zeichnen(); bedienungZeigen(); }
  function loslassen() {
    const k = Object.keys(SIM.gehalten); if (!k.length) return;
    k.forEach(function (b) { devZ(b).gedrueckt = false; }); SIM.gehalten = {};
    simulieren(); zeichnen(); bedienungZeigen();
  }
  function simUmschalten(an) {
    SIM.an = an; SIM.dev = {}; SIM.meld = []; SIM.gehalten = {}; SIM.netz = true;
    ED.linie = null; werkzeug('wahl');
    document.body.classList.toggle('slp-sim', an);
    $('slp-sim').textContent = an ? 'Simulation beenden' : 'Simulation starten';
    $('slp-sim').setAttribute('aria-pressed', String(an));
    if (an) simulieren(); else { clearTimeout(SIM.uhr); SIM.erg = null; }
    zeichnen(); eigenschaftenZeigen();
  }
  function bedienungZeigen() {
    if (!SIM.an) return;
    const z = $('slp-eigen'); z.innerHTML = '';
    const G2 = geraete();
    z.append(el('h3', '', 'Bedienung'));
    const netz = knopf(SIM.netz ? 'Netz ausschalten' : 'Netz einschalten', function () { SIM.netz = !SIM.netz; simulieren(); zeichnen(); bedienungZeigen(); }, SIM.netz ? 'klein' : 'klein knopf-haupt');
    const zur = knopf('Alles in Ruhestellung', function () { SIM.dev = {}; SIM.meld = []; simulieren(); zeichnen(); bedienungZeigen(); }, 'klein');
    const r0 = el('div', 'knopf-reihe'); r0.append(netz, zur); z.append(r0);
    const gruppe = function (titel, liste) { if (!liste.length) return; z.append(el('h4', '', titel)); const r = el('div', 'slp-bedien'); liste.forEach(function (x) { r.append(x); }); z.append(r); };
    const keys = Object.keys(G2).sort(function (a, b) { return a.localeCompare(b, 'de', { numeric: true }); });
    gruppe('Befehlsgeber', keys.filter(function (k) { return G2[k].art === 'hand'; }).map(function (k) {
      const d = G2[k], zz = devZ(k), taster = d.el.some(function (e) { return e.t === 's_no' || e.t === 's_nc'; });
      const name = k + (d.el.map(function (e) { return e.txt; }).filter(function (t) { return t; })[0] ? ' ' + d.el.map(function (e) { return e.txt; }).filter(function (t) { return t; })[0] : '');
      const b = el('button', 'knopf klein' + (zz.gedrueckt ? ' an' : ''), name);
      b.type = 'button'; b.setAttribute('aria-pressed', String(zz.gedrueckt));
      if (taster) {
        b.title = 'gedrückt halten';
        b.addEventListener('pointerdown', function (ev) { ev.preventDefault(); druecken(k); });
        b.addEventListener('keydown', function (ev) { if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) { ev.preventDefault(); druecken(k); } });
        b.addEventListener('keyup', function (ev) { if (ev.key === ' ' || ev.key === 'Enter') loslassen(); });
      } else b.addEventListener('click', function () { zz.gedrueckt = !zz.gedrueckt; simulieren(); zeichnen(); bedienungZeigen(); });
      return b;
    }));
    gruppe('Schutz und Schalten', keys.filter(function (k) { return ['mss', 'ls', 'hs', 'sich', 'mrel'].indexOf(G2[k].art) >= 0; }).map(function (k) {
      const d = G2[k], zz = devZ(k);
      const t = d.art === 'mrel' ? (zz.ausgeloest ? k + ' zurückstellen' : k + ' Überlast auslösen') : d.art === 'sich' ? (zz.ein ? k + ' in Ordnung' : k + ' ersetzen') : k + (zz.ein ? ' ein' : ' aus') + (zz.ausgeloest ? ' (ausgelöst)' : '');
      const b = el('button', 'knopf klein' + ((d.art === 'mrel' ? zz.ausgeloest : !zz.ein) ? ' aus' : ''), t); b.type = 'button';
      b.addEventListener('click', function () { if (d.art === 'mrel') zz.ausgeloest = !zz.ausgeloest; else { zz.ein = !zz.ein; zz.ausgeloest = false; } simulieren(); zeichnen(); bedienungZeigen(); });
      return b;
    }));
    const E = SIM.erg;
    const st = el('ul', 'slp-status');
    keys.forEach(function (k) {
      const d = G2[k];
      if (d.spule) { const zz = devZ(k); st.append(el('li', zz.an ? 'an' : '', k + (d.spule.txt ? ' (' + d.spule.txt + ')' : '') + ': ' + (zz.an ? 'angezogen' : 'abgefallen') + ((d.art === 'zan' || d.art === 'zab') ? ', Zeitkontakt ' + (zz.verz ? 'umgeschaltet' : 'in Ruhe') : ''))); }
    });
    P.el.forEach(function (e) {
      if ((e.t === 'lampe' || e.t === 'hupe') && E) st.append(el('li', E.last[e.id] ? 'an' : '', (e.bmk || SYM[e.t].n) + (e.txt ? ' (' + e.txt + ')' : '') + ': ' + (E.last[e.id] ? (e.t === 'lampe' ? 'leuchtet' : 'tönt') : 'aus')));
      if ((e.t === 'motor3' || e.t === 'motorYD') && E) { const m = E.motor[e.id]; st.append(el('li', m && m.zustand !== 'steht' ? 'an' : '', (e.bmk || 'Motor') + ': ' + ({ laeuft: 'läuft', stern: 'läuft im Stern', dreieck: 'läuft im Dreieck', zweiphasig: 'brummt (zwei Phasen)', falsch: 'falsch verschaltet', steht: 'steht' }[m ? m.zustand : 'steht']) + (m && m.richtung ? (m.richtung > 0 ? ', Rechtslauf' : ', Linkslauf') : ''))); }
    });
    if (st.children.length) { z.append(el('h4', '', 'Zustand')); z.append(st); }
    if (E && E.meld.length) { const ul = el('ul', 'slp-meld'); E.meld.forEach(function (m) { ul.append(el('li', m.stufe === 'fehler' ? 'schlecht' : 'mittel', m.text)); }); z.append(el('h4', '', 'Meldungen'), ul); }
  }

  // ---------- Eigenschaften ----------
  function knopf(text, klick, klasse) { const b = el('button', 'knopf' + (klasse ? ' ' + klasse : ''), text); b.type = 'button'; b.addEventListener('click', klick); return b; }
  function feld(ziel, name, wert, opt) {
    opt = opt || {};
    const l = el('label', ''); l.append(el('span', '', name));
    let e;
    if (opt.wahl) {
      e = el('select');
      opt.wahl.forEach(function (w) { const o = el('option', '', w[1]); o.value = String(w[0]); e.append(o); });
      e.value = String(wert);
      e.addEventListener('change', function () { opt.setze(opt.zahl ? Number(e.value) : e.value); });
    } else if (opt.haken) {
      e = el('input'); e.type = 'checkbox'; e.checked = !!wert; l.className = 'haken';
      e.addEventListener('change', function () { opt.setze(e.checked); });
      l.insertBefore(e, l.firstChild); ziel.append(l); return e;
    } else {
      e = el('input'); e.type = 'text'; e.value = wert === null || wert === undefined ? '' : String(wert).replace(/^(-?\d+)\.(\d+)$/, '$1,$2');
      if (opt.zahl) e.inputMode = 'decimal';
      if (opt.liste) e.setAttribute('list', opt.liste);
      if (opt.platz) e.placeholder = opt.platz;
      e.addEventListener('change', function () {
        if (opt.zahl) {
          const w = Number(String(e.value).trim().replace(',', '.'));
          if (!isFinite(w) || e.value.trim() === '' || w < opt.min || w > opt.max) { e.classList.add('falsch'); melde(name + ': Wert zwischen ' + zahl(opt.min, opt.min % 1 ? 1 : 0) + ' und ' + zahl(opt.max) + ' eingeben.'); return; }
          e.classList.remove('falsch'); opt.setze(w); return;
        }
        const t = e.value.replace(/[<>\u0000-\u001F]/g, '').slice(0, opt.max || 40);
        if (opt.muster && t && !opt.muster.test(t)) { e.classList.add('falsch'); melde(opt.fehler || name + ': ungültig.'); return; }
        e.classList.remove('falsch'); opt.setze(t);
      });
    }
    l.append(e); ziel.append(l); return e;
  }
  function aendere(f) { return function (w) { f(w); neu(); }; }
  function bmkNorm(t) { t = String(t || '').trim().replace(/\s+/g, ''); if (!t) return ''; if (!/^[-=+]/.test(t)) t = '-' + t; return t; }
  function eigenschaftenZeigen() {
    if (SIM.an) { bedienungZeigen(); return; }
    const z = $('slp-eigen'); z.innerHTML = '';
    if (mehrfach()) {
      z.append(el('h3', '', AW.anzahl() + ' Schaltzeichen gewählt'), el('p', 'klein', 'Ziehen verschiebt alle zusammen, angeschlossene Leitungen gehen mit. Umschalt + Klick nimmt eins dazu oder weg, Esc hebt die Auswahl auf. Strg + C, Strg + V und Strg + D kopieren, fügen ein und duplizieren. Ausrichten und Verteilen bleiben auf dem Raster.'));
      Editor.ausrichtLeiste(z, AW, ausrichtSchieben, ausrichtFertig, 'knopf klein');
      const r = el('div', 'knopf-reihe'); r.append(knopf('Kopieren', kopieren, 'klein'), knopf('Duplizieren', function () { if (kopieren()) einfuegen(); }, 'klein'), knopf('Alle löschen', loeschen, 'gefahr klein')); z.append(r); return;
    }
    const e = elVon(ED.wahl), w = ltgVon(ED.wahlL);
    if (w) {
      z.append(el('h3', '', 'Leitung'), el('p', 'klein', w.p.length - 1 + (w.p.length === 2 ? ' Abschnitt' : ' Abschnitte') + ', ' + zahl(dicht(w.p).length * G - G) + ' mm im Plan.'));
      const r = el('div', 'knopf-reihe'); r.append(knopf('Löschen', loeschen, 'gefahr klein')); z.append(r); return;
    }
    if (!e) {
      z.append(el('h3', '', 'So geht’s'));
      const ul = el('ul', 'tipps');
      ['Links ein Schaltzeichen wählen und im Plan antippen. Wird es auf eine Leitung gesetzt, trennt der Editor die Leitung auf.', 'Mit „Leitung“ Punkte antippen; der Editor knickt rechtwinklig. Endet eine Leitung auf einer anderen, entsteht ein Verbindungspunkt.', 'Kontakte gehören über das Kennzeichen (z. B. -Q1) zu ihrer Spule. Anschlussnummern, Querverweise und Kontaktspiegel entstehen automatisch.', 'Spalten oben sind die Strompfade. Unter jeder Spule steht der Kontaktspiegel mit den Strompfaden ihrer Kontakte.', '„Simulation starten“ zeigt, ob die Schaltung funktioniert.'].forEach(function (t) { ul.append(el('li', '', t)); });
      z.append(ul);
      const r = el('div', 'knopf-reihe');
      r.append(knopf('Beispiel: Wendeschützschaltung', function () { vorlage('wende'); }, 'klein'));
      z.append(r);
      return;
    }
    const s = SYM[e.t], G2 = geraete(), d = G2[e.bmk];
    z.append(el('h3', '', s.n));
    if (e.t !== 'pot' && e.t !== 'text') z.append(el('p', 'klein', 'Strompfad ' + lage(e) + (d && anschluesse(e, d).length ? ' · Anschlüsse ' + anschluesse(e, d).join(', ') : '')));
    const ra = el('div', 'raster');
    if (e.t !== 'pot' && e.t !== 'text' && e.t !== 'verweis') {
      // Liste vorhandener Kennzeichen
      let dl = $('slp-bmk-liste'); if (!dl) { dl = el('datalist'); dl.id = 'slp-bmk-liste'; document.body.append(dl); }
      dl.innerHTML = ''; Object.keys(G2).forEach(function (k) { const o = el('option'); o.value = k; dl.append(o); });
      feld(ra, 'Kennzeichen', e.bmk, { liste: 'slp-bmk-liste', max: 13, muster: /^[-=+]?[A-Za-z0-9.]{1,12}$/, fehler: 'Kennzeichen wie -Q1, -S2 oder -K3 eingeben.', setze: aendere(function (v) { e.bmk = bmkNorm(v); if (SPULE[e.t]) ED.letzte.spule = e.bmk; }) });
      if (e.t !== 'klemme') feld(ra, 'Funktion / Text', e.txt, { max: 40, platz: 'z. B. Rechtslauf', setze: aendere(function (v) { e.txt = v; }) });
    }
    if (e.t === 'klemme') feld(ra, 'Klemmennummer', e.nr, { max: 6, setze: aendere(function (v) { e.nr = v; }) });
    if (e.t === 'pot' || e.t === 'verweis') {
      let dl = $('slp-pot-liste'); if (!dl) { dl = el('datalist'); dl.id = 'slp-pot-liste'; POT_NAMEN.forEach(function (n) { const o = el('option'); o.value = n; dl.append(o); }); document.body.append(dl); }
      feld(ra, 'Potential', e.name, { liste: 'slp-pot-liste', max: 8, muster: /^[A-Za-z0-9+.\-]{1,8}$/, fehler: 'Name wie L1, N, PE, L+ oder M eingeben (höchstens 8 Zeichen).', setze: aendere(function (v) { if (v) { e.name = v; ED.letzte.pot = v; } }) });
    }
    if (e.t === 'pot') feld(ra, 'Länge in Rasterschritten', e.len, { zahl: true, min: 1, max: XMAX - e.x, setze: aendere(function (v) { e.len = Math.round(v); }) });
    if (e.t === 'text') { feld(ra, 'Text', e.txt, { max: 80, setze: aendere(function (v) { e.txt = v || 'Text'; }) }); feld(ra, 'Schriftgröße', e.gr, { wahl: [[2.5, 'klein'], [3.5, 'mittel'], [5, 'groß']], zahl: true, setze: aendere(function (v) { e.gr = v; }) }); }
    if (SPULE[e.t]) feld(ra, 'Spulenspannung', e.us, { wahl: SPANNUNG, setze: aendere(function (v) { e.us = v; ED.letzte.us = v; }) });
    if (e.t === 'spule') {
      feld(ra, 'Art', e.art, { wahl: [['schuetz', 'Leistungsschütz'], ['hilfs', 'Hilfsschütz / Relais']], setze: aendere(function (v) { e.art = v; }) });
      feld(ra, 'Schließer (Hilfskontakte)', e.s, { wahl: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return [n, String(n)]; }), zahl: true, setze: aendere(function (v) { e.s = v; }) });
      feld(ra, 'Öffner (Hilfskontakte)', e.o, { wahl: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return [n, String(n)]; }), zahl: true, setze: aendere(function (v) { e.o = v; }) });
    }
    if (e.t === 'spule_an' || e.t === 'spule_ab') feld(ra, 'Zeit in s', e.zeit, { zahl: true, min: 0.1, max: 3600, setze: aendere(function (v) { e.zeit = v; }) });
    if (e.t === 'lampe') feld(ra, 'Farbe', e.farbe, { wahl: FARBEN.map(function (f) { return [f[0], f[1]]; }), setze: aendere(function (v) { e.farbe = v; }) });
    if (e.t === 'trafo') feld(ra, 'Ausführung', e.aus, { wahl: TRAFO_AUS, setze: aendere(function (v) { e.aus = v; }) });
    if (KONTAKT[e.t]) feld(ra, 'Ordnungsziffer', e.oz || 0, { wahl: [[0, 'automatisch']].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return [n, String(n)]; })), zahl: true, setze: aendere(function (v) { e.oz = v; }) });
    z.append(ra);
    if (d && (KONTAKT[e.t] || e.t === 'hk3') && !HAND[e.t]) {
      if (d.art === 'ohne') z.append(el('p', 'klein schlecht', 'Zu ' + e.bmk + ' gibt es noch keine Spule. Kennzeichen der Spule eintragen.'));
      else if (d.spule) z.append(el('p', 'klein', 'Gehört zur Spule ' + d.bmk + ' in Strompfad ' + lage(d.spule) + '.'));
    }
    const r = el('div', 'knopf-reihe');
    if (e.t !== 'pot' && e.t !== 'text') r.append(knopf('Drehen (R)', drehen, 'klein'));
    r.append(knopf('Kopie', function () { const c = JSON.parse(JSON.stringify(e)); c.id = neueId('e'); c.x = Math.min(XMAX, e.x + 4); if (c.bmk && !KONTAKT[c.t] && c.t !== 'hk3' && c.t !== 'klemme' && SYM[c.t].kz) c.bmk = naechstesBmk(c.t === 'spule' ? (e.bmk.charAt(1) || 'Q') : SYM[c.t].kz); if (c.t === 'klemme') c.nr = String((parseInt(e.nr, 10) || 0) + 1); P.el.push(c); auftrennen(c); ED.wahl = c.id; neu(); }, 'klein'));
    r.append(knopf('Löschen', loeschen, 'gefahr klein'));
    z.append(r);
  }

  // ---------- Blätter ----------
  function blattLeiste() {
    const z = $('slp-blaetter'); z.innerHTML = '';
    P.blaetter.forEach(function (b, i) {
      const k = el('button', '', (i + 1) + ' ' + b.titel); k.type = 'button'; k.setAttribute('aria-pressed', String(b.id === P.aktiv));
      k.addEventListener('click', function () { if (P.aktiv === b.id) return; P.aktiv = b.id; ED.wahl = null; ED.wahlL = null; ED.linie = null; speichern(); ED.passen = true; zeichnen(); eigenschaftenZeigen(); blattLeiste(); });
      z.append(k);
    });
    const plus = el('button', 'plus', '+ Blatt'); plus.type = 'button';
    plus.addEventListener('click', function () { if (P.blaetter.length >= 20) { melde('Höchstens 20 Blätter.'); return; } const b = { id: neueId('b'), titel: 'Blatt ' + (P.blaetter.length + 1) }; P.blaetter.push(b); P.aktiv = b.id; neu(); });
    z.append(plus);
    const akt = P.blaetter.filter(function (b) { return b.id === P.aktiv; })[0];
    const titel = $('slp-blatt-titel'); if (titel && document.activeElement !== titel) titel.value = akt.titel;
    $('slp-blatt-weg').disabled = P.blaetter.length < 2;
  }

  // ---------- Reiter ----------
  function zeigeReiter(r) {
    reiter = r;
    document.querySelectorAll('[data-reiter]').forEach(function (k) { k.setAttribute('aria-selected', String(k.getAttribute('data-reiter') === r)); });
    ['zeichnen', 'plaene', 'listen', 'pruefung', 'projekt'].forEach(function (x) { $('slp-ansicht-' + x).hidden = x !== r; });
    if (r === 'zeichnen') { zeichnen(); eigenschaftenZeigen(); }
    if (r === 'plaene') plaeneZeigen();
    if (r === 'listen') listenZeigen();
    if (r === 'pruefung') pruefungZeigen();
    if (r === 'projekt') projektZeigen();
  }
  function htmlTabelle(spalten, zeilen) {
    const h = el('div', 'tabelle-huelle'), t = el('table', 'liste');
    const kopf = el('tr'); spalten.forEach(function (s) { kopf.append(el('th', s[2] === 'end' ? 'zahl' : '', s[0])); });
    const th = el('thead'); th.append(kopf); t.append(th);
    const tb = el('tbody');
    zeilen.forEach(function (z) { const tr = el('tr'); z.forEach(function (w, i) { tr.append(el('td', spalten[i] && spalten[i][2] === 'end' ? 'zahl' : '', String(w))); }); tb.append(tr); });
    if (!zeilen.length) { const tr = el('tr'); const td = el('td', 'leer', 'noch nichts vorhanden'); td.colSpan = spalten.length; tr.append(td); tb.append(tr); }
    t.append(tb); h.append(t); return h;
  }
  function csv(spalten, zeilen) { return '﻿' + [spalten.map(function (s) { return s[0]; })].concat(zeilen).map(function (z) { return z.map(function (w) { const t = String(w).replace(/"/g, '""'); return /[;"\n]/.test(t) ? '"' + t + '"' : t; }).join(';'); }).join('\r\n'); }
  function listenZeigen() {
    const z = $('slp-listen'); z.innerHTML = '';
    [['Betriebsmittelliste', BM_SPALTEN, bmListe(), 'betriebsmittel'], ['Verdrahtungsliste (Ader für Ader, Farben nach DIN EN 60204-1)', VD_SPALTEN, verdrahtung(), 'verdrahtung'], ['Verbindungsliste (alle Anschlüsse je Potential)', VB_SPALTEN, verbindungen(), 'verbindungen'], ['Klemmenplan', KL_SPALTEN, klemmenListe(), 'klemmen']].forEach(function (x) {
      const kopf = el('div', 'listen-kopf'); kopf.append(el('h3', '', x[0]), knopf('CSV', function () { herunterladen(dateiname('-' + x[3] + '.csv'), csv(x[1], x[2]), 'text/csv;charset=utf-8'); }, 'klein'));
      z.append(kopf, htmlTabelle(x[1], x[2]));
    });
  }
  let planWahl = 'anschluss';
  function plaeneZeigen() {
    const z = $('slp-plaene'); z.innerHTML = '';
    const wahl = el('div', 'knopf-reihe slp-planwahl');
    [['anschluss', 'Anschlussplan'], ['uebersicht', 'Übersichtsschaltplan'], ['aufbau', 'Aufbauplan']].forEach(function (x) {
      const b = knopf(x[1], function () { planWahl = x[0]; plaeneZeigen(); }, 'klein'); b.setAttribute('aria-pressed', String(planWahl === x[0])); wahl.append(b);
    });
    z.append(wahl);
    z.append(el('p', 'klein', { anschluss: 'Jedes Betriebsmittel mit seinen Anschlüssen und dem Ziel jeder Ader (Zielbezeichnung), dazu Potential, Aderfarbe und Querschnitt. Damit verdrahtet man ohne Stromlaufplan.', uebersicht: 'Der Hauptstromkreis einpolig: Einspeisung, Schutz, Schütze, Motorschutz und Motor in ihrer Reihenfolge.', aufbau: 'Geräteanordnung auf der Montageplatte mit Hutschienen und Kabelkanälen, Bedienfeld der Schaltschranktür und Geräte im Feld. Breiten sind typische Werte.' }[planWahl]));
    const seiten = planSeiten(planWahl);
    if (!seiten.length) { z.append(el('p', 'leer', planWahl === 'uebersicht' ? 'Noch kein Hauptstromkreis: dreipolige Geräte (Schutz, Hauptkontakte, Motor) zeichnen.' : 'Noch keine Betriebsmittel im Plan.')); return; }
    seiten.forEach(function (x, i) {
      const d = el('div', 'slp-planblatt');
      const svgText = seitenSvg(x.inhalt, { ohnePfade: true, titel: x.titel, unter: x.unter, nr: i + 1, von: seiten.length });
      d.innerHTML = svgText;
      const r = el('div', 'knopf-reihe');
      r.append(knopf('Als SVG speichern', function () { herunterladen(dateiname('-' + planWahl + (seiten.length > 1 ? '-' + (i + 1) : '') + '.svg'), svgText, 'image/svg+xml'); }, 'klein'));
      z.append(d, r);
    });
  }
  function pruefungZeigen() {
    const z = $('slp-pruefung'); z.innerHTML = '';
    const w = pruefen();
    if (!w.length) { z.append(el('p', 'gut', 'Keine Auffälligkeiten. Trotzdem die Funktion in der Simulation testen.')); return; }
    const ul = el('ul', 'warn-liste');
    w.sort(function (a, b) { return (a.stufe === 'fehler' ? 0 : 1) - (b.stufe === 'fehler' ? 0 : 1); }).forEach(function (x) {
      const li = el('li', x.stufe === 'fehler' ? 'schlecht' : 'mittel');
      li.append(el('b', '', x.stufe === 'fehler' ? 'Fehler' : 'Hinweis'), el('span', '', x.text));
      const e = elVon(x.id);
      if (e) li.append(knopf('Zeigen', function () { P.aktiv = e.b; ED.wahl = e.id; ED.wahlL = null; zeigeReiter('zeichnen'); blattLeiste(); const b = boxVon(e); zeigeAuf((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 120); zeichnen(); }, 'klein'));
      else li.append(el('span'));
      ul.append(li);
    });
    z.append(ul);
  }
  function projektZeigen() {
    const z = $('slp-projekt'); z.innerHTML = '';
    const p = P.projekt, ra = el('div', 'raster breit');
    const t = function (k, n, max) { feld(ra, n, p[k], { max: max || 60, setze: aendere(function (w) { p[k] = w; }) }); };
    t('name', 'Projekt / Anlage', 80); t('anlage', 'Anlagenkennzeichen (=)', 30); t('ort', 'Ortskennzeichen (+)', 30); t('firma', 'Firma / Ersteller'); t('ersteller', 'Bearbeiter'); t('datum', 'Datum', 20); t('zeichnung', 'Zeichnungs-Nr.', 30); t('revision', 'Index', 6);
    z.append(el('h3', '', 'Schriftfeld'), ra);
    const rb = el('div', 'raster breit');
    feld(rb, 'Druckformat', p.format, { wahl: [['A3', 'A3 quer'], ['A4', 'A4 quer (verkleinert)']], setze: aendere(function (w) { p.format = w; }) });
    feld(rb, 'Kontaktspiegel unter den Spulen', p.spiegel, { haken: true, setze: aendere(function (w) { p.spiegel = w; }) });
    feld(rb, 'Querschnitt Hauptstrom', p.qHaupt, { wahl: [1.5, 2.5, 4, 6, 10].map(function (q) { return [q, qText(q)]; }), zahl: true, setze: aendere(function (w) { p.qHaupt = w; }) });
    feld(rb, 'Querschnitt Steuerstrom', p.qSteuer, { wahl: [0.5, 0.75, 1, 1.5].map(function (q) { return [q, qText(q)]; }), zahl: true, setze: aendere(function (w) { p.qSteuer = w; }) });
    z.append(el('h3', '', 'Darstellung'), rb);
    const rd = el('div', 'raster breit');
    [['uebersicht', 'Übersichtsschaltplan'], ['anschluss', 'Anschlussplan'], ['aufbau', 'Aufbauplan'], ['verdrahtung', 'Verdrahtungsliste']].forEach(function (x) { feld(rd, x[1], p.plaene[x[0]], { haken: true, setze: aendere(function (w) { p.plaene[x[0]] = w; }) }); });
    z.append(el('h3', '', 'Im Druck außer Stromlaufplan und Betriebsmittelliste'), rd);
    z.append(el('h3', '', 'Vorlagen'));
    const rv = el('div', 'knopf-reihe');
    rv.append(knopf('Motor mit Selbsthaltung', function () { vorlage('selbst'); }), knopf('Wendeschützschaltung', function () { vorlage('wende'); }), knopf('Stern-Dreieck-Anlauf', function () { vorlage('sterndreieck'); }), knopf('Leeres Blatt', function () { Nachfrage('Neuen leeren Plan beginnen? Der aktuelle Plan wird ersetzt (vorher als Datei sichern).', function () { P = leerPlan(); ED.passen = true; ED.wahl = null; neu(); zeigeReiter('zeichnen'); }); }, 'gefahr'));
    z.append(rv);
    z.append(el('h3', '', 'Datei'));
    const r = el('div', 'knopf-reihe');
    r.append(knopf('Plan speichern (.json)', function () { herunterladen(dateiname('.json'), JSON.stringify(P, null, 1), 'application/json'); }));
    const datei = el('input'); datei.type = 'file'; datei.accept = '.json,application/json'; datei.hidden = true;
    datei.addEventListener('change', function () {
      const f = datei.files && datei.files[0]; datei.value = ''; if (!f) return;
      if (f.size > 3e6) { melde('Datei zu groß.'); return; }
      const l = new FileReader();
      l.onload = function () { let q = null; try { q = JSON.parse(l.result); } catch (e) { q = null; } if (!q || !pruefePlan(q)) { melde('Keine gültige Plandatei.'); return; } P = q; ED.passen = true; ED.wahl = null; neu(); melde('Plan geladen.'); };
      l.readAsText(f);
    });
    r.append(datei, knopf('Plan öffnen …', function () { datei.click(); }));
    r.append(knopf('Aktuelles Blatt als SVG', function () { const m = mappe(); herunterladen(dateiname('-blatt-' + blattNr(P.aktiv) + '.svg'), m[blattNr(P.aktiv) - 1].svg, 'image/svg+xml'); }));
    z.append(r);
    z.append(el('p', 'klein', 'Alles bleibt in diesem Browser. Der Link zum Teilen enthält den ganzen Plan.'));
  }
  function vorlage(name) {
    Nachfrage('Vorlage laden? Der aktuelle Plan wird ersetzt (vorher als Datei sichern).', function () {
      P = VORLAGEN[name](); pruefePlan(P); ED.passen = true; ED.wahl = null; ED.wahlL = null;
      if (SIM.an) simUmschalten(false);
      neu(); zeigeReiter('zeichnen'); melde('Vorlage geladen. Mit „Simulation starten“ ausprobieren.');
    });
  }
  function herunterladen(name, inhalt, typ) {
    const b = new Blob([inhalt], { type: typ }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function dateiname(endung) { return (P.projekt.zeichnung || P.projekt.name || 'stromlaufplan').replace(/[^A-Za-z0-9ÄÖÜäöüß_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) + endung; }
  function drucken() {
    const m = mappe(), a4 = P.projekt.format === 'A4';
    const ziel = $('slp-druck'); ziel.innerHTML = '';
    m.forEach(function (t) { const d = el('div', 'druck-blatt'); d.innerHTML = t.svg; ziel.append(d); });
    const st = $('slp-druckstil');
    st.textContent = '@page { size: ' + (a4 ? 'A4' : 'A3') + ' landscape; margin: 0; } .druck-blatt { width: ' + (a4 ? 297 : 420) + 'mm; height: ' + (a4 ? 209 : 296) + 'mm; }';
    document.body.classList.add('drucke-mappe');
    const fertig = function () { document.body.classList.remove('drucke-mappe'); ziel.innerHTML = ''; st.textContent = ''; window.removeEventListener('afterprint', fertig); };
    window.addEventListener('afterprint', fertig);
    setTimeout(function () { window.print(); setTimeout(function () { if (document.body.classList.contains('drucke-mappe') && !window.matchMedia('print').matches) fertig(); }, 1500); }, 60);
  }

  // ---------- Palette ----------
  function miniSymbol(t) {
    const e = { t: t, x: 0, y: 0, r: 0, bmk: '', farbe: 'gruen', aus: '24DC', len: 6, name: 'L1' };
    let inner, vb;
    if (t === 'pot') { inner = L(-6, 0, 10, 0, { st: 0.7 }) + T(-7, 0, 'L1', { gr: 3, ausr: 'end', mitte: true }); vb = '-13 -6 26 12'; }
    else if (t === 'text') { inner = T(0, 2, 'Abc', { gr: 6, ausr: 'middle' }); vb = '-9 -5 18 10'; }
    else { inner = symbolInnen(e, null, false); const b = SYM[t].box; const w = b[2] - b[0] + 3, h = b[3] - b[1] + 3; const s = Math.max(w, h * 1.15); vb = (b[0] - 1.5 - (s - w) / 2) + ' ' + (b[1] - 1.5 - (s / 1.15 - h) / 2) + ' ' + s + ' ' + s / 1.15; }
    return '<svg viewBox="' + vb + '" aria-hidden="true">' + inner + '</svg>';
  }
  function paletteBauen() {
    const z = $('slp-palette'); z.innerHTML = '';
    const w = el('div', 'werkzeuge');
    [['wahl', 'Auswählen', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l14 8-6 1.5L10 19z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>'], ['leitung', 'Leitung', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v8h16v6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="4" cy="13" r="1.8"/></svg>']].forEach(function (x) {
      const b = el('button'); b.type = 'button'; b.setAttribute('data-werkzeug', x[0]); b.innerHTML = x[2]; b.append(el('span', '', x[1]));
      b.addEventListener('click', function () { werkzeug(x[0]); });
      w.append(b);
    });
    z.append(w);
    KATEGORIEN.forEach(function (k) {
      const d = el('div', 'kat'); d.append(el('h4', '', k));
      const g = el('div', 'symbole');
      Object.keys(SYM).filter(function (t) { return SYM[t].kat === k; }).forEach(function (t) {
        const b = el('button'); b.type = 'button'; b.setAttribute('data-typ', t); b.title = SYM[t].n;
        b.innerHTML = miniSymbol(t); b.append(el('span', '', SYM[t].n));
        b.setAttribute('data-name', SYM[t].n);
        b.addEventListener('click', function () { if (b.getAttribute('data-gezogen')) return; if (SIM.an) simUmschalten(false); werkzeug('setzen', t); });
        // oder direkt auf das Blatt ziehen (Editor-Kern)
        Editor.palettenZiehen(b, svg(), function (ev) { if (SIM.an) simUmschalten(false); setzeAn(t, fang(punkt(ev))); });
        g.append(b);
      });
      d.append(g); z.append(d);
    });
  }

  // ======================================================================
  //  Vorlagen
  // ======================================================================
  function rechts(p) { p.el.forEach(function (e) { e.x += 1; }); p.ltg.forEach(function (w) { w.p.forEach(function (q) { q[0] += 1; }); }); return p; }
  function bau(titelListe) {
    const p = leerPlan(); p.blaetter = titelListe.map(function (t, i) { return { id: 'b' + (i + 1), titel: t }; }); p.aktiv = 'b1';
    let n = 0;
    const api = {
      p: p,
      e: function (b, t, x, y, o) { const e = Object.assign({ id: 'e' + (++n), b: b, t: t, x: x, y: y, r: 0, bmk: '', txt: '' }, o || {}); if (SPULE[t] && !e.us) e.us = '230AC'; if (t === 'spule') { e.art = e.art || 'schuetz'; e.s = e.s === undefined ? 2 : e.s; e.o = e.o === undefined ? 2 : e.o; } p.el.push(e); return api; },
      w: function (b) { const pts = Array.prototype.slice.call(arguments, 1); p.ltg.push({ id: 'l' + (++n), b: b, p: pts }); return api; },
      pot: function (b, name, x, y, len) { p.el.push({ id: 'e' + (++n), b: b, t: 'pot', x: x, y: y, r: 0, bmk: '', txt: '', name: name, len: len }); return api; }
    };
    return api;
  }
  const VORLAGEN = {
    selbst: function () {
      const a = bau(['Motor mit Selbsthaltung']), B = 'b1';
      a.p.projekt.name = 'Förderband'; a.p.projekt.zeichnung = 'SLP-01';
      a.pot(B, 'L1', 5, 5, 31).pot(B, 'L2', 5, 6, 9).pot(B, 'L3', 5, 7, 9).pot(B, 'PE', 5, 9, 9).pot(B, 'N', 17, 45, 17);
      a.e(B, 'mss', 7, 11, { bmk: '-Q1' }).e(B, 'hk3', 7, 16, { bmk: '-Q2' }).e(B, 'motor3', 7, 23, { bmk: '-M1', txt: 'Bandantrieb' });
      a.w(B, [7, 5], [7, 11]).w(B, [8, 6], [8, 11]).w(B, [9, 7], [9, 11]);
      a.w(B, [7, 13], [7, 16]).w(B, [8, 13], [8, 16]).w(B, [9, 13], [9, 16]);
      a.w(B, [7, 18], [7, 23]).w(B, [8, 18], [8, 23]).w(B, [9, 18], [9, 23]);
      a.w(B, [12, 9], [12, 21], [10, 21], [10, 23]);
      a.e(B, 'ls1', 19, 8, { bmk: '-F1' }).e(B, 'no', 19, 12, { bmk: '-Q1' }).e(B, 's_nc', 19, 16, { bmk: '-S1', txt: 'Aus' }).e(B, 's_no', 19, 21, { bmk: '-S2', txt: 'Ein' }).e(B, 'no', 23, 21, { bmk: '-Q2' }).e(B, 'spule', 19, 36, { bmk: '-Q2', txt: 'Band ein' });
      a.e(B, 'no', 27, 21, { bmk: '-Q2' }).e(B, 'lampe', 27, 36, { bmk: '-P1', txt: 'Band läuft', farbe: 'gruen' });
      a.e(B, 'nc', 31, 21, { bmk: '-Q1' }).e(B, 'lampe', 31, 36, { bmk: '-P2', txt: 'Störung', farbe: 'rot' });
      a.w(B, [19, 5], [19, 8]).w(B, [19, 10], [19, 12]).w(B, [19, 14], [19, 16]).w(B, [19, 18], [19, 21]).w(B, [19, 19], [23, 19], [23, 21]).w(B, [23, 23], [23, 25], [19, 25]).w(B, [19, 23], [19, 36]).w(B, [19, 38], [19, 45]);
      a.w(B, [23, 19], [27, 19], [27, 21]).w(B, [27, 23], [27, 36]).w(B, [27, 38], [27, 45]);
      a.w(B, [19, 11], [31, 11], [31, 21]).w(B, [31, 23], [31, 36]).w(B, [31, 38], [31, 45]);
      a.e(B, 'text', 6, 49, { txt: 'Hauptstromkreis', gr: 3.5 }).e(B, 'text', 18, 49, { txt: 'Steuerstromkreis 230 V AC', gr: 3.5 });
      return rechts(a.p);
    },
    wende: function () {
      const a = bau(['Hauptstromkreis', 'Steuerstromkreis']);
      a.p.projekt.name = 'Wendeschützschaltung'; a.p.projekt.zeichnung = 'SLP-02';
      let B = 'b1';
      a.pot(B, 'L1', 5, 5, 12).pot(B, 'L2', 5, 6, 12).pot(B, 'L3', 5, 7, 12).pot(B, 'PE', 5, 9, 12);
      a.e(B, 'ls3', 7, 11, { bmk: '-F1' }).e(B, 'hk3', 7, 18, { bmk: '-Q1' }).e(B, 'hk3', 12, 18, { bmk: '-Q2' }).e(B, 'mrel3', 7, 26, { bmk: '-F2' }).e(B, 'motor3', 7, 32, { bmk: '-M1', txt: 'Tor' });
      a.w(B, [7, 5], [7, 11]).w(B, [8, 6], [8, 11]).w(B, [9, 7], [9, 11]);
      a.w(B, [7, 13], [7, 18]).w(B, [8, 13], [8, 18]).w(B, [9, 13], [9, 18]);
      a.w(B, [7, 14], [12, 14], [12, 18]).w(B, [8, 15], [13, 15], [13, 18]).w(B, [9, 16], [14, 16], [14, 18]);
      a.w(B, [7, 20], [7, 26]).w(B, [8, 20], [8, 26]).w(B, [9, 20], [9, 26]);
      a.w(B, [12, 20], [12, 22], [9, 22]).w(B, [13, 20], [13, 23], [8, 23]).w(B, [14, 20], [14, 24], [7, 24]);
      a.w(B, [7, 28], [7, 32]).w(B, [8, 28], [8, 32]).w(B, [9, 28], [9, 32]);
      a.w(B, [16, 9], [16, 30], [10, 30], [10, 32]);
      a.e(B, 'text', 6, 49, { txt: 'Rechtslauf -Q1, Linkslauf -Q2: L1 und L3 getauscht', gr: 3.5 });
      B = 'b2';
      a.pot(B, 'L1', 5, 5, 34).pot(B, 'N', 5, 45, 34);
      a.e(B, 'ls1', 7, 8, { bmk: '-F3' }).e(B, 'nc', 7, 12, { bmk: '-F2' }).e(B, 's_nc', 7, 16, { bmk: '-S0', txt: 'Aus' });
      a.w(B, [7, 5], [7, 8]).w(B, [7, 10], [7, 12]).w(B, [7, 14], [7, 16]).w(B, [7, 18], [7, 20], [31, 20]);
      a.e(B, 's_no', 11, 22, { bmk: '-S1', txt: 'Rechts' }).e(B, 'no', 15, 22, { bmk: '-Q1' }).e(B, 's_nc', 11, 27, { bmk: '-S2' }).e(B, 'nc', 11, 31, { bmk: '-Q2' }).e(B, 'spule', 11, 36, { bmk: '-Q1', txt: 'Rechtslauf' });
      a.w(B, [11, 20], [11, 22]).w(B, [15, 20], [15, 22]).w(B, [11, 24], [11, 27]).w(B, [15, 24], [15, 25], [11, 25]).w(B, [11, 29], [11, 31]).w(B, [11, 33], [11, 36]).w(B, [11, 38], [11, 45]);
      a.e(B, 's_no', 19, 22, { bmk: '-S2', txt: 'Links' }).e(B, 'no', 23, 22, { bmk: '-Q2' }).e(B, 's_nc', 19, 27, { bmk: '-S1' }).e(B, 'nc', 19, 31, { bmk: '-Q1' }).e(B, 'spule', 19, 36, { bmk: '-Q2', txt: 'Linkslauf' });
      a.w(B, [19, 20], [19, 22]).w(B, [23, 20], [23, 22]).w(B, [19, 24], [19, 27]).w(B, [23, 24], [23, 25], [19, 25]).w(B, [19, 29], [19, 31]).w(B, [19, 33], [19, 36]).w(B, [19, 38], [19, 45]);
      a.e(B, 'no', 27, 22, { bmk: '-Q1' }).e(B, 'lampe', 27, 36, { bmk: '-P1', txt: 'Rechts', farbe: 'weiss' }).e(B, 'no', 31, 22, { bmk: '-Q2' }).e(B, 'lampe', 31, 36, { bmk: '-P2', txt: 'Links', farbe: 'weiss' });
      a.w(B, [27, 20], [27, 22]).w(B, [27, 24], [27, 36]).w(B, [27, 38], [27, 45]).w(B, [31, 20], [31, 22]).w(B, [31, 24], [31, 36]).w(B, [31, 38], [31, 45]);
      a.e(B, 'no', 35, 22, { bmk: '-F2' }).e(B, 'lampe', 35, 36, { bmk: '-P3', txt: 'Störung', farbe: 'rot' });
      a.w(B, [7, 11], [35, 11], [35, 22]).w(B, [35, 24], [35, 36]).w(B, [35, 38], [35, 45]);
      return rechts(a.p);
    },
    sterndreieck: function () {
      const a = bau(['Hauptstromkreis', 'Steuerstromkreis']);
      a.p.projekt.name = 'Stern-Dreieck-Anlauf'; a.p.projekt.zeichnung = 'SLP-03';
      let B = 'b1';
      a.pot(B, 'L1', 5, 5, 21).pot(B, 'L2', 5, 6, 21).pot(B, 'L3', 5, 7, 21).pot(B, 'PE', 5, 9, 21);
      a.e(B, 'ls3', 7, 11, { bmk: '-F1' }).e(B, 'hk3', 7, 15, { bmk: '-Q1', txt: 'Netz' }).e(B, 'mrel3', 7, 19, { bmk: '-F2' }).e(B, 'motorYD', 7, 26, { bmk: '-M1', txt: 'Lüfter' })
        .e(B, 'hk3', 14, 26, { bmk: '-Q3', txt: 'Dreieck' }).e(B, 'hk3', 7, 40, { bmk: '-Q2', txt: 'Stern' });
      a.w(B, [7, 5], [7, 11]).w(B, [8, 6], [8, 11]).w(B, [9, 7], [9, 11]);
      a.w(B, [7, 13], [7, 15]).w(B, [8, 13], [8, 15]).w(B, [9, 13], [9, 15]);
      a.w(B, [7, 17], [7, 19]).w(B, [8, 17], [8, 19]).w(B, [9, 17], [9, 19]);
      a.w(B, [7, 21], [7, 26]).w(B, [8, 21], [8, 26]).w(B, [9, 21], [9, 26]);
      a.w(B, [7, 22], [14, 22], [14, 26]).w(B, [8, 23], [15, 23], [15, 26]).w(B, [9, 24], [16, 24], [16, 26]);
      a.w(B, [7, 31], [7, 40]).w(B, [8, 31], [8, 40]).w(B, [9, 31], [9, 40]);
      a.w(B, [14, 28], [14, 38], [9, 38]).w(B, [15, 28], [15, 36], [7, 36]).w(B, [16, 28], [16, 37], [8, 37]);
      a.w(B, [7, 42], [7, 43], [9, 43], [9, 42]).w(B, [8, 42], [8, 43]);
      a.w(B, [25, 9], [25, 25], [10, 25], [10, 26]);
      a.e(B, 'text', 18, 45, { txt: 'Dreieck: U1–W2, V1–U2, W1–V2', gr: 2.5 });
      B = 'b2';
      a.pot(B, 'L1', 5, 5, 30).pot(B, 'N', 5, 45, 30);
      a.e(B, 'ls1', 7, 8, { bmk: '-F3' }).e(B, 'nc', 7, 12, { bmk: '-F2' }).e(B, 's_nc', 7, 16, { bmk: '-S0', txt: 'Aus' }).e(B, 's_no', 7, 20, { bmk: '-S1', txt: 'Ein' }).e(B, 'no', 11, 20, { bmk: '-Q1' });
      a.w(B, [7, 5], [7, 8]).w(B, [7, 10], [7, 12]).w(B, [7, 14], [7, 16]).w(B, [7, 18], [7, 20]).w(B, [7, 19], [11, 19], [11, 20]).w(B, [11, 22], [11, 23], [7, 23]).w(B, [7, 22], [7, 25], [31, 25]);
      a.e(B, 'nc', 11, 28, { bmk: '-Q3' }).e(B, 'spule_an', 11, 36, { bmk: '-K1', txt: 'Umschalten', zeit: 4 });
      a.w(B, [11, 25], [11, 28]).w(B, [11, 30], [11, 36]).w(B, [11, 38], [11, 45]);
      a.e(B, 'ncv', 15, 28, { bmk: '-K1' }).e(B, 'nc', 15, 32, { bmk: '-Q3' }).e(B, 'spule', 15, 36, { bmk: '-Q2', txt: 'Stern' });
      a.w(B, [15, 25], [15, 28]).w(B, [15, 30], [15, 32]).w(B, [15, 34], [15, 36]).w(B, [15, 38], [15, 45]);
      a.e(B, 'no', 19, 28, { bmk: '-Q2' }).e(B, 'no', 23, 28, { bmk: '-Q1' }).e(B, 'spule', 19, 36, { bmk: '-Q1', txt: 'Netz' });
      a.w(B, [19, 25], [19, 28]).w(B, [23, 25], [23, 28]).w(B, [23, 30], [23, 32], [19, 32]).w(B, [19, 30], [19, 36]).w(B, [19, 38], [19, 45]);
      a.e(B, 'nov', 27, 28, { bmk: '-K1' }).e(B, 'no', 31, 28, { bmk: '-Q3' }).e(B, 'nc', 27, 33, { bmk: '-Q2' }).e(B, 'spule', 27, 36, { bmk: '-Q3', txt: 'Dreieck' });
      a.w(B, [27, 25], [27, 28]).w(B, [31, 25], [31, 28]).w(B, [31, 30], [31, 32], [27, 32]).w(B, [27, 30], [27, 33]).w(B, [27, 35], [27, 36]).w(B, [27, 38], [27, 45]);
      return rechts(a.p);
    }
  };

  // ---------- Formelsammlung ----------
  function sammlungBauen() {
    const z = $('slp-sammlung'); if (!z || !window.Formel) return;
    [
      ['Selbsthaltung (Aus dominiert)', 'Q = \\overline{S_0} \\land (S_1 \\lor Q)', 'Q bleibt nach dem Loslassen von S1 über den eigenen Schließer angezogen; der Öffner S0 unterbricht immer.'],
      ['Verriegelung', 'Q_1 = \\overline{S_0} \\land (S_1 \\lor Q_1) \\land \\overline{Q_2}', 'Der Öffner von Q2 im Strompfad von Q1 verhindert, dass beide Schütze zugleich anziehen (Wendeschützschaltung).'],
      ['Anschlussbezeichnung von Hilfskontakten', '\\text{Nr.} = 10 \\cdot \\text{Ordnungsziffer} + \\text{Funktionsziffer}', 'Funktionsziffer 1–2 Öffner, 3–4 Schließer, 5–6 Öffner verzögert, 7–8 Schließer verzögert (DIN EN 50005); 95–96 und 97–98 am Motorschutzrelais.'],
      ['Spulenstrom eines Schützes', 'I = \\frac{S}{U}', 'Halteleistung S in VA aus dem Datenblatt; beim Anziehen ist der Strom ein Vielfaches davon.'],
      ['Strom beim Stern-Dreieck-Anlauf', 'I_{\\text{Netz},\\curlyvee} = \\frac{1}{3} \\, I_{\\text{Netz},\\Delta}', 'Im Stern liegt jede Wicklung an U/√3, Strom und Drehmoment sinken auf ein Drittel.']
    ].forEach(function (q) { const s = el('section'), f = el('div'); s.append(el('h3', '', q[0])); Formel.setze(f, q[1], true); s.append(f, el('p', '', q[2])); z.append(s); });
  }

  // ---------- Start ----------
  function start() {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); } catch (e) { p = null; }
    P = p && pruefePlan(p) ? p : VORLAGEN.wende();
    pruefePlan(P);
    A = Editor.ansicht({ svg: svg(), zeichne: zeichnen, rahmen: inhaltRahmen, min: 0.4, max: 40, passenMax: 40 });
    V = Editor.verlauf({
      holen: function () { return JSON.stringify(P); },
      setzen: function (t) { let q = null; try { q = JSON.parse(t); } catch (e) { q = null; } if (!q || !pruefePlan(q)) return; imVerlauf = true; P = q; ED.wahl = null; ED.wahlL = null; neu(); imVerlauf = false; },
      zurueck: $('slp-undo'), vor: $('slp-redo'), max: 100
    });
    paletteBauen();
    zeigerEinrichten();
    tastenEinrichten();
    document.addEventListener('pointerup', loslassen);
    document.addEventListener('pointercancel', loslassen);
    window.addEventListener('blur', loslassen);
    document.querySelectorAll('[data-reiter]').forEach(function (k) { k.addEventListener('click', function () { zeigeReiter(k.getAttribute('data-reiter')); }); });
    $('slp-zoom-plus').addEventListener('click', function () { A.zoom(1.33); });
    $('slp-zoom-minus').addEventListener('click', function () { A.zoom(0.75); });
    $('slp-einpassen').addEventListener('click', function () { ED.passen = true; zeichnen(); });
    $('slp-raster').addEventListener('change', function () { ED.raster = $('slp-raster').checked; zeichnen(); });
    $('slp-fertig').addEventListener('click', linieFertig);
    $('slp-sim').addEventListener('click', function () { simUmschalten(!SIM.an); });
    $('slp-drucken').addEventListener('click', drucken);
    $('slp-blatt-titel').addEventListener('change', function () { const b = P.blaetter.filter(function (x) { return x.id === P.aktiv; })[0]; const t = txt($('slp-blatt-titel').value, 40); if (!t) { $('slp-blatt-titel').value = b.titel; return; } b.titel = t; neu(); });
    $('slp-blatt-weg').addEventListener('click', function () {
      if (P.blaetter.length < 2) return;
      Nachfrage('Blatt „' + P.blaetter.filter(function (x) { return x.id === P.aktiv; })[0].titel + '“ mit allem Inhalt löschen?', function () {
        const id = P.aktiv; P.blaetter = P.blaetter.filter(function (b) { return b.id !== id; }); P.el = P.el.filter(function (e) { return e.b !== id; }); P.ltg = P.ltg.filter(function (w) { return w.b !== id; }); P.aktiv = P.blaetter[0].id; neu();
      });
    });
    $('slp-teilen').addEventListener('click', function () { Teilen.url('plan', P).then(function (url) { Teilen.kopieren(url, melde); }); });
    if (Teilen.druckLink) Teilen.druckLink(function () { return Teilen.url('plan', P); });
    const vorherKnopf = Teilen.knopf($('slp-teilen').parentNode, SPEICHER, function (roh) {
      let q = null; try { q = JSON.parse(roh); } catch (e) { q = null; }
      if (!q || !pruefePlan(q)) { melde('Kein gültiger vorheriger Plan gefunden.'); return; }
      P = q; ED.passen = true; neu(); melde('Vorheriger Plan wiederhergestellt.');
    }, 'Plan');
    Teilen.lesen('plan').then(function (q) {
      if (!q) return;
      if (!pruefePlan(q)) throw new Error('ungültig');
      const roh = JSON.stringify(q), gesichert = Teilen.sichern(SPEICHER, roh);
      P = q; try { localStorage.setItem(SPEICHER, roh); } catch (e) { /* ohne Speicher */ }
      ED.passen = true; neu(); if (vorherKnopf && vorherKnopf.zeigen) vorherKnopf.zeigen();
      melde('Plan aus dem Link geladen.' + (gesichert ? ' Dein vorheriger Plan ist gesichert.' : ''));
    }).catch(function () { melde('Der Link ist unvollständig oder beschädigt – es bleibt der gespeicherte Plan.'); });
    window.addEventListener('pagehide', function () { speichern(true); });
    werkzeug('wahl');
    zaehler(); blattLeiste();
    zeigeReiter('zeichnen');
    V.neu();
  }
  sammlungBauen();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  // für Tests
  window.Stromlaufplan = {
    plan: function () { return P; }, pruefe: pruefePlan, pruefen: pruefen, vorlage: function (n) { P = VORLAGEN[n](); pruefePlan(P); ED.passen = true; neu(); },
    sim: function (an) { simUmschalten(an); }, druecke: function (b) { druecken(b); }, loslassen: loslassen,
    schalte: function (b) { const d = geraete()[b]; if (d) simKlick(d.el[0].id); }, zustand: function () { simulieren(); return SIM.erg; }, dev: function (b) { return devZ(b); },
    mappe: mappe, bmListe: bmListe, verbindungen: verbindungen, klemmen: klemmenListe, geraete: geraete
  };
})();
