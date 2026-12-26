/*
 * G-Code von 3D-Druckern lesen (für den 3D-Betrachter, läuft im Browser, im Worker und in Node)
 * =============================================================================================
 * GCode3D.lesen(buf) -> { format, einheit: 'mm', oben: 'z', teile: [], hinweise: [Text], gcode: G }
 * G beschreibt die Druckwege in Druckreihenfolge, n Strecken:
 *   strecke: Float32Array, je Weg x0, y0, z0, x1, y1, z1 (mm; z ist die Oberkante der Bahn)
 *   mass:    Float32Array, je Weg Bahnbreite, Bahnhöhe (mm)
 *   typ:     Uint8Array, Nummer in GCode3D.TYPEN;  werkzeug: Uint8Array;  tempo: Float32Array (mm/s)
 *   schichtStart: Uint32Array (Anzahl + 1), erster Weg je Schicht;  schichtZ: Float32Array
 *   fahrten: Float32Array wie strecke (Leerfahrten);  fahrtNach: Uint32Array, Zahl der Druckwege davor
 *   info:    Druckzeit, Filament, Temperaturen, Bett, Farben … (was die Datei hergibt, sonst null)
 *   teil / alles: { min, max } des Druckteils ohne Rand, Turm und Startcode / aller Druckwege
 */
