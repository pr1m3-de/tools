/*
 * Kleine 3D-Vorschau für Rechnerseiten: Modell auf dem Druckbett, von unten nach oben wachsend
 * =============================================================================================
 * const V = Vorschau3D.bauen();            // null ohne WebGL
 * V.netz(pos) / V.wege(strecke)            // Dreiecke bzw. Druckwege in mm, Z oben; wird auf das Bett gestellt
 * V.bild(b, h, { gier, nick, bis, farbe, skal, bett: [x, y], plaetze: [[x, y]], ueberhang, linie }) -> Canvas
 *   bis: Anteil der Höhe 0…1;  ueberhang: Neigung in Grad, unter der Flächen markiert werden (0 = aus)
 *   Farben als [r, g, b] mit 0…1. Das Ergebnis mit drawImage in das eigene Canvas zeichnen.
 */
(function () {
  'use strict';
  const VS = 'attribute vec3 p;attribute vec3 n;uniform mat4 m;uniform vec3 v;uniform float s;varying vec3 q;varying vec3 k;void main(){q=p*s;k=n;gl_Position=m*vec4(q+v,1.);}';
  const FS = 'precision mediump float;varying vec3 q;varying vec3 k;uniform vec3 f;uniform float z;uniform float art;uniform float u;uniform vec3 l;' +
    'void main(){if(q.z>z)discard;if(art>1.5){gl_FragColor=vec4(f,1.);return;}if(art>.5){gl_FragColor=vec4(f*(.55+.45*clamp(q.z/max(z,.001),0.,1.)),1.);return;}' +
    'if(!gl_FrontFacing){gl_FragColor=vec4(mix(f,vec3(1.),.45),1.);return;}vec3 a=normalize(k);float d=.42+.45*max(dot(a,l),0.)+.18*max(a.z,0.);vec3 c=f;if(u>0.&&-a.z>u&&q.z>.4)c=mix(c,vec3(.95,.35,.1),.75);gl_FragColor=vec4(c*d,1.);}';
  function bauen() {
    const cv = document.createElement('canvas'); let gl = null;
    try { gl = cv.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch (e) { gl = null; }
    if (!gl) return null;
    let P = null, A = {}, U = {}, puffer = [], daten = null, verloren = false;
    function schatten(art, t) { const s = gl.createShader(art); gl.shaderSource(s, t); gl.compileShader(s); return s; }
    function einrichten() {
      P = gl.createProgram(); gl.attachShader(P, schatten(gl.VERTEX_SHADER, VS)); gl.attachShader(P, schatten(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P);
      if (!gl.getProgramParameter(P, gl.LINK_STATUS)) return false;
      ['p', 'n'].forEach(function (k) { A[k] = gl.getAttribLocation(P, k); }); ['m', 'v', 's', 'f', 'z', 'art', 'u', 'l'].forEach(function (k) { U[k] = gl.getUniformLocation(P, k); });
      return true;
    }
    if (!einrichten()) return null;
    cv.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); verloren = true; });
    cv.addEventListener('webglcontextrestored', function () { verloren = !einrichten(); puffer = []; if (daten) laden(daten); });
    const bettPuffer = gl.createBuffer();
    function laden(d) {
      daten = d; puffer.forEach(function (b) { gl.deleteBuffer(b); }); puffer = [];
      [d.pos, d.nor].forEach(function (a) { if (!a) return; const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); puffer.push(b); });
    }
    // Mitte des Grundrisses auf 0/0, Unterkante auf 0
    function stellen(roh) {
      const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; let i, k;
      for (i = 0; i < roh.length; i += 3) for (k = 0; k < 3; k++) { const w = roh[i + k]; if (w < a[k]) a[k] = w; if (w > b[k]) b[k] = w; }
      const v = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, a[2]], pos = new Float32Array(roh.length);
      for (i = 0; i < roh.length; i += 3) for (k = 0; k < 3; k++) pos[i + k] = roh[i + k] - v[k];
      return { pos: pos, mass: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n: roh.length / 3 };
    }
    function netz(roh) {
      const d = stellen(roh), p = d.pos, nor = new Float32Array(p.length);
      for (let i = 0; i + 8 < p.length; i += 9) {
        const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
        for (let k = 0; k < 9; k += 3) { nor[i + k] = x / l; nor[i + k + 1] = y / l; nor[i + k + 2] = z / l; }
      }
      d.nor = nor; laden(d);
    }
    function mal(a, b) { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; r[i * 4 + j] = s; } return r; }
    function bild(b, h, o) {
      if (verloren || !daten) return null;
      const B = Math.max(1, Math.round(b)), H = Math.max(1, Math.round(h)); if (cv.width !== B || cv.height !== H) { cv.width = B; cv.height = H; }
      const m = daten.mass, s = o.skal || 1, orte = o.plaetze && o.plaetze.length ? o.plaetze : [[0, 0]];
      let rx = m[0] * s / 2, ry = m[1] * s / 2; orte.forEach(function (q) { rx = Math.max(rx, Math.abs(q[0]) + m[0] * s / 2); ry = Math.max(ry, Math.abs(q[1]) + m[1] * s / 2); });
      const hz = m[2] * s, R = Math.max(1e-3, Math.hypot(rx, ry, hz / 2)), fov = 0.6, asp = B / H, D = R / Math.sin(fov / 2) / Math.min(1, asp) * 1.02;
      const cn = Math.cos(o.nick), sn = Math.sin(o.nick), cg = Math.cos(o.gier), sg = Math.sin(o.gier), vor = [-cn * sg, cn * cg, -sn], re = [cg, sg, 0], ho = [re[1] * vor[2], -re[0] * vor[2], re[0] * vor[1] - re[1] * vor[0]], a = [-vor[0] * D, -vor[1] * D, hz / 2 - vor[2] * D];
      const pkt = function (q) { return q[0] * a[0] + q[1] * a[1] + q[2] * a[2]; };
      const sicht = new Float32Array([re[0], ho[0], -vor[0], 0, re[1], ho[1], -vor[1], 0, re[2], ho[2], -vor[2], 0, -pkt(re), -pkt(ho), pkt(vor), 1]);
      const weit = Math.max(R, o.bett ? Math.hypot(o.bett[0], o.bett[1]) : 0), n = Math.max(D * 0.05, D - weit * 1.5), f = D + weit * 2, t = 1 / Math.tan(fov / 2);
      const M = mal(new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]), sicht);
      gl.viewport(0, 0, B, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.useProgram(P);
      gl.uniformMatrix4fv(U.m, false, M); gl.uniform3f(U.l, 0.35 * cg + 0.5 * sg, 0.35 * sg - 0.5 * cg, 0.79);
      gl.enableVertexAttribArray(A.p);
      // Bett: Raster alle 10 oder 50 mm
      if (o.bett) {
        const x = o.bett[0] / 2, y = o.bett[1] / 2, w = Math.max(x, y) > 600 ? 100 : Math.max(x, y) > 60 ? 20 : 5, l = [];
        for (let i = 0; i <= Math.floor(x / w); i++) [i, -i].forEach(function (j) { l.push(j * w, -y, 0, j * w, y, 0); });
        for (let i = 0; i <= Math.floor(y / w); i++) [i, -i].forEach(function (j) { l.push(-x, j * w, 0, x, j * w, 0); });
        l.push(-x, -y, 0, x, -y, 0, x, -y, 0, x, y, 0, x, y, 0, -x, y, 0, -x, y, 0, -x, -y, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bettPuffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(l), gl.DYNAMIC_DRAW); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 0, 0);
        gl.disableVertexAttribArray(A.n); gl.vertexAttrib3f(A.n, 0, 0, 1);
        gl.uniform1f(U.art, 2); gl.uniform1f(U.s, 1); gl.uniform1f(U.z, 1e9); gl.uniform3f(U.v, 0, 0, -0.002 * D); gl.uniform3fv(U.f, o.linie); gl.drawArrays(gl.LINES, 0, l.length / 3);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, puffer[0]); gl.vertexAttribPointer(A.p, 3, gl.FLOAT, false, 0, 0);
      if (puffer[1]) { gl.enableVertexAttribArray(A.n); gl.bindBuffer(gl.ARRAY_BUFFER, puffer[1]); gl.vertexAttribPointer(A.n, 3, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(A.n); gl.vertexAttrib3f(A.n, 0, 0, 1); }
      gl.uniform1f(U.art, daten.nor ? 0 : 1); gl.uniform1f(U.s, s); gl.uniform1f(U.z, hz * Math.max(0, Math.min(1.001, o.bis)) + 1e-4 * hz); gl.uniform1f(U.u, o.ueberhang ? Math.cos(o.ueberhang * Math.PI / 180) : 0); gl.uniform3fv(U.f, o.farbe);
      orte.forEach(function (q) { gl.uniform3f(U.v, q[0], q[1], 0); gl.drawArrays(daten.nor ? gl.TRIANGLES : gl.LINES, 0, daten.n); });
      return cv;
    }
    return { netz: netz, wege: function (s) { laden(stellen(s)); }, bild: bild, dreiecke: function () { return daten && daten.nor ? daten.n / 3 : 0; } };
  }
  window.Vorschau3D = { bauen: bauen };
})();
