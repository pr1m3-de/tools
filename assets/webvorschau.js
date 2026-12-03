/*
 * Live-Vorschau für HTML, CSS und JavaScript in einem abgeschotteten iframe
 * =========================================================================
 * WebVorschau.erstellen(iframe, { konsole(art, text, ort), navi(pfad), geladen() })
 *   .zeige(dateien, pfad)   dateien: { 'index.html': { text }, 'bild.png': { daten: 'data:…' } }
 *   .pruefe(code)           -> Promise({ ok, text }) – führt Prüfcode in der Vorschau aus (gibt true/Text zurück);
 *                              im Prüfcode stehen window.__konsole (Ausgaben) und window.__fehler (Fehlermeldungen) bereit
 *   .ausfuehren(code)       -> Ergebnis landet in der Konsole
 *   .einzelDatei(dateien, pfad) -> komplette HTML-Datei mit allem eingebettet (zum Speichern)
 * Sicherheit: sandbox="allow-scripts allow-modals allow-forms" ohne allow-same-origin – der Code der Vorschau
 * hat eine eigene, leere Herkunft und kommt nicht an Speicher, Cookies oder die Seite heran.
 */
(function () {
  'use strict';
  const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', css: 'text/css', js: 'text/javascript', json: 'application/json', txt: 'text/plain', html: 'text/html', woff: 'font/woff', woff2: 'font/woff2', mp3: 'audio/mpeg', mp4: 'video/mp4', webm: 'video/webm' };
  const endung = function (p) { return String(p).toLowerCase().split('.').pop(); };
  function aufloesen(basis, rel) {
    if (!rel || /^(?:[a-z][\w+.-]*:|\/\/|#|data:|blob:)/i.test(rel)) return null;
    rel = rel.split('#')[0].split('?')[0]; if (!rel) return null;
    const teile = (rel[0] === '/' ? [] : basis.split('/').slice(0, -1));
    rel.replace(/^\//, '').split('/').forEach(function (t) { if (t === '..') teile.pop(); else if (t && t !== '.') teile.push(t); });
    try { return decodeURIComponent(teile.join('/')); } catch (e) { return teile.join('/'); }
  }
  function alsDatenUrl(d, pfad) {
    if (!d) return null;
    if (d.daten) return d.daten;
    const t = MIME[endung(pfad)] || 'text/plain';
    return 'data:' + t + ';charset=utf-8,' + encodeURIComponent(d.text || '');
  }
  function cssUrls(css, basis, dateien) {
    return String(css).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (a, q, u) { const p = aufloesen(basis, u); const d = p && dateien[p]; return d ? 'url("' + alsDatenUrl(d, p) + '")' : a; })
      .replace(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]\s*\)?\s*;/g, function (a, u) { const p = aufloesen(basis, u); const d = p && dateien[p]; return d && d.text !== undefined ? cssUrls(d.text, p, dateien) : a; });
  }
  // Brücke in der Vorschau: Konsole, Fehler, Links, Prüfungen
  const BRUECKE = '(' + function () {
    var senden = function (o) { try { parent.postMessage(Object.assign({ webvorschau: 1 }, o), '*'); } catch (e) { /* egal */ } };
    var text = function (x) { try { if (typeof x === 'string') return x; if (x instanceof Error) return x.name + ': ' + x.message; if (x instanceof Element) return '<' + x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (x.className && typeof x.className === 'string' ? '.' + x.className.split(' ').join('.') : '') + '>'; var s = JSON.stringify(x, null, 1); return s === undefined ? String(x) : s.length > 400 ? s.slice(0, 400) + ' …' : s; } catch (e) { return String(x); } };
    window.__konsole = []; window.__fehler = []; // für Prüfungen in Lernaufgaben
    ['log', 'info', 'warn', 'error', 'table'].forEach(function (art) { var alt = console[art]; console[art] = function () { if (window.__still) return; if (window.__konsole.length < 500) window.__konsole.push(Array.prototype.map.call(arguments, text).join(' ')); senden({ art: 'konsole', stufe: art === 'table' ? 'log' : art, text: Array.prototype.map.call(arguments, text).join(' ') }); if (alt) alt.apply(console, arguments); }; });
    window.addEventListener('error', function (e) { if (window.__fehler.length < 100) window.__fehler.push(e.message || 'Fehler'); senden({ art: 'konsole', stufe: 'error', text: e.message || 'Fehler', ort: (e.filename || '') + (e.lineno ? ':' + e.lineno : '') }); });
    window.addEventListener('unhandledrejection', function (e) { senden({ art: 'konsole', stufe: 'error', text: 'Promise abgelehnt: ' + text(e.reason) }); });
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
      var h = a.getAttribute('href') || '';
      if (h[0] === '#') return;
      e.preventDefault();
      if (/^[a-z][\w+.-]*:/i.test(h) || /^\/\//.test(h)) { senden({ art: 'konsole', stufe: 'info', text: 'Externer Link (in der Vorschau gesperrt): ' + h }); return; }
      senden({ art: 'navi', href: h });
    }, true);
    document.addEventListener('submit', function (e) { e.preventDefault(); var f = e.target, d = []; try { new FormData(f).forEach(function (v, k) { d.push(k + '=' + v); }); } catch (x) { /* egal */ } senden({ art: 'konsole', stufe: 'info', text: 'Formular abgeschickt (in der Vorschau nicht gesendet): ' + (d.join(', ') || 'keine Felder mit name') }); }, true);
    // Code als eigenes <script> ausführen (eval ist durch die Sicherheitsregeln gesperrt, eingebettete Skripte nicht)
    var lauf = function (code) {
      var fehler = null, h = function (e) { fehler = e.error || { name: 'Fehler', message: e.message }; fehler.zeile = e.lineno; e.preventDefault(); e.stopImmediatePropagation(); };
      window.addEventListener('error', h, true);
      try { var s = document.createElement('script'); s.textContent = code; (document.head || document.documentElement).appendChild(s); s.parentNode.removeChild(s); } catch (x) { fehler = x; }
      window.removeEventListener('error', h, true);
      return fehler;
    };
    var istSyntax = function (f) { return f && (f.name === 'SyntaxError' || /^(Uncaught )?SyntaxError/.test(f.message || '')); };
    window.addEventListener('message', function (e) {
      var m = e.data || {}; if (!m.webvorschauAuftrag || typeof m.code !== 'string') return;
      var erg = window.__webvorschauErg = {}, f;
      if (m.art === 'test') {
        window.__still = true; // Ausgaben der geprüften Funktionen nicht in die Konsole
        f = lauf('window.__webvorschauErg.wert = (function () {\n' + m.code + '\n})();');
        window.__still = false;
        var r = f ? 'Fehler im Test: ' + (f.message || f) : erg.wert;
        senden({ art: 'test', id: m.id, ok: r === true, text: r === true ? '' : String(r || 'nicht erfüllt') });
      } else if (m.art === 'eval') {
        f = lauf('window.__webvorschauErg.wert = (' + m.code + '\n);');
        if (istSyntax(f)) { erg.wert = undefined; f = lauf(m.code); }
        if (f) senden({ art: 'konsole', stufe: 'error', text: (f.name && f.message ? f.name + ': ' + f.message : String(f.message || f)).replace(/^Uncaught /, '') });
        else senden({ art: 'konsole', stufe: 'ergebnis', text: text(erg.wert) });
      } else if (m.art === 'syntax') {
        f = lauf('function __webvorschauPruefung() {\n' + m.code + '\n}');
        senden({ art: 'syntax', id: m.id, ok: !istSyntax(f), text: f ? String(f.message || '').replace(/^Uncaught /, '').replace(/^Failed to execute[^:]*: /, '') : '', zeile: f && f.zeile ? f.zeile - 1 : 0 });
      }
      window.__webvorschauErg = null;
    });
    window.addEventListener('load', function () { senden({ art: 'geladen' }); });
  } + ')();';

  function bauen(dateien, pfad, mitBruecke) {
    const d = dateien[pfad]; if (!d) return '<!DOCTYPE html><p style="font-family:sans-serif">Keine Datei „' + String(pfad).replace(/[<&]/g, '') + '“.</p>';
    let quelle = d.text || '';
    if (!/<html[\s>]/i.test(quelle) && !/<body[\s>]/i.test(quelle)) quelle = '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"></head><body>' + quelle + '</body></html>';
    const doc = new DOMParser().parseFromString(quelle, 'text/html');
    // Stylesheets einbetten
    Array.prototype.forEach.call(doc.querySelectorAll('link[rel~="stylesheet"][href]'), function (l) {
      const p = aufloesen(pfad, l.getAttribute('href')), x = p && dateien[p];
      if (!x || x.text === undefined) return;
      const st = doc.createElement('style'); st.__eingebettet = true; if (mitBruecke) st.setAttribute('data-quelle', p); st.textContent = cssUrls(x.text, p, dateien); l.replaceWith(st);
    });
    Array.prototype.forEach.call(doc.querySelectorAll('style'), function (st) { if (!st.hasAttribute('data-quelle') && !st.__eingebettet) st.textContent = cssUrls(st.textContent, pfad, dateien); });
    // Skripte einbetten
    let n = 0;
    Array.prototype.forEach.call(doc.querySelectorAll('script'), function (s) {
      n++;
      const src = s.getAttribute('src');
      if (src) {
        const p = aufloesen(pfad, src), x = p && dateien[p];
        if (!x || x.text === undefined) return;
        s.removeAttribute('src'); s.textContent = x.text + '\n//# sourceURL=' + p.replace(/[^\w./-]/g, '_');
      } else if (s.textContent.trim() && !/json|template/i.test(s.type || '')) s.textContent = s.textContent + '\n//# sourceURL=' + pfad.replace(/[^\w./-]/g, '_') + '-skript-' + n;
    });
    // Bilder, Medien, Icons
    [['img', 'src'], ['source', 'src'], ['video', 'src'], ['video', 'poster'], ['audio', 'src'], ['input', 'src'], ['link[rel~="icon"]', 'href'], ['object', 'data'], ['embed', 'src'], ['track', 'src']].forEach(function (z) {
      Array.prototype.forEach.call(doc.querySelectorAll(z[0] + '[' + z[1] + ']'), function (e) { const p = aufloesen(pfad, e.getAttribute(z[1])); if (p && dateien[p]) { if (mitBruecke) e.setAttribute('data-original-' + z[1], e.getAttribute(z[1])); e.setAttribute(z[1], alsDatenUrl(dateien[p], p)); } });
    });
    Array.prototype.forEach.call(doc.querySelectorAll('[srcset]'), function (e) { e.setAttribute('srcset', e.getAttribute('srcset').split(',').map(function (t) { const s = t.trim().split(/\s+/), p = aufloesen(pfad, s[0]); return (p && dateien[p] ? alsDatenUrl(dateien[p], p) : s[0]) + (s[1] ? ' ' + s[1] : ''); }).join(', ')); });
    Array.prototype.forEach.call(doc.querySelectorAll('[style]'), function (e) { e.setAttribute('style', cssUrls(e.getAttribute('style'), pfad, dateien)); });
    if (mitBruecke) { const b = doc.createElement('script'); b.textContent = BRUECKE; const h = doc.head || doc.documentElement; h.insertBefore(b, h.firstChild); }
    const dt = doc.doctype ? '<!DOCTYPE ' + doc.doctype.name + '>\n' : '<!DOCTYPE html>\n';
    return dt + doc.documentElement.outerHTML;
  }

  function erstellen(iframe, o) {
    o = o || {};
    iframe.setAttribute('sandbox', 'allow-scripts allow-modals allow-forms');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    let pfad = 'index.html', tests = {}, nr = 0, DATEIEN = {};
    window.addEventListener('message', function (e) {
      if (e.source !== iframe.contentWindow) return;
      const m = e.data || {}; if (!m.webvorschau) return;
      if (m.art === 'konsole' && o.konsole) o.konsole(String(m.stufe || 'log'), String(m.text || '').slice(0, 2000), String(m.ort || '').slice(0, 200));
      else if (m.art === 'navi') { const p = aufloesen(pfad, String(m.href || '')); if (p && DATEIEN[p] && /\.html?$/i.test(p)) { if (o.navi) o.navi(p); else zeige(DATEIEN, p); } else if (o.konsole) o.konsole('warn', 'Link ins Leere: ' + String(m.href).slice(0, 200), ''); }
      else if ((m.art === 'test' || m.art === 'syntax') && tests[m.id]) { tests[m.id]({ ok: m.ok === true, text: String(m.text || '').slice(0, 300), zeile: Math.max(0, +m.zeile || 0) }); delete tests[m.id]; }
      else if (m.art === 'geladen' && o.geladen) o.geladen();
    });
    function frage(art, code) {
      return new Promise(function (fertig) {
        const id = ++nr; tests[id] = fertig;
        try { iframe.contentWindow.postMessage({ webvorschauAuftrag: 1, art: art, id: id, code: code }, '*'); } catch (e) { delete tests[id]; fertig({ ok: false, text: 'Vorschau nicht bereit' }); return; }
        setTimeout(function () { if (tests[id]) { delete tests[id]; fertig({ ok: false, text: 'Keine Antwort von der Vorschau (Endlosschleife?)', zeitueber: true }); } }, 2500);
      });
    }
    function zeige(dateien, p) { DATEIEN = dateien; pfad = p || pfad; iframe.srcdoc = bauen(dateien, pfad, true); }
    return {
      zeige: zeige,
      pfad: function () { return pfad; },
      pruefe: function (code) { return frage('test', code); },
      frage: frage,
      ausfuehren: function (code) { try { iframe.contentWindow.postMessage({ webvorschauAuftrag: 1, art: 'eval', code: code }, '*'); } catch (e) { /* egal */ } }
    };
  }
  // Syntaxprüfung für JavaScript in einem eigenen, unsichtbaren Sandbox-Rahmen (der Code wird nicht ausgeführt)
  let pruefer = null, prueferBereit = null;
  function syntax(code) {
    if (!pruefer) {
      const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; document.body.appendChild(f);
      prueferBereit = new Promise(function (bereit) { pruefer = erstellen(f, { geladen: bereit }); });
      pruefer.zeige({ 'p.html': { text: '<!DOCTYPE html><title>Prüfung</title>' } }, 'p.html');
    }
    return prueferBereit.then(function () { return pruefer.frage('syntax', code); });
  }
  window.WebVorschau = { erstellen: erstellen, syntax: syntax, einzelDatei: function (d, p) { return bauen(d, p, false); }, aufloesen: aufloesen, mime: function (p) { return MIME[endung(p)] || 'application/octet-stream'; } };
})();
