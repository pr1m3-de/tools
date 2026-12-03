/*
 * Sprachmodi HTML, CSS und JavaScript für den Code-Editor (assets/codeeditor.js)
 * Jede Sprache: tokens(text) -> [[text, klasse]], oeffnet(zeileVorMarke), zwischen(vor, nach),
 * tagSchliessen(textVorMarke), kommentar [anfang, ende], woerter [[wort, art, info]], eigene(text), formatieren(text), gliederung(text)
 * Klassen: sw (Schlüsselwort/Tag), typ (Attribut/Eigenschaft/Objekt), fn (Funktion), str, zahl, kom, op, name, id
 */
(function () {
  'use strict';
  const CE = window.CodeEditor = window.CodeEditor || { sprachen: {} };
  CE.sprachen = CE.sprachen || {};

  // ---------- JavaScript ----------
  const JS_SW = ('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new return super switch this throw try typeof var void while with yield async await of static get set true false null undefined NaN Infinity').split(' ');
  const JS_OBJ = ('document window console Math JSON Date Array Object String Number Boolean Promise Map Set localStorage sessionStorage navigator location history setTimeout setInterval clearTimeout clearInterval requestAnimationFrame fetch Event CustomEvent Element HTMLElement RegExp Error parseInt parseFloat isNaN alert confirm prompt').split(' ');
  const JS_SET = {}; JS_SW.forEach(function (w) { JS_SET[w] = 'sw'; }); JS_OBJ.forEach(function (w) { JS_SET[w] = 'typ'; });
  const JS_RE = /(\/\/[^\n]*)|(\/\*[\s\S]*?(?:\*\/|$))|(`(?:[^`\\]|\\[\s\S])*`?)|('(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?)|(\b0[xX][0-9a-fA-F_]+\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][-+]?\d+)?\b)|([A-Za-z_$][\w$]*)|(=>|===|!==|==|!=|<=|>=|&&|\|\||\?\?|\+\+|--|[-+*/%=<>!&|^~?:;,.(){}[\]])/g;
  function jsTokens(text) {
    const out = []; let pos = 0, m;
    JS_RE.lastIndex = 0;
    while ((m = JS_RE.exec(text))) {
      if (m.index > pos) out.push([text.slice(pos, m.index), '']);
      let k = '';
      if (m[1] || m[2]) k = 'kom'; else if (m[3] || m[4]) k = 'str'; else if (m[5]) k = 'zahl';
      else if (m[6]) { k = JS_SET[m[6]] || ''; if (!k) { const n = text.slice(JS_RE.lastIndex).match(/^\s*\(/); k = n ? 'fn' : text[m.index - 1] === '.' ? 'name' : 'id'; } }
      else if (m[7]) k = 'op';
      out.push([m[0], k]); pos = JS_RE.lastIndex;
      if (!m[0].length) JS_RE.lastIndex++;
    }
    if (pos < text.length) out.push([text.slice(pos), '']);
    return out;
  }
  function klammerEinrueckung(text, offen, zu) {
    const z = text.split('\n'); let lvl = 0, inKom = false; const aus = [];
    z.forEach(function (roh) {
      const t = roh.trim();
      if (!t) { aus.push(''); return; }
      if (inKom) { aus.push(roh); if (/\*\//.test(t)) inKom = false; return; }
      const ohne = t.replace(/\/\/.*$|\/\*.*?\*\/|'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, '');
      let vorne = 0; const mz = new RegExp('^[' + zu.replace(/[\]\\]/g, '\\$&') + ']+').exec(ohne); if (mz) vorne = mz[0].length;
      const d = Math.max(0, lvl - vorne);
      aus.push(new Array(d + 1).join('  ') + t);
      if (/\/\*/.test(t) && !/\*\//.test(t)) inKom = true;
      for (let i = 0; i < ohne.length; i++) { if (offen.indexOf(ohne[i]) >= 0) lvl++; else if (zu.indexOf(ohne[i]) >= 0) lvl = Math.max(0, lvl - 1); }
    });
    return aus.join('\n');
  }
  const JS_WOERTER = JS_SW.map(function (w) { return [w, 'Schlüsselwort']; }).concat(JS_OBJ.map(function (w) { return [w, 'Objekt']; })).concat([
    ['querySelector', 'Methode', 'document.querySelector(".klasse")'], ['querySelectorAll', 'Methode', 'alle passenden Elemente'], ['getElementById', 'Methode', 'Element über die id'],
    ['addEventListener', 'Methode', '(\'click\', function (e) { … })'], ['textContent', 'Eigenschaft', 'Text eines Elements'], ['classList', 'Eigenschaft', 'add, remove, toggle'],
    ['createElement', 'Methode', 'neues Element'], ['appendChild', 'Methode', 'Element anhängen'], ['append', 'Methode', 'Elemente/Text anhängen'], ['setAttribute', 'Methode', 'Attribut setzen'],
    ['value', 'Eigenschaft', 'Wert eines Eingabefelds'], ['innerHTML', 'Eigenschaft', 'Vorsicht mit fremdem Text'], ['style', 'Eigenschaft', 'Inline-Stil'], ['forEach', 'Methode', 'für jedes Element'],
    ['map', 'Methode', 'neues Array'], ['filter', 'Methode', 'Elemente auswählen'], ['reduce', 'Methode', 'zusammenfassen'], ['push', 'Methode', 'ans Ende anfügen'], ['length', 'Eigenschaft', 'Anzahl'],
    ['toFixed', 'Methode', 'Nachkommastellen'], ['preventDefault', 'Methode', 'Standardaktion verhindern'], ['log', 'Methode', 'console.log(…)'], ['random', 'Methode', 'Math.random()'], ['floor', 'Methode', 'Math.floor()']
  ]);
  CE.sprachen.js = {
    name: 'JavaScript', tokens: jsTokens, kommentar: ['//'],
    oeffnet: function (z) { return /[{[(]\s*$/.test(z.replace(/\/\/.*$/, '')); },
    zwischen: function (vor, nach) { return /[{[(]\s*$/.test(vor) && /^\s*[}\])]/.test(nach); },
    woerter: JS_WOERTER,
    eigene: function (t) { const l = {}; t.replace(/\b(?:let|const|var|function|class)\s+([A-Za-z_$][\w$]*)/g, function (a, n) { l[n] = 1; return a; }); return Object.keys(l); },
    formatieren: function (t) { return klammerEinrueckung(t, '{[(', '}])'); },
    gliederung: function (t) { const l = []; t.split('\n').forEach(function (z, i) { const m = /^\s*(?:async\s+)?function\s+([\w$]+)|^\s*(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function|\()|^\s*class\s+([\w$]+)/.exec(z); if (m) l.push({ z: i + 1, art: m[3] ? 'class' : 'function', name: m[1] || m[2] || m[3], tiefe: 0 }); }); return l; }
  };

  // ---------- CSS ----------
  const CSS_RE = /(\/\*[\s\S]*?(?:\*\/|$))|('(?:[^'\\\n]|\\.)*'?|"(?:[^"\\\n]|\\.)*"?)|(@[\w-]+)|(#[0-9a-fA-F]{3,8}\b)|(-?\d*\.?\d+(?:px|em|rem|%|vh|vw|vmin|vmax|s|ms|deg|fr|ch|ex|pt|cm|mm|dpi|dppx)?\b)|(!important)|([A-Za-z_-][\w-]*)|([{}:;,()>+~*.#[\]=])/g;
  function cssTokens(text) {
    const out = []; let pos = 0, m, tiefe = 0, nachDoppel = false;
    CSS_RE.lastIndex = 0;
    while ((m = CSS_RE.exec(text))) {
      if (m.index > pos) out.push([text.slice(pos, m.index), '']);
      let k = '';
      if (m[1]) k = 'kom'; else if (m[2]) k = 'str'; else if (m[3]) k = 'sw'; else if (m[4]) k = 'str'; else if (m[5]) k = 'zahl'; else if (m[6]) k = 'sw';
      else if (m[7]) { if (tiefe > 0 && !nachDoppel && /^\s*:/.test(text.slice(CSS_RE.lastIndex))) k = 'typ'; else if (tiefe > 0 && nachDoppel) k = /^(var|calc|rgb|rgba|hsl|hsla|url|min|max|clamp|repeat|minmax|linear-gradient|radial-gradient|translate|rotate|scale)$/.test(m[7]) ? 'fn' : 'name'; else k = 'fb'; }
      else if (m[8]) { k = 'op'; if (m[8] === '{') { tiefe++; nachDoppel = false; } else if (m[8] === '}') { tiefe = Math.max(0, tiefe - 1); nachDoppel = false; } else if (m[8] === ':' && tiefe > 0) nachDoppel = true; else if (m[8] === ';') nachDoppel = false; }
      out.push([m[0], k]); pos = CSS_RE.lastIndex;
      if (!m[0].length) CSS_RE.lastIndex++;
    }
    if (pos < text.length) out.push([text.slice(pos), '']);
    return out;
  }
  const CSS_EIG = ('color background background-color background-image border border-radius border-color border-width margin margin-top margin-bottom margin-left margin-right padding padding-top padding-bottom padding-left padding-right ' +
    'width height max-width min-width max-height min-height display position top right bottom left z-index overflow font font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration text-transform ' +
    'flex flex-direction flex-wrap justify-content align-items align-content align-self gap flex-grow flex-shrink flex-basis grid grid-template-columns grid-template-rows grid-column grid-row grid-area place-items ' +
    'box-shadow text-shadow opacity transition transform animation cursor list-style outline box-sizing object-fit aspect-ratio white-space content filter backdrop-filter').split(' ');
  const CSS_WERT = ('block inline inline-block flex grid none relative absolute fixed sticky center space-between space-around space-evenly flex-start flex-end column row wrap nowrap bold normal italic underline auto hidden scroll pointer solid dashed dotted transparent inherit cover contain uppercase').split(' ');
  CE.sprachen.css = {
    name: 'CSS', tokens: cssTokens, kommentar: ['/*', '*/'],
    oeffnet: function (z) { return /\{\s*$/.test(z); },
    zwischen: function (vor, nach) { return /\{\s*$/.test(vor) && /^\s*\}/.test(nach); },
    woerter: CSS_EIG.map(function (w) { return [w, 'Eigenschaft']; }).concat(CSS_WERT.map(function (w) { return [w, 'Wert']; })).concat(['@media', '@keyframes', '@import', '@font-face'].map(function (w) { return [w, 'Regel']; })),
    eigene: function (t) { const l = {}; t.replace(/[.#]([A-Za-z_-][\w-]*)/g, function (a, n) { l[n] = 1; return a; }); t.replace(/--([\w-]+)/g, function (a, n) { l['--' + n] = 1; return a; }); return Object.keys(l); },
    formatieren: function (t) { return klammerEinrueckung(t, '{', '}'); },
    gliederung: function (t) { const l = []; t.split('\n').forEach(function (z, i) { const m = /^\s*([^{}\/][^{}]*?)\s*\{\s*$/.exec(z); if (m && z.search(/\S/) === 0) l.push({ z: i + 1, art: /^@/.test(m[1]) ? 'REGEL' : 'SEL', name: m[1].slice(0, 40), tiefe: 0 }); }); return l; }
  };

  // ---------- HTML ----------
  const LEER = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'];
  const TAGS = ('html head body title meta link style script header nav main section article aside footer h1 h2 h3 h4 h5 h6 p a img ul ol li div span strong em b i small br hr ' +
    'table thead tbody tr th td caption form label input textarea select option button fieldset legend figure figcaption picture source video audio canvas svg iframe details summary dialog blockquote code pre time mark abbr address').split(' ');
  const ATTR = ('class id href src alt title lang charset name content rel type value placeholder for action method target width height style required disabled checked readonly min max step pattern autocomplete loading data- aria-label role tabindex hidden download').split(' ');
  function htmlTokens(text) {
    const out = []; let i = 0;
    const re = /<!--[\s\S]*?(?:-->|$)|<!DOCTYPE[^>]*>?|<\/?[A-Za-z][\w-]*|&[#\w]+;?/gi; let m;
    while ((m = re.exec(text))) {
      if (m.index > i) out.push([text.slice(i, m.index), '']);
      const t = m[0];
      if (/^<!--/.test(t) || /^<!DOCTYPE/i.test(t)) { out.push([t, 'kom']); i = re.lastIndex; continue; }
      if (t[0] === '&') { out.push([t, 'zahl']); i = re.lastIndex; continue; }
      out.push(['<' + (t[1] === '/' ? '/' : ''), 'op']); out.push([t.replace(/^<\/?/, ''), 'sw']);
      // Attribute bis >
      let j = re.lastIndex; const ende = text.length;
      while (j < ende && text[j] !== '>') {
        const rest = text.slice(j);
        let a = /^\s+/.exec(rest); if (a) { out.push([a[0], '']); j += a[0].length; continue; }
        a = /^[^\s=>"'/]+/.exec(rest); if (a) { out.push([a[0], 'typ']); j += a[0].length; continue; }
        a = /^=/.exec(rest); if (a) { out.push(['=', 'op']); j++; continue; }
        a = /^"[^"]*"?|^'[^']*'?/.exec(rest); if (a) { out.push([a[0], 'str']); j += a[0].length; continue; }
        out.push([rest[0], 'op']); j++;
      }
      if (j < ende) { out.push(['>', 'op']); j++; }
      i = j; re.lastIndex = j;
      // Inhalt von <style> und <script> mit der passenden Sprache färben
      const name = t.replace(/^<\/?/, '').toLowerCase();
      if (t[1] !== '/' && (name === 'style' || name === 'script')) {
        const zu = text.toLowerCase().indexOf('</' + name, j), inhaltEnde = zu < 0 ? ende : zu;
        (name === 'style' ? cssTokens : jsTokens)(text.slice(j, inhaltEnde)).forEach(function (x) { out.push(x); });
        i = inhaltEnde; re.lastIndex = inhaltEnde;
      }
    }
    if (i < text.length) out.push([text.slice(i), '']);
    return out;
  }
  function offenerTag(vor) { // „<div class="x"“ direkt vor der Marke → div
    const m = /<([A-Za-z][\w-]*)(?:\s+[^<>]*?)?$/.exec(vor);
    if (!m || /\/$/.test(vor)) return null;
    const n = m[1].toLowerCase(); if (LEER.indexOf(n) >= 0) return null;
    return m[1];
  }
  function htmlFormatieren(text) {
    const z = text.split('\n'); let lvl = 0, roh = false; const aus = [];
    z.forEach(function (zeile) {
      const t = zeile.trim();
      if (roh) { if (/<\/(pre|textarea)/i.test(t)) roh = false; aus.push(zeile); return; }
      if (!t) { aus.push(''); return; }
      const schliesst = /^<\//.test(t) ? 1 : 0;
      const d = Math.max(0, lvl - schliesst);
      aus.push(new Array(d + 1).join('  ') + t);
      if (/<(pre|textarea)\b/i.test(t) && !/<\/(pre|textarea)/i.test(t)) roh = true;
      const auf = (t.match(/<([A-Za-z][\w-]*)\b[^>]*>/g) || []).filter(function (x) { const n = /<([A-Za-z][\w-]*)/.exec(x)[1].toLowerCase(); return LEER.indexOf(n) < 0 && !/\/>$/.test(x) && n !== 'html'; }).length;
      const zu = (t.match(/<\/[A-Za-z][\w-]*\s*>/g) || []).filter(function (x) { return !/<\/html/i.test(x); }).length;
      lvl = Math.max(0, lvl + auf - zu);
      // CSS/JS-Blöcke innerhalb einer Zeile zählen nicht
    });
    return aus.join('\n');
  }
  CE.sprachen.html = {
    name: 'HTML', tokens: htmlTokens, kommentar: ['<!--', '-->'], paare: true,
    oeffnet: function (z) { const t = z.trim(); if (/[{[(]\s*$/.test(t)) return true; const m = /<([A-Za-z][\w-]*)\b[^>]*>\s*$/.exec(t); return !!m && LEER.indexOf(m[1].toLowerCase()) < 0 && !/\/>\s*$/.test(t) && !new RegExp('</' + m[1] + '\\s*>', 'i').test(t.slice(t.lastIndexOf('<' + m[1]))) && m[1].toLowerCase() !== 'html'; },
    zwischen: function (vor, nach) { return (/<([A-Za-z][\w-]*)\b[^>]*>\s*$/.test(vor) && /^\s*<\//.test(nach)) || (/[{[(]\s*$/.test(vor) && /^\s*[}\])]/.test(nach)); },
    tagSchliessen: function (vor) { const n = offenerTag(vor); return n ? '</' + n + '>' : null; },
    woerter: TAGS.map(function (w) { return [w, 'Element']; }).concat(ATTR.map(function (w) { return [w, 'Attribut']; })).concat(CSS_EIG.map(function (w) { return [w, 'CSS']; })).concat(JS_WOERTER),
    eigene: function (t) { const l = {}; t.replace(/\b(?:class|id)="([^"]*)"/g, function (a, v) { v.split(/\s+/).forEach(function (n) { if (n) l[n] = 1; }); return a; }); return Object.keys(l); },
    formatieren: htmlFormatieren,
    gliederung: function (t) { const l = []; t.split('\n').forEach(function (z, i) { const m = /<(h[1-6]|header|nav|main|section|article|aside|footer|form|style|script)\b[^>]*>(?:\s*([^<]{1,40}))?/i.exec(z); if (m) l.push({ z: i + 1, art: m[1].toLowerCase(), name: (m[2] || '').trim() || '<' + m[1].toLowerCase() + '>', tiefe: /^h[2-6]$/i.test(m[1]) ? 1 : 0 }); }); return l; }
  };
  // Modus aus Dateiname
  CE.modusFuer = function (name) { const e = String(name).toLowerCase().split('.').pop(); return e === 'html' || e === 'htm' || e === 'svg' ? 'html' : e === 'css' ? 'css' : e === 'js' || e === 'mjs' || e === 'json' ? 'js' : null; };
})();
