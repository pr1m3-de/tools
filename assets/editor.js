/*
 * Gemeinsamer Kern für grafische Editoren auf Canvas
 * ==================================================
 * Editor.ansicht({ cv, zeichne, rahmen, min, max })
 *   Ansicht mit Zoom und Verschieben. Weltkoordinaten -> Bildschirm: px = x * s + ox.
 *   cv:      Canvas (bekommt DPR-Skalierung, füllt die Breite seines Elternelements)
 *   zeichne: function (cx) – zeichnet in Weltkoordinaten (Transformation ist gesetzt)
 *   rahmen:  function () -> [x0, y0, x1, y1] – Ausdehnung des Inhalts für „Einpassen“
 *   Rückgabe: { welt(ev), zoom(f, px, py), passen(), neu(), verschiebe(dx, dy), s(), gesten(), cx }
 *   Zwei Finger: zoomen und verschieben. Mausrad: mit Strg oder im Vollbild zoomen, sonst scrollt die Seite.
 *
 * Editor.verlauf({ holen, setzen, zurueck, vor, max })
 *   Rückgängig/Wiederholen über Schnappschüsse (Text). Nach jeder Änderung merke() aufrufen.
 *
 * Editor.tasten(app, { zurueck, vor, loeschen, esc })
 *   Tastenkürzel, solange kein Eingabefeld den Fokus hat und die App sichtbar ist.
 *
 * Editor.palettenZiehen(knopf, cv, ablegen)
 *   Baustein aus der Palette auf die Zeichenfläche ziehen; ablegen(ev) wird nur über dem Canvas gerufen.
 *   Ein normaler Klick bleibt ein Klick.
 */
