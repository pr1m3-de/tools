/*
 * 3D-Druck: Gewicht, Druckzeit und Kosten aus einem Netz schätzen
 * =================================================================
 * Gemeinsam für den Druckkosten-Rechner (geld/3d-druck-kosten.html) und den 3D-Betrachter; läuft auch in Node.
 *
 * Druck3D.analysiere(teile, faktor) -> Profil oder null
 *   teile:  [{ pos: Float32Array }] Dreiecke hintereinander, Z oben;  faktor: Dateieinheit -> mm
 *   Profil: { x, y, z (mm), v (mm³), o (mm²), a: [mm²], p: [mm], auf: [[mm²]], ab: [[mm²]], st: [mm³], kon: [mm²] }
 *     a, p:    mittlerer Querschnitt und Umfang in N gleich hohen Scheiben
 *     auf, ab: nach oben und unten zeigende Flächen (Grundrissmaß) je Scheibe und Neigungsklasse
 *     st, kon: Raum unter Überhängen (mm³) und ihr Grundriss (mm²), nach Neigung gegen die Waagerechte (0–10°, … 80–90°)
 *   Das Profil ist klein und gerundet: Es lässt sich merken, teilen und ergibt überall dieselben Zahlen.
 * Druck3D.ausMassen({ x, y, z, v, o }) -> Profil eines gleichmäßigen Körpers, wenn kein Netz da ist
 * Druck3D.lesen(text) / Druck3D.schreiben(profil) -> geprüft aus Text / als kurzer Text
 * Druck3D.druck(e, profil) -> Gewicht und Zeit eines Teils;  Druck3D.kosten(e, d) -> Kosten und Preise
 * Druck3D.VORGABEN, GRENZEN, pruefe(o): Startwerte, erlaubte Bereiche, streng geprüfte Einstellungen
 */
