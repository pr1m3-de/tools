/*
 * Verschaltungsplan (Montageplan) für PV-Anlagen, Speicher und Zählerplatz
 * ========================================================================
 * Übersichtsschaltplan in einpoliger Darstellung nach DIN EN 61082 auf A3 quer:
 * Bausteine (Netz, Zähler, Verteiler, Schutzgeräte, Verbraucher, Motoren, PV, Speicher, Geräte),
 * Leitungen mit Kabeltyp, Aufbau, Querschnitt, Länge und Verlegeart, Orte als
 * strichpunktierte Rahmen, Schriftfeld. Kabelliste, Stückliste und Prüfung.
 *
 *   Verschaltungsplan.einbinden(ziel, { hole, setze, anlage?, kopf? })
 *     hole():  aktueller Plan (oder null)   setze(plan): Plan übernehmen und speichern
 *     anlage(): Daten der PV-Planung für den automatischen Entwurf (nur auf der PV-Seite)
 *     kopf: Vorgaben für das Schriftfeld eines leeren Plans
 *   Verschaltungsplan.pruefe(plan): strenge Prüfung von Daten aus Speicher und Link
 */
(function () {
  'use strict';
  const G = 5, BW = 420, BH = 297, RX0 = 20, RX1 = 410, RY0 = 10, RY1 = 287, SF = 254, XMAX = 82, YMAX = 56;
  const SCHRIFT = 'Arial, Helvetica, sans-serif';
  const runde = function (x, n) { const f = Math.pow(10, n || 0); return Math.round(x * f) / f; };
  const esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const zahl = function (x, n) { return isFinite(x) ? runde(x, n || 0).toFixed(n || 0).replace('.', ',') : '–'; };
  let zaehl = 0;
  const neueId = function (p) { zaehl++; return p + Date.now().toString(36).slice(-4) + zaehl.toString(36); };
  function el(tag, k, t) { const e = document.createElement(tag); if (k) e.className = k; if (t !== undefined && t !== null) e.textContent = t; return e; }
  function heute() { const d = new Date(); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }

  // ---------- Zeichenhilfen (mm) ----------
  function T(x, y, s, o) { o = o || {}; return '<text x="' + runde(x, 2) + '" y="' + runde(y, 2) + '" font-size="' + (o.gr || 2.4) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.f ? ' font-weight="700"' : '') + (o.rot ? ' transform="rotate(' + o.rot + ' ' + runde(x, 2) + ' ' + runde(y, 2) + ')"' : '') + ' fill="' + (o.c || '#000') + '" font-family="' + SCHRIFT + '" dominant-baseline="' + (o.m ? 'central' : 'auto') + '">' + esc(s) + '</text>'; }
  function L(x1, y1, x2, y2, o) { o = o || {}; return '<line x1="' + runde(x1, 2) + '" y1="' + runde(y1, 2) + '" x2="' + runde(x2, 2) + '" y2="' + runde(y2, 2) + '" stroke="' + (o.c || '#000') + '" stroke-width="' + (o.w || 0.3) + '"' + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + ' stroke-linecap="round"/>'; }
  function RE(x, y, w, h, o) { o = o || {}; return '<rect x="' + runde(x, 2) + '" y="' + runde(y, 2) + '" width="' + runde(w, 2) + '" height="' + runde(h, 2) + '" fill="' + (o.fill || '#fff') + '" stroke="' + (o.c || '#000') + '" stroke-width="' + (o.w || 0.3) + '"' + (o.d ? ' stroke-dasharray="' + o.d + '"' : '') + '/>'; }
  function KR(x, y, r, o) { o = o || {}; return '<circle cx="' + runde(x, 2) + '" cy="' + runde(y, 2) + '" r="' + r + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.c || '#000') + '" stroke-width="' + (o.w || 0.3) + '"/>'; }
  function PF(d, o) { o = o || {}; return '<path d="' + d + '" fill="' + (o.fill || 'none') + '" stroke="' + (o.c || '#000') + '" stroke-width="' + (o.w || 0.3) + '" stroke-linejoin="round"/>'; }
  function erde(x, y) { return L(x, y, x, y + 1.6) + KR(x, y + 3, 1.4) + L(x - 0.9, y + 2.6, x + 0.9, y + 2.6) + L(x - 0.6, y + 3.2, x + 0.6, y + 3.2) + L(x - 0.3, y + 3.8, x + 0.3, y + 3.8); }

  // ---------- Bausteine ----------
  // Kasten-Bausteine: w, h im Raster; jeder Rasterpunkt am Rand ist ein Anschluss.
  // Kleine Symbole: pins im Raster (senkrecht, Drehung um 0/0), serie = Durchgangspaar.
  const ART = {
    pvgen: { n: 'PV-Generator', kat: 'Erzeugung', w: 8, h: 4 },
    wr: { n: 'Wechselrichter', kat: 'Erzeugung', w: 7, h: 4 },
    speicher: { n: 'Batteriespeicher (AC)', kat: 'Erzeugung', w: 6, h: 5 },
    batt: { n: 'Batterie (DC)', kat: 'Erzeugung', w: 5, h: 3 },
    spddc: { n: 'Überspannungsschutz DC', kat: 'Schutz', w: 4, h: 4 },
    spdac: { n: 'Überspannungsschutz AC', kat: 'Schutz', w: 3, h: 4 },
    ls: { n: 'Leitungsschutzschalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 3.5, 15] },
    rcd: { n: 'Fehlerstromschutzschalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 4.5, 15] },
    sls: { n: 'SLS-Schalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 3.5, 15] },
    sich: { n: 'Sicherung', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-2, 0, 2, 15] },
    dcts: { n: 'DC-Freischalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 3, 15] },
    zaehler: { n: 'Zähler', kat: 'Messung', w: 3, h: 2 },
    geraet: { n: 'Gerät', kat: 'Geräte', w: 6, h: 3 },
    netz: { n: 'Netz / Hausanschluss', kat: 'Netz', w: 6, h: 4 },
    verteiler: { n: 'Verteiler', kat: 'Verteilung', w: 8, h: 4 },
    dose: { n: 'Abzweigdose / Klemmkasten', kat: 'Verteilung', w: 2, h: 2 },
    trafo: { n: 'Transformator', kat: 'Netz', w: 4, h: 4 },
    gen: { n: 'Generator / Notstrom', kat: 'Netz', w: 5, h: 4 },
    schalter: { n: 'Lasttrennschalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 3, 15] },
    mss: { n: 'Motorschutzschalter', kat: 'Schutz', pins: [[0, 0], [0, 3]], serie: [[0, 1]], box: [-3, 0, 4, 15] },
    motor: { n: 'Motor', kat: 'Verbraucher', pins: [[0, 0]], box: [-4.5, 0, 4.5, 12] },
    steckdose: { n: 'Steckdose', kat: 'Verbraucher', pins: [[0, 0]], box: [-3, 0, 3, 9] },
    leuchte: { n: 'Leuchte', kat: 'Verbraucher', pins: [[0, 0]], box: [-3, 0, 3, 9] },
    pas: { n: 'Potentialausgleichsschiene', kat: 'Netz', w: 5, h: 1 },
    erde: { n: 'Erdung', kat: 'Netz', pins: [[0, 0]], box: [-1.6, 0, 1.6, 4.2] },
    abgang: { n: 'Abgang / Endstromkreis', kat: 'Verbraucher', pins: [[0, 0]], box: [-2, 0, 2, 22] },
    text: { n: 'Text', kat: 'Beschriftung' }
  };
  const VORLAGEN = [
    ['pvgen', 'PV-Generator'], ['wr', 'Wechselrichter'], ['wr', 'Hybrid-Wechselrichter', { name: 'Hybrid-WR', info: 'mit Batterieeingang' }], ['speicher', 'Batteriespeicher AC'], ['batt', 'Batterie DC'],
    ['spddc', 'Überspannungsschutz DC'], ['spdac', 'Überspannungsschutz AC'], ['dcts', 'DC-Freischalter'], ['ls', 'LS-Schalter'], ['rcd', 'FI-Schalter'], ['sls', 'SLS-Schalter'], ['sich', 'Sicherung'],
    ['zaehler', 'Zweirichtungszähler', { zart: 'zwei', name: 'Z1' }], ['zaehler', 'Erzeugungszähler', { zart: 'erz', name: 'Z2' }], ['zaehler', 'Energiezähler (Messung)', { zart: 'mess', name: '' }],
    ['geraet', 'Energiemanager', { name: 'Energiemanager', info: 'LAN, RS485' }], ['geraet', 'Steuerrelais', { name: 'Steuerrelais', info: '24 V DC' }], ['geraet', 'Steuerbox §14a', { name: 'Steuerbox', info: '§ 14a EnWG' }],
    ['geraet', 'Rundsteuerempfänger', { name: 'Rundsteuerempfänger', info: '' }], ['geraet', 'Router', { name: 'Router', info: 'bauseits', w: 6, h: 2 }], ['geraet', 'Wallbox', { name: 'Wallbox', info: '', kw: 11, phasen: 3 }], ['geraet', 'Wärmepumpe', { name: 'Wärmepumpe', info: '', kw: 6, phasen: 3 }],
    ['geraet', 'Notstrom-Umschalter', { name: 'Notstrom-Umschalter', info: '' }], ['geraet', 'Gerät frei', { name: 'Gerät', info: '' }],
    ['netz', 'Netz / HAK'], ['trafo', 'Transformator'], ['gen', 'Generator / Notstrom'], ['pas', 'Potentialausgleich'], ['erde', 'Erdung'],
    ['verteiler', 'Unterverteilung', { name: 'UV', info: '' }], ['verteiler', 'Zählerschrank', { name: 'Zählerschrank', info: '' }], ['dose', 'Abzweigdose'],
    ['schalter', 'Lasttrennschalter'], ['mss', 'Motorschutzschalter', { In: 10, pole: 3 }],
    ['motor', 'Motor', { kw: 4, phasen: 3 }], ['steckdose', 'Steckdose 230 V', { name: 'Steckdosen', kw: 3.7, phasen: 1 }], ['steckdose', 'CEE-Steckdose 16 A', { name: 'CEE 16 A', kw: 11, phasen: 3 }], ['steckdose', 'CEE-Steckdose 32 A', { name: 'CEE 32 A', kw: 22, phasen: 3 }],
    ['leuchte', 'Beleuchtung', { name: 'Licht', kw: 0.5, phasen: 1 }], ['abgang', 'Abgang / Endstromkreis'],
    ['geraet', 'Herd', { name: 'Herd', info: '', kw: 10, phasen: 3 }], ['geraet', 'Durchlauferhitzer', { name: 'Durchlauferhitzer', info: '', kw: 21, phasen: 3 }], ['geraet', 'Klimagerät', { name: 'Klimagerät', info: '', kw: 2.5, phasen: 1 }],
    ['text', 'Text'], ['ort', 'Ort (Rahmen)']
  ];
  const LEITUNG = {
    ac: { n: 'AC', c: '#000', w: 0.35 }, dc: { n: 'DC', c: '#000', w: 0.35 }, pe: { n: 'PE / Erdung', c: '#1F7A3A', w: 0.35 },
    daten: { n: 'Daten (LAN, RS485)', c: '#D0312D', w: 0.3 }, mess: { n: 'Messleitung', c: '#C99A00', w: 0.3 }, steuer: { n: 'Steuerleitung', c: '#2B6CB0', w: 0.3 }
  };
  const VERLEGUNG = [['A1', 'A1 in Wand, Rohr'], ['B2', 'B2 Kabel im Rohr/Kanal'], ['C', 'C auf/in Wand'], ['E', 'E frei in Luft'], ['D', 'D im Erdreich']];
  // Belastbarkeit Cu, PVC, 3 belastete Adern, 30 °C (DIN VDE 0298-4, gerundet)
  const IZ = { A1: { 1.5: 13.5, 2.5: 18, 4: 24, 6: 31, 10: 42, 16: 56, 25: 73, 35: 89, 50: 108 }, B2: { 1.5: 15, 2.5: 20, 4: 27, 6: 34, 10: 46, 16: 62, 25: 80, 35: 99, 50: 118 }, C: { 1.5: 17.5, 2.5: 24, 4: 32, 6: 41, 10: 57, 16: 76, 25: 96, 35: 119, 50: 144 }, E: { 1.5: 18.5, 2.5: 25, 4: 34, 6: 43, 10: 60, 16: 80, 25: 101, 35: 126, 50: 153 }, D: { 1.5: 18, 2.5: 24, 4: 31, 6: 39, 10: 52, 16: 67, 25: 86, 35: 103, 50: 122 } };
  // zwei belastete Adern (Wechselstrom)
  const IZ2 = { A1: { 1.5: 15.5, 2.5: 19.5, 4: 26, 6: 34, 10: 46, 16: 61, 25: 80, 35: 99, 50: 119 }, B2: { 1.5: 16.5, 2.5: 23, 4: 30, 6: 38, 10: 52, 16: 69, 25: 90, 35: 111, 50: 133 }, C: { 1.5: 19.5, 2.5: 27, 4: 36, 6: 46, 10: 63, 16: 85, 25: 112, 35: 138, 50: 168 }, E: { 1.5: 22, 2.5: 30, 4: 40, 6: 51, 10: 70, 16: 94, 25: 119, 35: 148, 50: 180 }, D: { 1.5: 22, 2.5: 29, 4: 38, 6: 47, 10: 63, 16: 81, 25: 104, 35: 125, 50: 148 } };
  const KABEL = ['NYM-J', 'NYY-J', 'H07RN-F', 'H1Z2Z2-K', 'YSLY-JB', 'CAT 6', 'CAT 7', 'J-Y(St)Y', 'LIYCY', 'H07V-K'];

  // ---------- Daten ----------
  function leer(kopf) {
    kopf = kopf || {};
    return { v: 1, el: [], ltg: [], orte: [], kopf: { firma: '', projekt: kopf.projekt || '', kunde: '', anschrift: '', bauteil: kopf.bauteil || 'Verschaltungsplan', zeichnung: '', kom: '', datum: heute(), name: '' },
      vorgabe: { ortWr: 'Technikraum', ortZs: 'Zählerschrank', speicher: 'kein', kwh: 10, spkw: 5, spddc: true, erz: true, ems: true, router: true, wallbox: false, sls: 50, messkonzept: '' } };
  }
  const ID = /^[A-Za-z0-9_-]{1,24}$/;
  const tx = function (v, n) { return typeof v === 'string' ? v.replace(/[\u0000-\u001F<>]/g, '').slice(0, n || 40) : ''; };
  const zz = function (v, min, max, d) { return typeof v === 'number' && isFinite(v) && v >= min && v <= max ? v : d; };
  const gz = function (v, min, max, d) { return typeof v === 'number' && isFinite(v) && Math.round(v) === v && v >= min && v <= max ? v : d; };
  const eins = function (v, l, d) { return l.indexOf(v) >= 0 ? v : d; };
  function pruefe(q) {
    if (!q || typeof q !== 'object' || q.v !== 1 || !Array.isArray(q.el) || !Array.isArray(q.ltg) || !Array.isArray(q.orte)) return false;
    if (q.el.length > 300 || q.ltg.length > 600 || q.orte.length > 30) return false;
    const ids = {};
    const neuEl = [];
    for (let i = 0; i < q.el.length; i++) {
      const e = q.el[i];
      if (!e || !ID.test(e.id) || ids[e.id] || !Object.prototype.hasOwnProperty.call(ART, e.t)) return false;
      ids[e.id] = 1;
      const x = gz(e.x, 0, XMAX, null), y = gz(e.y, 0, YMAX, null); if (x === null || y === null) return false;
      const a = ART[e.t], n = { id: e.id, t: e.t, x: x, y: y, r: a.pins ? gz(e.r, 0, 3, 0) : 0, name: tx(e.name, 40), info: tx(e.info, 60), info2: tx(e.info2, 60) };
      if (a.w) { n.w = gz(e.w, 2, 30, a.w); n.h = gz(e.h, 1, 20, a.h); }
      if (e.t === 'pvgen') { n.anzahl = gz(e.anzahl, 1, 2000, 10); n.wp = zz(e.wp, 10, 1000, 430); }
      if (e.t === 'wr') { n.kw = zz(e.kw, 0.1, 500, 10); n.phasen = eins(e.phasen, [1, 3], 3); }
      if (e.t === 'speicher') { n.kw = zz(e.kw, 0.1, 500, 5); n.kwh = zz(e.kwh, 0.5, 2000, 10); n.phasen = eins(e.phasen, [1, 3], 3); }
      if (e.t === 'batt') n.kwh = zz(e.kwh, 0.5, 2000, 10);
      if (e.t === 'ls' || e.t === 'sls' || e.t === 'sich' || e.t === 'rcd' || e.t === 'dcts' || e.t === 'schalter' || e.t === 'mss') { n.In = zz(e.In, 0.5, 1600, e.t === 'schalter' ? 63 : 16); n.pole = eins(e.pole, [1, 2, 3, 4], 3); }
      if (['geraet', 'motor', 'steckdose', 'leuchte', 'abgang', 'verteiler'].indexOf(e.t) >= 0) { n.kw = zz(e.kw, 0, 2000, 0); n.phasen = eins(e.phasen, [1, 3], 3); }
      if (e.t === 'trafo') n.kva = zz(e.kva, 0.1, 5000, 630);
      if (e.t === 'gen') n.kva = zz(e.kva, 0.1, 5000, 10);
      if (e.t === 'ls') n.kenn = eins(e.kenn, ['B', 'C', 'D', 'K', 'Z'], 'B');
      if (e.t === 'sls') n.kenn = eins(e.kenn, ['E', 'SLS'], 'E');
      if (e.t === 'sich') n.kenn = eins(e.kenn, ['gG', 'NH', 'D', 'gPV'], 'NH');
      if (e.t === 'rcd') { n.idn = eins(e.idn, [10, 30, 100, 300, 500], 30); n.typ = eins(e.typ, ['A', 'F', 'B', 'B+', 'EV'], 'A'); }
      if (e.t === 'zaehler') n.zart = eins(e.zart, ['zwei', 'bezug', 'erz', 'mess'], 'zwei');
      if (e.t === 'spdac') n.typ = eins(e.typ, ['1+2', '2', '1'], '1+2');
      if (e.t === 'spddc') n.typ = eins(e.typ, ['2', '1+2'], '2');
      if (e.t === 'abgang' || e.t === 'text') n.name = tx(e.name, 60) || (e.t === 'text' ? 'Text' : 'Abgang');
      if (e.t === 'text') n.gr = eins(e.gr, [2.5, 3.5, 5], 3.5);
      neuEl.push(n);
    }
    q.el = neuEl;
    const lids = {};
    for (let i = 0; i < q.ltg.length; i++) {
      const w = q.ltg[i];
      if (!w || !ID.test(w.id) || lids[w.id] || !Array.isArray(w.p) || w.p.length < 2 || w.p.length > 60) return false;
      lids[w.id] = 1;
      const p = [];
      for (let j = 0; j < w.p.length; j++) {
        const a = w.p[j]; if (!Array.isArray(a) || a.length !== 2) return false;
        const x = gz(a[0], 0, XMAX, null), y = gz(a[1], 0, YMAX, null); if (x === null || y === null) return false;
        if (p.length && p[p.length - 1][0] !== x && p[p.length - 1][1] !== y) return false;
        p.push([x, y]);
      }
      q.ltg[i] = { id: w.id, p: p, art: eins(w.art, Object.keys(LEITUNG), 'ac'), typ: tx(w.typ, 20), aufbau: tx(w.aufbau, 20), q: zz(w.q, 0, 300, 0), laenge: zz(w.laenge, 0, 5000, 0), verl: eins(w.verl, VERLEGUNG.map(function (v) { return v[0]; }), 'C'), fahne: w.fahne !== false, vd: w.vd === true };
    }
    const oids = {};
    for (let i = 0; i < q.orte.length; i++) {
      const o = q.orte[i];
      if (!o || !ID.test(o.id) || oids[o.id]) return false;
      oids[o.id] = 1;
      const x = gz(o.x, 0, XMAX, null), y = gz(o.y, 0, YMAX, null); if (x === null || y === null) return false;
      q.orte[i] = { id: o.id, x: x, y: y, w: gz(o.w, 2, XMAX, 10), h: gz(o.h, 2, YMAX, 10), name: tx(o.name, 40) };
    }
    const k = q.kopf && typeof q.kopf === 'object' ? q.kopf : {};
    q.kopf = { firma: tx(k.firma, 60), projekt: tx(k.projekt, 60), kunde: tx(k.kunde, 60), anschrift: tx(k.anschrift, 80), bauteil: tx(k.bauteil, 60), zeichnung: tx(k.zeichnung, 20), kom: tx(k.kom, 20), datum: tx(k.datum, 20) || heute(), name: tx(k.name, 20) };
    const v = q.vorgabe && typeof q.vorgabe === 'object' ? q.vorgabe : {}, d = leer().vorgabe;
    q.vorgabe = { ortWr: tx(v.ortWr, 30) || d.ortWr, ortZs: tx(v.ortZs, 30) || d.ortZs, speicher: eins(v.speicher, ['kein', 'ac', 'dc'], 'kein'), kwh: zz(v.kwh, 0.5, 2000, 10), spkw: zz(v.spkw, 0.1, 500, 5), spddc: v.spddc !== false, erz: v.erz !== false, ems: v.ems !== false, router: v.router !== false, wallbox: v.wallbox === true, sls: eins(v.sls, [35, 40, 50, 63, 80, 100], 50), messkonzept: tx(v.messkonzept, 60) };
    Object.keys(q).forEach(function (kk) { if (['v', 'el', 'ltg', 'orte', 'kopf', 'vorgabe'].indexOf(kk) < 0) delete q[kk]; });
    return true;
  }

  // ---------- Geometrie ----------
  const dreh = function (p, r) { let x = p[0], y = p[1]; for (let i = 0; i < r; i++) { const t = x; x = -y; y = t; } return [x, y]; };
  function pins(e) { const a = ART[e.t]; return a.pins ? a.pins.map(function (p) { const q = dreh(p, e.r); return [e.x + q[0], e.y + q[1]]; }) : []; }
  function box(e) {
    const a = ART[e.t];
    if (a.w) return [e.x * G, e.y * G, (e.x + e.w) * G, (e.y + e.h) * G];
    if (e.t === 'text') return [e.x * G, e.y * G - e.gr, e.x * G + Math.max(8, e.name.length * e.gr * 0.55), e.y * G + 1];
    const b = a.box, p = dreh([b[0], b[1]], e.r), q = dreh([b[2], b[3]], e.r);
    return [e.x * G + Math.min(p[0], q[0]), e.y * G + Math.min(p[1], q[1]), e.x * G + Math.max(p[0], q[0]), e.y * G + Math.max(p[1], q[1])];
  }
  function amRand(e, p) {   // Rasterpunkt am Rand eines Kastens oder an einem Anschluss?
    const a = ART[e.t];
    if (a.w) { const inX = p[0] >= e.x && p[0] <= e.x + e.w, inY = p[1] >= e.y && p[1] <= e.y + e.h; return inX && inY && (p[0] === e.x || p[0] === e.x + e.w || p[1] === e.y || p[1] === e.y + e.h); }
    return pins(e).some(function (q) { return q[0] === p[0] && q[1] === p[1]; });
  }
  function dicht(p) { const o = [p[0].slice()]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]); let x = a[0], y = a[1]; while (x !== b[0] || y !== b[1]) { x += dx; y += dy; o.push([x, y]); } } return o; }
  function vereinfachen(p) {
    const o = []; p.forEach(function (q) { if (!o.length || o[o.length - 1][0] !== q[0] || o[o.length - 1][1] !== q[1]) o.push([q[0], q[1]]); });
    for (let i = o.length - 2; i > 0; i--) { const a = o[i - 1], b = o[i], c = o[i + 1]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1])) o.splice(i, 1); }
    return o;
  }

  // ---------- Beschriftung von Bausteinen ----------
  function bezeichnung(e) {
    switch (e.t) {
      case 'ls': return e.kenn + zahl(e.In, e.In % 1 ? 1 : 0) + 'A';
      case 'sls': return 'E' + zahl(e.In, 0) + 'A';
      case 'sich': return e.kenn + ' ' + zahl(e.In, 0) + ' A';
      case 'rcd': return zahl(e.In, 0) + '/' + zahl(e.idn / 1000, 2) + ' A Typ ' + e.typ;
      case 'dcts': return 'DC ' + zahl(e.In, 0) + ' A';
      case 'schalter': return zahl(e.In, 0) + ' A';
      case 'mss': return zahl(e.In, e.In % 1 ? 1 : 0) + ' A';
      default: return e.name;
    }
  }
  function symbol(e) {
    const b = box(e), x0 = b[0], y0 = b[1], w = b[2] - b[0], h = b[3] - b[1], cxm = (b[0] + b[2]) / 2, cym = (b[1] + b[3]) / 2;
    let s = '';
    const zeilen = function (l, gr) { l = l.filter(function (t) { return t; }); const dy = (gr || 2.4) * 1.25, y = cym - (l.length - 1) * dy / 2; return l.map(function (t, i) { return T(cxm, y + i * dy, t, { gr: gr || 2.4, a: 'middle', m: true }); }).join(''); };
    switch (e.t) {
      case 'pvgen':
        s = RE(x0, y0, w, h, { c: '#1C3FD8', w: 0.45 }) + PF('M ' + (x0 + w) + ' ' + (y0 + 0.5) + ' L ' + (x0 + w - 3.2) + ' ' + cym + ' L ' + (x0 + w) + ' ' + (y0 + h - 0.5) + ' Z', { fill: '#1C3FD8', c: '#1C3FD8' });
        s += zeilen([e.anzahl + '× ' + (e.name || 'PV-Modul'), zahl(e.wp, 0) + ' Wp · ' + zahl(e.anzahl * e.wp / 1000, 2) + ' kWp', e.info]);
        break;
      case 'wr': {   // Wechselrichter nach DIN EN 60617-6: Quadrat mit Diagonale, = oben links, ~ unten rechts
        const q = Math.min(h - 3, 12), qx = x0 + 1.5, qy = cym - q / 2;
        s = RE(x0, y0, w, h) + RE(qx, qy, q, q) + L(qx, qy + q, qx + q, qy) + T(qx + q * 0.28, qy + q * 0.3, '=', { gr: q * 0.26, a: 'middle', m: true }) + T(qx + q * 0.72, qy + q * 0.72, '~', { gr: q * 0.3, a: 'middle', m: true });
        const tx = (qx + q + x0 + w) / 2, zl = [e.name || 'Wechselrichter', zahl(e.kw, e.kw % 1 ? 1 : 0) + ' kW · ' + (e.phasen === 3 ? '3~' : '1~'), e.info].filter(function (t) { return t; });
        zl.forEach(function (t, k) { s += T(tx, cym + (k - (zl.length - 1) / 2) * 2.8, t, { gr: k ? 2 : 2.2, a: 'middle', m: true }); });
        break;
      }
      case 'speicher':
        s = RE(x0, y0, w, h, { d: '2 1 0.4 1' }) + RE(cxm - 5, y0 + 2.5, 10, 6) + L(cxm - 5, y0 + 8.5, cxm + 5, y0 + 2.5) + T(cxm - 3.5, y0 + 4.2, '~', { gr: 2.4, m: true }) + T(cxm + 3.5, y0 + 7, '=', { gr: 2.4, a: 'end', m: true });
        s += RE(cxm - 6, y0 + 11, 12, 5) + [-3.5, -1, 1.5, 4].map(function (d, i) { return L(cxm + d, y0 + (i % 2 ? 12 : 11.6), cxm + d, y0 + (i % 2 ? 15 : 15.4), { w: i % 2 ? 0.6 : 0.3 }); }).join('');
        s += T(cxm, y0 + h - 4.2, e.name || 'Speicher', { gr: 2.3, a: 'middle' }) + T(cxm, y0 + h - 1.3, zahl(e.kwh, 1) + ' kWh · ' + zahl(e.kw, 1) + ' kW', { gr: 2.1, a: 'middle' });
        break;
      case 'batt': s = RE(x0, y0, w, h) + [-4, -1.5, 1, 3.5].map(function (d, i) { return L(cxm + d, cym - (i % 2 ? 2 : 3), cxm + d, cym + (i % 2 ? 2 : 3) - 2, { w: i % 2 ? 0.6 : 0.3 }); }).join('') + T(cxm, y0 + h - 1.4, (e.name || 'Batterie') + ' ' + zahl(e.kwh, 1) + ' kWh', { gr: 2.1, a: 'middle' }); break;
      case 'spddc': case 'spdac':
        s = RE(x0, y0, w, h, { c: '#D0312D' }) + T(cxm, y0 + 2.4, (e.t === 'spddc' ? 'DC ' : '') + 'Typ ' + e.typ, { gr: 1.8, a: 'middle', c: '#D0312D' }) + T(cxm, y0 + 4.6, (e.name || 'Ableiter').slice(0, 14), { gr: 1.7, a: 'middle', c: '#D0312D' });
        s += L(x0, cym, x0 + w, cym, { w: 0.35 }) + KR(cxm, cym, 0.5, { fill: '#000' }) + L(cxm, cym, cxm, cym + 1.6) + RE(cxm - 1, cym + 1.6, 2, 3.2) + PF('M ' + cxm + ' ' + (cym + 2) + ' L ' + cxm + ' ' + (cym + 4.2) + ' M ' + (cxm - 0.6) + ' ' + (cym + 3.5) + ' L ' + cxm + ' ' + (cym + 4.2) + ' L ' + (cxm + 0.6) + ' ' + (cym + 3.5)) + L(cxm, cym + 4.8, cxm, y0 + h) + erde(cxm, y0 + h);
        break;
      case 'zaehler':
        s = RE(x0, y0, w, h, { c: e.zart === 'erz' ? '#1C3FD8' : e.zart === 'mess' ? '#C99A00' : '#000' }) + T(cxm, cym - 1.3, 'kWh', { gr: 2.4, a: 'middle', m: true }) + T(cxm, cym + 2.4, '3~', { gr: 2.2, a: 'middle', m: true });
        if (e.zart === 'zwei') s += L(x0 + 1, y0 - 1.8, x0 + w - 1, y0 - 1.8, { w: 0.3 }) + PF('M ' + (x0 + 1.8) + ' ' + (y0 - 2.6) + ' L ' + (x0 + 1) + ' ' + (y0 - 1.8) + ' L ' + (x0 + 1.8) + ' ' + (y0 - 1)) + PF('M ' + (x0 + w - 1.8) + ' ' + (y0 - 2.6) + ' L ' + (x0 + w - 1) + ' ' + (y0 - 1.8) + ' L ' + (x0 + w - 1.8) + ' ' + (y0 - 1));
        if (e.name) s += T(cxm, y0 - (e.zart === 'zwei' ? 4 : 1.4), e.name, { gr: 2.4, a: 'middle', f: true });
        if (e.info) s += T(cxm, y0 + h + 2.8, e.info, { gr: 1.9, a: 'middle', c: '#444' });
        break;
      case 'geraet': s = RE(x0, y0, w, h) + zeilen([e.name, e.kw ? zahl(e.kw, e.kw % 1 ? 1 : 0) + ' kW · ' + (e.phasen === 3 ? '3~' : '1~') : '', e.info, e.info2], 2.2); break;
      case 'netz': s = RE(x0, y0, w, h, { w: 0.45 }) + zeilen([e.name || 'Netz', e.info || '3/N/PE 400/230 V', e.info2], 2.2); break;
      case 'verteiler': s = RE(x0, y0, w, h, { w: 0.45 }) + L(x0, y0 + 1.2, x0 + w, y0 + 1.2, { w: 0.25 }) + zeilen([e.name || 'Verteiler', e.info, e.kw ? 'Pmax ' + zahl(e.kw, e.kw % 1 ? 1 : 0) + ' kW' : '', e.info2], 2.2); break;
      case 'dose': s = RE(x0, y0, w, h, { fill: 'none', c: 'transparent' }) + KR(cxm, cym, Math.min(w, h) * 0.32, { fill: '#fff', w: 0.35 }) + KR(cxm, cym, 0.6, { fill: '#000' }) + (e.name ? T(cxm, y0 - 1.3, e.name, { gr: 1.9, a: 'middle' }) : ''); break;
      case 'trafo': s = RE(x0, y0, w, h, { fill: 'none', c: 'transparent' }) + KR(cxm, cym - 2.2, 3.4, { w: 0.35 }) + KR(cxm, cym + 2.2, 3.4, { w: 0.35 }) + T(x0 + w + 1, cym - 1, e.name || 'Trafo', { gr: 2.1 }) + T(x0 + w + 1, cym + 2, zahl(e.kva, 0) + ' kVA' + (e.info ? ' · ' + e.info : ''), { gr: 1.9, c: '#444' }); break;
      case 'gen': s = RE(x0, y0, w, h) + KR(cxm, cym - 0.6, 4.2, { w: 0.35 }) + T(cxm, cym - 0.6, 'G', { gr: 3.4, a: 'middle', m: true }) + T(cxm, y0 + h - 0.9, (e.name || 'Generator') + ' ' + zahl(e.kva, e.kva % 1 ? 1 : 0) + ' kVA', { gr: 1.8, a: 'middle' }); break;
      case 'motor': case 'steckdose': case 'leuchte': {
        const p = pins(e)[0], gx = p[0] * G, gy = p[1] * G;
        let i = L(0, 0, 0, 4);
        if (e.t === 'motor') i += KR(0, 8, 4, { w: 0.35 }) + '<g transform="rotate(' + (-e.r * 90) + ' 0 8)">' + T(0, 7, 'M', { gr: 3, a: 'middle', m: true }) + T(0, 10, (e.phasen === 3 ? '3' : '1') + '~', { gr: 2, a: 'middle', m: true }) + '</g>';
        if (e.t === 'steckdose') i += PF('M -2.6 4 A 2.6 2.6 0 0 0 2.6 4 Z') + L(-2.6, 6.6, 2.6, 6.6) + (e.phasen === 3 ? L(-0.8, 1.6, 0.8, 1) + L(-0.8, 2.4, 0.8, 1.8) + L(-0.8, 3.2, 0.8, 2.6) : '');   // Schutzkontaktsteckdose, Drehstrom mit drei Schrägstrichen
        if (e.t === 'leuchte') i += KR(0, 6.5, 2.5) + L(-1.77, 4.73, 1.77, 8.27) + L(1.77, 4.73, -1.77, 8.27);
        s = '<g transform="translate(' + gx + ' ' + gy + ') rotate(' + e.r * 90 + ')">' + i + '</g>';
        const b = box(e), unten = e.r % 2 === 0;
        const tz = [e.name || (e.t === 'motor' ? 'Motor' : ''), e.kw ? zahl(e.kw, e.kw % 1 ? 1 : 0) + ' kW' + (e.t === 'steckdose' ? '' : '') : '', e.info].filter(function (x) { return x; });
        tz.forEach(function (t, k) { s += unten ? T(b[2] + 0.8, b[1] + 3 + k * 2.6 + (e.r === 2 ? 0 : 3), t, { gr: k ? 1.9 : 2.1, c: k ? '#444' : '#000' }) : T((b[0] + b[2]) / 2, b[3] + 2.6 + k * 2.4, t, { gr: k ? 1.9 : 2.1, a: 'middle', c: k ? '#444' : '#000' }); });
        break;
      }
      case 'pas': s = RE(x0, y0 + h * 0.35, w, h * 0.3, { fill: '#000' }) + [0.2, 0.4, 0.6, 0.8].map(function (f) { return L(x0 + w * f, y0 + h * 0.35, x0 + w * f, y0 - 1.5, { w: 0.35 }); }).join('') + (e.name ? T(cxm, y0 + h + 2.6, e.name, { gr: 1.9, a: 'middle' }) : '') + (e.info ? T(cxm, y0 + h + 5, e.info, { gr: 1.7, a: 'middle', c: '#444' }) : ''); break;
      case 'erde': s = '<g transform="translate(' + e.x * G + ' ' + e.y * G + ') rotate(' + e.r * 90 + ')">' + erde(0, 0) + '</g>'; break;
      case 'abgang': {
        const p = pins(e)[0], gx = p[0] * G, gy = p[1] * G;
        s = '<g transform="translate(' + gx + ' ' + gy + ') rotate(' + e.r * 90 + ')">' + L(0, 0, 0, 3) + PF('M -1 3 L 0 4.6 L 1 3') + '</g>';
        s += e.r === 0 ? T(gx + 1.2, gy + 6, e.name, { gr: 2.1, rot: 90 }) : e.r === 1 ? T(gx - 5.6, gy, e.name, { gr: 2.1, a: 'end', m: true }) : e.r === 3 ? T(gx + 5.6, gy, e.name, { gr: 2.1, m: true }) : T(gx + 1.2, gy - 6, e.name, { gr: 2.1, rot: -90 });
        break;
      }
      case 'ls': case 'sls': case 'rcd': case 'sich': case 'dcts': case 'schalter': case 'mss': {
        let i = '';
        if (e.t === 'sich') i = L(0, 0, 0, 15) + RE(-1.2, 4.5, 2.4, 6);
        else {
          i = L(0, 0, 0, 5) + L(0, 10, 0, 15) + L(0, 10, -2.6, 5.4);
          if (e.t === 'ls' || e.t === 'sls' || e.t === 'mss') i += L(-0.7, 4.3, 0.7, 5.7) + L(0.7, 4.3, -0.7, 5.7);
          if (e.t === 'schalter' || e.t === 'dcts') i += L(-0.9, 3.9, 0.9, 3.9) + KR(0, 4.75, 0.7, { fill: '#fff' });   // Lasttrennschalter: Trennstrich und Lastschaltkreis am Festkontakt
          if (e.t === 'mss') i += RE(-3.6, 6.6, 1.6, 2, { fill: 'none' }) + L(-2, 7.6, -1.3, 7.6, { d: '0.6 0.4' });
          if (e.t === 'rcd') i += PF('M -1.3 7.6 a 2.2 1.1 0 1 0 0.01 0') + L(-1.3, 7.6, -3.2, 7.6, { d: '0.6 0.4' });
          if (e.t === 'dcts') i += T(2.4, 12.6, '=', { gr: 2.4, m: true });
          if (e.pole > 1) i += L(-1, 2.2, 1, 1.2) + '<g transform="rotate(' + (-e.r * 90) + ' -2.4 1.7)">' + T(-2.4, 1.7, String(e.pole), { gr: 1.9, a: 'middle', m: true }) + '</g>';
        }
        s = '<g transform="translate(' + e.x * G + ' ' + e.y * G + ') rotate(' + e.r * 90 + ')">' + i + '</g>';
        const senk = e.r % 2 === 0, pp = pins(e), mxm = (pp[0][0] + pp[1][0]) / 2 * G, mym = (pp[0][1] + pp[1][1]) / 2 * G;
        if (senk) { s += T(mxm + 2.6, mym, bezeichnung(e), { gr: 2, rot: 90, a: 'middle' }); if (e.name && e.t !== 'sich') s += T(mxm - (e.t === 'mss' ? 5 : 3.6), mym, e.name, { gr: 1.8, a: 'end', c: '#444' }); }
        else { s += T(mxm, mym - 4.6, bezeichnung(e), { gr: 2, a: 'middle' }); if (e.name && e.t !== 'sich') s += T(mxm, mym + 5, e.name, { gr: 1.8, a: 'middle', c: '#444' }); }
        break;
      }
      case 'text': s = T(e.x * G, e.y * G, e.name, { gr: e.gr }); break;
    }
    return s;
  }
  function kabelText(w) { const t = [w.typ, w.aufbau ? w.aufbau + (w.q ? ' mm²' : '') : (w.q ? zahl(w.q, w.q % 1 ? 1 : 0) + ' mm²' : '')].filter(function (x) { return x; }).join(' '); return t; }
  function fahne(w, nr) {   // Beschriftung mit Querstrich am längsten Abschnitt
    if (w.vd || !w.fahne) return '';
    const t = (nr ? 'W' + nr + '  ' : '') + kabelText(w); if (!t) return '';
    let best = 0, bi = 0; for (let i = 1; i < w.p.length; i++) { const l = Math.abs(w.p[i][0] - w.p[i - 1][0]) + Math.abs(w.p[i][1] - w.p[i - 1][1]); if (l > best) { best = l; bi = i; } }
    const a = w.p[bi - 1], b = w.p[bi], x = (a[0] + b[0]) / 2 * G, y = (a[1] + b[1]) / 2 * G, waag = a[1] === b[1], c = LEITUNG[w.art].c;
    if (waag) {
      const platz = best * G - 6, breit = t.length * 2.2 * 0.56;
      if (breit <= platz / 2 + 2 || breit < 14) return L(x - 1, y + 1, x + 1, y - 1, { c: c, w: 0.3 }) + L(x + 1, y - 1, x + 3, y - 1, { c: c, w: 0.2 }) + T(x + 3.4, y - 1.6, t, { gr: 2.2, c: c });
      const x0 = Math.min(a[0], b[0]) * G + 2.5, k = kabelText(w), i = w.typ && k.indexOf(w.typ) === 0 && k.length > w.typ.length ? w.typ.length : -1, z1 = (nr ? 'W' + nr + '  ' : '') + (i > 0 ? k.slice(0, i) : k), z2 = i > 0 ? k.slice(i + 1) : '';
      return L(x0 - 1, y + 1, x0 + 1, y - 1, { c: c, w: 0.3 }) + T(x0 + 1.6, y - (z2 ? 4.4 : 1.6), z1, { gr: 2.1, c: c }) + (z2 ? T(x0 + 1.6, y - 1.5, z2, { gr: 2.1, c: c }) : '');
    }
    return L(x - 1, y + 1, x + 1, y - 1, { c: c, w: 0.3 }) + L(x + 1, y - 1, x + 4, y - 1, { c: c, w: 0.2 }) + T(x + 4.4, y - 1, t, { gr: 2.2, c: c, m: true });
  }

  // ---------- Netz der Leitungen: was hängt wo? ----------
  function aufWeg(w, p) { return dicht(w.p).some(function (q) { return q[0] === p[0] && q[1] === p[1]; }); }
  function beruehren(a, b) { return [a.p[0], a.p[a.p.length - 1]].some(function (p) { return aufWeg(b, p); }) || [b.p[0], b.p[b.p.length - 1]].some(function (p) { return aufWeg(a, p); }); }
  // Was liegt am Ende p einer Leitung? Folgt der Verdrahtung im Verteiler bis zu den Geräten.
  function endeAufloesen(V, c, p) {
    const an = V.el.filter(function (e) { return amRand(e, p); })[0];
    if (an) return { el: [an], ab: [] };
    let netz = V.ltg.filter(function (w) { return w !== c && aufWeg(w, p) || w !== c && (w.p[0] + '' === p + '' || w.p[w.p.length - 1] + '' === p + ''); });
    const gesehen = [c].concat(netz), els = [], ab = [];
    for (let k = 0; k < netz.length && k < 400; k++) {
      const w = netz[k];
      if (!w.vd) { if (ab.indexOf(w) < 0) ab.push(w); continue; }
      [w.p[0], w.p[w.p.length - 1]].forEach(function (q) { V.el.forEach(function (e) { if (amRand(e, q) && els.indexOf(e) < 0) els.push(e); }); });
      V.ltg.forEach(function (w2) { if (gesehen.indexOf(w2) < 0 && beruehren(w, w2)) { gesehen.push(w2); netz.push(w2); } });
    }
    return { el: els, ab: ab };
  }
  function kabelNr(V) { const m = {}; let k = 0; V.ltg.forEach(function (w) { if (!w.vd) m[w.id] = ++k; }); return m; }
  function ortVon(V, e) { const b = box(e), x = (b[0] + b[2]) / 2 / G, y = (b[1] + b[3]) / 2 / G; const o = V.orte.filter(function (o) { return x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h; }).sort(function (a, b) { return a.w * a.h - b.w * b.h; })[0]; return o ? o.name : ''; }
  function elName(e) { if (!e) return ''; const n = e.t === 'pvgen' ? 'PV-Generator' : e.t === 'zaehler' ? (e.name ? 'Zähler ' + e.name : e.info || 'Zähler') : bezeichnung(e) || ART[e.t].n; if (['steckdose', 'leuchte', 'motor', 'verteiler', 'geraet', 'abgang', 'dose', 'trafo', 'gen'].indexOf(e.t) >= 0) return e.name || ART[e.t].n; return (e.t === 'ls' || e.t === 'sls' || e.t === 'rcd' || e.t === 'sich' || e.t === 'mss') ? ART[e.t].n.replace('schalter', '') + ' ' + bezeichnung(e) : n; }
  function kabelliste(V) {
    const nr = kabelNr(V);
    return V.ltg.filter(function (w) { return !w.vd; }).map(function (w) {
      const a = endeAufloesen(V, w, w.p[0]), b = endeAufloesen(V, w, w.p[w.p.length - 1]);
      const ende = function (x) {
        if (x.el.length === 1) return elName(x.el[0]);
        if (x.el.length > 1) return 'Sammelschiene (' + x.el.slice(0, 3).map(elName).join(', ') + (x.el.length > 3 ? ' …' : '') + ')';
        if (x.ab.length) return 'Abzweig an W' + nr[x.ab[0].id];
        return 'offen';
      };
      return { nr: nr[w.id], w: w, von: ende(a), nach: ende(b), offen: !a.el.length && !a.ab.length || !b.el.length && !b.ab.length, pr: leitungPruefen(V, w, { el: a.el.length === 1 ? a.el[0] : null, alle: a.el }, { el: b.el.length === 1 ? b.el[0] : null, alle: b.el }) };
    });
  }
  // Betriebsstrom eines Geräts (Motor mit cos φ 0,85 und η 0,88)
  function strom(e) {
    if (!e.kw) return 0;
    const k = e.t === 'motor' ? 0.85 * 0.88 : 1;
    if (['wr', 'speicher', 'geraet', 'motor', 'steckdose', 'leuchte', 'abgang', 'verteiler'].indexOf(e.t) < 0) return 0;
    return e.kw * 1000 / ((e.phasen === 3 ? Math.sqrt(3) * 400 : 230) * k);
  }
  function leitungPruefen(V, w, a, b) {
    const o = { Ib: 0, In: 0, Iz: 0, du: NaN, text: [] };
    if (w.art !== 'ac' && w.art !== 'pe') return o;
    [a, b].forEach(function (x) { (x.alle || []).forEach(function (e) {
      if (e.t === 'ls' || e.t === 'sls' || e.t === 'sich' || e.t === 'mss') o.In = o.In ? Math.min(o.In, e.In) : e.In;
      o.Ib = Math.max(o.Ib, strom(e));
    }); });
    if (w.art === 'pe' || !w.q) return o;
    const drei = /^\s*[45]\s*[xXG]/.test(w.aufbau) || !/^\s*3\s*[xXG]/.test(w.aufbau) && [a, b].some(function (x) { return (x.alle || []).some(function (e) { return e.phasen === 3 || e.pole >= 3; }); });
    const tab = (drei ? IZ : IZ2)[w.verl] || IZ.C, qs = Object.keys(tab).map(Number).sort(function (x, y) { return x - y; });
    const qn = qs.filter(function (x) { return x >= w.q - 1e-9; })[0];
    o.Iz = qn ? tab[qn] : NaN; o.drei = drei;
    if (o.In && o.Iz && o.In > o.Iz) o.text.push('Querschnitt ' + zahl(w.q, 1) + ' mm² (Verlegeart ' + w.verl + ': ' + zahl(o.Iz, 0) + ' A) ist für ' + zahl(o.In, 0) + ' A Absicherung zu klein.');
    if (o.Ib && o.Iz && o.Ib > o.Iz) o.text.push('Betriebsstrom ' + zahl(o.Ib, 1) + ' A über der Belastbarkeit ' + zahl(o.Iz, 0) + ' A.');
    if (o.Ib && o.In && o.Ib > o.In * 1.001) o.text.push('Betriebsstrom ' + zahl(o.Ib, 1) + ' A größer als die Absicherung ' + zahl(o.In, 0) + ' A (Ib ≤ In ≤ Iz).');
    const I = o.Ib || o.In;
    if (I && w.laenge && w.q) {
      o.du = drei ? Math.sqrt(3) * w.laenge * I * 0.95 / (56 * w.q) / 400 * 100 : 2 * w.laenge * I * 0.95 / (56 * w.q) / 230 * 100;
      const wrLeitung = [a, b].some(function (x) { return (x.alle || []).some(function (e) { return e.t === 'wr'; }); });
      if (wrLeitung && o.du > 1) o.text.push('Spannungsfall ' + zahl(o.du, 2) + ' % zwischen Wechselrichter und Zählerplatz – empfohlen höchstens 1 %, sonst schaltet der WR bei hoher Netzspannung ab.');
      else if (o.du > 3) o.text.push('Spannungsfall ' + zahl(o.du, 2) + ' % über 3 % (DIN VDE 0100-520: empfohlen höchstens 3 % ab Zähler, VDE-AR-N 4100: 0,5 % bis zum Zähler).');
    }
    return o;
  }
  function stueckliste(V) {
    const g = {};
    V.el.forEach(function (e) {
      if (e.t === 'text') return;
      const k = e.t + '|' + bezeichnung(e) + '|' + (e.info || '') + '|' + ortVon(V, e);
      const z = g[k] || (g[k] = { anz: 0, art: (e.t === 'geraet' && e.name ? e.name : ART[e.t].n) + (e.t === 'zaehler' ? ' (' + { zwei: 'Zweirichtung', bezug: 'Bezug', erz: 'Erzeugung', mess: 'Energiemessung' }[e.zart] + ')' : ''), daten: '', ort: ortVon(V, e) });
      z.anz += e.t === 'pvgen' ? e.anzahl : 1;
      z.daten = e.t === 'pvgen' ? (e.name || 'PV-Modul') + ', ' + zahl(e.wp, 0) + ' Wp' + (e.info ? ', ' + e.info : '') : e.t === 'wr' ? (e.name ? e.name + ', ' : '') + zahl(e.kw, 1) + ' kW, ' + e.phasen + '-phasig' : e.t === 'speicher' ? zahl(e.kwh, 1) + ' kWh, ' + zahl(e.kw, 1) + ' kW' : (e.t === 'trafo' || e.t === 'gen') ? (e.name ? e.name + ', ' : '') + zahl(e.kva, 1) + ' kVA' : ['geraet', 'motor', 'steckdose', 'leuchte', 'abgang', 'verteiler'].indexOf(e.t) >= 0 ? [e.name, e.kw ? zahl(e.kw, 1) + ' kW ' + (e.phasen === 3 ? '3~' : '1~') : '', e.info].filter(function (x) { return x; }).join(', ') : [bezeichnung(e), e.info].filter(function (x) { return x; }).join(', ') + (e.pole && e.t !== 'dcts' ? ', ' + e.pole + '-polig' : '');
    });
    const kab = {};
    V.ltg.forEach(function (w) { if (w.vd) return; const t = kabelText(w) || LEITUNG[w.art].n; const z = kab[t] || (kab[t] = { m: 0, n: 0, art: LEITUNG[w.art].n }); z.m += w.laenge; z.n++; });
    return { geraete: Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return a.ort.localeCompare(b.ort) || a.art.localeCompare(b.art); }), kabel: Object.keys(kab).sort().map(function (k) { return [k, kab[k].art, kab[k].n, kab[k].m]; }) };
  }
  function pruefen(V, A) {
    const w = [], kl = kabelliste(V);
    const add = function (s, t, ref) { w.push({ s: s, t: t, ref: ref || null }); };
    if (!V.el.length) { add('hinweis', 'Noch leer: ' + (A ? '„Aus der Anlage erzeugen“, ' : '') + 'eine Vorlage laden oder Bausteine setzen.'); return w; }
    kl.forEach(function (k) {
      if (k.offen) add('hinweis', 'W' + k.nr + ' (' + (kabelText(k.w) || LEITUNG[k.w.art].n) + ') hat ein offenes Ende.', { l: k.w.id });
      if (!k.w.typ) add('hinweis', 'W' + k.nr + ': Kabeltyp fehlt.', { l: k.w.id });
      if (!k.w.laenge) add('hinweis', 'W' + k.nr + ': Länge fehlt (für Spannungsfall und Materialauszug).', { l: k.w.id });
      k.pr.text.forEach(function (t) { add('fehler', 'W' + k.nr + ': ' + t, { l: k.w.id }); });
    });
    const hat = function (t, f) { return V.el.some(function (e) { return e.t === t && (!f || f(e)); }); };
    if (hat('pvgen') && !hat('spddc')) {
      const dcLang = V.ltg.some(function (l) { return l.art === 'dc' && l.laenge > 10; });
      if (dcLang) add('hinweis', 'DC-Leitungen über 10 m ohne DC-Überspannungsschutz: nach DIN VDE 0100-443/-534 und -712 Ableiter Typ 2 am Wechselrichter prüfen (bei äußerem Blitzschutz Typ 1).');
    }
    if (hat('wr') && !hat('zaehler', function (e) { return e.zart === 'zwei'; })) add('hinweis', 'Kein Zweirichtungszähler im Plan – der Netzbetreiber setzt ihn bei Einspeisung (Messkonzept nach Vorgabe des VNB).');
    if (hat('speicher') && !hat('zaehler', function (e) { return e.zart === 'mess'; })) add('hinweis', 'Speicher ohne Energiezähler am Netzanschlusspunkt: Der Speicher braucht die Messung, um den Netzbezug zu regeln.');
    if (hat('wr') && !hat('spdac')) add('hinweis', 'Kein AC-Überspannungsschutz im Plan (DIN VDE 0100-443/-534, im Vorzählerbereich Typ 1+2 nach VDE-AR-N 4100).');
    if (hat('steckdose', function (e) { return e.phasen === 1 || /16|32/.test(e.name); }) && !hat('rcd')) add('fehler', 'Steckdosen bis 32 A brauchen eine Fehlerstrom-Schutzeinrichtung mit 30 mA (DIN VDE 0100-410).');
    if (hat('motor') && !hat('mss') && !hat('ls', function (e) { return e.kenn === 'C' || e.kenn === 'D' || e.kenn === 'K'; })) add('hinweis', 'Motoren: Anlaufstrom beachten – Motorschutzschalter oder LS Charakteristik C/D/K.');
    V.el.forEach(function (e) { if ((e.t === 'motor' || e.t === 'steckdose' || e.t === 'leuchte' || e.t === 'geraet' && e.kw) && !V.ltg.some(function (l) { return [l.p[0], l.p[l.p.length - 1]].some(function (p) { return amRand(e, p); }); })) add('hinweis', elName(e) + ' ist an keine Leitung angeschlossen.', { e: e.id }); });
    if (A && A.kwp > 30 && !hat('geraet', function (e) { return /NA-Schutz|Netz- und Anlagenschutz/i.test(e.name + e.info); })) add('hinweis', 'Über 30 kVA ist ein zentraler NA-Schutz nach VDE-AR-N 4105 nötig.');
    if (hat('rcd', function (e) { return e.typ === 'A'; }) && hat('wr')) add('hinweis', 'FI Typ A am Wechselrichter nur, wenn der Hersteller bestätigt, dass er keine glatten DC-Fehlerströme einspeisen kann.');
    return w;
  }

  // ---------- Automatischer Entwurf aus der PV-Planung ----------
  function lsFuer(I) { const n = [10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125]; return n.filter(function (x) { return x >= I * 1.25; })[0] || 125; }
  function entwurf(A, vorgabe, kopfAlt) {
    const V = leer(); V.vorgabe = vorgabe; if (kopfAlt) V.kopf = kopfAlt;
    let n = 0;
    const E = function (t, x, y, o) { const a = ART[t], e = Object.assign({ id: 'e' + (++n), t: t, x: x, y: y, r: 0, name: '', info: '', info2: '' }, a.w ? { w: a.w, h: a.h } : {}, o || {}); V.el.push(e); return e; };
    const W = function (art, p, o) { V.ltg.push(Object.assign({ id: 'l' + (++n), p: p, art: art, typ: '', aufbau: '', q: 0, laenge: 0, verl: 'C', fahne: false, vd: !(o && o.typ) }, o || {})); };
    const O = function (name, x, y, w, h) { V.orte.push({ id: 'o' + (++n), name: name, x: x, y: y, w: w, h: h }); };
    const dcA = A.netz.dcA, acA = A.netz.acA, acT = zahl(acA, acA % 1 ? 1 : 0);
    const spuren = (A.wr.length ? A.wr : [{ name: 'WR', kw: 5, phasen: 3, module: 10, strings: 1, abstand: 15 }]).slice(0, A.mikro ? 2 : 3).map(function (w) { return { wr: w }; });
    if (A.mikro) spuren.push({ mikro: A.mikro });
    const Y0 = vorgabe.speicher === 'dc' ? 10 : 8, DY = 7, xB = 54, xG = 54;
    const yL = function (i) { return Y0 + i * DY; };
    const yS = yL(spuren.length - 1) + DY, yP = yS + 13;
    const kollektor = 13;
    spuren.forEach(function (sp, i) {
      const L = yL(i);
      if (sp.wr) {
        const w = sp.wr;
        E('pvgen', 4, L - 2, { anzahl: Math.max(1, w.module), wp: A.modul.P, name: A.modul.name, info: w.strings + ' String' + (w.strings === 1 ? '' : 's') + ' an ' + w.name });
        const dc = { typ: 'H1Z2Z2-K', aufbau: '2x1x' + zahl(dcA, 0), q: dcA, laenge: Math.round(w.abstand + 5), verl: 'E' };
        if (vorgabe.spddc) { W('dc', [[12, L], [18, L]], Object.assign({}, dc, { fahne: true })); E('spddc', 18, L - 2, { typ: '2', name: 'Ableiter' }); W('dc', [[22, L], [24, L]], Object.assign({}, dc, { laenge: 1 })); }
        else W('dc', [[12, L], [24, L]], Object.assign({}, dc, { fahne: true }));
        E('wr', 24, L - 2, { name: w.name, kw: w.kw, phasen: w.phasen, info: vorgabe.speicher === 'dc' && i === 0 ? 'Hybrid mit Batterie' : '' });
        const I = w.kw * 1000 / (w.phasen === 3 ? Math.sqrt(3) * 400 : 230);
        W('ac', [[31, L], [44, L]], { typ: 'NYM-J', aufbau: (w.phasen === 3 ? '5x' : '3x') + acT, q: acA, laenge: A.netz.acL, verl: 'C', fahne: true });
        let x = 44;
        if (A.netz.rcd !== 'kein') { W('ac', [[44, L], [45, L]]); E('rcd', 45, L, { r: 3, In: 40, idn: 30, typ: A.netz.rcd, pole: w.phasen === 3 ? 4 : 2 }); x = 48; }
        W('ac', [[x, L], [x + 1, L]]);
        E('ls', x + 4, L, { r: 1, kenn: 'B', In: lsFuer(I), pole: w.phasen === 3 ? 3 : 1, name: w.name });
        W('ac', [[x + 4, L], [xG, L]]);
      } else {
        const m = sp.mikro;
        E('pvgen', 4, L - 2, { anzahl: m.module, wp: A.modul.P, name: A.modul.name, info: m.anzahl + '× ' + m.name });
        const z = m.zul[0] || { A: 2.5, laenge: 15, ls: 16, name: 'Zuleitung' };
        W('ac', [[12, L], [44, L]], { typ: 'NYM-J', aufbau: '3x' + zahl(z.A, z.A % 1 ? 1 : 0), q: z.A, laenge: z.laenge, verl: 'C', fahne: true });
        W('ac', [[44, L], [45, L]]);
        E('ls', 48, L, { r: 1, kenn: 'B', In: z.ls, pole: 1, name: m.zul.length > 1 ? m.zul.length + ' Zuleitungen' : z.name });
        W('ac', [[48, L], [xG, L]]);
      }
      // Erdung des Generators an die Sammelleitung
      W('pe', [[8, L + 2], [8, L + 3], [kollektor, L + 3]]);
    });
    W('pe', [[kollektor, yL(0) + 3], [kollektor, yP], [44, yP]], { typ: 'H07V-K', aufbau: '1x' + zahl(Math.max(6, dcA), 0), q: Math.max(6, dcA), laenge: 15, verl: 'E', fahne: true });
    // Erzeugungsschiene, darunter der Erzeugungszähler
    if (vorgabe.erz) { W('ac', [[xG, yL(0)], [xG, yS - 4]]); E('zaehler', xG, yS - 4, { zart: 'erz', name: 'Z2', info: '' }); W('ac', [[xG, yS - 2], [xG, yS]]); }
    else W('ac', [[xG, yL(0)], [xG, yS]]);
    // Zählerreihe: Schiene → Erzeugungszähler → Energiezähler → Z1 → SLS → Überspannungsschutz → Netz
    let x = xB;
    const zaehler = function (o) { W('ac', [[x, yS], [x + 1, yS]]); const e = E('zaehler', x + 1, yS - 1, o); x += 4; return e; };
    const zM = zaehler({ zart: 'mess', name: '', info: 'Energiezähler' });
    zaehler({ zart: 'zwei', name: 'Z1', info: 'Netzbetreiber' });
    W('ac', [[x, yS], [x + 1, yS]]); E('sls', x + 1, yS, { r: 3, In: vorgabe.sls, pole: 3, kenn: 'E' }); x += 4;
    W('ac', [[x, yS], [x + 1, yS]]); E('spdac', x + 1, yS - 2, { typ: '1+2', name: 'Kombiableiter' }); x += 4;
    W('ac', [[x, yS], [x + 1, yS]]); E('netz', x + 1, yS - 2, { name: 'Netz', info: '3/N/PE 400/230 V', info2: 'Hausanschluss' });
    // Abgang zur Hausverteilung
    W('ac', [[xB, yS], [xB - 4, yS], [xB - 4, yS + 2]]); E('abgang', xB - 4, yS + 2, { name: 'Hausverteilung' });
    // Speicher
    if (vorgabe.speicher === 'ac') {
      W('ac', [[xB, yS], [xB, yS + 2]]);
      E('ls', xB, yS + 2, { kenn: 'C', In: lsFuer(vorgabe.spkw * 1000 / (Math.sqrt(3) * 400)), pole: 3, name: 'Speicher' });
      W('ac', [[xB, yS + 5], [xB, yS + 6]], { typ: 'NYM-J', aufbau: '5x' + (vorgabe.spkw > 7 ? '6' : '4'), q: vorgabe.spkw > 7 ? 6 : 4, laenge: 5, verl: 'C' });
      E('speicher', xB - 3, yS + 6, { name: 'AC-Speicher', kwh: vorgabe.kwh, kw: vorgabe.spkw, phasen: 3 });
      W('mess', [[zM.x + 1, yS + 1], [zM.x + 1, yS + 8], [xB + 3, yS + 8]], { typ: 'Messleitung', laenge: 3, verl: 'C', fahne: true });
      W('pe', [[xB, yS + 11], [xB, yP], [49, yP]], { typ: 'NYM-J', aufbau: '1x10', q: 10, laenge: 5, verl: 'C', fahne: false });
    }
    if (vorgabe.speicher === 'dc') {
      E('batt', 24, 2, { w: 4, h: 3, name: 'Batterie', kwh: vorgabe.kwh });
      W('dc', [[26, 5], [26, Y0 - 2]], { typ: 'H07RN-F', aufbau: '2x1x10', q: 10, laenge: 2, verl: 'E', fahne: true });
    }
    // Potentialausgleich
    E('pas', 44, yP, { name: 'Potentialausgleich', info: 'bestehender Erdungsanschluss' });
    const spdX = V.el.filter(function (e) { return e.t === 'spdac'; })[0];
    W('pe', [[49, yP], [spdX.x + 1, yP], [spdX.x + 1, yS + 2]], { typ: 'NYM-J', aufbau: '1x16', q: 16, laenge: 3, verl: 'C', fahne: true });
    // Energiemanager und Router
    if (vorgabe.ems) {
      const ey = 1;
      E('geraet', 44, ey, { w: 7, h: 3, name: 'Energiemanager', info: 'LAN · RS485' });
      W('daten', [[44, ey + 1], [30, ey + 1], [30, Y0 - 2]], { typ: 'CAT 6', laenge: 15, verl: 'C', fahne: true });
      W('daten', [[51, ey + 1], [zM.x + 2, ey + 1], [zM.x + 2, yS - 1]], { typ: 'J-Y(St)Y', aufbau: '2x2x0,8', laenge: 3, verl: 'C', fahne: true });
      if (vorgabe.router) { E('geraet', 31, ey + 2, { w: 6, h: 2, name: 'Router', info: 'bauseits' }); W('daten', [[37, ey + 3], [44, ey + 3]], { typ: 'CAT 6', laenge: 2, verl: 'C' }); }
    }
    // Orte
    O('Dach', 2, yL(0) - 4, 12, yL(spuren.length - 1) - yL(0) + 8);
    O(vorgabe.ortWr || 'Technikraum', 16, vorgabe.speicher === 'dc' ? 0 : yL(0) - 4, 17, yL(spuren.length - 1) + 4 - (vorgabe.speicher === 'dc' ? 0 : yL(0) - 4));
    O(vorgabe.ortZs || 'Zählerschrank', 42, 0, XMAX - 42, yS + (vorgabe.speicher === 'ac' ? 12 : 8));
    if (vorgabe.messkonzept) V.el.push({ id: 'e' + (++n), t: 'text', x: xB + 6, y: yS + 5, r: 0, name: vorgabe.messkonzept, info: '', info2: '', gr: 2.5 });
    // ins Blatt rücken: links 3 Raster nach rechts, ab dem Zählerschrank 1 nach links, alles 3 nach unten
    const mx = function (x) { return x < 40 ? x + 3 : x - 1; };
    V.el.forEach(function (e) { e.x = mx(e.x); e.y += 3; });
    V.ltg.forEach(function (w) { w.p = vereinfachen(w.p.map(function (q) { return [mx(q[0]), q[1] + 3]; })); });
    V.orte.forEach(function (o) { const x2 = mx(o.x + o.w); o.x = mx(o.x); o.w = Math.min(XMAX - 1, x2) - o.x; o.y += 3; });
    pruefe(V);
    return V;
  }

  // ---------- Vorlagen ohne PV ----------
  function bauer(kopf) {
    const V = leer(kopf); let n = 0;
    const E = function (t, x, y, o) { const a = ART[t], e = Object.assign({ id: 'e' + (++n), t: t, x: x, y: y, r: 0, name: '', info: '', info2: '' }, a.w ? { w: a.w, h: a.h } : {}, o || {}); V.el.push(e); return e; };
    const W = function (art, p, o) { V.ltg.push(Object.assign({ id: 'l' + (++n), p: p, art: art, typ: '', aufbau: '', q: 0, laenge: 0, verl: 'C', fahne: !!(o && o.typ), vd: !(o && o.typ) }, o || {})); };
    const O = function (name, x, y, w, h) { V.orte.push({ id: 'o' + (++n), name: name, x: x, y: y, w: w, h: h }); };
    const kabel = function (typ, aufbau, laenge, verl) { const m = aufbau.replace(',', '.').match(/x\s*([\d.]+)\s*$/i); return { typ: typ, aufbau: aufbau, q: m && !/^(J-Y|LIYCY|CAT)/.test(typ) ? Number(m[1]) : 0, laenge: laenge, verl: verl || 'C' }; };
    // Einspeisung waagerecht von xB nach rechts: [Zähler], SLS, Ableiter, Netz
    const einspeisung = function (xB, y, o) {
      let x = xB;
      const st = function (t, opt, breite) { W('ac', [[x, y], [x + 1, y]]); const e = E(t, x + 1, y + (ART[t].w ? -1 : 0), opt); x += breite; return e; };
      if (o.zaehler !== false) st('zaehler', { zart: o.zart || 'zwei', name: 'Z1', info: 'Netzbetreiber' }, 4);
      W('ac', [[x, y], [x + 1, y]]); E('sls', x + 1, y, { r: 3, In: o.sls || 50, pole: 3, kenn: 'E' }); x += 4;
      W('ac', [[x, y], [x + 1, y]]); E('spdac', x + 1, y - 2, { typ: '1+2', name: 'Kombiableiter' }); const spd = { x: x + 2, y: y + 2 }; x += 4;
      W('ac', [[x, y], [x + 1, y]]); E('netz', x + 1, y - 2, { name: o.netz || 'Netz', info: '3/N/PE 400/230 V', info2: o.netz2 || 'Hausanschluss' });
      return spd;
    };
    // Verteiler mit Sammelschiene und Endstromkreisen (senkrecht nach unten)
    const verteiler = function (xL, yBus, sp, kreise) {
      W('ac', [[xL, yBus], [xL + (kreise.length - 1) * sp, yBus]]);
      kreise.forEach(function (k, i) {
        const x = xL + i * sp; let y = yBus;
        W('ac', [[x, y], [x, y + 1]]); y += 1;
        k.schutz.forEach(function (sc, j) { if (j) { W('ac', [[x, y], [x, y + 1]]); y += 1; } E(sc[0], x, y, sc[1]); y += 3; });
        W(k.art || 'ac', [[x, y], [x, k.yLast || y + 6]], Object.assign({ fahne: true, vd: false }, k.kabel));
        const last = E(k.last[0], x, k.yLast || y + 6, k.last[1]);
        return last;
      });
    };
    return { V: V, E: E, W: W, O: O, kabel: kabel, einspeisung: einspeisung, verteiler: verteiler };
  }
  const PLANVORLAGEN = [
    ['garage', 'Hausanschluss mit Unterverteilung Garage'],
    ['wallbox', 'Wallbox mit Steuerbox nach § 14a'],
    ['wp', 'Wärmepumpe mit eigenem Zähler'],
    ['werkstatt', 'Werkstatt mit Maschinen'],
    ['leer', 'Leeres Blatt']
  ];
  function planVorlage(art, kopfAlt) {
    const b = bauer({ projekt: 'Projekt', bauteil: 'Verschaltungsplan' }), V = b.V, E = b.E, W = b.W, O = b.O, K = b.kabel;
    if (kopfAlt) V.kopf = JSON.parse(JSON.stringify(kopfAlt));
    const pas = function (x, y) { E('pas', x, y, { name: 'Haupterdungsschiene', info: 'Fundamenterder' }); E('erde', x + 5, y + 1); };
    const pe = function (p, k) { W('pe', p, k ? Object.assign({ fahne: true, vd: false }, k) : {}); };
    if (art === 'garage') {
      V.kopf.bauteil = 'Hausanschluss und Unterverteilung Garage';
      O('Wohnhaus – Zählerschrank', 42, 3, 39, 30); O('Garage', 5, 3, 33, 40);
      const spd = b.einspeisung(52, 10, { sls: 50 });
      W('ac', [[52, 10], [52, 20]]);
      // Abgang Garage
      W('ac', [[52, 14], [51, 14]]); E('ls', 51, 14, { r: 1, kenn: 'C', In: 32, pole: 3, name: 'UV Garage' });
      W('ac', [[48, 14], [33, 14]], Object.assign({ fahne: true, vd: false }, K('NYM-J', '5x10', 25)));
      E('verteiler', 25, 13, { name: 'UV Garage', info: '3/N/PE', kw: 22, phasen: 3 });
      W('ac', [[52, 20], [51, 20]]); E('abgang', 51, 20, { r: 1, name: 'Stromkreisverteiler Wohnung' });
      W('ac', [[29, 16], [29, 17]]); E('rcd', 29, 17, { In: 40, idn: 30, typ: 'A', pole: 4 }); W('ac', [[29, 20], [29, 22]]);
      b.verteiler(13, 22, 8, [
        { schutz: [['ls', { kenn: 'B', In: 16, pole: 3, name: 'Kraftsteckdose' }]], kabel: K('NYM-J', '5x2,5', 8), last: ['steckdose', { name: 'CEE 16 A', kw: 11, phasen: 3 }] },
        { schutz: [['ls', { kenn: 'B', In: 16, pole: 1, name: 'Steckdosen' }]], kabel: K('NYM-J', '3x2,5', 15), last: ['steckdose', { name: 'Steckdosen Garage', kw: 3.5, phasen: 1 }] },
        { schutz: [['ls', { kenn: 'B', In: 10, pole: 1, name: 'Licht' }]], kabel: K('NYM-J', '3x1,5', 15), last: ['leuchte', { name: 'Licht Garage', kw: 0.3, phasen: 1 }] }
      ]);
      pas(44, 38); pe([[45, 38], [45, 30], [spd.x, 30], [spd.x, spd.y]]); pe([[44, 39], [36, 39], [36, 16], [33, 16]], K('NYM-J', '1x10', 25));
    } else if (art === 'wallbox') {
      V.kopf.bauteil = 'Wallbox mit steuerbarer Verbrauchseinrichtung';
      O('Zählerschrank', 30, 3, 51, 32); O('Garage / Stellplatz', 5, 3, 21, 32);
      const spd = b.einspeisung(52, 10, { sls: 50 });
      W('ac', [[52, 10], [52, 22]]);
      W('ac', [[52, 14], [51, 14]]); E('rcd', 51, 14, { r: 1, In: 40, idn: 30, typ: 'A', pole: 4, info: 'DC-Fehlerstromerkennung in der Wallbox' });
      W('ac', [[48, 14], [47, 14]]); E('ls', 47, 14, { r: 1, kenn: 'B', In: 16, pole: 3, name: 'Wallbox' });
      W('ac', [[44, 14], [18, 14]], Object.assign({ fahne: true, vd: false }, K('NYM-J', '5x4', 25)));
      E('geraet', 10, 12, { w: 8, h: 4, name: 'Wallbox', kw: 11, phasen: 3, info: 'Typ 2, 16 A' });
      W('ac', [[52, 22], [51, 22]]); E('abgang', 51, 22, { r: 1, name: 'Stromkreisverteiler Wohnung' });
      E('geraet', 34, 22, { w: 7, h: 3, name: 'Steuerbox', info: '§ 14a EnWG' });
      W('steuer', [[34, 23], [14, 23], [14, 16]], Object.assign({ fahne: true, vd: false }, K('J-Y(St)Y', '2x2x0,8', 25)));
      W('daten', [[37, 22], [37, 19], [14, 19], [14, 16]], { typ: 'CAT 6', laenge: 25, fahne: false, vd: false });
      pas(44, 38); pe([[45, 38], [45, 30], [spd.x, 30], [spd.x, spd.y]]); pe([[44, 39], [12, 39], [12, 16]], K('NYM-J', '1x6', 25));
    } else if (art === 'wp') {
      V.kopf.bauteil = 'Wärmepumpe mit eigenem Zählpunkt (§ 14a Modul 2)';
      O('Zählerschrank', 30, 3, 51, 34); O('Technikraum / außen', 5, 3, 21, 34);
      const spd = b.einspeisung(52, 10, { sls: 63, zaehler: false });
      W('ac', [[52, 10], [52, 22]]);
      W('ac', [[52, 14], [51, 14]]); E('zaehler', 48, 13, { zart: 'bezug', name: 'Z1', info: 'Haushalt' }); W('ac', [[48, 14], [47, 14]]);
      E('abgang', 47, 14, { r: 1, name: 'Stromkreisverteiler Wohnung' });
      W('ac', [[52, 22], [51, 22]]); E('zaehler', 48, 21, { zart: 'bezug', name: 'Z2', info: 'Wärmepumpe' }); W('ac', [[48, 22], [47, 22]]);
      E('ls', 47, 22, { r: 1, kenn: 'C', In: 16, pole: 3, name: 'Wärmepumpe' });
      W('ac', [[44, 22], [18, 22]], Object.assign({ fahne: true, vd: false }, K('NYM-J', '5x2,5', 15)));
      E('geraet', 10, 20, { w: 8, h: 4, name: 'Wärmepumpe', kw: 6, phasen: 3, info: 'Verdichter, Heizstab' });
      E('geraet', 34, 27, { w: 7, h: 3, name: 'Steuerbox', info: '§ 14a EnWG' });
      W('steuer', [[34, 28], [14, 28], [14, 24]], Object.assign({ fahne: true, vd: false }, K('J-Y(St)Y', '2x2x0,8', 15)));
      pas(44, 40); pe([[45, 40], [45, 34], [spd.x, 34], [spd.x, spd.y]]); pe([[44, 41], [12, 41], [12, 24]], K('NYM-J', '1x6', 15));
    } else if (art === 'werkstatt') {
      V.kopf.bauteil = 'Unterverteilung Werkstatt';
      O('Hauptverteilung', 50, 3, 31, 12); O('Werkstatt', 5, 17, 76, 33);
      E('netz', 66, 6, { name: 'Hauptverteilung', info: '3/N/PE 400/230 V', info2: 'Abgang Werkstatt' });
      W('ac', [[66, 8], [64, 8]]); E('ls', 64, 8, { r: 1, kenn: 'C', In: 50, pole: 3, name: 'Werkstatt' });
      W('ac', [[61, 8], [44, 8], [44, 19]], Object.assign({ fahne: true, vd: false }, K('NYY-J', '5x16', 30, 'E')));
      E('verteiler', 40, 19, { name: 'UV Werkstatt', info: '3/N/PE', kw: 30, phasen: 3 });
      W('ac', [[44, 23], [44, 24]]); E('schalter', 44, 24, { In: 63, pole: 4, name: 'Hauptschalter' }); W('ac', [[44, 27], [44, 29]]);
      b.verteiler(12, 29, 8, [
        { schutz: [['mss', { In: 12, pole: 3, name: 'Kreissäge' }]], kabel: K('H07RN-F', '5x2,5', 8), last: ['motor', { name: 'Kreissäge', kw: 5.5, phasen: 3 }] },
        { schutz: [['mss', { In: 8, pole: 3, name: 'Kompressor' }]], kabel: K('H07RN-F', '5x1,5', 6), last: ['motor', { name: 'Kompressor', kw: 3, phasen: 3 }] },
        { schutz: [['rcd', { In: 40, idn: 30, typ: 'A', pole: 4 }], ['ls', { kenn: 'C', In: 32, pole: 3, name: 'CEE 32' }]], kabel: K('NYM-J', '5x6', 12), last: ['steckdose', { name: 'CEE 32 A', kw: 22, phasen: 3 }], yLast: 46 },
        { schutz: [['rcd', { In: 40, idn: 30, typ: 'A', pole: 4 }], ['ls', { kenn: 'B', In: 16, pole: 3, name: 'CEE 16' }]], kabel: K('NYM-J', '5x2,5', 12), last: ['steckdose', { name: 'CEE 16 A', kw: 11, phasen: 3 }], yLast: 46 },
        { schutz: [['rcd', { In: 25, idn: 30, typ: 'A', pole: 2 }], ['ls', { kenn: 'B', In: 16, pole: 1, name: 'Steckdosen' }]], kabel: K('NYM-J', '3x2,5', 20), last: ['steckdose', { name: 'Steckdosen', kw: 3.5, phasen: 1 }], yLast: 46 },
        { schutz: [['ls', { kenn: 'B', In: 10, pole: 1, name: 'Licht' }]], kabel: K('NYM-J', '3x1,5', 25), last: ['leuchte', { name: 'Hallenlicht', kw: 0.8, phasen: 1 }] }
      ]);
    }
    pruefe(V);
    return V;
  }

  // ---------- Blatt ----------
  function blattSvg(V, ctx) {
    const k = V.kopf, o = [];
    o.push('<rect x="0" y="0" width="' + BW + '" height="' + BH + '" fill="#fff"/>');
    o.push(RE(RX0, RY0, RX1 - RX0, RY1 - RY0, { w: 0.6, fill: 'none' }));
    if (ctx.raster) { let r = ''; for (let x = 5; x <= XMAX; x++) for (let y = 3; y <= YMAX - 6; y++) r += 'M' + x * G + ' ' + y * G + 'h0.01'; o.push('<path d="' + r + '" stroke="#C9CED6" stroke-width="0.6" stroke-linecap="round"/>'); }
    // Orte
    V.orte.forEach(function (q) {
      o.push('<g data-o="' + q.id + '">' + RE(q.x * G, q.y * G, q.w * G, q.h * G, { fill: 'none', w: 0.3, d: '3 1 0.5 1' }) + T((q.x + q.w / 2) * G, q.y * G + 4, q.name, { gr: 2.8, a: 'middle' }) + (ctx.edit ? RE(q.x * G - 1, q.y * G - 1, q.w * G + 2, 7, { fill: 'transparent', c: 'transparent' }) : '') + '</g>');
    });
    // Leitungen
    const knr = kabelNr(V);
    V.ltg.forEach(function (w) {
      const a = LEITUNG[w.art], pts = w.p.map(function (q) { return q[0] * G + ',' + q[1] * G; }).join(' ');
      o.push('<g data-w="' + w.id + '"><polyline points="' + pts + '" fill="none" stroke="' + a.c + '" stroke-width="' + a.w + '" stroke-linejoin="round"/>' + (ctx.edit ? '<polyline points="' + pts + '" fill="none" stroke="transparent" stroke-width="3"/>' : '') + fahne(w, knr[w.id]) + '</g>');
    });
    // Verbindungspunkte: Leitungsende auf anderer Leitung
    V.ltg.forEach(function (w, i) { [w.p[0], w.p[w.p.length - 1]].forEach(function (p) { if (V.el.some(function (e) { return amRand(e, p); })) return; const n = V.ltg.filter(function (w2, j) { return j !== i && dicht(w2.p).some(function (q) { return q[0] === p[0] && q[1] === p[1]; }); }).length; if (n) o.push(KR(p[0] * G, p[1] * G, 0.6, { fill: '#000' })); else if (ctx.edit) o.push(KR(p[0] * G, p[1] * G, 0.8, { c: '#E03131', w: 0.3 })); }); });
    // Bausteine
    V.el.forEach(function (e) { const b = box(e); o.push('<g data-id="' + e.id + '">' + symbol(e) + (ctx.edit ? RE(b[0] - 0.8, b[1] - 0.8, b[2] - b[0] + 1.6, b[3] - b[1] + 1.6, { fill: 'transparent', c: 'transparent' }) : '') + '</g>'); });
    // Schriftfeld (wie Montageplan)
    o.push(L(RX0, SF, RX1, SF, { w: 0.6 }));
    const sp = [RX0, 140, 255, 330, RX1];
    sp.slice(1, -1).forEach(function (x) { o.push(L(x, SF, x, RY1, { w: 0.4 })); });
    const kl = function (x, y, t) { o.push(T(x, y, t, { gr: 1.8, c: '#555' })); };
    kl(sp[0] + 2, SF + 4, 'Ersteller'); o.push(T(sp[0] + 2, SF + 11, k.firma || '—', { gr: 3.4, f: true }));
    kl(sp[1] + 2, SF + 4, 'Projekt / Kunde'); o.push(T(sp[1] + 2, SF + 10, k.projekt || '—', { gr: 3, f: true })); o.push(T(sp[1] + 2, SF + 16, k.kunde, { gr: 2.5 })); o.push(T(sp[1] + 2, SF + 21.5, k.anschrift, { gr: 2.3 }));
    kl(sp[2] + 2, SF + 4, 'Bauteil'); o.push(T(sp[2] + 2, SF + 11, k.bauteil || 'Verschaltungsplan', { gr: 2.8, f: true })); o.push(T(sp[2] + 2, SF + 18, 'Montageplan, einpolige Darstellung', { gr: 2.1 }));
    o.push(L(sp[3], SF + 11, RX1, SF + 11, { w: 0.2 })); o.push(L(sp[3], SF + 22, RX1, SF + 22, { w: 0.2 }));
    kl(sp[3] + 2, SF + 3.6, 'Zeichnungs-Nr.'); o.push(T(sp[3] + 30, SF + 8.4, k.zeichnung || '—', { gr: 2.8, f: true }));
    kl(sp[3] + 2, SF + 14.6, 'Kom.-Nr.'); o.push(T(sp[3] + 30, SF + 19.4, k.kom || '—', { gr: 2.6 }));
    kl(sp[3] + 2, SF + 25.6, 'Datum / Name'); o.push(T(sp[3] + 30, SF + 30.4, (k.datum || '') + (k.name ? ' · ' + k.name : ''), { gr: 2.4 }));
    o.push(T(RX1 - 2, RY1 - 1.6, 'A3 · DIN EN 61082', { gr: 1.7, a: 'end', c: '#555' }));
    return o.join('');
  }

  // ======================================================================
  //  Editor
  // ======================================================================
  const NS = 'http://www.w3.org/2000/svg';
  function symbolBild(v) {   // kleines Vorschaubild für die Palette
    if (v[0] === 'ort') return '<svg viewBox="0 0 40 30"><rect x="3" y="4" width="34" height="22" fill="none" stroke="#000" stroke-width="1.2" stroke-dasharray="5 2 1 2"/><text x="20" y="11" font-size="5" text-anchor="middle" font-family="' + SCHRIFT + '">Ort</text></svg>';
    if (v[0] === 'text') return '<svg viewBox="0 0 40 30"><text x="20" y="20" font-size="13" text-anchor="middle" font-family="' + SCHRIFT + '">Aa</text></svg>';
    const a = ART[v[0]], e = Object.assign({ id: 'vorschau', t: v[0], x: 0, y: 0, r: 0, name: '', info: '', info2: '' }, a.w ? { w: a.w, h: a.h } : {}, v[2] || {});
    const q = { v: 1, el: [e], ltg: [], orte: [] }; pruefe(q);
    const f = q.el[0]; if (f.t === 'geraet' || f.t === 'verteiler' || f.t === 'netz') { f.info = ''; f.info2 = ''; f.kw = 0; } if (a.w && f.t !== 'pvgen') f.info = '';
    const b = box(f), oben = f.t === 'zaehler' ? 5 : 1.5, unten = f.t === 'spddc' || f.t === 'spdac' || f.t === 'pas' ? 5 : 1.5;
    let x0 = b[0] - 1.5, y0 = b[1] - oben, w = b[2] - b[0] + 3, h = b[3] - b[1] + oben + unten;
    if (!a.w) { x0 = b[0] - 1.5; w = Math.max(w, 6); }
    const m = Math.max(w, h * 4 / 3); x0 -= (m - w) / 2; y0 -= (m * 0.75 - h) / 2;
    return '<svg viewBox="' + [x0, y0, m, m * 0.75].map(function (z) { return runde(z, 2); }).join(' ') + '">' + symbol(f).replace(/<text[^>]*>([^<]*)<\/text>/g, function (t, inhalt) { return /^(M|G|[13]~|=|~|kWh)$/.test(inhalt) || a.w && f.t !== 'zaehler' && f.t !== 'trafo' ? t : ''; }) + '</svg>';
  }

  function einbinden(ziel, api) {
    let V = api.hole();
    const mitAnlage = typeof api.anlage === 'function';
    const anlage = function () { return mitAnlage ? api.anlage() : null; };
    if (!V || !pruefe(V)) V = leer(api.kopf);
    const ED = { werkzeug: 'wahl', vorlage: null, sel: { el: [], ltg: [], orte: [] }, ansicht: null, linie: null, zeiger: null, ziehen: null, raster: true, art: 'ac', reiter: 'zeichnen', ablage: null, rahmen: null, aktiv: false };
    const undo = [], redo = [];
    ziel.innerHTML = '';
    ziel.classList.add('vp');
    const kn = function (t, f, k, titel) { const b = el('button', 'knopf' + (k ? ' ' + k : ''), t); b.type = 'button'; b.addEventListener('click', f); if (titel) { b.title = titel; b.setAttribute('aria-label', titel); } return b; };

    // ---------- Gerüst: Reiter, Ansichten ----------
    const griff = el('div', 'vp-griff');
    const gWerk = kn('▴ Werkzeuge', function () { VOLL.leiste = !VOLL.leiste; vollZeigen(); }, '', 'Werkzeugleiste ein- und ausklappen (W)');
    const gBau = kn('◂ Bausteine', function () { VOLL.palette = !VOLL.palette; vollZeigen(); }, '', 'Bausteine ein- und ausklappen (B)');
    const gLeitung = kn('Leitung', function () { werkzeug('leitung'); }, 'knopf-haupt', 'Leitung zeichnen'); gLeitung.classList.add('vp-griff-leitung');
    const gPlatz = el('span', 'vp-griff-platz');
    const gEigen = kn('Eigenschaften ▸', function () { VOLL.eigen = !VOLL.eigen; vollZeigen(); }, '', 'Eigenschaften ein- und ausklappen (E)');
    const gAus = kn('✕', function () { vollbild(false); }, '', 'Vollbild beenden (Esc)');
    griff.append(gWerk, gBau, gLeitung, gPlatz, gEigen, gAus);
    ziel.append(griff);
    const kopf = el('div', 'vp-kopf');
    const reiterNav = el('nav', 'vp-reiter'); reiterNav.setAttribute('role', 'tablist'); reiterNav.setAttribute('aria-label', 'Ansicht');
    const REITER = [['zeichnen', 'Zeichnen'], ['listen', 'Listen'], ['pruefung', 'Prüfung'], ['projekt', mitAnlage ? 'Anlage und Vorlagen' : 'Projekt und Vorlagen']];
    const reiterKnopf = {}, ansicht = {};
    REITER.forEach(function (r) {
      const b = el('button', '', r[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('data-reiter', r[0]);
      b.addEventListener('click', function () { reiter(r[0]); });
      reiterKnopf[r[0]] = b; reiterNav.append(b);
    });
    const zahlPr = el('span', 'zahl'); reiterKnopf.pruefung.append(zahlPr);
    const kurz = el('span', 'vp-kurz');
    kopf.append(reiterNav, kurz);
    const meld = el('p', 'vp-meldung'); meld.setAttribute('role', 'status'); meld.setAttribute('aria-live', 'polite');
    ziel.append(kopf, meld);
    REITER.forEach(function (r) { const s = el('section', 'vp-ansicht' + (r[0] === 'zeichnen' ? ' vp-zeichnen' : ' tafel-innen')); s.setAttribute('aria-label', r[1]); ansicht[r[0]] = s; ziel.append(s); });

    // ---------- Werkzeugleiste ----------
    const leiste = el('div', 'vp-leiste');
    const gruppe = function () { const g = el('div', 'vp-gruppe'); for (let i = 0; i < arguments.length; i++) g.append(arguments[i]); leiste.append(g); return g; };
    const bUndo = kn('↶', function () { rueck(undo, redo); }, '', 'Rückgängig (Strg+Z)');
    const bRedo = kn('↷', function () { rueck(redo, undo); }, '', 'Wiederholen (Strg+Y)');
    const bKopie = kn('Kopieren', kopieren, '', 'Kopieren (Strg+C)'), bEinf = kn('Einfügen', einfuegen, '', 'Einfügen (Strg+V)');
    const bDupl = kn('Duplizieren', function () { kopieren(); einfuegen(); }, '', 'Duplizieren (Strg+D)');
    const bDreh = kn('Drehen', drehen, '', 'Drehen (R)'), bLoesch = kn('Löschen', loeschen, 'gefahr', 'Löschen (Entf)');
    const bMinus = kn('−', function () { zoom(1.25); }, '', 'Verkleinern'), bPlus = kn('+', function () { zoom(0.8); }, '', 'Vergrößern');
    const bFit = kn('Einpassen', function () { ED.ansicht = null; zeichnen(); });
    const rasterL = el('label', 'vp-haken'); const raster = el('input'); raster.type = 'checkbox'; raster.checked = true; raster.addEventListener('change', function () { ED.raster = raster.checked; zeichnen(); }); rasterL.append(raster, document.createTextNode(' Raster'));
    const bFertig = kn('Leitung fertig', function () { linieFertig(); }, 'knopf-haupt'); bFertig.hidden = true;
    const bDruck = kn('Drucken / PDF (A3)', drucken);
    const bVoll = kn('Vollbild', function () { vollbild(!istVoll()); }, '', 'Vollbild (Esc beendet)'); bVoll.setAttribute('aria-pressed', 'false');
    const bStart = mitAnlage ? kn('Aus der Anlage erzeugen', function () { erzeugen(); }, 'knopf-haupt') : kn('Vorlagen', function () { reiter('projekt'); }, '', 'Vorlage laden');
    gruppe(bStart); gruppe(bUndo, bRedo); gruppe(bKopie, bEinf, bDupl, bDreh, bLoesch); gruppe(bMinus, bPlus, bFit, rasterL); gruppe(bFertig, bVoll, bDruck);
    [bVoll, bMinus, bPlus, bFit].forEach(function (b) { b.classList.add('vp-nur-normal'); });

    const arbeit = el('div', 'vp-arbeit');
    const palette = el('aside', 'vp-palette'); palette.setAttribute('aria-label', 'Werkzeuge und Bausteine');
    const blatt = el('div', 'vp-blatt');
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'vp-flaeche'); svg.setAttribute('role', 'application'); svg.setAttribute('aria-label', 'Zeichenblatt des Verschaltungsplans'); svg.setAttribute('tabindex', '0');
    const hinweis = el('div', 'vp-hinweis');
    const zoomKn = el('div', 'vp-zoomknoepfe'); zoomKn.setAttribute('role', 'group'); zoomKn.setAttribute('aria-label', 'Ansicht');
    zoomKn.append(kn('−', function () { zoom(1.25); }, '', 'Verkleinern'), kn('+', function () { zoom(0.8); }, '', 'Vergrößern'), kn('⤢', function () { ED.ansicht = null; zeichnen(); }, '', 'Einpassen'));
    blatt.append(svg, hinweis, zoomKn);
    const eigen = el('aside', 'vp-eigen'); eigen.setAttribute('aria-label', 'Eigenschaften');
    arbeit.append(palette, blatt, eigen);
    ansicht.zeichnen.append(leiste, arbeit);
    const druck = el('div', 'vp-druck'); document.body.append(druck);

    function melde(t) { meld.textContent = t; clearTimeout(melde.u); melde.u = setTimeout(function () { meld.textContent = ''; }, 6000); }
    function speichern() { api.setze(JSON.parse(JSON.stringify(V))); }
    function vorher() { undo.push(JSON.stringify(V)); if (undo.length > 100) undo.shift(); redo.length = 0; knoepfe(); }
    function rueck(a, b) { if (!a.length) return; b.push(JSON.stringify(V)); const q = JSON.parse(a.pop()); if (pruefe(q)) V = q; auswahlPruefen(); neu(); }
    function neu() { speichern(); zeichnen(); eigenschaften(); zaehlen(); knoepfe(); if (ED.reiter !== 'zeichnen') ansichtFuellen(); }
    const elVon = function (id) { return V.el.filter(function (e) { return e.id === id; })[0]; };
    const ltgVon = function (id) { return V.ltg.filter(function (e) { return e.id === id; })[0]; };
    const ortVonId = function (id) { return V.orte.filter(function (e) { return e.id === id; })[0]; };

    // ---------- Auswahl ----------
    function selLeer() { ED.sel = { el: [], ltg: [], orte: [] }; }
    function selAnzahl() { return ED.sel.el.length + ED.sel.ltg.length + ED.sel.orte.length; }
    function selNur(art, id) { selLeer(); ED.sel[art].push(id); }
    function selUm(art, id) { const l = ED.sel[art], i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id); }
    function istSel(art, id) { return ED.sel[art].indexOf(id) >= 0; }
    function auswahlPruefen() { ED.sel.el = ED.sel.el.filter(elVon); ED.sel.ltg = ED.sel.ltg.filter(ltgVon); ED.sel.orte = ED.sel.orte.filter(ortVonId); }
    function knoepfe() {
      bUndo.disabled = !undo.length; bRedo.disabled = !redo.length;
      const n = selAnzahl();
      bKopie.disabled = bDupl.disabled = !(ED.sel.el.length || ED.sel.orte.length || ED.sel.ltg.length);
      bLoesch.disabled = !n; bEinf.disabled = !ED.ablage;
      bDreh.disabled = !ED.sel.el.some(function (id) { const e = elVon(id); return e && ART[e.t].pins; });
    }

    // ---------- Reiter ----------
    function reiter(r) {
      ED.reiter = r;
      REITER.forEach(function (x) { reiterKnopf[x[0]].setAttribute('aria-selected', String(x[0] === r)); ansicht[x[0]].hidden = x[0] !== r; });
      if (r === 'zeichnen') setTimeout(zeichnen, 0); else ansichtFuellen();
    }
    function ansichtFuellen() { if (ED.reiter === 'listen') listenZeigen(); if (ED.reiter === 'pruefung') pruefungZeigen(); if (ED.reiter === 'projekt') projektZeigen(); }
    function zaehlen() {
      const pr = pruefen(V, anlage()), f = pr.filter(function (x) { return x.s === 'fehler'; }).length;
      zahlPr.textContent = String(pr.length); zahlPr.className = 'zahl ' + (f ? 'schlecht' : pr.length ? 'mittel' : 'gut');
      const kab = V.ltg.filter(function (w) { return !w.vd; }), m = kab.reduce(function (s, w) { return s + w.laenge; }, 0);
      kurz.textContent = V.el.length + ' Bausteine · ' + kab.length + ' Kabel · ' + zahl(m, 0) + ' m';
    }

    // ---------- Palette ----------
    const suche = el('input', 'vp-suche'); suche.type = 'search'; suche.placeholder = 'Baustein suchen …'; suche.setAttribute('aria-label', 'Baustein suchen');
    palette.append(suche);
    const kachel = function (bild, text, f) { const b = el('button', 'vp-kachel'); b.type = 'button'; const i = el('span', 'vp-bild'); i.innerHTML = bild; b.append(i, el('span', 'vp-name', text)); b.addEventListener('click', f); return b; };
    const katBox = function (name) { const k = el('div', 'vp-kat'); k.append(el('h4', '', name)); const g = el('div', 'vp-kacheln'); k.append(g); palette.append(k); return g; };
    const gW = katBox('Werkzeug');
    const kW = kachel('<svg viewBox="0 0 40 30"><path d="M12 4 L12 24 L17 19 L21 27 L24 26 L20 18 L27 18 Z" fill="#000"/></svg>', 'Auswählen', function () { werkzeug('wahl'); }); kW.setAttribute('data-wz', 'wahl'); gW.append(kW);
    const kR = kachel('<svg viewBox="0 0 40 30"><rect x="6" y="5" width="28" height="20" fill="rgba(217,84,44,.12)" stroke="#D9542C" stroke-width="1.2" stroke-dasharray="3 2"/></svg>', 'Mehrfach (Rahmen)', function () { werkzeug('rahmen'); }); kR.setAttribute('data-wz', 'rahmen'); gW.append(kR);
    const gL = katBox('Leitung zeichnen');
    Object.keys(LEITUNG).forEach(function (a) {
      const c = LEITUNG[a].c, b = kachel('<svg viewBox="0 0 40 30"><path d="M4 22 H18 V8 H36" fill="none" stroke="' + c + '" stroke-width="2.2"/><circle cx="4" cy="22" r="2" fill="' + c + '"/><circle cx="36" cy="8" r="2" fill="' + c + '"/></svg>', LEITUNG[a].n, function () { ED.art = a; werkzeug('leitung'); });
      b.setAttribute('data-art', a); gL.append(b);
    });
    const kats = {};
    VORLAGEN.forEach(function (v, i) {
      const k = v[0] === 'ort' || v[0] === 'text' ? 'Beschriftung und Orte' : ART[v[0]].kat;
      if (!kats[k]) kats[k] = katBox(k);
      const b = kachel(symbolBild(v), v[1], function () { werkzeug('setzen', i); }); b.setAttribute('data-i', String(i)); b.setAttribute('data-suche', (v[1] + ' ' + (v[0] === 'ort' ? 'Ort Rahmen' : ART[v[0]].n) + ' ' + k).toLowerCase());
      kats[k].append(b);
    });
    suche.addEventListener('input', function () {
      const q = suche.value.trim().toLowerCase();
      palette.querySelectorAll('.vp-kachel[data-i]').forEach(function (b) { b.hidden = !!q && b.getAttribute('data-suche').indexOf(q) < 0; });
      palette.querySelectorAll('.vp-kat').forEach(function (k) { const alle = k.querySelectorAll('.vp-kachel'); k.hidden = !!q && alle.length > 0 && Array.prototype.every.call(alle, function (b) { return b.hidden || !b.hasAttribute('data-i'); }); });
    });

    function werkzeug(w, i) {
      if (ED.linie && w !== 'leitung') ED.linie = null;
      ED.werkzeug = w; ED.vorlage = i === undefined ? null : i;
      palette.querySelectorAll('.vp-kachel').forEach(function (b) { b.setAttribute('aria-pressed', String((w === 'setzen' && b.getAttribute('data-i') === String(i)) || (w === 'leitung' && b.getAttribute('data-art') === ED.art) || b.getAttribute('data-wz') === w)); });
      bFertig.hidden = w !== 'leitung'; if (gLeitung) gLeitung.setAttribute('aria-pressed', String(w === 'leitung'));
      svg.setAttribute('data-werkzeug', w);
      zeichnen();
    }

    // ---------- Ansicht ----------
    function ansichtEinpassen() {
      ED.ansicht = { x: RX0 - 3, y: RY0 - 3, w: RX1 - RX0 + 6, h: RY1 - RY0 + 6 };
      const r = svg.getBoundingClientRect();
      if (r.width && r.width < 700 && V.el.length) {
        let x1 = 0, y1 = 0; V.el.forEach(function (e) { const b = box(e); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }); V.orte.forEach(function (o) { x1 = Math.max(x1, (o.x + o.w) * G); y1 = Math.max(y1, (o.y + o.h) * G); });
        const f = r.height / r.width, w = Math.max(80, x1 + 6 - RX0 + 3), h = Math.max(60, y1 + 6 - RY0 + 3);
        const aw = Math.max(w, h / f), ah = Math.max(h, w * f);
        ED.ansicht = { x: RX0 - 3 + w / 2 - aw / 2, y: RY0 - 3 + h / 2 - ah / 2, w: aw, h: ah };
      }
    }
    function viewBoxSetzen() { const a = ED.ansicht; svg.setAttribute('viewBox', [a.x, a.y, a.w, a.h].map(function (v) { return runde(v, 2); }).join(' ')); }
    function zoom(f, um) {
      const a = ED.ansicht; if (!a) return;
      const w = Math.max(40, Math.min(480, a.w * f)), k = w / a.w, mx = um ? um.x : a.x + a.w / 2, my = um ? um.y : a.y + a.h / 2;
      a.x = mx - (mx - a.x) * k; a.y = my - (my - a.y) * k; a.w = w; a.h *= k; zeichnen();
    }
    const P = function (q) { return q[0] * G + ',' + q[1] * G; };
    const ecke = function (a, b) { return a[0] === b[0] || a[1] === b[1] ? [b] : [[a[0], b[1]], b]; };
    function zeichnen() {
      if (ED.reiter !== 'zeichnen') return;
      const r = svg.getBoundingClientRect(); if (!r.width) return;
      if (!ED.ansicht) ansichtEinpassen();
      const a = ED.ansicht, h = a.w * r.height / r.width; a.y += (a.h - h) / 2; a.h = h;
      viewBoxSetzen();
      let s = blattSvg(V, { edit: true, raster: ED.raster });
      const hell = 'stroke="#D9542C"';
      ED.sel.orte.forEach(function (id) { const o = ortVonId(id); if (!o) return; s += '<rect x="' + o.x * G + '" y="' + o.y * G + '" width="' + o.w * G + '" height="' + o.h * G + '" fill="rgba(217,84,44,.04)" ' + hell + ' stroke-width="0.5" pointer-events="none"/>'; if (selAnzahl() === 1) s += '<rect data-h="o:' + id + ':gr" x="' + ((o.x + o.w) * G - 1.8) + '" y="' + ((o.y + o.h) * G - 1.8) + '" width="3.6" height="3.6" fill="#D9542C" class="vp-griff-gr"/>'; });
      ED.sel.ltg.forEach(function (id) {
        const w = ltgVon(id); if (!w) return;
        s += '<polyline points="' + w.p.map(P).join(' ') + '" fill="none" ' + hell + ' stroke-width="1.4" stroke-opacity=".4" stroke-linejoin="round" pointer-events="none"/>';
        if (selAnzahl() === 1) {
          for (let i = 0; i + 1 < w.p.length; i++) { const m = [(w.p[i][0] + w.p[i + 1][0]) / 2 * G, (w.p[i][1] + w.p[i + 1][1]) / 2 * G], waag = w.p[i][1] === w.p[i + 1][1]; s += '<rect data-h="l:' + id + ':seg:' + i + '" x="' + (m[0] - 1.3) + '" y="' + (m[1] - 1.3) + '" width="2.6" height="2.6" fill="#fff" ' + hell + ' stroke-width="0.4" class="' + (waag ? 'vp-griff-ns' : 'vp-griff-ow') + '"/>'; }
          [0, w.p.length - 1].forEach(function (k) { s += '<circle data-h="l:' + id + ':end:' + k + '" cx="' + w.p[k][0] * G + '" cy="' + w.p[k][1] * G + '" r="1.5" fill="#D9542C" class="vp-griff"/>'; });
        }
      });
      ED.sel.el.forEach(function (id) {
        const e = elVon(id); if (!e) return; const b = box(e);
        s += '<rect x="' + (b[0] - 1.4) + '" y="' + (b[1] - 1.4) + '" width="' + (b[2] - b[0] + 2.8) + '" height="' + (b[3] - b[1] + 2.8) + '" fill="rgba(217,84,44,.06)" ' + hell + ' stroke-width="0.4" stroke-dasharray="1.2 0.8" pointer-events="none"/>';
        if (selAnzahl() === 1 && ART[e.t].w && e.t !== 'pvgen') s += '<rect data-h="e:' + id + ':gr" x="' + ((e.x + e.w) * G - 1.8) + '" y="' + ((e.y + e.h) * G - 1.8) + '" width="3.6" height="3.6" fill="#D9542C" class="vp-griff-gr"/>';
      });
      if (ED.rahmen) { const q = ED.rahmen, x = Math.min(q.a.x, q.b.x), y = Math.min(q.a.y, q.b.y); s += '<rect x="' + x + '" y="' + y + '" width="' + Math.abs(q.a.x - q.b.x) + '" height="' + Math.abs(q.a.y - q.b.y) + '" fill="rgba(217,84,44,.08)" ' + hell + ' stroke-width="0.4" stroke-dasharray="1.5 1" pointer-events="none"/>'; }
      if (ED.linie) { const pts = ED.linie.concat(ED.zeiger ? ecke(ED.linie[ED.linie.length - 1], ED.zeiger) : []); s += '<polyline points="' + pts.map(P).join(' ') + '" fill="none" stroke="' + LEITUNG[ED.art].c + '" stroke-width="0.6" stroke-dasharray="1.2 0.8" pointer-events="none"/>'; }
      if (ED.zeiger && (ED.werkzeug === 'leitung' || ED.werkzeug === 'setzen')) {
        s += KR(ED.zeiger[0] * G, ED.zeiger[1] * G, 1.1, { c: '#D9542C', w: 0.35 }).replace('/>', ' pointer-events="none"/>');
        if (ED.werkzeug === 'setzen' && VORLAGEN[ED.vorlage][0] !== 'ort') { const v = VORLAGEN[ED.vorlage], q = { v: 1, el: [Object.assign({ id: 'geist', t: v[0], x: ED.zeiger[0], y: ED.zeiger[1], r: 0, name: '', info: '', info2: '' }, ART[v[0]].w ? { w: ART[v[0]].w, h: ART[v[0]].h } : {}, v[2] || {})], ltg: [], orte: [] }; if (pruefe(q)) s += '<g opacity=".45" pointer-events="none">' + symbol(q.el[0]) + '</g>'; }
      }
      svg.innerHTML = s;
      hinweis.textContent = ED.werkzeug === 'leitung' ? (ED.linie ? LEITUNG[ED.art].n + ': weitere Punkte antippen. Auf einem Baustein oder einer Leitung endet sie, sonst Doppelklick, derselbe Punkt oder „Leitung fertig“. Esc bricht ab.' : LEITUNG[ED.art].n + ': Startpunkt antippen – am Rand eines Bausteins, an einem Anschluss oder auf einer Leitung (Abzweig).')
        : ED.werkzeug === 'setzen' ? VORLAGEN[ED.vorlage][1] + ': Stelle im Plan antippen. Auf einer Leitung trennt ein Schutzgerät sie auf.'
        : ED.werkzeug === 'rahmen' ? 'Rahmen um Bausteine und Leitungen ziehen, um mehrere auszuwählen.'
        : selAnzahl() > 1 ? selAnzahl() + ' ausgewählt – gemeinsam ziehen, Pfeiltasten, Strg+C/V, Entf.'
        : ED.sel.ltg.length ? 'Leitung: Quadrate ziehen verschiebt einen Abschnitt, Punkte ziehen verschiebt ein Ende.'
        : 'Antippen wählt aus, Umschalt+Antippen oder Rahmen wählt mehrere. Leere Fläche ziehen verschiebt die Ansicht, Mausrad zoomt.';
    }

    // ---------- Zeiger ----------
    function punkt(ev) { const m = svg.getScreenCTM(); if (!m) return { x: 0, y: 0 }; const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; const q = p.matrixTransform(m.inverse()); return { x: q.x, y: q.y }; }
    const fang = function (p) { return [Math.max(0, Math.min(XMAX, Math.round(p.x / G))), Math.max(0, Math.min(YMAX, Math.round(p.y / G)))]; };
    function amEnde(p) { return V.el.some(function (e) { return amRand(e, p); }) || V.ltg.some(function (w) { return aufWeg(w, p); }); }
    function auftrennen(e) {
      const a = ART[e.t]; if (!a.serie) return;
      const ps = pins(e);
      a.serie.forEach(function (pp) {
        const p1 = ps[pp[0]], p2 = ps[pp[1]];
        V.ltg.slice().forEach(function (w) {
          const d = dicht(w.p), i1 = d.findIndex(function (q) { return q[0] === p1[0] && q[1] === p1[1]; }), i2 = d.findIndex(function (q) { return q[0] === p2[0] && q[1] === p2[1]; });
          if (i1 < 0 || i2 < 0) return;
          const lo = Math.min(i1, i2), hi = Math.max(i1, i2), t1 = vereinfachen(d.slice(0, lo + 1)), t2 = vereinfachen(d.slice(hi));
          const idx = V.ltg.indexOf(w); V.ltg.splice(idx, 1);
          if (t1.length >= 2) V.ltg.push(Object.assign({}, w, { id: neueId('l'), p: t1 }));
          if (t2.length >= 2) V.ltg.push(Object.assign({}, w, { id: neueId('l'), p: t2, fahne: false }));
        });
      });
    }
    function neuesElement(i, g) {
      const v = VORLAGEN[i];
      if (v[0] === 'ort') { const o = { id: neueId('o'), x: Math.min(g[0], XMAX - 14), y: Math.min(g[1], YMAX - 10), w: 14, h: 10, name: 'Ort' }; V.orte.push(o); return { ort: o }; }
      const a = ART[v[0]], e = { id: neueId('e'), t: v[0], x: g[0], y: g[1], r: 0, name: '', info: '', info2: '' };
      if (a.w) { e.w = a.w; e.h = a.h; e.x = Math.min(e.x, XMAX - e.w); e.y = Math.min(e.y, YMAX - e.h); }
      Object.assign(e, v[2] || {});
      if (a.serie) {
        const w = V.ltg.filter(function (l) { return aufWeg(l, g); })[0];
        if (w) { const d = dicht(w.p), j = d.findIndex(function (q) { return q[0] === g[0] && q[1] === g[1]; }), n = d[j + 1] || d[j - 1]; if (n && n[1] === g[1]) { e.r = 1; if (!V.ltg.some(function (l) { return aufWeg(l, [g[0] - 3, g[1]]); }) && V.ltg.some(function (l) { return aufWeg(l, [g[0] + 3, g[1]]); })) e.r = 3; } }
      }
      const q = { v: 1, el: [e], ltg: [], orte: [] }; pruefe(q);
      V.el.push(q.el[0]); return { e: q.el[0] };
    }
    // Was ist beim Ziehen alles dabei? Ausgewählte Bausteine, Orte, Leitungen; Leitungen zwischen bewegten Bausteinen ganz, sonst nur das angeschlossene Ende
    function ziehenStart(g) {
      const els = ED.sel.el.map(elVon).filter(function (e) { return e; }), ors = ED.sel.orte.map(ortVonId).filter(function (o) { return o; });
      const anEl = function (p) { return els.some(function (e) { return amRand(e, p); }); };
      const ltg = V.ltg.map(function (w) {
        const a = anEl(w.p[0]), b = anEl(w.p[w.p.length - 1]), voll = istSel('ltg', w.id) || a && b;
        return voll || a || b ? { w: w, orig: w.p.map(function (q) { return q.slice(); }), voll: voll, enden: voll ? [] : (a ? [0] : []).concat(b ? [w.p.length - 1] : []) } : null;
      }).filter(function (x) { return x; });
      let x0 = XMAX, y0 = YMAX, x1 = 0, y1 = 0;
      const um = function (a, b, c, d) { x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); };
      els.forEach(function (e) { if (ART[e.t].w) um(e.x, e.y, e.x + e.w, e.y + e.h); else pins(e).concat([[e.x, e.y]]).forEach(function (p) { um(p[0], p[1], p[0], p[1]); }); });
      ors.forEach(function (o) { um(o.x, o.y, o.x + o.w, o.y + o.h); });
      ltg.forEach(function (z) { if (z.voll) z.orig.forEach(function (p) { um(p[0], p[1], p[0], p[1]); }); });
      return { art: 'auswahl', start: g, els: els.map(function (e) { return { e: e, x: e.x, y: e.y }; }), ors: ors.map(function (o) { return { o: o, x: o.x, y: o.y }; }), ltg: ltg, grenze: [x0, y0, x1, y1], snap: JSON.stringify(V) };
    }
    function endeVerschieben(orig, k, ziel_, festWaag) {
      const p0 = orig.map(function (q) { return q.slice(); }); p0[k] = ziel_.slice();
      const nb = k === 0 ? 1 : p0.length - 2;
      if (p0[nb] && p0[nb][0] !== p0[k][0] && p0[nb][1] !== p0[k][1]) {
        const waag = festWaag !== undefined ? festWaag : orig[nb][1] === orig[k][1];
        const c = waag ? [p0[k][0], p0[nb][1]] : [p0[nb][0], p0[k][1]];
        if (k === 0) p0.splice(1, 0, c); else p0.splice(p0.length - 1, 0, c);
      }
      return vereinfachen(p0);
    }
    let pan = null, kneif = null;
    const finger = {};
    const abstand = function () { const f = Object.keys(finger).map(function (k) { return finger[k]; }); return f.length === 2 ? Math.hypot(f[0][0] - f[1][0], f[0][1] - f[1][1]) : 0; };
    svg.addEventListener('pointerdown', function (ev) {
      ED.aktiv = true;
      if (ev.pointerType === 'touch') { finger[ev.pointerId] = [ev.clientX, ev.clientY]; if (Object.keys(finger).length === 2) { kneif = { d: abstand(), w: ED.ansicht.w }; pan = null; if (ED.ziehen) { const z = ED.ziehen; ED.ziehen = null; if (z.bewegt) { V = JSON.parse(z.snap); pruefe(V); } } ED.rahmen = null; zeichnen(); return; } }
      if (ev.button > 0) return;
      const p = punkt(ev), g = fang(p);
      const tH = ev.target.getAttribute && ev.target.getAttribute('data-h');
      const tE = ev.target.closest('[data-id]'), tW = ev.target.closest('[data-w]'), tO = ev.target.closest('[data-o]');
      const mehr = ev.shiftKey || ev.ctrlKey || ev.metaKey;
      if (ED.werkzeug === 'setzen') {
        vorher(); const n = neuesElement(ED.vorlage, g);
        if (n.e) { auftrennen(n.e); selNur('el', n.e.id); } else selNur('orte', n.ort.id);
        werkzeug('wahl'); neu(); return;
      }
      if (ED.werkzeug === 'leitung') {
        ev.preventDefault();
        if (!ED.linie) { ED.linie = [g]; ED.zeiger = g; zeichnen(); return; }
        const l = ED.linie[ED.linie.length - 1];
        if (l[0] === g[0] && l[1] === g[1]) { linieFertig(); return; }
        ED.linie = ED.linie.concat(ecke(l, g));
        if (amEnde(g)) { linieFertig(); return; }
        zeichnen(); return;
      }
      try { svg.setPointerCapture(ev.pointerId); } catch (f) { /* ohne Zeigerbindung */ }
      if (tH) {
        const t = tH.split(':');
        if (t[0] === 'l') { const w = ltgVon(t[1]); ED.ziehen = { art: t[2], w: w, i: Number(t[3]), start: g, orig: w.p.map(function (q) { return q.slice(); }), snap: JSON.stringify(V) }; }
        else { const o = t[0] === 'o' ? ortVonId(t[1]) : elVon(t[1]); ED.ziehen = { art: 'groesse', o: o, start: g, w: o.w, h: o.h, maxW: t[0] === 'o' ? XMAX : 30, maxH: t[0] === 'o' ? YMAX : 20, minH: t[0] === 'o' ? 2 : 1, snap: JSON.stringify(V) }; }
        return;
      }
      if (ED.werkzeug === 'rahmen' || (mehr && !tE && !tW && !tO)) { if (!mehr) selLeer(); ED.rahmen = { a: p, b: p, dazu: mehr }; zeichnen(); return; }
      if (tE) {
        const id = tE.getAttribute('data-id');
        if (mehr) { selUm('el', id); eigenschaften(); knoepfe(); zeichnen(); if (!istSel('el', id)) return; }
        else if (!istSel('el', id)) selNur('el', id);
        ED.ziehen = ziehenStart(g); eigenschaften(); knoepfe(); zeichnen(); return;
      }
      if (tW) {
        const id = tW.getAttribute('data-w'), w = ltgVon(id);
        if (mehr) { selUm('ltg', id); eigenschaften(); knoepfe(); zeichnen(); return; }
        if (!istSel('ltg', id) || selAnzahl() > 1) selNur('ltg', id);
        // nächstgelegener Abschnitt wird verschoben
        let best = 0, bd = Infinity;
        for (let i = 0; i + 1 < w.p.length; i++) { const a = w.p[i], b = w.p[i + 1], x = Math.max(Math.min(a[0], b[0]) * G, Math.min(p.x, Math.max(a[0], b[0]) * G)), y = Math.max(Math.min(a[1], b[1]) * G, Math.min(p.y, Math.max(a[1], b[1]) * G)), d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } }
        ED.ziehen = { art: 'seg', w: w, i: best, start: g, orig: w.p.map(function (q) { return q.slice(); }), snap: JSON.stringify(V) };
        eigenschaften(); knoepfe(); zeichnen(); return;
      }
      if (tO) {
        const id = tO.getAttribute('data-o');
        if (mehr) selUm('orte', id); else if (!istSel('orte', id)) selNur('orte', id);
        ED.ziehen = ziehenStart(g); eigenschaften(); knoepfe(); zeichnen(); return;
      }
      if (selAnzahl()) { selLeer(); eigenschaften(); knoepfe(); zeichnen(); }
      pan = { x: ev.clientX, y: ev.clientY, a: Object.assign({}, ED.ansicht) };
    });
    svg.addEventListener('pointermove', function (ev) {
      if (finger[ev.pointerId]) finger[ev.pointerId] = [ev.clientX, ev.clientY];
      if (kneif) { const d = abstand(); if (d > 10 && kneif.d > 10) zoom(Math.max(40, Math.min(480, kneif.w * kneif.d / d)) / ED.ansicht.w); return; }
      const p = punkt(ev), g = fang(p);
      if (pan) { const r = svg.getBoundingClientRect(), f = ED.ansicht.w / r.width; ED.ansicht.x = pan.a.x - (ev.clientX - pan.x) * f; ED.ansicht.y = pan.a.y - (ev.clientY - pan.y) * f; viewBoxSetzen(); return; }
      if (ED.rahmen) { ED.rahmen.b = p; zeichnen(); return; }
      const z = ED.ziehen;
      if (z) {
        let dx = g[0] - z.start[0], dy = g[1] - z.start[1];
        if (!dx && !dy && !z.bewegt) return; z.bewegt = true;
        if (z.art === 'groesse') { z.o.w = Math.max(2, Math.min(z.maxW, z.w + dx)); z.o.h = Math.max(z.minH, Math.min(z.maxH, z.h + dy)); }
        else if (z.art === 'auswahl') {
          dx = Math.max(-z.grenze[0], Math.min(XMAX - z.grenze[2], dx)); dy = Math.max(-z.grenze[1], Math.min(YMAX - z.grenze[3], dy));
          z.els.forEach(function (q) { q.e.x = q.x + dx; q.e.y = q.y + dy; });
          z.ors.forEach(function (q) { q.o.x = q.x + dx; q.o.y = q.y + dy; });
          z.ltg.forEach(function (q) {
            if (q.voll) { q.w.p = q.orig.map(function (a) { return [a[0] + dx, a[1] + dy]; }); return; }
            let pts = q.orig;
            q.enden.forEach(function (k) { const kk = k === 0 ? 0 : pts.length - 1; pts = endeVerschieben(pts, kk, [q.orig[k][0] + dx, q.orig[k][1] + dy]); });
            q.w.p = pts;
          });
        } else if (z.art === 'end') {
          const k = z.i === 0 ? 0 : z.orig.length - 1, neuP = endeVerschieben(z.orig, k, g);
          if (neuP.length >= 2) z.w.p = neuP;
        } else if (z.art === 'seg') {
          const o = z.orig, i = z.i, waag = o[i][1] === o[i + 1][1];
          if (waag) dx = 0; else dy = 0;
          const pts = o.map(function (q) { return q.slice(); });
          let a = i, b = i + 1;
          if (a === 0) { pts.unshift(o[0].slice()); a++; b++; }
          if (b === pts.length - 1) pts.push(o[o.length - 1].slice());
          pts[a] = [Math.max(0, Math.min(XMAX, pts[a][0] + dx)), Math.max(0, Math.min(YMAX, pts[a][1] + dy))];
          pts[b] = [Math.max(0, Math.min(XMAX, pts[b][0] + dx)), Math.max(0, Math.min(YMAX, pts[b][1] + dy))];
          const v = vereinfachen(pts); if (v.length >= 2) z.w.p = v;
        }
        zeichnen(); return;
      }
      if (ED.werkzeug !== 'wahl' && ED.werkzeug !== 'rahmen' && (!ED.zeiger || ED.zeiger[0] !== g[0] || ED.zeiger[1] !== g[1])) { ED.zeiger = g; zeichnen(); }
    });
    const ende = function (ev) {
      if (ev && finger[ev.pointerId]) { delete finger[ev.pointerId]; if (kneif) { if (Object.keys(finger).length < 2) kneif = null; return; } }
      if (pan) { pan = null; return; }
      if (ED.rahmen) {
        const q = ED.rahmen; ED.rahmen = null;
        const x0 = Math.min(q.a.x, q.b.x), y0 = Math.min(q.a.y, q.b.y), x1 = Math.max(q.a.x, q.b.x), y1 = Math.max(q.a.y, q.b.y);
        const drin = function (b) { return b[0] >= x0 && b[1] >= y0 && b[2] <= x1 && b[3] <= y1; };
        if (x1 - x0 > 1 || y1 - y0 > 1) {
          V.el.forEach(function (e) { if (drin(box(e)) && !istSel('el', e.id)) ED.sel.el.push(e.id); });
          V.ltg.forEach(function (w) { if (w.p.every(function (p) { return drin([p[0] * G, p[1] * G, p[0] * G, p[1] * G]); }) && !istSel('ltg', w.id)) ED.sel.ltg.push(w.id); });
          V.orte.forEach(function (o) { if (drin([o.x * G, o.y * G, (o.x + o.w) * G, (o.y + o.h) * G]) && !istSel('orte', o.id)) ED.sel.orte.push(o.id); });
        }
        if (ED.werkzeug === 'rahmen') werkzeug('wahl');
        eigenschaften(); knoepfe(); zeichnen(); return;
      }
      const z = ED.ziehen; ED.ziehen = null;
      if (z && z.bewegt) {
        undo.push(z.snap); if (undo.length > 100) undo.shift(); redo.length = 0;
        V.ltg = V.ltg.filter(function (w) { return w.p.length >= 2 && !(w.p.length === 2 && w.p[0][0] === w.p[1][0] && w.p[0][1] === w.p[1][1]); });
        if (z.art === 'auswahl' && z.els.length === 1) auftrennen(z.els[0].e);
        auswahlPruefen(); neu();
      }
    };
    svg.addEventListener('pointerup', ende); svg.addEventListener('pointercancel', ende);
    svg.addEventListener('pointerleave', function () { if (ED.zeiger && !ED.linie) { ED.zeiger = null; zeichnen(); } });
    svg.addEventListener('wheel', function (ev) { ev.preventDefault(); zoom(ev.deltaY > 0 ? 1.15 : 0.87, punkt(ev)); }, { passive: false });
    svg.addEventListener('dblclick', function (ev) {
      if (ED.werkzeug === 'leitung') { linieFertig(); return; }
      if (selAnzahl() === 1) { const f = eigen.querySelector('input[type="text"], select'); if (f) { f.focus(); if (f.select) f.select(); } }
      void ev;
    });
    function linieFertig() {
      if (ED.linie && ED.linie.length >= 2) {
        const p = vereinfachen(ED.linie);
        if (p.length >= 2) {
          vorher();
          const A = ED.art, w = { id: neueId('l'), p: p, art: A, typ: A === 'daten' ? 'CAT 6' : A === 'dc' ? 'H1Z2Z2-K' : A === 'ac' || A === 'pe' ? 'NYM-J' : A === 'steuer' ? 'J-Y(St)Y' : '', aufbau: A === 'dc' ? '1x6' : A === 'pe' ? '1x6' : A === 'ac' ? '5x2,5' : A === 'steuer' ? '2x2x0,8' : '', q: A === 'dc' || A === 'pe' ? 6 : A === 'ac' ? 2.5 : 0, laenge: 0, verl: 'C', fahne: true, vd: false };
          V.ltg.push(w); selNur('ltg', w.id);
        }
      }
      ED.linie = null; neu();
    }

    // ---------- Tastatur ----------
    document.addEventListener('pointerdown', function (ev) { if (!ziel.contains(ev.target)) ED.aktiv = false; else if (palette.contains(ev.target) || blatt.contains(ev.target) || leiste.contains(ev.target)) ED.aktiv = true; }, true);
    document.addEventListener('keydown', function (ev) {
      if (!(ED.aktiv || istVoll()) || ED.reiter !== 'zeichnen' || document.querySelector('.nachfrage')) return;
      const t = ev.target && ev.target.tagName; if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
      const strg = ev.ctrlKey || ev.metaKey, k = ev.key;
      if (strg && (k === 'z' || k === 'Z')) { ev.preventDefault(); if (ev.shiftKey) rueck(redo, undo); else rueck(undo, redo); return; }
      if (strg && (k === 'y' || k === 'Y')) { ev.preventDefault(); rueck(redo, undo); return; }
      if (strg && (k === 'c' || k === 'C')) { if (selAnzahl()) { ev.preventDefault(); kopieren(); } return; }
      if (strg && (k === 'v' || k === 'V')) { if (ED.ablage) { ev.preventDefault(); einfuegen(); } return; }
      if (strg && (k === 'd' || k === 'D')) { ev.preventDefault(); if (selAnzahl()) { kopieren(); einfuegen(); } return; }
      if (strg && (k === 'a' || k === 'A')) { ev.preventDefault(); ED.sel = { el: V.el.map(function (e) { return e.id; }), ltg: V.ltg.map(function (w) { return w.id; }), orte: V.orte.map(function (o) { return o.id; }) }; eigenschaften(); knoepfe(); zeichnen(); return; }
      if (k === 'Escape') { if (ED.linie) { ED.linie = null; zeichnen(); } else if (ED.werkzeug !== 'wahl') werkzeug('wahl'); else { selLeer(); eigenschaften(); knoepfe(); zeichnen(); } return; }
      if (k === 'Enter' && ED.linie) { ev.preventDefault(); linieFertig(); return; }
      if (strg) return;
      if (k === 'Delete' || k === 'Backspace') { if (selAnzahl()) { ev.preventDefault(); loeschen(); } return; }
      if (k === 'r' || k === 'R') { drehen(); return; }
      const pf = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (pf && selAnzahl()) {
        ev.preventDefault();
        const f = ev.shiftKey ? 5 : 1, z = ziehenStart([0, 0]);
        let dx = pf[0] * f, dy = pf[1] * f;
        dx = Math.max(-z.grenze[0], Math.min(XMAX - z.grenze[2], dx)); dy = Math.max(-z.grenze[1], Math.min(YMAX - z.grenze[3], dy));
        if (!dx && !dy) return;
        vorher();
        z.els.forEach(function (q) { q.e.x += dx; q.e.y += dy; }); z.ors.forEach(function (q) { q.o.x += dx; q.o.y += dy; });
        z.ltg.forEach(function (q) { if (q.voll) { q.w.p = q.orig.map(function (a) { return [a[0] + dx, a[1] + dy]; }); return; } let pts = q.orig; q.enden.forEach(function (kk) { pts = endeVerschieben(pts, kk === 0 ? 0 : pts.length - 1, [q.orig[kk][0] + dx, q.orig[kk][1] + dy]); }); q.w.p = pts; });
        neu();
      }
    });

    // ---------- Bearbeiten ----------
    function loeschen() {
      if (!selAnzahl()) return;
      vorher();
      V.el = V.el.filter(function (e) { return !istSel('el', e.id); });
      V.ltg = V.ltg.filter(function (e) { return !istSel('ltg', e.id); });
      V.orte = V.orte.filter(function (e) { return !istSel('orte', e.id); });
      selLeer(); neu();
    }
    function drehen() {
      const els = ED.sel.el.map(elVon).filter(function (e) { return e && ART[e.t].pins; });
      if (!els.length) return;
      vorher(); els.forEach(function (e) { e.r = (e.r + 1) % 4; if (els.length === 1) auftrennen(e); }); neu();
    }
    function kopieren() {
      if (!selAnzahl()) return;
      const z = ziehenStart([0, 0]);
      ED.ablage = JSON.stringify({ el: z.els.map(function (q) { return q.e; }), orte: z.ors.map(function (q) { return q.o; }), ltg: z.ltg.filter(function (q) { return q.voll; }).map(function (q) { return q.w; }), grenze: z.grenze });
      knoepfe(); melde(selAnzahl() + ' kopiert. Strg+V fügt ein.');
    }
    function einfuegen() {
      if (!ED.ablage) return;
      const a = JSON.parse(ED.ablage), gr = a.grenze;
      const dx = Math.min(2, XMAX - gr[2]), dy = Math.min(2, YMAX - gr[3]);
      if (V.el.length + a.el.length > 300 || V.ltg.length + a.ltg.length > 600 || V.orte.length + a.orte.length > 30) { melde('Der Plan ist voll.'); return; }
      vorher(); selLeer();
      a.el.forEach(function (e) { e.id = neueId('e'); e.x += dx; e.y += dy; V.el.push(e); ED.sel.el.push(e.id); });
      a.orte.forEach(function (o) { o.id = neueId('o'); o.x += dx; o.y += dy; V.orte.push(o); ED.sel.orte.push(o.id); });
      a.ltg.forEach(function (w) { w.id = neueId('l'); w.p = w.p.map(function (q) { return [q[0] + dx, q[1] + dy]; }); V.ltg.push(w); ED.sel.ltg.push(w.id); });
      ED.ablage = JSON.stringify(Object.assign(a, { el: a.el, orte: a.orte, ltg: a.ltg, grenze: [gr[0] + dx, gr[1] + dy, gr[2] + dx, gr[3] + dy] }));
      neu();
    }

    // ---------- Eigenschaften ----------
    function feld(z, name, wert, opt) {
      const l = el('label'); l.append(el('span', '', name));
      let e;
      if (opt.wahl) { e = el('select'); opt.wahl.forEach(function (w) { const o = el('option', '', w[1]); o.value = String(w[0]); e.append(o); }); e.value = String(wert); e.addEventListener('change', function () { vorher(); opt.setze(opt.zahl ? Number(e.value) : e.value); neu(); }); }
      else if (opt.haken) { e = el('input'); e.type = 'checkbox'; e.checked = !!wert; l.className = 'vp-haken'; e.addEventListener('change', function () { vorher(); opt.setze(e.checked); neu(); }); l.insertBefore(e, l.firstChild); z.append(l); return e; }
      else {
        e = el('input'); e.type = 'text'; e.value = opt.zahl ? String(wert).replace('.', ',') : wert; if (opt.zahl) e.inputMode = 'decimal'; if (opt.liste) e.setAttribute('list', opt.liste);
        e.addEventListener('change', function () {
          if (opt.zahl) { const w = Number(String(e.value).replace(',', '.').trim()); if (!isFinite(w) || e.value.trim() === '' || w < opt.min || w > opt.max) { e.classList.add('falsch'); melde(name + ': ' + zahl(opt.min, opt.min % 1 ? 2 : 0) + ' bis ' + zahl(opt.max, 0) + '.'); return; } e.classList.remove('falsch'); vorher(); opt.setze(w); neu(); return; }
          vorher(); opt.setze(e.value.replace(/[<>\u0000-\u001F]/g, '').slice(0, opt.max || 40)); neu();
        });
      }
      l.append(e); z.append(l); return e;
    }
    function kabelDatalist() { let dl = document.getElementById('vp-kabel'); if (!dl) { dl = el('datalist'); dl.id = 'vp-kabel'; KABEL.forEach(function (k) { const op = el('option'); op.value = k; dl.append(op); }); document.body.append(dl); } }
    function eigenschaften() {
      eigen.innerHTML = ''; if (typeof griffText === 'function' && gEigen) griffText();
      const n = selAnzahl(), ra = el('div', 'raster'), reihe = el('div', 'knopf-reihe');
      const e = n === 1 ? elVon(ED.sel.el[0]) : null, w = n === 1 ? ltgVon(ED.sel.ltg[0]) : null, o = n === 1 ? ortVonId(ED.sel.orte[0]) : null;
      if (n > 1) {
        eigen.append(el('h3', '', n + ' ausgewählt'));
        eigen.append(el('p', 'klein', [ED.sel.el.length ? ED.sel.el.length + ' Bausteine' : '', ED.sel.ltg.length ? ED.sel.ltg.length + ' Leitungen' : '', ED.sel.orte.length ? ED.sel.orte.length + ' Orte' : ''].filter(function (x) { return x; }).join(', ') + '. Gemeinsam ziehen oder mit den Pfeiltasten verschieben (Umschalt: 5 Raster).'));
        const ws = ED.sel.ltg.map(ltgVon).filter(function (x) { return x; });
        if (ws.length > 1) {
          eigen.append(el('h4', '', 'Für alle ausgewählten Leitungen'));
          kabelDatalist();
          const gleich = function (k) { return ws.every(function (x) { return x[k] === ws[0][k]; }) ? ws[0][k] : ''; };
          feld(ra, 'Art', gleich('art') || 'ac', { wahl: Object.keys(LEITUNG).map(function (k) { return [k, LEITUNG[k].n]; }), setze: function (v) { ws.forEach(function (x) { x.art = v; }); } });
          feld(ra, 'Kabeltyp', gleich('typ'), { liste: 'vp-kabel', max: 20, setze: function (v) { ws.forEach(function (x) { x.typ = v; }); } });
          feld(ra, 'Verlegeart', gleich('verl') || 'C', { wahl: VERLEGUNG, setze: function (v) { ws.forEach(function (x) { x.verl = v; }); } });
          eigen.append(ra);
        }
        if (ED.sel.el.some(function (id) { const x = elVon(id); return x && ART[x.t].pins; })) reihe.append(kn('Drehen (R)', drehen));
        reihe.append(kn('Duplizieren', function () { kopieren(); einfuegen(); }));
      } else if (w) {
        const nr = kabelNr(V)[w.id];
        eigen.append(el('h3', '', w.vd ? 'Verdrahtung im Verteiler' : 'Kabel W' + nr));
        kabelDatalist();
        feld(ra, 'Art', w.art, { wahl: Object.keys(LEITUNG).map(function (k) { return [k, LEITUNG[k].n]; }), setze: function (v) { w.art = v; } });
        if (!w.vd) {
          feld(ra, 'Kabeltyp', w.typ, { liste: 'vp-kabel', max: 20, setze: function (v) { w.typ = v; } });
          feld(ra, 'Aufbau (z. B. 5x4, 2x1x6)', w.aufbau, { max: 20, setze: function (v) { w.aufbau = v; const m = v.replace(',', '.').match(/x\s*([\d.]+)\s*$/i); if (m && isFinite(Number(m[1])) && !/^(J-Y|LIYCY|CAT)/.test(w.typ)) w.q = Number(m[1]); } });
          feld(ra, 'Querschnitt mm²', w.q, { zahl: true, min: 0, max: 300, setze: function (v) { w.q = v; } });
          feld(ra, 'Länge m', w.laenge, { zahl: true, min: 0, max: 5000, setze: function (v) { w.laenge = v; } });
          feld(ra, 'Verlegeart', w.verl, { wahl: VERLEGUNG, setze: function (v) { w.verl = v; } });
        }
        feld(ra, 'Verdrahtung im Verteiler (kein Kabel)', w.vd, { haken: true, setze: function (v) { w.vd = v; if (!v) w.fahne = true; } });
        if (!w.vd) feld(ra, 'Beschriftung im Plan', w.fahne, { haken: true, setze: function (v) { w.fahne = v; } });
        eigen.append(ra);
        const k = kabelliste(V).filter(function (x) { return x.w === w; })[0];
        if (k) {
          const dl = el('dl', 'vp-werte');
          [['von', k.von], ['nach', k.nach], ['Belastbarkeit Iz', k.pr.Iz ? zahl(k.pr.Iz, 0) + ' A' : '–'], ['Absicherung In', k.pr.In ? zahl(k.pr.In, 0) + ' A' : '–'], ['Betriebsstrom Ib', k.pr.Ib ? zahl(k.pr.Ib, 1) + ' A' : '–'], ['Spannungsfall', isFinite(k.pr.du) ? zahl(k.pr.du, 2) + ' %' : '–']].forEach(function (z) { dl.append(el('dt', '', z[0]), el('dd', '', z[1])); });
          eigen.append(dl);
          k.pr.text.forEach(function (t) { eigen.append(el('p', 'klein schlecht', t)); });
        }
      } else if (o) {
        eigen.append(el('h3', '', 'Ort'));
        feld(ra, 'Name', o.name, { max: 40, setze: function (v) { o.name = v; } });
        feld(ra, 'Breite (Raster)', o.w, { zahl: true, min: 2, max: XMAX, setze: function (v) { o.w = Math.round(v); } });
        feld(ra, 'Höhe (Raster)', o.h, { zahl: true, min: 2, max: YMAX, setze: function (v) { o.h = Math.round(v); } });
        eigen.append(ra);
        const drin = V.el.filter(function (x) { return ortVon(V, x) === o.name; }).length;
        eigen.append(el('p', 'klein', drin + ' Bausteine in diesem Ort. Am Titel ziehen verschiebt, das Quadrat unten rechts ändert die Größe.'));
        reihe.append(kn('Duplizieren', function () { kopieren(); einfuegen(); }));
      } else if (e) {
        eigen.append(el('h3', '', ART[e.t].n));
        if (e.t !== 'erde') feld(ra, e.t === 'text' || e.t === 'abgang' ? 'Text' : e.t === 'zaehler' ? 'Bezeichnung (z. B. Z1)' : 'Bezeichnung', e.name, { max: e.t === 'text' ? 60 : 40, setze: function (v) { e.name = v || (e.t === 'text' ? 'Text' : ''); } });
        if (['pvgen', 'wr', 'geraet', 'netz', 'zaehler', 'speicher', 'pas', 'spddc', 'spdac', 'ls', 'rcd', 'sls', 'sich', 'dcts', 'batt', 'verteiler', 'trafo', 'gen', 'motor', 'steckdose', 'leuchte', 'schalter', 'mss', 'dose'].indexOf(e.t) >= 0) feld(ra, 'Zusatz', e.info, { max: 60, setze: function (v) { e.info = v; } });
        if (e.t === 'geraet' || e.t === 'netz' || e.t === 'verteiler') feld(ra, 'Zusatz 2', e.info2, { max: 60, setze: function (v) { e.info2 = v; } });
        if (e.t === 'pvgen') { feld(ra, 'Anzahl Module', e.anzahl, { zahl: true, min: 1, max: 2000, setze: function (v) { e.anzahl = Math.round(v); } }); feld(ra, 'Leistung je Modul Wp', e.wp, { zahl: true, min: 10, max: 1000, setze: function (v) { e.wp = v; } }); }
        if (e.t === 'wr' || e.t === 'speicher') { feld(ra, 'Leistung kW', e.kw, { zahl: true, min: 0.1, max: 500, setze: function (v) { e.kw = v; } }); feld(ra, 'Phasen', e.phasen, { wahl: [[3, 'dreiphasig'], [1, 'einphasig']], zahl: true, setze: function (v) { e.phasen = v; } }); }
        if (e.t === 'speicher' || e.t === 'batt') feld(ra, 'Kapazität kWh', e.kwh, { zahl: true, min: 0.5, max: 2000, setze: function (v) { e.kwh = v; } });
        if (e.t === 'ls') feld(ra, 'Charakteristik', e.kenn, { wahl: ['B', 'C', 'D', 'K', 'Z'].map(function (k) { return [k, k]; }), setze: function (v) { e.kenn = v; } });
        if (e.t === 'sich') feld(ra, 'Art', e.kenn, { wahl: [['NH', 'NH'], ['D', 'D (Neozed/Diazed)'], ['gG', 'gG'], ['gPV', 'gPV (Strang)']], setze: function (v) { e.kenn = v; } });
        if (['geraet', 'motor', 'steckdose', 'leuchte', 'abgang', 'verteiler'].indexOf(e.t) >= 0) { feld(ra, e.t === 'verteiler' ? 'Höchstleistung kW (0 = ohne)' : 'Leistung kW (0 = ohne)', e.kw, { zahl: true, min: 0, max: 2000, setze: function (v) { e.kw = v; } }); feld(ra, 'Anschluss', e.phasen, { wahl: [[3, 'dreiphasig 400 V'], [1, 'einphasig 230 V']], zahl: true, setze: function (v) { e.phasen = v; } }); }
        if (e.t === 'trafo' || e.t === 'gen') feld(ra, 'Leistung kVA', e.kva, { zahl: true, min: 0.1, max: 5000, setze: function (v) { e.kva = v; } });
        if (['ls', 'sls', 'sich', 'rcd', 'dcts', 'schalter', 'mss'].indexOf(e.t) >= 0) { feld(ra, e.t === 'mss' ? 'Einstellstrom A' : 'Bemessungsstrom A', e.In, { zahl: true, min: 0.5, max: 1600, setze: function (v) { e.In = v; } }); feld(ra, 'Pole', e.pole, { wahl: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], zahl: true, setze: function (v) { e.pole = v; } }); }
        if (e.t === 'rcd') { feld(ra, 'Bemessungsfehlerstrom', e.idn, { wahl: [[10, '10 mA'], [30, '30 mA'], [100, '100 mA'], [300, '300 mA'], [500, '500 mA']], zahl: true, setze: function (v) { e.idn = v; } }); feld(ra, 'Typ', e.typ, { wahl: ['A', 'F', 'B', 'B+', 'EV'].map(function (k) { return [k, 'Typ ' + k]; }), setze: function (v) { e.typ = v; } }); }
        if (e.t === 'zaehler') feld(ra, 'Zählerart', e.zart, { wahl: [['zwei', 'Zweirichtungszähler'], ['bezug', 'Bezugszähler'], ['erz', 'Erzeugungszähler'], ['mess', 'Energiezähler (Messung)']], setze: function (v) { e.zart = v; } });
        if (e.t === 'spdac') feld(ra, 'Typ', e.typ, { wahl: [['1+2', 'Typ 1+2 (Kombiableiter)'], ['1', 'Typ 1'], ['2', 'Typ 2']], setze: function (v) { e.typ = v; } });
        if (e.t === 'spddc') feld(ra, 'Typ', e.typ, { wahl: [['2', 'Typ 2'], ['1+2', 'Typ 1+2']], setze: function (v) { e.typ = v; } });
        if (ART[e.t].w && e.t !== 'pvgen') { feld(ra, 'Breite (Raster)', e.w, { zahl: true, min: 2, max: 30, setze: function (v) { e.w = Math.round(v); } }); feld(ra, 'Höhe (Raster)', e.h, { zahl: true, min: 1, max: 20, setze: function (v) { e.h = Math.round(v); } }); }
        if (e.t === 'text') feld(ra, 'Größe', e.gr, { wahl: [[2.5, 'klein'], [3.5, 'mittel'], [5, 'groß']], zahl: true, setze: function (v) { e.gr = v; } });
        eigen.append(ra);
        // angeschlossene Kabel
        const nr = kabelNr(V), an = V.ltg.filter(function (l) { return [l.p[0], l.p[l.p.length - 1]].some(function (p) { return amRand(e, p); }); });
        const ort = ortVon(V, e), info = [];
        if (ort) info.push('Ort: ' + ort);
        const ib = strom(e); if (ib) info.push('Betriebsstrom ' + zahl(ib, 1) + ' A');
        if (info.length) eigen.append(el('p', 'klein', info.join(' · ')));
        if (an.length) {
          eigen.append(el('h4', '', 'Angeschlossen'));
          const ul = el('ul', 'vp-an');
          an.forEach(function (l) { const b = el('button', 'vp-link', (l.vd ? 'Verdrahtung' : 'W' + nr[l.id]) + ' · ' + (kabelText(l) || LEITUNG[l.art].n)); b.type = 'button'; b.addEventListener('click', function () { selNur('ltg', l.id); eigenschaften(); knoepfe(); zeichnen(); }); const li = el('li'); li.append(b); ul.append(li); });
          eigen.append(ul);
        }
        if (ART[e.t].pins) reihe.append(kn('Drehen (R)', drehen));
        reihe.append(kn('Duplizieren', function () { kopieren(); einfuegen(); }));
      } else {
        eigen.append(el('h3', '', 'So geht’s'));
        const ul = el('ul', 'tipps');
        [mitAnlage ? 'Unter „Anlage und Vorlagen“ zeichnet „Aus der Anlage erzeugen“ den Plan aus Modulen und Wechselrichtern.' : 'Unter „Projekt und Vorlagen“ eine Vorlage laden (Hausanschluss, Wallbox, Wärmepumpe, Werkstatt) und danach frei ändern.',
          'Baustein links wählen (oder suchen) und im Plan antippen. Ein Schutzgerät auf einer Leitung trennt sie auf.',
          'Leitung wählen und Punkt für Punkt ziehen. Sie endet am Rand eines Kastens, an einem Anschluss oder auf einer anderen Leitung.',
          'Ausgewählte Leitungen: Quadrate verschieben Abschnitte, Punkte die Enden.',
          'Umschalt+Antippen oder „Mehrfach (Rahmen)“ wählt mehrere; Strg+C/V/D, Strg+Z/Y, Entf, R und Pfeiltasten wirken wie gewohnt.'].forEach(function (t) { ul.append(el('li', '', t)); });
        eigen.append(ul); return;
      }
      reihe.append(kn('Löschen', loeschen, 'gefahr'));
      eigen.append(reihe);
    }

    // ---------- Listen ----------
    function tabelle(kopfZ, zeilen, zahlen) {
      const h = el('div', 'rahmen'), t = el('table', 'tabelle'), th = el('thead'), tr = el('tr');
      kopfZ.forEach(function (k, i) { tr.append(el('th', zahlen && zahlen.indexOf(i) >= 0 ? 'zahl' : '', k)); }); th.append(tr); t.append(th);
      const tb = el('tbody'); zeilen.forEach(function (z) { const r = el('tr'); z.forEach(function (w, i) { r.append(el('td', zahlen && zahlen.indexOf(i) >= 0 ? 'zahl' : '', String(w))); }); tb.append(r); }); t.append(tb); h.append(t); return h;
    }
    function listenZeigen() {
      const z = ansicht.listen; z.innerHTML = '';
      const kl = kabelliste(V), st = stueckliste(V);
      const kopfL = el('div', 'vp-listenkopf'); kopfL.append(el('h3', '', 'Kabelliste'));
      kopfL.append(kn('Als CSV', function () { laden_('kabelliste.csv', '﻿' + [['Kabel', 'von', 'nach', 'Kabel', 'Art', 'Laenge m', 'Verlegung', 'Iz A', 'dU %']].concat(kl.map(function (k) { return ['W' + k.nr, k.von, k.nach, kabelText(k.w), LEITUNG[k.w.art].n, zahl(k.w.laenge, 1), k.w.verl, k.pr.Iz ? zahl(k.pr.Iz, 0) : '', isFinite(k.pr.du) ? zahl(k.pr.du, 2) : '']; })).map(function (r) { return r.map(function (w) { const s = String(w).replace(/"/g, '""'); return /[;"\n]/.test(s) ? '"' + s + '"' : s; }).join(';'); }).join('\r\n'), 'text/csv;charset=utf-8'); }, 'klein'));
      z.append(kopfL);
      z.append(kl.length ? tabelle(['Kabel', 'von', 'nach', 'Typ', 'Art', 'Länge', 'Verlegung', 'Iz', 'ΔU'], kl.map(function (k) { return ['W' + k.nr, k.von, k.nach, kabelText(k.w) || '–', LEITUNG[k.w.art].n, k.w.laenge ? zahl(k.w.laenge, k.w.laenge % 1 ? 1 : 0) + ' m' : '–', k.w.verl, k.pr.Iz ? zahl(k.pr.Iz, 0) + ' A' : '–', isFinite(k.pr.du) ? zahl(k.pr.du, 2) + ' %' : '–']; }), [5, 7, 8]) : el('p', 'klein', 'Noch keine Kabel.'));
      z.append(el('h3', 'zwischen', 'Geräte nach Ort'));
      z.append(st.geraete.length ? tabelle(['Ort', 'Anzahl', 'Gerät', 'Daten'], st.geraete.map(function (g) { return [g.ort || '–', g.anz, g.art, g.daten]; }), [1]) : el('p', 'klein', 'Noch keine Geräte.'));
      z.append(el('h3', 'zwischen', 'Kabel und Leitungen (Materialauszug)'));
      z.append(st.kabel.length ? tabelle(['Kabel', 'Art', 'Leitungen', 'Länge gesamt'], st.kabel.map(function (k) { return [k[0], k[1], k[2], zahl(k[3], 0) + ' m']; }), [2, 3]) : el('p', 'klein', '–'));
    }
    function hinZu(ref) {
      if (!ref) return;
      if (ref.l && ltgVon(ref.l)) selNur('ltg', ref.l); else if (ref.e && elVon(ref.e)) selNur('el', ref.e); else return;
      reiter('zeichnen');
      setTimeout(function () {
        let b;
        if (ref.l) { const w = ltgVon(ref.l); const xs = w.p.map(function (q) { return q[0] * G; }), ys = w.p.map(function (q) { return q[1] * G; }); b = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]; }
        else b = box(elVon(ref.e));
        const a = ED.ansicht, mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2, w = Math.min(a.w, Math.max(120, (b[2] - b[0]) * 2.5));
        const k = w / a.w; a.w = w; a.h *= k; a.x = mx - a.w / 2; a.y = my - a.h / 2;
        eigenschaften(); knoepfe(); zeichnen();
        blatt.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 0);
    }
    function pruefungZeigen() {
      const z = ansicht.pruefung; z.innerHTML = '';
      const pr = pruefen(V, anlage());
      z.append(el('h3', '', 'Prüfung des Verschaltungsplans'));
      z.append(el('p', 'klein', 'Belastbarkeit nach DIN VDE 0298-4 (Cu, PVC, 30 °C), Ib ≤ In ≤ Iz nach DIN VDE 0100-430, Spannungsfall mit κ = 56 m/(Ω·mm²), Schutzmaßnahmen nach DIN VDE 0100-410/-443/-534.'));
      if (!pr.length) { z.append(el('p', 'gut', 'Keine Auffälligkeiten.')); return; }
      const ul = el('ul', 'vp-warn');
      pr.forEach(function (x) {
        const li = el('li', x.s === 'fehler' ? 'schlecht' : 'mittel');
        li.append(el('b', '', x.s === 'fehler' ? 'Fehler' : 'Hinweis'), el('span', '', x.t));
        if (x.ref) li.append(kn('Zeigen', function () { hinZu(x.ref); }, 'klein'));
        ul.append(li);
      });
      z.append(ul);
    }

    // ---------- Projekt, Vorlagen, Schriftfeld ----------
    const VORLAGE_TEXT = { garage: 'Netz, Kombiableiter, SLS und Zähler; Abgang zur Unterverteilung Garage mit FI, Kraftsteckdose, Steckdosen und Licht.', wallbox: 'Zählerschrank mit FI und LS für eine 11-kW-Wallbox, Steuerbox nach § 14a mit Steuer- und Datenleitung.', wp: 'Getrennte Zählpunkte für Haushalt und Wärmepumpe, LS C16, Steuerbox nach § 14a.', werkstatt: 'Unterverteilung mit Hauptschalter, Motorschutzschaltern, CEE-Steckdosen mit FI und Hallenlicht.', leer: 'Leeres A3-Blatt mit Schriftfeld.' };
    function vorlageLaden(a, name) {
      const los = function () { vorher(); const kopfAlt = V.kopf; V = a === 'leer' ? leer(api.kopf) : planVorlage(a, kopfAlt); if (a === 'leer') V.kopf = JSON.parse(JSON.stringify(kopfAlt)); ED.ansicht = null; selLeer(); reiter('zeichnen'); neu(); melde('Vorlage „' + name + '“ geladen. Jetzt anpassen.'); };
      if (V.el.length || V.ltg.length) Nachfrage('Den Plan durch die Vorlage „' + name + '“ ersetzen? Rückgängig ist möglich.', los, false, 'Ersetzen'); else los();
    }
    function projektZeigen() {
      const z = ansicht.projekt; z.innerHTML = '';
      if (mitAnlage) {
        z.append(el('h3', '', 'Aus der Anlage'));
        z.append(el('p', 'klein', 'Zeichnet den Plan aus den Wechselrichtern, Strings und Mikro-Wechselrichtern dieser Seite. Die Vorgaben bestimmen, was dazukommt.'));
        const vg = el('div', 'raster'); vorgaben(vg); z.append(vg);
        const r = el('div', 'knopf-reihe'); r.append(kn('Aus der Anlage erzeugen', erzeugen, 'knopf-haupt')); z.append(r);
      }
      z.append(el('h3', 'zwischen', 'Vorlagen'));
      const karten = el('div', 'vp-vorlagen');
      PLANVORLAGEN.forEach(function (v) {
        const k = el('div', 'vp-vorlage');
        if (v[0] !== 'leer') { const b = el('div', 'vp-vorschau'); b.innerHTML = '<svg viewBox="0 0 ' + BW + ' ' + (SF + 2) + '">' + blattSvg(planVorlage(v[0]), {}).replace(/<rect x="0" y="0"[^>]*\/>/, '') + '</svg>'; k.append(b); }
        k.append(el('h4', '', v[1]), el('p', 'klein', VORLAGE_TEXT[v[0]] || ''));
        k.append(kn('Laden', function () { vorlageLaden(v[0], v[1]); }, 'klein'));
        karten.append(k);
      });
      z.append(karten);
      z.append(el('h3', 'zwischen', 'Schriftfeld'));
      const sf = el('div', 'raster'); schriftfeld(sf); z.append(sf);
      z.append(el('h3', 'zwischen', 'Ausgabe'));
      const r2 = el('div', 'knopf-reihe');
      r2.append(kn('Drucken / PDF (A3)', drucken), kn('Blatt als SVG', function () { laden_('verschaltungsplan.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BW + ' ' + BH + '">' + blattSvg(V, {}) + '</svg>', 'image/svg+xml'); }), kn('Plan leeren', function () { Nachfrage('Verschaltungsplan leeren? Rückgängig ist möglich.', function () { vorher(); V.el = []; V.ltg = []; V.orte = []; selLeer(); neu(); melde('Plan geleert.'); }, false, 'Leeren'); }, 'gefahr'));
      z.append(r2);
    }
    function vorgaben(vg) {
      const v = V.vorgabe, f = function (n, w, o) { feld(vg, n, w, o); };
      f('Ort Wechselrichter', v.ortWr, { max: 30, setze: function (x) { V.vorgabe.ortWr = x; } });
      f('Ort Zählerschrank', v.ortZs, { max: 30, setze: function (x) { V.vorgabe.ortZs = x; } });
      f('Speicher', v.speicher, { wahl: [['kein', 'kein Speicher'], ['ac', 'AC-gekoppelt'], ['dc', 'DC am Hybrid-WR']], setze: function (x) { V.vorgabe.speicher = x; } });
      f('Speicher kWh', v.kwh, { zahl: true, min: 0.5, max: 2000, setze: function (x) { V.vorgabe.kwh = x; } });
      f('Speicher kW', v.spkw, { zahl: true, min: 0.1, max: 500, setze: function (x) { V.vorgabe.spkw = x; } });
      f('SLS', v.sls, { wahl: [35, 40, 50, 63, 80, 100].map(function (x) { return [x, 'E' + x + 'A']; }), zahl: true, setze: function (x) { V.vorgabe.sls = x; } });
      f('Messkonzept (Text im Plan)', v.messkonzept, { max: 60, setze: function (x) { V.vorgabe.messkonzept = x; } });
      f('DC-Überspannungsschutz', v.spddc, { haken: true, setze: function (x) { V.vorgabe.spddc = x; } });
      f('Erzeugungszähler', v.erz, { haken: true, setze: function (x) { V.vorgabe.erz = x; } });
      f('Energiemanager', v.ems, { haken: true, setze: function (x) { V.vorgabe.ems = x; } });
      f('Router', v.router, { haken: true, setze: function (x) { V.vorgabe.router = x; } });
    }
    function schriftfeld(vg) {
      const k = V.kopf, f = function (n, w, o) { feld(vg, n, w, o); };
      f('Ersteller (Firma)', k.firma, { max: 60, setze: function (x) { V.kopf.firma = x; } });
      f('Projekt', k.projekt, { max: 60, setze: function (x) { V.kopf.projekt = x; } });
      f('Kunde', k.kunde, { max: 60, setze: function (x) { V.kopf.kunde = x; } });
      f('Anschrift', k.anschrift, { max: 80, setze: function (x) { V.kopf.anschrift = x; } });
      f('Bauteil', k.bauteil, { max: 60, setze: function (x) { V.kopf.bauteil = x; } });
      f('Zeichnungs-Nr.', k.zeichnung, { max: 20, setze: function (x) { V.kopf.zeichnung = x; } });
      f('Kom.-Nr.', k.kom, { max: 20, setze: function (x) { V.kopf.kom = x; } });
      f('Datum', k.datum, { max: 20, setze: function (x) { V.kopf.datum = x; } });
      f('Gezeichnet', k.name, { max: 20, setze: function (x) { V.kopf.name = x; } });
    }
    function erzeugen() {
      const A = anlage(); if (!A) return;
      const los = function () { vorher(); V = entwurf(A, V.vorgabe, V.kopf); ED.ansicht = null; selLeer(); reiter('zeichnen'); neu(); melde('Plan aus der Anlage erzeugt: ' + A.wr.length + ' Wechselrichter, ' + A.module + ' Module. Jetzt nach Bedarf ändern.'); };
      if (V.el.length) Nachfrage('Den Verschaltungsplan neu aus der Anlage erzeugen? Eigene Änderungen gehen verloren (Rückgängig möglich).', los, false, 'Neu erzeugen'); else los();
    }
    function laden_(n, inhalt, typ) { const b = new Blob([inhalt], { type: typ }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; document.body.append(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
    function drucken() {
      druck.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BW + ' ' + BH + '">' + blattSvg(V, {}) + '</svg>';
      document.body.classList.add('drucke-vplan');
      const seite = document.createElement('style'); seite.textContent = '@page { size: 420mm 297mm; margin: 0; } body.drucke-vplan .vp-druck svg { width: 420mm; height: 296mm; }'; document.head.append(seite);
      const fertig = function () { document.body.classList.remove('drucke-vplan'); druck.innerHTML = ''; seite.remove(); window.removeEventListener('afterprint', fertig); };
      window.addEventListener('afterprint', fertig);
      setTimeout(function () { window.print(); setTimeout(function () { if (document.body.classList.contains('drucke-vplan') && !window.matchMedia('print').matches) fertig(); }, 1500); }, 60);
    }
    // ---------- Vollbild mit ausklappbaren Leisten (wie im Stromkreis-Simulator) ----------
    const S_VOLL = 'verschaltungsplan-vollbild', schmal = function () { return window.innerWidth <= 760; };
    const VOLL = { leiste: !schmal(), palette: !schmal(), eigen: !schmal() };
    try { const q = JSON.parse(localStorage.getItem(S_VOLL) || 'null'); if (q && typeof q === 'object') ['leiste', 'palette', 'eigen'].forEach(function (k) { if (typeof q[k] === 'boolean') VOLL[k] = q[k]; }); } catch (f) { /* ohne Speicher */ }
    function istVoll() { return ziel.classList.contains('voll'); }
    function vollZeigen() {
      ziel.classList.toggle('leiste-zu', !VOLL.leiste); ziel.classList.toggle('palette-zu', !VOLL.palette); ziel.classList.toggle('eigen-zu', !VOLL.eigen);
      gWerk.textContent = (VOLL.leiste ? '▴' : '▾') + (schmal() ? ' Leiste' : ' Werkzeuge'); gWerk.setAttribute('aria-expanded', String(VOLL.leiste));
      gBau.textContent = (VOLL.palette ? '◂' : '▸') + ' Bausteine'; gBau.setAttribute('aria-expanded', String(VOLL.palette));
      griffText(); gEigen.setAttribute('aria-expanded', String(VOLL.eigen));
      try { localStorage.setItem(S_VOLL, JSON.stringify(VOLL)); } catch (f) { /* ohne Speicher */ }
      setTimeout(zeichnen, 30);
    }
    function griffText() {
      const n = selAnzahl(), e = n === 1 ? elVon(ED.sel.el[0]) : null, w = n === 1 ? ltgVon(ED.sel.ltg[0]) : null;
      let t = !n ? (schmal() ? 'Details' : 'Eigenschaften') : n > 1 ? n + ' gewählt' : e ? (elName(e) || ART[e.t].n) : w ? (w.vd ? 'Verdrahtung' : 'Kabel W' + kabelNr(V)[w.id]) : 'Ort';
      if (t.length > (schmal() ? 12 : 22)) t = t.slice(0, schmal() ? 11 : 21) + '…';
      gEigen.textContent = t + (VOLL.eigen ? ' ▸' : ' ◂');
      gLeitung.setAttribute('aria-pressed', String(ED.werkzeug === 'leitung'));
    }
    function vollbild(an) {
      ziel.classList.toggle('voll', an); document.documentElement.classList.toggle('vp-voll-aktiv', an);
      bVoll.setAttribute('aria-pressed', String(an)); bVoll.textContent = an ? 'Vollbild verlassen' : 'Vollbild';
      if (an) ED.aktiv = true;
      try {
        if (an && ziel.requestFullscreen && !document.fullscreenElement) { const pr = ziel.requestFullscreen(); if (pr && pr.catch) pr.catch(function () { /* nur CSS-Vollbild */ }); }
        if (!an && document.fullscreenElement && document.exitFullscreen) { const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(function () { /* egal */ }); }
      } catch (f) { /* nur CSS-Vollbild */ }
      ED.ansicht = null; vollZeigen();
      if (!an) setTimeout(function () { ziel.scrollIntoView({ block: 'start' }); }, 40);
    }
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && istVoll()) vollbild(false); else setTimeout(function () { ED.ansicht = null; zeichnen(); }, 60); });
    document.addEventListener('keydown', function (ev) {
      const t = (ev.target.tagName || '').toLowerCase();
      if (!istVoll() || t === 'input' || t === 'select' || t === 'textarea' || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.nachfrage')) return;
      if (ev.key === 'w' || ev.key === 'W') { VOLL.leiste = !VOLL.leiste; vollZeigen(); }
      else if (ev.key === 'b' || ev.key === 'B') { VOLL.palette = !VOLL.palette; vollZeigen(); }
      else if (ev.key === 'e' || ev.key === 'E') { VOLL.eigen = !VOLL.eigen; vollZeigen(); }
      else if (ev.key === 'Escape' && !ED.linie && ED.werkzeug === 'wahl' && !selAnzahl()) { ev.stopImmediatePropagation(); vollbild(false); }
    }, true);
    vollZeigen();
    window.addEventListener('resize', function () { zeichnen(); });
    reiter('zeichnen'); werkzeug('wahl'); knoepfe(); eigenschaften(); zaehlen();
    setTimeout(zeichnen, 0);
    return {
      neuLaden: function () { const q = api.hole(); V = q && pruefe(q) ? q : leer(api.kopf); ED.ansicht = null; selLeer(); undo.length = 0; redo.length = 0; zeichnen(); eigenschaften(); zaehlen(); knoepfe(); ansichtFuellen(); },
      aktualisieren: function () { zaehlen(); ansichtFuellen(); },
      plan: function () { return V; }, erzeugen: function () { const A = anlage(); if (!A) return; vorher(); V = entwurf(A, V.vorgabe, V.kopf); ED.ansicht = null; selLeer(); neu(); },
      kabelliste: function () { return kabelliste(V); }, pruefen: function () { return pruefen(V, anlage()); }, vorlage: function (a) { vorher(); V = a === 'leer' ? leer(api.kopf) : planVorlage(a, V.kopf); ED.ansicht = null; selLeer(); neu(); }, reiter: reiter,
      svg: function () { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + BW + ' ' + BH + '">' + blattSvg(V, {}) + '</svg>'; }
    };
  }

  window.Verschaltungsplan = { einbinden: einbinden, pruefe: pruefe, leer: leer, entwurf: entwurf, vorlage: planVorlage, vorlagen: PLANVORLAGEN };
})();