(function () {
  'use strict';
  const DPR = function () { return Math.min(2, window.devicePixelRatio || 1); };

  function ansicht(o) {
    const cv = o.cv, cx = cv.getContext('2d');
    const A = { s: 1, ox: 20, oy: 20, w: 300, h: 200 };
    const min = o.min || 0.3, max = o.max || 3;
    function groesse() {
      const r = cv.getBoundingClientRect();
      const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height)), d = DPR();
      if (w !== A.w || h !== A.h || cv.width !== Math.round(w * d)) { A.w = w; A.h = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    }
    function neu() {
      groesse();
      const d = DPR();
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height);
      cx.setTransform(d * A.s, 0, 0, d * A.s, d * A.ox, d * A.oy);
      o.zeichne(cx);
    }
    function welt(ev) { const r = cv.getBoundingClientRect(); return [(ev.clientX - r.left - A.ox) / A.s, (ev.clientY - r.top - A.oy) / A.s]; }
    function zoom(f, px, py) {
      if (px === undefined) { px = A.w / 2; py = A.h / 2; }
      const s2 = Math.max(min, Math.min(max, A.s * f)), k = s2 / A.s;
      A.ox = px - (px - A.ox) * k; A.oy = py - (py - A.oy) * k; A.s = s2;
    }
    function passen() {
      groesse();
      const b = o.rahmen(), bw = Math.max(40, b[2] - b[0]), bh = Math.max(40, b[3] - b[1]), rand = 16;
      A.s = Math.max(min, Math.min(1.6, Math.min((A.w - 2 * rand) / bw, (A.h - 2 * rand) / bh)));
      A.ox = (A.w - bw * A.s) / 2 - b[0] * A.s; A.oy = (A.h - bh * A.s) / 2 - b[1] * A.s;
    }
    // Mausrad
    cv.addEventListener('wheel', function (ev) {
      const voll = document.documentElement.classList.contains('pl-voll-aktiv');
      if (!ev.ctrlKey && !voll) return;
      ev.preventDefault();
      const r = cv.getBoundingClientRect();
      if (ev.ctrlKey || Math.abs(ev.deltaY) > Math.abs(ev.deltaX) * 2) zoom(Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 0.05 : 0.0015)), ev.clientX - r.left, ev.clientY - r.top);
      else { A.ox -= ev.deltaX; A.oy -= ev.deltaY; }
      neu();
    }, { passive: false });
    // zwei Finger
    const finger = {}; let pinch = null;
    function zaehl() { return Object.keys(finger).length; }
    cv.addEventListener('pointerdown', function (ev) {
      finger[ev.pointerId] = [ev.clientX, ev.clientY];
      if (zaehl() === 2) {
        const p = Object.keys(finger).map(function (k) { return finger[k]; }), r = cv.getBoundingClientRect();
        pinch = { d: Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, mx: (p[0][0] + p[1][0]) / 2 - r.left, my: (p[0][1] + p[1][1]) / 2 - r.top };
      }
    }, true);
    cv.addEventListener('pointermove', function (ev) {
      if (!finger[ev.pointerId]) return;
      finger[ev.pointerId] = [ev.clientX, ev.clientY];
      if (pinch && zaehl() === 2) {
        const p = Object.keys(finger).map(function (k) { return finger[k]; }), r = cv.getBoundingClientRect();
        const d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, mx = (p[0][0] + p[1][0]) / 2 - r.left, my = (p[0][1] + p[1][1]) / 2 - r.top;
        A.ox += mx - pinch.mx; A.oy += my - pinch.my; zoom(d / pinch.d, mx, my);
        pinch = { d: d, mx: mx, my: my }; neu();
      }
    }, true);
    ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function (ev) { delete finger[ev.pointerId]; if (zaehl() < 2) pinch = null; }, true); });
    window.addEventListener('resize', function () { neu(); });
    const api = {
      cx: cx, neu: neu, welt: welt, passen: passen,
      bild: function (x, y) { const r = cv.getBoundingClientRect(); return [r.left + A.ox + x * A.s, r.top + A.oy + y * A.s]; },
      zoom: function (f, px, py) { zoom(f, px, py); neu(); },
      verschiebe: function (dx, dy) { A.ox += dx; A.oy += dy; neu(); },
      s: function () { return A.s; },
      setze: function (s2, ox, oy) { A.s = Math.max(min, Math.min(max, s2)); A.ox = ox; A.oy = oy; neu(); },
      breite: function () { groesse(); return A.w; },
      mitte: function () { return [(A.w / 2 - A.ox) / A.s, (A.h / 2 - A.oy) / A.s]; },
      gesten: function () { return !!pinch || zaehl() > 1; }
    };
    cv.editorAnsicht = api;
    return api;
  }

  function verlauf(o) {
    const max = o.max || 60;
    let zurueck = [], vor = [], jetzt = o.holen();
    function knoepfe() { if (o.zurueck) o.zurueck.disabled = !zurueck.length; if (o.vor) o.vor.disabled = !vor.length; }
    const V = {
      merke: function () { const t = o.holen(); if (t === jetzt) return; zurueck.push(jetzt); if (zurueck.length > max) zurueck.shift(); vor = []; jetzt = t; knoepfe(); },
      zurueck: function () { if (!zurueck.length) return false; vor.push(jetzt); jetzt = zurueck.pop(); o.setzen(jetzt); knoepfe(); return true; },
      vor: function () { if (!vor.length) return false; zurueck.push(jetzt); jetzt = vor.pop(); o.setzen(jetzt); knoepfe(); return true; },
      neu: function () { zurueck = []; vor = []; jetzt = o.holen(); knoepfe(); }
    };
    if (o.zurueck) o.zurueck.addEventListener('click', V.zurueck);
    if (o.vor) o.vor.addEventListener('click', V.vor);
    knoepfe();
    return V;
  }

  function tasten(app, o) {
    document.addEventListener('keydown', function (ev) {
      const z = ev.target, tag = z && z.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (z && z.isContentEditable)) return;
      if (!app || !app.offsetParent && !app.classList.contains('pl-voll')) return;
      const r = app.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const strg = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (strg && k === 'z' && !ev.shiftKey && o.zurueck) { ev.preventDefault(); o.zurueck(); }
      else if (strg && (k === 'y' || (k === 'z' && ev.shiftKey)) && o.vor) { ev.preventDefault(); o.vor(); }
      else if ((ev.key === 'Delete' || ev.key === 'Backspace') && o.loeschen) { if (o.loeschen()) ev.preventDefault(); }
      else if (ev.key === 'Escape' && o.esc) o.esc();
    });
  }

  function palettenZiehen(knopf, cv, ablegen) {
    let start = null, geist = null;
    knopf.addEventListener('pointerdown', function (ev) { if (ev.button) return; start = [ev.clientX, ev.clientY]; try { knopf.setPointerCapture(ev.pointerId); } catch (e) { /* egal */ } });
    knopf.addEventListener('pointermove', function (ev) {
      if (!start) return;
      if (!geist && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 8) {
        geist = document.createElement('div'); geist.className = 'ed-geist'; geist.textContent = knopf.getAttribute('data-name') || knopf.textContent;
        (window.Ebene ? window.Ebene() : document.body).append(geist);
      }
      if (geist) { geist.style.left = ev.clientX + 'px'; geist.style.top = ev.clientY + 'px'; ev.preventDefault(); }
    });
    function ende(ev, ok) {
      if (geist) {
        geist.remove(); geist = null;
        const r = cv.getBoundingClientRect();
        if (ok && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) { ablegen(ev); try { cv.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
        knopf.setAttribute('data-gezogen', '1'); setTimeout(function () { knopf.removeAttribute('data-gezogen'); }, 50);
      }
      start = null;
    }
    knopf.addEventListener('pointerup', function (ev) { ende(ev, true); });
    knopf.addEventListener('pointercancel', function (ev) { ende(ev, false); });
  }

  // Abstand Punkt–Strecke (für Treffer auf Linien)
  function abstand(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }

  window.Editor = { ansicht: ansicht, verlauf: verlauf, tasten: tasten, palettenZiehen: palettenZiehen, abstand: abstand };
})();
