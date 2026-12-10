/*
 * Isometrische Schritt-für-Schritt-Bilder auf Canvas
 * ==================================================
 * const B = IsoBild.starte({ cv, hoehe: function (w) { return px; } })
 *   B.szene(sz)     Szene wechseln (beginnt bei Schritt 0)
 *   B.schritt(i)    Schritt zeigen, weich überblendet
 *   B.pause(ja)     Bewegung anhalten oder fortsetzen
 *   B.neu()         neu zeichnen (Thema, Größe)
 *
 * Szene: { boden: [x0, y0, x1, y1], teile: [ … ], wege: [ … ], schritte: [ … ] }
 *   Welt: x nach rechts unten, y nach links unten, z nach oben.
 *   teil:    { id, art, x, y, z, w, d, h, r, name, auf, farbe, versteckt }
 *            art: block (Vorgabe), turm, haus, zyl, person, schirm, mast, windrad
 *            hinten: so viel weiter hinten einsortieren (Platten unter anderen Teilen)
 *            auf: Text auf der Deckfläche; versteckt: nur sichtbar, wenn der Schritt es unter „da“ nennt
 *   weg:     { id, p: [[x, y, z], …], art: 'boden' | 'luft' | 'daten' }
 *   schritt: { an: [ids], da: [ids], rot: [ids], gut: [ids], aus: [ids], h: { id: Höhe }, auf: { id: Text },
 *              name: { id: Text }, fluss: [{ w: Weg-ID, f: 'klar' | 'zu' | 'boese' | 'gut', r: rückwärts, n: Anzahl }] }
 *            an: hervorgehoben und beschriftet, alles andere tritt zurück
 */
