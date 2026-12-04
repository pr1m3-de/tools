/*
 * Vollbild für Planer und Editoren (wie im Stromkreis-Simulator)
 * ==============================================================
 * Vollbild.einrichten({
 *   app:       Element, das den Bildschirm füllen soll (Reiter, Leisten, Zeichenfläche, Ansichten)
 *   zeichnen:  Ansicht mit der Zeichenfläche (wird im Vollbild auf die volle Höhe gestreckt)
 *   leisten:   Werkzeugleisten (W klappt sie ein und aus)
 *   arbeit:    Gitter aus Palette, Fläche und Eigenschaften
 *   palette:   Bausteine / Symbole (B)
 *   eigen:     Eigenschaften (E); der Text der ersten Überschrift erscheint im Griff
 *   flaeche:   Hülle der Zeichenfläche (bekommt die schwebenden Zoomknöpfe)
 *   knopfIn:   Element, an das der Knopf „Vollbild“ angehängt wird
 *   zoom:      { minus, plus, passen } – IDs vorhandener Knöpfe, die geklickt werden
 *   schluessel: Speicherschlüssel für den Zustand der Leisten
 * })
 * Nach jeder Änderung wird ein resize-Ereignis ausgelöst, damit die Seite neu zeichnet.
 */
(function () {
  'use strict';
  function el(tag, k, t) { const e = document.createElement(tag); if (k) e.className = k; if (t !== undefined) e.textContent = t; return e; }
  function knopf(t, titel, f, k) { const b = el('button', 'knopf' + (k ? ' ' + k : ''), t); b.type = 'button'; if (titel) { b.title = titel; b.setAttribute('aria-label', titel); } b.addEventListener('click', f); return b; }
  function einrichten(o) {
    const app = o.app; if (!app) return null;
    const schmal = function () { return window.innerWidth <= 760; };
    const Z = { leiste: !schmal(), palette: !schmal(), eigen: !schmal() };
    try { const q = JSON.parse(localStorage.getItem(o.schluessel) || 'null'); if (q && typeof q === 'object') ['leiste', 'palette', 'eigen'].forEach(function (k) { if (typeof q[k] === 'boolean') Z[k] = q[k]; }); } catch (e) { /* ohne Speicher */ }
    app.classList.add('pl-app');
    if (o.zeichnen) o.zeichnen.classList.add('pl-zeichnen');
    (o.leisten || []).forEach(function (l) { l.classList.add('pl-leiste'); });
    if (o.arbeit) o.arbeit.classList.add('pl-arbeit');
    if (o.palette) o.palette.classList.add('pl-palette');
    if (o.eigen) o.eigen.classList.add('pl-eigen');
    if (o.flaeche) o.flaeche.classList.add('pl-flaeche');
    if (o.meldung) o.meldung.classList.add('pl-meldung');
    // Griffleiste
    const griff = el('div', 'pl-griff');
    const gW = knopf('▴ Werkzeuge', 'Werkzeugleiste ein- und ausklappen (W)', function () { Z.leiste = !Z.leiste; zeigen(); });
    const gB = o.palette ? knopf('◂ Bausteine', 'Bausteine ein- und ausklappen (B)', function () { Z.palette = !Z.palette; zeigen(); }) : null;
    const gE = o.eigen ? knopf('Eigenschaften ▸', 'Eigenschaften ein- und ausklappen (E)', function () { Z.eigen = !Z.eigen; zeigen(); }) : null;
    const gX = knopf('✕', 'Vollbild beenden (Esc)', function () { vollbild(false); });
    griff.append(gW); if (gB) griff.append(gB); griff.append(el('span', 'pl-griff-platz')); if (gE) griff.append(gE); griff.append(gX);
    app.insertBefore(griff, app.firstChild);
    // Knopf „Vollbild“
    const bV = knopf('Vollbild', 'Vollbild (Esc beendet)', function () { vollbild(!istVoll()); }, 'pl-voll-knopf');
    bV.setAttribute('aria-pressed', 'false');
    if (o.knopfIn) o.knopfIn.append(bV);
    // schwebende Zoomknöpfe
    if (o.flaeche && o.zoom) {
      const z = el('div', 'pl-zoomknoepfe'); z.setAttribute('role', 'group'); z.setAttribute('aria-label', 'Ansicht');
      [['minus', '−', 'Verkleinern'], ['plus', '+', 'Vergrößern'], ['passen', '⤢', 'Einpassen']].forEach(function (a) {
        const id = o.zoom[a[0]]; if (!id || !document.getElementById(id)) return;
        z.append(knopf(a[1], a[2], function () { document.getElementById(id).click(); }));
      });
      o.flaeche.append(z);
    }
    function neuZeichnen() { setTimeout(function () { try { window.dispatchEvent(new Event('resize')); } catch (e) { /* alter Browser */ } }, 40); }
    function istVoll() { return app.classList.contains('pl-voll'); }
    function eigenText() {
      if (!gE) return;
      const h = o.eigen.querySelector('h3, h2');
      let t = h ? h.textContent.trim() : '';
      if (!t || /^so geht/i.test(t) || /bedienung/i.test(t)) t = schmal() ? 'Details' : 'Eigenschaften';
      const n = schmal() ? 12 : 22; if (t.length > n) t = t.slice(0, n - 1) + '…';
      gE.textContent = t + (Z.eigen ? ' ▸' : ' ◂');
    }
    function zeigen() {
      app.classList.toggle('pl-leiste-zu', !Z.leiste); app.classList.toggle('pl-palette-zu', !Z.palette); app.classList.toggle('pl-eigen-zu', !Z.eigen);
      gW.textContent = (Z.leiste ? '▴' : '▾') + (schmal() ? ' Leiste' : ' Werkzeuge'); gW.setAttribute('aria-expanded', String(Z.leiste));
      if (gB) { gB.textContent = (Z.palette ? '◂' : '▸') + ' ' + (o.paletteName || 'Bausteine'); gB.setAttribute('aria-expanded', String(Z.palette)); }
      if (gE) gE.setAttribute('aria-expanded', String(Z.eigen));
      eigenText();
      try { localStorage.setItem(o.schluessel, JSON.stringify(Z)); } catch (e) { /* ohne Speicher */ }
      if (istVoll()) { neuZeichnen(); einpassen(); }
    }
    // nach dem Ein- und Ausklappen die Zeichnung an die neue Fläche anpassen (wo die Seite das wünscht)
    let passenUhr = 0;
    function einpassen() {
      if (!o.passenNachWechsel || !o.zoom || !o.zoom.passen) return;
      clearTimeout(passenUhr); passenUhr = setTimeout(function () { const b = document.getElementById(o.zoom.passen); if (b) b.click(); }, 90);
    }
    function vollbild(an) {
      app.classList.toggle('pl-voll', an); document.documentElement.classList.toggle('pl-voll-aktiv', an);
      bV.setAttribute('aria-pressed', String(an)); bV.textContent = an ? 'Vollbild verlassen' : 'Vollbild';
      try {
        if (an && app.requestFullscreen && !document.fullscreenElement) { const p = app.requestFullscreen(); if (p && p.catch) p.catch(function () { /* nur CSS-Vollbild */ }); }
        if (!an && document.fullscreenElement && document.exitFullscreen) { const p = document.exitFullscreen(); if (p && p.catch) p.catch(function () { /* egal */ }); }
      } catch (e) { /* nur CSS-Vollbild */ }
      zeigen(); neuZeichnen(); einpassen();
      if (!an) setTimeout(function () { app.scrollIntoView({ block: 'start' }); }, 40);
    }
    document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && istVoll()) vollbild(false); else neuZeichnen(); });
    let letztesEsc = 0;
    document.addEventListener('keydown', function (ev) {
      const t = (ev.target.tagName || '').toLowerCase();
      if (!istVoll() || t === 'input' || t === 'select' || t === 'textarea' || ev.ctrlKey || ev.metaKey || ev.altKey || document.querySelector('.nachfrage')) return;
      if (ev.key === 'w' || ev.key === 'W') { Z.leiste = !Z.leiste; zeigen(); }
      else if ((ev.key === 'b' || ev.key === 'B') && gB) { Z.palette = !Z.palette; zeigen(); }
      else if ((ev.key === 'e' || ev.key === 'E') && gE) { Z.eigen = !Z.eigen; zeigen(); }
      else if (ev.key === 'Escape') { const jetzt = Date.now(); if (jetzt - letztesEsc < 700) vollbild(false); letztesEsc = jetzt; }
    });
    if (o.eigen && window.MutationObserver) new MutationObserver(eigenText).observe(o.eigen, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', function () { if (istVoll()) eigenText(); });
    zeigen();
    return { vollbild: vollbild, istVoll: istVoll };
  }
  window.Vollbild = { einrichten: einrichten };
})();
