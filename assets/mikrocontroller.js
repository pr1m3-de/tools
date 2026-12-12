/*
 * Interpreter für Mikrocontroller-Programme im Stil der verbreiteten C++-Rahmen (setup/loop)
 * ==========================================================================================
 * MCSprache.uebersetze(quelltext) -> { ok, fehler:[{z, s, text}], warnungen:[...], programm }
 * MCSprache.lauf(programm, umgebung) -> Läufer { schritt(budget) -> Zustand, interrupt(nr), stop() }
 *   umgebung: { zeit() -> µs, pin: {...}, serial: {...}, ... } (siehe unten: hw)
 * Ausführung über ES2015-Generatoren: delay() und Rechenzeit geben die Kontrolle an den Takt ab.
 */
(function (global) {
  'use strict';

  // ---------- Fehler ----------
  function Fehler(text, z, s) { this.text = text; this.z = z || 0; this.s = s || 0; }
  function LaufFehler(text, z, art) { this.text = text; this.z = z || 0; this.art = art || 'fehler'; }

  // ---------- Typen ----------
  const GROESSE = { 'bool': 1, 'char': 1, 'byte': 1, 'int8_t': 1, 'uint8_t': 1, 'unsigned char': 1, 'short': 2, 'int16_t': 2, 'uint16_t': 2, 'unsigned short': 2, 'word': 2,
    'int': 4, 'long': 4, 'unsigned': 4, 'unsigned int': 4, 'unsigned long': 4, 'int32_t': 4, 'uint32_t': 4, 'size_t': 4, 'float': 4, 'double': 8, 'long long': 8, 'unsigned long long': 8, 'int64_t': 8, 'uint64_t': 8, 'String': 12, 'void': 0 };
  const GANZ = { 'bool': 1, 'char': 1, 'byte': 1, 'int8_t': 1, 'uint8_t': 1, 'unsigned char': 1, 'short': 1, 'int16_t': 1, 'uint16_t': 1, 'unsigned short': 1, 'word': 1, 'int': 1, 'long': 1, 'unsigned': 1, 'unsigned int': 1, 'unsigned long': 1, 'int32_t': 1, 'uint32_t': 1, 'size_t': 1, 'long long': 1, 'unsigned long long': 1, 'int64_t': 1, 'uint64_t': 1 };
  const VORZEICHENLOS = { 'byte': 1, 'uint8_t': 1, 'unsigned char': 1, 'uint16_t': 1, 'unsigned short': 1, 'word': 1, 'unsigned': 1, 'unsigned int': 1, 'unsigned long': 1, 'uint32_t': 1, 'size_t': 1, 'unsigned long long': 1, 'uint64_t': 1 };
  const OBJEKTE = { 'Servo': 1 };
  function istGanz(t) { return !!GANZ[t]; }
  function ganzesFeld(x) { return x.k === 'var' && !!x.feld; }
  function istZahl(t) { return !!GANZ[t] || t === 'float' || t === 'double'; }
  function konv(t, v) {
    if (t === 'String') return typeof v === 'string' ? v : String(v);
    if (typeof v === 'string') return v;
    if (typeof v !== 'number') return v;
    switch (t) {
      case 'bool': return v ? 1 : 0;
      case 'float': return Math.fround(v);
      case 'double': return v;
      case 'char': case 'int8_t': return isFinite(v) ? (Math.trunc(v) << 24) >> 24 : 0;
      case 'byte': case 'uint8_t': case 'unsigned char': return isFinite(v) ? Math.trunc(v) & 255 : 0;
      case 'short': case 'int16_t': return isFinite(v) ? (Math.trunc(v) << 16) >> 16 : 0;
      case 'uint16_t': case 'unsigned short': case 'word': return isFinite(v) ? Math.trunc(v) & 65535 : 0;
      case 'long long': case 'int64_t': case 'unsigned long long': case 'uint64_t': return isFinite(v) ? Math.trunc(v) : 0;
      default:
        if (VORZEICHENLOS[t]) return isFinite(v) ? Math.trunc(v) >>> 0 : 0;
        if (GANZ[t]) return isFinite(v) ? Math.trunc(v) | 0 : 0;
        return v;
    }
  }
  function zahlText(v, typ, stellen) {
    if (typeof v === 'string') return v;
    if (typ === 'char') return String.fromCharCode(v & 255);
    if (typ === 'float' || typ === 'double') {
      if (v !== v) return 'nan';
      if (!isFinite(v)) return v > 0 ? 'inf' : '-inf';
      return v.toFixed(stellen === undefined ? 2 : Math.max(0, Math.min(10, stellen)));
    }
    return String(v);
  }

  // ---------- Zerlegen in Zeichen (Tokens) ----------
  const OPS = ['<<=', '>>=', '...', '->', '++', '--', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '::',
    '+', '-', '*', '/', '%', '<', '>', '=', '!', '~', '&', '|', '^', '?', ':', ';', ',', '.', '(', ')', '[', ']', '{', '}'];
  function zerlege(q) {
    const t = [], makros = {}, warnungen = [], includes = [];
    let i = 0, z = 1, zs = 0;
    const n = q.length;
    function fehler(text) { throw new Fehler(text, z, i - zs + 1); }
    let zeilenAnfang = true;
    while (i < n) {
      const c = q[i];
      if (c === '\n') { z++; i++; zs = i; zeilenAnfang = true; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '/' && q[i + 1] === '/') { while (i < n && q[i] !== '\n') i++; continue; }
      if (c === '/' && q[i + 1] === '*') { const e = q.indexOf('*/', i + 2); if (e < 0) fehler('Kommentar /* wird nicht mit */ geschlossen.'); for (let k = i; k < e; k++) if (q[k] === '\n') { z++; zs = k + 1; } i = e + 2; continue; }
      if (c === '#' && zeilenAnfang) {
        let e = q.indexOf('\n', i); if (e < 0) e = n;
        while (e > 0 && q[e - 1] === '\\' && e < n) { const e2 = q.indexOf('\n', e + 1); e = e2 < 0 ? n : e2; }
        const zeile = q.slice(i + 1, e).replace(/\\\n/g, ' ').replace(/\/\/.*$/, '').trim();
        const m = /^(\w+)\s*(.*)$/.exec(zeile);
        if (m && m[1] === 'define') {
          const d = /^([A-Za-z_]\w*)(\s+([\s\S]*))?$/.exec(m[2]);
          if (!d) throw new Fehler('#define braucht einen Namen.', z, 1);
          if (/^\(/.test(m[2].slice(d[1].length))) throw new Fehler('#define mit Parametern (Makrofunktionen) wird nicht unterstützt – bitte eine Funktion schreiben.', z, 1);
          try { makros[d[1]] = d[3] ? zerlege(d[3]).t.slice(0, -1) : []; } catch (x) { throw new Fehler('Fehler im #define ' + d[1] + ': ' + x.text, z, 1); }
          makros[d[1]].forEach(function (tk) { tk.z = z; });
        } else if (m && m[1] === 'include') includes.push([m[2].replace(/[<>"]/g, '').trim(), z]);
        else if (m && ['ifdef', 'ifndef', 'endif', 'if', 'else', 'elif', 'pragma', 'undef', 'error', 'warning'].indexOf(m[1]) >= 0) warnungen.push({ z: z, text: '#' + m[1] + ' wird übersprungen.' });
        for (let k = i; k < e; k++) if (q[k] === '\n') { z++; zs = k + 1; }
        i = e; continue;
      }
      zeilenAnfang = false;
      const s = i - zs + 1;
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(q[i + 1]))) {
        let m = /^0[xX][0-9a-fA-F']+|^0[bB][01']+/.exec(q.slice(i, i + 80));
        let v, kommazahl = false, roh;
        if (m) { roh = m[0]; v = parseInt(roh.replace(/'/g, '').slice(2), /[xX]/.test(roh[1]) ? 16 : 2); }
        else {
          m = /^[0-9']*\.?[0-9']*([eE][+-]?[0-9]+)?/.exec(q.slice(i, i + 80)); roh = m[0];
          kommazahl = /[.eE]/.test(roh);
          const sauber = roh.replace(/'/g, '');
          v = kommazahl ? parseFloat(sauber) : (sauber.length > 1 && sauber[0] === '0' ? parseInt(sauber, 8) : parseInt(sauber, 10));
        }
        i += roh.length;
        const suf = /^[uUlLfF]*/.exec(q.slice(i, i + 4))[0]; i += suf.length;
        if (/[fF]/.test(suf)) kommazahl = true;
        if (/[a-zA-Z_]/.test(q[i] || '')) fehler('Ungültige Zahl.');
        t.push({ a: 'zahl', v: v, f: kommazahl, u: /[uU]/.test(suf), l: /[lL]/.test(suf), z: z, s: s });
        continue;
      }
      if (/[A-Za-z_]/.test(c)) { const m = /^[A-Za-z_]\w*/.exec(q.slice(i, i + 200)); i += m[0].length; t.push({ a: 'name', v: m[0], z: z, s: s }); continue; }
      if (c === '"' || c === '\'') {
        let k = i + 1, txt = '';
        while (k < n && q[k] !== c) {
          if (q[k] === '\n') fehler('Text in Anführungszeichen ist am Zeilenende nicht geschlossen.');
          if (q[k] === '\\') {
            const e = q[k + 1], m = { n: '\n', t: '\t', r: '\r', '0': '\0', '\\': '\\', '"': '"', '\'': '\'', a: '\x07', b: '\b', f: '\f', v: '\v' };
            if (e === 'x') { const h = /^[0-9a-fA-F]{1,2}/.exec(q.slice(k + 2, k + 4)); if (!h) fehler('Ungültige Hex-Angabe nach \\x.'); txt += String.fromCharCode(parseInt(h[0], 16)); k += 2 + h[0].length; continue; }
            if (!(e in m)) fehler('Unbekannte Escape-Folge \\' + e + '.');
            txt += m[e]; k += 2; continue;
          }
          txt += q[k]; k++;
        }
        if (k >= n) fehler('Text in Anführungszeichen wird nicht geschlossen.');
        i = k + 1;
        if (c === '\'') { if (txt.length !== 1) throw new Fehler('Ein Zeichen in einfachen Anführungszeichen muss genau ein Zeichen sein (für Text "…" nehmen).', z, s); t.push({ a: 'zeichen', v: txt.charCodeAt(0) & 255, z: z, s: s }); }
        else {
          // aufeinanderfolgende Texte werden verbunden ("a" "b")
          const vor = t[t.length - 1]; if (vor && vor.a === 'text') vor.v += txt; else t.push({ a: 'text', v: txt, z: z, s: s });
        }
        continue;
      }
      let op = null;
      for (let k = 0; k < OPS.length; k++) if (q.substr(i, OPS[k].length) === OPS[k]) { op = OPS[k]; break; }
      if (!op) fehler('Unbekanntes Zeichen „' + c + '“.');
      i += op.length; t.push({ a: 'op', v: op, z: z, s: s });
    }
    t.push({ a: 'ende', v: '', z: z, s: 1 });
    // Makros einsetzen
    const aus = [];
    function setze(tk, tiefe) {
      if (tk.a === 'name' && makros[tk.v] && tiefe < 20) makros[tk.v].forEach(function (m) { setze({ a: m.a, v: m.v, f: m.f, u: m.u, l: m.l, z: tk.z, s: tk.s }, tiefe + 1); });
      else aus.push(tk);
    }
    t.forEach(function (tk) { setze(tk, 0); });
    return { t: aus, warnungen: warnungen, includes: includes };
  }

  // ---------- Eingebaute Konstanten ----------
  const KONST = {
    HIGH: 1, LOW: 0, INPUT: 1, OUTPUT: 3, INPUT_PULLUP: 5, INPUT_PULLDOWN: 9, OUTPUT_OPEN_DRAIN: 19, LED_BUILTIN: 2, true: 1, false: 0, NULL: 0, nullptr: 0,
    RISING: 1, FALLING: 2, CHANGE: 3, ONLOW: 4, ONHIGH: 5, DEC: 10, HEX: 16, OCT: 8, BIN: 2, PI: Math.PI, HALF_PI: Math.PI / 2, TWO_PI: Math.PI * 2, DEG_TO_RAD: Math.PI / 180, RAD_TO_DEG: 180 / Math.PI, EULER: Math.E,
    A0: 36, A3: 39, A4: 32, A5: 33, A6: 34, A7: 35, A10: 4, A11: 0, A12: 2, A13: 15, A14: 13, A15: 12, A16: 14, A17: 27, A18: 25, A19: 26, T0: 4, T2: 2, T3: 15, T4: 13, T5: 12, T6: 14, T7: 27, T8: 33, T9: 32,
    DAC1: 25, DAC2: 26, SDA: 21, SCL: 22, SS: 5, MOSI: 23, MISO: 19, SCK: 18, TX: 1, RX: 3, RX2: 16, TX2: 17,
    WL_CONNECTED: 3, WL_DISCONNECTED: 6, WL_IDLE_STATUS: 0, WL_NO_SSID_AVAIL: 1, WL_CONNECT_FAILED: 4, WIFI_STA: 1, WIFI_AP: 2, WIFI_AP_STA: 3, WIFI_OFF: 0,
    INT8_MAX: 127, INT16_MAX: 32767, INT32_MAX: 2147483647, UINT8_MAX: 255, UINT16_MAX: 65535, UINT32_MAX: 4294967295, INT_MAX: 2147483647, INT_MIN: -2147483648, LONG_MAX: 2147483647
  };
  const KONST_TYP = { PI: 'double', HALF_PI: 'double', TWO_PI: 'double', DEG_TO_RAD: 'double', RAD_TO_DEG: 'double', EULER: 'double', true: 'bool', false: 'bool', UINT32_MAX: 'unsigned long' };

  // ---------- Parser ----------
  const BASIS = ['void', 'bool', 'boolean', 'char', 'byte', 'short', 'int', 'long', 'float', 'double', 'unsigned', 'signed', 'String', 'size_t', 'word', 'int8_t', 'uint8_t', 'int16_t', 'uint16_t', 'int32_t', 'uint32_t', 'int64_t', 'uint64_t', 'auto', 'Servo'];
  const QUALI = ['const', 'static', 'volatile', 'inline', 'unsigned', 'signed', 'constexpr', 'register', 'extern'];
  function Parser(tk) { this.tk = tk; this.p = 0; }
  Parser.prototype = {
    jetzt: function () { return this.tk[this.p]; },
    sieh: function (k) { return this.tk[this.p + (k || 0)]; },
    weiter: function () { return this.tk[this.p++]; },
    ist: function (v, k) { const t = this.sieh(k); return t.a === 'op' && t.v === v; },
    istName: function (v, k) { const t = this.sieh(k); return t.a === 'name' && t.v === v; },
    fehler: function (text, t) { t = t || this.jetzt(); throw new Fehler(text, t.z, t.s); },
    erwarte: function (v, wozu) {
      const t = this.jetzt();
      if (t.a === 'op' && t.v === v) return this.weiter();
      const nach = this.tk[this.p - 1];
      if (v === ';' && nach) throw new Fehler('Hier fehlt ein Semikolon „;“' + (wozu ? ' ' + wozu : '') + '.', nach.z, nach.s + String(nach.v).length);
      this.fehler('Erwartet „' + v + '“' + (wozu ? ' ' + wozu : '') + ', gefunden „' + (t.a === 'ende' ? 'Ende des Programms' : t.v) + '“.');
    },
    istTyp: function (k) {
      k = k || 0;
      const t = this.sieh(k);
      if (t.a !== 'name') return false;
      if (BASIS.indexOf(t.v) >= 0 || QUALI.indexOf(t.v) >= 0) return true;
      return false;
    },
    // Typ lesen: Qualifizierer überspringen, unsigned/long kombinieren
    typ: function () {
      const t0 = this.jetzt(); let teile = [], kon = false;
      while (this.jetzt().a === 'name' && (QUALI.indexOf(this.jetzt().v) >= 0 || BASIS.indexOf(this.jetzt().v) >= 0)) {
        const v = this.weiter().v;
        if (v === 'const' || v === 'constexpr') kon = true;
        else if (['static', 'volatile', 'inline', 'register', 'extern', 'signed'].indexOf(v) < 0) teile.push(v);
      }
      if (this.ist('::')) this.fehler('Namensräume (::) werden nicht unterstützt.');
      let name = teile.join(' ');
      if (name === 'boolean') name = 'bool';
      if (name === '' ) name = 'int';
      if (name === 'unsigned long int' || name === 'long unsigned' || name === 'long unsigned int') name = 'unsigned long';
      if (name === 'long int') name = 'long';
      if (name === 'short int') name = 'short';
      if (name === 'long long int') name = 'long long';
      if (name === 'unsigned long long int') name = 'unsigned long long';
      if (name === 'long double') name = 'double';
      if (GROESSE[name] === undefined && !OBJEKTE[name] && name !== 'auto') throw new Fehler('Unbekannter Datentyp „' + name + '“.', t0.z, t0.s);
      if (this.ist('*') && name === 'char') { this.weiter(); name = 'String'; }
      if (this.ist('*')) this.fehler('Zeiger (*) werden im Simulator nicht unterstützt. Für Text bitte String nehmen.');
      return { name: name, kon: kon };
    },
    programm: function () {
      const glob = [], funk = {};
      while (this.jetzt().a !== 'ende') {
        if (this.ist(';')) { this.weiter(); continue; }
        if (this.istName('using') || this.istName('namespace')) { while (!this.ist(';') && this.jetzt().a !== 'ende') this.weiter(); this.weiter(); continue; }
        if (this.istName('struct') || this.istName('class') || this.istName('enum') || this.istName('typedef') || this.istName('union') || this.istName('template')) this.fehler('„' + this.jetzt().v + '“ wird im Simulator noch nicht unterstützt.');
        if (!this.istTyp()) this.fehler('Hier wird eine Funktion oder Variable erwartet (z. B. „void setup() {“ oder „int zahl = 0;“), gefunden „' + this.jetzt().v + '“.');
        const start = this.p, typ = this.typ();
        if (this.jetzt().a !== 'name') this.fehler('Nach dem Datentyp fehlt ein Name.');
        if (this.ist('(', 1)) {
          const nameT = this.weiter(); this.weiter();
          const par = this.parameter();
          if (this.ist(';')) { this.weiter(); continue; }   // Prototyp
          if (!this.ist('{')) this.fehler('Nach der Parameterliste von ' + nameT.v + '() fehlt „{“.');
          if (funk[nameT.v]) throw new Fehler('Die Funktion ' + nameT.v + '() gibt es schon (Überladen wird nicht unterstützt).', nameT.z, nameT.s);
          funk[nameT.v] = { name: nameT.v, typ: typ.name, par: par, rumpf: this.block(), z: nameT.z };
        } else { this.p = start; glob.push(this.deklaration(true)); }
      }
      return { glob: glob, funk: funk };
    },
    parameter: function () {
      const par = [];
      if (this.ist(')')) { this.weiter(); return par; }
      if (this.istName('void') && this.ist(')', 1)) { this.weiter(); this.weiter(); return par; }
      for (;;) {
        if (!this.istTyp()) this.fehler('Parameter brauchen einen Datentyp (z. B. int wert).');
        const typ = this.typ(); let ref = false;
        if (this.ist('&')) { this.weiter(); ref = true; }
        const n = this.jetzt(); if (n.a !== 'name') this.fehler('Parameter braucht einen Namen.');
        this.weiter();
        let feld = false;
        if (this.ist('[')) { this.weiter(); while (!this.ist(']')) this.weiter(); this.weiter(); feld = true; }
        if (this.ist('=')) this.fehler('Vorgabewerte für Parameter werden nicht unterstützt.');
        par.push({ name: n.v, typ: typ.name, ref: ref || feld, feld: feld, z: n.z });
        if (this.ist(',')) { this.weiter(); continue; }
        this.erwarte(')', 'am Ende der Parameterliste'); break;
      }
      return par;
    },
    deklaration: function (global) {
      const t0 = this.jetzt(), typ = this.typ(), liste = [];
      for (;;) {
        const n = this.jetzt(); if (n.a !== 'name') this.fehler('Nach dem Datentyp fehlt der Name der Variablen.');
        if (KONST[n.v] !== undefined || BASIS.indexOf(n.v) >= 0) this.fehler('„' + n.v + '“ ist ein reservierter Name.');
        this.weiter();
        const d = { k: 'dekl', name: n.v, typ: typ.name, kon: typ.kon, z: n.z, s: n.s, global: global };
        if (this.ist('[')) {
          this.weiter(); d.feld = true;
          d.groesseAusdr = this.ist(']') ? null : this.ausdruck(); this.erwarte(']', 'nach der Feldgröße');
          if (this.ist('[')) this.fehler('Mehrdimensionale Felder werden noch nicht unterstützt.');
        }
        if (this.ist('(') && OBJEKTE[typ.name]) { this.weiter(); d.args = []; while (!this.ist(')')) { d.args.push(this.zuweisung()); if (this.ist(',')) this.weiter(); } this.weiter(); }
        if (this.ist('=')) {
          this.weiter();
          if (this.ist('{')) { this.weiter(); d.liste = []; while (!this.ist('}')) { d.liste.push(this.zuweisung()); if (this.ist(',')) this.weiter(); else break; } this.erwarte('}', 'am Ende der Werteliste'); }
          else d.init = this.zuweisung();
        } else if (this.ist('{')) { this.weiter(); if (this.ist('}')) { this.weiter(); d.init = null; } else { d.init = this.zuweisung(); this.erwarte('}'); } }
        if (d.feld && !d.groesseAusdr && !d.liste && !(d.init && d.init.k === 'text')) throw new Fehler('Feld „' + n.v + '“ braucht eine Größe oder eine Werteliste.', n.z, n.s);
        if (typ.name === 'void') throw new Fehler('Variablen können nicht vom Typ void sein.', n.z, n.s);
        liste.push(d);
        if (this.ist(',')) { this.weiter(); continue; }
        break;
      }
      this.erwarte(';', 'nach der Deklaration');
      return liste.length === 1 ? liste[0] : { k: 'mehr', liste: liste, z: t0.z };
    },
    block: function () {
      const t = this.erwarte('{'), st = [];
      while (!this.ist('}')) { if (this.jetzt().a === 'ende') throw new Fehler('Die geschweifte Klammer „{“ aus Zeile ' + t.z + ' wird nie mit „}“ geschlossen.', t.z, t.s); st.push(this.anweisung()); }
      this.weiter();
      return { k: 'block', st: st, z: t.z };
    },
    anweisung: function () {
      const t = this.jetzt();
      if (this.ist('{')) return this.block();
      if (this.ist(';')) { this.weiter(); return { k: 'leer', z: t.z }; }
      if (t.a === 'name') {
        switch (t.v) {
          case 'if': {
            this.weiter(); this.erwarte('(', 'nach if'); const b = this.ausdruck(); this.erwarte(')', 'nach der Bedingung von if');
            const dann = this.anweisung(); let sonst = null;
            if (this.istName('else')) { this.weiter(); sonst = this.anweisung(); }
            return { k: 'if', b: b, dann: dann, sonst: sonst, z: t.z };
          }
          case 'while': { this.weiter(); this.erwarte('(', 'nach while'); const b = this.ausdruck(); this.erwarte(')', 'nach der Bedingung von while'); return { k: 'while', b: b, rumpf: this.anweisung(), z: t.z }; }
          case 'do': {
            this.weiter(); const rumpf = this.anweisung();
            if (!this.istName('while')) this.fehler('Nach do { … } fehlt while (…).'); this.weiter();
            this.erwarte('('); const b = this.ausdruck(); this.erwarte(')'); this.erwarte(';', 'nach do … while (…)');
            return { k: 'do', b: b, rumpf: rumpf, z: t.z };
          }
          case 'for': {
            this.weiter(); this.erwarte('(', 'nach for');
            let init = null;
            if (this.istTyp()) init = this.deklaration(false); else { if (!this.ist(';')) init = { k: 'ausdr', a: this.ausdruck(), z: t.z }; this.erwarte(';', 'im for'); }
            const b = this.ist(';') ? null : this.ausdruck(); this.erwarte(';', 'im for (zwei Semikolons)');
            const schritt = this.ist(')') ? null : this.ausdruck(); this.erwarte(')', 'am Ende des for-Kopfes');
            return { k: 'for', init: init, b: b, schritt: schritt, rumpf: this.anweisung(), z: t.z };
          }
          case 'switch': {
            this.weiter(); this.erwarte('('); const w = this.ausdruck(); this.erwarte(')'); this.erwarte('{');
            const faelle = [];
            while (!this.ist('}')) {
              if (this.istName('case')) { this.weiter(); const v = this.bedingung(); this.erwarte(':', 'nach case'); faelle.push({ w: v, st: [] }); }
              else if (this.istName('default')) { this.weiter(); this.erwarte(':', 'nach default'); faelle.push({ w: null, st: [] }); }
              else { if (!faelle.length) this.fehler('Im switch muss zuerst ein case stehen.'); if (this.jetzt().a === 'ende') this.fehler('switch wird nicht geschlossen.'); faelle[faelle.length - 1].st.push(this.anweisung()); }
            }
            this.weiter();
            return { k: 'switch', w: w, faelle: faelle, z: t.z };
          }
          case 'break': this.weiter(); this.erwarte(';', 'nach break'); return { k: 'break', z: t.z };
          case 'continue': this.weiter(); this.erwarte(';', 'nach continue'); return { k: 'continue', z: t.z };
          case 'return': { this.weiter(); const a = this.ist(';') ? null : this.ausdruck(); this.erwarte(';', 'nach return'); return { k: 'return', a: a, z: t.z }; }
          case 'else': this.fehler('„else“ ohne passendes „if“ – vielleicht ein Semikolon zu viel nach if (…)?');
          case 'case': case 'default': this.fehler('„' + t.v + '“ steht außerhalb eines switch.');
          case 'goto': this.fehler('goto wird nicht unterstützt.');
        }
        if (this.istTyp()) { let k = 0; while (this.sieh(k).a === 'name' && (QUALI.indexOf(this.sieh(k).v) >= 0 || BASIS.indexOf(this.sieh(k).v) >= 0)) k++; if (this.sieh(k).a === 'name' && this.ist('(', k + 1)) { let j = k + 2, tiefe2 = 1; while (tiefe2 && this.sieh(j).a !== 'ende') { if (this.ist('(', j)) tiefe2++; if (this.ist(')', j)) tiefe2--; j++; } if (this.ist('{', j)) this.fehler('Die Funktion ' + this.sieh(k).v + '() steht innerhalb einer anderen Funktion – vorher fehlt wohl eine schließende Klammer „}“.'); } }
        if (this.istTyp() && !(this.ist('(', 1) && BASIS.indexOf(t.v) >= 0 && ['int', 'float', 'long', 'byte', 'char', 'bool', 'String', 'double'].indexOf(t.v) >= 0 && !this.istTyp(1))) return this.deklaration(false);
      }
      const a = this.ausdruck(); this.erwarte(';', 'am Ende der Anweisung');
      return { k: 'ausdr', a: a, z: t.z };
    },
    ausdruck: function () {
      let a = this.zuweisung();
      while (this.ist(',')) { const t = this.weiter(); a = { k: 'komma', l: a, r: this.zuweisung(), z: t.z }; }
      return a;
    },
    zuweisung: function () {
      const l = this.bedingung(), t = this.jetzt();
      if (t.a === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].indexOf(t.v) >= 0) {
        if (['var', 'index'].indexOf(l.k) < 0) this.fehler('Links von „' + t.v + '“ muss eine Variable stehen.', t);
        this.weiter();
        return { k: 'zuw', op: t.v, l: l, r: this.zuweisung(), z: t.z, s: t.s };
      }
      return l;
    },
    bedingung: function () {
      const b = this.binaer(0);
      if (this.ist('?')) { const t = this.weiter(); const j = this.zuweisung(); this.erwarte(':', 'im Bedingungsoperator ? :'); return { k: 'wahl', b: b, j: j, n: this.zuweisung(), z: t.z }; }
      return b;
    },
    binaer: function (stufe) {
      const STUFEN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
      if (stufe >= STUFEN.length) return this.unaer();
      let l = this.binaer(stufe + 1);
      for (;;) {
        const t = this.jetzt();
        if (t.a === 'op' && STUFEN[stufe].indexOf(t.v) >= 0) { this.weiter(); l = { k: 'bin', op: t.v, l: l, r: this.binaer(stufe + 1), z: t.z, s: t.s }; }
        else if (t.a === 'name' && ((t.v === 'and' && stufe === 1) || (t.v === 'or' && stufe === 0))) { this.weiter(); l = { k: 'bin', op: t.v === 'and' ? '&&' : '||', l: l, r: this.binaer(stufe + 1), z: t.z, s: t.s }; }
        else return l;
      }
    },
    unaer: function () {
      const t = this.jetzt();
      if (t.a === 'op' && ['!', '-', '+', '~'].indexOf(t.v) >= 0) { this.weiter(); return { k: 'un', op: t.v, a: this.unaer(), z: t.z }; }
      if (t.a === 'name' && t.v === 'not') { this.weiter(); return { k: 'un', op: '!', a: this.unaer(), z: t.z }; }
      if (t.a === 'op' && (t.v === '++' || t.v === '--')) { this.weiter(); const a = this.unaer(); if (['var', 'index'].indexOf(a.k) < 0) this.fehler(t.v + ' braucht eine Variable.', t); return { k: 'vor', op: t.v, a: a, z: t.z }; }
      if (t.a === 'op' && t.v === '&') this.fehler('Adressen (&) werden im Simulator nicht unterstützt.');
      if (t.a === 'op' && t.v === '*') this.fehler('Zeiger (*) werden im Simulator nicht unterstützt.');
      if (t.a === 'name' && t.v === 'sizeof') {
        this.weiter(); this.erwarte('(', 'nach sizeof');
        let r;
        if (this.istTyp()) { const ty = this.typ(); r = { k: 'sizeofTyp', typ: ty.name, z: t.z }; } else r = { k: 'sizeof', a: this.ausdruck(), z: t.z };
        this.erwarte(')'); return r;
      }
      // Typumwandlung (int) x oder float(x)
      if (this.ist('(') && this.istTyp(1)) {
        let k = 1; while (this.sieh(k).a === 'name' && (QUALI.indexOf(this.sieh(k).v) >= 0 || BASIS.indexOf(this.sieh(k).v) >= 0)) k++;
        if (this.ist(')', k)) { this.weiter(); const ty = this.typ(); this.erwarte(')'); return { k: 'cast', typ: ty.name, a: this.unaer(), z: t.z }; }
      }
      return this.nachher();
    },
    nachher: function () {
      let a = this.primaer();
      for (;;) {
        const t = this.jetzt();
        if (this.ist('(')) {
          this.weiter(); const args = [];
          while (!this.ist(')')) { args.push(this.zuweisung()); if (this.ist(',')) { this.weiter(); continue; } if (!this.ist(')')) this.fehler('In der Argumentliste fehlt „,“ oder „)“.'); }
          this.weiter();
          if (a.k === 'var') a = { k: 'ruf', name: a.name, args: args, z: a.z, s: a.s };
          else if (a.k === 'glied') a = { k: 'methode', obj: a.obj, name: a.name, args: args, z: a.z, s: a.s };
          else if (a.k === 'typruf') a = { k: 'cast', typ: a.typ, a: args[0] || { k: 'zahl', v: 0, z: a.z }, z: a.z, ausArgs: args };
          else this.fehler('Das lässt sich nicht aufrufen.', t);
        } else if (this.ist('[')) { this.weiter(); const i = this.ausdruck(); this.erwarte(']'); a = { k: 'index', feld: a, i: i, z: t.z, s: t.s }; }
        else if (this.ist('.') || this.ist('->')) { this.weiter(); const n = this.jetzt(); if (n.a !== 'name') this.fehler('Nach dem Punkt fehlt ein Name.'); this.weiter(); a = { k: 'glied', obj: a, name: n.v, z: n.z, s: n.s }; }
        else if (this.ist('++') || this.ist('--')) { this.weiter(); if (['var', 'index'].indexOf(a.k) < 0) this.fehler(t.v + ' braucht eine Variable.', t); a = { k: 'nach', op: t.v, a: a, z: t.z }; }
        else return a;
      }
    },
    primaer: function () {
      const t = this.weiter();
      if (t.a === 'zahl') return { k: 'zahl', v: t.v, typ: t.f ? 'double' : t.u && t.l ? 'unsigned long' : t.u ? 'unsigned int' : t.l ? 'long' : 'int', z: t.z };
      if (t.a === 'zeichen') return { k: 'zahl', v: t.v, typ: 'char', z: t.z };
      if (t.a === 'text') return { k: 'text', v: t.v, z: t.z };
      if (t.a === 'op' && t.v === '(') { const a = this.ausdruck(); this.erwarte(')', 'zum Schließen der Klammer'); return a; }
      if (t.a === 'name') {
        if (t.v === 'String' || BASIS.indexOf(t.v) >= 0) return { k: 'typruf', typ: t.v === 'boolean' ? 'bool' : t.v, z: t.z };
        if (this.ist('::')) { this.weiter(); const n = this.weiter(); return { k: 'var', name: t.v + '::' + n.v, z: t.z, s: t.s }; }
        return { k: 'var', name: t.v, z: t.z, s: t.s };
      }
      if (t.a === 'ende') throw new Fehler('Das Programm endet mitten in einem Ausdruck – fehlt eine Klammer?', t.z, t.s);
      throw new Fehler('Unerwartet: „' + t.v + '“.', t.z, t.s);
    }
  };

  // ---------- Eingebaute Funktionen (Signatur: Rückgabetyp, min/max Argumente, wartet) ----------
  // f(hw, args, typen, ctx) -> Wert; Generator-Funktionen dürfen warten (yield)
  const EINGEBAUT = {};
  function eb(name, typ, min, max, f, gen) { EINGEBAUT[name] = { typ: typ, min: min, max: max, f: f, gen: !!gen }; }
  const M = Math;
  eb('pinMode', 'void', 2, 2, function (hw, a) { hw.pinMode(a[0], a[1]); });
  eb('digitalWrite', 'void', 2, 2, function (hw, a) { hw.digitalWrite(a[0], a[1]); });
  eb('digitalRead', 'int', 1, 1, function (hw, a) { return hw.digitalRead(a[0]); });
  eb('analogRead', 'int', 1, 1, function (hw, a) { return hw.analogRead(a[0]); });
  eb('analogReadMilliVolts', 'unsigned long', 1, 1, function (hw, a) { return Math.round(hw.analogRead(a[0]) / 4095 * 3300); });
  eb('analogWrite', 'void', 2, 2, function (hw, a) { hw.pwm(a[0], a[1] / 255, 'analogWrite'); });
  eb('analogReadResolution', 'void', 1, 1, function (hw, a) { hw.adcBits = Math.max(9, Math.min(12, a[0])); });
  eb('analogSetAttenuation', 'void', 1, 1, function () {});
  eb('dacWrite', 'void', 2, 2, function (hw, a) { hw.dac(a[0], a[1]); });
  eb('touchRead', 'int', 1, 1, function (hw, a) { return hw.touchRead(a[0]); });
  eb('hallRead', 'int', 0, 0, function () { return 0; });
  eb('temperatureRead', 'float', 0, 0, function (hw) { return 48 + Math.sin(hw.zeit() / 3e7) * 2; });
  eb('ledcSetup', 'double', 3, 3, function (hw, a) { hw.ledcKanal(a[0], a[1], a[2]); return a[1]; });
  eb('ledcAttachPin', 'void', 2, 2, function (hw, a) { hw.ledcPin(a[0], a[1]); });
  eb('ledcAttach', 'bool', 3, 3, function (hw, a) { hw.ledcDirekt(a[0], a[1], a[2]); return 1; });
  eb('ledcAttachChannel', 'bool', 4, 4, function (hw, a) { hw.ledcKanal(a[3], a[1], a[2]); hw.ledcPin(a[0], a[3]); return 1; });
  eb('ledcWrite', 'bool', 2, 2, function (hw, a) { hw.ledcWrite(a[0], a[1]); return 1; });
  eb('ledcDetachPin', 'void', 1, 1, function (hw, a) { hw.pwm(a[0], -1); });
  eb('ledcDetach', 'bool', 1, 1, function (hw, a) { hw.pwm(a[0], -1); return 1; });
  eb('tone', 'void', 2, 3, function (hw, a) { hw.ton(a[0], a[1], a.length > 2 ? a[2] : 0); });
  eb('noTone', 'void', 1, 1, function (hw, a) { hw.ton(a[0], 0, 0); });
  eb('millis', 'unsigned long', 0, 0, function (hw) { return Math.floor(hw.zeit() / 1000) >>> 0; });
  eb('micros', 'unsigned long', 0, 0, function (hw) { return Math.floor(hw.zeit()) >>> 0; });
  eb('delay', 'void', 1, 1, function* (hw, a) { const ms = Math.max(0, a[0]); if (ms > 0) yield { warte: ms * 1000 }; else yield { warte: 0 }; }, true);
  eb('delayMicroseconds', 'void', 1, 1, function* (hw, a) { const us = Math.max(0, a[0]); if (us > 0) yield { warte: us }; }, true);
  eb('yield', 'void', 0, 0, function* () { yield { warte: 0 }; }, true);
  eb('pulseIn', 'unsigned long', 2, 3, function* (hw, a) { const r = hw.pulseIn(a[0], a[1], a.length > 2 ? a[2] : 1000000); yield { warte: r.dauer }; return r.wert; }, true);
  eb('attachInterrupt', 'void', 3, 3, function (hw, a, t, ctx) { hw.interrupt(a[0], a[1], a[2]); });
  eb('detachInterrupt', 'void', 1, 1, function (hw, a) { hw.interrupt(a[0], null, 0); });
  eb('digitalPinToInterrupt', 'int', 1, 1, function (hw, a) { return a[0]; });
  eb('interrupts', 'void', 0, 0, function () {});
  eb('noInterrupts', 'void', 0, 0, function () {});
  eb('random', 'long', 1, 2, function (hw, a) { const lo = a.length > 1 ? a[0] : 0, hi = a.length > 1 ? a[1] : a[0]; return hi <= lo ? lo : lo + Math.floor(hw.zufall() * (hi - lo)); });
  eb('randomSeed', 'void', 1, 1, function (hw, a) { hw.saat(a[0]); });
  eb('esp_random', 'unsigned long', 0, 0, function (hw) { return Math.floor(hw.zufall() * 4294967296) >>> 0; });
  eb('map', 'long', 5, 5, function (hw, a) { if (a[2] === a[1]) return a[3]; return Math.trunc((a[0] - a[1]) * (a[4] - a[3]) / (a[2] - a[1]) + a[3]); });
  eb('constrain', 'auto', 3, 3, function (hw, a) { return a[0] < a[1] ? a[1] : a[0] > a[2] ? a[2] : a[0]; });
  eb('min', 'auto', 2, 2, function (hw, a) { return a[0] < a[1] ? a[0] : a[1]; });
  eb('max', 'auto', 2, 2, function (hw, a) { return a[0] > a[1] ? a[0] : a[1]; });
  eb('abs', 'auto', 1, 1, function (hw, a) { return a[0] < 0 ? -a[0] : a[0]; });
  eb('fabs', 'double', 1, 1, function (hw, a) { return M.abs(a[0]); });
  eb('sq', 'auto', 1, 1, function (hw, a) { return a[0] * a[0]; });
  eb('sqrt', 'double', 1, 1, function (hw, a) { return M.sqrt(a[0]); });
  eb('pow', 'double', 2, 2, function (hw, a) { return M.pow(a[0], a[1]); });
  eb('exp', 'double', 1, 1, function (hw, a) { return M.exp(a[0]); });
  eb('log', 'double', 1, 1, function (hw, a) { return M.log(a[0]); });
  eb('log10', 'double', 1, 1, function (hw, a) { return M.log(a[0]) / M.LN10; });
  ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'floor', 'ceil'].forEach(function (n) { eb(n, 'double', 1, 1, function (hw, a) { return M[n](a[0]); }); });
  eb('atan2', 'double', 2, 2, function (hw, a) { return M.atan2(a[0], a[1]); });
  eb('round', 'double', 1, 1, function (hw, a) { return a[0] < 0 ? -M.round(-a[0]) : M.round(a[0]); });
  eb('fmod', 'double', 2, 2, function (hw, a) { return a[0] % a[1]; });
  eb('isnan', 'bool', 1, 1, function (hw, a) { return a[0] !== a[0] ? 1 : 0; });
  eb('isinf', 'bool', 1, 1, function (hw, a) { return isFinite(a[0]) || a[0] !== a[0] ? 0 : 1; });
  eb('radians', 'double', 1, 1, function (hw, a) { return a[0] * Math.PI / 180; });
  eb('degrees', 'double', 1, 1, function (hw, a) { return a[0] * 180 / Math.PI; });
  eb('bitRead', 'int', 2, 2, function (hw, a) { return (a[0] >>> a[1]) & 1; });
  eb('bit', 'unsigned long', 1, 1, function (hw, a) { return (1 << a[0]) >>> 0; });
  eb('highByte', 'byte', 1, 1, function (hw, a) { return (a[0] >> 8) & 255; });
  eb('lowByte', 'byte', 1, 1, function (hw, a) { return a[0] & 255; });
  eb('isDigit', 'bool', 1, 1, function (hw, a) { return a[0] >= 48 && a[0] <= 57 ? 1 : 0; });
  eb('isAlpha', 'bool', 1, 1, function (hw, a) { const c = String.fromCharCode(a[0]); return /[A-Za-z]/.test(c) ? 1 : 0; });
  eb('isSpace', 'bool', 1, 1, function (hw, a) { return [32, 9, 10, 13, 11, 12].indexOf(a[0]) >= 0 ? 1 : 0; });
  eb('toupper', 'int', 1, 1, function (hw, a) { return String.fromCharCode(a[0]).toUpperCase().charCodeAt(0); });
  eb('tolower', 'int', 1, 1, function (hw, a) { return String.fromCharCode(a[0]).toLowerCase().charCodeAt(0); });
  // Text-Funktionen aus string.h und stdlib.h: nehmen Text (const char *, String) oder ein char-Feld
  const TEXT_ARG = { strlen: 1, strcmp: 1, strncmp: 1, atoi: 1, atol: 1, atof: 1 };
  function cText(v) {
    if (typeof v === 'string') return v;
    if (v && v.length !== undefined) { let s = ''; for (let k = 0; k < v.length && v[k]; k++) s += String.fromCharCode(v[k] & 255); return s; }
    return String(v);
  }
  function vergleich(x, y) { return x < y ? -1 : x > y ? 1 : 0; }
  eb('strlen', 'unsigned int', 1, 1, function (hw, a) { return cText(a[0]).length; });
  eb('strcmp', 'int', 2, 2, function (hw, a) { return vergleich(cText(a[0]), cText(a[1])); });
  eb('strncmp', 'int', 3, 3, function (hw, a) { const n = Math.max(0, a[2]); return vergleich(cText(a[0]).slice(0, n), cText(a[1]).slice(0, n)); });
  eb('atoi', 'int', 1, 1, function (hw, a) { const m = /^\s*[+-]?\d+/.exec(cText(a[0])); return m ? parseInt(m[0], 10) : 0; });
  eb('atol', 'long', 1, 1, function (hw, a) { const m = /^\s*[+-]?\d+/.exec(cText(a[0])); return m ? parseInt(m[0], 10) : 0; });
  eb('atof', 'double', 1, 1, function (hw, a) { const v = parseFloat(cText(a[0])); return isNaN(v) ? 0 : v; });
  eb('ESP.restart', 'void', 0, 0, function (hw) { throw new LaufFehler('Neustart durch das Programm', 0, 'neustart'); });
  eb('ESP.getFreeHeap', 'unsigned long', 0, 0, function (hw) { return 290000 - (hw.speicher || 0); });
  eb('ESP.getChipModel', 'String', 0, 0, function () { return 'Simulator (Doppelkern)'; });
  eb('ESP.getCpuFreqMHz', 'unsigned long', 0, 0, function () { return 240; });
  eb('esp_deep_sleep_start', 'void', 0, 0, function () { throw new LaufFehler('Tiefschlaf: Das Programm ist angehalten (im Simulator wacht der Chip nicht wieder auf).', 0, 'schlaf'); });
  eb('esp_sleep_enable_timer_wakeup', 'int', 1, 1, function () { return 0; });

  // Methoden der Objekte Serial, WiFi, String, Servo
  const SERIAL = {
    begin: ['void', 1, 4], end: ['void', 0, 0], print: ['size_t', 1, 2], println: ['size_t', 0, 2], printf: ['size_t', 1, 20], write: ['size_t', 1, 2],
    available: ['int', 0, 0], read: ['int', 0, 0], peek: ['int', 0, 0], readString: ['String', 0, 0], readStringUntil: ['String', 1, 1], parseInt: ['long', 0, 0], parseFloat: ['float', 0, 0],
    flush: ['void', 0, 0], setTimeout: ['void', 1, 1], availableForWrite: ['int', 0, 0]
  };
  const WIFI = { begin: ['int', 1, 3], status: ['int', 0, 0], localIP: ['String', 0, 0], RSSI: ['long', 0, 0], disconnect: ['bool', 0, 2], mode: ['bool', 1, 1], macAddress: ['String', 0, 0], SSID: ['String', 0, 1],
    softAP: ['bool', 1, 3], softAPIP: ['String', 0, 0], setHostname: ['bool', 1, 1], isConnected: ['bool', 0, 0], scanNetworks: ['int', 0, 2], setAutoReconnect: ['bool', 1, 1] };
  const STRING = { length: ['unsigned int', 0, 0], toInt: ['long', 0, 0], toFloat: ['float', 0, 0], toDouble: ['double', 0, 0], indexOf: ['int', 1, 2], lastIndexOf: ['int', 1, 2], substring: ['String', 1, 2],
    charAt: ['char', 1, 1], equals: ['bool', 1, 1], equalsIgnoreCase: ['bool', 1, 1], startsWith: ['bool', 1, 2], endsWith: ['bool', 1, 1], trim: ['void', 0, 0], toUpperCase: ['void', 0, 0], toLowerCase: ['void', 0, 0],
    replace: ['void', 2, 2], remove: ['void', 1, 2], concat: ['bool', 1, 1], c_str: ['String', 0, 0], isEmpty: ['bool', 0, 0], compareTo: ['int', 1, 1], setCharAt: ['void', 2, 2], reserve: ['bool', 1, 1] };
  const SERVO = { attach: ['int', 1, 3], write: ['void', 1, 1], writeMicroseconds: ['void', 1, 1], read: ['int', 0, 0], detach: ['void', 0, 0], attached: ['bool', 0, 0], setPeriodHertz: ['void', 1, 1] };
  const STRING_AENDERT = { trim: 1, toUpperCase: 1, toLowerCase: 1, replace: 1, remove: 1, concat: 1, setCharAt: 1 };

  // ---------- Auflösen: Gültigkeitsbereiche, Plätze und Typen ----------
  function uebersetze(quelle) {
    const erg = { ok: false, fehler: [], warnungen: [], programm: null };
    try {
      const z = zerlege(String(quelle).slice(0, 200000));
      erg.warnungen = z.warnungen.slice();
      const libs = {};
      z.includes.forEach(function (inc) {
        const n = inc[0].toLowerCase().replace(/\.h$/, '');
        if (['arduino', 'wifi', 'servo', 'esp32servo', 'wire', 'spi', 'math', 'stdlib', 'stdio', 'string', 'stdint', 'esp32-hal'].indexOf(n) >= 0) libs[n] = 1;
        else erg.warnungen.push({ z: inc[1], text: 'Bibliothek „' + inc[0] + '“ wird im Simulator nicht nachgebildet. Ihre Funktionen fehlen.' });
      });
      const p = new Parser(z.t).programm();
      erg.programm = aufloesen(p, erg.warnungen);
      erg.ok = true;
    } catch (e) {
      if (e instanceof Fehler) erg.fehler.push({ z: e.z, s: e.s, text: e.text });
      else erg.fehler.push({ z: 0, s: 0, text: 'Interner Fehler: ' + (e && e.message ? e.message : e) });
    }
    return erg;
  }
  function aufloesen(p, warnungen) {
    if (!p.funk.setup) throw new Fehler('Es fehlt die Funktion void setup() { … } – sie läuft einmal beim Start.', 1, 1);
    if (!p.funk.loop) throw new Fehler('Es fehlt die Funktion void loop() { … } – sie läuft danach immer wieder.', 1, 1);
    const glob = {}, globListe = [];
    let globPlatz = 0;
    function feldGroesse(d, umf) {
      if (d.liste) { const n = d.groesseAusdr ? konstWert(d.groesseAusdr, umf) : d.liste.length; if (d.liste.length > n) throw new Fehler('Zu viele Werte für das Feld ' + d.name + ' (Größe ' + n + ').', d.z, d.s); return n; }
      if (d.init && d.init.k === 'text') return d.groesseAusdr ? konstWert(d.groesseAusdr, umf) : d.init.v.length + 1;
      return konstWert(d.groesseAusdr, umf);
    }
    function konstWert(a, umf) {
      typisiere(a, umf);
      const v = reinWert(a, umf);
      if (typeof v !== 'number' || !isFinite(v) || v < 1 || v > 100000) throw new Fehler('Feldgröße muss eine feste Zahl von 1 bis 100000 sein.', a.z, 0);
      return Math.floor(v);
    }
    // Konstante Ausdrücke direkt berechnen (für Feldgrößen)
    function reinWert(a, umf) {
      if (a.k === 'zahl') return a.v;
      if (a.k === 'var' && KONST[a.name] !== undefined) return KONST[a.name];
      if (a.k === 'var' && a.ort === 'g' && glob[a.name] && glob[a.name].kon && glob[a.name].konstWert !== undefined) return glob[a.name].konstWert;
      if (a.k === 'bin') { const l = reinWert(a.l, umf), r = reinWert(a.r, umf); return { '+': l + r, '-': l - r, '*': l * r, '/': Math.trunc(l / r), '%': l % r, '<<': l << r, '>>': l >> r }[a.op]; }
      if (a.k === 'un' && a.op === '-') return -reinWert(a.a, umf);
      if (a.k === 'sizeof' || a.k === 'sizeofTyp') return a.groesse;
      throw new Fehler('Feldgröße muss eine feste Zahl sein (Zahl oder const-Variable).', a.z, 0);
    }
    // Umfeld: Kette von Blöcken mit Namen -> {ort, i, typ, feld}
    function Umfeld(oben, funk) { this.oben = oben; this.namen = {}; this.funk = funk; }
    Umfeld.prototype.suche = function (n) { for (let u = this; u; u = u.oben) if (u.namen[n]) return u.namen[n]; return glob[n] || null; };
    // Globale Variablen
    function deklarieren(d, umf, f) {
      const liste = d.k === 'mehr' ? d.liste : [d];
      liste.forEach(function (x) {
        if (x.typ === 'auto') { if (!x.init) throw new Fehler('auto braucht einen Anfangswert.', x.z, x.s); typisiere(x.init, umf); x.typ = x.init.typ === 'auto' ? 'double' : x.init.typ; }
        if (x.init) { typisiere(x.init, umf); if (x.init.typ === 'void') throw new Fehler('Diese Funktion liefert keinen Wert (void).', x.z, x.s); if (ganzesFeld(x.init)) throw new Fehler('Ein ganzes Feld lässt sich nicht zuweisen.', x.z, x.s); }
        if (x.liste) x.liste.forEach(function (a) { typisiere(a, umf); });
        if (x.args) x.args.forEach(function (a) { typisiere(a, umf); });
        if (x.feld) x.n = feldGroesse(x, umf);
        const eintrag = { typ: x.typ, feld: !!x.feld, n: x.n, kon: x.kon, z: x.z };
        if (f) { if (umf.namen[x.name]) throw new Fehler('„' + x.name + '“ ist in diesem Block schon deklariert.', x.z, x.s); eintrag.ort = 'l'; eintrag.i = f.plaetze++; umf.namen[x.name] = eintrag; }
        else {
          if (glob[x.name]) throw new Fehler('Die globale Variable „' + x.name + '“ gibt es schon.', x.z, x.s);
          if (p.funk[x.name]) throw new Fehler('„' + x.name + '“ ist schon der Name einer Funktion.', x.z, x.s);
          eintrag.ort = 'g'; eintrag.i = globPlatz++; glob[x.name] = eintrag; globListe.push(x);
          if (x.kon && x.init && !x.feld) { try { eintrag.konstWert = reinWert(x.init, umf); } catch (e) { /* nicht konstant */ } }
        }
        x.ort = eintrag.ort; x.i = eintrag.i;
        if (x.init && x.init.k === 'text' && x.typ === 'char' && x.feld) { x.typ = 'String'; eintrag.typ = 'String'; eintrag.feld = false; x.feld = false; x.textFeld = true; }
        else if (x.init && x.typ !== 'String' && !OBJEKTE[x.typ] && x.init.typ === 'String') throw new Fehler('Text kann nicht in „' + x.typ + ' ' + x.name + '“ gespeichert werden – Typ String nehmen.', x.z, x.s);
        if (x.feld && x.init && !x.liste) throw new Fehler('Felder werden mit { … } belegt.', x.z, x.s);
      });
    }
    p.glob.forEach(function (d) { deklarieren(d, new Umfeld(null, null), null); });
    // Funktionen
    Object.keys(p.funk).forEach(function (n) {
      if (EINGEBAUT[n]) throw new Fehler('„' + n + '“ ist schon eine eingebaute Funktion.', p.funk[n].z, 1);
    });
    Object.keys(p.funk).forEach(function (n) {
      const f = p.funk[n]; f.plaetze = 0;
      const u = new Umfeld(null, f);
      f.par.forEach(function (q) { if (u.namen[q.name]) throw new Fehler('Parameter „' + q.name + '“ doppelt.', q.z, 0); u.namen[q.name] = { ort: 'l', i: f.plaetze++, typ: q.typ, feld: q.feld, ref: q.ref }; q.i = u.namen[q.name].i; });
      if (n === 'setup' || n === 'loop') { if (f.par.length) throw new Fehler(n + '() hat keine Parameter.', f.z, 1); if (f.typ !== 'void') warnungen.push({ z: f.z, text: n + '() sollte void sein.' }); }
      aufloesenAnw(f.rumpf, u, f, { schleife: 0, sw: 0 });
    });
    function aufloesenAnw(s, umf, f, ctx) {
      switch (s.k) {
        case 'block': { const u = new Umfeld(umf, f); s.st.forEach(function (x) { aufloesenAnw(x, u, f, ctx); }); return; }
        case 'dekl': case 'mehr': deklarieren(s, umf, f); return;
        case 'ausdr': typisiere(s.a, umf); return;
        case 'if': typisiere(s.b, umf); aufloesenAnw(s.dann, new Umfeld(umf, f), f, ctx); if (s.sonst) aufloesenAnw(s.sonst, new Umfeld(umf, f), f, ctx); if (s.b.k === 'zuw' && s.b.op === '=') warnungen.push({ z: s.z, text: 'In der Bedingung steht „=“ (Zuweisung). Gemeint war wohl „==“ (Vergleich).' }); return;
        case 'while': case 'do': typisiere(s.b, umf); aufloesenAnw(s.rumpf, new Umfeld(umf, f), f, { schleife: ctx.schleife + 1, sw: ctx.sw }); return;
        case 'for': { const u = new Umfeld(umf, f); if (s.init) aufloesenAnw(s.init, u, f, ctx); if (s.b) typisiere(s.b, u); if (s.schritt) typisiere(s.schritt, u); aufloesenAnw(s.rumpf, new Umfeld(u, f), f, { schleife: ctx.schleife + 1, sw: ctx.sw }); return; }
        case 'switch': typisiere(s.w, umf); { const u = new Umfeld(umf, f); s.faelle.forEach(function (fa) { if (fa.w) { typisiere(fa.w, umf); fa.wert = reinWert(fa.w, umf); } fa.st.forEach(function (x) { aufloesenAnw(x, u, f, { schleife: ctx.schleife, sw: ctx.sw + 1 }); }); }); } return;
        case 'break': if (!ctx.schleife && !ctx.sw) throw new Fehler('break steht außerhalb einer Schleife oder eines switch.', s.z, 1); return;
        case 'continue': if (!ctx.schleife) throw new Fehler('continue steht außerhalb einer Schleife.', s.z, 1); return;
        case 'return': if (s.a) { typisiere(s.a, umf); if (f.typ === 'void') throw new Fehler(f.name + '() ist void und kann keinen Wert zurückgeben.', s.z, 1); } else if (f.typ !== 'void') warnungen.push({ z: s.z, text: f.name + '() sollte einen Wert zurückgeben.' }); return;
        case 'leer': return;
      }
    }
    function typisiere(a, umf) {
      switch (a.k) {
        case 'zahl': a.typ = a.typ || 'int'; a.rein = true; return;
        case 'text': a.typ = 'String'; a.rein = true; return;
        case 'var': {
          const e = umf.suche(a.name);
          if (e) { a.ort = e.ort; a.i = e.i; a.typ = e.typ; a.feld = e.feld; a.n = e.n; a.kon = e.kon; a.ref = e.ref; a.rein = true; return; }
          if (KONST[a.name] !== undefined) { a.k = 'zahl'; a.v = KONST[a.name]; a.typ = KONST_TYP[a.name] || 'int'; a.rein = true; return; }
          if (a.name === 'Serial' || a.name === 'Serial2' || a.name === 'WiFi' || a.name === 'ESP') { a.k = 'objekt'; a.typ = a.name; a.rein = true; return; }
          if (p.funk[a.name] || EINGEBAUT[a.name]) { a.k = 'funkname'; a.typ = 'funk'; a.rein = true; return; }
          throw new Fehler('„' + a.name + '“ ist nicht deklariert.' + vorschlag(a.name, umf), a.z, a.s);
        }
        case 'bin': {
          typisiere(a.l, umf); typisiere(a.r, umf); a.rein = a.l.rein && a.r.rein;
          const lt = a.l.typ, rt = a.r.typ;
          if (ganzesFeld(a.l) || ganzesFeld(a.r)) throw new Fehler('Mit einem ganzen Feld lässt sich nicht rechnen – ein Element mit [i] nehmen.', a.z, a.s);
          if (['&&', '||', '==', '!=', '<', '>', '<=', '>='].indexOf(a.op) >= 0) { a.typ = 'bool'; a.text = lt === 'String' || rt === 'String'; return; }
          if (lt === 'String' || rt === 'String') { if (a.op !== '+') throw new Fehler('Mit Text geht nur „+“ (Aneinanderhängen).', a.z, a.s); a.typ = 'String'; return; }
          if (!istZahl(lt) || !istZahl(rt)) throw new Fehler('Der Operator „' + a.op + '“ passt nicht zu diesen Werten.', a.z, a.s);
          if (['%', '&', '|', '^', '<<', '>>'].indexOf(a.op) >= 0 && (!istGanz(lt) || !istGanz(rt))) throw new Fehler('„' + a.op + '“ geht nur mit ganzen Zahlen (für Kommazahlen fmod() nehmen).', a.z, a.s);
          a.typ = !istGanz(lt) || !istGanz(rt) ? 'double' : (GROESSE[lt] === 8 || GROESSE[rt] === 8) ? 'long long' : (VORZEICHENLOS[lt] && GROESSE[lt] >= 4) || (VORZEICHENLOS[rt] && GROESSE[rt] >= 4) ? 'unsigned long' : 'int';
          if (a.op === '/' && istGanz(lt) && istGanz(rt) && a.r.k === 'zahl' && a.r.v === 0) throw new Fehler('Division durch 0.', a.z, a.s);
          return;
        }
        case 'un': typisiere(a.a, umf); a.rein = a.a.rein; a.typ = a.op === '!' ? 'bool' : a.a.typ === 'String' ? (function () { throw new Fehler('Diesen Operator gibt es für Text nicht.', a.z, 0); })() : istGanz(a.a.typ) && GROESSE[a.a.typ] < 4 ? 'int' : a.a.typ; return;
        case 'vor': case 'nach': typisiere(a.a, umf); a.rein = false; a.typ = a.a.typ; if (!istZahl(a.typ)) throw new Fehler(a.op + ' geht nur mit Zahlen.', a.z, 0); if (a.a.kon) throw new Fehler('const-Variablen können nicht geändert werden.', a.z, 0); return;
        case 'zuw': {
          typisiere(a.l, umf); typisiere(a.r, umf); a.rein = false; a.typ = a.l.typ;
          if (a.l.kon) throw new Fehler('„' + (a.l.name || 'Wert') + '“ ist const und kann nicht geändert werden.', a.z, a.s);
          if (a.l.feld && a.l.k === 'var') throw new Fehler('Einem ganzen Feld kann nichts zugewiesen werden – einzelne Elemente mit [i].', a.z, a.s);
          if (ganzesFeld(a.r)) throw new Fehler('Ein ganzes Feld lässt sich nicht zuweisen.', a.z, a.s);
          if (a.r.typ === 'void') throw new Fehler('Diese Funktion liefert keinen Wert (void).', a.z, a.s);
          if (a.l.typ !== 'String' && a.r.typ === 'String') throw new Fehler('Text kann nicht in einer Zahl-Variablen gespeichert werden (toInt() benutzen).', a.z, a.s);
          if (a.l.typ === 'String' && a.op !== '=' && a.op !== '+=') throw new Fehler('Mit Text geht nur = und +=.', a.z, a.s);
          if (['%=', '&=', '|=', '^=', '<<=', '>>='].indexOf(a.op) >= 0 && !istGanz(a.l.typ)) throw new Fehler('„' + a.op + '“ geht nur mit ganzen Zahlen.', a.z, a.s);
          if (OBJEKTE[a.l.typ]) throw new Fehler('Objekte lassen sich nicht zuweisen.', a.z, a.s);
          return;
        }
        case 'wahl': typisiere(a.b, umf); typisiere(a.j, umf); typisiere(a.n, umf); a.rein = a.b.rein && a.j.rein && a.n.rein;
          a.typ = a.j.typ === 'String' || a.n.typ === 'String' ? 'String' : (!istGanz(a.j.typ) || !istGanz(a.n.typ)) ? 'double' : a.j.typ; return;
        case 'komma': typisiere(a.l, umf); typisiere(a.r, umf); a.rein = a.l.rein && a.r.rein; a.typ = a.r.typ; return;
        case 'cast': typisiere(a.a, umf); a.rein = a.a.rein; if (a.typ === 'String') { a.k = 'zuText'; if (a.ausArgs && a.ausArgs.length > 1) { typisiere(a.ausArgs[1], umf); a.basis = a.ausArgs[1]; } a.typ = 'String'; return; } if (a.a.typ === 'String') throw new Fehler('Text lässt sich nicht so umwandeln – toInt() oder toFloat() benutzen.', a.z, 0); return;
        case 'sizeofTyp': a.groesse = GROESSE[a.typ] || 4; a.k = 'zahl'; a.v = a.groesse; a.typ = 'size_t'; a.rein = true; return;
        case 'sizeof': typisiere(a.a, umf); a.groesse = (ganzesFeld(a.a) ? a.a.n : 1) * (a.a.typ === 'String' && a.a.k === 'text' ? a.a.v.length + 1 : GROESSE[a.a.typ] || 4); a.k = 'zahl'; a.v = a.groesse; a.typ = 'size_t'; a.rein = true; return;
        case 'index': typisiere(a.feld, umf); typisiere(a.i, umf); a.rein = a.feld.rein && a.i.rein;
          if (a.feld.typ === 'String' && !a.feld.feld) { a.k = 'zeichenAus'; a.typ = 'char'; return; }
          if (!a.feld.feld) throw new Fehler('„' + (a.feld.name || 'Ausdruck') + '“ ist kein Feld.', a.z, a.s);
          if (!istGanz(a.i.typ)) throw new Fehler('Der Index muss eine ganze Zahl sein.', a.z, a.s);
          a.typ = a.feld.typ; a.kon = a.feld.kon; a.n = a.feld.n;
          if (a.i.k === 'zahl' && a.feld.n && (a.i.v < 0 || a.i.v >= a.feld.n)) throw new Fehler('Index ' + a.i.v + ' liegt außerhalb des Felds „' + a.feld.name + '“ (Größe ' + a.feld.n + ', also 0 bis ' + (a.feld.n - 1) + ').', a.z, a.s);
          return;
        case 'ruf': {
          a.args.forEach(function (x) { typisiere(x, umf); }); a.rein = false;
          const f = p.funk[a.name];
          if (f) {
            if (a.args.length !== f.par.length) throw new Fehler(a.name + '() braucht ' + f.par.length + ' Argument' + (f.par.length === 1 ? '' : 'e') + ', bekommt ' + a.args.length + '.', a.z, a.s);
            f.par.forEach(function (q, i) {
              if (a.args[i].typ === 'void') throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() liefert keinen Wert (void).', a.z, a.s);
              if (q.feld && !ganzesFeld(a.args[i])) throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() muss ein Feld sein.', a.z, a.s);
              if (q.ref && !q.feld && ['var', 'index'].indexOf(a.args[i].k) < 0) throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() muss eine Variable sein (Referenz &).', a.z, a.s);
              if (!q.feld && ganzesFeld(a.args[i])) throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() ist ein ganzes Feld, erwartet wird ein einzelner Wert.', a.z, a.s);
              if (q.typ !== 'String' && a.args[i].typ === 'String' && !q.feld) throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() erwartet eine Zahl, bekommt Text.', a.z, a.s);
            });
            a.funk = f; a.typ = f.typ; return;
          }
          const e = EINGEBAUT[a.name];
          if (!e) throw new Fehler('Die Funktion „' + a.name + '“ gibt es nicht.' + vorschlag(a.name, umf, true), a.z, a.s);
          if (a.args.length < e.min || a.args.length > e.max) throw new Fehler(a.name + '() braucht ' + (e.min === e.max ? e.min : e.min + ' bis ' + e.max) + ' Argument' + (e.max === 1 ? '' : 'e') + ', bekommt ' + a.args.length + '.', a.z, a.s);
          a.args.forEach(function (x, i) { if (x.typ === 'void') throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() liefert keinen Wert (void).', a.z, a.s); if (x.typ === 'String' || ganzesFeld(x)) { if (!(a.name === 'attachInterrupt' && i === 1) && !TEXT_ARG[a.name]) throw new Fehler('Argument ' + (i + 1) + ' von ' + a.name + '() muss eine Zahl sein.', a.z, a.s); } });
          if (a.name === 'attachInterrupt') { if (a.args[1].k !== 'funkname' || !p.funk[a.args[1].name]) throw new Fehler('attachInterrupt braucht als zweites Argument den Namen einer eigenen Funktion.', a.z, a.s); a.isr = p.funk[a.args[1].name]; if (a.isr.par.length) throw new Fehler('Die Interrupt-Funktion darf keine Parameter haben.', a.z, a.s); }
          a.eb = e; a.typ = e.typ === 'auto' ? (a.args.some(function (x) { return !istGanz(x.typ); }) ? 'double' : a.args[0] ? a.args[0].typ : 'int') : e.typ;
          return;
        }
        case 'methode': {
          a.args.forEach(function (x) { typisiere(x, umf); }); a.rein = false;
          const o = a.obj;
          if (o.k === 'var' && (o.name === 'Serial' || o.name === 'Serial1' || o.name === 'Serial2' || o.name === 'WiFi' || o.name === 'ESP') && !umf.suche(o.name)) o.k = 'objekt', o.typ = o.name === 'Serial1' ? 'Serial2' : o.name;
          else typisiere(o, umf);
          const tab = o.typ === 'Serial' || o.typ === 'Serial2' ? SERIAL : o.typ === 'WiFi' ? WIFI : o.typ === 'String' ? STRING : o.typ === 'Servo' ? SERVO : o.typ === 'ESP' ? null : null;
          if (o.typ === 'ESP') { const e = EINGEBAUT['ESP.' + a.name]; if (!e) throw new Fehler('ESP.' + a.name + '() wird nicht nachgebildet.', a.z, a.s); a.k = 'ruf'; a.name = 'ESP.' + a.name; a.eb = e; a.typ = e.typ; return; }
          if (!tab) throw new Fehler('„' + (o.name || 'Ausdruck') + '“ hat keine Methoden.', a.z, a.s);
          const m = tab[a.name];
          if (!m) throw new Fehler('„' + a.name + '“ gibt es bei ' + o.typ + ' nicht (oder wird nicht nachgebildet).', a.z, a.s);
          if (a.args.length < m[1] || a.args.length > m[2]) throw new Fehler(o.typ + '.' + a.name + '() braucht ' + (m[1] === m[2] ? m[1] : m[1] + ' bis ' + m[2]) + ' Argumente, bekommt ' + a.args.length + '.', a.z, a.s);
          if (o.typ === 'String' && STRING_AENDERT[a.name] && ['var', 'index'].indexOf(o.k) < 0) throw new Fehler(a.name + '() ändert den Text und braucht eine String-Variable.', a.z, a.s);
          if (o.typ === 'String' && STRING_AENDERT[a.name] && o.kon) throw new Fehler('Der Text ist const und kann nicht geändert werden.', a.z, a.s);
          a.typ = m[0]; a.ziel = o.typ;
          return;
        }
        case 'glied': throw new Fehler('Eigenschaften ohne () werden nicht unterstützt – war „' + a.name + '()“ gemeint?', a.z, a.s);
        case 'funkname': return;
        case 'objekt': return;
        default: throw new Fehler('Unbekannter Ausdruck.', a.z, 0);
      }
    }
    function vorschlag(n, umf, funk) {
      const liste = Object.keys(funk ? EINGEBAUT : glob).concat(Object.keys(p.funk));
      for (let u = umf; u && !funk; u = u.oben) liste.push.apply(liste, Object.keys(u.namen));
      let best = null, d0 = 3;
      liste.forEach(function (x) { const d = abstand(n.toLowerCase(), x.toLowerCase()); if (d < d0) { d0 = d; best = x; } });
      return best ? ' Meintest du „' + best + '“?' : '';
    }
    return { glob: globListe, nGlob: globPlatz, funk: p.funk };
  }
  function abstand(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = []; for (let i = 0; i <= a.length; i++) { d.push([i]); }
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  // ---------- Ausführen ----------
  const BREAK = { b: 1 }, CONTINUE = { c: 1 };
  function Rueckgabe(v) { this.v = v; }
  function lauf(prog, hw) {
    const G = new Array(prog.nGlob);
    let budget = 0, kosten = 0, aktZeile = 0, tiefe = 0;
    const ctx = { hw: hw };
    // Speicher: Feld als Array; Variable als Wert; Referenzen als Zelle {o, i}
    function neuWert(x, frame) {
      if (OBJEKTE[x.typ]) return { typ: x.typ, pin: -1, winkel: 90, args: x.args ? x.args.map(function (a) { return reinWertJetzt(a, frame); }) : [] };
      if (x.feld) {
        const arr = new Array(x.n);
        for (let k = 0; k < x.n; k++) arr[k] = x.typ === 'String' ? '' : 0;
        if (x.liste) x.liste.forEach(function (a, k) { arr[k] = konv(x.typ, a.typ === 'String' && x.typ === 'String' ? reinWertJetzt(a, frame) : reinWertJetzt(a, frame)); });
        return arr;
      }
      return x.typ === 'String' ? '' : 0;
    }
    function reinWertJetzt(a, frame) { const g = wert(a, frame); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
    function zelle(a, frame) {
      if (a.k === 'var') { if (a.ort === 'g') return { o: G, i: a.i }; const c = frame[a.i]; if (a.ref && !a.feld && c && c.o) return c; return { o: frame, i: a.i }; }
      return null;
    }
    function feldVon(a, frame) { if (a.ort === 'g') return G[a.i]; return frame[a.i]; }
    function lies(a, frame) { if (a.ort === 'g') return G[a.i]; const v = frame[a.i]; if (a.ref && !a.feld && v && v.o) return v.o[v.i]; return v; }
    function schreib(a, frame, v) {
      if (a.ort === 'g') { G[a.i] = v; return; }
      const c = frame[a.i]; if (a.ref && !a.feld && c && c.o) { c.o[c.i] = v; return; }
      frame[a.i] = v;
    }
    function textVon(v, typ, basis) {
      if (typeof v === 'string') return v;
      if (basis !== undefined && istGanz(typ)) { const b = basis === 16 ? 16 : basis === 2 ? 2 : basis === 8 ? 8 : 10; return (b === 10 ? v : v < 0 ? v >>> 0 : v).toString(b).toUpperCase(); }
      if (basis !== undefined && !istGanz(typ)) return zahlText(v, typ, basis);
      if (typ === 'bool') return String(v ? 1 : 0);
      return zahlText(v, typ);
    }
    function* ausf(s, frame) {
      aktZeile = s.z;
      if (--budget <= 0) yield { takt: true };
      kosten++;
      switch (s.k) {
        case 'block': for (let k = 0; k < s.st.length; k++) { const r = yield* ausf(s.st[k], frame); if (r) return r; } return;
        case 'ausdr': if (s.a.rein) wertRein(s.a, frame); else yield* wert(s.a, frame); return;
        case 'dekl': yield* dekl(s, frame); return;
        case 'mehr': for (let k = 0; k < s.liste.length; k++) yield* dekl(s.liste[k], frame); return;
        case 'if': { const b = s.b.rein ? wertRein(s.b, frame) : yield* wert(s.b, frame); if (wahr(b)) return yield* ausf(s.dann, frame); if (s.sonst) return yield* ausf(s.sonst, frame); return; }
        case 'while': for (;;) {
          const b = s.b.rein ? wertRein(s.b, frame) : yield* wert(s.b, frame); if (!wahr(b)) return;
          const r = yield* ausf(s.rumpf, frame); if (r === BREAK) return; if (r instanceof Rueckgabe) return r;
          if (--budget <= 0) yield { takt: true };
        }
        case 'do': for (;;) {
          const r = yield* ausf(s.rumpf, frame); if (r === BREAK) return; if (r instanceof Rueckgabe) return r;
          const b = s.b.rein ? wertRein(s.b, frame) : yield* wert(s.b, frame); if (!wahr(b)) return;
          if (--budget <= 0) yield { takt: true };
        }
        case 'for': {
          if (s.init) yield* ausf(s.init, frame);
          for (;;) {
            if (s.b) { const b = s.b.rein ? wertRein(s.b, frame) : yield* wert(s.b, frame); if (!wahr(b)) return; }
            const r = yield* ausf(s.rumpf, frame); if (r === BREAK) return; if (r instanceof Rueckgabe) return r;
            if (s.schritt) { if (s.schritt.rein) wertRein(s.schritt, frame); else yield* wert(s.schritt, frame); }
            if (--budget <= 0) yield { takt: true };
            aktZeile = s.z;
          }
        }
        case 'switch': {
          const w = s.w.rein ? wertRein(s.w, frame) : yield* wert(s.w, frame);
          let k = s.faelle.findIndex ? s.faelle.findIndex(function (f) { return f.w && f.wert === w; }) : -1;
          if (k < 0) for (let j = 0; j < s.faelle.length; j++) if (!s.faelle[j].w) { k = j; break; }
          if (k < 0) return;
          for (; k < s.faelle.length; k++) for (let j = 0; j < s.faelle[k].st.length; j++) { const r = yield* ausf(s.faelle[k].st[j], frame); if (r === BREAK) return; if (r) return r; }
          return;
        }
        case 'break': return BREAK;
        case 'continue': return CONTINUE;
        case 'return': return new Rueckgabe(s.a ? (s.a.rein ? wertRein(s.a, frame) : yield* wert(s.a, frame)) : undefined);
        case 'leer': return;
      }
    }
    function* dekl(x, frame) {
      let v;
      if (x.init && !x.feld && !OBJEKTE[x.typ]) { const w = x.init.rein ? wertRein(x.init, frame) : yield* wert(x.init, frame); v = konv(x.typ, x.typ === 'String' ? textVon(w, x.init.typ) : w); }
      else v = neuWert(x, frame);
      if (x.ort === 'g') G[x.i] = v; else frame[x.i] = v;
    }
    function wahr(v) { return typeof v === 'string' ? true : !!v; }
    // Reine Ausdrücke ohne Generator (schnell)
    function wertRein(a, frame) { const g = wert(a, frame); const r = g.next(); return r.value; }
    function* wert(a, frame) {
      switch (a.k) {
        case 'zahl': return a.v;
        case 'text': return a.v;
        case 'var': return lies(a, frame);
        case 'objekt': return 1;
        case 'funkname': return 0;
        case 'bin': {
          if (a.op === '&&') { const l = yield* wert(a.l, frame); if (!wahr(l)) return 0; return wahr(yield* wert(a.r, frame)) ? 1 : 0; }
          if (a.op === '||') { const l = yield* wert(a.l, frame); if (wahr(l)) return 1; return wahr(yield* wert(a.r, frame)) ? 1 : 0; }
          const l = yield* wert(a.l, frame), r = yield* wert(a.r, frame);
          return rechne(a, l, r);
        }
        case 'un': { const v = yield* wert(a.a, frame); if (a.op === '!') return wahr(v) ? 0 : 1; if (a.op === '-') return konv(a.typ, -v); if (a.op === '~') return konv(a.typ === 'int' ? 'int' : a.typ, ~v); return v; }
        case 'vor': case 'nach': {
          const alt = yield* lesenL(a.a, frame), neu = konv(a.a.typ, alt + (a.op === '++' ? 1 : -1));
          yield* schreibenL(a.a, frame, neu);
          return a.k === 'vor' ? neu : alt;
        }
        case 'zuw': {
          let v = yield* wert(a.r, frame);
          if (a.op !== '=') { const alt = yield* lesenL(a.l, frame); v = rechne({ op: a.op.slice(0, -1), typ: a.l.typ === 'String' ? 'String' : !istGanz(a.l.typ) || !istGanz(a.r.typ) ? 'double' : a.l.typ, l: a.l, r: a.r, z: a.z }, alt, v); }
          v = konv(a.l.typ, a.l.typ === 'String' ? textVon(v, a.r.typ) : v);
          yield* schreibenL(a.l, frame, v);
          return v;
        }
        case 'wahl': { const b = yield* wert(a.b, frame); const v = wahr(b) ? yield* wert(a.j, frame) : yield* wert(a.n, frame); return a.typ === 'String' ? textVon(v, wahr(b) ? a.j.typ : a.n.typ) : v; }
        case 'komma': yield* wert(a.l, frame); return yield* wert(a.r, frame);
        case 'cast': return konv(a.typ, yield* wert(a.a, frame));
        case 'zuText': { const v = yield* wert(a.a, frame); const b = a.basis ? yield* wert(a.basis, frame) : undefined; return textVon(v, a.a.typ, b); }
        case 'index': {
          const f = feldVon(a.feld, frame), i = yield* wert(a.i, frame);
          if (i < 0 || i >= f.length) throw new LaufFehler('Index ' + i + ' liegt außerhalb des Felds „' + a.feld.name + '“ (Größe ' + f.length + '). Auf einem echten Chip liest das irgendeinen Speicher oder stürzt ab.', a.z);
          return f[i];
        }
        case 'zeichenAus': { const t = yield* wert(a.feld, frame), i = yield* wert(a.i, frame); return i >= 0 && i < t.length ? t.charCodeAt(i) & 255 : 0; }
        case 'ruf': return yield* ruf(a, frame);
        case 'methode': return yield* methode(a, frame);
      }
      throw new LaufFehler('Interner Fehler: ' + a.k, a.z);
    }
    function* lesenL(a, frame) { if (a.k === 'var') return lies(a, frame); const f = feldVon(a.feld, frame), i = yield* wert(a.i, frame); if (i < 0 || i >= f.length) throw new LaufFehler('Index ' + i + ' liegt außerhalb des Felds „' + a.feld.name + '“ (Größe ' + f.length + ').', a.z); return f[i]; }
    function* schreibenL(a, frame, v) {
      if (a.k === 'var') { schreib(a, frame, v); return; }
      const f = feldVon(a.feld, frame), i = yield* wert(a.i, frame);
      if (i < 0 || i >= f.length) throw new LaufFehler('Index ' + i + ' liegt außerhalb des Felds „' + a.feld.name + '“ (Größe ' + f.length + '). Auf einem echten Chip überschreibt das anderen Speicher.', a.z);
      f[i] = v;
    }
    function rechne(a, l, r) {
      const op = a.op;
      if (a.typ === 'String') return textVon(l, a.l.typ) + textVon(r, a.r.typ);
      if (a.text) {
        const ls = textVon(l, a.l.typ), rs = textVon(r, a.r.typ);
        switch (op) { case '==': return ls === rs ? 1 : 0; case '!=': return ls !== rs ? 1 : 0; case '<': return ls < rs ? 1 : 0; case '>': return ls > rs ? 1 : 0; case '<=': return ls <= rs ? 1 : 0; case '>=': return ls >= rs ? 1 : 0; }
      }
      const ganz = istGanz(a.l.typ) && istGanz(a.r.typ), t = a.typ === 'bool' ? (ganz ? 'int' : 'double') : a.typ;
      switch (op) {
        case '+': return konv(t, l + r);
        case '-': return konv(t, l - r);
        case '*': return ganz && GROESSE[t] === 4 ? konv(t, VORZEICHENLOS[t] ? Math.imul(l, r) >>> 0 : Math.imul(l, r)) : konv(t, l * r);
        case '/': if (ganz) { if (r === 0) throw new LaufFehler('Guru Meditation Error: Core 1 panic\'ed (IntegerDivideByZero). Division durch 0 bei ganzen Zahlen lässt den Chip abstürzen.', a.z, 'absturz'); return konv(t, Math.trunc(l / r)); } return konv(t, l / r);
        case '%': if (r === 0) throw new LaufFehler('Guru Meditation Error: Core 1 panic\'ed (IntegerDivideByZero). Rest bei Division durch 0.', a.z, 'absturz'); return konv(t, l % r);
        case '&': return konv(t, l & r); case '|': return konv(t, l | r); case '^': return konv(t, l ^ r);
        case '<<': return konv(t, l << (r & 31)); case '>>': return konv(t, VORZEICHENLOS[a.l.typ] ? l >>> (r & 31) : l >> (r & 31));
        case '==': return l === r ? 1 : 0; case '!=': return l !== r ? 1 : 0;
        case '<': return l < r ? 1 : 0; case '>': return l > r ? 1 : 0; case '<=': return l <= r ? 1 : 0; case '>=': return l >= r ? 1 : 0;
      }
      throw new LaufFehler('Unbekannter Operator ' + op, a.z);
    }
    function* ruf(a, frame) {
      const args = [];
      if (a.funk) {
        const f = a.funk, neu = new Array(f.plaetze);
        for (let k = 0; k < f.par.length; k++) {
          const q = f.par[k], x = a.args[k];
          if (q.feld) neu[q.i] = feldVon(x, frame);
          else if (q.ref) { if (x.k === 'var') neu[q.i] = zelle(x, frame); else { const fe = feldVon(x.feld, frame), ii = yield* wert(x.i, frame); if (ii < 0 || ii >= fe.length) throw new LaufFehler('Index außerhalb des Felds.', x.z); neu[q.i] = { o: fe, i: ii }; } }
          else { const v = yield* wert(x, frame); neu[q.i] = konv(q.typ, q.typ === 'String' ? textVon(v, x.typ) : v); }
        }
        if (++tiefe > 200) { tiefe = 0; throw new LaufFehler('Stack overflow: ' + f.name + '() ruft sich zu oft selbst auf (Rekursion ohne Ende?). Der Chip würde abstürzen.', a.z, 'absturz'); }
        const r = yield* ausf(f.rumpf, neu);
        tiefe--;
        aktZeile = a.z;
        if (r instanceof Rueckgabe) return f.typ === 'void' ? undefined : konv(f.typ, f.typ === 'String' ? textVon(r.v, 'String') : r.v);
        return f.typ === 'String' ? '' : 0;
      }
      for (let k = 0; k < a.args.length; k++) args.push(a.isr && k === 1 ? a.isr : yield* wert(a.args[k], frame));
      const e = a.eb;
      aktZeile = a.z;
      if (e.gen) return yield* e.f(hw, args, a.args.map(function (x) { return x.typ; }), ctx);
      const v = e.f(hw, args, a.args.map(function (x) { return x.typ; }), ctx);
      return v === undefined ? undefined : e.typ === 'auto' ? v : konv(e.typ, v);
    }
    function* methode(a, frame) {
      const args = [];
      for (let k = 0; k < a.args.length; k++) args.push(yield* wert(a.args[k], frame));
      const typen = a.args.map(function (x) { return x.typ; });
      aktZeile = a.z;
      if (a.ziel === 'Serial' || a.ziel === 'Serial2') return yield* serial(a, args, typen);
      if (a.ziel === 'WiFi') return hw.wifi(a.name, args);
      if (a.ziel === 'Servo') {
        const o = a.obj.k === 'var' ? lies(a.obj, frame) : yield* wert(a.obj, frame);
        return hw.servo(o, a.name, args);
      }
      // String
      const t = yield* wert(a.obj, frame), s0 = typeof t === 'string' ? t : String(t);
      let neu = null, r;
      switch (a.name) {
        case 'length': r = s0.length; break;
        case 'toInt': { const m = /^\s*[+-]?\d+/.exec(s0); r = m ? konv('long', parseInt(m[0], 10)) : 0; break; }
        case 'toFloat': case 'toDouble': { const m = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s0); r = m ? parseFloat(m[0]) : 0; break; }
        case 'indexOf': r = s0.indexOf(typen[0] === 'String' ? args[0] : String.fromCharCode(args[0]), args.length > 1 ? args[1] : 0); break;
        case 'lastIndexOf': r = s0.lastIndexOf(typen[0] === 'String' ? args[0] : String.fromCharCode(args[0]), args.length > 1 ? args[1] : Infinity); break;
        case 'substring': { const v = Math.max(0, args[0]), b = args.length > 1 ? Math.max(0, args[1]) : s0.length; r = v > b ? s0.substring(b, v) : s0.substring(v, b); break; }
        case 'charAt': r = args[0] >= 0 && args[0] < s0.length ? s0.charCodeAt(args[0]) & 255 : 0; break;
        case 'equals': r = s0 === textVon(args[0], typen[0]) ? 1 : 0; break;
        case 'equalsIgnoreCase': r = s0.toLowerCase() === textVon(args[0], typen[0]).toLowerCase() ? 1 : 0; break;
        case 'startsWith': r = s0.indexOf(textVon(args[0], typen[0]), args.length > 1 ? args[1] : 0) === (args.length > 1 ? args[1] : 0) ? 1 : 0; break;
        case 'endsWith': { const e = textVon(args[0], typen[0]); r = s0.length >= e.length && s0.slice(s0.length - e.length) === e ? 1 : 0; break; }
        case 'compareTo': { const o = textVon(args[0], typen[0]); r = s0 < o ? -1 : s0 > o ? 1 : 0; break; }
        case 'isEmpty': r = s0.length ? 0 : 1; break;
        case 'c_str': r = s0; break;
        case 'reserve': r = 1; break;
        case 'trim': neu = s0.trim(); break;
        case 'toUpperCase': neu = s0.toUpperCase(); break;
        case 'toLowerCase': neu = s0.toLowerCase(); break;
        case 'replace': { const von = typen[0] === 'String' ? args[0] : String.fromCharCode(args[0]), zu = typen[1] === 'String' ? args[1] : String.fromCharCode(args[1]); neu = von ? s0.split(von).join(zu) : s0; break; }
        case 'remove': neu = s0.slice(0, args[0]) + (args.length > 1 ? s0.slice(args[0] + args[1]) : ''); break;
        case 'concat': neu = s0 + textVon(args[0], typen[0]); r = 1; break;
        case 'setCharAt': neu = args[0] >= 0 && args[0] < s0.length ? s0.slice(0, args[0]) + String.fromCharCode(args[1] & 255) + s0.slice(args[0] + 1) : s0; break;
      }
      if (neu !== null) yield* schreibenL(a.obj, frame, neu);
      return r;
    }
    function* serial(a, args, typen) {
      const kanal = a.ziel === 'Serial2' ? 2 : 0;
      switch (a.name) {
        case 'begin': hw.serialBegin(kanal, args[0]); return;
        case 'end': return;
        case 'print': case 'println': {
          let t = args.length ? textVon(args[0], typen[0], args.length > 1 ? args[1] : undefined) : '';
          if (args.length > 1 && typen[0] !== 'String' && !istGanz(typen[0])) t = zahlText(args[0], typen[0], args[1]);
          if (a.name === 'println') t += '\r\n';
          return hw.serialSchreib(kanal, t);
        }
        case 'write': return hw.serialSchreib(kanal, typen[0] === 'String' ? args[0] : String.fromCharCode(args[0] & 255));
        case 'printf': return hw.serialSchreib(kanal, printf(args, typen, a.z));
        case 'available': return hw.serialVerfuegbar(kanal);
        case 'availableForWrite': return 128;
        case 'read': return hw.serialLies(kanal);
        case 'peek': return hw.serialPeek(kanal);
        case 'readString': { let s = ''; for (;;) { const c = hw.serialLies(kanal); if (c < 0) break; s += String.fromCharCode(c); } return s; }
        case 'readStringUntil': { let s = ''; for (;;) { const c = hw.serialLies(kanal); if (c < 0 || c === (args[0] & 255)) break; s += String.fromCharCode(c); } return s; }
        case 'parseInt': { let s = ''; for (;;) { const c = hw.serialPeek(kanal); if (c < 0) break; const ch = String.fromCharCode(c); if (/[0-9]/.test(ch) || (ch === '-' && !s)) { s += ch; hw.serialLies(kanal); } else if (s) break; else hw.serialLies(kanal); } return s && s !== '-' ? parseInt(s, 10) : 0; }
        case 'parseFloat': { let s = ''; for (;;) { const c = hw.serialPeek(kanal); if (c < 0) break; const ch = String.fromCharCode(c); if (/[0-9.]/.test(ch) || (ch === '-' && !s)) { s += ch; hw.serialLies(kanal); } else if (s) break; else hw.serialLies(kanal); } return s ? parseFloat(s) || 0 : 0; }
        case 'flush': case 'setTimeout': return;
      }
    }
    function printf(args, typen, z) {
      const f = String(args[0]); let k = 1, aus = '';
      for (let i = 0; i < f.length; i++) {
        if (f[i] !== '%') { aus += f[i]; continue; }
        const m = /^%([-+ 0#]*)(\d*)(?:\.(\d+))?(hh|h|ll|l|z)?([diuxXfFeEgcs%])/.exec(f.slice(i));
        if (!m) { aus += '%'; continue; }
        i += m[0].length - 1;
        if (m[5] === '%') { aus += '%'; continue; }
        if (k >= args.length) throw new LaufFehler('printf: zu wenige Werte für die Platzhalter.', z);
        const v = args[k], ty = typen[k]; k++;
        let s;
        switch (m[5]) {
          case 'd': case 'i': if (ty === 'String') throw new LaufFehler('printf: %d bekommt Text – für Text %s nehmen.', z); s = String(Math.trunc(v)); break;
          case 'u': s = String(Math.trunc(v) >>> 0); break;
          case 'x': s = (Math.trunc(v) >>> 0).toString(16); break;
          case 'X': s = (Math.trunc(v) >>> 0).toString(16).toUpperCase(); break;
          case 'f': case 'F': s = typeof v === 'number' ? v.toFixed(m[3] !== undefined ? +m[3] : 6) : '0'; if (istGanz(ty)) throw new LaufFehler('printf: %f bekommt eine ganze Zahl – (float) davorsetzen oder %d nehmen.', z); break;
          case 'e': case 'E': s = v.toExponential(m[3] !== undefined ? +m[3] : 6); break;
          case 'g': s = String(+v.toPrecision(m[3] !== undefined ? Math.max(1, +m[3]) : 6)); break;
          case 'c': s = String.fromCharCode(v & 255); break;
          case 's': s = typeof v === 'string' ? v : String(v); break;
        }
        if (m[3] !== undefined && m[5] === 's') s = s.slice(0, +m[3]);
        if (m[1].indexOf('+') >= 0 && /[dif]/.test(m[5]) && v >= 0) s = '+' + s;
        const w = +m[2] || 0;
        while (s.length < w) s = m[1].indexOf('-') >= 0 ? s + ' ' : m[1].indexOf('0') >= 0 && m[5] !== 's' ? (s[0] === '-' ? '-0' + s.slice(1) : '0' + s) : ' ' + s;
        aus += s;
      }
      return aus;
    }
    // Hauptablauf: globale Variablen, setup(), dann immer wieder loop()
    function* haupt() {
      const frame0 = [];
      for (let k = 0; k < prog.glob.length; k++) yield* dekl(prog.glob[k], frame0);
      yield* ausf(prog.funk.setup.rumpf, new Array(prog.funk.setup.plaetze));
      for (;;) {
        yield* ausf(prog.funk.loop.rumpf, new Array(prog.funk.loop.plaetze));
        if (--budget <= 0) yield { takt: true };
      }
    }
    const gen = haupt();
    // Interrupt-Funktionen sofort ausführen (auch während delay im Hauptprogramm)
    function isrLaufen(n) {
      while (isrWarteschlange.length) {
        const f = isrWarteschlange.shift(), g = ausf(f.rumpf, new Array(f.plaetze)), zeile0 = aktZeile;
        let r = g.next(), k = 0;
        while (!r.done) {
          if (r.value && r.value.warte !== undefined) hw.warnung('delay() in einer Interrupt-Funktion: Auf dem Chip ist das verboten (Absturz durch den Watchdog). Hier wird es übersprungen.', aktZeile);
          if (++k > 20000) throw new LaufFehler('Die Interrupt-Funktion ' + f.name + '() hört nicht auf. Interrupts müssen sehr kurz sein, sonst löst der Watchdog einen Neustart aus.', f.z, 'absturz');
          budget = 1e9; r = g.next();
        }
        budget = n; aktZeile = zeile0;
      }
    }
    let wartenBis = 0, fertig = null, isrWarteschlange = [];
    const laeufer = {
      // budget: höchstens so viele Schritte; liefert { zustand: 'warte'|'takt'|'fehler', bis, fehler }
      schritt: function (n) {
        if (fertig) return fertig;
        budget = n; kosten = 0;
        try {
          isrLaufen(n);
          const r = gen.next();
          if (r.done) { fertig = { zustand: 'ende' }; return fertig; }
          const v = r.value;
          if (v && v.warte !== undefined) return { zustand: 'warte', dauer: v.warte, kosten: kosten, zeile: aktZeile };
          return { zustand: 'takt', kosten: kosten, zeile: aktZeile };
        } catch (e) {
          if (e instanceof LaufFehler) { fertig = { zustand: 'fehler', fehler: { text: e.text, z: e.z || aktZeile, art: e.art }, kosten: kosten }; return fertig; }
          fertig = { zustand: 'fehler', fehler: { text: 'Interner Fehler im Simulator: ' + (e && e.message ? e.message : e), z: aktZeile, art: 'intern' } };
          return fertig;
        }
      },
      interrupt: function (f) { if (isrWarteschlange.length < 32) isrWarteschlange.push(f); },
      isr: function () {
        if (fertig) return fertig;
        try { isrLaufen(1e9); return null; }
        catch (e) { fertig = { zustand: 'fehler', fehler: e instanceof LaufFehler ? { text: e.text, z: e.z || aktZeile, art: e.art } : { text: 'Interner Fehler: ' + (e && e.message ? e.message : e), z: aktZeile, art: 'intern' } }; return fertig; }
      },
      zeile: function () { return aktZeile; },
      global: G
    };
    return laeufer;
  }

  global.MCSprache = { uebersetze: uebersetze, lauf: lauf, konv: konv, LaufFehler: LaufFehler, EINGEBAUT: EINGEBAUT };
})(typeof window !== 'undefined' ? window : this);
