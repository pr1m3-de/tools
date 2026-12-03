/*
 * Algebra: Terme und Gleichungen lesen, vereinfachen, einsetzen und umstellen
 * ===========================================================================
 * Algebra.lies('a^2+b^2=c^2')          -> { l, r } (Gleichung) oder Baum (Term)
 *   Eingabe als Text (a², √x, 3·x, x÷2, sqrt(x), 1/2) oder LaTeX (\frac{a}{b}, \sqrt[3]{x}, \cdot, U_{ges}, \pi)
 * Algebra.tex(baum|gleichung)          -> LaTeX für KaTeX
 * Algebra.text(baum)                   -> lesbarer Text (zum Wieder-Einlesen)
 * Algebra.vereinfache(baum)            -> zusammengefasst (gleichartige Terme, Zahlen, Potenzen)
 * Algebra.ersetze(baum, name, ersatz)  -> Variable durch Term ersetzen
 * Algebra.variablen(baum|gleichung)    -> ['a', 'b', …]
 * Algebra.loese(gleichung, name)       -> { ok, schritte: [{ text, tex, regel }], loesungen: [gleichung], hinweis }
 * Algebra.wende(gleichung, op, term)   -> beide Seiten mit + − · ÷ ^ √ ln … behandeln (für den Simulator)
 * Algebra.wert(baum, belegung)         -> Zahl (NaN bei fehlenden Werten)
 * Knoten: {t:'z', w} Zahl · {t:'v', n} Variable · {t:'+'|'*', k:[…]} Summe/Produkt ·
 *         {t:'^', a, b} Potenz · {t:'f', n, a} Funktion (sqrt, ln, lg, exp, sin, cos, tan, asin, acos, atan, abs) · {t:'w', g, a} Wurzel mit Grad
 * Subtraktion und Division werden intern als Summe mit −1·x und als Potenz x^−1 geführt.
 */
