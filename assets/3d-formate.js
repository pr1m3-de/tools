/*
 * 3D-Formate einlesen und schreiben (für den 3D-Betrachter, läuft im Browser, im Worker und in Node)
 * =====================================================================================================
 * Alles lokal, ohne Bibliotheken. Ergebnis jedes Einlesers ist ein Modell:
 *   { format, einheit: 'mm' | 'm' | 'cm' | 'in' | null, oben: 'y' | 'z', teile: [Teil], hinweise: [Text] }
 *   Teil: { name, pos: Float32Array (je Ecke x, y, z; Dreiecke hintereinander, ohne Index),
 *           nor: Float32Array | null, farbe: Float32Array | null (r, g, b je Ecke, 0…1),
 *           uv: Float32Array | null, grund: [r, g, b, a], textur: { daten: ArrayBuffer, mime } | null,
 *           punkte: true bei Punktwolken (pos sind dann einzelne Punkte) }
 * Formate.lesen(dateien) -> Promise<{ modelle: [Modell], fehler: [Text] }>
 *   dateien: [{ name, daten: ArrayBuffer }] – Modelldateien und Hilfsdateien (MTL, BIN, Bilder, ZIP) gemischt.
 * G-Code liest assets/3d-gcode.js (vorher einbinden); das Modell hat dann keine Teile, sondern „gcode“.
 * Formate.schreiben(art, teile) -> ArrayBuffer | String   (art: 'stl', 'obj', 'ply')
 * Formate.schreiben3mf(modelle) -> ArrayBuffer   (Einheit, Achsen, Namen und Farbe je Teil bleiben erhalten; Punkte und G-Code entfallen)
 */