(function (wurzel) {
  'use strict';
  const N = 48, UNTER = 4, KLASSEN = 4;
  const RAND = [8, 25, 45, 65], TAN = [4, 16, 35, 55].map(function (g) { return Math.tan(g * Math.PI / 180); });

  // Dichte in g/cm³: übliche Werte aus Datenblättern, im Rechner änderbar
  const STOFFE = {
    pla: ['PLA', 1.24], petg: ['PETG', 1.27], abs: ['ABS', 1.04], asa: ['ASA', 1.07], tpu: ['TPU (flexibel)', 1.21], pc: ['PC', 1.2],
    pa: ['PA (Nylon)', 1.12], pp: ['PP', 0.9], hips: ['HIPS', 1.04], pva: ['PVA (wasserlöslich)', 1.23], placf: ['PLA mit Kohlefaser', 1.29], petgcf: ['PETG mit Kohlefaser', 1.3], pacf: ['PA mit Kohlefaser', 1.2], holz: ['PLA mit Holz', 1.15], harz: ['Standardharz', 1.12], eigen: ['eigener Wert', 0]
  };
  // Tempo in mm/s, Beschleunigung in mm/s², größter Volumenstrom in mm³/s, Leistung in W
  const DRUCKER = {
    ruhig: { name: 'langsam und leise', vWand: 40, vHaut: 40, vFuell: 60, vErst: 25, beschl: 1000, fluss: 10, watt: 110 },
    normal: { name: 'normal', vWand: 80, vHaut: 100, vFuell: 120, vErst: 50, beschl: 3000, fluss: 14, watt: 130 },
    schnell: { name: 'schnell', vWand: 200, vHaut: 220, vFuell: 270, vErst: 50, beschl: 8000, fluss: 21, watt: 160 }
  };
  // Startwert, kleinster und größter erlaubter Wert; Texte: Liste der erlaubten Werte
  const FELDER = {
    quelle: ['modell', ['modell', 'bekannt']], verfahren: ['fdm', ['fdm', 'harz']],
    v: [20, 0.001, 1e6], o: [80, 0.01, 1e7], x: [50, 0.1, 5000], y: [50, 0.1, 5000], z: [50, 0.05, 5000], skal: [100, 1, 2000],
    gBek: [30, 0.01, 1e5], hBek: [2, 0.01, 2000],
    stoff: ['pla', Object.keys(STOFFE)], dichte: [1.24, 0.3, 12], rolle: [20, 0, 5000], rolleG: [1000, 10, 25000], durchm: [1.75, 1, 4],
    flasche: [30, 0, 5000], flascheMl: [1000, 10, 25000],
    bahn: [0.45, 0.1, 3], schicht: [0.2, 0.02, 2], waende: [2, 0, 50], decke: [5, 0, 200], boden: [4, 0, 200], fuell: [15, 0, 100],
    stuetz: ['aus', ['aus', 'an']], winkel: [40, 0, 80], stDichte: [12, 1, 100], rand: [0, 0, 50],
    farben: [0, 0, 20000], spuel: [0.6, 0, 50], wechselZeit: [60, 0, 1800],
    drucker: ['normal', ['ruhig', 'normal', 'schnell', 'eigen']], vWand: [80, 1, 2000], vHaut: [100, 1, 2000], vFuell: [120, 1, 2000], vErst: [50, 1, 2000], beschl: [3000, 50, 100000], fluss: [14, 0.2, 500], schichtMin: [8, 0, 120], heiz: [5, 0, 240],
    harzWand: [0, 0, 50], harzStuetz: [15, 0, 300], belicht: [2.5, 0.1, 300], hub: [6, 0, 60], bodenN: [5, 0, 100], bodenS: [30, 0.1, 600],
    bx: [250, 10, 5000], by: [250, 10, 5000], bz: [250, 10, 5000], luft: [5, 0, 200],
    menge: [1, 1, 100000], jePlatte: [1, 1, 10000],
    watt: [130, 0, 20000], strom: [37, 0, 300], preisD: [500, 0, 1e6], lebenH: [5000, 1, 200000], wartung: [0.05, 0, 500],
    ruest: [5, 0, 1440], nach: [3, 0, 1440], einmal: [0, 0, 60000], lohn: [15, 0, 500],
    hilfs: [0, 0, 1000], fehl: [5, 0, 90], gemein: [0, 0, 500], gewinn: [20, 0, 1000], versand: [0, 0, 10000], mindest: [0, 0, 100000], ust: [19, 0, 30]
  };
  const GANZ = { waende: 1, decke: 1, boden: 1, farben: 1, bodenN: 1, menge: 1, jePlatte: 1 };
  const VORGABEN = {}, GRENZEN = {};
  Object.keys(FELDER).forEach(function (k) { const f = FELDER[k]; VORGABEN[k] = f[0]; GRENZEN[k] = Array.isArray(f[1]) ? f[1] : [f[1], f[2]]; });
  function kopie(o) { return JSON.parse(JSON.stringify(o)); }
  function pruefe(o) {
    const e = kopie(VORGABEN); e.extra = [];
    if (!o || typeof o !== 'object') return e;
    Object.keys(FELDER).forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(o, k)) return;
      const w = o[k], g = GRENZEN[k];
      if (typeof VORGABEN[k] === 'string') { if (g.indexOf(w) >= 0) e[k] = w; }
      else if (typeof w === 'number' && isFinite(w) && w >= g[0] && w <= g[1]) e[k] = GANZ[k] ? Math.round(w) : w;
    });
    if (Array.isArray(o.extra)) o.extra.slice(0, 30).forEach(function (z) { if (z && z.menge >= 0 && z.menge <= 1e6 && z.preis >= 0 && z.preis <= 1e6) e.extra.push({ name: String(z.name).slice(0, 40), menge: +z.menge, preis: +z.preis }); });
    return e;
  }

  // ---------------------------------------------------------------- Netz auswerten
  function rund(w) { return w ? Number(w.toPrecision(4)) : 0; }
  function klasse(grad) { for (let i = 0; i < KLASSEN; i++) if (grad < RAND[i]) return i; return -1; }
  function analysiere(teile, faktor) {
    const f = faktor || 1, netze = teile.filter(function (t) { return t && t.pos && t.pos.length >= 9 && !t.punkte; }).map(function (t) { return t.pos; });
    let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity, v6 = 0;
    netze.forEach(function (p) {
      const n = p.length - p.length % 9;
      for (let i = 0; i < n; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; }
    });
    const X = (bx - ax) * f, Y = (by - ay) * f, Z = (bz - az) * f;
    if (!(X > 0 && Y > 0 && Z > 0) || !isFinite(X + Y + Z)) return null;
    const mx = (ax + bx) / 2, my = (ay + by) / 2;
    netze.forEach(function (p) {
      for (let i = 0; i + 8 < p.length; i += 9) {
        const x1 = p[i] - mx, y1 = p[i + 1] - my, z1 = p[i + 2] - az, x2 = p[i + 3] - mx, y2 = p[i + 4] - my, z2 = p[i + 5] - az, x3 = p[i + 6] - mx, y3 = p[i + 7] - my, z3 = p[i + 8] - az;
        v6 += x1 * (y2 * z3 - z2 * y3) - y1 * (x2 * z3 - z2 * x3) + z1 * (x2 * y3 - y2 * x3);
      }
    });
    const dreh = v6 < 0 ? -1 : 1, V = Math.abs(v6) / 6 * f * f * f, dz = Z / N, E = N * UNTER, de = Z / E;
    const a = new Float64Array(N), p = new Float64Array(N), auf = [], ab = [], st = new Float64Array(9), kon = new Float64Array(9);
    for (let k = 0; k < KLASSEN; k++) { auf.push(new Float64Array(N)); ab.push(new Float64Array(N)); }
    let O = 0, seite = 0;
    // Säulen für den Raum unter Überhängen: Raster über dem Grundriss
    const g = Math.sqrt(X * Y / 26000), nx = Math.min(1200, Math.max(1, Math.ceil(X / g))), ny = Math.min(1200, Math.max(1, Math.ceil(Y / g))), gx = X / nx, gy = Y / ny;
    let hz = new Float32Array(1 << 17), hc = new Int32Array(1 << 17), hk = new Int8Array(1 << 17), nh = 0;
    netze.forEach(function (q) {
      for (let i = 0; i + 8 < q.length; i += 9) {
        const x1 = (q[i] - ax) * f, y1 = (q[i + 1] - ay) * f, z1 = (q[i + 2] - az) * f, x2 = (q[i + 3] - ax) * f, y2 = (q[i + 4] - ay) * f, z2 = (q[i + 5] - az) * f, x3 = (q[i + 6] - ax) * f, y3 = (q[i + 7] - ay) * f, z3 = (q[i + 8] - az) * f;
        const ux = x2 - x1, uy = y2 - y1, uz = z2 - z1, vx = x3 - x1, vy = y3 - y1, vz = z3 - z1;
        let kx = (uy * vz - uz * vy) * dreh, ky = (uz * vx - ux * vz) * dreh, kz = (ux * vy - uy * vx) * dreh; const l = Math.sqrt(kx * kx + ky * ky + kz * kz);
        if (!(l > 0)) continue;
        const F = l / 2, quer = Math.sqrt(kx * kx + ky * ky); kx /= l; ky /= l; kz /= l; O += F; seite += quer / 2;
        const lo = Math.min(z1, z2, z3), hi = Math.max(z1, z2, z3), grad = Math.acos(Math.min(1, Math.abs(kz))) * 180 / Math.PI;
        // Schnitt mit den Ebenen der Scheiben: Umfang und Fläche (Randintegral)
        if (quer > 0) {
          const e0 = Math.max(0, Math.ceil(lo / de - 0.5)), e1 = Math.min(E - 1, Math.ceil(hi / de - 0.5) - 1);
          for (let e = e0; e <= e1; e++) {
            const h = (e + 0.5) * de; let n = 0, sx = 0, sy = 0, tx = 0, ty = 0;
            for (let j = 0; j < 3; j++) {
              const pz = j === 0 ? z1 : j === 1 ? z2 : z3, rz = j === 0 ? z2 : j === 1 ? z3 : z1;
              if ((pz <= h) === (rz <= h)) continue;
              const px = j === 0 ? x1 : j === 1 ? x2 : x3, py = j === 0 ? y1 : j === 1 ? y2 : y3, rx = j === 0 ? x2 : j === 1 ? x3 : x1, ry = j === 0 ? y2 : j === 1 ? y3 : y1, t = (h - pz) / (rz - pz);
              if (n++) { tx = px + t * (rx - px); ty = py + t * (ry - py); } else { sx = px + t * (rx - px); sy = py + t * (ry - py); }
            }
            if (n < 2) continue;
            const s = Math.floor(e / UNTER), c = (sx - X / 2) * (ty - Y / 2) - (tx - X / 2) * (sy - Y / 2);
            p[s] += Math.hypot(tx - sx, ty - sy) / UNTER;
            a[s] += ((tx - sx) * -ky + (ty - sy) * kx >= 0 ? c : -c) / 2 / UNTER;
          }
        }
        // Deck- und Bodenflächen im Grundriss
        const kl = klasse(grad);
        if (kl >= 0) {
          const s0 = Math.min(N - 1, Math.floor(lo / dz)), s1 = Math.max(s0, Math.min(N - 1, Math.ceil(hi / dz) - 1)), w = F * Math.abs(kz) / (s1 - s0 + 1), ziel = (kz > 0 ? auf : ab)[kl];
          for (let s = s0; s <= s1; s++) ziel[s] += w;
        }
        // Treffer im Säulenraster
        const det = ux * vy - uy * vx; if (Math.abs(kz) < 1e-6 || !det) continue;
        const i0 = Math.max(0, Math.ceil(Math.min(x1, x2, x3) / gx - 0.5037)), i1 = Math.min(nx - 1, Math.floor(Math.max(x1, x2, x3) / gx - 0.5037)), j0 = Math.max(0, Math.ceil(Math.min(y1, y2, y3) / gy - 0.4971)), j1 = Math.min(ny - 1, Math.floor(Math.max(y1, y2, y3) / gy - 0.4971));
        for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
          const dx = (k + 0.5037) * gx - x1, dy = (j + 0.4971) * gy - y1, s = (dx * vy - dy * vx) / det, t = (ux * dy - uy * dx) / det;
          if (s < 0 || t < 0 || s + t > 1) continue;
          if (nh === hz.length) { const m = nh * 2, b1 = new Float32Array(m), b2 = new Int32Array(m), b3 = new Int8Array(m); b1.set(hz); b2.set(hc); b3.set(hk); hz = b1; hc = b2; hk = b3; }
          hz[nh] = z1 + s * uz + t * vz; hc[nh] = j * nx + k; hk[nh++] = kz > 0 ? 100 : Math.min(8, Math.floor(grad / 10));
        }
      }
    });
    // Treffer je Säule von unten nach oben: Abstand zwischen Körper oder Bett und dem nächsten Überhang
    const start = new Uint32Array(nx * ny + 1), reihe = new Uint32Array(nh);
    for (let i = 0; i < nh; i++) start[hc[i] + 1]++;
    for (let i = 0; i < nx * ny; i++) start[i + 1] += start[i];
    const platz = start.slice(); for (let i = 0; i < nh; i++) reihe[platz[hc[i]]++] = i;
    for (let c = 0; c < nx * ny; c++) {
      if (start[c + 1] - start[c] < 2) continue;
      const l = Array.prototype.slice.call(reihe.subarray(start[c], start[c + 1])).sort(function (m, n) { return hz[m] - hz[n] || hk[n] - hk[m]; });
      let tiefe = 0, zuletzt = 0;
      for (let i = 0; i < l.length; i++) {
        if (hk[l[i]] < 100) { if (tiefe++ === 0 && hz[l[i]] - zuletzt > 0.02 * dz + 0.05) { st[hk[l[i]]] += (hz[l[i]] - zuletzt) * gx * gy; kon[hk[l[i]]] += gx * gy; } }
        else { if (tiefe > 0) tiefe--; if (!tiefe) zuletzt = hz[l[i]]; }
      }
    }
    // Summen exakt halten: die Scheiben sind Stichproben, Volumen und Seitenfläche kommen aus dem ganzen Netz
    let sa = 0, sp = 0; for (let i = 0; i < N; i++) { a[i] = Math.max(0, a[i]); sa += a[i] * dz; sp += p[i] * dz; }
    const fa = sa > 0 ? V / sa : 0, fp = sp > 0 ? seite / sp : 0, r = function (l) { return Array.prototype.map.call(l, rund); };
    if (!(V > 0)) return null;
    return { x: rund(X), y: rund(Y), z: rund(Z), v: rund(V), o: rund(O), a: r(a).map(function (w) { return rund(w * fa); }), p: r(p).map(function (w) { return rund(w * fp); }), auf: auf.map(r), ab: ab.map(r), st: r(st), kon: r(kon) };
  }

  // Ersatz ohne Netz: Säule mit gleichem Volumen, gleicher Oberfläche und Höhe
  function ausMassen(m) {
    const A = m.v / m.z, P = Math.max(2 * Math.sqrt(Math.PI * A), (m.o - 2 * A) / m.z), voll = function (w) { return Array.apply(null, Array(N)).map(function () { return w; }); };
    const leer = function () { return [voll(0), voll(0), voll(0), voll(0)]; }, auf = leer(), ab = leer(); auf[0][N - 1] = A; ab[0][0] = A;
    return { x: m.x, y: m.y, z: m.z, v: m.v, o: m.o, a: voll(A), p: voll(P), auf: auf, ab: ab, st: [0, 0, 0, 0, 0, 0, 0, 0, 0], kon: [0, 0, 0, 0, 0, 0, 0, 0, 0], ersatz: true };
  }
  function schreiben(p) { return p ? JSON.stringify([p.x, p.y, p.z, p.v, p.o].concat([p.a, p.p], p.auf, p.ab, [p.st, p.kon])).replace(/([\[,])0(?=[,\]])/g, '$1').replace(/,+\]/g, ']') : ''; }
  function lesen(t) {
    if (typeof t !== 'string' || !t || t.length > 40000 || !/^\[[\d.,e+\-\[\]]*\]$/.test(t)) return null;
    const teile = t.slice(1, -1).split('['), kopf = teile[0].split(',').slice(0, 5).map(Number);
    if (teile.length !== 5 + 2 * KLASSEN || kopf.length !== 5 || kopf.some(function (w) { return !isFinite(w) || w <= 0 || w > 1e12; })) return null;
    const liste = function (s, n) { const l = s.split(']')[0].split(','), z = []; for (let i = 0; i < n; i++) { const w = Number(l[i] || 0); z.push(isFinite(w) && w >= 0 && w < 1e12 ? w : 0); } return z; };
    const r = { x: kopf[0], y: kopf[1], z: kopf[2], v: kopf[3], o: kopf[4], a: liste(teile[1], N), p: liste(teile[2], N), auf: [], ab: [], st: liste(teile[3 + 2 * KLASSEN], 9), kon: liste(teile[4 + 2 * KLASSEN], 9) };
    for (let k = 0; k < KLASSEN; k++) { r.auf.push(liste(teile[3 + k], N)); r.ab.push(liste(teile[3 + KLASSEN + k], N)); }
    return r;
  }

  // ---------------------------------------------------------------- Gewicht und Zeit eines Teils
  // Zeit für eine Strecke l aus Stücken der Länge s: anfahren, fahren, bremsen
  function fahrzeit(l, s, v, b) { if (!(l > 0)) return 0; s = Math.max(0.3, s); return l / s * (s >= v * v / b ? s / v + v / b : 2 * Math.sqrt(s / b)); }
  function druck(e, P) {
    const harz = e.verfahren === 'harz', s = e.skal / 100, s2 = s * s, s3 = s2 * s, Z = P.z * s, dz = Z / N, h = e.schicht;
    const r = { x: P.x * s, y: P.y * s, z: Z, v: P.v * s3, o: P.o * s2, schichten: Math.max(1, Math.ceil(Z / h - 1e-6)), wand: 0, haut: 0, innen: 0, stuetz: 0, rand: 0, scheiben: [], harz: harz };
    const b = e.bahn, abstand = Math.max(b * 0.3, b - h * (1 - Math.PI / 4)), hoch = !harz;
    const W = hoch ? (e.waende ? b + (e.waende - 1) * abstand : 0) : e.harzWand, Td = hoch ? e.decke * h + (e.decke && e.fuell < 60 ? BRUECKE * h : 0) : e.harzWand, Tb = hoch ? e.boden * h : e.harzWand, voll = !hoch && !e.harzWand;
    // Querschnitt je Scheibe: Wände als Streifen am Umfang, der Rest ist Innenraum
    const innen = [], haut = []; let i, k;
    for (i = 0; i < N; i++) { const A = P.a[i] * s2, U = P.p[i] * s; innen.push(voll ? 0 : Math.max(0, Math.min(A, A - U * W + (U * W < A ? Math.PI * W * W : 0)))); haut.push(0); }
    // Decken und Böden: volle Schichten unter und über offenen Flächen; flach geneigte verdecken die Wände teilweise
    const verteile = function (vol, von, bis) {
      const u = Math.max(0, von), o = Math.min(Z, bis); if (!(vol > 0) || o <= u) return;
      for (let j = Math.floor(u / dz); j < N && j * dz < o; j++) { const t = Math.min(o, (j + 1) * dz) - Math.max(u, j * dz); if (t > 0) haut[j] += vol * t / (bis - von); }
    };
    if (!voll) for (k = 0; k < KLASSEN; k++) for (i = 0; i < N; i++) {
      const A = P.a[i] * s2, anteil = A > 0 ? innen[i] / A : 0;
      verteile(P.auf[k][i] * s2 * Math.max(0, Td - Math.max(0, W - SAUM) * TAN[k]) * anteil, (i + 1) * dz - Td, (i + 1) * dz);
      verteile(P.ab[k][i] * s2 * Math.max(0, Tb - Math.max(0, W - SAUM) * TAN[k]) * anteil, i * dz, i * dz + Tb);
    }
    const fuell = hoch ? e.fuell / 100 : 0, stAn = hoch && e.stuetz === 'an';
    let raum = 0, kontakt = 0; if (stAn) for (i = 0; i < 9; i++) { const g = Math.max(0, Math.min(1, (e.winkel - i * 10) / 10)); raum += P.st[i] * s3 * g; kontakt += P.kon[i] * s2 * g; }
    // dichte Kontaktschichten unter der Fläche, darunter ein lockeres Gitter
    const dicht = Math.min(raum, kontakt * KONTAKT * h); r.stuetz = dicht * 0.9 + (raum - dicht) * e.stDichte / 100;
    r.rand = hoch ? e.rand * h * (P.p[0] * s + Math.PI * e.rand) : 0;
    const q = b * h, tempo = function (v) { return Math.min(v, e.fluss / q); }, ql = Math.max(1e-6, b * h - h * h * (1 - Math.PI / 4)), nS = r.schichten / N;
    let sek = 0;
    for (i = 0; i < N; i++) {
      const A = P.a[i] * s2 * dz, I = innen[i] * dz, H = hoch && fuell > 0 && innen[i] < 20 ? I : Math.min(haut[i], I),   // kleine Flächen füllt der Slicer ganz
        leer = I - H, F = Math.min(leer, leer * fuell + (fuell > 0 && I > 0 ? ANBINDUNG * (1 - fuell) * P.p[i] * s * ql * nS * leer / I : 0)), w = A - I, S = r.stuetz / N, sz = { wand: w, haut: H, innen: F, stuetz: S, sek: 0 };
      if (hoch) {
        const sehne = P.p[i] > 0 ? Math.PI * P.a[i] / P.p[i] * s : 5, vw = tempo(e.vWand), vh = tempo(e.vHaut), vf = tempo(e.vFuell);
        let t = fahrzeit(w / ql, Math.max(2, Math.sqrt(P.a[i]) * s * 0.35), vw, e.beschl) + fahrzeit(H / ql, sehne, vh, e.beschl) + fahrzeit(F / ql, Math.max(2, sehne), vf, e.beschl) + fahrzeit(S / ql, 8, vf, e.beschl);
        t += nS * LEER;                                            // Schichtwechsel, Rückzug, Leerfahrten
        if (A > 0) t = Math.max(t, nS * e.schichtMin);             // Mindestzeit je Schicht zum Abkühlen
        if (i === 0) {
          // erste Schicht langsamer, dazu der Rand
          const v1 = tempo(e.vErst), m1 = A / dz * h * Math.min(1, (w + H + F) / A || 0), v0 = Math.max(1, (w + H + F) / Math.max(1e-6, w / vw + H / vh + F / vf));
          if (v1 < v0) t += m1 / ql * (1 / v1 - 1 / v0);
          t += fahrzeit(r.rand / ql, 20, v1, e.beschl);
        }
        sz.sek = t;
      } else sz.sek = nS * (e.belicht + e.hub);
      sek += sz.sek; r.wand += w; r.haut += H; r.innen += F; r.scheiben.push(sz);
    }
    if (harz) { r.stuetz = (r.wand + r.haut) * e.harzStuetz / 100; sek += Math.min(e.bodenN, r.schichten) * Math.max(0, e.bodenS - e.belicht); }
    else { r.spuel = e.farben * e.spuel * 1000 / e.dichte; sek += e.farben * e.wechselZeit; }
    r.sek = sek; r.material = r.wand + r.haut + r.innen + r.stuetz + r.rand; r.gramm = r.material / 1000 * e.dichte; r.sekPlatte = harz;
    return r;
  }
  // An einem quelloffenen Slicer abgeglichen: Leerfahrten je Schicht (s), dickere Brückenschicht über der Füllung,
  // Anbindung der Fülllinien an die Wand (Anteil des Umfangs), dichte Schichten unter gestützten Flächen, Überlappung voller Schichten mit der Wand (mm)
  const LEER = 1.6, BRUECKE = 0.35, ANBINDUNG = 0.38, KONTAKT = 1.8, SAUM = 0.6;
  // Gewicht und Zeit sind schon bekannt (aus dem Slicer oder G-Code)
  function bekannt(e, P) {
    const s = e.skal / 100, r = { x: P.x * s, y: P.y * s, z: P.z * s, v: P.v * s * s * s, o: P.o * s * s, schichten: 0, bekannt: true, gramm: e.gBek, sek: e.hBek * 3600, spuel: 0, harz: e.verfahren === 'harz', scheiben: [] };
    r.material = e.gBek / e.dichte * 1000; r.sekPlatte = r.harz; return r;
  }

  // ---------------------------------------------------------------- Kosten
  function anzahlPasst(e, d) {
    const l = e.luft, bx = d.x + (e.verfahren === 'harz' ? 0 : 2 * e.rand), by = d.y + (e.verfahren === 'harz' ? 0 : 2 * e.rand), zahl = function (a, b) { return bx <= a && by <= b ? Math.floor((a + l) / (bx + l) + 1e-9) * Math.floor((b + l) / (by + l) + 1e-9) : 0; };
    return d.z > e.bz + 1e-9 ? 0 : Math.max(zahl(e.bx, e.by), zahl(e.by, e.bx));
  }
  function kosten(e, d, menge) {
    const n = menge || e.menge, je = Math.min(e.jePlatte, n), drucke = Math.ceil(n / je - 1e-9), harz = e.verfahren === 'harz', k = { menge: n, je: je, drucke: drucke };
    k.spuelG = harz ? 0 : (d.spuel || 0) / 1000 * e.dichte;                                             // je Druck, unabhängig von der Teilezahl
    k.gGut = d.gramm * n + k.spuelG * drucke; k.f = 1 / (1 - e.fehl / 100); k.gramm = k.gGut * k.f;
    // Harz: Die Belichtung hängt nur von der Höhe ab, nicht von der Zahl der Teile auf der Platte
    const wechsel = harz || d.bekannt ? 0 : e.farben * e.wechselZeit;
    k.sekDruck = d.sekPlatte ? d.sek : (d.sek - wechsel) * n / drucke + wechsel; k.stunden = (k.sekDruck * drucke / 3600 + e.heiz / 60 * drucke) * k.f;
    k.jeGramm = harz ? e.flasche / (e.flascheMl * e.dichte) : e.rolle / e.rolleG; k.meter = harz ? 0 : k.gramm / e.dichte * 1000 / (Math.PI * e.durchm * e.durchm / 4) / 1000;
    k.material = k.gramm * k.jeGramm; k.kwh = k.stunden * e.watt / 1000; k.energie = k.kwh * e.strom / 100;
    k.jeStunde = e.preisD / e.lebenH + e.wartung; k.maschine = k.stunden * k.jeStunde;
    k.lohnStd = (e.ruest * drucke * k.f + e.nach * n + e.einmal) / 60; k.lohn = k.lohnStd * e.lohn;
    k.extra = (e.extra || []).reduce(function (s, z) { return s + z.menge * z.preis; }, 0) * n; k.hilfs = e.hilfs * drucke * k.f;
    k.herstell = k.material + k.energie + k.maschine + k.lohn + k.extra + k.hilfs; k.gemein = k.herstell * e.gemein / 100; k.selbst = k.herstell + k.gemein;
    k.gewinn = k.selbst * e.gewinn / 100; k.netto = Math.max(e.mindest, k.selbst + k.gewinn + e.versand); k.mindest = k.netto > k.selbst + k.gewinn + e.versand + 1e-9; k.ust = k.netto * e.ust / 100; k.brutto = k.netto + k.ust;
    return k;
  }

  // Lage eines Netzes ändern: um 90° kippen; achse 'x' oder 'y' (Z bleibt oben)
  function kippen(pos, achse) { const r = new Float32Array(pos.length); for (let i = 0; i < pos.length; i += 3) { if (achse === 'x') { r[i] = pos[i]; r[i + 1] = -pos[i + 2]; r[i + 2] = pos[i + 1]; } else { r[i] = pos[i + 2]; r[i + 1] = pos[i + 1]; r[i + 2] = -pos[i]; } } return r; }

  // Netze aus Formate3D.lesen in mm mit Z nach oben; teiler verkleinert große Bauwerke auf Druckgröße (1:teiler)
  const IN_MM = { mm: 1, cm: 10, m: 1000, 'in': 25.4 };
  function inMm(pos, einheit, oben, teiler) {
    const f = (IN_MM[einheit] || 1) / (teiler || 1), r = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) { r[i] = pos[i] * f; r[i + 1] = (oben === 'y' ? -pos[i + 2] : pos[i + 1]) * f; r[i + 2] = (oben === 'y' ? pos[i + 1] : pos[i + 2]) * f; }
    return r;
  }
  function massstab(groesse) { if (!(groesse > 1000)) return 1; const l = [5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 100000, 1e6, 1e7]; for (let i = 0; i < l.length; i++) if (groesse / l[i] <= 240) return l[i]; return 1e8; }

  // Beispiel: Stiftebecher, sechs Rippen, leicht verdreht, mit Boden und Kragen
  function beispiel() {
    const M = 72, S = 40, z = [], aussen = function (i, s) { const t = s / S, w = i / M * 2 * Math.PI, r = (27 + 5 * Math.pow(t, 3)) * (1 + 0.045 * Math.cos(6 * (w + t * 0.9))); return [r * Math.cos(w), r * Math.sin(w), t * 90]; };
    const innen = function (i, s) { const t = s / S, h = 3 + t * 87, a = aussen(i, h / 90 * S), r = Math.hypot(a[0], a[1]), k = (r - 3) / r; return [a[0] * k, a[1] * k, h]; };
    const dreieck = function (a, b, c) { z.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); };
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      for (let s = 0; s < S; s++) {
        const a = aussen(i, s), b = aussen(j, s), c = aussen(j, s + 1), d = aussen(i, s + 1); dreieck(a, b, c); dreieck(a, c, d);
        const f = innen(i, s), g = innen(j, s), h = innen(j, s + 1), k = innen(i, s + 1); dreieck(f, h, g); dreieck(f, k, h);
      }
      dreieck([0, 0, 0], aussen(j, 0), aussen(i, 0)); dreieck([0, 0, 3], innen(i, 0), innen(j, 0));
      dreieck(aussen(i, S), aussen(j, S), innen(j, S)); dreieck(aussen(i, S), innen(j, S), innen(i, S));
    }
    return new Float32Array(z);
  }

  const Druck = { analysiere: analysiere, ausMassen: ausMassen, schreiben: schreiben, lesen: lesen, druck: druck, bekannt: bekannt, kosten: kosten, anzahlPasst: anzahlPasst, kippen: kippen, inMm: inMm, massstab: massstab, beispiel: beispiel, pruefe: pruefe, VORGABEN: VORGABEN, GRENZEN: GRENZEN, STOFFE: STOFFE, DRUCKER: DRUCKER, SPEICHER: '3d-druck-einstellungen', SCHEIBEN: N };
  wurzel.Druck3D = Druck;
  if (typeof module !== 'undefined' && module.exports) module.exports = Druck;
})(typeof self !== 'undefined' ? self : this);