(function () {
  'use strict';
  const FN = { sqrt: 1, ln: 1, lg: 1, log: 1, exp: 1, sin: 1, cos: 1, tan: 1, asin: 1, acos: 1, atan: 1, arcsin: 1, arccos: 1, arctan: 1, abs: 1, sinh: 1, cosh: 1, tanh: 1 };
  const GRIECH = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω' };
  const GRIECH_TEX = {}; Object.keys(GRIECH).forEach(function (k) { if (!/^var/.test(k) || k === 'varrho') GRIECH_TEX[GRIECH[k]] = '\\' + k; });
  const HOCH = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
  const Z = function (w) { return { t: 'z', w: w }; }, V = function (n) { return { t: 'v', n: n }; };
  const S = function (k) { return { t: '+', k: k }; }, P = function (k) { return { t: '*', k: k }; };
  const POT = function (a, b) { return { t: '^', a: a, b: b }; }, F = function (n, a) { return { t: 'f', n: n, a: a }; };
  const NEG = function (a) { return P([Z(-1), a]); }, DIV = function (a, b) { return P([a, POT(b, Z(-1))]); };
  const MINUS = function (a, b) { return S([a, NEG(b)]); };

  // ---------------- Lesen ----------------
  function vorbereiten(t) {
    t = String(t).slice(0, 2000);
    t = t.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, function (h) { return '^(' + h.split('').map(function (c) { return HOCH[c]; }).join('') + ')'; });
    t = t.replace(/\{,\}/g, '.');
    t = t.replace(/\\left|\\right|\\,|\\;|\\!|\\quad|\\displaystyle/g, ' ').replace(/\\cdot|\\times|·|×|⋅|∙/g, '*').replace(/\\div|÷|:(?!=)/g, '/').replace(/−|–/g, '-').replace(/\\pm/g, '±');
    t = t.replace(/\\(?:operatorname|mathrm|text)\{([^{}]*)\}/g, '$1').replace(/\\(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|ln|lg|log|exp)\b/g, '$1');
    t = t.replace(/\\([A-Za-z]+)/g, function (a, n) { return GRIECH[n] ? GRIECH[n] : n === 'infty' ? '∞' : a; });
    return t;
  }
  function Leser(text) {
    const q = vorbereiten(text); let i = 0;
    const fehler = function (m) { const e = new Error(m + (i < q.length ? ' (bei „' + q.slice(i, i + 8) + '“)' : '')); e.stelle = i; throw e; };
    const leer = function () { while (i < q.length && /\s/.test(q[i])) i++; };
    const sieh = function () { leer(); return q[i]; };
    const nimm = function (c) { if (sieh() === c) { i++; return true; } return false; };
    function gruppe() { // {…} oder (…) oder einzelnes Zeichen bei \frac12
      leer();
      if (nimm('{')) { const a = summe(); if (!nimm('}')) fehler('„}“ fehlt'); return a; }
      if (nimm('(')) { const a = summe(); if (!nimm(')')) fehler('„)“ fehlt'); return a; }
      if (/\d/.test(q[i])) { i++; return Z(+q[i - 1]); }
      return einfach();
    }
    function summe() {
      let k = [], vz = 1;
      if (sieh() === '+' || sieh() === '-') { vz = q[i] === '-' ? -1 : 1; i++; }
      let a = produkt(); k.push(vz < 0 ? NEG(a) : a);
      for (;;) { const c = sieh(); if (c === '+' || c === '-') { i++; a = produkt(); k.push(c === '-' ? NEG(a) : a); } else break; }
      return k.length === 1 ? k[0] : S(k);
    }
    function produkt() {
      let a = potenz();
      for (;;) {
        const c = sieh();
        if (c === '*') { i++; a = P([a, potenzMitVz()]); }
        else if (c === '/') { i++; a = DIV(a, potenzMitVz()); }
        else if (c !== undefined && /[\w(√{\\∞α-ωΑ-Ωϑϱφ]/.test(c) && !/^\\(?:end|right)/.test(q.slice(i))) a = P([a, potenz()]); // 2x, ab, 2(x+1)
        else break;
      }
      return a;
    }
    function potenzMitVz() { if (sieh() === '-') { i++; return NEG(potenz()); } if (sieh() === '+') i++; return potenz(); }
    function potenz() {
      const a = einfach();
      if (sieh() === '^') { i++; leer(); let b; if (q[i] === '{' || q[i] === '(') b = gruppe(); else if (q[i] === '-') { i++; b = NEG(potenz()); } else b = potenz(); return POT(a, b); }
      return a;
    }
    function einfach() {
      const c = sieh(); if (c === undefined) fehler('Term endet zu früh');
      if (c === '(' || c === '{' || c === '[') { i++; const zu = c === '(' ? ')' : c === '{' ? '}' : ']'; const a = summe(); if (!nimm(zu)) fehler('„' + zu + '“ fehlt'); return betragsFn(a, false); }
      if (c === '|') { i++; const a = summe(); if (!nimm('|')) fehler('„|“ fehlt'); return F('abs', a); }
      if (c === '√' || q.slice(i, 5 + i) === '\\sqrt') {
        i += c === '√' ? 1 : 5; leer(); let g = null;
        if (q[i] === '[') { i++; g = summe(); if (!nimm(']')) fehler('„]“ fehlt'); }
        const a = c === '√' && !/[({]/.test(sieh()) ? potenz() : gruppe();
        return g ? { t: 'w', g: g, a: a } : F('sqrt', a);
      }
      if (q.slice(i, i + 5) === '\\frac' || q.slice(i, i + 6) === '\\dfrac' || q.slice(i, i + 6) === '\\tfrac') { i += q[i + 1] === 'f' ? 5 : 6; const a = gruppe(), b = gruppe(); return DIV(a, b); }
      if (/[\d.,]/.test(c)) { const m = /^(\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE]([+-]?\d+))?/.exec(q.slice(i)); if (!m) fehler('Zahl erwartet'); i += m[0].length; return Z(parseFloat(m[1].replace(',', '.')) * Math.pow(10, m[2] ? +m[2] : 0)); }
      if (c === '∞') { i++; return Z(Infinity); }
      const m = /^([A-Za-zα-ωΑ-Ωϑϱφ])(?:_(\{[^{}]{1,12}\}|[A-Za-z0-9]))?/.exec(q.slice(i));
      if (!m) fehler('Unerwartetes Zeichen');
      // Funktionen
      const fm = /^(arcsin|arccos|arctan|asin|acos|atan|sinh|cosh|tanh|sqrt|sin|cos|tan|exp|abs|ln|lg|log)(?:_(\{[^{}]+\}|\d+))?/.exec(q.slice(i));
      if (fm && !/^[A-Za-z]/.test(q.slice(i + fm[0].length)) ) {
        i += fm[0].length; let n = fm[1].replace(/^arc/, 'a'); leer();
        let a; if (q[i] === '(' || q[i] === '{') a = gruppe(); else a = potenz();
        if (n === 'log' && fm[2]) { const basis = Leser(fm[2].replace(/[{}]/g, '')).term(); return DIV(F('ln', a), F('ln', basis)); }
        if (n === 'log') n = 'lg';
        return F(n, a);
      }
      i += m[0].length;
      let name = m[1] + (m[2] ? '_' + m[2].replace(/[{}]/g, '') : '');
      if (m[1] === 'Δ' && !m[2]) { leer(); const m2 = /^([A-Za-zα-ωϑϱφ])(?:_(\{[^{}]{1,12}\}|[A-Za-z0-9]))?/.exec(q.slice(i)); if (m2 && !/^(sin|cos|tan|ln|lg|log|exp|sqrt|abs)/.test(q.slice(i))) { i += m2[0].length; name = 'Δ' + m2[1] + (m2[2] ? '_' + m2[2].replace(/[{}]/g, '') : ''); } }
      if (name === 'e' && !m[2]) { leer(); if (q[i] === '^') { i++; leer(); let b; if (q[i] === '{' || q[i] === '(') b = gruppe(); else if (q[i] === '-') { i++; b = NEG(potenz()); } else b = potenz(); return F('exp', b); } }
      return V(name);
    }
    function betragsFn(a) { return a; }
    return {
      gleichung: function () {
        const l = summe(); leer();
        if (q[i] === '=') { i++; const r = summe(); leer(); if (i < q.length) fehler('Zu viel am Ende'); return { l: l, r: r }; }
        if (i < q.length) fehler('Unerwartetes Zeichen'); return l;
      },
      term: function () { const a = summe(); leer(); if (i < q.length) fehler('Zu viel am Ende'); return a; }
    };
  }
  // verschachtelte Summen und Produkte flach machen (ohne sonst etwas zu ändern)
  function flach(a) {
    if (!a || typeof a !== 'object') return a;
    if (a.l !== undefined && a.r !== undefined && !a.t) return { l: flach(a.l), r: flach(a.r) };
    if (a.t === '+' || a.t === '*') { const k = []; a.k.forEach(function (x) { x = flach(x); if (x.t === a.t) x.k.forEach(function (y) { k.push(y); }); else k.push(x); }); return { t: a.t, k: k }; }
    if (a.t === '^') return POT(flach(a.a), flach(a.b));
    if (a.t === 'f') return F(a.n, flach(a.a));
    if (a.t === 'w') return { t: 'w', g: flach(a.g), a: flach(a.a) };
    return a;
  }
  function lies(text) { if (!String(text).trim()) throw new Error('Leere Eingabe'); return flach(Leser(text).gleichung()); }
  const istGl = function (x) { return x && x.l !== undefined && x.r !== undefined && !x.t; };

  // ---------------- Hilfen ----------------
  function gleich(a, b) { return schluessel(a) === schluessel(b); }
  function schluessel(a) {
    switch (a.t) {
      case 'z': return '#' + zahlText(a.w);
      case 'v': return a.n;
      case '+': return '(+' + a.k.map(schluessel).join(',') + ')';
      case '*': return '(*' + a.k.map(schluessel).join(',') + ')';
      case '^': return '(^' + schluessel(a.a) + ',' + schluessel(a.b) + ')';
      case 'f': return a.n + '(' + schluessel(a.a) + ')';
      case 'w': return 'w(' + schluessel(a.g) + ',' + schluessel(a.a) + ')';
    }
    return '?';
  }
  function enthaelt(a, n) {
    if (!a) return false;
    switch (a.t) { case 'v': return a.n === n; case 'z': return false; case '+': case '*': return a.k.some(function (x) { return enthaelt(x, n); }); case '^': return enthaelt(a.a, n) || enthaelt(a.b, n); case 'f': return enthaelt(a.a, n); case 'w': return enthaelt(a.g, n) || enthaelt(a.a, n); }
    return false;
  }
  function zaehle(a, n) {
    switch (a.t) { case 'v': return a.n === n ? 1 : 0; case 'z': return 0; case '+': case '*': return a.k.reduce(function (s, x) { return s + zaehle(x, n); }, 0); case '^': return zaehle(a.a, n) + zaehle(a.b, n); case 'f': return zaehle(a.a, n); case 'w': return zaehle(a.g, n) + zaehle(a.a, n); }
    return 0;
  }
  function variablen(a) {
    const m = {}, geh = function (x) { if (!x) return; if (x.t === 'v') { if (x.n !== 'π') m[x.n] = 1; } else if (x.k) x.k.forEach(geh); else { if (x.a) geh(x.a); if (x.b) geh(x.b); if (x.g) geh(x.g); } };
    if (istGl(a)) { geh(a.l); geh(a.r); } else geh(a);
    return Object.keys(m).sort(function (x, y) { return x.localeCompare(y); });
  }
  function ersetze(a, n, e) {
    switch (a.t) {
      case 'v': return a.n === n ? kopie(e) : a;
      case 'z': return a;
      case '+': return S(a.k.map(function (x) { return ersetze(x, n, e); }));
      case '*': return P(a.k.map(function (x) { return ersetze(x, n, e); }));
      case '^': return POT(ersetze(a.a, n, e), ersetze(a.b, n, e));
      case 'f': return F(a.n, ersetze(a.a, n, e));
      case 'w': return { t: 'w', g: ersetze(a.g, n, e), a: ersetze(a.a, n, e) };
    }
    return a;
  }
  const kopie = function (a) { return JSON.parse(JSON.stringify(a)); };
  function zahlText(w) {
    if (!isFinite(w)) return w > 0 ? '∞' : w < 0 ? '-∞' : 'NaN';
    if (Math.abs(w - Math.round(w)) < 1e-12 * Math.max(1, Math.abs(w))) return String(Math.round(w));
    const t = Math.abs(w) >= 1e-4 && Math.abs(w) < 1e9 ? String(+w.toPrecision(10)) : w.toExponential(6).replace(/\.?0+e/, 'e');
    return t;
  }
  // Brüche mit kleinem Nenner erkennen (für 1/3 statt 0.3333)
  function bruch(w) {
    if (!isFinite(w)) return null;
    for (let n = 1; n <= 1000; n++) { const z = Math.round(w * n); if (Math.abs(z / n - w) < 1e-10 * Math.max(1, Math.abs(w))) return [z, n]; }
    return null;
  }

  // ---------------- Wert ----------------
  function wert(a, b) {
    b = b || {};
    switch (a.t) {
      case 'z': return a.w;
      case 'v': if (Object.prototype.hasOwnProperty.call(b, a.n)) return +b[a.n]; if (a.n === 'π') return Math.PI; return NaN;
      case '+': return a.k.reduce(function (s, x) { return s + wert(x, b); }, 0);
      case '*': return a.k.reduce(function (s, x) { return s * wert(x, b); }, 1);
      case '^': { const x = wert(a.a, b), y = wert(a.b, b); if (x < 0 && Math.abs(y) < 1 && Math.abs(y) > 0) { const f = bruch(y); if (f && f[1] % 2 === 1) return (f[0] % 2 ? -1 : 1) * Math.pow(-x, y); } return Math.pow(x, y); }
      case 'w': { const g = wert(a.g, b), x = wert(a.a, b); if (x < 0 && Math.round(g) === g && g % 2 === 1) return -Math.pow(-x, 1 / g); return Math.pow(x, 1 / g); }
      case 'f': { const x = wert(a.a, b); switch (a.n) { case 'sqrt': return Math.sqrt(x); case 'ln': return Math.log(x); case 'lg': return Math.log(x) / Math.LN10; case 'exp': return Math.exp(x); case 'sin': return Math.sin(x); case 'cos': return Math.cos(x); case 'tan': return Math.tan(x); case 'asin': return Math.asin(x); case 'acos': return Math.acos(x); case 'atan': return Math.atan(x); case 'abs': return Math.abs(x); case 'sinh': return (Math.exp(x) - Math.exp(-x)) / 2; case 'cosh': return (Math.exp(x) + Math.exp(-x)) / 2; case 'tanh': { const e = Math.exp(2 * x); return (e - 1) / (e + 1); } } return NaN; }
    }
    return NaN;
  }

  // ---------------- Vereinfachen ----------------
  // Normalform: Summe aus Termen [Koeffizient, Faktoren{schlüssel: [basis, exponent(Zahl oder Baum)]}]
  function vereinfache(a, tiefe) {
    tiefe = (tiefe || 0) + 1; if (tiefe > 60) return a;
    switch (a.t) {
      case 'z': case 'v': return a;
      case 'f': { const x = vereinfache(a.a, tiefe); return fnVereinfachen(a.n, x); }
      case 'w': { const g = vereinfache(a.g, tiefe), x = vereinfache(a.a, tiefe); if (g.t === 'z' && g.w === 2) return fnVereinfachen('sqrt', x); if (g.t === 'z' && x.t === 'z') { const r = wert({ t: 'w', g: g, a: x }); if (istGanz(r)) return Z(Math.round(r)); } if (x.t === '^' && gleich(x.b, g)) return x.a; return { t: 'w', g: g, a: x }; }
      case '^': return potenzVereinfachen(vereinfache(a.a, tiefe), vereinfache(a.b, tiefe));
      case '*': return produktVereinfachen(a.k.map(function (x) { return vereinfache(x, tiefe); }));
      case '+': return summeVereinfachen(a.k.map(function (x) { return vereinfache(x, tiefe); }));
    }
    return a;
  }
  const istGanz = function (w) { return isFinite(w) && Math.abs(w - Math.round(w)) < 1e-12 * Math.max(1, Math.abs(w)); };
  function fnVereinfachen(n, x) {
    if (x.t === 'z') { const w = wert(F(n, x)); if (istGanz(w) && isFinite(w)) return Z(Math.round(w)); if (n === 'sqrt' && x.w > 0) { const f = bruch(x.w); if (f) { /* teilweise Wurzel ziehen: √12 = 2√3 */ let aussen = 1, innen = f[0] * f[1]; for (let k = Math.floor(Math.sqrt(innen)); k > 1; k--) if (innen % (k * k) === 0) { aussen = k; innen /= k * k; break; } if (aussen > 1 || f[1] > 1) return produktVereinfachen([Z(aussen / f[1]), F('sqrt', Z(innen))]); } } }
    if (n === 'sqrt' && x.t === '^' && x.b.t === 'z' && x.b.w === 2) return F('abs', x.a);
    if (n === 'sqrt' && x.t === '*') {
      const raus = [], drin = [];
      x.k.forEach(function (f) { if (f.t === '^' && f.b.t === 'z' && istGanz(f.b.w) && f.b.w % 2 === 0 && f.b.w > 0) raus.push(f.b.w === 2 ? F('abs', f.a) : POT(f.a, Z(f.b.w / 2))); else drin.push(f); });
      if (raus.length) return produktVereinfachen(raus.concat([F('sqrt', drin.length === 1 ? drin[0] : P(drin))]));
    }
    if (n === 'ln' && x.t === 'v' && x.n === 'e') return Z(1);
    if (n === 'ln' && x.t === 'f' && x.n === 'exp') return x.a;
    if (n === 'ln' && x.t === '^' && x.a.t === 'v' && x.a.n === 'e') return x.b;
    if (n === 'exp' && x.t === 'f' && x.n === 'ln') return x.a;
    if (n === 'lg' && x.t === '^' && x.a.t === 'z' && x.a.w === 10) return x.b;
    if (n === 'abs' && x.t === 'f' && x.n === 'abs') return x;
    if (n === 'abs' && x.t === '^' && x.b.t === 'z' && x.b.w % 2 === 0) return x;
    return F(n, x);
  }
  function potenzVereinfachen(b, e) {
    if (e.t === 'z') {
      if (e.w === 0) return Z(1);
      if (e.w === 1) return b;
      if (b.t === 'z') { const w = Math.pow(b.w, e.w); if (istGanz(w) && Math.abs(w) < 1e12) return Z(Math.round(w)); if (e.w === -1 || e.w < 0 && istGanz(-e.w)) { /* 2^-1 bleibt als Bruch */ return POT(b, e); } const f = bruch(w); if (f && f[1] <= 100 && istGanz(e.w)) return P([Z(f[0]), POT(Z(f[1]), Z(-1))]); }
      if (b.t === '^' && b.b.t === 'z' && (istGanz(e.w) || b.b.w > 0 && b.b.w % 2 === 1 || b.b.w * e.w !== 1)) { const ne = b.b.w * e.w; if (ne === 1 && b.b.w % 2 === 0) return F('abs', b.a); return potenzVereinfachen(b.a, Z(ne)); }
      if (b.t === 'f' && b.n === 'sqrt' && e.w === 2) return b.a;
      if (e.w === -0.5 && (b.t === '*' || b.t === '^')) return fnVereinfachen('sqrt', potenzVereinfachen(b, Z(-1)));
      if (b.t === 'w' && b.g.t === 'z' && e.w === b.g.w) return b.a;
      if (b.t === '*' && istGanz(e.w)) return produktVereinfachen(b.k.map(function (x) { return potenzVereinfachen(x, e); }));
    }
    if (b.t === 'z' && b.w === 1) return Z(1);
    if (b.t === 'v' && b.n === 'e' && e.t === 'f' && e.n === 'ln') return e.a;
    if (b.t === 'z' && b.w === 10 && e.t === 'f' && e.n === 'lg') return e.a;
    return POT(b, e);
  }
  function faktorZerlegen(x) { // -> [basis, exponent]
    if (x.t === '^') return [x.a, x.b];
    if (x.t === 'f' && x.n === 'sqrt') return [x.a, Z(0.5)];
    return [x, Z(1)];
  }
  function produktVereinfachen(k) {
    const flach = []; k.forEach(function (x) { if (x.t === '*') x.k.forEach(function (y) { flach.push(y); }); else flach.push(x); });
    let c = 1; const fak = {}, ord = [];
    flach.forEach(function (x) {
      if (x.t === 'z') { c *= x.w; return; }
      const be = faktorZerlegen(x), key = schluessel(be[0]);
      if (be[0].t === 'z' && be[1].t === 'z' && be[1].w === -1) { c /= be[0].w; return; }
      if (!fak[key]) { fak[key] = [be[0], []]; ord.push(key); }
      fak[key][1].push(be[1]);
    });
    if (c === 0) return Z(0);
    const aus = [];
    ord.forEach(function (key) {
      const b = fak[key][0], ex = fak[key][1];
      let e = ex.length === 1 ? ex[0] : summeVereinfachen(ex);
      if (ex.length > 1 && ex.every(function (x) { return x.t === 'z'; })) e = Z(ex.reduce(function (s, x) { return s + x.w; }, 0));
      if (e.t === 'z' && e.w === 0) return;
      if (e.t === 'z' && e.w === 0.5 && ex.length === 1 && ex[0].t === 'z') { aus.push(F('sqrt', b)); return; }
      aus.push(e.t === 'z' && e.w === 1 ? b : potenzVereinfachen(b, e));
    });
    // Reihenfolge: Zahl, Variablen alphabetisch, dann Rest
    aus.sort(function (x, y) { return rang(x) - rang(y) || schluessel(faktorZerlegen(x)[0]).localeCompare(schluessel(faktorZerlegen(y)[0])); });
    // negatives Vorzeichen in eine einzelne Summe ziehen: −(u − U₀) = U₀ − u
    const summen = aus.filter(function (x) { return x.t === '+'; });
    if (c < 0 && summen.length === 1) { const i = aus.indexOf(summen[0]); aus[i] = summeVereinfachen(summen[0].k.map(function (x) { return produktVereinfachen([Z(-1), x]); })); c = -c; }
    if (c !== 1 || !aus.length) aus.unshift(Z(c));
    return aus.length === 1 ? aus[0] : P(aus);
  }
  const rang = function (x) { const b = faktorZerlegen(x)[0], e = faktorZerlegen(x)[1]; if (e.t === 'z' && e.w < 0) return 5; return b.t === 'v' ? (b.n === 'π' ? 0.5 : 1) : b.t === 'f' ? (b.n === 'abs' ? 2.5 : 3) : b.t === '+' ? 4 : 2; };
  function koeffTeil(x) { // Term -> [Zahl, Rest]
    if (x.t === 'z') return [x.w, null];
    if (x.t === '*' && x.k[0].t === 'z') return [x.k[0].w, x.k.length === 2 ? x.k[1] : P(x.k.slice(1))];
    return [1, x];
  }
  function summeVereinfachen(k) {
    const flach = []; k.forEach(function (x) { if (x.t === '+') x.k.forEach(function (y) { flach.push(y); }); else flach.push(x); });
    let c = 0; const t = {}, ord = [];
    flach.forEach(function (x) { const kr = koeffTeil(x); if (!kr[1]) { c += kr[0]; return; } const key = schluessel(kr[1]); if (!t[key]) { t[key] = [0, kr[1]]; ord.push(key); } t[key][0] += kr[0]; });
    const aus = [];
    ord.forEach(function (key) { const w = t[key][0]; if (Math.abs(w) < 1e-14) return; aus.push(w === 1 ? t[key][1] : produktVereinfachen([Z(w), t[key][1]])); });
    aus.sort(function (x, y) { return (vorzeichenAb(x) ? 1 : 0) - (vorzeichenAb(y) ? 1 : 0) || grad(y) - grad(x); });
    if (Math.abs(c) > 1e-14 || !aus.length) aus.push(Z(c));
    return aus.length === 1 ? aus[0] : S(aus);
  }
  const grad = function (x) { const r = koeffTeil(x)[1]; if (!r) return -1; if (r.t === '^' && r.b.t === 'z') return r.b.w; return 1; };

  // Summen von Brüchen auf einen Bruch bringen: 1/a − 1/b = (b − a)/(a·b)
  function nenner(x) { const f = x.t === '*' ? x.k : [x]; return f.filter(function (y) { return y.t === '^' && y.b.t === 'z' && y.b.w < 0; }).map(function (y) { return y.b.w === -1 ? y.a : POT(y.a, Z(-y.b.w)); }); }
  function hauptnenner(a, tiefe) {
    tiefe = (tiefe || 0) + 1; if (tiefe > 30 || !a || a.t === 'z' || a.t === 'v') return a;
    if (a.t === '+') {
      const k = a.k.map(function (x) { return hauptnenner(x, tiefe); });
      const ns = []; k.forEach(function (x) { nenner(x).forEach(function (n) { if (!ns.some(function (m) { return gleich(m, n); })) ns.push(n); }); });
      if (!ns.length || ns.length > 4) return S(k);
      const N = ns.length === 1 ? ns[0] : P(ns);
      const z = summeVereinfachen(k.map(function (x) { return produktVereinfachen([x, N]); }));
      return produktVereinfachen([z, POT(N, Z(-1))]);
    }
    if (a.t === '*') return produktVereinfachen(a.k.map(function (x) { return hauptnenner(x, tiefe); }));
    if (a.t === '^') return potenzVereinfachen(hauptnenner(a.a, tiefe), a.b);
    if (a.t === 'f') return F(a.n, hauptnenner(a.a, tiefe));
    if (a.t === 'w') return { t: 'w', g: a.g, a: hauptnenner(a.a, tiefe) };
    return a;
  }
  function schoener(a) { // nur übernehmen, wenn kürzer
    try { const b = vereinfache(hauptnenner(a)); return tex(b).length <= tex(a).length + 4 && gleichwertig(a, b) ? b : a; } catch (e) { return a; }
  }
  // Ausmultiplizieren (für Gleichungen, in denen die Größe mehrfach vorkommt)
  function ausmultiplizieren(a) {
    a = vereinfache(a);
    const aus = function (x) {
      if (x.t === '+') return summeVereinfachen(x.k.map(aus));
      if (x.t === '^' && x.b.t === 'z' && istGanz(x.b.w) && x.b.w > 1 && x.b.w <= 6 && x.a.t === '+') { let r = Z(1); for (let i = 0; i < x.b.w; i++) r = mal(r, aus(x.a)); return r; }
      if (x.t === '*') return x.k.map(aus).reduce(mal, Z(1));
      return x;
    };
    const mal = function (p, q) {
      const pk = p.t === '+' ? p.k : [p], qk = q.t === '+' ? q.k : [q], r = [];
      pk.forEach(function (u) { qk.forEach(function (v) { r.push(produktVereinfachen([u, v])); }); });
      return summeVereinfachen(r);
    };
    return vereinfache(aus(a));
  }
  // Polynom in n (Grad ≤ 2) -> [c0, c1, c2] oder null
  function polynom(a, n) {
    const s = ausmultiplizieren(a), k = s.t === '+' ? s.k : [s], c = [[], [], []];
    for (let i = 0; i < k.length; i++) {
      const x = k[i], f = x.t === '*' ? x.k : [x]; let g = 0; const rest = [];
      for (let j = 0; j < f.length; j++) {
        const y = f[j];
        if (y.t === 'v' && y.n === n) g += 1;
        else if (y.t === '^' && y.a.t === 'v' && y.a.n === n && y.b.t === 'z' && istGanz(y.b.w) && y.b.w > 0) g += y.b.w;
        else if (enthaelt(y, n)) return null;
        else rest.push(y);
      }
      if (g > 2) return null;
      c[g].push(rest.length ? (rest.length === 1 ? rest[0] : P(rest)) : Z(1));
    }
    return c.map(function (l) { return l.length ? vereinfache(S(l.concat([Z(0)]))) : Z(0); });
  }

  // ---------------- Ausgabe ----------------
  const PREC = { '+': 1, '*': 2, '^': 4 };
  function vorzeichenAb(x) { // für Summen: negativen Koeffizienten abspalten
    if (x.t === 'z' && x.w < 0) return Z(-x.w);
    if (x.t === '*' && x.k[0].t === 'z' && x.k[0].w < 0) { const w = -x.k[0].w; const r = x.k.slice(1); return w === 1 ? (r.length === 1 ? r[0] : P(r)) : P([Z(w)].concat(r)); }
    return null;
  }
  function texVar(n) {
    if (n.length > 1 && n[0] === 'Δ') return '\\Delta ' + texVar(n.slice(1));
    const m = /^(.)(?:_(.+))?$/.exec(n); if (!m) return n;
    const b = GRIECH_TEX[m[1]] ? GRIECH_TEX[m[1]] + ' ' : m[1];
    return (m[2] ? b.trim() + '_{' + (m[2].length > 1 ? '\\mathrm{' + m[2] + '}' : m[2]) + '}' : b.trim());
  }
  function texZahl(w) {
    if (w === Infinity) return '\\infty'; if (w === -Infinity) return '-\\infty';
    const t = zahlText(w); return t.indexOf('e') > 0 ? t.replace(/e([+-]?\d+)/, function (a, x) { return '\\cdot 10^{' + (+x) + '}'; }) : t.replace('.', '{,}');
  }
  function tex(a, eltern) {
    if (istGl(a)) return tex(a.l) + ' = ' + tex(a.r);
    eltern = eltern || 0; let s, p;
    switch (a.t) {
      case 'z': s = texZahl(a.w); p = a.w < 0 ? 1.5 : 5; break;
      case 'v': s = a.n === 'π' ? '\\pi' : texVar(a.n); p = 5; break;
      case '+': {
        s = ''; a.k.forEach(function (x, i) { const n = vorzeichenAb(x); if (n && i > 0) s += ' - ' + tex(n, 1.5); else s += (i ? ' + ' : '') + tex(x, i ? 1.5 : 1); });
        p = 1; break;
      }
      case '*': {
        // Zähler / Nenner trennen
        const oben = [], unten = []; let vz = '';
        a.k.forEach(function (x, i) {
          if (x.t === '^' && x.b.t === 'z' && x.b.w < 0) unten.push(x.b.w === -1 ? x.a : POT(x.a, Z(-x.b.w)));
          else if (i === 0 && x.t === 'z' && x.w === -1) vz = '-';
          else if (i === 0 && x.t === 'z' && !istGanz(x.w) && bruch(x.w) && bruch(x.w)[1] <= 1000 && Math.abs(bruch(x.w)[0]) <= 100 && a.k.length > 1) { const f = bruch(x.w); if (f[0] < 0) vz = '-'; if (Math.abs(f[0]) !== 1) oben.push(Z(Math.abs(f[0]))); unten.push(Z(f[1])); }
          else oben.push(x);
        });
        unten.sort(function (x, y) { return (x.t === 'z' ? 0 : 1) - (y.t === 'z' ? 0 : 1); });
        if (unten.length) { s = vz + '\\frac{' + texProdukt(oben.length ? oben : [Z(1)], 0) + '}{' + texProdukt(unten, 0) + '}'; p = vz ? 1.5 : 3; }
        else { s = vz + texProdukt(oben, vz ? 2.5 : 2); p = vz ? 1.5 : 2; }
        break;
      }
      case '^': {
        if (a.b.t === 'z' && a.b.w === 0.5) { s = '\\sqrt{' + tex(a.a) + '}'; p = 5; break; }
        const f = a.b.t === 'z' ? bruch(a.b.w) : null;
        if (f && f[0] === 1 && f[1] > 1 && f[1] <= 20) { s = '\\sqrt[' + f[1] + ']{' + tex(a.a) + '}'; p = 5; break; }
        if (a.b.t === 'z' && a.b.w < 0) { s = '\\frac{1}{' + tex(a.b.w === -1 ? a.a : POT(a.a, Z(-a.b.w))) + '}'; p = 3; break; }
        const basis = a.a.t === 'f' ? '\\left(' + tex(a.a) + '\\right)' : tex(a.a, 4.5);
        s = basis + '^{' + tex(a.b) + '}'; p = 4; break;
      }
      case 'w': s = '\\sqrt[' + tex(a.g) + ']{' + tex(a.a) + '}'; p = 5; break;
      case 'f': {
        if (a.n === 'sqrt') { s = '\\sqrt{' + tex(a.a) + '}'; p = 5; break; }
        if (a.n === 'abs') { s = '\\left|' + tex(a.a) + '\\right|'; p = 5; break; }
        if (a.n === 'exp') { s = 'e^{' + tex(a.a) + '}'; p = 4; break; }
        const nm = { asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan', lg: '\\lg', ln: '\\ln', sin: '\\sin', cos: '\\cos', tan: '\\tan', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh' }[a.n] || '\\operatorname{' + a.n + '}';
        s = nm + '\\left(' + tex(a.a) + '\\right)'; p = 4.5; break;
      }
    }
    return p < eltern ? '\\left(' + s + '\\right)' : s;
  }
  function texProdukt(k, eltern) {
    if (k.length === 1) return tex(k[0], eltern);
    let s = '';
    k.forEach(function (x, i) {
      const t = tex(x, x.t === 'z' && i === 0 ? 1.5 : 2.5);
      if (i === 0) { s = t; return; }
      const vorher = k[i - 1];
      const punkt = x.t === 'z' || /^[\d-]/.test(t) || vorher.t === 'v' && x.t === 'v' && (vorher.n.length > 1 && vorher.n.indexOf('_') > 0 || x.n.length > 1 && x.n[0] !== 'Δ' && x.n.indexOf('_') < 0) || vorher.t === 'f' && vorher.n !== 'sqrt' && vorher.n !== 'abs' || vorher.t === '+' && x.t !== '+';
      s += punkt ? ' \\cdot ' + t : ' ' + t;
    });
    return eltern > 2 && k.length > 1 ? s : s;
  }
  function text(a, eltern) {
    if (istGl(a)) return text(a.l) + ' = ' + text(a.r);
    eltern = eltern || 0; let s, p;
    switch (a.t) {
      case 'z': s = zahlText(a.w); p = a.w < 0 ? 1.5 : 5; break;
      case 'v': s = a.n.indexOf('_') > 0 && a.n.length > 3 ? a.n.replace(/_(.+)$/, '_{$1}') : a.n; p = 5; break;
      case '+': s = ''; a.k.forEach(function (x, i) { const n = vorzeichenAb(x); if (n && i > 0) s += ' - ' + text(n, 1.5); else s += (i ? ' + ' : '') + text(x, i ? 1.5 : 1); }); p = 1; break;
      case '*': {
        const oben = [], unten = []; let vz = '';
        a.k.forEach(function (x, i) { if (x.t === '^' && x.b.t === 'z' && x.b.w < 0) unten.push(x.b.w === -1 ? x.a : POT(x.a, Z(-x.b.w))); else if (i === 0 && x.t === 'z' && x.w === -1) vz = '-'; else oben.push(x); });
        const o = (oben.length ? oben : [Z(1)]).map(function (x) { return text(x, 2.5); }).join('*');
        s = vz + o + (unten.length ? '/' + (unten.length > 1 || unten[0].t === '*' ? '(' + unten.map(function (x) { return text(x, 2.5); }).join('*') + ')' : text(unten[0], 2.5)) : '');
        p = vz ? 1.5 : 2; break;
      }
      case '^': s = text(a.a, 4.5) + '^' + (a.b.t === 'z' && a.b.w >= 0 || a.b.t === 'v' ? text(a.b, 5) : '(' + text(a.b) + ')'); p = 4; break;
      case 'w': s = 'root(' + text(a.a) + ';' + text(a.g) + ')'; s = '(' + text(a.a) + ')^(1/' + text(a.g, 5) + ')'; p = 4; break;
      case 'f': s = (a.n === 'asin' ? 'arcsin' : a.n === 'acos' ? 'arccos' : a.n === 'atan' ? 'arctan' : a.n) + '(' + text(a.a) + ')'; p = 5; break;
    }
    return p < eltern ? '(' + s + ')' : s;
  }

  // ---------------- Umstellen ----------------
  const UMKEHR = { sin: 'asin', cos: 'acos', tan: 'atan', asin: 'sin', acos: 'cos', atan: 'tan', exp: 'ln', ln: 'exp', sinh: null, cosh: null, tanh: null };
  function loese(gl, n) {
    if (!istGl(gl)) gl = { l: gl, r: Z(0) };
    const schritte = []; let g = { l: gl.l, r: gl.r };
    const merke = function (txt, regel, neu) { g = { l: vereinfache(neu.l), r: vereinfache(neu.r) }; schritte.push({ text: txt, regel: regel || '', tex: tex(g), roh: tex(neu) }); };
    schritte.push({ text: 'Ausgangsgleichung', regel: '', tex: tex(g) });
    const inL = enthaelt(g.l, n), inR = enthaelt(g.r, n);
    if (!inL && !inR) return { ok: false, schritte: schritte, hinweis: 'Die Größe ' + n + ' kommt in der Gleichung nicht vor.' };
    if (!inL && inR) merke('Seiten tauschen, damit ' + n + ' links steht', 'a = b ⇔ b = a', { l: g.r, r: g.l });
    if (inL && inR || zaehle(g.l, n) > 1) {
      // mehrfach: alles nach links, als Polynom versuchen
      const links = inR ? vereinfache(MINUS(g.l, g.r)) : null;
      if (inR) merke('Alles mit ' + n + ' auf eine Seite: auf beiden Seiten ' + text(g.r) + ' abziehen', 'a = b ⇔ a − b = 0', { l: links, r: Z(0) });
      if (zaehle(g.l, n) > 1) {
        const p = polynom(MINUS(g.l, g.r), n);
        if (p) {
          const c0 = p[0], c1 = p[1], c2 = p[2], null2 = c2.t === 'z' && c2.w === 0;
          if (null2) {
            const neu = { l: P([V(n), c1]), r: NEG(c0) };
            schritte.push({ text: 'Ausmultiplizieren und ' + n + ' ausklammern', regel: 'a·x + b·x = (a + b)·x', tex: tex(V(n)) + ' \\cdot ' + tex(c1, 2.5) + ' = ' + tex(vereinfache(NEG(c0))) });
            g = { l: vereinfache(neu.l), r: vereinfache(neu.r) };
            const r = vereinfache(DIV(NEG(c0), c1));
            schritte.push({ text: 'Durch ' + text(c1) + ' teilen', regel: 'a·x = b ⇔ x = b / a  (a ≠ 0)', tex: tex(V(n)) + ' = ' + tex(r) });
            return { ok: true, schritte: schritte, loesungen: [{ l: V(n), r: r }], bedingung: nichtNull(c1).join(', ') };
          }
          schritte.push({ text: 'Ausmultiplizieren und nach Potenzen von ' + n + ' ordnen (quadratische Gleichung)', regel: 'a·x² + b·x + c = 0', tex: tex(vereinfache(S([P([c2, POT(V(n), Z(2))]), P([c1, V(n)]), c0]))) + ' = 0' });
          const D = vereinfache(MINUS(POT(c1, Z(2)), P([Z(4), c2, c0])));
          schritte.push({ text: 'Diskriminante D = b² − 4ac', regel: 'D > 0: zwei Lösungen, D = 0: eine, D < 0: keine reelle', tex: 'D = ' + tex(D) });
          const w = F('sqrt', D), nen = P([Z(2), c2]);
          const x1 = vereinfache(DIV(S([NEG(c1), w]), nen)), x2 = vereinfache(DIV(MINUS(NEG(c1), w), nen));
          schritte.push({ text: 'Mitternachtsformel (abc-Formel)', regel: 'x = (−b ± √D) / (2a)', tex: tex(V(n)) + '_{1,2} = ' + tex(vereinfache(DIV(NEG(c1), Z(1)))).replace(/^/, '\\frac{') + ' \\pm \\sqrt{' + tex(D) + '}}{' + tex(vereinfache(nen)) + '}' });
          return { ok: true, schritte: schritte, loesungen: gleich(x1, x2) ? [{ l: V(n), r: x1 }] : [{ l: V(n), r: x1 }, { l: V(n), r: x2 }], bedingung: (D.t === 'z' ? '' : 'D ≥ 0') + (nichtNull(c2).length ? (D.t === 'z' ? '' : ', ') + nichtNull(c2).join(', ') : '') };
        }
        return { ok: false, schritte: schritte, hinweis: n + ' kommt mehrfach und nicht nur als Polynom bis Grad 2 vor – dafür gibt es keine allgemeine Umstellung. Zahlen einsetzen und numerisch lösen.' };
      }
    }
    // Größe kommt genau einmal links vor: Schicht für Schicht abtragen
    let schutz = 0; const bedingungen = []; let zweig = null; // zweite rechte Seite bei ±
    const um = function (txt, regel, l, fr) { if (zweig) zweig = vereinfache(fr(zweig)); merke(txt, regel, { l: l, r: fr(g.r) }); if (zweig) schritte[schritte.length - 1].tex += ' \\quad\\text{oder}\\quad ' + tex({ l: g.l, r: zweig }); };
    const teilen = function () { zweig = vereinfache(NEG(g.r)); };
    while (!(g.l.t === 'v' && g.l.n === n) && schutz++ < 40) {
      const l = g.l, r = g.r;
      if (l.t === '+') {
        const mit = l.k.filter(function (x) { return enthaelt(x, n); })[0], ohne = l.k.filter(function (x) { return x !== mit; });
        const rest = ohne.length === 1 ? ohne[0] : S(ohne), neg = vorzeichenAb(rest);
        if (neg) um('Auf beiden Seiten ' + text(neg) + ' addieren', 'a − b = c ⇔ a = c + b', mit, function (r) { return S([r, neg]); });
        else um('Auf beiden Seiten ' + text(rest) + ' abziehen', 'a + b = c ⇔ a = c − b', mit, function (r) { return MINUS(r, rest); });
      } else if (l.t === '*') {
        const mit = l.k.filter(function (x) { return enthaelt(x, n); })[0], ohne = l.k.filter(function (x) { return x !== mit; });
        const rest = vereinfache(ohne.length === 1 ? ohne[0] : P(ohne));
        if (rest.t === 'z' && rest.w === -1) um('Beide Seiten mit −1 multiplizieren', '−a = b ⇔ a = −b', mit, function (r) { return NEG(r); });
        else if (rest.t === '^' && rest.b.t === 'z' && rest.b.w === -1) { um('Beide Seiten mit ' + text(rest.a) + ' multiplizieren', 'a / b = c ⇔ a = c · b  (b ≠ 0)', mit, function (r) { return P([r, rest.a]); }); bedingungen.push.apply(bedingungen, nichtNull(rest.a)); }
        else if (mit.t === '^' && mit.b.t === 'z' && mit.b.w === -1) { um(n + ' steht im Nenner: Kehrwert beider Seiten', 'a / x = b ⇔ x / a = 1 / b', mit.a, function (r) { return DIV(rest, r); }); bedingungen.push.apply(bedingungen, nichtNull(r)); }
        else { um('Beide Seiten durch ' + text(rest) + ' teilen', 'a · b = c ⇔ a = c / b  (b ≠ 0)', mit, function (r) { return DIV(r, rest); }); if (!(rest.t === 'z')) bedingungen.push.apply(bedingungen, nichtNull(rest)); }
      } else if (l.t === '^') {
        if (enthaelt(l.a, n)) {
          const e = l.b;
          if (e.t === 'z' && e.w === -1) { um('Kehrwert beider Seiten', '1 / a = b ⇔ a = 1 / b', l.a, function (r) { return DIV(Z(1), r); }); bedingungen.push.apply(bedingungen, nichtNull(r)); }
          else if (e.t === 'z' && e.w === 2) { um('Auf beiden Seiten die Wurzel ziehen', 'a² = b ⇔ a = ±√b  (b ≥ 0)', l.a, function (r) { return F('sqrt', r); }); teilen(); bedingungen.push(text(r) + ' ≥ 0'); }
          else if (e.t === 'z' && e.w === 0.5) um('Beide Seiten quadrieren', '√a = b ⇔ a = b²  (b ≥ 0)', l.a, function (r) { return POT(r, Z(2)); });
          else if (e.t === 'z' && istGanz(e.w) && e.w > 0) { um('Auf beiden Seiten die ' + e.w + '. Wurzel ziehen', 'aⁿ = b ⇔ a = ⁿ√b', l.a, function (r) { return { t: 'w', g: Z(e.w), a: r }; }); if (e.w % 2 === 0) { teilen(); bedingungen.push(text(r) + ' ≥ 0'); } }
          else if (e.t === 'z' && e.w < 0) um('Hoch ' + zahlText(1 / e.w) + ' auf beiden Seiten', '(aⁿ)^(1/n) = a', l.a, function (r) { return POT(r, Z(1 / e.w)); });
          else um('Beide Seiten hoch 1/(' + text(e) + ')', 'aⁿ = b ⇔ a = b^(1/n)', l.a, function (r) { return POT(r, DIV(Z(1), e)); });
        } else {
          const b = l.a;
          if (b.t === 'v' && b.n === 'e') um('Natürlichen Logarithmus auf beiden Seiten', 'eˣ = b ⇔ x = ln b  (b > 0)', l.b, function (r) { return F('ln', r); });
          else if (b.t === 'z' && b.w === 10) um('Zehnerlogarithmus auf beiden Seiten', '10ˣ = b ⇔ x = lg b  (b > 0)', l.b, function (r) { return F('lg', r); });
          else um('Logarithmieren: ' + n + ' aus dem Exponenten holen', 'aˣ = b ⇔ x = ln b / ln a  (a, b > 0)', l.b, function (r) { return DIV(F('ln', r), F('ln', b)); });
          bedingungen.push(text(r) + ' > 0');
        }
      } else if (l.t === 'w') {
        if (enthaelt(l.a, n)) um('Beide Seiten hoch ' + text(l.g), 'ⁿ√a = b ⇔ a = bⁿ', l.a, function (r) { return POT(r, l.g); });
        else um('Wurzelgrad: ⁿ√a = a^(1/n), dann logarithmieren', 'n = ln a / ln b', l.g, function (r) { return DIV(F('ln', l.a), F('ln', r)); });
      } else if (l.t === 'f') {
        const a = l.a;
        switch (l.n) {
          case 'sqrt': um('Beide Seiten quadrieren', '√a = b ⇔ a = b²  (b ≥ 0)', a, function (r) { return POT(r, Z(2)); }); bedingungen.push(text(r) + ' ≥ 0'); break;
          case 'ln': um('e hoch beide Seiten', 'ln a = b ⇔ a = eᵇ', a, function (r) { return F('exp', r); }); break;
          case 'lg': um('10 hoch beide Seiten', 'lg a = b ⇔ a = 10ᵇ', a, function (r) { return POT(Z(10), r); }); break;
          case 'exp': um('Natürlichen Logarithmus auf beiden Seiten', 'eᵃ = b ⇔ a = ln b  (b > 0)', a, function (r) { return F('ln', r); }); bedingungen.push(text(r) + ' > 0'); break;
          case 'abs': um('Betrag auflösen', '|a| = b ⇔ a = ±b  (b ≥ 0)', a, function (r) { return r; }); teilen(); bedingungen.push(text(r) + ' ≥ 0'); break;
          default:
            if (UMKEHR[l.n]) { um('Umkehrfunktion ' + (UMKEHR[l.n].replace(/^a/, 'arc')) + ' auf beiden Seiten', l.n + ' a = b ⇔ a = ' + UMKEHR[l.n].replace(/^a/, 'arc') + ' b (Hauptwert, periodisch weitere Lösungen)', a, function (r) { return F(UMKEHR[l.n], r); }); if (/^(sin|cos)$/.test(l.n)) bedingungen.push('−1 ≤ ' + text(r) + ' ≤ 1'); }
            else return { ok: false, schritte: schritte, hinweis: 'Für ' + l.n + ' gibt es hier keine Umkehrung.' };
        }
      } else if (l.t === 'z' || l.t === 'v') break;
      else break;
    }
    if (!(g.l.t === 'v' && g.l.n === n)) return { ok: false, schritte: schritte, hinweis: 'Umstellen nicht möglich.' };
    g = { l: g.l, r: schoener(g.r) }; if (zweig) zweig = schoener(zweig);
    const loes = zweig && !gleich(zweig, g.r) ? [g, { l: V(n), r: zweig }] : [g];
    if (loes.length > 1) schritte.push({ text: 'Zwei Lösungen (±)', regel: 'Bei geraden Potenzen und Beträgen gehört auch die negative Seite dazu', tex: tex(V(n)) + '_1 = ' + tex(g.r) + ',\\quad ' + tex(V(n)) + '_2 = ' + tex(zweig) });
    return { ok: true, schritte: schritte, loesungen: loes, bedingung: bedingungen.map(function (b) { return b.replace(/^-(?=[^ ]+ ≠ 0$)/, ''); }).filter(function (b, i, a) { return a.indexOf(b) === i && !/^[\d.]+ [≠≥>]/.test(b); }).join(', ') };
  }
  const istNull = function (a) { return a.t === 'z' && a.w === 0; };
  // „x ≠ 0“ knapp: nur Faktoren mit Variablen, ohne Potenzen
  function nichtNull(x) {
    x = vereinfache(hauptnenner(vereinfache(x)));
    const k = (x.t === '*' ? x.k : [x]).filter(function (f) { return !(f.t === '^' && f.b.t === 'z' && f.b.w < 0); }).map(function (f) { return f.t === '^' && f.b.t === 'z' ? f.a : f; }).filter(function (f) { return variablen(f).length; });
    return k.map(function (f) {
      if (f.t === '+' && f.k.length === 2) { const n = vorzeichenAb(f.k[1]); if (n) return text(f.k[0]) + ' ≠ ' + text(n); }
      return text(f) + ' ≠ 0';
    });
  }

  // ---------------- Simulator: beide Seiten behandeln ----------------
  const OPS = {
    '+': ['addieren', function (s, t) { return S([s, t]); }],
    '-': ['abziehen', function (s, t) { return MINUS(s, t); }],
    '*': ['multiplizieren mit', function (s, t) { return P([s, t]); }],
    '/': ['teilen durch', function (s, t) { return DIV(s, t); }],
    '^': ['hoch', function (s, t) { return POT(s, t); }],
    'sqrt': ['Wurzel ziehen', function (s) { return F('sqrt', s); }],
    'wurzel': ['n-te Wurzel ziehen', function (s, t) { return { t: 'w', g: t, a: s }; }],
    'ln': ['ln anwenden', function (s) { return F('ln', s); }],
    'lg': ['lg anwenden', function (s) { return F('lg', s); }],
    'exp': ['e hoch …', function (s) { return F('exp', s); }],
    'zehnhoch': ['10 hoch …', function (s) { return POT(Z(10), s); }],
    'kehrwert': ['Kehrwert', function (s) { return DIV(Z(1), s); }],
    'tausch': ['Seiten tauschen', null],
    'aus': ['ausmultiplizieren', null]
  };
  function wende(gl, op, term) {
    const o = OPS[op]; if (!o) throw new Error('Unbekannte Umformung');
    if (op === 'tausch') return { l: gl.r, r: gl.l };
    if (op === 'aus') return { l: ausmultiplizieren(gl.l), r: ausmultiplizieren(gl.r) };
    const t = term === undefined || term === null || term === '' ? null : (typeof term === 'string' ? Leser(term).term() : term);
    if (o[1].length > 1 && !t) throw new Error('Bitte einen Term angeben');
    if (op === '/' && t && Math.abs(wert(vereinfache(t))) === 0) throw new Error('Durch 0 teilen ist nicht erlaubt');
    if (op === '*' && t && vereinfache(t).t === 'z' && vereinfache(t).w === 0) throw new Error('Mit 0 multiplizieren macht jede Gleichung wahr (0 = 0) – Information geht verloren');
    return { l: vereinfache(o[1](gl.l, t)), r: vereinfache(o[1](gl.r, t)), roh: { l: o[1](gl.l, t), r: o[1](gl.r, t) } };
  }
  // Zahlen-Probe: stimmen zwei Gleichungen/Terme für zufällige Werte überein?
  function gleichwertig(a, b, n) {
    const vs = variablen(istGl(a) ? { l: S([a.l, a.r]), r: S([b.l || b, b.r || Z(0)]) } : S([a, b]));
    let ok = 0, gesamt = 0;
    for (let v = 0; v < 12; v++) {
      const bel = {}; vs.forEach(function (x, i) { bel[x] = 0.7 + ((v * 7 + i * 13) % 17) / 5; });
      const x = wert(a, bel), y = wert(b, bel); if (!isFinite(x) || !isFinite(y)) continue; gesamt++;
      if (Math.abs(x - y) <= 1e-7 * Math.max(1, Math.abs(x))) ok++;
    }
    return gesamt > 0 && ok === gesamt;
  }

  window.Algebra = { lies: lies, hauptnenner: hauptnenner, schoener: schoener, term: function (t) { return flach(Leser(t).term()); }, tex: tex, text: text, vereinfache: vereinfache, ausmultiplizieren: ausmultiplizieren, ersetze: ersetze, variablen: variablen, enthaelt: enthaelt, zaehle: zaehle, loese: loese, wende: wende, OPS: OPS, wert: wert, gleichwertig: gleichwertig, istGleichung: istGl, schluessel: schluessel, zahlText: zahlText, Z: Z, V: V, S: S, P: P, POT: POT, F: F, NEG: NEG, DIV: DIV, MINUS: MINUS };
})();