(function (wurzel) {
  'use strict';

  const MODELL = ['stl', 'obj', 'ply', 'off', 'glb', 'gltf', '3mf', 'xyz', 'pts', 'csv', 'txt', 'gcode', 'gco', 'g'];
  const BILD = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp' };
  const FREMD = {
    step: 'STEP', stp: 'STEP', iges: 'IGES', igs: 'IGES', fbx: 'FBX', dae: 'Collada', blend: 'Blender', skp: 'SketchUp',
    dwg: 'DWG', dxf: 'DXF', '3ds': '3DS', max: '3ds Max', c4d: 'Cinema 4D', ifc: 'IFC', usdz: 'USDZ', x3d: 'X3D', wrl: 'VRML', amf: 'AMF', bgcode: 'Binärer G-Code'
  };
  const MAX_DREIECKE = 20000000;

  function endung(n) { const m = /\.([a-z0-9]+)$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; }
  function basisName(n) { return String(n || '').split(/[\\/]/).pop(); }
  function text(buf) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(new Uint8Array(buf));
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return s;
  }
  function fehler(t) { const e = new Error(t); e.deutsch = true; return e; }
  // dynamische Float-Liste
  function Liste(n) { this.a = new Float32Array(Math.max(16, n || 1024)); this.n = 0; }
  Liste.prototype.dazu = function (x) { if (this.n >= this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; } this.a[this.n++] = x; };
  Liste.prototype.fertig = function () { return this.a.slice(0, this.n); };
  function teil(name, pos, o) {
    o = o || {};
    return { name: name || 'Teil', pos: pos, nor: o.nor || null, farbe: o.farbe || null, uv: o.uv || null, grund: o.grund || [0.72, 0.74, 0.78, 1], textur: o.textur || null, punkte: !!o.punkte };
  }
  function pruefeGroesse(n) { if (n / 9 > MAX_DREIECKE) throw fehler('Das Modell hat mehr als ' + (MAX_DREIECKE / 1e6) + ' Millionen Dreiecke – zu groß für den Browser.'); }

  // ---------------------------------------------------------------- STL
  function stl(buf, name) {
    const dv = new DataView(buf);
    let bin = false;
    if (buf.byteLength >= 84) { const n = dv.getUint32(80, true); if (84 + n * 50 === buf.byteLength) bin = true; }
    if (!bin && buf.byteLength >= 84) {
      // ASCII beginnt mit „solid“ und enthält „facet“; sonst trotzdem binär versuchen
      const kopf = text(buf.slice(0, Math.min(buf.byteLength, 1000)));
      if (!/^\s*solid/i.test(kopf) || !/facet|endsolid/i.test(kopf + text(buf.slice(Math.max(0, buf.byteLength - 300))))) bin = true;
    }
    if (bin) {
      const n = Math.min(dv.getUint32(80, true), Math.floor((buf.byteLength - 84) / 50));
      if (!n) throw fehler('Die STL-Datei enthält keine Dreiecke.');
      pruefeGroesse(n * 9);
      const pos = new Float32Array(n * 9), nor = new Float32Array(n * 9);
      let farbe = null;
      // Farben nach VisCAM/SolidView: Bit 15 gesetzt = gültige Farbe (5 bit je Kanal)
      const kopfText = text(buf.slice(0, 80));
      const mitFarbe = /COLOR=/.test(kopfText);
      for (let i = 0; i < n; i++) {
        const o = 84 + i * 50;
        const nx = dv.getFloat32(o, true), ny = dv.getFloat32(o + 4, true), nz = dv.getFloat32(o + 8, true);
        for (let k = 0; k < 3; k++) {
          const j = i * 9 + k * 3;
          pos[j] = dv.getFloat32(o + 12 + k * 12, true); pos[j + 1] = dv.getFloat32(o + 16 + k * 12, true); pos[j + 2] = dv.getFloat32(o + 20 + k * 12, true);
          nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz;
        }
        const attr = dv.getUint16(o + 48, true);
        if (attr & 0x8000 && !mitFarbe) {
          if (!farbe) farbe = new Float32Array(n * 9).fill(0.75);
          const r = (attr & 31) / 31, g = ((attr >> 5) & 31) / 31, b = ((attr >> 10) & 31) / 31;
          for (let k = 0; k < 3; k++) { farbe[i * 9 + k * 3] = r; farbe[i * 9 + k * 3 + 1] = g; farbe[i * 9 + k * 3 + 2] = b; }
        }
      }
      return { format: 'STL (binär)', einheit: null, oben: 'z', teile: [teil(name, pos, { nor: gueltigeNormalen(nor) ? nor : null, farbe: farbe })], hinweise: [] };
    }
    const s = text(buf), re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g, l = new Liste(s.length / 30);
    let m;
    while ((m = re.exec(s))) { l.dazu(+m[1]); l.dazu(+m[2]); l.dazu(+m[3]); }
    const n = Math.floor(l.n / 9) * 9;
    if (!n) throw fehler('Die STL-Datei enthält keine Dreiecke.');
    pruefeGroesse(n);
    const teile = [], solids = s.match(/^\s*solid[ \t]*([^\r\n]*)/i);
    teile.push(teil(solids && solids[1].trim() ? solids[1].trim().slice(0, 60) : name, l.fertig().slice(0, n)));
    return { format: 'STL (Text)', einheit: null, oben: 'z', teile: teile, hinweise: [] };
  }
  function gueltigeNormalen(nor) { for (let i = 0; i < Math.min(nor.length, 300); i += 3) if (nor[i] || nor[i + 1] || nor[i + 2]) return true; return false; }

  // ---------------------------------------------------------------- OBJ / MTL
  function mtl(s) {
    const mats = {}; let akt = null;
    s.split(/\r?\n/).forEach(function (z) {
      const t = z.trim().split(/\s+/); if (!t[0] || t[0][0] === '#') return;
      const k = t[0].toLowerCase();
      if (k === 'newmtl') { akt = mats[t.slice(1).join(' ')] = { kd: [0.8, 0.8, 0.8], d: 1, map: null }; return; }
      if (!akt) return;
      if (k === 'kd') akt.kd = [+t[1] || 0, +t[2] || 0, +t[3] || 0];
      if (k === 'd') akt.d = Math.max(0, Math.min(1, +t[1]));
      if (k === 'tr') akt.d = Math.max(0, Math.min(1, 1 - (+t[1])));
      if (k === 'map_kd') akt.map = t.slice(1).filter(function (x) { return x[0] !== '-'; }).pop();
    });
    return mats;
  }
  function obj(s, name, hilfe) {
    const v = new Liste(), vf = new Liste(), vt = new Liste(), vn = new Liste();
    let hatFarbe = false;
    const gruppen = {}, reihenfolge = [];
    let akt = null, matName = '', objName = '';
    function gruppe() {
      const k = (objName || '') + '|' + matName;
      if (!gruppen[k]) { gruppen[k] = { name: [objName, matName].filter(Boolean).join(' · ') || name, mat: matName, pos: new Liste(), uv: new Liste(), nor: new Liste(), farbe: new Liste(), hatUv: true, hatNor: true, punkte: new Liste() }; reihenfolge.push(k); }
      akt = gruppen[k];
    }
    const mats = {};
    const zeilen = s.split(/\r?\n/);
    // „\“ am Zeilenende verbindet Zeilen
    for (let zi = 0; zi < zeilen.length; zi++) {
      let z = zeilen[zi];
      while (/\\\s*$/.test(z) && zi + 1 < zeilen.length) z = z.replace(/\\\s*$/, ' ') + zeilen[++zi];
      const t = z.trim(); if (!t || t[0] === '#') continue;
      const p = t.split(/\s+/), k = p[0];
      if (k === 'v') { v.dazu(+p[1]); v.dazu(+p[2]); v.dazu(+p[3]); if (p.length >= 7) { hatFarbe = true; vf.dazu(+p[4]); vf.dazu(+p[5]); vf.dazu(+p[6]); } else { vf.dazu(-1); vf.dazu(-1); vf.dazu(-1); } }
      else if (k === 'vt') { vt.dazu(+p[1] || 0); vt.dazu(1 - (+p[2] || 0)); }
      else if (k === 'vn') { vn.dazu(+p[1]); vn.dazu(+p[2]); vn.dazu(+p[3]); }
      else if (k === 'f' || k === 'p') {
        if (!akt) gruppe();
        const ecken = p.slice(1).map(function (e) {
          const q = e.split('/');
          const auf = function (x, n) { if (!x) return -1; const i = parseInt(x, 10); return i < 0 ? n + i : i - 1; };
          return [auf(q[0], v.n / 3), auf(q[1], vt.n / 2), auf(q[2], vn.n / 3)];
        });
        if (k === 'p') { ecken.forEach(function (e) { if (e[0] >= 0 && e[0] < v.n / 3) { akt.punkte.dazu(v.a[e[0] * 3]); akt.punkte.dazu(v.a[e[0] * 3 + 1]); akt.punkte.dazu(v.a[e[0] * 3 + 2]); } }); continue; }
        for (let i = 1; i + 1 < ecken.length; i++) {
          [ecken[0], ecken[i], ecken[i + 1]].forEach(function (e) {
            const a = e[0]; if (a < 0 || a >= v.n / 3) { akt.pos.dazu(0); akt.pos.dazu(0); akt.pos.dazu(0); akt.kaputt = true; }
            else { akt.pos.dazu(v.a[a * 3]); akt.pos.dazu(v.a[a * 3 + 1]); akt.pos.dazu(v.a[a * 3 + 2]); }
            if (e[1] >= 0 && e[1] < vt.n / 2) { akt.uv.dazu(vt.a[e[1] * 2]); akt.uv.dazu(vt.a[e[1] * 2 + 1]); } else { akt.hatUv = false; akt.uv.dazu(0); akt.uv.dazu(0); }
            if (e[2] >= 0 && e[2] < vn.n / 3) { akt.nor.dazu(vn.a[e[2] * 3]); akt.nor.dazu(vn.a[e[2] * 3 + 1]); akt.nor.dazu(vn.a[e[2] * 3 + 2]); } else { akt.hatNor = false; akt.nor.dazu(0); akt.nor.dazu(0); akt.nor.dazu(0); }
            const r = a >= 0 ? vf.a[a * 3] : -1;
            akt.farbe.dazu(r < 0 ? 0.75 : r); akt.farbe.dazu(r < 0 ? 0.75 : vf.a[a * 3 + 1]); akt.farbe.dazu(r < 0 ? 0.75 : vf.a[a * 3 + 2]);
          });
        }
        pruefeGroesse(akt.pos.n);
      }
      else if (k === 'o' || k === 'g') { objName = p.slice(1).join(' ').slice(0, 60); akt = null; }
      else if (k === 'usemtl') { matName = p.slice(1).join(' '); akt = null; }
      else if (k === 'mtllib') {
        const datei = p.slice(1).join(' '), roh = hilfe && hilfe.finde(datei);
        if (roh) { const m = mtl(text(roh.daten)); Object.keys(m).forEach(function (x) { mats[x] = m[x]; }); }
        else if (hilfe) hilfe.fehlt(datei);
      }
    }
    const teile = [];
    reihenfolge.forEach(function (k) {
      const g = gruppen[k];
      const m = mats[g.mat];
      const grund = m ? [m.kd[0], m.kd[1], m.kd[2], m.d] : [0.72, 0.74, 0.78, 1];
      let textur = null;
      if (m && m.map && hilfe) { const b = hilfe.finde(m.map); if (b && BILD[endung(b.name)]) textur = { daten: b.daten, mime: BILD[endung(b.name)] }; else hilfe.fehlt(m.map); }
      if (g.pos.n) teile.push(teil(g.name, g.pos.fertig(), { nor: g.hatNor ? g.nor.fertig() : null, uv: g.hatUv && textur ? g.uv.fertig() : null, farbe: hatFarbe ? g.farbe.fertig() : null, grund: grund, textur: textur }));
      if (g.punkte.n) teile.push(teil(g.name + ' (Punkte)', g.punkte.fertig(), { punkte: true, grund: grund }));
    });
    // nur Ecken ohne Flächen: Punktwolke
    if (!teile.length && v.n) teile.push(teil(name, v.fertig(), { punkte: true, farbe: hatFarbe ? vf.fertig() : null }));
    if (!teile.length) throw fehler('Die OBJ-Datei enthält keine Flächen und keine Punkte.');
    return { format: 'OBJ', einheit: null, oben: 'y', teile: teile, hinweise: [] };
  }

  // ---------------------------------------------------------------- PLY
  const PLY_TYP = { char: ['Int8', 1], int8: ['Int8', 1], uchar: ['Uint8', 1], uint8: ['Uint8', 1], short: ['Int16', 2], int16: ['Int16', 2], ushort: ['Uint16', 2], uint16: ['Uint16', 2], int: ['Int32', 4], int32: ['Int32', 4], uint: ['Uint32', 4], uint32: ['Uint32', 4], float: ['Float32', 4], float32: ['Float32', 4], double: ['Float64', 8], float64: ['Float64', 8] };
  function ply(buf, name, hilfe) {
    const u = new Uint8Array(buf);
    let ende = -1;
    for (let i = 0; i < Math.min(u.length, 65536) - 10; i++) if (u[i] === 101 && text(buf.slice(i, i + 10)) === 'end_header') { ende = i + 10; break; }
    if (ende < 0) throw fehler('Kein gültiger PLY-Kopf (end_header fehlt).');
    while (u[ende] === 13 || u[ende] === 32) ende++;
    if (u[ende] === 10) ende++;
    const kopf = text(buf.slice(0, ende)).split(/\r?\n/);
    if (!/^ply/.test(kopf[0])) throw fehler('Die Datei beginnt nicht mit „ply“.');
    let art = 'ascii', textur = null;
    const elemente = [];
    kopf.forEach(function (z) {
      const t = z.trim().split(/\s+/);
      if (t[0] === 'format') art = t[1];
      if (t[0] === 'element') elemente.push({ name: t[1], n: parseInt(t[2], 10) || 0, props: [] });
      if (t[0] === 'property' && elemente.length) {
        const e = elemente[elemente.length - 1];
        if (t[1] === 'list') e.props.push({ name: t[4], liste: true, nTyp: PLY_TYP[t[2]], typ: PLY_TYP[t[3]] });
        else e.props.push({ name: t[2], typ: PLY_TYP[t[1]] });
      }
      if (t[0] === 'comment' && /^TextureFile$/i.test(t[1]) && hilfe) { const b = hilfe.finde(t.slice(2).join(' ')); if (b && BILD[endung(b.name)]) textur = { daten: b.daten, mime: BILD[endung(b.name)] }; }
    });
    if (elemente.some(function (e) { return e.props.some(function (p) { return !p.typ || (p.liste && !p.nTyp); }); })) throw fehler('Unbekannter Datentyp im PLY-Kopf.');
    const le = art === 'binary_little_endian';
    const werte = {};
    if (art === 'ascii') {
      const zahlen = text(buf.slice(ende)).split(/\s+/).filter(Boolean);
      let z = 0;
      elemente.forEach(function (e) {
        const d = werte[e.name] = { n: e.n, felder: {}, listen: [] };
        e.props.forEach(function (p) { if (!p.liste) d.felder[p.name] = new Float64Array(e.n); });
        for (let i = 0; i < e.n; i++) e.props.forEach(function (p) {
          if (p.liste) { const k = +zahlen[z++]; const l = []; for (let j = 0; j < k; j++) l.push(+zahlen[z++]); if (/vertex_ind/.test(p.name)) d.listen.push(l); else if (/texcoord/.test(p.name)) (d.uvListen = d.uvListen || []).push(l); }
          else d.felder[p.name][i] = +zahlen[z++];
        });
      });
    } else if (art === 'binary_little_endian' || art === 'binary_big_endian') {
      const dv = new DataView(buf); let o = ende;
      elemente.forEach(function (e) {
        const d = werte[e.name] = { n: e.n, felder: {}, listen: [] };
        e.props.forEach(function (p) { if (!p.liste) d.felder[p.name] = new Float64Array(e.n); });
        const leser = e.props.map(function (p) { return p.liste ? null : DataView.prototype['get' + p.typ[0]]; });
        for (let i = 0; i < e.n; i++) {
          for (let q = 0; q < e.props.length; q++) {
            const p = e.props[q];
            if (o > buf.byteLength) throw fehler('Die PLY-Datei ist kürzer als im Kopf angegeben.');
            if (p.liste) {
              const k = dv['get' + p.nTyp[0]](o, le); o += p.nTyp[1];
              const l = new Array(k); for (let j = 0; j < k; j++) { l[j] = dv['get' + p.typ[0]](o, le); o += p.typ[1]; }
              if (/vertex_ind/.test(p.name)) d.listen.push(l); else if (/texcoord/.test(p.name)) (d.uvListen = d.uvListen || []).push(l);
            } else { d.felder[p.name][i] = leser[q].call(dv, o, le); o += p.typ[1]; }
          }
        }
      });
    } else throw fehler('PLY-Format „' + art + '“ wird nicht unterstützt.');
    const ve = werte.vertex; if (!ve || !ve.n || !ve.felder.x) throw fehler('Die PLY-Datei enthält keine Punkte.');
    const f = ve.felder, nV = ve.n;
    const farbFeld = f.red ? ['red', 'green', 'blue'] : f.r ? ['r', 'g', 'b'] : f.diffuse_red ? ['diffuse_red', 'diffuse_green', 'diffuse_blue'] : null;
    let farbMax = 1;
    if (farbFeld) { for (let i = 0; i < Math.min(nV, 2000); i++) farbMax = Math.max(farbMax, f[farbFeld[0]][i], f[farbFeld[1]][i], f[farbFeld[2]][i]); farbMax = farbMax > 1 ? 255 : 1; }
    const uF = f.s ? ['s', 't'] : f.u ? ['u', 'v'] : f.texture_u ? ['texture_u', 'texture_v'] : null;
    const fe = werte.face, flaechen = fe ? fe.listen : [];
    if (!flaechen.length) {
      const pos = new Float32Array(nV * 3), farbe = farbFeld ? new Float32Array(nV * 3) : null;
      for (let i = 0; i < nV; i++) { pos[i * 3] = f.x[i]; pos[i * 3 + 1] = f.y[i]; pos[i * 3 + 2] = f.z[i]; if (farbe) for (let k = 0; k < 3; k++) farbe[i * 3 + k] = f[farbFeld[k]][i] / farbMax; }
      return { format: 'PLY (Punktwolke)', einheit: null, oben: 'z', teile: [teil(name, pos, { punkte: true, farbe: farbe })], hinweise: [] };
    }
    let nT = 0; flaechen.forEach(function (l) { nT += Math.max(0, l.length - 2); });
    pruefeGroesse(nT * 9);
    const pos = new Float32Array(nT * 9), nor = f.nx ? new Float32Array(nT * 9) : null, farbe = farbFeld ? new Float32Array(nT * 9) : null;
    const uvL = fe.uvListen && fe.uvListen.length === flaechen.length;
    const uv = (uF || uvL) && textur ? new Float32Array(nT * 6) : null;
    let w = 0, kaputt = 0;
    flaechen.forEach(function (l, fi) {
      for (let i = 1; i + 1 < l.length; i++) {
        [0, i, i + 1].forEach(function (k) {
          const a = l[k]; if (!(a >= 0 && a < nV)) { kaputt++; w++; return; }
          pos[w * 3] = f.x[a]; pos[w * 3 + 1] = f.y[a]; pos[w * 3 + 2] = f.z[a];
          if (nor) { nor[w * 3] = f.nx[a]; nor[w * 3 + 1] = f.ny[a]; nor[w * 3 + 2] = f.nz[a]; }
          if (farbe) for (let c = 0; c < 3; c++) farbe[w * 3 + c] = f[farbFeld[c]][a] / farbMax;
          if (uv) { if (uvL) { uv[w * 2] = fe.uvListen[fi][k * 2]; uv[w * 2 + 1] = 1 - fe.uvListen[fi][k * 2 + 1]; } else { uv[w * 2] = f[uF[0]][a]; uv[w * 2 + 1] = 1 - f[uF[1]][a]; } }
          w++;
        });
      }
    });
    const h = []; if (kaputt) h.push(kaputt + ' Eckverweise zeigen auf nicht vorhandene Punkte.');
    return { format: 'PLY', einheit: null, oben: 'z', teile: [teil(name, pos, { nor: nor, farbe: farbe, uv: uv, textur: uv ? textur : null })], hinweise: h };
  }

  // ---------------------------------------------------------------- OFF
  function off(s, name) {
    const zeilen = s.replace(/#[^\n]*/g, '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (!zeilen.length) throw fehler('Die OFF-Datei ist leer.');
    const erste = zeilen[0].split(/\s+/), kopf = erste[0];
    if (!/^(ST)?C?N?4?OFF$/i.test(kopf)) throw fehler('Die Datei beginnt nicht mit „OFF“.');
    const art = kopf.toUpperCase().replace(/OFF$/, ''), mitN = art.indexOf('N') >= 0, mitC = art.indexOf('C') >= 0, mitT = art.indexOf('ST') >= 0;
    let zi = 1, zahlen = erste.slice(1).map(Number);
    if (zahlen.length < 2) zahlen = (zeilen[zi++] || '').split(/\s+/).map(Number);
    const nV = zahlen[0], nF = zahlen[1];
    if (!(nV > 0)) throw fehler('Die OFF-Datei enthält keine Punkte.');
    const v = new Float64Array(nV * 3), vc = mitC ? new Float32Array(nV * 3) : null;
    for (let k = 0; k < nV; k++) {
      const w = (zeilen[zi++] || '').split(/\s+/).map(Number);
      v[k * 3] = w[0] || 0; v[k * 3 + 1] = w[1] || 0; v[k * 3 + 2] = w[2] || 0;
      if (vc) { const o = 3 + (mitN ? 3 : 0), sk = w[o] > 1 || w[o + 1] > 1 || w[o + 2] > 1 ? 255 : 1; vc[k * 3] = (w[o] || 0) / sk; vc[k * 3 + 1] = (w[o + 1] || 0) / sk; vc[k * 3 + 2] = (w[o + 2] || 0) / sk; }
      void mitT;
    }
    const pos = new Liste(), farbe = new Liste(); let fc = !!vc;
    for (let k = 0; k < nF && zi < zeilen.length; k++) {
      const w = zeilen[zi++].split(/\s+/).map(Number), n = w[0], l = w.slice(1, 1 + n);
      // Flächenfarbe am Zeilenende (3 oder 4 Zahlen)
      let fcol = null;
      if (w.length >= n + 4) { const sk = w[n + 1] > 1 || w[n + 2] > 1 || w[n + 3] > 1 ? 255 : 1; fcol = [w[n + 1] / sk, w[n + 2] / sk, w[n + 3] / sk]; if (!fc) { fc = true; for (let q = 0; q < pos.n; q++) farbe.dazu(0.75); } }
      for (let j = 1; j + 1 < l.length; j++) [l[0], l[j], l[j + 1]].forEach(function (a) {
        if (!(a >= 0 && a < nV)) a = 0;
        pos.dazu(v[a * 3]); pos.dazu(v[a * 3 + 1]); pos.dazu(v[a * 3 + 2]);
        if (fc) { const c = fcol || (vc ? [vc[a * 3], vc[a * 3 + 1], vc[a * 3 + 2]] : [0.75, 0.75, 0.75]); farbe.dazu(c[0]); farbe.dazu(c[1]); farbe.dazu(c[2]); }
      });
      pruefeGroesse(pos.n);
    }
    if (!pos.n) return { format: 'OFF (Punkte)', einheit: null, oben: 'z', teile: [teil(name, new Float32Array(v), { punkte: true, farbe: vc })], hinweise: [] };
    return { format: 'OFF', einheit: null, oben: 'z', teile: [teil(name, pos.fertig(), { farbe: fc ? farbe.fertig() : null })], hinweise: [] };
  }

  // ---------------------------------------------------------------- Punktwolken XYZ / PTS / CSV
  function punktwolke(s, name, fmt) {
    const pos = new Liste(), farbe = new Liste(); let mitFarbe = null, max = 1;
    const zeilen = s.split(/\r?\n/);
    for (let i = 0; i < zeilen.length; i++) {
      const t = zeilen[i].trim(); if (!t || /^[#/%a-zA-Z"]/.test(t)) continue;
      const p = t.split(/[\s,;]+/).map(Number);
      if (p.length < 3 || !isFinite(p[0]) || !isFinite(p[1]) || !isFinite(p[2])) continue;
      if (fmt === 'pts' && p.length === 1) continue;
      pos.dazu(p[0]); pos.dazu(p[1]); pos.dazu(p[2]);
      // PTS: x y z Intensität r g b; XYZ/CSV: x y z r g b
      const c = fmt === 'pts' && p.length >= 7 ? 4 : p.length >= 6 ? 3 : -1;
      if (mitFarbe === null) mitFarbe = c >= 0;
      if (mitFarbe) { const r = c >= 0 ? p[c] : 0, g = c >= 0 ? p[c + 1] : 0, b = c >= 0 ? p[c + 2] : 0; max = Math.max(max, r, g, b); farbe.dazu(r); farbe.dazu(g); farbe.dazu(b); }
      if (pos.n > MAX_DREIECKE * 3) throw fehler('Mehr als ' + MAX_DREIECKE / 1e6 + ' Millionen Punkte – zu groß für den Browser.');
    }
    if (!pos.n) throw fehler('In der Datei stehen keine Punkte (je Zeile x y z).');
    let f = null;
    if (mitFarbe) { f = farbe.fertig(); const sk = max > 1 ? 255 : 1; for (let i = 0; i < f.length; i++) f[i] = Math.max(0, Math.min(1, f[i] / sk)); }
    return { format: fmt.toUpperCase() + ' (Punktwolke)', einheit: null, oben: 'z', teile: [teil(name, pos.fertig(), { punkte: true, farbe: f })], hinweise: [] };
  }

  // ---------------------------------------------------------------- glTF 2.0 / GLB
  const KOMP = { 5120: [Int8Array, 127], 5121: [Uint8Array, 255], 5122: [Int16Array, 32767], 5123: [Uint16Array, 65535], 5125: [Uint32Array, 0], 5126: [Float32Array, 0] };
  const ANZ = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  function base64(s) {
    if (typeof atob === 'function') { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; }
    const B = Buffer.from(s, 'base64'); return B.buffer.slice(B.byteOffset, B.byteOffset + B.byteLength);
  }
  function glb(buf, name, hilfe) {
    const dv = new DataView(buf);
    if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546C67) throw fehler('Keine GLB-Datei (Kennung „glTF“ fehlt).');
    if (dv.getUint32(4, true) !== 2) throw fehler('Nur glTF 2.0 wird unterstützt.');
    let o = 12, json = null, bin = null;
    while (o + 8 <= buf.byteLength) {
      const len = dv.getUint32(o, true), typ = dv.getUint32(o + 4, true);
      if (typ === 0x4E4F534A) json = JSON.parse(text(buf.slice(o + 8, o + 8 + len)));
      if (typ === 0x004E4942) bin = buf.slice(o + 8, o + 8 + len);
      o += 8 + len;
    }
    if (!json) throw fehler('GLB ohne JSON-Teil.');
    return gltfJson(json, name, hilfe, bin, 'GLB');
  }
  function gltfJson(g, name, hilfe, bin, fmt) {
    if (!g || !g.asset || String(g.asset.version || '').charAt(0) !== '2') throw fehler('Nur glTF 2.0 wird unterstützt.');
    const genutzt = (g.extensionsRequired || []).concat(g.extensionsUsed || []);
    if (genutzt.indexOf('KHR_draco_mesh_compression') >= 0) throw fehler('Das Modell ist mit Draco komprimiert. Bitte ohne Draco-Kompression exportieren (z. B. in Blender „Kompression“ ausschalten).');
    if (genutzt.indexOf('EXT_meshopt_compression') >= 0) throw fehler('Das Modell ist mit meshopt komprimiert. Bitte ohne Kompression exportieren.');
    const puffer = (g.buffers || []).map(function (b, i) {
      if (b.uri === undefined) { if (i === 0 && bin) return bin; throw fehler('glTF-Puffer ' + i + ' fehlt.'); }
      if (/^data:/.test(b.uri)) return base64(b.uri.slice(b.uri.indexOf(',') + 1));
      const d = hilfe && hilfe.finde(decodeURIComponent(b.uri));
      if (!d) { if (hilfe) hilfe.fehlt(b.uri); throw fehler('Die Datei „' + b.uri + '“ fehlt. Bitte zusammen mit der .gltf-Datei auswählen oder als .glb exportieren.'); }
      return d.daten;
    });
    function sicht(i) { const v = g.bufferViews[i]; return { buf: puffer[v.buffer], o: v.byteOffset || 0, len: v.byteLength, stride: v.byteStride || 0 }; }
    function zugriff(i) {
      const a = g.accessors[i]; if (!a) throw fehler('glTF: Zugriff ' + i + ' fehlt.');
      const k = KOMP[a.componentType], n = ANZ[a.type]; if (!k || !n) throw fehler('glTF: unbekannter Datentyp.');
      const aus = new Float32Array(a.count * n);
      if (a.bufferView !== undefined) {
        const s = sicht(a.bufferView), el = k[0].BYTES_PER_ELEMENT, stride = s.stride || el * n, start = s.o + (a.byteOffset || 0);
        const dv = new DataView(s.buf), get = 'get' + k[0].name.replace('Array', '');
        const norm = a.normalized && k[1] ? k[1] : 0;
        for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) {
          let x = dv[get](start + i * stride + j * el, true);
          if (norm) x = Math.max(x / norm, -1);
          aus[i * n + j] = x;
        }
      }
      if (a.sparse) {
        const sp = a.sparse, iv = sicht(sp.indices.bufferView), vv = sicht(sp.values.bufferView);
        const ik = KOMP[sp.indices.componentType], idv = new DataView(iv.buf), vdv = new DataView(vv.buf), vget = 'get' + k[0].name.replace('Array', ''), iget = 'get' + ik[0].name.replace('Array', '');
        for (let s = 0; s < sp.count; s++) {
          const idx = idv[iget](iv.o + (sp.indices.byteOffset || 0) + s * ik[0].BYTES_PER_ELEMENT, true);
          for (let j = 0; j < n; j++) aus[idx * n + j] = vdv[vget](vv.o + (sp.values.byteOffset || 0) + (s * n + j) * k[0].BYTES_PER_ELEMENT, true);
        }
      }
      return { d: aus, n: n, count: a.count };
    }
    function bild(i) {
      const t = g.textures && g.textures[i]; if (!t) return null;
      const quelle = t.source !== undefined ? t.source : t.extensions && (t.extensions.EXT_texture_webp || t.extensions.KHR_texture_basisu || {}).source;
      const b = g.images && g.images[quelle]; if (!b) return null;
      if (b.bufferView !== undefined) { const s = sicht(b.bufferView); return { daten: s.buf.slice(s.o, s.o + s.len), mime: b.mimeType || 'image/png' }; }
      if (b.uri && /^data:/.test(b.uri)) return { daten: base64(b.uri.slice(b.uri.indexOf(',') + 1)), mime: (/^data:([^;,]+)/.exec(b.uri) || [])[1] || 'image/png' };
      if (b.uri && hilfe) { const d = hilfe.finde(decodeURIComponent(b.uri)); if (d) return { daten: d.daten, mime: BILD[endung(d.name)] || 'image/png' }; hilfe.fehlt(b.uri); }
      return null;
    }
    const teile = [], hinweise = [];
    function mal(a, b) { const r = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; }
    function knotenMatrix(nd) {
      if (nd.matrix) return nd.matrix.slice();
      const t = nd.translation || [0, 0, 0], q = nd.rotation || [0, 0, 0, 1], s = nd.scale || [1, 1, 1];
      const x = q[0], y = q[1], z = q[2], w = q[3];
      return [
        (1 - 2 * (y * y + z * z)) * s[0], (2 * (x * y + z * w)) * s[0], (2 * (x * z - y * w)) * s[0], 0,
        (2 * (x * y - z * w)) * s[1], (1 - 2 * (x * x + z * z)) * s[1], (2 * (y * z + x * w)) * s[1], 0,
        (2 * (x * z + y * w)) * s[2], (2 * (y * z - x * w)) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
        t[0], t[1], t[2], 1];
    }
    function normalMatrix(m) {
      // Inverse transponierte der oberen 3×3
      const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], gg = m[8], h = m[9], i = m[10];
      const A = e * i - f * h, B = -(d * i - f * gg), C = d * h - e * gg, det = a * A + b * B + c * C || 1;
      return [A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * gg) / det, -(a * h - b * gg) / det, (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det];
    }
    let gesamt = 0;
    function primitiv(p, m, nm, meshName) {
      const modus = p.mode === undefined ? 4 : p.mode;
      if (!p.attributes || p.attributes.POSITION === undefined) return;
      const P = zugriff(p.attributes.POSITION), N = p.attributes.NORMAL !== undefined ? zugriff(p.attributes.NORMAL) : null;
      const T = p.attributes.TEXCOORD_0 !== undefined ? zugriff(p.attributes.TEXCOORD_0) : null, C = p.attributes.COLOR_0 !== undefined ? zugriff(p.attributes.COLOR_0) : null;
      let idx = null;
      if (p.indices !== undefined) idx = zugriff(p.indices).d; else { idx = new Float32Array(P.count); for (let i = 0; i < P.count; i++) idx[i] = i; }
      let liste = [];
      if (modus === 4) liste = idx;
      else if (modus === 5) { liste = []; for (let i = 0; i + 2 < idx.length; i++) liste.push.apply(liste, i % 2 ? [idx[i + 1], idx[i], idx[i + 2]] : [idx[i], idx[i + 1], idx[i + 2]]); }
      else if (modus === 6) { liste = []; for (let i = 1; i + 1 < idx.length; i++) liste.push(idx[0], idx[i], idx[i + 1]); }
      else if (modus === 0) liste = idx;
      else { hinweise.push('Linien in „' + meshName + '“ werden nicht gezeigt.'); return; }
      const n = Math.floor(liste.length / (modus === 0 ? 1 : 3)) * (modus === 0 ? 1 : 3);
      gesamt += n * 3; pruefeGroesse(gesamt);
      const pos = new Float32Array(n * 3), nor = N && modus !== 0 ? new Float32Array(n * 3) : null, uv = T ? new Float32Array(n * 2) : null, farbe = C ? new Float32Array(n * 3) : null;
      for (let i = 0; i < n; i++) {
        const a = liste[i]; if (!(a >= 0 && a < P.count)) continue;
        const x = P.d[a * 3], y = P.d[a * 3 + 1], z = P.d[a * 3 + 2];
        pos[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; pos[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; pos[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
        if (nor) { const u = N.d[a * 3], v = N.d[a * 3 + 1], w = N.d[a * 3 + 2]; let nx = nm[0] * u + nm[3] * v + nm[6] * w, ny = nm[1] * u + nm[4] * v + nm[7] * w, nz = nm[2] * u + nm[5] * v + nm[8] * w; const l = Math.hypot(nx, ny, nz) || 1; nor[i * 3] = nx / l; nor[i * 3 + 1] = ny / l; nor[i * 3 + 2] = nz / l; }
        if (uv) { uv[i * 2] = T.d[a * 2]; uv[i * 2 + 1] = T.d[a * 2 + 1]; }
        if (farbe) for (let c = 0; c < 3; c++) farbe[i * 3 + c] = C.d[a * C.n + c];
      }
      // Spiegelung (negative Determinante) dreht die Umlaufrichtung um
      const det = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]);
      if (det < 0 && modus !== 0) for (let i = 0; i < n; i += 3) for (let c = 0; c < 3; c++) { const t1 = pos[(i + 1) * 3 + c]; pos[(i + 1) * 3 + c] = pos[(i + 2) * 3 + c]; pos[(i + 2) * 3 + c] = t1; if (nor) { const t2 = nor[(i + 1) * 3 + c]; nor[(i + 1) * 3 + c] = nor[(i + 2) * 3 + c]; nor[(i + 2) * 3 + c] = t2; } if (farbe) { const t3 = farbe[(i + 1) * 3 + c]; farbe[(i + 1) * 3 + c] = farbe[(i + 2) * 3 + c]; farbe[(i + 2) * 3 + c] = t3; } if (uv && c < 2) { const t4 = uv[(i + 1) * 2 + c]; uv[(i + 1) * 2 + c] = uv[(i + 2) * 2 + c]; uv[(i + 2) * 2 + c] = t4; } }
      const mat = p.material !== undefined && g.materials ? g.materials[p.material] : null, pbr = mat && mat.pbrMetallicRoughness || {};
      const grund = (pbr.baseColorFactor || [1, 1, 1, 1]).slice(0, 4);
      let textur = null;
      if (pbr.baseColorTexture && uv) textur = bild(pbr.baseColorTexture.index);
      if (!mat) { grund[0] = grund[1] = grund[2] = 0.75; }
      teile.push(teil([meshName, mat && mat.name].filter(Boolean).join(' · ') || name, pos, { nor: nor, uv: textur ? uv : null, farbe: farbe, grund: grund, textur: textur, punkte: modus === 0 }));
    }
    function besuche(i, eltern, tiefe) {
      const nd = g.nodes && g.nodes[i]; if (!nd || tiefe > 64) return;
      const m = mal(eltern, knotenMatrix(nd));
      if (nd.mesh !== undefined && g.meshes[nd.mesh]) { const me = g.meshes[nd.mesh], nm = normalMatrix(m); (me.primitives || []).forEach(function (p) { primitiv(p, m, nm, nd.name || me.name || ''); }); }
      (nd.children || []).forEach(function (c) { besuche(c, m, tiefe + 1); });
    }
    const E = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const szene = g.scenes && g.scenes[g.scene || 0];
    if (szene && szene.nodes) szene.nodes.forEach(function (i) { besuche(i, E, 0); });
    else if (g.nodes) g.nodes.forEach(function (nd, i) { const kind = g.nodes.some(function (x) { return (x.children || []).indexOf(i) >= 0; }); if (!kind) besuche(i, E, 0); });
    else (g.meshes || []).forEach(function (me) { (me.primitives || []).forEach(function (p) { primitiv(p, E, normalMatrix(E), me.name || ''); }); });
    if (!teile.length) throw fehler('Im glTF-Modell ist kein darstellbares Netz.');
    if ((g.animations || []).length) hinweise.push('Animationen werden nicht abgespielt, gezeigt wird die Grundstellung.');
    if ((g.skins || []).length) hinweise.push('Skelett-Verformungen werden nicht angewendet.');
    return { format: fmt, einheit: 'm', oben: 'y', teile: teile, hinweise: hinweise };
  }

  // ---------------------------------------------------------------- ZIP (gespeichert oder deflate)
  function inflate(u8) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(fehler('Dieser Browser kann ZIP-Dateien nicht entpacken. Bitte die Dateien vorher entpacken.'));
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter(); w.write(u8); w.close();
    const r = ds.readable.getReader(), teile = []; let n = 0;
    function weiter() { return r.read().then(function (x) { if (x.done) { const aus = new Uint8Array(n); let o = 0; teile.forEach(function (t) { aus.set(t, o); o += t.length; }); return aus.buffer; } teile.push(x.value); n += x.value.length; return weiter(); }); }
    return weiter();
  }
  function zip(buf) {
    const dv = new DataView(buf), u = new Uint8Array(buf);
    let e = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) return Promise.reject(fehler('Kein gültiges ZIP-Archiv.'));
    const n = dv.getUint16(e + 10, true); let o = dv.getUint32(e + 16, true);
    const eintraege = [];
    for (let k = 0; k < n && o + 46 <= buf.byteLength; k++) {
      if (dv.getUint32(o, true) !== 0x02014b50) break;
      const meth = dv.getUint16(o + 10, true), csize = dv.getUint32(o + 20, true), nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), lo = dv.getUint32(o + 42, true);
      const name = text(buf.slice(o + 46, o + 46 + nl)), flags = dv.getUint16(o + 8, true);
      o += 46 + nl + xl + cl;
      if (/\/$/.test(name) || /(^|\/)__MACOSX\//.test(name)) continue;
      if (flags & 1) return Promise.reject(fehler('Das ZIP-Archiv ist verschlüsselt.'));
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      eintraege.push({ name: name, meth: meth, daten: u.subarray(start, start + csize) });
    }
    return Promise.all(eintraege.map(function (x) {
      if (x.meth === 0) return Promise.resolve({ name: x.name, daten: x.daten.slice().buffer });
      if (x.meth === 8) return inflate(x.daten).then(function (d) { return { name: x.name, daten: d }; });
      return Promise.reject(fehler('ZIP-Packverfahren ' + x.meth + ' wird nicht unterstützt.'));
    }));
  }

  // ---------------------------------------------------------------- 3MF (ZIP mit XML)
  function attr(tag, n) { const m = new RegExp('\\s' + n + '\\s*=\\s*"([^"]*)"').exec(tag); return m ? m[1].replace(/&(lt|gt|quot|apos|amp);/g, function (_, z) { return { lt: '<', gt: '>', quot: '"', apos: '\'', amp: '&' }[z]; }) : null; }
  function dreiMf(dateien, name) {
    const model = dateien.filter(function (d) { return /\.model$/i.test(d.name); });
    if (!model.length) throw fehler('Im 3MF-Archiv fehlt die Datei 3D/3dmodel.model.');
    const objekte = {}, farben = {};
    let einheit = 'mm';
    const bauteile = [];
    model.forEach(function (d) {
      const s = text(d.daten);
      const u = /<model[^>]*\sunit\s*=\s*"([^"]+)"/.exec(s);
      if (u && d === model[0]) einheit = { micron: 'mm', millimeter: 'mm', centimeter: 'cm', meter: 'm', inch: 'in', foot: 'in' }[u[1]] || 'mm';
      const umrechnen = u && u[1] === 'micron' ? 0.001 : u && u[1] === 'foot' ? 12 : 1;
      // Farbgruppen: basematerials und colorgroup
      s.replace(/<(?:m:)?(?:basematerials|colorgroup)\b([^>]*)>([\s\S]*?)<\/(?:m:)?(?:basematerials|colorgroup)>/g, function (_, a, inhalt) {
        const id = attr(a, 'id'), l = [];
        inhalt.replace(/<(?:m:)?(?:base|color)\b([^>]*)\/?>/g, function (__, b) { l.push(hexFarbe(attr(b, 'displaycolor') || attr(b, 'color'))); });
        farben[id] = l;
      });
      s.replace(/<object\b([^>]*)>([\s\S]*?)<\/object>/g, function (_, a, inhalt) {
        const id = attr(a, 'id'), o = { name: attr(a, 'name') || ('Objekt ' + id), pid: attr(a, 'pid'), pindex: +(attr(a, 'pindex') || 0), komponenten: [] };
        const mesh = /<mesh>([\s\S]*?)<\/mesh>/.exec(inhalt);
        if (mesh) {
          const v = new Liste(); mesh[1].replace(/<vertex\b([^>]*)\/?>/g, function (__, b) { v.dazu(+attr(b, 'x') * umrechnen); v.dazu(+attr(b, 'y') * umrechnen); v.dazu(+attr(b, 'z') * umrechnen); });
          const t = []; mesh[1].replace(/<triangle\b([^>]*)\/?>/g, function (__, b) { t.push([+attr(b, 'v1'), +attr(b, 'v2'), +attr(b, 'v3'), attr(b, 'pid'), attr(b, 'p1')]); });
          o.v = v.fertig(); o.t = t;
        }
        inhalt.replace(/<component\b([^>]*)\/?>/g, function (__, b) { o.komponenten.push({ id: attr(b, 'objectid'), m: matrix3mf(attr(b, 'transform')) }); });
        objekte[id] = o;
      });
      s.replace(/<item\b([^>]*)\/?>/g, function (_, a) { if (d === model[0]) bauteile.push({ id: attr(a, 'objectid'), m: matrix3mf(attr(a, 'transform')) }); });
    });
    const teile = [];
    function setze(id, m, tiefe) {
      const o = objekte[id]; if (!o || tiefe > 16) return;
      if (o.t && o.t.length) {
        const n = o.t.length, pos = new Float32Array(n * 9);
        let farbe = null;
        const objFarbe = o.pid && farben[o.pid] ? farben[o.pid][o.pindex] : null;
        o.t.forEach(function (tr, i) {
          for (let k = 0; k < 3; k++) { const a = tr[k] * 3, x = o.v[a], y = o.v[a + 1], z = o.v[a + 2]; pos[i * 9 + k * 3] = m[0] * x + m[3] * y + m[6] * z + m[9]; pos[i * 9 + k * 3 + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; pos[i * 9 + k * 3 + 2] = m[2] * x + m[5] * y + m[8] * z + m[11]; }
          const g = tr[3] || o.pid, c = g && farben[g] ? farben[g][tr[4] !== null ? +tr[4] : o.pindex] : null;
          if (c && (!objFarbe || c !== objFarbe)) { if (!farbe) { farbe = new Float32Array(n * 9); const f0 = objFarbe || [0.75, 0.75, 0.75]; for (let q = 0; q < n * 3; q++) { farbe[q * 3] = f0[0]; farbe[q * 3 + 1] = f0[1]; farbe[q * 3 + 2] = f0[2]; } } for (let k = 0; k < 3; k++) { farbe[i * 9 + k * 3] = c[0]; farbe[i * 9 + k * 3 + 1] = c[1]; farbe[i * 9 + k * 3 + 2] = c[2]; } }
        });
        pruefeGroesse(pos.length);
        teile.push(teil(o.name, pos, { farbe: farbe, grund: objFarbe ? objFarbe.concat([1]) : [0.72, 0.74, 0.78, 1] }));
      }
      o.komponenten.forEach(function (c) { setze(c.id, malAffin(m, c.m), tiefe + 1); });
    }
    const E = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
    (bauteile.length ? bauteile : Object.keys(objekte).map(function (k) { return { id: k, m: E }; })).forEach(function (b) { setze(b.id, b.m, 0); });
    if (!teile.length) throw fehler('Im 3MF-Modell ist kein Netz.');
    return { format: '3MF', einheit: einheit, oben: 'z', teile: teile, hinweise: [] };
  }
  // Vom Slicer gespeicherte 3MF enthalten statt des Netzes (oder zusätzlich) fertigen G-Code je Druckplatte
  function dreiMfOderGcode(dateien, name) {
    const g = dateien.filter(function (d) { return /\.gcode$/i.test(d.name); });
    if (!g.length) return dreiMf(dateien, name);
    if (!/\.gcode$/i.test(name)) {
      try { const m = dreiMf(dateien, name); m.hinweise.push('Die Datei enthält auch G-Code. Als „.gcode.3mf“ gespeichert zeigt der Betrachter die Druckwege.'); return m; } catch (e) { /* kein Netz: G-Code zeigen */ }
    }
    return g.sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (d, i) {
      const m = wurzel.GCode3D.lesen(d.daten), nr = /(\d+)\.gcode$/i.exec(d.name);
      m.platte = 'Platte ' + (nr ? nr[1] : i + 1); return m;
    });
  }
  function hexFarbe(h) { const m = /^#?([0-9a-f]{6})/i.exec(h || ''); if (!m) return [0.75, 0.75, 0.75]; const n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function matrix3mf(s) { if (!s) return [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; const z = s.trim().split(/\s+/).map(Number); return z.length === 12 && z.every(isFinite) ? z : [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]; }
  // 3MF: Zeilenvektor · Matrix, a nach b anwenden
  function malAffin(a, b) {
    const r = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = b[i * 3] * a[j] + b[i * 3 + 1] * a[3 + j] + b[i * 3 + 2] * a[6 + j];
    for (let j = 0; j < 3; j++) r[9 + j] = b[9] * a[j] + b[10] * a[3 + j] + b[11] * a[6 + j] + a[9 + j];
    return r;
  }

  // ---------------------------------------------------------------- Einlesen mehrerer Dateien
  function lesen(dateien) {
    const fehlerListe = [];
    // ZIP-Archive entpacken (nicht 3MF), Inhalt zu den übrigen Dateien
    const zips = [], rest = [];
    dateien.forEach(function (d) { if (endung(d.name) === 'zip') zips.push(d); else rest.push(d); });
    return Promise.all(zips.map(function (z) { return zip(z.daten).catch(function (e) { fehlerListe.push(basisName(z.name) + ': ' + e.message); return []; }); })).then(function (l) {
      l.forEach(function (x) { x.forEach(function (d) { rest.push(d); }); });
      // Hilfsdateien nach Namen (ohne Pfad, Groß-/Kleinschreibung egal)
      const nachName = {};
      rest.forEach(function (d) { nachName[basisName(d.name).toLowerCase()] = d; nachName[d.name.toLowerCase()] = d; });
      const modelle = [], arbeit = [];
      rest.forEach(function (d) {
        const e = endung(d.name), n = basisName(d.name);
        if (FREMD[e]) { fehlerListe.push(n + ': ' + FREMD[e] + ' wird nicht unterstützt. Bitte im ' + (e === 'bgcode' ? 'Slicer als normalen G-Code (Text) speichern.' : 'Programm als STL, OBJ, 3MF oder GLB exportieren.')); return; }
        if (MODELL.indexOf(e) < 0) return;
        if (e === 'txt' && !/^[\s\-+0-9.eE,;]+$/.test(text(d.daten.slice(0, 400)).split(/\r?\n/).slice(1, 4).join('\n') || 'x')) return;
        const fehlt = {};
        const hilfe = { finde: function (x) { const k = String(x || '').replace(/\\/g, '/'); return nachName[basisName(k).toLowerCase()] || nachName[k.toLowerCase()] || null; }, fehlt: function (x) { fehlt[basisName(x)] = 1; } };
        arbeit.push(Promise.resolve().then(function () {
          const name = n.replace(/\.[^.]+$/, '');
          if (e === '3mf') return zip(d.daten).then(function (inhalt) { return dreiMfOderGcode(inhalt, name); });
          if (e === 'gcode' || e === 'gco' || e === 'g') return wurzel.GCode3D.lesen(d.daten);
          if (e === 'stl') return stl(d.daten, name);
          if (e === 'obj') return obj(text(d.daten), name, hilfe);
          if (e === 'ply') return ply(d.daten, name, hilfe);
          if (e === 'off') return off(text(d.daten), name);
          if (e === 'glb') return glb(d.daten, name, hilfe);
          if (e === 'gltf') return gltfJson(JSON.parse(text(d.daten)), name, hilfe, null, 'glTF');
          return punktwolke(text(d.daten), name, e === 'pts' ? 'pts' : e === 'csv' ? 'csv' : 'xyz');
        }).then(function (m) {
          // 3MF mit mehreren Druckplatten: jede Platte ist ein eigenes Modell
          if (Array.isArray(m)) { m.forEach(function (p) { p.name = m.length > 1 ? n + ' · ' + p.platte : n; modelle.push(p); }); return; }
          m.name = n;
          const f = Object.keys(fehlt);
          if (f.length) m.hinweise.push('Nicht gefunden: ' + f.slice(0, 5).join(', ') + (f.length > 5 ? ' …' : '') + '. Zusammen mit dem Modell auswählen oder als ZIP öffnen.');
          modelle.push(m);
        }).catch(function (err) {
          fehlerListe.push(n + ': ' + (err && err.deutsch ? err.message : err && err.name === 'SyntaxError' ? 'Datei ist beschädigt oder kein gültiges ' + e.toUpperCase() + '.' : 'Datei ließ sich nicht lesen (' + (err && err.message || 'unbekannter Fehler') + ').'));
        }));
      });
      return Promise.all(arbeit).then(function () {
        if (!modelle.length && !fehlerListe.length) fehlerListe.push('Keine Modelldatei dabei. Unterstützt: STL, OBJ (mit MTL und Texturen), PLY, OFF, GLB, glTF, 3MF, G-Code, XYZ/PTS/CSV-Punktwolken und ZIP-Archive damit.');
        return { modelle: modelle, fehler: fehlerListe };
      });
    });
  }

  // ---------------------------------------------------------------- Schreiben
  function schreiben(art, teile) {
    const flaechen = teile.filter(function (t) { return !t.punkte; });
    if (art === 'stl') {
      let n = 0; flaechen.forEach(function (t) { n += t.pos.length / 9; });
      const buf = new ArrayBuffer(84 + n * 50), dv = new DataView(buf), kopf = 'Binaer-STL aus dem 3D-Betrachter (tools.pr1m3.de)';
      for (let i = 0; i < kopf.length && i < 80; i++) dv.setUint8(i, kopf.charCodeAt(i));
      dv.setUint32(80, n, true);
      let o = 84;
      flaechen.forEach(function (t) {
        const p = t.pos;
        for (let i = 0; i < p.length; i += 9) {
          const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
          dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true);
          for (let k = 0; k < 9; k++) dv.setFloat32(o + 12 + k * 4, p[i + k], true);
          o += 50;
        }
      });
      return buf;
    }
    if (art === 'obj') {
      const z = ['# OBJ aus dem 3D-Betrachter (tools.pr1m3.de)'];
      let basis = 1;
      teile.forEach(function (t) {
        z.push('o ' + String(t.name).replace(/[\r\n]/g, ' ').slice(0, 60));
        // gleiche Ecken zusammenfassen, dammit das Netz zusammenhängt
        const karte = {}, idx = []; let n = 0;
        for (let i = 0; i < t.pos.length; i += 3) {
          const k = t.pos[i] + ' ' + t.pos[i + 1] + ' ' + t.pos[i + 2];
          let j = karte[k]; if (j === undefined) { j = karte[k] = n++; z.push('v ' + k); }
          idx.push(j + basis);
        }
        if (t.punkte) { for (let i = 0; i < idx.length; i++) z.push('p ' + idx[i]); }
        else for (let i = 0; i + 2 < idx.length; i += 3) z.push('f ' + idx[i] + ' ' + idx[i + 1] + ' ' + idx[i + 2]);
        basis += n;
      });
      return z.join('\n') + '\n';
    }
    if (art === 'ply') {
      let nV = 0, nF = 0; teile.forEach(function (t) { nV += t.pos.length / 3; if (!t.punkte) nF += t.pos.length / 9; });
      const kopf = 'ply\nformat binary_little_endian 1.0\ncomment 3D-Betrachter tools.pr1m3.de\nelement vertex ' + nV + '\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ' + nF + '\nproperty list uchar int vertex_indices\nend_header\n';
      const k = new Uint8Array(kopf.length); for (let i = 0; i < kopf.length; i++) k[i] = kopf.charCodeAt(i);
      const buf = new ArrayBuffer(k.length + nV * 15 + nF * 13), dv = new DataView(buf); new Uint8Array(buf).set(k);
      let o = k.length;
      teile.forEach(function (t) {
        const g = t.grund;
        for (let i = 0; i < t.pos.length; i += 3) {
          dv.setFloat32(o, t.pos[i], true); dv.setFloat32(o + 4, t.pos[i + 1], true); dv.setFloat32(o + 8, t.pos[i + 2], true);
          for (let c = 0; c < 3; c++) dv.setUint8(o + 12 + c, Math.round(255 * Math.max(0, Math.min(1, t.farbe ? t.farbe[i + c] : g[c]))));
          o += 15;
        }
      });
      let basis = 0;
      teile.forEach(function (t) {
        if (!t.punkte) for (let i = 0; i < t.pos.length / 3; i += 3) { dv.setUint8(o, 3); dv.setInt32(o + 1, basis + i, true); dv.setInt32(o + 5, basis + i + 1, true); dv.setInt32(o + 9, basis + i + 2, true); o += 13; }
        basis += t.pos.length / 3;
      });
      return buf;
    }
    throw fehler('Unbekanntes Ausgabeformat.');
  }

  // 3MF: ZIP ohne Kompression mit einer XML-Modelldatei; Millimeter, Z oben
  function crc32(u) {
    let t = crc32.t; if (!t) { t = crc32.t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = t[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipSchreiben(dateien) {
    let n = 22; dateien.forEach(function (d) { n += 76 + 2 * d.name.length + d.daten.length; });
    const u = new Uint8Array(n), dv = new DataView(u.buffer), verz = []; let o = 0;
    const kopf = function (d, lage) {
      dv.setUint32(o, lage === undefined ? 0x04034b50 : 0x02014b50, true); o += 4; if (lage !== undefined) { dv.setUint16(o, 20, true); o += 2; }
      // Version, Merker, Verfahren (0 = gespeichert), Zeit, Datum (1.1.1980), Prüfsumme, Größen, Namenslänge
      dv.setUint16(o, 20, true); dv.setUint16(o + 8, 33, true); dv.setUint32(o + 10, d.crc, true); dv.setUint32(o + 14, d.daten.length, true); dv.setUint32(o + 18, d.daten.length, true); dv.setUint16(o + 22, d.name.length, true); o += 26;
      if (lage !== undefined) { dv.setUint32(o + 10, lage, true); o += 14; }
      for (let i = 0; i < d.name.length; i++) u[o++] = d.name.charCodeAt(i);
    };
    dateien.forEach(function (d) { d.crc = crc32(d.daten); verz.push(o); kopf(d); u.set(d.daten, o); o += d.daten.length; });
    const v0 = o; dateien.forEach(function (d, i) { kopf(d, verz[i]); });
    dv.setUint32(o, 0x06054b50, true); dv.setUint16(o + 8, dateien.length, true); dv.setUint16(o + 10, dateien.length, true); dv.setUint32(o + 12, o - v0, true); dv.setUint32(o + 16, v0, true);
    return u.buffer;
  }
  function schreiben3mf(modelle) {
    const xml = function (t) { return String(t).replace(/[\u0000-\u001f\ufffe\uffff]/g, ' ').slice(0, 100).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    const farben = [], nr = {}, objekte = [], gruppen = [], bau = [], IN_MM = { mm: 1, cm: 10, m: 1000, 'in': 25.4 }; let id = 2, dreiecke = 0;
    modelle.forEach(function (m) { m.teile.forEach(function (t) { if (!t.punkte) dreiecke += t.pos.length / 9; }); });
    if (!dreiecke) throw fehler('3MF kann nur Netze speichern.');
    if (dreiecke > 2e6) throw fehler('Über 2 Millionen Dreiecke sind für 3MF zu viel. Bitte STL nehmen.');
    modelle.forEach(function (m) {
      const f = IN_MM[m.einheit] || 1, y = m.oben === 'y', glieder = [];
      m.teile.forEach(function (t) {
        if (t.punkte || t.pos.length < 9) return;
        const p = t.pos, ecken = new Map(), v = [], d = [], idx = [0, 0, 0], z = function (w) { return String(Math.round(w * f * 1e5) / 1e5); };
        for (let i = 0; i + 8 < p.length; i += 9) {
          for (let k = 0; k < 3; k++) {
            const j = i + k * 3, s = '<vertex x="' + z(p[j]) + '" y="' + z(y ? -p[j + 2] : p[j + 1]) + '" z="' + z(y ? p[j + 1] : p[j + 2]) + '"/>'; let e = ecken.get(s);
            if (e === undefined) { e = v.length; ecken.set(s, e); v.push(s); }
            idx[k] = e;
          }
          if (idx[0] !== idx[1] && idx[1] !== idx[2] && idx[0] !== idx[2]) d.push('<triangle v1="' + idx[0] + '" v2="' + idx[1] + '" v3="' + idx[2] + '"/>');
        }
        if (!d.length) return;
        const hex = '#' + [0, 1, 2].map(function (k) { const w = Math.round(255 * Math.max(0, Math.min(1, t.grund[k]))); return (w < 16 ? '0' : '') + w.toString(16).toUpperCase(); }).join('');
        if (nr[hex] === undefined) { nr[hex] = farben.length; farben.push('<base name="' + hex + '" displaycolor="' + hex + '"/>'); }
        objekte.push('<object id="' + id + '" type="model" name="' + xml(t.name || 'Teil') + '" pid="1" pindex="' + nr[hex] + '"><mesh><vertices>' + v.join('') + '</vertices><triangles>' + d.join('') + '</triangles></mesh></object>');
        glieder.push('<component objectid="' + id++ + '"/>');
      });
      if (!glieder.length) return;
      // Teile eines Modells bleiben als eine Baugruppe zusammen
      gruppen.push('<object id="' + id + '" type="model" name="' + xml(m.name || 'Modell') + '"><components>' + glieder.join('') + '</components></object>'); bau.push('<item objectid="' + id++ + '"/>');
    });
    if (!bau.length) throw fehler('Das Modell hat keine Flächen zum Speichern.');
    const K = '<?xml version="1.0" encoding="UTF-8"?>\n', b = function (t) { return new TextEncoder().encode(t); };
    return zipSchreiben([
      { name: '[Content_Types].xml', daten: b(K + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>') },
      { name: '_rels/.rels', daten: b(K + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>') },
      { name: '3D/3dmodel.model', daten: b(K + '<model unit="millimeter" xml:lang="de" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><basematerials id="1">' + farben.join('') + '</basematerials>' + objekte.join('') + gruppen.join('') + '</resources><build>' + bau.join('') + '</build></model>') }
    ]);
  }

  // ---------------------------------------------------------------- Auswertung: Fläche, Volumen, geschlossen
  // Ecken werden über ihre Lage zusammengefasst (Raster aus 1e-6 der Modellgröße).
  function auswerten(teile, grenze) {
    const r = { dreiecke: 0, punkte: 0, flaeche: 0, volumen: 0, offeneKanten: 0, falscheKanten: 0, ecken: 0, schwer: [0, 0, 0], geprueft: true };
    let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
    teile.forEach(function (t) { const p = t.pos; for (let i = 0; i < p.length; i += 3) { if (p[i] < minx) minx = p[i]; if (p[i] > maxx) maxx = p[i]; if (p[i + 1] < miny) miny = p[i + 1]; if (p[i + 1] > maxy) maxy = p[i + 1]; if (p[i + 2] < minz) minz = p[i + 2]; if (p[i + 2] > maxz) maxz = p[i + 2]; } });
    r.min = [minx, miny, minz]; r.max = [maxx, maxy, maxz];
    const gr = Math.max(maxx - minx, maxy - miny, maxz - minz) || 1, q = gr * 1e-6;
    let sx = 0, sy = 0, sz = 0;
    teile.forEach(function (t) {
      if (t.punkte) { r.punkte += t.pos.length / 3; return; }
      const p = t.pos; r.dreiecke += p.length / 9;
      for (let i = 0; i < p.length; i += 9) {
        const ax = p[i], ay = p[i + 1], az = p[i + 2], bx = p[i + 3], by = p[i + 4], bz = p[i + 5], cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
        const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
        r.flaeche += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        // Divergenzsatz: Tetraeder zum Ursprung
        const v6 = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
        r.volumen += v6 / 6;
        sx += v6 * (ax + bx + cx); sy += v6 * (ay + by + cy); sz += v6 * (az + bz + cz);
      }
    });
    if (Math.abs(r.volumen) > 0) { const k = 1 / (24 * r.volumen); r.schwer = [sx * k, sy * k, sz * k]; }
    if (r.dreiecke > (grenze || 3e6)) { r.geprueft = false; return r; }
    // Kanten zählen: jede Kante eines geschlossenen, richtig orientierten Körpers kommt genau ein mal je Richtung vor
    const ids = new Map(); let n = 0;
    const id = function (x, y, z) { const k = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q); let j = ids.get(k); if (j === undefined) { j = n++; ids.set(k, j); } return j; };
    const kanten = new Map();
    teile.forEach(function (t) {
      if (t.punkte) return;
      const p = t.pos;
      for (let i = 0; i < p.length; i += 9) {
        const a = id(p[i], p[i + 1], p[i + 2]), b = id(p[i + 3], p[i + 4], p[i + 5]), c = id(p[i + 6], p[i + 7], p[i + 8]);
        if (a === b || b === c || a === c) continue;
        [[a, b], [b, c], [c, a]].forEach(function (e) { const k = e[0] < e[1] ? e[0] * 67108864 + e[1] : e[1] * 67108864 + e[0]; const w = kanten.get(k) || 0; kanten.set(k, w + (e[0] < e[1] ? 1 : 1000)); });
      }
    });
    kanten.forEach(function (w) { const vor = w % 1000, rueck = Math.floor(w / 1000); if (vor !== 1 || rueck !== 1) { if (vor + rueck === 1) r.offeneKanten++; else r.falscheKanten++; } });
    r.ecken = n;
    return r;
  }

  const Formate = { lesen: lesen, schreiben: schreiben, schreiben3mf: schreiben3mf, auswerten: auswerten, endung: endung, einzeln: { stl: stl, obj: obj, ply: ply, off: off, glb: glb, gltf: gltfJson, zip: zip, dreiMf: dreiMf, punktwolke: punktwolke } };
  wurzel.Formate3D = Formate;
  if (typeof module !== 'undefined' && module.exports) module.exports = Formate;
})(typeof self !== 'undefined' ? self : this);