(function () {
  'use strict';
  const C = Math.cos(Math.PI / 6), S = 0.5, HZ = 0.92;
  const FLUSS = { klar: '#E0A800', zu: '#2E8B57', boese: '#D9432F', gut: '#3B82D6' };
  function rgb(t) {
    t = String(t).trim();
    const m = /^#([0-9a-f]{6})$/i.exec(t);
    if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
    const q = /(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(t);
    return q ? [+q[1], +q[2], +q[3]] : [128, 128, 128];
  }
  function misch(a, b, f) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * f); }); }
  function css(a) { return 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')'; }
  function drin(l, id) { return !!l && l.indexOf(id) >= 0; }

  function starte(o) {
    const cv = o.cv, cx = cv.getContext('2d');
    let sz = null, nr = 0, zeit = 0, letzte = 0, pause = false, sichtbar = true, lauf = 0;
    let W = 0, H = 0, k = 20, ox = 0, oy = 0, zust = {}, tf = {};

    function P(x, y, z) { return [ox + (x - y) * C * k, oy + (x + y) * S * k - (z || 0) * HZ * k]; }
    function farben() {
      const f = function (n) { return Thema.farbe(n); };
      tf = { grund: rgb(f('--flaeche2')), flaeche: f('--flaeche'), text: rgb(f('--text')), linie: f('--linie-stark'), linieLeise: f('--linie'), leise: f('--leise'), schrift: f('--technik') || 'sans-serif', hell: document.documentElement.getAttribute('data-thema') === 'hell' };
    }
    function ziel(t) {
      const s = sz.schritte[nr], an = drin(s.an, t.id), da = !t.versteckt || drin(s.da, t.id) || an;
      return { a: da && !drin(s.aus, t.id) ? 1 : 0, an: an || drin(s.rot, t.id) || drin(s.gut, t.id) ? 1 : 0, rot: drin(s.rot, t.id) ? 1 : 0, gut: drin(s.gut, t.id) ? 1 : 0, h: s.h && s.h[t.id] !== undefined ? s.h[t.id] : t.h };
    }
    function setzeSofort() { if (!sz) return; zust = {}; sz.teile.forEach(function (t) { zust[t.id] = ziel(t); }); }
    function naehern(dt) {
      const f = 1 - Math.exp(-dt * 7);
      sz.teile.forEach(function (t) { const z = zust[t.id], q = ziel(t); Object.keys(q).forEach(function (n) { z[n] += (q[n] - z[n]) * f; }); });
    }
    function groesse() {
      const d = window.devicePixelRatio || 1;
      W = Math.max(240, cv.parentNode.clientWidth); H = Math.round(o.hoehe(W));
      if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.height = H + 'px'; }
      cx.setTransform(d, 0, 0, d, 0, 0);
      const b = sz.boden, bx = b[2] - b[0], by = b[3] - b[1], oben = sz.oben || 2.4;
      k = Math.min((W - 14) / ((bx + by) * C), (H - 34) / ((bx + by) * S + oben * HZ + 0.4));
      ox = W / 2 - ((b[0] + b[2]) / 2 - (b[1] + b[3]) / 2) * C * k;
      oy = (H - ((bx + by) * S + oben * HZ + 0.4) * k) / 2 + oben * HZ * k - (b[0] + b[1]) * S * k + 6;
    }
    function flaeche(pts, f, rand) {
      cx.beginPath(); pts.forEach(function (p, i) { if (i) cx.lineTo(p[0], p[1]); else cx.moveTo(p[0], p[1]); }); cx.closePath();
      cx.fillStyle = css(f); cx.fill(); cx.strokeStyle = rand || css(f); cx.lineWidth = rand ? 1 : 0.7; cx.stroke();
    }
    function linie(a, b, f, w) { cx.strokeStyle = f; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); }
    function toene(t, z) {
      const grau = misch(tf.grund, tf.text, tf.hell ? 0.2 : 0.24), eigen = rgb(t.farbe || '#3B5BDB');
      let f = misch(grau, eigen, z.an); f = misch(f, rgb('#C0392B'), z.rot); f = misch(f, rgb('#2E8B57'), z.gut);
      return { oben: misch(f, [255, 255, 255], 0.22), links: f, rechts: misch(f, [0, 0, 0], 0.26), rand: 'rgba(' + (tf.hell ? '0,0,0,.16' : '255,255,255,.14') + ')' };
    }
    function quader(x, y, z0, w, d, h, f) {
      const z1 = z0 + h;
      flaeche([P(x, y + d, z0), P(x + w, y + d, z0), P(x + w, y + d, z1), P(x, y + d, z1)], f.links, f.rand);
      flaeche([P(x + w, y, z0), P(x + w, y + d, z0), P(x + w, y + d, z1), P(x + w, y, z1)], f.rechts, f.rand);
      flaeche([P(x, y, z1), P(x + w, y, z1), P(x + w, y + d, z1), P(x, y + d, z1)], f.oben, f.rand);
    }
    function aufschrift(text, x, y, z, w, d) {
      const m = P(x + w / 2, y + d / 2, z), n = String(text).length;
      const g = Math.min(d * 0.72, w * 1.45 / Math.max(1, n));
      cx.save(); cx.transform(C, S, -C, S, m[0], m[1]);
      cx.font = '700 ' + (g * k).toFixed(1) + 'px ' + tf.schrift; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#FFFFFF'; cx.shadowColor = 'rgba(0,0,0,.45)'; cx.shadowBlur = 2;
      cx.fillText(text, 0, g * k * 0.05); cx.restore();
    }
    function ellipse(x, y, z, r, f, rand) { const p = P(x, y, z), q = r * k * C * Math.SQRT2; cx.beginPath(); cx.ellipse(p[0], p[1], q, q * 0.577, 0, 0, 2 * Math.PI); cx.fillStyle = css(f); cx.fill(); if (rand) { cx.strokeStyle = rand; cx.lineWidth = 1; cx.stroke(); } }
    // höchster Punkt eines Teils (für die Beschriftung)
    function spitze(t, h) { const g = t.art === 'zyl' || t.art === 'person' || t.art === 'mast' || t.art === 'windrad'; return P(t.x + (g ? 0 : t.w / 2), t.y + (g ? 0 : t.d / 2), (t.z || 0) + (t.art === 'person' ? 1.35 : t.art === 'haus' ? h + 0.5 : t.art === 'schirm' ? 1.1 : t.art === 'windrad' ? h + 0.8 : h)); }

    function teilZeichnen(t) {
      const z = zust[t.id]; if (z.a < 0.02) return;
      const s = sz.schritte[nr], f = toene(t, z), z0 = t.z || 0, h = Math.max(0.02, z.h === undefined ? 1 : z.h);
      cx.globalAlpha = z.a * (0.55 + 0.45 * z.an);
      const auf = s.auf && s.auf[t.id] !== undefined ? s.auf[t.id] : t.auf;
      if (t.art === 'zyl') {
        const q = t.r * k * C * Math.SQRT2, u = P(t.x, t.y, z0), p = P(t.x, t.y, z0 + h);
        cx.beginPath(); cx.ellipse(u[0], u[1], q, q * 0.577, 0, 0, Math.PI); cx.lineTo(p[0] - q, p[1]); cx.lineTo(p[0] + q, p[1]); cx.closePath();
        const v = cx.createLinearGradient(p[0] - q, 0, p[0] + q, 0); v.addColorStop(0, css(f.links)); v.addColorStop(0.35, css(f.oben)); v.addColorStop(1, css(f.rechts)); cx.fillStyle = v; cx.fill();
        ellipse(t.x, t.y, z0 + h, t.r, f.oben, f.rand);
        if (t.dreht) {
          const w = zeit * t.dreht;
          for (let i = 0; i < 10; i++) { const a = w + i * Math.PI / 5; linie(P(t.x + Math.cos(a) * t.r * 0.62, t.y + Math.sin(a) * t.r * 0.62, z0 + h), P(t.x + Math.cos(a) * t.r * 0.9, t.y + Math.sin(a) * t.r * 0.9, z0 + h), i ? 'rgba(255,255,255,.55)' : '#E0A800', i ? 1.2 : 3); }
        }
      } else if (t.art === 'person') {
        const u = P(t.x, t.y, z0), b = k * 0.3; ellipse(t.x, t.y, z0, 0.3, f.rechts);
        const o1 = P(t.x, t.y, z0 + 0.8);
        cx.beginPath(); cx.moveTo(u[0] - b, u[1]); cx.quadraticCurveTo(u[0] - b, o1[1], o1[0], o1[1]); cx.quadraticCurveTo(u[0] + b, o1[1], u[0] + b, u[1]); cx.ellipse(u[0], u[1], b, b * 0.5, 0, 0, Math.PI); cx.closePath(); cx.fillStyle = css(f.links); cx.fill();
        cx.beginPath(); cx.arc(o1[0], o1[1] - k * 0.16, k * 0.24, 0, 2 * Math.PI); cx.fillStyle = css(f.oben); cx.fill();
      } else if (t.art === 'schirm') {
        quader(t.x, t.y, z0, t.w, t.d, 0.1, f);
        const x = t.x + 0.04, hoch = 0.95;
        flaeche([P(x, t.y, z0 + 0.1), P(x, t.y + t.d, z0 + 0.1), P(x - 0.18, t.y + t.d, z0 + hoch), P(x - 0.18, t.y, z0 + hoch)], f.rechts, f.rand);
        flaeche([P(x, t.y + 0.1, z0 + 0.2), P(x, t.y + t.d - 0.1, z0 + 0.2), P(x - 0.14, t.y + t.d - 0.1, z0 + hoch - 0.08), P(x - 0.14, t.y + 0.1, z0 + hoch - 0.08)], f.oben);
      } else if (t.art === 'haus') {
        quader(t.x, t.y, z0, t.w, t.d, h, f);
        const m1 = P(t.x, t.y + t.d / 2, z0 + h + 0.5), m2 = P(t.x + t.w, t.y + t.d / 2, z0 + h + 0.5), g = z0 + h;
        flaeche([P(t.x, t.y, g), P(t.x + t.w, t.y, g), m2, m1], f.rechts, f.rand);
        flaeche([P(t.x + t.w, t.y, g), P(t.x + t.w, t.y + t.d, g), m2], f.rechts, f.rand);
        flaeche([P(t.x, t.y + t.d, g), P(t.x + t.w, t.y + t.d, g), m2, m1], f.oben, f.rand);
      } else if (t.art === 'mast') {
        const f1 = css(f.oben);
        [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]].forEach(function (e) { linie(P(t.x + e[0], t.y + e[1], z0), P(t.x, t.y, z0 + h), f1, 1.6); });
        linie(P(t.x, t.y - 0.6, z0 + h * 0.86), P(t.x, t.y + 0.6, z0 + h * 0.86), f1, 2);
      } else if (t.art === 'windrad') {
        const n = P(t.x, t.y, z0 + h); linie(P(t.x, t.y, z0), n, css(f.links), Math.max(2, k * 0.12));
        for (let i = 0; i < 3; i++) { const a = zeit * 1.6 + t.x + i * 2 * Math.PI / 3; linie(n, [n[0] + Math.cos(a) * k * 0.75, n[1] + Math.sin(a) * k * 0.75], css(f.oben), Math.max(1.6, k * 0.09)); }
      } else {
        quader(t.x, t.y, z0, t.w, t.d, h, f);
        if (t.art === 'turm') {
          const n = Math.max(2, Math.round(h / 0.45));
          for (let i = 1; i < n; i++) { const g = z0 + h * i / n; linie(P(t.x, t.y + t.d, g), P(t.x + t.w, t.y + t.d, g), 'rgba(0,0,0,.28)', 1); linie(P(t.x + t.w, t.y + t.d, g), P(t.x + t.w, t.y, g), 'rgba(0,0,0,.28)', 1); }
          for (let i = 0; i < n; i++) { const g = P(t.x + t.w * 0.2, t.y + t.d, z0 + h * (i + 0.5) / n), an = Math.sin(zeit * 3 + i * 1.7 + t.x) > -0.2; cx.fillStyle = an ? (z.rot > 0.5 ? '#FFB4A8' : '#C3E27A') : 'rgba(0,0,0,.35)'; cx.beginPath(); cx.arc(g[0], g[1], Math.max(1.2, k * 0.06), 0, 2 * Math.PI); cx.fill(); }
        }
        if (t.raster) { for (let i = 1; i < t.raster; i++) { const a = i / t.raster; linie(P(t.x + t.w * a, t.y, z0 + h), P(t.x + t.w * a, t.y + t.d, z0 + h), 'rgba(255,255,255,.35)', 1); linie(P(t.x, t.y + t.d * a, z0 + h), P(t.x + t.w, t.y + t.d * a, z0 + h), 'rgba(255,255,255,.35)', 1); } }
        if (auf) aufschrift(auf, t.x, t.y, z0 + h, t.w, t.d);
      }
      cx.globalAlpha = 1;
    }
    function tiefe(t) { return t.art === 'zyl' || t.art === 'person' || t.art === 'mast' || t.art === 'windrad' ? t.x + t.y : t.x + t.y + (t.w + t.d) / 2; }
    function punktAuf(p, a) {
      const l = []; let sum = 0;
      for (let i = 1; i < p.length; i++) { const q = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); l.push(q); sum += q; }
      let r = a * sum;
      for (let i = 0; i < l.length; i++) { if (r <= l[i] || i === l.length - 1) { const f = l[i] ? r / l[i] : 0, u = p[i], v = p[i + 1]; return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, (u[2] || 0) + ((v[2] || 0) - (u[2] || 0)) * f, sum]; } r -= l[i]; }
      return [p[0][0], p[0][1], p[0][2] || 0, sum];
    }
    function wegZeichnen(w, aktiv) {
      cx.save(); cx.lineJoin = 'round'; cx.lineCap = 'round';
      cx.strokeStyle = aktiv ? tf.leise : tf.linie; cx.lineWidth = w.art === 'luft' ? 1.6 : Math.max(2, k * 0.13);
      if (w.art === 'daten') { cx.lineWidth = 1.6; cx.setLineDash([4, 5]); }
      cx.globalAlpha = aktiv ? 0.9 : 0.55;
      cx.beginPath(); w.p.forEach(function (p, i) { const q = P(p[0], p[1], p[2]); if (i) cx.lineTo(q[0], q[1]); else cx.moveTo(q[0], q[1]); }); cx.stroke(); cx.restore();
    }
    function paket(p, art) {
      const f = rgb(FLUSS[art] || FLUSS.klar), g = 0.34, z = p[2] + 0.06;
      quader(p[0] - g / 2, p[1] - g / 2, z, g, g, g, { oben: misch(f, [255, 255, 255], 0.3), links: f, rechts: misch(f, [0, 0, 0], 0.3), rand: 'rgba(0,0,0,.25)' });
      const m = P(p[0], p[1], z + g), r = Math.max(2, k * 0.12);
      if (art === 'zu') {   // kleines Schloss über dem Paket
        const y = m[1] - r * 2.4; cx.strokeStyle = css(f); cx.lineWidth = Math.max(1.4, r * 0.5); cx.beginPath(); cx.arc(m[0], y, r * 0.8, Math.PI, 0); cx.stroke(); cx.fillStyle = css(f); cx.fillRect(m[0] - r * 1.15, y, r * 2.3, r * 1.7);
      } else if (art === 'boese') {
        const y = m[1] - r * 1.8; linie([m[0] - r, y - r], [m[0] + r, y + r], css(f), 2.2); linie([m[0] + r, y - r], [m[0] - r, y + r], css(f), 2.2);
      }
    }
    function schilder() {
      const s = sz.schritte[nr], liste = [], g = W < 520 ? 11 : 13;
      cx.font = '600 ' + g + 'px ' + tf.schrift;
      sz.teile.forEach(function (t) {
        const z = zust[t.id]; if (z.an < 0.5 || z.a < 0.5) return;
        const name = s.name && s.name[t.id] !== undefined ? s.name[t.id] : t.name; if (!name) return;
        const p = spitze(t, z.h === undefined ? 1 : z.h), b = cx.measureText(name).width + 14;
        liste.push({ t: name, px: p[0], py: p[1], x: Math.max(2, Math.min(W - b - 2, p[0] - b / 2)), y: p[1] - g - 22, b: b, h: g + 9, rot: z.rot > 0.5, gut: z.gut > 0.5 });
      });
      liste.sort(function (a, b) { return b.y - a.y; });
      const fertig = [];
      liste.forEach(function (l) {
        for (let n = 0; n < 40; n++) {
          const c = fertig.filter(function (m) { return l.x < m.x + m.b + 3 && l.x + l.b + 3 > m.x && l.y < m.y + m.h + 3 && l.y + l.h + 3 > m.y; })[0];
          if (!c) break; l.y = c.y - l.h - 4;
        }
        l.y = Math.max(2, l.y); fertig.push(l);
      });
      fertig.forEach(function (l) { linie([Math.max(l.x + 4, Math.min(l.x + l.b - 4, l.px)), l.y + l.h], [l.px, l.py - 2], tf.leise, 1); });
      fertig.forEach(function (l) {
        cx.fillStyle = l.rot ? '#B93424' : l.gut ? '#237147' : tf.flaeche; cx.strokeStyle = l.rot ? '#B93424' : l.gut ? '#237147' : tf.linie; cx.lineWidth = 1;
        const r = 6; cx.beginPath(); cx.moveTo(l.x + r, l.y); cx.arcTo(l.x + l.b, l.y, l.x + l.b, l.y + l.h, r); cx.arcTo(l.x + l.b, l.y + l.h, l.x, l.y + l.h, r); cx.arcTo(l.x, l.y + l.h, l.x, l.y, r); cx.arcTo(l.x, l.y, l.x + l.b, l.y, r); cx.closePath(); cx.fill(); cx.stroke();
        cx.fillStyle = l.rot || l.gut ? '#FFFFFF' : css(tf.text); cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(l.t, l.x + 7, l.y + l.h / 2 + 0.5);
      });
    }
    function zeichne() {
      if (!sz) return;
      farben(); groesse(); cx.clearRect(0, 0, W, H);
      const b = sz.boden, s = sz.schritte[nr];
      flaeche([P(b[0], b[3], 0), P(b[2], b[3], 0), P(b[2], b[3], -0.22), P(b[0], b[3], -0.22)], misch(tf.grund, tf.text, 0.14));
      flaeche([P(b[2], b[1], 0), P(b[2], b[3], 0), P(b[2], b[3], -0.22), P(b[2], b[1], -0.22)], misch(tf.grund, tf.text, 0.2));
      flaeche([P(b[0], b[1], 0), P(b[2], b[1], 0), P(b[2], b[3], 0), P(b[0], b[3], 0)], misch(tf.grund, tf.text, 0.05));
      for (let x = Math.ceil(b[0]); x < b[2]; x++) linie(P(x, b[1], 0), P(x, b[3], 0), tf.linieLeise, 1);
      for (let y = Math.ceil(b[1]); y < b[3]; y++) linie(P(b[0], y, 0), P(b[2], y, 0), tf.linieLeise, 1);
      const aktiv = {}; (s.fluss || []).forEach(function (f) { aktiv[f.w] = true; });
      const wege = {}; sz.wege.forEach(function (w) { wege[w.id] = w; if ((!w.versteckt || aktiv[w.id]) && w.art !== 'luft') wegZeichnen(w, aktiv[w.id]); });
      const liste = sz.teile.map(function (t) { return { tiefe: tiefe(t) + (t.z || 0) * 0.01 - (t.hinten || 0), f: function () { teilZeichnen(t); } }; });
      (s.fluss || []).forEach(function (f) {
        const w = wege[f.w]; if (!w) return; const n = f.n || 2;
        for (let i = 0; i < n; i++) {
          const l = punktAuf(w.p, 0)[3] || 1; let a = (zeit * 1.5 / Math.max(1.5, l) + i / n) % 1; if (f.r) a = 1 - a;
          const p = punktAuf(w.p, a); liste.push({ tiefe: p[0] + p[1] + p[2] * 2, f: function () { paket(p, f.f); } });
        }
      });
      liste.sort(function (a, c) { return a.tiefe - c.tiefe; }).forEach(function (l) { l.f(); });
      sz.wege.forEach(function (w) { if (w.art === 'luft') wegZeichnen(w, aktiv[w.id]); });
      schilder();
    }
    function bild(t) {
      lauf = 0; if (pause || !sichtbar || document.hidden || !sz) return;
      const dt = letzte ? Math.min(0.05, (t - letzte) / 1000) : 0; letzte = t; zeit += dt;
      naehern(dt); zeichne(); an();
    }
    function an() { if (!lauf && !pause && sichtbar && !document.hidden) lauf = requestAnimationFrame(bild); }
    function neu() { if (!sz) return; if (pause) setzeSofort(); zeichne(); letzte = 0; an(); }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { sichtbar = e[e.length - 1].isIntersecting; letzte = 0; an(); }).observe(cv);
    document.addEventListener('visibilitychange', function () { letzte = 0; an(); });
    document.addEventListener('themawechsel', neu);
    window.addEventListener('resize', neu);
    window.addEventListener('beforeprint', function () { if (sz) { setzeSofort(); zeichne(); } });
    return {
      szene: function (s, i) { sz = s; nr = i || 0; setzeSofort(); neu(); },
      schritt: function (i) { nr = i; neu(); },
      pause: function (ja) { pause = ja; neu(); },
      neu: neu
    };
  }
  window.IsoBild = { starte: starte, FLUSS: FLUSS };
})();
