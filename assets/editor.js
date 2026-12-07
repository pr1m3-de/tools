/*
 * Gemeinsamer Kern für grafische Editoren auf Canvas
 * ==================================================
 * Editor.ansicht({ cv, svg, zeichne, rahmen, min, max, rahmenMin, passenMax })
 *   Ansicht mit Zoom und Verschieben. Weltkoordinaten -> Bildschirm: px = x * s + ox.
 *   cv:      Canvas (bekommt DPR-Skalierung, füllt die Breite seines Elternelements)
 *   svg:     statt cv ein <svg>: neu() setzt die viewBox und ruft zeichne(null); die Seite baut den SVG-Inhalt
 *   zeichne: function (cx) – zeichnet in Weltkoordinaten (Transformation ist gesetzt)
 *   rahmen:  function () -> [x0, y0, x1, y1] – Ausdehnung des Inhalts für „Einpassen“
 *   min/max: Grenzen des Maßstabs s (Pixel je Welteinheit); rahmenMin: kleinste Ausdehnung beim Einpassen
 *            (Vorgabe 40), passenMax: größter Maßstab beim Einpassen (Vorgabe 1,6) – für Welten in Metern anpassen
 *   Rückgabe: { welt(ev), zoom(f, px, py), passen(), neu(), verschiebe(dx, dy), s(), sicht(), gesten(), cx }
 *   sicht() -> [x, y, b, h]: sichtbarer Ausschnitt in Weltkoordinaten
 *   vollbild: function () -> true, wenn die Seite ein eigenes Vollbild zeigt (Mausrad zoomt dann ohne Strg)
 *   Zwei Finger: zoomen und verschieben. Mausrad: mit Strg oder im Vollbild zoomen, sonst scrollt die Seite.
 *
 * Editor.verlauf({ holen, setzen, zurueck, vor, max, schluessel })
 *   Rückgängig/Wiederholen über Schnappschüsse (Text). Nach jeder Änderung merke() aufrufen.
 *   Seiten, die vor einer Änderung merken, gehen auch: noch nicht gemerkte Änderungen werden beim
 *   Rückgängig zuerst als eigener Schritt übernommen; knoepfe() frischt die Knöpfe danach auf.
 *   Ergänzt setzen() den Stand (z. B. fehlende Werte), gilt danach der ergänzte Stand.
 *   schluessel(text) -> Text zum Vergleichen: lässt Werte weg, die sich ohne Bearbeiten ändern
 *   (z. B. Zählerstände einer laufenden Simulation); sie zählen dann nicht als Änderung.
 *   zurueck/vor: ein Knopf oder eine Liste von Knöpfen (mehrere Editoren mit gemeinsamem Verlauf).
 *
 * Editor.tasten(app, { zurueck, vor, loeschen, esc, aktiv })
 *   Tastenkürzel, solange kein Eingabefeld den Fokus hat und die App sichtbar ist.
 *   aktiv: function () -> false schaltet die Kürzel ab (z. B. mehrere Editoren auf einer Seite: nur der zuletzt benutzte).
 *   Optional: alle (Strg+A), kopieren (Strg+C), einfuegen (Strg+V), duplizieren (Strg+D),
 *   pfeil(dx, dy) (Pfeiltasten, mit Umschalt zehnfach). Liefert eine Funktion false, bleibt die
 *   Taste beim Browser (z. B. Strg+C ohne Auswahl kopiert weiter markierten Text).
 *
 * Editor.auswahl({ elemente, rahmen, schluessel, wechsel, ganz })
 *   Mehrfachauswahl: Klick wählt eins, Umschalt- oder Strg-Klick schaltet dazu/weg, Rahmen aufziehen wählt alle darin.
 *   elemente:   function () -> Liste aller wählbaren Elemente
 *   rahmen:     function (e) -> [x0, y0, x1, y1] in Weltkoordinaten
 *   schluessel: function (e) -> eindeutige Kennung (Zahl oder Text), sonst das Element selbst
 *   wechsel:    function (liste) – nach jeder Änderung der Auswahl
 *   ganz:       true = nur Elemente ganz im Rahmen, sonst reicht Berühren
 *   Rückgabe: { klick(e, dazu), start(x, y, dazu), ziehen(x, y), ende(), aktiv(), zeichne(cx, s),
 *               ist(e), liste(), anzahl(), alle(), leeren(), setze(liste), bewege(dx, dy, schieben), ausrichten(art, schieben), aufraeumen() }
 *   ausrichten(art, schieben): gewählte Elemente an der gemeinsamen Kante oder Mitte ausrichten bzw. gleichmäßig verteilen.
 *     art: 'links', 'mitteX', 'rechts', 'oben', 'mitteY', 'unten', 'verteilenX', 'verteilenY'
 *     schieben(e, dx, dy) verschiebt ein Element (die Seite rastet ggf. selbst ein). Liefert true, wenn sich etwas bewegt hat.
 *   Die Seite ruft start/ziehen/ende aus ihren eigenen Zeigerereignissen auf (Weltkoordinaten aus ansicht.welt)
 *   und zeichnet den Rahmen mit zeichne(cx, ansicht.s()) am Ende ihrer Zeichnung.
 *
 * Editor.ausrichtLeiste(ziel, auswahl, schieben, fertig, klasse)
 *   Knopfreihe zum Ausrichten und Verteilen der Auswahl in ziel einfügen. fertig() nach jeder Änderung
 *   (neu zeichnen, Verlauf merken). Verteilen braucht mindestens drei Elemente. klasse: CSS-Klasse der Knöpfe.
 *
 * Editor.vorlagen({ schluessel, sammeln, einsetzen, pruefen, melden, max, klasse })
 *   Auswahl als benannte Vorlage im Browser speichern und später (auch in anderen Plänen) wieder einsetzen.
 *   sammeln():     -> Daten der aktuellen Auswahl (JSON-fähig) oder null, wenn nichts gewählt ist
 *   pruefen(d):    -> bereinigte Daten oder null (streng: Daten kommen aus dem Speicher)
 *   einsetzen(d):  setzt die geprüften Daten ein (Seite merkt Verlauf, zeichnet neu)
 *   melden(text, fehler): Rückmeldung; max: höchstens so viele Vorlagen (Vorgabe 30)
 *   Rückgabe: { leiste(ziel), liste(), speichern(name), einsetzen(i), loeschen(i) }
 *   leiste(ziel) baut Namensfeld, Speichern-Knopf und die Liste mit Einsetzen/Löschen (Löschen mit zweitem Klick).
 *
 * Editor.palettenZiehen(knopf, cv, ablegen)
 *   Baustein aus der Palette auf die Zeichenfläche ziehen; ablegen(ev) wird nur über dem Canvas gerufen.
 *   Ein normaler Klick bleibt ein Klick.
 */