(function (wurzel) {
  'use strict';

  // Linientypen: Name und Farbe
  const TYPEN = [
    ['Außenwand', '#F28C28'], ['Innenwand', '#F2D544'], ['Überhang', '#3B6FE0'], ['Füllung', '#B5443A'],
    ['Volle Füllung', '#9B59C9'], ['Oberseite', '#E5484D'], ['Unterseite', '#5B8DB8'], ['Brücke', '#5AB0E8'],
    ['Lückenfüllung', '#E8E8E8'], ['Glätten', '#F29CB7'], ['Stützen', '#3DB46D'], ['Stützen-Kontakt', '#1F7A4A'],
    ['Rand und Umriss', '#2A9D8F'], ['Reinigungsturm', '#B7D9A8'], ['Startcode und Sonstiges', '#8A94A3']
  ].map(function (t) { return { name: t[0], farbe: t[1] }; });
  const SONST = 14;
  // Reihenfolge zählt: das Genauere zuerst
  const ERKENNEN = [
    [/iron/, 9], [/overhang/, 2], [/bridge/, 7], [/gap/, 8], [/prime|wipe|purge|tower/, 13],
    [/support.*(interface|transition)|interface/, 11], [/support/, 10], [/skirt|brim|raft/, 12],
    [/top/, 5], [/bottom/, 6], [/outer|external/, 0], [/inner|perimeter|wall/, 1],
    [/solid|skin/, 4], [/infill|fill/, 3]
  ];
  const typMerker = {};
  function typVon(t) {
    const k = t.toLowerCase().trim();
    if (typMerker[k] !== undefined) return typMerker[k];
    let r = SONST;
    for (let i = 0; i < ERKENNEN.length; i++) if (ERKENNEN[i][0].test(k)) { r = ERKENNEN[i][1]; break; }
    typMerker[k] = r; return r;
  }
  const MAX_WEGE = 8000000;

  function fehler(t) { const e = new Error(t); e.deutsch = true; return e; }
  function Wachsend(Art, n) { this.Art = Art; this.a = new Art(n || 4096); this.n = 0; }
  Wachsend.prototype.platz = function (k) { if (this.n + k > this.a.length) { const b = new this.Art(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } };
  Wachsend.prototype.dazu = function (x) { this.platz(1); this.a[this.n++] = x; };
  Wachsend.prototype.fertig = function () { return this.a.slice(0, this.n); };

  function zeichen(u, a, b) {
    a = Math.max(0, a); b = Math.min(u.length, b);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(u.subarray(a, b));
    let s = ''; for (let i = a; i < b; i++) s += String.fromCharCode(u[i]); return s;
  }
  // „1d 2h 3m 4s“ -> Sekunden
  function dauer(t) {
    const m = /(?:(\d+)\s*d)?\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?\s*(?:([\d.]+)\s*s)?/.exec(t.trim());
    const s = m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
    return s > 0 ? s : null;
  }

  // Angaben, die Slicer als Kommentar an Anfang oder Ende schreiben
  function angaben(u) {
    const G = 400000, kopf = zeichen(u, 0, G), s = u.length > G ? kopf + '\n' + zeichen(u, Math.max(G, u.length - G), u.length) : kopf;
    const finde = function (re) { const m = re.exec(s); return m ? m[1].trim() : null; };
    const liste = function (t) { return t ? t.split(/[;,]/).map(function (x) { return parseFloat(x); }).filter(function (x) { return isFinite(x) && x > 0; }) : []; };
    const summe = function (t) { const l = liste(t); return l.length ? l.reduce(function (a, b) { return a + b; }, 0) : null; };
    const r = { zeit: null, gramm: null, dichte: null, durchmesser: 1.75, programm: null, bett: null, farben: [], volumenE: false };
    const zt = finde(/^;.*?total estimated time\s*[:=]\s*([^;\r\n]+)/im) || finde(/^;\s*estimated printing time[^=\r\n]*=\s*([^\r\n]+)/im) || finde(/^;\s*(?:model printing|print|build) time\s*[:=]\s*([^;\r\n]+)/im);
    if (zt) r.zeit = dauer(zt.replace(/\s*(days?)/gi, 'd').replace(/\s*hours?/gi, 'h').replace(/\s*(?:minutes?|min)/gi, 'm').replace(/\s*(?:seconds?|sec)/gi, 's'));
    const zc = finde(/^;TIME:\s*([\d.]+)/im); if (!r.zeit && zc && +zc > 0 && +zc < 1e7) r.zeit = +zc;
    r.gramm = summe(finde(/^;\s*total filament used \[g\]\s*=\s*([^\r\n]+)/im)) || summe(finde(/^;\s*filament used \[g\]\s*=\s*([^\r\n]+)/im)) || summe(finde(/^;\s*total filament weight \[g\]\s*:\s*([^\r\n]+)/im));
    const d = liste(finde(/^;\s*filament_density\s*[:=]\s*([^\r\n]+)/im)); if (d.length && d[0] < 25) r.dichte = d[0];
    const dm = liste(finde(/^;\s*filament_diameter\s*[:=]\s*([^\r\n]+)/im)); if (dm.length && dm[0] > 0.5 && dm[0] < 5) r.durchmesser = dm[0];
    r.volumenE = /^;FLAVOR:UltiGCode/im.test(kopf) || /^;\s*use_volumetric_e\s*=\s*1/im.test(s);
    const p = finde(/^;\s*(?:generated (?:by|with)|sliced by)\s+([^\r\n]+)/im) || finde(/^;\s*((?:\w+(?:Studio|Slicer))\s+[\d.]+)/im);
    if (p) r.programm = p.replace(/\s+on\s+\d{4}-.*$/, '').slice(0, 60);
    const b = finde(/^;\s*(?:printable_area|bed_shape)\s*=\s*([^\r\n]+)/im);
    if (b) {
      const l = b.split(',').map(function (x) { return x.split('x').map(Number); });
      if (l.length > 2 && l.length < 400 && l.every(function (x) { return x.length === 2 && isFinite(x[0]) && isFinite(x[1]) && Math.abs(x[0]) < 5000 && Math.abs(x[1]) < 5000; })) r.bett = l;
    }
    const f = finde(/^;\s*filament_colou?r\s*=\s*([^\r\n]+)/im) || finde(/^;\s*extruder_colou?r\s*=\s*([^\r\n]+)/im);
    if (f) r.farben = f.split(/[;,]/).map(function (x) { const m = /#[0-9a-f]{6}/i.exec(x); return m ? m[0] : null; });
    return r;
  }

  // alleG1: auch Bewegungen ohne Filament als Weg nehmen (Fräsen, Laser)
  function lauf(u, info, alleG1) {
    const strecke = new Wachsend(Float32Array, 65536), mass = new Wachsend(Float32Array, 16384), typ = new Wachsend(Uint8Array, 16384), wz = new Wachsend(Uint8Array, 16384), tempo = new Wachsend(Float32Array, 16384);
    const fahrten = new Wachsend(Float32Array, 16384), fahrtNach = new Wachsend(Uint32Array, 4096);
    let start = [0], hoehen = [], n = 0;
    let x = 0, y = 0, z = 0, e = 0, F = 1500, relativ = false, eRelativ = false, zoll = 1;
    let nx = 0, ny = 0, nz = 0, ne = 0; // Verschiebung durch G92
    let art = SONST, breite = 0, hoehe = 0, werkzeug = 0, marken = false, neueSchicht = false, zSchicht = null, zVor = 0;
    let filament = 0, zeit = 0, tDuese = 0, tBett = 0, mitTyp = false;
    const flaeche = info.volumenE ? 1 : Math.PI * info.durchmesser * info.durchmesser / 4;
    const W = new Float64Array(26), DA = new Uint8Array(26);

    function weg(x1, y1, z1, de, v) {
      const l = Math.hypot(x1 - x, y1 - y, z1 - z); if (l < 1e-6) return;
      zeit += l / v;
      if (!(de > 0 || alleG1) || (!alleG1 && Math.hypot(x1 - x, y1 - y) < 1e-4)) {
        fahrten.platz(6); const a = fahrten.a, i = fahrten.n; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = x1; a[i + 4] = y1; a[i + 5] = z1; fahrten.n += 6;
        fahrtNach.dazu(n); return;
      }
      // Schichtwechsel: nach den Marken des Slicers, sonst nach der Höhe
      const wechsel = marken ? neueSchicht : !alleG1 && zSchicht !== null && Math.abs(z1 - zSchicht) > 0.03;
      if (zSchicht === null || wechsel) {
        if (zSchicht !== null && n > start[start.length - 1]) { hoehen.push(zSchicht); start.push(n); if (z1 > zSchicht) zVor = zSchicht; else if (z1 < zSchicht) zVor = 0; }
        neueSchicht = false; zSchicht = z1;
      }
      if (marken) zSchicht = z1;
      const flDraht = alleG1 ? 0 : de * flaeche / l;
      let h = hoehe || (z1 - zVor > 0.02 && z1 - zVor < 1.2 ? z1 - zVor : 0.2), b = breite;
      if (alleG1) { h = 0.3; b = 0.3; }
      else if (!b) b = flDraht / h + h * (1 - Math.PI / 4);
      b = Math.min(4, Math.max(0.1, b)); h = Math.min(3, Math.max(0.02, h));
      if (n >= MAX_WEGE) throw fehler('Der G-Code hat mehr als ' + MAX_WEGE / 1e6 + ' Millionen Druckwege – zu groß für den Browser.');
      strecke.platz(6); const s = strecke.a, i = strecke.n; s[i] = x; s[i + 1] = y; s[i + 2] = z; s[i + 3] = x1; s[i + 4] = y1; s[i + 5] = z1; strecke.n += 6;
      mass.dazu(b); mass.dazu(h); typ.dazu(art); wz.dazu(werkzeug); tempo.dazu(v); n++;
    }

    function kommentar(a, b) {
      while (a < b && (u[a] === 32 || u[a] === 59)) a++;
      if (a >= b || b - a > 120) return;
      const c = u[a] & 0xDF; // Großbuchstabe
      if (c !== 84 && c !== 70 && c !== 76 && c !== 67 && c !== 87 && c !== 72) return; // T F L C W H
      const t = zeichen(u, a, b); let m;
      if ((m = /^(?:TYPE\s*:|FEATURE\s*:|feature\s)\s*(.+)$/.exec(t))) { art = typVon(m[1]); mitTyp = true; }
      else if ((m = /^(?:WIDTH|LINE_WIDTH)\s*:\s*([\d.]+)/.exec(t))) breite = +m[1] < 10 ? +m[1] : 0;
      else if ((m = /^(?:HEIGHT|LAYER_HEIGHT)\s*:\s*([\d.]+)/.exec(t))) hoehe = +m[1] < 5 ? +m[1] : 0;
      else if (/^(?:LAYER_CHANGE|CHANGE_LAYER|LAYER:\s*-?\d+|layer \d+)/.test(t)) {
        if (!marken) { // alles vor der ersten Marke (Spüllinie) gehört zur ersten Schicht
          marken = true; start = [0]; hoehen = []; zVor = 0; neueSchicht = false;
        } else neueSchicht = true;
      }
    }

    const N = u.length; let i = 0;
    while (i < N) {
      let c = u[i];
      while (c === 32 || c === 9 || c === 13 || c === 10) c = u[++i];
      if (i >= N) break;
      let ende = i; while (ende < N && u[ende] !== 10 && u[ende] !== 13) ende++;
      if (c === 59) { kommentar(i, ende); i = ende; continue; }
      // Zeilennummer N123 überspringen
      if ((c & 0xDF) === 78) { while (i < ende && u[i] !== 32) i++; while (i < ende && u[i] === 32) i++; c = u[i]; }
      const bef = c & 0xDF; // G, M oder T
      if (bef !== 71 && bef !== 77 && bef !== 84) { i = ende; continue; }
      let nr = 0, zif = 0, j = i + 1;
      while (j < ende && u[j] >= 48 && u[j] <= 57) { nr = nr * 10 + u[j] - 48; j++; zif++; }
      if (!zif) { i = ende; continue; }
      if (bef === 84) { if (nr < 32) werkzeug = nr; i = ende; continue; }
      if (bef === 71 ? nr > 3 && nr !== 20 && nr !== 21 && nr !== 28 && nr !== 90 && nr !== 91 && nr !== 92 : nr !== 82 && nr !== 83 && nr !== 104 && nr !== 109 && nr !== 140 && nr !== 190) { i = ende; continue; }
      // Parameter: Buchstabe mit Zahl
      DA.fill(0);
      while (j < ende) {
        const k = u[j];
        if (k === 59 || k === 40 || k === 42) break; // ; ( *
        const b = (k & 0xDF) - 65;
        if (b < 0 || b > 25 || k < 65) { j++; continue; }
        j++; while (j < ende && u[j] === 32) j++;
        let neg = false, w = 0, st = 0, q = 0.1;
        if (u[j] === 45) { neg = true; j++; } else if (u[j] === 43) j++;
        while (j < ende && u[j] >= 48 && u[j] <= 57) { w = w * 10 + u[j] - 48; j++; st++; }
        if (u[j] === 46) { j++; while (j < ende && u[j] >= 48 && u[j] <= 57) { w += (u[j] - 48) * q; q /= 10; j++; st++; } }
        W[b] = neg ? -w : w; DA[b] = st ? 1 : 2;
      }
      i = ende;
      if (bef === 77) {
        if (nr === 82) eRelativ = false; else if (nr === 83) eRelativ = true;
        else if (DA[18] === 1) { if (nr === 104 || nr === 109) tDuese = Math.max(tDuese, W[18]); else tBett = Math.max(tBett, W[18]); }
        continue;
      }
      if (nr === 20) { zoll = 25.4; continue; } if (nr === 21) { zoll = 1; continue; }
      if (nr === 90) { relativ = false; continue; } if (nr === 91) { relativ = true; continue; }
      if (nr === 28) { const alle = !DA[23] && !DA[24] && !DA[25]; if (alle || DA[23]) { x = 0; nx = 0; } if (alle || DA[24]) { y = 0; ny = 0; } if (alle || DA[25]) { z = 0; nz = 0; } continue; }
      if (nr === 92) {
        if (DA[23] === 1) nx = x - W[23] * zoll; if (DA[24] === 1) ny = y - W[24] * zoll; if (DA[25] === 1) nz = z - W[25] * zoll; if (DA[4] === 1) ne = e - W[4] * zoll;
        continue;
      }
      // G0 bis G3
      if (DA[5] === 1 && W[5] > 0) F = W[5] * zoll;
      const x1 = DA[23] === 1 ? (relativ ? x : nx) + W[23] * zoll : x, y1 = DA[24] === 1 ? (relativ ? y : ny) + W[24] * zoll : y, z1 = DA[25] === 1 ? (relativ ? z : nz) + W[25] * zoll : z;
      const e1 = DA[4] === 1 ? (relativ || eRelativ ? e : ne) + W[4] * zoll : e, de = e1 - e, v = F / 60;
      e = e1; filament += de;
      if (nr < 2) { if (alleG1 && nr === 0) { alleG1 = false; weg(x1, y1, z1, 0, v); alleG1 = true; } else weg(x1, y1, z1, de, v); }
      else {
        // Bogen: Mittelpunkt aus I/J oder R, in kurze Sehnen zerlegt
        let mx, my;
        if (DA[8] === 1 || DA[9] === 1) { mx = x + (DA[8] === 1 ? W[8] * zoll : 0); my = y + (DA[9] === 1 ? W[9] * zoll : 0); }
        else if (DA[17] === 1) {
          const dx = x1 - x, dy = y1 - y, d = Math.hypot(dx, dy), r = W[17] * zoll, hh = Math.sqrt(Math.max(0, r * r - d * d / 4)) * ((nr === 2) !== (r < 0) ? 1 : -1);
          if (d > 1e-9) { mx = (x + x1) / 2 + dy / d * hh; my = (y + y1) / 2 - dx / d * hh; }
        }
        if (mx === undefined) weg(x1, y1, z1, de, v);
        else {
          const r = Math.hypot(x - mx, y - my), a0 = Math.atan2(y - my, x - mx); let wi = Math.atan2(y1 - my, x1 - mx) - a0;
          if (nr === 2) { while (wi > -1e-9) wi -= 2 * Math.PI; } else while (wi < 1e-9) wi += 2 * Math.PI;
          const st = Math.min(180, Math.max(1, Math.ceil(Math.abs(wi) / (2 * Math.acos(Math.max(0.5, 1 - 0.01 / Math.max(r, 0.02))))))), z0 = z;
          for (let k = 1; k <= st; k++) {
            const a = a0 + wi * k / st, px = k === st ? x1 : mx + r * Math.cos(a), py = k === st ? y1 : my + r * Math.sin(a), pz = z0 + (z1 - z0) * k / st;
            weg(px, py, pz, de / st, v); x = px; y = py; z = pz;
          }
        }
      }
      x = x1; y = y1; z = z1;
    }
    hoehen.push(zSchicht === null ? 0 : zSchicht); start.push(n);
    return { n: n, strecke: strecke.fertig(), mass: mass.fertig(), typ: typ.fertig(), werkzeug: wz.fertig(), tempo: tempo.fertig(), fahrten: fahrten.fertig(), fahrtNach: fahrtNach.fertig(), schichtStart: new Uint32Array(start), schichtZ: new Float32Array(hoehen), filament: filament, zeitRoh: zeit, tDuese: tDuese, tBett: tBett, mitTyp: mitTyp };
  }

  function rahmen(g, gilt) {
    const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity], s = g.strecke;
    for (let i = 0; i < g.n; i++) {
      if (!gilt(g.typ[i])) continue;
      const w = g.mass[i * 2] / 2, h = g.mass[i * 2 + 1];
      for (let k = i * 6; k < i * 6 + 6; k += 3) {
        if (s[k] - w < a[0]) a[0] = s[k] - w; if (s[k] + w > b[0]) b[0] = s[k] + w;
        if (s[k + 1] - w < a[1]) a[1] = s[k + 1] - w; if (s[k + 1] + w > b[1]) b[1] = s[k + 1] + w;
        if (s[k + 2] - h < a[2]) a[2] = s[k + 2] - h; if (s[k + 2] > b[2]) b[2] = s[k + 2];
      }
    }
    return isFinite(a[0]) ? { min: a, max: b } : null;
  }

  function lesen(buf) {
    const u = new Uint8Array(buf), hinweise = [];
    if (u[0] === 71 && u[1] === 67 && u[2] === 68 && u[3] === 69) throw fehler('Das ist binärer G-Code (BGCODE). Im Slicer „binären G-Code“ abschalten und neu speichern.');
    const info = angaben(u);
    let g = lauf(u, info, false), fraesen = false;
    if (!g.n) { g = lauf(u, info, true); fraesen = true; if (g.n) hinweise.push('Kein Filamentvorschub gefunden – gezeigt werden alle Arbeitsbewegungen (G1 bis G3), z. B. beim Fräsen oder Lasern.'); }
    if (!g.n) throw fehler('In der Datei stehen keine Druckwege (G1 mit X, Y und E).');
    g.alles = rahmen(g, function () { return true; });
    g.teil = rahmen(g, function (t) { return t < 12; }) || g.alles;
    if (!g.mitTyp && !fraesen) hinweise.push('Die Datei nennt keine Linientypen, deshalb haben alle Wege denselben Typ.');
    info.schichten = g.schichtZ.length; info.filamentMm = fraesen || info.volumenE ? null : Math.max(0, g.filament); info.zeitRoh = g.zeitRoh; info.duese = g.tDuese || null; info.bettTemp = g.tBett || null; info.fraesen = fraesen;
    const cm3 = fraesen ? 0 : Math.max(0, g.filament) * (info.volumenE ? 1 : Math.PI * info.durchmesser * info.durchmesser / 4) / 1000;
    info.cm3 = cm3 || null; if (!info.gramm && info.dichte && cm3) info.gramm = cm3 * info.dichte;
    g.info = info;
    return { format: 'G-Code', einheit: 'mm', oben: 'z', teile: [], hinweise: hinweise, gcode: g };
  }

  // Beispiel: gedrehte sechseckige Vase mit Boden, Innenwand und Gitterfüllung
  function beispiel() {
    const z = ['; filament_diameter = 1.75', '; filament_density = 1.24', 'M104 S210', 'M140 S60', 'G90', 'M83', 'G28'], H = 0.2, B = 0.45, A = Math.PI * 1.75 * 1.75 / 4;
    let px = 0, py = 0; const f = function (x) { return x.toFixed(3); };
    const fahr = function (x, y) { z.push('G0 X' + f(x) + ' Y' + f(y) + ' F9000'); px = x; py = y; };
    const druck = function (x, y, v) { z.push('G1 X' + f(x) + ' Y' + f(y) + ' E' + (Math.hypot(x - px, y - py) * ((B - H) * H + Math.PI * H * H / 4) / A).toFixed(5) + ' F' + v * 60); px = x; py = y; };
    const N = 90;
    for (let s = 0; s < N; s++) {
      z.push(';LAYER_CHANGE', ';HEIGHT:' + H, ';WIDTH:' + B, 'G0 Z' + f((s + 1) * H) + ' F600');
      const t = s / N, dreh = t * Math.PI / 3, r = 15 + 4 * Math.sin(t * Math.PI * 1.6);
      const punkt = function (i, rr) { const w = i / 6 * Math.PI * 2 + dreh; return [100 + rr * Math.cos(w), 100 + rr * Math.sin(w)]; };
      const ring = function (name, rr, v) { z.push(';TYPE:' + name); const a = punkt(0, rr); fahr(a[0], a[1]); for (let i = 1; i <= 6; i++) { const q = punkt(i, rr); druck(q[0], q[1], v); } };
      if (!s) { ring('Skirt', r + 5, 30); ring('Skirt', r + 5.45, 30); }
      ring('Outer wall', r, 40); ring('Inner wall', r - B * 1.15, 80);
      const voll = s < 4 || s >= N - 4, ab = voll ? B : 4, ri = (r - B * 1.7) * Math.cos(Math.PI / 6), wi = s % 2 ? Math.PI / 4 : -Math.PI / 4, c = Math.cos(wi), d = Math.sin(wi);
      z.push(';TYPE:' + (s < 1 ? 'Bottom surface' : s === N - 1 ? 'Top surface' : voll ? 'Internal solid infill' : 'Sparse infill'));
      let hin = true;
      for (let o = -ri * 1.15; o <= ri * 1.15; o += ab) {
        // Linie mit dem Sechseck schneiden
        let a = -99, b = 99;
        for (let i = 0; i < 6; i++) { const w = (i + 0.5) / 6 * Math.PI * 2 + dreh, k = Math.cos(w) * c + Math.sin(w) * d, m = ri - o * (-Math.cos(w) * d + Math.sin(w) * c); if (Math.abs(k) < 1e-9) { if (m < 0) a = 100; } else if (k > 0) b = Math.min(b, m / k); else a = Math.max(a, m / k); }
        if (b - a < 0.5) continue;
        const p = [100 + a * c - o * d, 100 + a * d + o * c], q = [100 + b * c - o * d, 100 + b * d + o * c];
        const v = hin ? p : q, n = hin ? q : p; fahr(v[0], v[1]); druck(n[0], n[1], voll ? 60 : 120); hin = !hin;
      }
    }
    const s = z.join('\n'), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }

  const GCode = { lesen: lesen, beispiel: beispiel, TYPEN: TYPEN };
  wurzel.GCode3D = GCode;
  if (typeof module !== 'undefined' && module.exports) module.exports = GCode;
})(typeof self !== 'undefined' ? self : this);
