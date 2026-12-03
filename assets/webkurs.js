/*
 * Web-Kurs: Lektionen mit Code-Editor, Live-Vorschau und automatischen Prüfungen
 * ==============================================================================
 * WebKurs.starten({
 *   ziel: Element, schluessel: 'html-lernen-1', titel: 'HTML',
 *   lektionen: [{ id, kapitel, titel, text, aufgabe, dateien: { 'index.html': '…' }, offen: ['index.html'],
 *                 tests: [['Beschreibung', 'return document.querySelector("h1") !== null || "Text bei Fehler";'], …],
 *                 tipp, loesung: { 'index.html': '…' } }]
 * })
 * Texte: Absätze durch Leerzeile, Zeilen mit „- “ werden Listen, `code` und **fett** werden ausgezeichnet.
 * Helfer im Prüfcode: $(sel), $$(sel), txt(el), stil(el, eigenschaft), quelle(el[, attribut]) = Pfad wie im Code geschrieben,
 *   regeln() = alle CSS-Regeln flach (auch in @media).
 * Prüfcode läuft in der abgeschotteten Vorschau (WebVorschau.pruefe) und gibt true oder einen Hinweistext zurück.
 * Braucht: basis.js, codeeditor.js, websprachen.js, webvorschau.js (und codeeditor.css, editor.css).
 */