(function () {
  'use strict';
  const DPR = function () { return Math.min(2, window.devicePixelRatio || 1); };

  function ansicht(o) {
    const sv = o.svg || null, cv = sv || o.cv, cx = sv ? null : cv.getContext('2d');
    const A = { s: 1, ox: 20, oy: 20, w: 300, h: 200 };
    const min = o.min || 0.3, max = o.max || 3, rahmenMin = o.rahmenMin || 40, passenMax = o.passenMax || 1.6;
    function groesse() {
      const r = cv.getBoundingClientRect();
      const w = Math.max(50, Math.round(r.width)), h = Math.max(50, Math.round(r.height)), d = DPR();
      if (sv) { A.w = w; A.h = h; return; }
      if (w !== A.w || h !== A.h || cv.width !== Math.round(w * d)) { A.w = w; A.h = h; cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    }
    const r4 = function (v) { return Math.round(v * 1e4) / 1e4; };
    function neu() {
      groesse();
      if (sv) { sv.setAttribute('viewBox', [-A.ox / A.s, -A.oy / A.s, A.w / A.s, A.h / A.s].map(r4).join(' ')); o.zeichne(null); return; }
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
      const b = o.rahmen(), bw = Math.max(rahmenMin, b[2] - b[0]), bh = Math.max(rahmenMin, b[3] - b[1]), rand = 16;
      A.s = Math.max(min, Math.min(passenMax, Math.min((A.w - 2 * rand) / bw, (A.h - 2 * rand) / bh)));
      A.ox = (A.w - bw * A.s) / 2 - b[0] * A.s; A.oy = (A.h - bh * A.s) / 2 - b[1] * A.s;
    }
    // Mausrad
    cv.addEventListener('wheel', function (ev) {
      const voll = document.documentElement.classList.contains('pl-voll-aktiv') || !!(o.vollbild && o.vollbild());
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
      sicht: function () { return [-A.ox / A.s, -A.oy / A.s, A.w / A.s, A.h / A.s]; },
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
    // Knöpfe: einzelner Knopf oder Liste (mehrere Editoren auf einer Seite teilen sich einen Verlauf)
    const liste = function (k) { return !k ? [] : k.length !== undefined && !k.tagName ? Array.prototype.slice.call(k) : [k]; };
    const zk = liste(o.zurueck), vk = liste(o.vor);
    // offen: Stand hat sich seit dem letzten merke() geändert
    const schl = o.schluessel || function (t) { return t; };
    function offen() { const t = o.holen(); return t !== jetzt && schl(t) !== schl(jetzt); }
    function knoepfe() { const of = offen(); zk.forEach(function (k) { k.disabled = !zurueck.length && !of; }); vk.forEach(function (k) { k.disabled = !vor.length || of; }); }
    const V = {
      merke: function () { const t = o.holen(); if (t === jetzt || schl(t) === schl(jetzt)) return; zurueck.push(jetzt); if (zurueck.length > max) zurueck.shift(); vor = []; jetzt = t; knoepfe(); },
      zurueck: function () { if (offen()) V.merke(); if (!zurueck.length) return false; vor.push(jetzt); jetzt = zurueck.pop(); o.setzen(jetzt); jetzt = o.holen(); knoepfe(); return true; },
      vor: function () { if (offen()) { V.merke(); return false; } if (!vor.length) return false; zurueck.push(jetzt); jetzt = vor.pop(); o.setzen(jetzt); jetzt = o.holen(); knoepfe(); return true; },
      neu: function () { zurueck = []; vor = []; jetzt = o.holen(); knoepfe(); },
      knoepfe: knoepfe
    };
    zk.forEach(function (k) { k.addEventListener('click', V.zurueck); });
    vk.forEach(function (k) { k.addEventListener('click', V.vor); });
    knoepfe();
    return V;
  }

  function tasten(app, o) {
    document.addEventListener('keydown', function (ev) {
      const z = ev.target, tag = z && z.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || (z && z.isContentEditable)) return;
      if (!app || !app.offsetParent && !app.classList.contains('pl-voll')) return;
      if (o.aktiv && !o.aktiv()) return;
      const r = app.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const strg = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
      if (strg && k === 'z' && !ev.shiftKey && o.zurueck) { ev.preventDefault(); o.zurueck(); }
      else if (strg && (k === 'y' || (k === 'z' && ev.shiftKey)) && o.vor) { ev.preventDefault(); o.vor(); }
      else if ((ev.key === 'Delete' || ev.key === 'Backspace') && o.loeschen) { if (o.loeschen()) ev.preventDefault(); }
      else if (strg && k === 'a' && !ev.shiftKey && o.alle) { ev.preventDefault(); o.alle(); }
      else if (strg && k === 'c' && !ev.shiftKey && o.kopieren) { if (o.kopieren() !== false) ev.preventDefault(); }
      else if (strg && k === 'v' && !ev.shiftKey && o.einfuegen) { if (o.einfuegen() !== false) ev.preventDefault(); }
      else if (strg && k === 'd' && !ev.shiftKey && o.duplizieren) { if (o.duplizieren() !== false) ev.preventDefault(); }
      else if (!strg && o.pfeil && /^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
        const f = ev.shiftKey ? 10 : 1, d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
        if (o.pfeil(d[0] * f, d[1] * f) !== false) ev.preventDefault();
      }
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

  function auswahl(o) {
    const schluessel = o.schluessel || function (e) { return e; };
    let gewaehlt = [], rahmen = null, vorher = [];
    function melden() { if (o.wechsel) o.wechsel(gewaehlt.slice()); }
    function index(e) { const k = schluessel(e); for (let i = 0; i < gewaehlt.length; i++) if (schluessel(gewaehlt[i]) === k) return i; return -1; }
    function gleich(a, b) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (schluessel(a[i]) !== schluessel(b[i])) return false; return true; }
    function setzen(neu) { const alt = gewaehlt; gewaehlt = neu; if (!gleich(alt, neu)) melden(); }
    function imRahmen(e, r) {
      const b = o.rahmen(e); if (!b) return false;
      const x0 = Math.min(r[0], r[2]), y0 = Math.min(r[1], r[3]), x1 = Math.max(r[0], r[2]), y1 = Math.max(r[1], r[3]);
      const bx0 = Math.min(b[0], b[2]), by0 = Math.min(b[1], b[3]), bx1 = Math.max(b[0], b[2]), by1 = Math.max(b[1], b[3]);
      return o.ganz ? bx0 >= x0 && bx1 <= x1 && by0 >= y0 && by1 <= y1 : bx1 >= x0 && bx0 <= x1 && by1 >= y0 && by0 <= y1;
    }
    const A = {
      // Klick auf ein Element (oder ins Leere: e = null)
      klick: function (e, dazu) {
        if (!e) { if (!dazu) setzen([]); return; }
        const i = index(e);
        if (dazu) { const n = gewaehlt.slice(); if (i >= 0) n.splice(i, 1); else n.push(e); setzen(n); }
        else if (i < 0 || gewaehlt.length > 1) setzen([e]);
      },
      // Rahmen aufziehen
      start: function (x, y, dazu) { rahmen = [x, y, x, y]; vorher = dazu ? gewaehlt.slice() : []; if (!dazu) setzen([]); },
      ziehen: function (x, y) {
        if (!rahmen) return;
        rahmen[2] = x; rahmen[3] = y;
        const n = vorher.slice();
        o.elemente().forEach(function (e) { if (imRahmen(e, rahmen) && !n.some(function (v) { return schluessel(v) === schluessel(e); })) n.push(e); });
        setzen(n);
      },
      ende: function () { const war = !!rahmen; rahmen = null; vorher = []; return war; },
      aktiv: function () { return !!rahmen; },
      // gestrichelter Rahmen in Weltkoordinaten; s = Maßstab der Ansicht für gleich dicke Linien
      zeichne: function (cx, s) {
        if (!rahmen) return;
        const k = 1 / (s || 1), f = (window.Thema && window.Thema.farbe('--akzent')) || '#C3E27A';
        cx.save();
        cx.fillStyle = f; cx.globalAlpha = 0.12;
        cx.fillRect(Math.min(rahmen[0], rahmen[2]), Math.min(rahmen[1], rahmen[3]), Math.abs(rahmen[2] - rahmen[0]), Math.abs(rahmen[3] - rahmen[1]));
        cx.globalAlpha = 1; cx.strokeStyle = f; cx.lineWidth = 1.2 * k; cx.setLineDash([5 * k, 4 * k]);
        cx.strokeRect(Math.min(rahmen[0], rahmen[2]), Math.min(rahmen[1], rahmen[3]), Math.abs(rahmen[2] - rahmen[0]), Math.abs(rahmen[3] - rahmen[1]));
        cx.restore();
      },
      ist: function (e) { return index(e) >= 0; },
      liste: function () { return gewaehlt.slice(); },
      anzahl: function () { return gewaehlt.length; },
      alle: function () { setzen(o.elemente().slice()); },
      leeren: function () { setzen([]); },
      setze: function (l) { setzen((l || []).slice()); },
      // alle gewählten verschieben: schieben(e, dx, dy) erledigt die Seite
      bewege: function (dx, dy, schieben) { gewaehlt.forEach(function (e) { schieben(e, dx, dy); }); },
      ausrichten: function (art, schieben) { return ausrichtenListe(gewaehlt, o.rahmen, art, schieben); },
      // nach Löschen oder Laden: nur noch Elemente behalten, die es gibt
      aufraeumen: function () {
        const da = o.elemente().map(schluessel);
        setzen(gewaehlt.filter(function (e) { return da.indexOf(schluessel(e)) >= 0; }).map(function (e) { const k = schluessel(e); return o.elemente().filter(function (x) { return schluessel(x) === k; })[0]; }));
      }
    };
    return A;
  }

  // Ausrichten und Verteilen einer Liste von Elementen über ihre Rahmen [x0, y0, x1, y1]
  const AUSRICHT_ARTEN = ['links', 'mitteX', 'rechts', 'oben', 'mitteY', 'unten', 'verteilenX', 'verteilenY'];
  function ausrichtenListe(liste, rahmen, art, schieben) {
    if (AUSRICHT_ARTEN.indexOf(art) < 0) return false;
    const l = [];
    liste.forEach(function (e) {
      const b = rahmen(e); if (!b || !b.every(function (v) { return typeof v === 'number' && isFinite(v); })) return;
      l.push({ e: e, x0: Math.min(b[0], b[2]), y0: Math.min(b[1], b[3]), x1: Math.max(b[0], b[2]), y1: Math.max(b[1], b[3]) });
    });
    const verteilen = art === 'verteilenX' || art === 'verteilenY';
    if (l.length < (verteilen ? 3 : 2)) return false;
    const waag = art === 'links' || art === 'mitteX' || art === 'rechts' || art === 'verteilenX';
    const a0 = waag ? 'x0' : 'y0', a1 = waag ? 'x1' : 'y1';
    const min = Math.min.apply(null, l.map(function (q) { return q[a0]; })), max = Math.max.apply(null, l.map(function (q) { return q[a1]; }));
    const ziel = [];
    if (!verteilen) {
      l.forEach(function (q) {
        const d = art === 'links' || art === 'oben' ? min - q[a0] : art === 'rechts' || art === 'unten' ? max - q[a1] : (min + max) / 2 - (q[a0] + q[a1]) / 2;
        ziel.push([q, d]);
      });
    } else {
      // nach Mitte sortieren; äußere bleiben stehen, dazwischen gleiche Lücken (bei Überlappung gleiche Mittenabstände)
      l.sort(function (p, q) { return (p[a0] + p[a1]) - (q[a0] + q[a1]); });
      const erst = l[0], letzt = l[l.length - 1], summe = l.reduce(function (s, q) { return s + q[a1] - q[a0]; }, 0);
      const luecke = (letzt[a1] - erst[a0] - summe) / (l.length - 1);
      if (luecke >= 0) { let pos = erst[a0]; l.forEach(function (q) { ziel.push([q, pos - q[a0]]); pos += q[a1] - q[a0] + luecke; }); }
      else {
        const m0 = (erst[a0] + erst[a1]) / 2, m1 = (letzt[a0] + letzt[a1]) / 2;
        l.forEach(function (q, i) { ziel.push([q, m0 + (m1 - m0) * i / (l.length - 1) - (q[a0] + q[a1]) / 2]); });
      }
    }
    let bewegt = false;
    ziel.forEach(function (z) { if (Math.abs(z[1]) > 1e-9) { bewegt = true; if (waag) schieben(z[0].e, z[1], 0); else schieben(z[0].e, 0, z[1]); } });
    return bewegt;
  }
  function ausrichtLeiste(ziel, A, schieben, fertig, klasse) {
    const reihe = document.createElement('div'); reihe.className = 'knopfreihe ausricht-leiste'; reihe.setAttribute('role', 'group'); reihe.setAttribute('aria-label', 'Ausrichten und verteilen');
    const n = A.anzahl();
    [['links', '⇤ Links', 'Linke Kanten bündig'], ['mitteX', '↔ Mitte', 'Waagrecht mittig'], ['rechts', 'Rechts ⇥', 'Rechte Kanten bündig'],
      ['oben', '⤒ Oben', 'Obere Kanten bündig'], ['mitteY', '↕ Mitte', 'Senkrecht mittig'], ['unten', '⤓ Unten', 'Untere Kanten bündig'],
      ['verteilenX', '⇹ Verteilen', 'Waagrecht gleichmäßig verteilen'], ['verteilenY', '⇳ Verteilen', 'Senkrecht gleichmäßig verteilen']].forEach(function (k) {
      const b = document.createElement('button'); b.type = 'button'; b.className = klasse || 'ed-knopf'; b.textContent = k[1]; b.title = k[2]; b.setAttribute('aria-label', k[2]);
      b.setAttribute('data-ausrichten', k[0]); b.setAttribute('data-nicht-merken', '');
      b.disabled = n < (k[0].indexOf('verteilen') === 0 ? 3 : 2);
      b.addEventListener('click', function () { if (A.ausrichten(k[0], schieben) && fertig) fertig(); });
      reihe.append(b);
    });
    ziel.append(reihe);
    return reihe;
  }

  // Vorlagen: benannte Bausteine im Browser-Speicher
  function vorlagen(o) {
    const MAX = o.max || 30, GROESSE = 150000;
    const melden = o.melden || function () {};
    function lesen() {
      let l = [];
      try { l = JSON.parse(localStorage.getItem(o.schluessel) || '[]'); } catch (e) { l = []; }
      if (!Array.isArray(l)) return [];
      return l.filter(function (v) { return v && typeof v.n === 'string' && v.d !== undefined && typeof v.z === 'number'; })
        .slice(0, MAX).map(function (v) { return { n: v.n.slice(0, 40), z: v.z, d: v.d }; });
    }
    function schreiben(l) {
      try { localStorage.setItem(o.schluessel, JSON.stringify(l)); return true; }
      catch (e) { melden('Der Speicher des Browsers ist voll oder gesperrt – Vorlage nicht gespeichert.', true); return false; }
    }
    let ziel = null, loeschFrage = -1;
    const V = {
      liste: function () { return lesen(); },
      speichern: function (name) {
        const d = o.sammeln(); if (!d) { melden('Zuerst Elemente auswählen, dann als Vorlage speichern.', true); return false; }
        const geprueft = o.pruefen(JSON.parse(JSON.stringify(d)));
        if (!geprueft) { melden('Diese Auswahl lässt sich nicht als Vorlage speichern.', true); return false; }
        const text = JSON.stringify(geprueft);
        if (text.length > GROESSE) { melden('Die Auswahl ist zu groß für eine Vorlage.', true); return false; }
        const l = lesen(), n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Vorlage ' + (l.length + 1);
        const alt = l.map(function (v) { return v.n; }).indexOf(n);
        if (alt >= 0) l.splice(alt, 1);
        else if (l.length >= MAX) { melden('Höchstens ' + MAX + ' Vorlagen – bitte zuerst eine löschen.', true); return false; }
        l.unshift({ n: n, z: Date.now(), d: geprueft });
        if (!schreiben(l)) return false;
        melden(alt >= 0 ? 'Vorlage „' + n + '“ ersetzt.' : 'Als Vorlage „' + n + '“ gespeichert.'); V.neu(); return true;
      },
      einsetzen: function (i) {
        const v = lesen()[i]; if (!v) return false;
        const d = o.pruefen(JSON.parse(JSON.stringify(v.d)));
        if (!d) { melden('Die Vorlage „' + v.n + '“ ist beschädigt und wird nicht eingesetzt.', true); return false; }
        return o.einsetzen(d) !== false;
      },
      loeschen: function (i) { const l = lesen(); if (!l[i]) return false; const n = l[i].n; l.splice(i, 1); if (schreiben(l)) melden('Vorlage „' + n + '“ gelöscht.'); loeschFrage = -1; V.neu(); return true; },
      // Oberfläche
      leiste: function (z) { ziel = z; V.neu(); },
      neu: function () {
        if (!ziel) return;
        ziel.textContent = '';
        const box = document.createElement('div'); box.className = 'vorlagen';
        const zeile = document.createElement('div'); zeile.className = 'knopfreihe';
        const feld = document.createElement('input'); feld.type = 'text'; feld.maxLength = 40; feld.placeholder = 'Name der Vorlage'; feld.setAttribute('aria-label', 'Name der Vorlage'); feld.setAttribute('data-nicht-merken', '');
        const sp = document.createElement('button'); sp.type = 'button'; sp.className = o.klasse || 'ed-knopf'; sp.textContent = 'Auswahl als Vorlage speichern';
        sp.disabled = !o.sammeln();
        sp.addEventListener('click', function () { if (V.speichern(feld.value)) feld.value = ''; });
        feld.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); sp.click(); } });
        zeile.append(feld, sp); box.append(zeile);
        const l = lesen();
        if (!l.length) { const p = document.createElement('p'); p.className = 'hilfe'; p.textContent = 'Noch keine Vorlagen. Elemente auswählen, Namen eingeben und speichern – die Vorlage bleibt in diesem Browser und lässt sich in jedem Plan einsetzen.'; box.append(p); }
        else {
          const ul = document.createElement('ul'); ul.className = 'vorlagen-liste';
          l.forEach(function (v, i) {
            const li = document.createElement('li'), n = document.createElement('span');
            n.textContent = v.n; n.title = new Date(v.z).toLocaleString('de-DE');
            const ein = document.createElement('button'); ein.type = 'button'; ein.className = o.klasse || 'ed-knopf'; ein.textContent = 'Einsetzen'; ein.setAttribute('aria-label', 'Vorlage ' + v.n + ' einsetzen');
            ein.addEventListener('click', function () { V.einsetzen(i); });
            const weg = document.createElement('button'); weg.type = 'button'; weg.className = o.klasse || 'ed-knopf'; weg.textContent = loeschFrage === i ? 'Wirklich löschen?' : 'Löschen'; weg.setAttribute('aria-label', 'Vorlage ' + v.n + ' löschen');
            weg.addEventListener('click', function () { if (loeschFrage === i) V.loeschen(i); else { loeschFrage = i; V.neu(); } });
            li.append(n, ein, weg); ul.append(li);
          });
          box.append(ul);
        }
        ziel.append(box);
      }
    };
    return V;
  }

  // Abstand Punkt–Strecke (für Treffer auf Linien)
  function abstand(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - ax - t * dx, py - ay - t * dy);
  }

  window.Editor = { ansicht: ansicht, verlauf: verlauf, tasten: tasten, auswahl: auswahl, ausrichtLeiste: ausrichtLeiste, ausrichtenListe: ausrichtenListe, vorlagen: vorlagen, palettenZiehen: palettenZiehen, abstand: abstand };
})();
