/*
 * Code-Editor für Strukturierten Text (IEC 61131-3) und ähnliche Sprachen
 * =====================================================================
 * CodeEditor.erstellen(textarea, {
 *   sprache:   { schluessel: [...], typen: [...], bausteine: { TON: 'IN, PT → Q, ET', … }, funktionen: { ABS: 'x', … } },
 *   woerter:   function () -> [[wort, art, info]]   – zusätzliche Namen (Symbole, Variablen)
 *   vorlagen:  [[name, text]]                        – Codevorlagen; „|“ markiert die Schreibmarke
 *   wert:      function (name) -> [text, an] | null  – Online-Werte (nur wenn eingeschaltet)
 *   speichern: function ()                            – Strg+S
 *   uebersetzen: function ()                          – Strg+Enter
 * })
 * Die Textarea bleibt das Original: value, input-Ereignisse und Rückgängig funktionieren wie gewohnt.
 * Rückgabe: { marken(liste), springe(zeile), einfuegen(text), formatieren(), suchen(ersetzen), online(an), gliederung(), neu() }
 */
(function () {
  'use strict';
  const LH = 20, PAD = 10, PADL = 12;
  function el(tag, k, t) { const e = document.createElement(tag); if (k) e.className = k; if (t !== undefined) e.textContent = t; return e; }
  function knopf(t, titel, f) { const b = el('button', 'ce-knopf', t); b.type = 'button'; b.title = titel; b.setAttribute('aria-label', titel); b.addEventListener('click', f); return b; }
  const RE = /(\(\*[\s\S]*?(?:\*\)|$))|(\/\*[\s\S]*?(?:\*\/|$))|(\/\/[^\n]*)|('(?:[^'\n$]|\$.)*'?)|("[^"\n]*"?)|(%[IQM][XBWDL]?\d+(?:\.\d+)?|\b[EAIQM]\d+\.\d\b)|(\b(?:T|TIME|LT|LTIME)#[\w.]+|\b[A-Za-z]+#-?[\w.]+|\b(?:16#[0-9A-Fa-f_]+|8#[0-7_]+|2#[01_]+)|\b\d[\d_]*(?:\.\d+)?(?:[eE][-+]?\d+)?\b)|(\{[^}\n]*\}?)|([A-Za-z_][A-Za-z0-9_]*)|(:=|=>|<>|<=|>=|\*\*|[-+*/=<>&;:,.()[\]])/g;
  const OEFFNEN = /^(VAR(_\w+)?|PROGRAM|FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK|STRUCT|TYPE|REGION|REPEAT|BEGIN)\b/i;

  function erstellen(ta, o) {
    o = o || {};
    const S = o.sprache || {};
    // Sprachmodus aus CodeEditor.sprachen (z. B. html, css, js); ohne Modus: Strukturierter Text
    let MOD = o.modus && window.CodeEditor.sprachen[o.modus] ? window.CodeEditor.sprachen[o.modus] : null;
    const SW = {}, TY = {}, FB = {}, FN = {};
    (S.schluessel || []).forEach(function (w) { SW[w.toUpperCase()] = 1; });
    (S.typen || []).forEach(function (w) { TY[w.toUpperCase()] = 1; });
    Object.keys(S.bausteine || {}).forEach(function (w) { FB[w.toUpperCase()] = S.bausteine[w]; });
    Object.keys(S.funktionen || {}).forEach(function (w) { FN[w.toUpperCase()] = S.funktionen[w]; });
    let MARKEN = [], ONLINE = false, TREFFER = [], TREFFER_I = -1, plan = 0;

    // ---------- Aufbau ----------
    const wurzel = el('div', 'ce');
    const such = el('div', 'ce-such'); such.hidden = true;
    const sIn = el('input'); sIn.type = 'search'; sIn.placeholder = 'Suchen'; sIn.setAttribute('aria-label', 'Suchen'); sIn.setAttribute('data-nicht-merken', '');
    const rIn = el('input'); rIn.type = 'text'; rIn.placeholder = 'Ersetzen durch'; rIn.setAttribute('aria-label', 'Ersetzen durch'); rIn.setAttribute('data-nicht-merken', '');
    const gross = el('label', 'ce-schalter'); const grossC = el('input'); grossC.type = 'checkbox'; grossC.setAttribute('data-nicht-merken', ''); gross.append(grossC, document.createTextNode('Aa')); gross.title = 'Groß-/Kleinschreibung beachten';
    const wort = el('label', 'ce-schalter'); const wortC = el('input'); wortC.type = 'checkbox'; wortC.setAttribute('data-nicht-merken', ''); wort.append(wortC, document.createTextNode('ganzes Wort')); wort.title = 'Nur ganze Wörter';
    const sZahl = el('span', 'ce-zahl', '');
    const zIn = el('input'); zIn.inputMode = 'numeric'; zIn.placeholder = 'Zeile'; zIn.setAttribute('aria-label', 'Gehe zu Zeile'); zIn.setAttribute('data-nicht-merken', ''); zIn.className = 'ce-zeile-in';
    such.append(sIn, knopf('↑', 'Vorheriger Treffer (Umschalt+F3)', function () { weiter(-1); }), knopf('↓', 'Nächster Treffer (F3)', function () { weiter(1); }), gross, wort, sZahl,
      rIn, knopf('Ersetzen', 'Diesen Treffer ersetzen', function () { ersetzeEinen(); }), knopf('Alle', 'Alle Treffer ersetzen', function () { ersetzeAlle(); }), zIn,
      knopf('✕', 'Suchleiste schließen (Esc)', function () { suchZu(); }));
    const koerper = el('div', 'ce-koerper');
    const rinne = el('div', 'ce-rinne'), rinneIn = el('div', 'ce-rinne-in'); rinne.append(rinneIn); rinne.setAttribute('aria-hidden', 'true');
    const bereich = el('div', 'ce-bereich');
    const farbe = el('pre', 'ce-farbe'), farbeIn = el('code'); farbe.append(farbeIn); farbe.setAttribute('aria-hidden', 'true');
    const lagen = el('div', 'ce-lagen'); lagen.setAttribute('aria-hidden', 'true');
    const vorschlag = el('div', 'ce-vorschlag'); vorschlag.setAttribute('role', 'listbox'); vorschlag.hidden = true;
    const status = el('div', 'ce-status');
    ta.parentNode.insertBefore(wurzel, ta);
    bereich.append(lagen, farbe, ta, vorschlag);
    koerper.append(rinne, bereich);
    wurzel.append(such, koerper, status);
    ta.classList.add('ce-text'); ta.setAttribute('wrap', 'off');
    const messer = el('span', 'ce-messer', 'MMMMMMMMMM'); bereich.append(messer);
    const zw = function () { return messer.getBoundingClientRect().width / 10 || 8; };

    // ---------- Färben ----------
    function zeilenTokens(text) {
      const zeilen = [[]]; let pos = 0, m;
      const push = function (t, k) { const teile = t.split('\n'); teile.forEach(function (x, i) { if (i) zeilen.push([]); if (x) zeilen[zeilen.length - 1].push([x, k]); }); };
      if (MOD) { MOD.tokens(text).forEach(function (t) { push(t[0], t[1]); }); return zeilen; }
      RE.lastIndex = 0;
      while ((m = RE.exec(text))) {
        if (m.index > pos) push(text.slice(pos, m.index), '');
        let k = '';
        if (m[1] || m[2] || m[3]) k = 'kom'; else if (m[4]) k = 'str'; else if (m[5]) k = 'name'; else if (m[6]) k = 'adr'; else if (m[7]) k = 'zahl'; else if (m[8]) k = 'kom';
        else if (m[9]) { const u = m[9].toUpperCase(); k = SW[u] ? (u === 'TRUE' || u === 'FALSE' ? 'zahl' : 'sw') : TY[u] ? 'typ' : FB[u] ? 'fb' : FN[u] || /^\w+_TO_\w+$/.test(u) ? 'fn' : 'id'; }
        else if (m[10]) k = 'op';
        push(m[0], k); pos = m.index + m[0].length;
        if (!m[0].length) RE.lastIndex++;
      }
      if (pos < text.length) push(text.slice(pos), '');
      return zeilen;
    }
    function bezeichner(tokens) { const n = []; tokens.forEach(function (t, i) { if ((t[1] === 'id' || t[1] === 'adr' || t[1] === 'name') && n.indexOf(t[0]) < 0) { const nach = tokens[i + 1]; if (nach && nach[1] === 'op' && nach[0] === '(') return; n.push(t[0].replace(/"/g, '')); } }); return n; }
    function zeichnen() {
      plan = 0;
      const text = ta.value, z = zeilenTokens(text), frag = document.createDocumentFragment();
      const mz = {}; MARKEN.forEach(function (x) { if (!mz[x.z] || x.art === 'fehler') mz[x.z] = x; });
      const cz = aktuelleZeile();
      const oben = Math.floor(ta.scrollTop / LH) - 2, unten = oben + Math.ceil(ta.clientHeight / LH) + 4;
      z.forEach(function (toks, i) {
        const d = el('div', 'ce-z' + (mz[i + 1] ? ' ce-z-' + mz[i + 1].art : '') + (i + 1 === cz ? ' ce-z-aktiv' : ''));
        toks.forEach(function (t) { if (t[1]) d.append(el('span', 'ce-' + t[1], t[0])); else d.append(document.createTextNode(t[0])); });
        if (ONLINE && o.wert && i >= oben && i <= unten) {
          bezeichner(toks).slice(0, 4).forEach(function (n) { const w = o.wert(n); if (!w) return; d.append(el('span', 'ce-wert' + (w[1] === true ? ' an' : w[1] === false ? ' aus' : ''), n + ' = ' + w[0])); });
        }
        if (!toks.length) d.append(document.createTextNode(' '));
        frag.append(d);
      });
      farbeIn.textContent = ''; farbeIn.append(frag);
      // Rinne
      const rf = document.createDocumentFragment();
      z.forEach(function (x, i) { const m = mz[i + 1], d = el('div', 'ce-nr' + (m ? ' ce-nr-' + m.art : '') + (i + 1 === cz ? ' ce-nr-aktiv' : ''), String(i + 1)); if (m) d.title = m.text; d.setAttribute('data-z', String(i + 1)); rf.append(d); });
      rinneIn.textContent = ''; rinneIn.append(rf);
      lagenZeichnen(); scrollen(); statusZeigen(z.length);
    }
    function neu() { if (!plan) plan = requestAnimationFrame(zeichnen); }
    function scrollen() {
      farbeIn.style.transform = 'translate(' + (-ta.scrollLeft) + 'px,' + (-ta.scrollTop) + 'px)';
      lagen.style.transform = farbeIn.style.transform;
      rinneIn.style.transform = 'translateY(' + (-ta.scrollTop) + 'px)';
    }
    function lagenZeichnen() {
      lagen.textContent = ''; const w = zw();
      const anf = zeileSpalte(0), lz = ta.value.split('\n');
      void anf;
      TREFFER.forEach(function (t, i) {
        const p = zeileSpalte(t[0]); const zeile = lz[p[0] - 1] || '';
        const x = PADL + spalteBreite(zeile.slice(0, p[1] - 1)) * w, b = Math.max(2, spalteBreite(ta.value.slice(t[0], t[1])) * w);
        const d = el('div', 'ce-treffer' + (i === TREFFER_I ? ' ce-treffer-akt' : '')); d.style.left = x + 'px'; d.style.top = (PAD + (p[0] - 1) * LH) + 'px'; d.style.width = b + 'px'; lagen.append(d);
      });
      // passende Klammer
      const k = klammer(); if (k) k.forEach(function (pos) { const p = zeileSpalte(pos), zeile = lz[p[0] - 1] || ''; const d = el('div', 'ce-klammer'); d.style.left = (PADL + spalteBreite(zeile.slice(0, p[1] - 1)) * w) + 'px'; d.style.top = (PAD + (p[0] - 1) * LH) + 'px'; d.style.width = w + 'px'; lagen.append(d); });
    }
    const spalteBreite = function (s) { let n = 0; for (let i = 0; i < s.length; i++) n += s[i] === '\t' ? 2 - (n % 2) : 1; return n; };
    function zeileSpalte(pos) { const v = ta.value.slice(0, pos), z = v.split('\n'); return [z.length, z[z.length - 1].length + 1]; }
    function aktuelleZeile() { return zeileSpalte(ta.selectionStart)[0]; }
    function klammer() {
      const v = ta.value, p = ta.selectionStart, paare = { '(': ')', '[': ']' }, zu = { ')': '(', ']': '[' };
      let i = -1; if (paare[v[p]] || zu[v[p]]) i = p; else if (paare[v[p - 1]] || zu[v[p - 1]]) i = p - 1;
      if (i < 0) return null;
      const c = v[i], vor = !!paare[c], gegen = vor ? paare[c] : zu[c]; let tiefe = 0;
      for (let j = i; vor ? j < v.length : j >= 0; j += vor ? 1 : -1) { if (v[j] === c) tiefe++; else if (v[j] === gegen) { tiefe--; if (!tiefe) return [i, j]; } if (Math.abs(j - i) > 5000) break; }
      return null;
    }
    function statusZeigen(n) {
      const p = zeileSpalte(ta.selectionStart), sel = Math.abs(ta.selectionEnd - ta.selectionStart);
      const f = MARKEN.filter(function (x) { return x.art === 'fehler'; }).length, w = MARKEN.filter(function (x) { return x.art === 'warn'; }).length;
      status.textContent = '';
      status.append(el('span', '', 'Zeile ' + p[0] + ', Spalte ' + p[1] + (sel ? ' · ' + sel + ' markiert' : '') + ' · ' + n + ' Zeilen'));
      const sm = el('span', 'ce-status-marken');
      if (f) { const b = el('button', 'ce-status-f', '✗ ' + f + ' Fehler'); b.type = 'button'; b.addEventListener('click', function () { springe(MARKEN.filter(function (x) { return x.art === 'fehler'; })[0].z); }); sm.append(b); }
      if (w) { const b = el('button', 'ce-status-w', '⚠ ' + w + ' Warnung' + (w > 1 ? 'en' : '')); b.type = 'button'; b.addEventListener('click', function () { const akt = aktuelleZeile(), l = MARKEN.filter(function (x) { return x.art === 'warn'; }); springe((l.filter(function (x) { return x.z > akt; })[0] || l[0]).z); }); sm.append(b); }
      if (!f && !w) sm.append(el('span', 'ce-status-ok', '✓ keine Meldungen'));
      if (ONLINE) sm.append(el('span', 'ce-status-online', '● Online'));
      status.append(sm);
      const m = MARKEN.filter(function (x) { return x.z === p[0]; })[0];
      if (m) status.append(el('span', 'ce-status-text ce-' + m.art, m.text));
    }

    // ---------- Bearbeiten (über insertText, damit Rückgängig funktioniert) ----------
    function ersetze(a, b, text, selA, selB) {
      ta.focus(); ta.setSelectionRange(a, b);
      let ok = false; try { ok = document.execCommand('insertText', false, text); } catch (e) { ok = false; }
      if (!ok || ta.value.slice(a, a + text.length) !== text) { ta.setRangeText(text, a, b, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
      if (selA !== undefined) ta.setSelectionRange(selA, selB === undefined ? selA : selB);
      neu();
    }
    function zeilenbereich() { const v = ta.value, a = v.lastIndexOf('\n', ta.selectionStart - 1) + 1; let e = ta.selectionEnd; if (e > ta.selectionStart && v[e - 1] === '\n') e--; let b = v.indexOf('\n', e); if (b < 0) b = v.length; return [a, b]; }
    const einrueck = function (z) { return /^\s*/.exec(z)[0]; };
    function einfuegen(text) {
      const v = ta.value, a = ta.selectionStart, zs = v.lastIndexOf('\n', a - 1) + 1, ind = einrueck(v.slice(zs, a));
      const leer = /^\s*$/.test(v.slice(zs, a));
      let t = text.split('\n').map(function (x, i) { return i ? ind + x : x; }).join('\n');
      if (!leer) t = '\n' + ind + t;
      const marke = t.indexOf('|'); t = t.replace('|', '');
      ersetze(a, ta.selectionEnd, t, marke >= 0 ? a + marke : a + t.length);
    }
    function kommentar() {
      if (MOD && MOD.kommentar && MOD.kommentar[1]) {   // Blockkommentar um die markierten Zeilen
        const r = zeilenbereich(), t = ta.value.slice(r[0], r[1]), a = MOD.kommentar[0], b = MOD.kommentar[1], ind = einrueck(t);
        const innen = t.trim();
        const neuT = innen.indexOf(a) === 0 && innen.slice(-b.length) === b ? ind + innen.slice(a.length, innen.length - b.length).trim() : ind + a + ' ' + innen + ' ' + b;
        return ersetze(r[0], r[1], neuT, r[0], r[0] + neuT.length);
      }
      const r = zeilenbereich(), z = ta.value.slice(r[0], r[1]).split('\n');
      const alle = z.every(function (x) { return /^\s*\/\//.test(x) || !x.trim(); });
      const min = Math.min.apply(null, z.filter(function (x) { return x.trim(); }).map(function (x) { return einrueck(x).length; }).concat([999]));
      const neuZ = z.map(function (x) { if (!x.trim()) return x; return alle ? x.replace(/^(\s*)\/\/ ?/, '$1') : x.slice(0, min) + '// ' + x.slice(min); }).join('\n');
      ersetze(r[0], r[1], neuZ, r[0], r[0] + neuZ.length);
    }
    function einruecken(weniger) {
      const r = zeilenbereich(), z = ta.value.slice(r[0], r[1]).split('\n');
      const neuZ = z.map(function (x) { return weniger ? x.replace(/^( {1,2}|\t)/, '') : '  ' + x; }).join('\n');
      ersetze(r[0], r[1], neuZ, r[0], r[0] + neuZ.length);
    }
    function zeilenSchieben(rauf) {
      const v = ta.value, r = zeilenbereich();
      if (rauf && r[0] === 0) return; if (!rauf && r[1] >= v.length) return;
      const block = v.slice(r[0], r[1]), a0 = ta.selectionStart - r[0], b0 = ta.selectionEnd - r[0];
      if (rauf) { const vs = v.lastIndexOf('\n', r[0] - 2) + 1, vor = v.slice(vs, r[0] - 1); ersetze(vs, r[1], block + '\n' + vor, vs + a0, vs + b0); }
      else { let ne = v.indexOf('\n', r[1] + 1); if (ne < 0) ne = v.length; const nach = v.slice(r[1] + 1, ne), s = r[0] + nach.length + 1; ersetze(r[0], ne, nach + '\n' + block, s + a0, s + b0); }
    }
    function verdoppeln() { const r = zeilenbereich(), block = ta.value.slice(r[0], r[1]); ersetze(r[1], r[1], '\n' + block, r[1] + 1 + (ta.selectionStart - r[0]), r[1] + 1 + (ta.selectionEnd - r[0])); }
    function zeileLoeschen() { const v = ta.value, r = zeilenbereich(); const b = r[1] < v.length ? r[1] + 1 : r[1], a = r[1] < v.length || r[0] === 0 ? r[0] : r[0] - 1; ersetze(a, b, '', a); }
    function enter() {
      if (MOD) {
        const v = ta.value, a = ta.selectionStart, zs = v.lastIndexOf('\n', a - 1) + 1, zeile = v.slice(zs, a), ind = einrueck(zeile), nach = v.slice(ta.selectionEnd, ta.selectionEnd + 40);
        const auf = MOD.oeffnet(zeile), zwischen = MOD.zwischen && MOD.zwischen(zeile, nach);
        if (zwischen) { const t = '\n' + ind + '  ' + '\n' + ind; return ersetze(a, ta.selectionEnd, t, a + ind.length + 3); }
        return ersetze(a, ta.selectionEnd, '\n' + ind + (auf ? '  ' : ''));
      }
      const v = ta.value, a = ta.selectionStart, zs = v.lastIndexOf('\n', a - 1) + 1, zeile = v.slice(zs, a);
      let ind = einrueck(zeile); const t = zeile.trim().replace(/\/\/.*$|\(\*.*?\*\)/g, '').trim(), U = t.toUpperCase();
      // passende Einrückung für END_…, ELSE, UNTIL in der aktuellen Zeile
      if (/^(END_\w+|ELSE|ELSIF|UNTIL)\b/.test(U)) {
        const davor = v.slice(0, zs).split('\n').reverse().filter(function (x) { return x.trim(); })[0];
        const ziel = davor !== undefined ? einrueck(davor).length - (/\b(THEN|DO|OF)\s*$|^(ELSE|REPEAT)\s*$/i.test(davor.trim()) || OEFFNEN.test(davor.trim()) && !/^END_/i.test(davor.trim()) ? 0 : 2) : 0;
        if (ziel >= 0 && ziel < ind.length) { const neuInd = ind.slice(0, ziel); ersetze(zs, zs + ind.length, neuInd, a - ind.length + ziel); ind = neuInd; return enter(); }
      }
      if (/\b(THEN|DO|OF)$/.test(U) || /^(ELSE|REPEAT)$/.test(U) || (OEFFNEN.test(t) && !/\bEND_/.test(U) && !/;\s*$/.test(t)) || /^[\w#.,\s-]+(\.\.[\w#-]+)?\s*:\s*$/.test(t) && !/:=/.test(t)) ind += '  ';
      ersetze(a, ta.selectionEnd, '\n' + ind);
    }
    function formatieren() {
      if (MOD) { if (!MOD.formatieren) return; const t2 = MOD.formatieren(ta.value); if (t2 !== ta.value) { const p = ta.selectionStart; ersetze(0, ta.value.length, t2, Math.min(p, t2.length)); } return; }
      const z = ta.value.split('\n'), aus = []; let lvl = 0, inKom = false; const stapel = [];
      const caseOben = function () { return stapel.length && stapel[stapel.length - 1].art === 'case'; };
      z.forEach(function (roh) {
        let t = roh.trim();
        if (inKom) { aus.push(roh); if (/\*\)/.test(roh)) inKom = false; return; }
        if (!t) { aus.push(''); return; }
        const ohne = t.replace(/\(\*.*?\*\)|\/\/.*$|'[^']*'/g, '').trim(), U = ohne.toUpperCase();
        let druck = lvl;
        if (/^END_CASE\b/.test(U) && caseOben()) { const c = stapel.pop(); lvl = c.basis; druck = lvl; }
        else if (/^(END_\w+|UNTIL)\b/.test(U)) { if (stapel.length) stapel.pop(); lvl = Math.max(0, lvl - 1); druck = lvl; }
        else if (/^(ELSE|ELSIF)\b/.test(U)) { if (caseOben()) { druck = stapel[stapel.length - 1].basis + 1; lvl = druck + 1; } else druck = Math.max(0, lvl - 1); }
        else if (caseOben() && /^[^:=]+:(?!=)/.test(ohne) && !/^(IF|FOR|WHILE|CASE|REPEAT)\b/.test(U)) { druck = stapel[stapel.length - 1].basis + 1; lvl = druck + 1; }
        aus.push(new Array(druck + 1).join('  ') + t);
        if (/\(\*/.test(t) && !/\*\)/.test(t)) inKom = true;
        if (/\bOF$/.test(U)) { stapel.push({ art: 'case', basis: druck }); lvl = druck + 1; }
        else if ((/\b(THEN|DO)$/.test(U) || /^REPEAT$/.test(U) || (OEFFNEN.test(ohne) && !/\bEND_/.test(U) && !/;\s*$/.test(ohne) && !/^(VAR\w*)\s+\w+\s*:/.test(U))) && !/^(ELSE|ELSIF)\b/.test(U)) { stapel.push({ art: 'block' }); lvl = druck + 1; }
        else if (/^ELSE$/.test(U) && !caseOben()) lvl = druck + 1;
        else if (/^ELSIF\b.*\bTHEN$/.test(U) && !caseOben()) lvl = druck + 1;
      });
      const t = aus.join('\n');
      if (t !== ta.value) { const p = ta.selectionStart; ersetze(0, ta.value.length, t, Math.min(p, t.length)); }
    }

    // ---------- Vorschläge ----------
    let VL = [], VI = 0, VA = 0;
    function alleWoerter() {
      const w = {}, add = function (n, art, info) { const k = n.toUpperCase(); if (!w[k]) w[k] = [n, art, info || '']; };
      (o.woerter ? o.woerter() : []).forEach(function (x) { add(x[0], x[1], x[2]); });
      if (MOD) { (MOD.woerter || []).forEach(function (x) { add(x[0], x[1], x[2]); }); const l0 = Object.keys(w).map(function (k) { return w[k]; }); (o.vorlagen || []).forEach(function (v) { l0.push([v[0], 'Vorlage', v[1]]); }); return l0.concat(MOD.eigene ? MOD.eigene(ta.value).filter(function (x) { return !w[x.toUpperCase()]; }).map(function (x) { return [x, 'im Text', '']; }) : []); }
      // Deklarationen im Text
      const rx = /^\s*([A-Za-z_][\w]*(?:\s*,\s*[A-Za-z_][\w]*)*)\s*(?:AT\s+%?\S+\s*)?:\s*([A-Za-z_][\w]*(?:\[[^\]]*\])?(?:\s+OF\s+\w+)?)/gm; let m;
      const ohneKom = ta.value.replace(/\(\*[\s\S]*?\*\)|\/\*[\s\S]*?\*\//g, ' ');
      while ((m = rx.exec(ohneKom))) { if (SW[m[1].toUpperCase()]) continue; m[1].split(',').forEach(function (n) { n = n.trim(); if (n && !SW[n.toUpperCase()]) add(n, 'Variable', m[2]); }); }
      const ru = /^\s*(PROGRAM|FUNCTION_BLOCK|FUNCTION)\s+([A-Za-z_]\w*)/gim; while ((m = ru.exec(ohneKom))) add(m[2], m[1] === 'FUNCTION' || m[1] === 'function' ? 'eigene Funktion' : 'Baustein', m[1].toUpperCase());
      Object.keys(FB).forEach(function (k) { add(k, 'Funktionsbaustein', FB[k]); });
      Object.keys(FN).forEach(function (k) { add(k, 'Funktion', FN[k]); });
      Object.keys(TY).forEach(function (k) { add(k, 'Datentyp'); });
      Object.keys(SW).forEach(function (k) { add(k, 'Schlüsselwort'); });
      const l = Object.keys(w).map(function (k) { return w[k]; });
      (o.vorlagen || []).forEach(function (v) { l.push([v[0], 'Vorlage', v[1]]); });
      return l;
    }
    function wortVorMarke() { const v = ta.value, p = ta.selectionStart; let a = p;
      if (MOD) { while (a > 0 && /[\w-]/.test(v[a - 1])) a--; return [a, v.slice(a, p)]; } while (a > 0 && /[\w#%.]/.test(v[a - 1])) a--; const w = v.slice(a, p); return [a, w.indexOf('.') >= 0 ? null : w]; }
    function vorschlagZeigen(erzwingen) {
      const wv = wortVorMarke(); if (wv[1] === null || (!erzwingen && wv[1].length < 2)) return vorschlagZu();
      if (istInKommentar(ta.selectionStart)) return vorschlagZu();
      const p = wv[1].toUpperCase();
      VL = alleWoerter().filter(function (x) { return x[0].toUpperCase().indexOf(p) === 0 && x[0].toUpperCase() !== p; });
      const nach = function (x) { return { Variable: 0, Vorlage: 1, Funktionsbaustein: 2, Baustein: 2, Funktion: 3, 'eigene Funktion': 3, Schlüsselwort: 4, Datentyp: 5 }[x[1]] || 0; };
      VL.sort(function (a, b) { return nach(a) - nach(b) || a[0].length - b[0].length; }); VL = VL.slice(0, 12);
      if (!VL.length) return vorschlagZu();
      VA = wv[0]; VI = 0; vorschlag.textContent = '';
      VL.forEach(function (x, i) {
        const d = el('div', 'ce-v' + (i === VI ? ' an' : '')); d.setAttribute('role', 'option'); d.id = 'ce-v-' + i;
        d.append(el('b', '', x[0]), el('small', '', x[1] + (x[2] && x[1] !== 'Vorlage' ? ' · ' + x[2] : '')));
        d.addEventListener('mousedown', function (e) { e.preventDefault(); VI = i; annehmen(); });
        vorschlag.append(d);
      });
      const pz = zeileSpalte(ta.selectionStart), zeile = ta.value.split('\n')[pz[0] - 1] || '';
      const x = PADL + spalteBreite(zeile.slice(0, wv[0] - (ta.value.lastIndexOf('\n', wv[0] - 1) + 1))) * zw() - ta.scrollLeft, y = PAD + pz[0] * LH - ta.scrollTop + 2;
      vorschlag.style.left = Math.max(0, Math.min(x, bereich.clientWidth - 260)) + 'px';
      vorschlag.style.top = (y + 220 > bereich.clientHeight && y > 240 ? y - LH - 4 - Math.min(VL.length, 8) * 30 : y) + 'px';
      vorschlag.hidden = false; ta.setAttribute('aria-activedescendant', 'ce-v-0');
    }
    function vorschlagZu() { vorschlag.hidden = true; VL = []; ta.removeAttribute('aria-activedescendant'); }
    function vorschlagWahl(d) { VI = (VI + d + VL.length) % VL.length; Array.prototype.forEach.call(vorschlag.children, function (c, i) { c.className = 'ce-v' + (i === VI ? ' an' : ''); }); const c = vorschlag.children[VI]; if (c) { c.scrollIntoView({ block: 'nearest' }); ta.setAttribute('aria-activedescendant', c.id); } }
    function annehmen() {
      const x = VL[VI]; if (!x) return; vorschlagZu();
      if (x[1] === 'Vorlage') { ersetze(VA, ta.selectionStart, ''); einfuegen(x[2]); return; }
      let t = x[0];
      if (x[1] === 'Funktion' || x[1] === 'eigene Funktion') { ersetze(VA, ta.selectionStart, t + '()', VA + t.length + 1); return; }
      ersetze(VA, ta.selectionStart, t, VA + t.length);
    }
    function istInKommentar(pos) { const v = ta.value.slice(0, pos); const a = v.lastIndexOf('(*'), b = v.lastIndexOf('*)'); if (a > b) return true; const zs = v.lastIndexOf('\n') + 1; return v.slice(zs).indexOf('//') >= 0; }

    // ---------- Suchen und Ersetzen ----------
    function suchRegex() {
      const s = sIn.value; if (!s) return null;
      const e = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try { return new RegExp(wortC.checked ? '\\b' + e + '\\b' : e, grossC.checked ? 'g' : 'gi'); } catch (x) { return null; }
    }
    function trefferSuchen() {
      TREFFER = []; const r = suchRegex(); if (r) { let m; while ((m = r.exec(ta.value)) && TREFFER.length < 2000) { TREFFER.push([m.index, m.index + m[0].length]); if (!m[0].length) r.lastIndex++; } }
      sZahl.textContent = sIn.value ? (TREFFER.length ? (TREFFER_I >= 0 ? TREFFER_I + 1 : 0) + '/' + TREFFER.length : 'keine Treffer') : '';
      neu();
    }
    function weiter(d) {
      trefferSuchen(); if (!TREFFER.length) return;
      const p = d > 0 ? ta.selectionEnd : ta.selectionStart;
      let i = d > 0 ? TREFFER.findIndex(function (t) { return t[0] >= p; }) : -1;
      if (d < 0) { for (let k = TREFFER.length - 1; k >= 0; k--) if (TREFFER[k][1] <= p - (ta.selectionEnd > ta.selectionStart ? 1 : 0) && TREFFER[k][0] < ta.selectionStart) { i = k; break; } }
      if (i < 0) i = d > 0 ? 0 : TREFFER.length - 1;
      TREFFER_I = i; const t = TREFFER[i];
      ta.focus(); ta.setSelectionRange(t[0], t[1]); sichtbar(zeileSpalte(t[0])[0]); sZahl.textContent = (i + 1) + '/' + TREFFER.length; neu();
    }
    function ersetzeEinen() {
      const r = suchRegex(); if (!r) return;
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); r.lastIndex = 0;
      const m = r.exec(sel);
      if (m && m.index === 0 && m[0].length === sel.length) ersetze(ta.selectionStart, ta.selectionEnd, rIn.value);
      weiter(1);
    }
    function ersetzeAlle() {
      const r = suchRegex(); if (!r) return; trefferSuchen(); const n = TREFFER.length; if (!n) return;
      const t = ta.value.replace(r, function () { return rIn.value; });
      ersetze(0, ta.value.length, t, 0); trefferSuchen(); sZahl.textContent = n + ' ersetzt';
    }
    function suchen(mitErsetzen) {
      such.hidden = false; wurzel.classList.toggle('ce-mit-ersetzen', !!mitErsetzen);
      const sel = ta.value.slice(ta.selectionStart, ta.selectionEnd); if (sel && sel.indexOf('\n') < 0) sIn.value = sel;
      sIn.focus(); sIn.select(); trefferSuchen();
    }
    function suchZu() { such.hidden = true; TREFFER = []; TREFFER_I = -1; ta.focus(); neu(); }
    sIn.addEventListener('input', function () { TREFFER_I = -1; trefferSuchen(); });
    [grossC, wortC].forEach(function (c) { c.addEventListener('change', trefferSuchen); });
    sIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); weiter(e.shiftKey ? -1 : 1); } else if (e.key === 'Escape') suchZu(); });
    rIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ersetzeEinen(); } else if (e.key === 'Escape') suchZu(); });
    zIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); const n = parseInt(zIn.value, 10); if (isFinite(n)) springe(n); } else if (e.key === 'Escape') suchZu(); });

    // ---------- Springen ----------
    function sichtbar(z) { const y = (z - 1) * LH; if (y < ta.scrollTop + LH || y > ta.scrollTop + ta.clientHeight - 3 * LH) ta.scrollTop = Math.max(0, y - ta.clientHeight / 3); }
    function springe(z, nurMarke) {
      const zeilen = ta.value.split('\n'); z = Math.max(1, Math.min(zeilen.length, Math.round(z) || 1));
      let pos = 0; for (let i = 0; i < z - 1; i++) pos += zeilen[i].length + 1;
      ta.focus(); if (nurMarke) ta.setSelectionRange(pos, pos); else ta.setSelectionRange(pos + einrueck(zeilen[z - 1]).length, pos + zeilen[z - 1].length);
      sichtbar(z); neu();
    }
    rinne.addEventListener('click', function (e) { const z = e.target.getAttribute && e.target.getAttribute('data-z'); if (z) springe(+z); });

    // ---------- Tastatur ----------
    ta.addEventListener('keydown', function (e) {
      const strg = e.ctrlKey || e.metaKey, k = e.key;
      if (!vorschlag.hidden) {
        if (k === 'ArrowDown') { e.preventDefault(); return vorschlagWahl(1); }
        if (k === 'ArrowUp') { e.preventDefault(); return vorschlagWahl(-1); }
        if (k === 'Enter' || k === 'Tab') { e.preventDefault(); return annehmen(); }
        if (k === 'Escape') { e.preventDefault(); return vorschlagZu(); }
      }
      if (strg && (k === ' ' || k === 'Spacebar')) { e.preventDefault(); return vorschlagZeigen(true); }
      if (k === 'Tab') { e.preventDefault(); if (e.shiftKey || ta.selectionStart !== ta.selectionEnd && ta.value.slice(ta.selectionStart, ta.selectionEnd).indexOf('\n') >= 0) return einruecken(e.shiftKey); return ersetze(ta.selectionStart, ta.selectionEnd, '  '); }
      if (k === 'Enter' && !strg && !e.shiftKey && !e.altKey) { e.preventDefault(); return enter(); }
      if (strg && k === 'Enter') { e.preventDefault(); if (o.uebersetzen) o.uebersetzen(); return; }
      if (strg && (k === '/' || k === '7' && e.shiftKey || e.code === 'Slash')) { e.preventDefault(); return kommentar(); }
      if (strg && (k === 'f' || k === 'F') && !e.shiftKey) { e.preventDefault(); return suchen(false); }
      if (strg && (k === 'h' || k === 'H')) { e.preventDefault(); return suchen(true); }
      if (strg && (k === 'g' || k === 'G')) { e.preventDefault(); suchen(false); zIn.focus(); return; }
      if (k === 'F3') { e.preventDefault(); if (!sIn.value) return suchen(false); return weiter(e.shiftKey ? -1 : 1); }
      if (strg && (k === 'd' || k === 'D')) { e.preventDefault(); return verdoppeln(); }
      if (strg && e.shiftKey && (k === 'k' || k === 'K')) { e.preventDefault(); return zeileLoeschen(); }
      if (e.altKey && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); return zeilenSchieben(k === 'ArrowUp'); }
      if (e.shiftKey && e.altKey && (k === 'f' || k === 'F')) { e.preventDefault(); return formatieren(); }
      if (strg && (k === 's' || k === 'S')) { e.preventDefault(); if (o.speichern) o.speichern(); return; }
      if (MOD && !strg && !e.altKey) {
        const s0 = ta.selectionStart, s1 = ta.selectionEnd, nachZ = ta.value[s1], sel = ta.value.slice(s0, s1);
        const paar = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'", '`': '`' }[k];
        if (paar && MOD.paare !== false) {
          if (sel && sel.indexOf('\n') < 0) { e.preventDefault(); return ersetze(s0, s1, k + sel + paar, s0 + 1, s1 + 1); }
          if ((k === '"' || k === "'" || k === '`') && nachZ === k) { e.preventDefault(); ta.setSelectionRange(s0 + 1, s0 + 1); return neu(); }
          if (!nachZ || /[\s;),\]}>]/.test(nachZ)) { const vorZ = ta.value[s0 - 1]; if ((k === "'" || k === '"') && vorZ && /\w/.test(vorZ)) return; e.preventDefault(); return ersetze(s0, s1, k + paar, s0 + 1); }
        }
        if ((k === ')' || k === ']' || k === '}') && nachZ === k && s0 === s1) { e.preventDefault(); ta.setSelectionRange(s0 + 1, s0 + 1); return neu(); }
        if (k === '}' && s0 === s1) { const zs = ta.value.lastIndexOf('\n', s0 - 1) + 1, vor = ta.value.slice(zs, s0); if (/^\s+$/.test(vor)) { e.preventDefault(); const neuInd = vor.slice(0, Math.max(0, vor.length - 2)); return ersetze(zs, s0, neuInd + '}', zs + neuInd.length + 1); } }
        // schließendes Tag von Hand getippt, obwohl es schon automatisch dasteht: zusammenführen
        if (k === '>' && MOD.tagSchliessen && s0 === s1) { const m = /<\/([\w-]+)$/.exec(ta.value.slice(Math.max(0, s0 - 40), s0)); if (m && ta.value.slice(s0, s0 + m[1].length + 3) === '</' + m[1] + '>') { e.preventDefault(); return ersetze(s0 - m[0].length, s0 + m[1].length + 3, '</' + m[1] + '>', s0 - m[0].length + m[1].length + 3); } }
        if (k === '>' && MOD.tagSchliessen && s0 === s1) { const zu = MOD.tagSchliessen(ta.value.slice(Math.max(0, s0 - 300), s0)); if (zu) { e.preventDefault(); return ersetze(s0, s1, '>' + zu, s0 + 1); } }
      }
      if (k === '(' && !strg && !MOD) { const nachZ = ta.value[ta.selectionEnd]; if (ta.selectionStart === ta.selectionEnd && (!nachZ || /[\s;),]/.test(nachZ))) { e.preventDefault(); return ersetze(ta.selectionStart, ta.selectionEnd, '()', ta.selectionStart + 1); } }
      if (!MOD && k === ')' && ta.value[ta.selectionStart] === ')' && ta.selectionStart === ta.selectionEnd) { e.preventDefault(); ta.setSelectionRange(ta.selectionStart + 1, ta.selectionStart + 1); return neu(); }
      if (k === 'Escape' && !such.hidden) suchZu();
    });
    ta.addEventListener('input', function (e) {
      neu();
      if (e && e.inputType && /^insert/.test(e.inputType) && e.data && /[\w#]/.test(e.data)) vorschlagZeigen(false); else if (e && e.inputType && /^delete/.test(e.inputType) && !vorschlag.hidden) vorschlagZeigen(false); else if (!e || !e.inputType || !/^insert/.test(e.inputType)) vorschlagZu();
      if (!such.hidden) trefferSuchen();
    });
    ta.addEventListener('scroll', function () { scrollen(); if (ONLINE) neu(); vorschlagZu(); });
    ['click', 'keyup', 'select'].forEach(function (t) { ta.addEventListener(t, function (e) { if (t === 'keyup' && /^(Arrow|Home|End|Page)/.test(e.key) === false && t === 'keyup') return; neu(); }); });
    ta.addEventListener('mouseup', neu);
    ta.addEventListener('blur', function () { setTimeout(vorschlagZu, 150); });
    if (window.ResizeObserver) new ResizeObserver(function () { neu(); }).observe(ta);
    document.addEventListener('themawechsel', neu);

    // ---------- Gliederung ----------
    function gliederung() {
      if (MOD) return MOD.gliederung ? MOD.gliederung(ta.value) : [];
      const l = []; let inKom = false;
      ta.value.split('\n').forEach(function (z, i) {
        if (inKom) { if (/\*\)/.test(z)) inKom = false; return; }
        const t = z.replace(/\(\*.*?\*\)|\/\/.*$/g, '').trim(); if (/\(\*/.test(z) && !/\*\)/.test(z)) inKom = true;
        let m = /^(PROGRAM|FUNCTION_BLOCK|FUNCTION|ORGANIZATION_BLOCK)\s+"?([\w ]+?)"?(\s*:\s*(\w+))?\s*$/i.exec(t);
        if (m) return l.push({ z: i + 1, art: m[1].toUpperCase(), name: m[2].trim() + (m[4] ? ' : ' + m[4].toUpperCase() : ''), tiefe: 0 });
        m = /^(VAR(_\w+)?)\b/i.exec(t); if (m && !/^VAR\w*\s+\w+\s*:/i.test(t)) return l.push({ z: i + 1, art: 'VAR', name: m[1].toUpperCase(), tiefe: 1 });
        m = /^REGION\s+(.+)$/i.exec(t); if (m) return l.push({ z: i + 1, art: 'REGION', name: m[1].trim(), tiefe: 1 });
        m = /^CASE\s+(.+?)\s+OF$/i.exec(t); if (m) return l.push({ z: i + 1, art: 'CASE', name: 'CASE ' + m[1], tiefe: 1 });
      });
      return l;
    }

    neu();
    return {
      marken: function (l) { MARKEN = (l || []).filter(function (x) { return x && x.z > 0; }); neu(); },
      springe: springe, einfuegen: function (t) { einfuegen(t); }, formatieren: formatieren, suchen: suchen, gliederung: gliederung,
      online: function (an) { ONLINE = !!an; wurzel.classList.toggle('ce-online', ONLINE); neu(); }, istOnline: function () { return ONLINE; },
      neu: neu, kommentar: kommentar,
      modus: function (m) { MOD = m && window.CodeEditor.sprachen[m] ? window.CodeEditor.sprachen[m] : null; MARKEN = []; neu(); }
    };
  }
  window.CodeEditor = { erstellen: erstellen, sprachen: (window.CodeEditor && window.CodeEditor.sprachen) || {} };
})();