(function () {
  'use strict';
  const kn = function (tag, k, t) { const e = document.createElement(tag); if (k) e.className = k; if (t !== undefined) e.textContent = t; return e; };
  // kleine, sichere Auszeichnung (nur eigene Lektionstexte, trotzdem ohne innerHTML)
  function inline(el, t) {
    String(t).split(/(`[^`]+`|\*\*[^*]+\*\*)/).forEach(function (s) {
      if (!s) return;
      if (/^`[^`]+`$/.test(s)) el.append(kn('code', '', s.slice(1, -1)));
      else if (/^\*\*[^*]+\*\*$/.test(s)) el.append(kn('strong', '', s.slice(2, -2)));
      else el.append(document.createTextNode(s));
    });
  }
  function text(el, t) {
    String(t || '').split(/\n\s*\n/).forEach(function (abs) {
      const z = abs.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
      if (!z.length) return;
      if (z.every(function (x) { return /^- /.test(x); })) { const ul = kn('ul'); z.forEach(function (x) { const li = kn('li'); inline(li, x.slice(2)); ul.append(li); }); el.append(ul); }
      else { const p = kn('p'); inline(p, z.join(' ')); el.append(p); }
    });
  }

  // kleine Helfer für den Prüfcode: $('h1'), $$('li'), txt(element), stil(element, 'color')
  const HELFER = "var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }, txt = function (e) { return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; }, stil = function (e, p) { return e ? getComputedStyle(e).getPropertyValue(p) : ''; }, quelle = function (e, a) { a = a || 'src'; return e ? e.getAttribute('data-original-' + a) || e.getAttribute(a) || '' : ''; }, regeln = function () { var r = []; Array.prototype.forEach.call(document.styleSheets, function (b) { try { (function geh(l) { Array.prototype.forEach.call(l, function (q) { r.push(q); if (q.cssRules) geh(q.cssRules); }); })(b.cssRules); } catch (x) { /* fremd */ } }); return r; };\n";
  function starten(o) {
    const L = o.lektionen, ids = L.map(function (l) { return l.id; });
    // ---------- Zustand ----------
    let Z = { v: 1, aktuell: ids[0], fertig: {}, code: {} };
    try {
      const g = JSON.parse(localStorage.getItem(o.schluessel) || 'null');
      if (g && g.v === 1) {
        if (ids.indexOf(g.aktuell) >= 0) Z.aktuell = g.aktuell;
        if (g.fertig && typeof g.fertig === 'object') ids.forEach(function (i) { if (g.fertig[i] === true) Z.fertig[i] = true; });
        if (g.code && typeof g.code === 'object') L.forEach(function (l) { const c = g.code[l.id]; if (!c || typeof c !== 'object') return; const d = {}; Object.keys(l.dateien).forEach(function (f) { if (typeof c[f] === 'string') d[f] = c[f].slice(0, 60000); }); if (Object.keys(d).length) Z.code[l.id] = d; });
      }
    } catch (e) { /* Neubeginn */ }
    let uhr = 0;
    const speichernJetzt = function () { try { localStorage.setItem(o.schluessel, JSON.stringify(Z)); } catch (e) { /* Speicher voll */ } };
    const speichern = function () { clearTimeout(uhr); uhr = setTimeout(speichernJetzt, 400); };
    window.addEventListener('pagehide', function () { clearTimeout(uhr); speichernJetzt(); });

    // ---------- Gerüst ----------
    const w = o.ziel; w.textContent = ''; w.classList.add('wk');
    const kopf = kn('div', 'wk-kopf');
    const zurueck = kn('button', 'knopf', '‹'), vor = kn('button', 'knopf', '›'); zurueck.type = vor.type = 'button'; zurueck.setAttribute('aria-label', 'Vorherige Lektion'); vor.setAttribute('aria-label', 'Nächste Lektion');
    const wahl = kn('select'); wahl.setAttribute('aria-label', 'Lektion wählen'); wahl.setAttribute('data-nicht-merken', '');
    const fort = kn('div', 'wk-fortschritt'), balken = kn('i'), bf = kn('b'); balken.append(bf); const fz = kn('span'); fort.append(balken, fz);
    kopf.append(zurueck, wahl, vor, fort); w.append(kopf);
    const raster = kn('div', 'wk-raster'); w.append(raster);
    const links = kn('section', 'wk-text'), h = kn('h3'), inhalt = kn('div', 'wk-inhalt'), aufg = kn('div', 'wk-aufgabe'), liste = kn('ul', 'wk-tests'), meld = kn('p', 'wk-meldung'); meld.setAttribute('role', 'status');
    const knoepfe = kn('div', 'wk-knoepfe');
    const kPruefen = kn('button', 'knopf-haupt', 'Prüfen'), kTipp = kn('button', 'knopf', 'Tipp'), kLoesung = kn('button', 'knopf', 'Lösung zeigen'), kReset = kn('button', 'knopf-leise', 'Zurücksetzen'), kWeiter = kn('button', 'knopf-haupt', 'Weiter ›');
    [kPruefen, kTipp, kLoesung, kReset, kWeiter].forEach(function (b) { b.type = 'button'; });
    knoepfe.append(kPruefen, kTipp, kLoesung, kReset, kWeiter);
    const tippBox = kn('p', 'wk-tipp'); tippBox.hidden = true;
    links.append(h, inhalt, aufg, liste, knoepfe, tippBox, meld);
    const mitte = kn('section', 'wk-editor'); mitte.setAttribute('aria-label', 'Code-Editor');
    const tabs = kn('div', 'wk-tabs'); tabs.setAttribute('role', 'tablist'); const eds = kn('div', 'wk-eds'); mitte.append(tabs, eds);
    const rechts = kn('section', 'wk-vorschau'); rechts.setAttribute('aria-label', 'Vorschau');
    const vk = kn('div', 'wk-vkopf'); vk.append(kn('span', '', 'Vorschau'));
    const werkstatt = kn('a', 'wk-werkstatt', 'In der Web-Werkstatt weiterbauen ↗'); vk.append(werkstatt);
    const frame = kn('iframe'); frame.title = 'Vorschau deines Codes';
    const kons = kn('ol', 'wk-konsole'); kons.setAttribute('aria-label', 'Konsole'); kons.setAttribute('aria-live', 'polite');
    rechts.append(vk, frame, kons);
    raster.append(links, mitte, rechts);

    const VS = WebVorschau.erstellen(frame, {
      konsole: function (st, t) { const li = kn('li', st, t); kons.append(li); while (kons.children.length > 100) kons.firstChild.remove(); kons.scrollTop = kons.scrollHeight; kons.hidden = false; },
      geladen: function () { pruefen(false); }
    });

    // ---------- Lektion ----------
    let LEK = null, ED = {}, DATEI = '', vUhr = 0, lauf = 0;
    const codeVon = function (l) { const c = Z.code[l.id] || {}; const d = {}; Object.keys(l.dateien).forEach(function (f) { d[f] = typeof c[f] === 'string' ? c[f] : l.dateien[f]; }); return d; };
    function wahlFuellen() {
      wahl.textContent = ''; let gruppe = null, gname = null;
      L.forEach(function (l, i) {
        if (l.kapitel !== gname) { gname = l.kapitel; gruppe = kn('optgroup'); gruppe.label = l.kapitel; wahl.append(gruppe); }
        const op = kn('option', '', (Z.fertig[l.id] ? '✓ ' : '○ ') + (i + 1) + '. ' + l.titel); op.value = l.id; gruppe.append(op);
      });
      wahl.value = Z.aktuell;
      const n = ids.filter(function (i) { return Z.fertig[i]; }).length; bf.style.width = (n / ids.length * 100) + '%'; fz.textContent = n + ' von ' + ids.length + ' Lektionen geschafft';
    }
    function laden(id) {
      LEK = L[ids.indexOf(id)] || L[0]; Z.aktuell = LEK.id; speichern(); wahlFuellen();
      const i = ids.indexOf(LEK.id); zurueck.disabled = i === 0; vor.disabled = i === ids.length - 1;
      h.textContent = (i + 1) + '. ' + LEK.titel; inhalt.textContent = ''; text(inhalt, LEK.text);
      aufg.textContent = ''; aufg.append(kn('strong', '', 'Aufgabe')); text(aufg, LEK.aufgabe);
      tippBox.hidden = true; tippBox.textContent = ''; kTipp.hidden = !LEK.tipp; kLoesung.hidden = !LEK.loesung; meld.textContent = ''; meld.className = 'wk-meldung';
      kWeiter.hidden = !Z.fertig[LEK.id] || i === ids.length - 1;
      liste.textContent = ''; (LEK.tests || []).forEach(function (t) { const li = kn('li', 'offen'); li.append(kn('span', 'zeichen', '○'), kn('span', 'was', t[0]), kn('small', 'warum')); liste.append(li); });
      // Editoren
      Object.keys(ED).forEach(function (k) { ED[k].w.remove(); }); ED = {}; tabs.textContent = '';
      const code = codeVon(LEK), offen = LEK.offen || Object.keys(LEK.dateien);
      offen.forEach(function (f) {
        const t = kn('button', 'wk-tab', f); t.type = 'button'; t.setAttribute('role', 'tab'); t.addEventListener('click', function () { zeigeDatei(f); }); tabs.append(t);
        const box = kn('div', 'wk-ed'); box.hidden = true; const ta = kn('textarea'); ta.value = code[f]; ta.spellcheck = false; ta.setAttribute('autocapitalize', 'off'); ta.setAttribute('aria-label', 'Code von ' + f); ta.setAttribute('data-nicht-merken', ''); box.append(ta); eds.append(box);
        const ce = CodeEditor.erstellen(ta, { modus: CodeEditor.modusFuer(f), speichern: function () { speichernJetzt(); neu(); }, uebersetzen: function () { neu(); } });
        ta.addEventListener('input', function () { const c = Z.code[LEK.id] || (Z.code[LEK.id] = {}); c[f] = ta.value.slice(0, 60000); speichern(); clearTimeout(vUhr); vUhr = setTimeout(neu, 500); });
        ED[f] = { w: box, ta: ta, ce: ce, tab: t };
      });
      tabs.hidden = offen.length < 2;
      zeigeDatei(offen[0]);
      // Weiterbauen in der Werkstatt
      werkstatt.href = Teilen.urlSofort(o.werkstatt || 'web-werkstatt.html', 'plan', JSON.stringify({ v: 1, name: (o.titel + ' – ' + LEK.titel).slice(0, 40), dateien: Object.keys(code).reduce(function (a, f) { a[f] = { text: code[f] }; return a; }, {}), start: Object.keys(code).filter(function (f) { return /\.html$/.test(f); })[0] || 'index.html' }));
      kons.textContent = ''; kons.hidden = true;
      neu();
    }
    function zeigeDatei(f) { DATEI = f; Object.keys(ED).forEach(function (k) { ED[k].w.hidden = k !== f; ED[k].tab.setAttribute('aria-selected', k === f ? 'true' : 'false'); ED[k].tab.classList.toggle('aktiv', k === f); }); if (ED[f]) ED[f].ce.neu(); }
    function neu() {
      if (!LEK) return; const c = codeVon(LEK), d = {}; Object.keys(c).forEach(function (f) { d[f] = { text: c[f] }; });
      kons.textContent = ''; kons.hidden = true;
      const start = Object.keys(c).filter(function (f) { return /\.html$/.test(f); })[0] || 'index.html';
      VS.zeige(d, start);
    }
    // ---------- Prüfen ----------
    function pruefen(ausfuehrlich) {
      if (!LEK || !LEK.tests) return; const nr = ++lauf, lek = LEK, tests = LEK.tests;
      let kette = Promise.resolve(), alle = true;
      tests.forEach(function (t, i) {
        kette = kette.then(function () {
          if (nr !== lauf) return;
          return VS.pruefe(HELFER + t[1]).then(function (r) {
            if (nr !== lauf || lek !== LEK) return;
            const li = liste.children[i]; if (!li) return; li.className = r.ok ? 'ok' : (ausfuehrlich ? 'nein' : 'offen');
            li.querySelector('.zeichen').textContent = r.ok ? '✓' : (ausfuehrlich ? '✗' : '○');
            li.querySelector('.warum').textContent = !r.ok && ausfuehrlich ? r.text : '';
            if (!r.ok) alle = false;
          });
        });
      });
      kette.then(function () {
        if (nr !== lauf || lek !== LEK) return;
        if (alle) {
          const neuFertig = !Z.fertig[LEK.id]; Z.fertig[LEK.id] = true; speichernJetzt(); if (neuFertig) wahlFuellen();
          meld.textContent = '✓ Geschafft! ' + (ids.indexOf(LEK.id) < ids.length - 1 ? 'Weiter zur nächsten Lektion.' : 'Das war die letzte Lektion – stark!'); meld.className = 'wk-meldung gut';
          kWeiter.hidden = ids.indexOf(LEK.id) === ids.length - 1;
        } else if (ausfuehrlich) { meld.textContent = 'Noch nicht alles erfüllt – die Hinweise stehen bei den Punkten.'; meld.className = 'wk-meldung schlecht'; }
        else { meld.textContent = ''; meld.className = 'wk-meldung'; }
      });
    }
    kPruefen.addEventListener('click', function () { pruefen(true); });
    kTipp.addEventListener('click', function () { tippBox.textContent = ''; text(tippBox, 'Tipp: ' + LEK.tipp); tippBox.hidden = false; });
    kLoesung.addEventListener('click', function () {
      Nachfrage('Lösung einsetzen? Dein Code dieser Lektion wird ersetzt.', function () {
        const c = Z.code[LEK.id] = codeVon(LEK); Object.keys(LEK.loesung).forEach(function (f) { c[f] = LEK.loesung[f]; if (ED[f]) { ED[f].ta.value = LEK.loesung[f]; ED[f].ce.neu(); } }); speichernJetzt(); neu();
      }, false, 'Einsetzen');
    });
    kReset.addEventListener('click', function () { Nachfrage('Code dieser Lektion auf den Anfang zurücksetzen?', function () { delete Z.code[LEK.id]; speichernJetzt(); laden(LEK.id); }, false, 'Zurücksetzen'); });
    kWeiter.addEventListener('click', function () { const i = ids.indexOf(LEK.id); if (i < ids.length - 1) { laden(ids[i + 1]); w.scrollIntoView({ behavior: 'smooth' }); } });
    zurueck.addEventListener('click', function () { const i = ids.indexOf(LEK.id); if (i > 0) laden(ids[i - 1]); });
    vor.addEventListener('click', function () { const i = ids.indexOf(LEK.id); if (i < ids.length - 1) laden(ids[i + 1]); });
    wahl.addEventListener('change', function () { laden(wahl.value); });
    laden(Z.aktuell);
    return { laden: laden, zustand: function () { return Z; }, vorschau: VS };
  }
  window.WebKurs = { starten: starten, text: text };
})();
