#!/usr/bin/env node
/*
 * Seite bauen
 * ===========
 * Aufruf im Hauptordner: node werkzeuge/bauen.js
 *
 * Kopiert die Quellen nach _site/ und erzeugt dort alles, was mehrere Seiten gemeinsam betrifft:
 *   – Liste der Startseite (index.html), Projektmappe, fragen.json   aus daten/seiten/**\/*.json
 *   – SEO-Blöcke, „Passt dazu“, Suchindex, Aufgabenblätter-Liste      (die bisherigen Werkzeuge)
 *   – Daten und Inhaltsverzeichnis des Wissensgraphen                  (wissensgraph.html)
 *   – Offline-Liste, STAND und große Seiten (nur auf Wunsch) in sw.js aus allen Dateien
 * Im Repository stehen diese gebauten Inhalte nie. Deshalb ändern Pull Requests für neue Seiten
 * keine gemeinsamen Dateien und können sich nicht gegenseitig in die Quere kommen.
 *
 * Neue Seite: HTML-Datei anlegen und daten/seiten/<ordner>/<name>.json dazu (siehe MITMACHEN.md).
 * Angesehen und geprüft wird immer _site/ (z. B. python3 -m http.server -d _site).
 * Fehler in den Daten brechen den Bau ab.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const QUELLE = path.resolve(__dirname, '..');
const ZIEL = path.join(QUELLE, '_site');
const AUSLASSEN = ['.git', '.github', 'node_modules', '_site'];
const fehler = [];
const melde = function (t) { fehler.push(t); };

// ---------- 1. Kopieren ----------
fs.rmSync(ZIEL, { recursive: true, force: true });
(function kopiere(von, nach) {
  fs.mkdirSync(nach, { recursive: true });
  fs.readdirSync(von, { withFileTypes: true }).forEach(function (e) {
    if (AUSLASSEN.indexOf(e.name) >= 0) return;
    const a = path.join(von, e.name), b = path.join(nach, e.name);
    if (e.isDirectory()) kopiere(a, b); else if (e.isFile()) fs.copyFileSync(a, b);
  });
})(QUELLE, ZIEL);

// ---------- 1b. Versionsnummer 1.<Jahr>.<PR-Nummer> ----------
// Im Pull Request (GitHub-Prüfung) dessen Nummer, sonst der zuletzt auf main gemergte Pull Request.
// Steht im Fuß jeder Seite (assets/basis.js, const VERSION). Ohne Git bleibt sie 'quelle' und wird nicht angezeigt.
const VERSION = (function () {
  const pr = /^refs\/pull\/(\d+)\//.exec(process.env.GITHUB_REF || '');
  if (pr) return '1.' + new Date().getFullYear() + '.' + pr[1];
  let log = '';
  try { log = execFileSync('git', ['log', '--first-parent', '-50', '--format=%s|%cI'], { cwd: QUELLE, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { return 'quelle'; }
  const zeilen = log.split('\n');
  for (let i = 0; i < zeilen.length; i++) {
    const m = /^Merge pull request #(\d+)\b|\(#(\d+)\)\s*\|/.exec(zeilen[i]), j = /\|(\d{4})-/.exec(zeilen[i]);
    if (m && j) return '1.' + j[1] + '.' + (m[1] || m[2]);
  }
  return 'quelle';
})();
(function () {
  const datei = path.join(ZIEL, 'assets', 'basis.js');
  const s = fs.readFileSync(datei, 'utf8');
  if (s.indexOf("const VERSION = 'quelle';") < 0) { console.error("assets/basis.js: „const VERSION = 'quelle';“ fehlt"); process.exit(1); }
  fs.writeFileSync(datei, s.replace("const VERSION = 'quelle';", "const VERSION = '" + VERSION + "';"));
})();

// ---------- 2. Daten je Seite einlesen und prüfen ----------
const DATEN = path.join(QUELLE, 'daten', 'seiten');
const seiten = [];
(function lauf(o) {
  if (!fs.existsSync(o)) return;
  fs.readdirSync(o, { withFileTypes: true }).forEach(function (e) {
    const p = path.join(o, e.name);
    if (e.isDirectory()) return lauf(p);
    if (!e.name.endsWith('.json')) return;
    const pfad = path.relative(DATEN, p).split(path.sep).join('/').replace(/\.json$/, '.html');
    let d; try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (x) { melde('daten/seiten/' + pfad.replace(/\.html$/, '.json') + ': kein gültiges JSON (' + x.message + ')'); return; }
    d.pfad = pfad; seiten.push(d);
  });
})(DATEN);

const start = fs.readFileSync(path.join(QUELLE, 'index.html'), 'utf8');
// erlaubte Bereiche: Schlüssel von BEREICHE in index.html
const BEREICHE = (function () { const m = /const BEREICHE = \{([^}]*)\}/.exec(start), r = []; let k; const re = /'([^']+)'\s*:/g; if (m) while ((k = re.exec(m[1]))) r.push(k[1]); return r; })();
const text = function (v) { return typeof v === 'string' && v.trim().length > 0; };
seiten.forEach(function (d) {
  const wo = 'daten/seiten/' + d.pfad.replace(/\.html$/, '.json');
  if (!fs.existsSync(path.join(QUELLE, d.pfad))) melde(wo + ': Seite ' + d.pfad + ' gibt es nicht');
  ['titel', 'bereich', 'text', 'tex'].forEach(function (k) { if (!text(d[k])) melde(wo + ': „' + k + '“ fehlt'); });
  if (!Array.isArray(d.themen) || !d.themen.length) melde(wo + ': „themen“ fehlt');
  if (d.bereich && BEREICHE.length && BEREICHE.indexOf(d.bereich) < 0) melde(wo + ': unbekannter Bereich „' + d.bereich + '“ (erlaubt: ' + BEREICHE.join(', ') + ')');
  (d.auchIn || []).forEach(function (b) { if (BEREICHE.indexOf(b) < 0) melde(wo + ': unbekannter Bereich in auchIn „' + b + '“'); });
  if (d.nr !== undefined && typeof d.nr !== 'number') melde(wo + ': „nr“ muss eine Zahl sein');
  (d.verwandt || []).forEach(function (z) { if (!fs.existsSync(path.join(QUELLE, z))) melde(wo + ': verwandt mit unbekannter Seite ' + z); });
  if (d.offline !== undefined && d.offline !== 'auf-wunsch') melde(wo + ': „offline“ kennt nur den Wert „auf-wunsch“');
  if (d.projektmappe && (!text(d.projektmappe.name) || !/^#[0-9A-Fa-f]{6}$/.test(d.projektmappe.farbe || ''))) melde(wo + ': „projektmappe“ braucht name und farbe (#RRGGBB)');
  (d.fragen || []).forEach(function (q, i) {
    if (!Array.isArray(q) || q.length !== 4 || !text(q[0]) || !text(q[1]) || !Array.isArray(q[2]) || q[2].length < 2 || !q[2].every(text) || !text(q[3])) melde(wo + ': Frage ' + (i + 1) + ' hat nicht die Form [Frage, richtig, [falsch, falsch, …], Erklärung]');
    else if (q[2].indexOf(q[1]) >= 0) melde(wo + ': Frage ' + (i + 1) + ': richtige Antwort steht auch bei den falschen');
  });
});
if (fehler.length) { console.error('Fehler in den Daten:\n  ' + fehler.join('\n  ')); process.exit(1); }

const sortiert = function (liste, nr) { return liste.slice().sort(function (a, b) { const x = nr(a) === undefined ? 1e12 : nr(a), y = nr(b) === undefined ? 1e12 : nr(b); return x - y || a.titel.localeCompare(b.titel, 'de'); }); };
// Text als JavaScript-Literal in einfachen Anführungszeichen (wie bisher in index.html)
const lit = function (t) { return "'" + String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"; };

// ---------- 3. Startseite ----------
const eintraege = sortiert(seiten, function (d) { return d.nr; });
let idx = fs.readFileSync(path.join(ZIEL, 'index.html'), 'utf8');
const ia = idx.indexOf('const eintraege = ['), ib = idx.indexOf('\n    ];', ia);
if (ia < 0 || ib < 0) { console.error('index.html: „const eintraege = [ … ];“ nicht gefunden'); process.exit(1); }
const liste = eintraege.map(function (d) {
  const z = ['        titel: ' + lit(d.titel)];
  if (d.gruppe) z.push('        gruppe: ' + lit(d.gruppe));
  z.push('        pfad: ' + lit(d.pfad), '        bereich: ' + lit(d.bereich));
  if (d.auchIn && d.auchIn.length) z.push('        auchIn: [' + d.auchIn.map(lit).join(', ') + ']');
  z.push('        themen: [' + d.themen.map(lit).join(', ') + ']', '        text: ' + lit(d.text), '        tex: ' + lit(d.tex));
  if (d.status === 'beta') z.push('        status: ' + lit('beta'));
  return '      {\n' + z.join(',\n') + '\n      }';
}).join(',\n');
idx = idx.slice(0, ia) + 'const eintraege = [\n' + liste + idx.slice(ib);
fs.writeFileSync(path.join(ZIEL, 'index.html'), idx);

// ---------- 3b. Pfadleiste und Kapitel auf jeder Seite ----------
// Bereich, Unterthema und Nachbarn im Unterthema als Attribute an #seitenkopf; basis.js baut daraus
// die Pfadleiste über dem Titel und „Zurück / Weiter“ am Ende der Seite.
const attr = function (t) { return String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
eintraege.forEach(function (d) {
  const datei = path.join(ZIEL, d.pfad);
  if (!fs.existsSync(datei)) return;
  let h = fs.readFileSync(datei, 'utf8');
  const m = /<div id="seitenkopf"([^>]*)>/.exec(h);
  if (!m || /data-bereich=/.test(m[1])) return;
  const kapitel = eintraege.filter(function (x) { return x.bereich === d.bereich && (x.gruppe || '') === (d.gruppe || ''); });
  const i = kapitel.indexOf(d), vor = kapitel[i - 1], nach = kapitel[i + 1];
  let z = ' data-bereich="' + attr(d.bereich) + '"';
  if (d.gruppe) z += ' data-gruppe="' + attr(d.gruppe) + '"';
  if (vor) z += ' data-vor-pfad="' + attr(vor.pfad) + '" data-vor-titel="' + attr(vor.titel) + '"';
  if (nach) z += ' data-nach-pfad="' + attr(nach.pfad) + '" data-nach-titel="' + attr(nach.titel) + '"';
  h = h.slice(0, m.index) + '<div id="seitenkopf"' + m[1] + z + '>' + h.slice(m.index + m[0].length);
  fs.writeFileSync(datei, h);
});

// ---------- 3c. Fachseiten (Themenfelder) ----------
// Je Themenfeld aus FELDER in index.html eine eigene Seite fach/<name>.html: Bereiche mit Unterthemen und allen
// Seiten als echte Links (ohne JavaScript lesbar, für Suchmaschinen sichtbar). Kopf und Pfadleiste baut basis.js.
const literal = function (name, auf, zu) {
  const i = start.indexOf('const ' + name + ' = ' + auf); if (i < 0) return null;
  let tiefe = 0, j = start.indexOf(auf, i);
  for (let k = j; k < start.length; k++) { const c = start[k]; if (c === "'") { k = start.indexOf("'", k + 1); while (start[k - 1] === '\\') k = start.indexOf("'", k + 1); continue; } if (c === auf) tiefe++; if (c === zu && --tiefe === 0) return Function('"use strict"; return ' + start.slice(j, k + 1))(); }
  return null;
};
const FELDER = literal('FELDER', '[', ']') || [], INFO = literal('INFO', '{', '}') || {};
const FARBEN = literal('BEREICHE', '{', '}') || {};
const feldName = function (n) { return n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
const feldVon = {};
FELDER.forEach(function (f) { f[2].forEach(function (b) { feldVon[b] = f; }); });
(function () {
  const h = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  const imBereich = function (e, b) { return e.bereich === b || (e.auchIn || []).indexOf(b) >= 0; };
  fs.mkdirSync(path.join(ZIEL, 'fach'), { recursive: true });
  FELDER.forEach(function (f) {
    const bereiche = f[2].filter(function (b) { return eintraege.some(function (e) { return imBereich(e, b); }); });
    if (!bereiche.length) return;
    const alle = eintraege.filter(function (e) { return bereiche.some(function (b) { return imBereich(e, b); }); });
    const titel = f[0];
    const text = titel + ': ' + bereiche.join(', ') + ' – ' + f[1] + '. ' + alle.length + ' Seiten, nach Bereichen und Kapiteln geordnet.';
    let o = '';
    o += '<section class="held fach-held" style="--farbe:' + f[3] + '">\n      <h1>' + h(titel) + '</h1>\n      <p>' + h(f[1]) + '. ' + alle.length + ' Seiten' + (bereiche.length > 1 ? ' in ' + bereiche.length + ' Bereichen' : '') + '.</p>\n';
    if (bereiche.length > 1) o += '      <nav class="fach-sprung" aria-label="Bereiche in ' + h(titel) + '">' + bereiche.map(function (b) { const n = eintraege.filter(function (e) { return imBereich(e, b); }).length; return '<a href="#' + feldName(b) + '" style="--farbe:' + (FARBEN[b] || f[3]) + '">' + h(b) + ' <span>' + n + '</span></a>'; }).join('') + '</nav>\n';
    o += '    </section>\n';
    bereiche.forEach(function (b) {
      const liste = eintraege.filter(function (e) { return imBereich(e, b); });
      const gruppen = [];
      liste.forEach(function (e) { const g = e.bereich === b ? (e.gruppe || 'Weitere') : 'Aus anderen Bereichen'; let x = gruppen.filter(function (q) { return q[0] === g; })[0]; if (!x) gruppen.push(x = [g, []]); x[1].push(e); });
      gruppen.sort(function (x, y) { return (x[0] === 'Aus anderen Bereichen') - (y[0] === 'Aus anderen Bereichen') || (x[0] === 'Weitere') - (y[0] === 'Weitere') || (y[0] === 'Grundlagen') - (x[0] === 'Grundlagen'); });
      o += '    <section class="tafel abstand fach-bereich" id="' + feldName(b) + '" style="--farbe:' + (FARBEN[b] || f[3]) + '" aria-labelledby="h-' + feldName(b) + '">\n';
      o += '      <div class="fach-kopf"><h2 id="h-' + feldName(b) + '">' + h(b) + '</h2><span>' + liste.length + (liste.length === 1 ? ' Seite' : ' Seiten') + '</span></div>\n';
      if (INFO[b]) o += '      <p class="hilfe">' + h(INFO[b]) + '</p>\n';
      gruppen.forEach(function (g) {
        if (gruppen.length > 1) o += '      <h3 class="fach-gruppe">' + h(g[0]) + '</h3>\n';
        o += '      <ul class="fach-liste">\n' + g[1].map(function (e) { return '        <li><a href="../' + h(e.pfad) + '"><b>' + h(e.titel) + '</b><span>' + h(e.text) + '</span></a></li>'; }).join('\n') + '\n      </ul>\n';
      });
      o += '      <p class="fach-mehr"><a href="../index.html#bereich=' + encodeURIComponent(b) + '">' + h(b) + ' als Karten mit Formeln zeigen</a></p>\n    </section>\n';
    });
    o += '    <section class="tafel abstand fach-lernen">\n      <h2>Üben</h2>\n      <p class="hilfe">Aus jeder Seite entstehen Übungsaufgaben, Formelkarten und Prüfungen. Im Lernbereich die Themen dieses Fachs auswählen.</p>\n      <p><a class="knopf-haupt" href="../lernen.html#start">Zum Lernbereich</a> <a class="knopf" href="../lernen.html#blaetter">Aufgabenblätter</a></p>\n    </section>\n';
    const seite = '<!DOCTYPE html>\n<html lang="de">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + h(titel) + ': alle Rechner und Simulatoren – Formeln &amp; Rechner</title>\n  <meta name="description" content="' + h(text) + '">\n' +
      '  <meta name="theme-color" content="#F1F3F2" media="(prefers-color-scheme: light)">\n  <meta name="theme-color" content="#111214" media="(prefers-color-scheme: dark)">\n  <link rel="manifest" href="../manifest.webmanifest">\n  <link rel="icon" href="../favicon.png" type="image/png">\n  <link rel="apple-touch-icon" href="../assets/symbol-apple.png">\n' +
      '  <link rel="stylesheet" href="../assets/stil.css">\n  <script src="../assets/basis.js"></script>\n</head>\n<body>\n  <div id="seitenkopf" data-wurzel="../" data-feld="' + h(titel) + '" data-feld-farbe="' + f[3] + '"></div>\n  <main class="seite fach-seite">\n    ' + o + '  </main>\n  <div id="seitenfuss" data-wurzel="../"></div>\n</body>\n</html>\n';
    fs.writeFileSync(path.join(ZIEL, 'fach', feldName(titel) + '.html'), seite);
  });
  // jede Seite bekommt ihr Themenfeld an den Kopf (für Pfadleiste und Kopfzeile)
  eintraege.forEach(function (d) {
    const f = feldVon[d.bereich]; if (!f) return;
    const datei = path.join(ZIEL, d.pfad); if (!fs.existsSync(datei)) return;
    const s = fs.readFileSync(datei, 'utf8'), m = /<div id="seitenkopf"([^>]*)>/.exec(s);
    if (!m || /data-feld=/.test(m[1])) return;
    fs.writeFileSync(datei, s.slice(0, m.index) + '<div id="seitenkopf"' + m[1] + ' data-feld="' + h(f[0]) + '" data-feld-farbe="' + f[3] + '" data-feld-pfad="fach/' + feldName(f[0]) + '.html">' + s.slice(m.index + m[0].length));
  });
})();

// ---------- 4. Projektmappe ----------
const mappeDatei = path.join(ZIEL, 'projektmappe.html');
if (fs.existsSync(mappeDatei)) {
  let m = fs.readFileSync(mappeDatei, 'utf8');
  const ma = m.indexOf('const SEITEN = ['), mb = m.indexOf('\n    ];', ma);
  if (ma >= 0 && mb >= 0) {
    const mit = sortiert(seiten.filter(function (d) { return d.projektmappe; }), function (d) { return d.projektmappe.nr; });
    const zeilen = mit.map(function (d) { const p = d.projektmappe; return '      [' + [d.pfad, p.name, p.farbe].map(lit).join(', ') + (p.speicher ? ', ' + lit(p.speicher) : '') + ']'; });
    m = m.slice(0, ma) + 'const SEITEN = [\n' + zeilen.join(',\n') + m.slice(mb);
    fs.writeFileSync(mappeDatei, m);
  }
}

// ---------- 5. Verständnisfragen ----------
const fragen = { _hinweis: 'Gebaut aus daten/seiten/**/*.json (Feld „fragen“) von werkzeuge/bauen.js. Nicht von Hand ändern.' };
eintraege.forEach(function (d) { if (d.fragen && d.fragen.length) fragen[d.pfad] = d.fragen; });
fs.writeFileSync(path.join(ZIEL, 'fragen.json'), JSON.stringify(fragen, null, 1) + '\n');

// ---------- 6. Bisherige Werkzeuge im gebauten Ordner ----------
const umgebung = Object.assign({}, process.env, { GIT_WURZEL: QUELLE });
['seo-bauen.js', 'verwandt-bauen.js', 'suche-bauen.js', 'blaetter-bauen.js'].forEach(function (w) {
  let aus;
  try { aus = execFileSync(process.execPath, [path.join(ZIEL, 'werkzeuge', w)], { cwd: ZIEL, env: umgebung, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim(); }
  catch (x) { console.error(w + ' ist fehlgeschlagen:\n' + String(x.stderr || x.message)); process.exit(1); }
  if (aus) console.log(w + ': ' + aus.split('\n').pop());
});

// ---------- 6b. Wissensgraph ----------
// Alle Inhalte als Netz für wissensgraph.html: Themenfelder, Bereiche, Kapitel, Seiten, gemeinsame Stichwörter,
// „Passt dazu“ (aus den eben geschriebenen Blöcken) und Aufgabenblätter. Steht als Daten in der Seite (offline ohne
// Nachladen); dazu ein Inhaltsverzeichnis als echte Links für Leser ohne JavaScript und für Suchmaschinen.
(function () {
  const datei = path.join(ZIEL, 'wissensgraph.html');
  if (!fs.existsSync(datei)) return;
  const h = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  const bNamen = [], f = [], b = [];
  FELDER.forEach(function (fd, i) {
    f.push([fd[0], fd[3], fd[1], 'fach/' + feldName(fd[0]) + '.html']);
    fd[2].forEach(function (n) { if (bNamen.indexOf(n) < 0 && eintraege.some(function (e) { return e.bereich === n || (e.auchIn || []).indexOf(n) >= 0; })) { bNamen.push(n); b.push([n, FARBEN[n] || fd[3], i, INFO[n] || '']); } });
  });
  const liste = eintraege.filter(function (e) { return bNamen.indexOf(e.bereich) >= 0; });
  const nr = {}; liste.forEach(function (e, i) { nr[e.pfad] = i; });
  const s = liste.map(function (e) {
    const z = [e.titel, e.pfad, bNamen.indexOf(e.bereich), e.gruppe || '', (e.auchIn || []).map(function (x) { return bNamen.indexOf(x); }).filter(function (x) { return x >= 0; }), e.text, e.themen];
    if (e.status === 'beta') z.push(1);
    return z;
  });
  // Stichwörter, die mindestens zwei Seiten teilen (gleich geschrieben bis auf Groß- und Kleinschreibung)
  const stich = {}, folge = [];
  liste.forEach(function (e, i) {
    const schon = {};
    e.themen.forEach(function (t) { const k = t.toLowerCase().replace(/[-\s]+/g, ' ').trim(); if (!k || schon[k]) return; schon[k] = 1; if (!stich[k]) { stich[k] = [t, []]; folge.push(k); } stich[k][1].push(i); });
  });
  const t = folge.filter(function (k) { return stich[k][1].length >= 2; }).map(function (k) { return stich[k]; });
  // „Passt dazu“ aus den gebauten Seiten, als ungerichtete Paare
  const v = [], paar = {};
  liste.forEach(function (e, i) {
    const html = fs.readFileSync(path.join(ZIEL, e.pfad), 'utf8'), a = html.indexOf('<!-- verwandt -->'), z = html.indexOf('<!-- /verwandt -->', a);
    if (a < 0 || z < 0) return;
    const re = /href="([^"#?]+)"/g; let m;
    while ((m = re.exec(html.slice(a, z)))) {
      const j = nr[path.posix.normalize(path.posix.join(path.posix.dirname(e.pfad), m[1]))];
      if (j === undefined || j === i) continue;
      const k = Math.min(i, j) + ',' + Math.max(i, j);
      if (!paar[k]) { paar[k] = 1; v.push([Math.min(i, j), Math.max(i, j)]); }
    }
  });
  // Aufgabenblätter (liste.json schreibt blaetter-bauen.js)
  let a = [];
  try {
    a = JSON.parse(fs.readFileSync(path.join(ZIEL, 'aufgabenblaetter', 'liste.json'), 'utf8')).blaetter
      .filter(function (x) { return nr[x.thema] !== undefined; })
      .map(function (x) { return [x.titel, nr[x.thema], x.stufe || '', x.aufgaben || 0, x.datei.replace(/^aufgabenblaetter\//, '').replace(/\.md$/, '')]; });
  } catch (x) { a = []; }
  const daten = JSON.stringify({ f: f, b: b, s: s, t: t, v: v, a: a }).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  let seite = fs.readFileSync(datei, 'utf8');
  if (seite.indexOf('const GRAPH = null;') < 0) { console.error('wissensgraph.html: „const GRAPH = null;“ fehlt'); process.exit(1); }
  seite = seite.replace('const GRAPH = null;', function () { return 'const GRAPH = ' + daten + ';'; });
  // Inhaltsverzeichnis ohne JavaScript
  let o = '\n';
  f.forEach(function (fd, i) {
    const bs = b.filter(function (x) { return x[2] === i; });
    if (!bs.length) return;
    o += '        <li style="--farbe:' + fd[1] + '"><a href="' + h(fd[3]) + '"><b>' + h(fd[0]) + '</b></a><ul>' + bs.map(function (x) {
      const n = liste.filter(function (e) { return e.bereich === x[0] || (e.auchIn || []).indexOf(x[0]) >= 0; }).length;
      return '<li style="--farbe:' + x[1] + '"><a href="' + h(fd[3]) + '#' + feldName(x[0]) + '">' + h(x[0]) + '</a> <span>' + n + '</span></li>';
    }).join('') + '</ul></li>\n';
  });
  const ia = seite.indexOf('<!-- graphliste -->'), ib = seite.indexOf('<!-- /graphliste -->');
  if (ia < 0 || ib < 0) { console.error('wissensgraph.html: „<!-- graphliste -->“ fehlt'); process.exit(1); }
  seite = seite.slice(0, ia) + '<!-- graphliste -->' + o + '        ' + seite.slice(ib);
  fs.writeFileSync(datei, seite);
  console.log('Wissensgraph: ' + f.length + ' Themenfelder, ' + b.length + ' Bereiche, ' + s.length + ' Seiten, ' + t.length + ' gemeinsame Stichwörter, ' + v.length + ' Verbindungen „Passt dazu“, ' + a.length + ' Aufgabenblätter');
})();

// ---------- 7. Offline-Liste und STAND ----------
// alles, was eine Seite zum Laufen braucht; nicht: Werkzeuge, Quelldaten, Texte für Mitwirkende, Vorschaubilder
const OHNE = /^(werkzeuge|daten|vorlage|fehlerprotokoll|assets\/og)\/|^(sw\.js|CNAME|robots\.txt|sitemap\.xml|LICENSE|[A-Z]+\.md)$|(^|\/)(LICENSE|LIESMICH\.md|README\.md)$|^\./;
const dateien = [];
(function lauf(o, rel) {
  fs.readdirSync(o, { withFileTypes: true }).forEach(function (e) {
    const r = rel ? rel + '/' + e.name : e.name;
    if (e.isDirectory()) return lauf(path.join(o, e.name), r);
    if (!OHNE.test(r)) dateien.push(r);
  });
})(ZIEL, '');
dateien.sort(function (a, b) { return a === 'index.html' ? -1 : b === 'index.html' ? 1 : a < b ? -1 : 1; });
// Große Seiten (Feld "offline": "auf-wunsch", z. B. Simulatoren und Flasher) kommen nicht in den automatischen
// Offline-Speicher. Mit ihnen fallen die Dateien weg, die nur sie einbinden; gespeichert wird beides erst,
// wenn man es auf der Seite ausdrücklich bestätigt (basis.js, sw.js).
const aufWunsch = {};
(function () {
  const gross = seiten.filter(function (d) { return d.offline === 'auf-wunsch'; }).map(function (d) { return d.pfad; });
  if (!gross.length) return;
  // wer bindet welche Datei ein (src/href in allen Seiten)
  const nutzer = {};
  dateien.filter(function (d) { return /\.html$/.test(d); }).forEach(function (seite) {
    // Verweise in src/href und Dateinamen in Skripten (z. B. new Worker('assets/….js?v=…'))
    const h = fs.readFileSync(path.join(ZIEL, seite), 'utf8'), ordner = path.posix.dirname(seite);
    [/\s(?:src|href)="([^"#?:]+)"/g, /['"]([^'"\s?#:]+\.(?:js|css|json|wasm))(?:\?[^'"]*)?['"]/g].forEach(function (re) {
      let m;
      while ((m = re.exec(h))) {
        const ziel = path.posix.normalize(path.posix.join(ordner, m[1]));
        if (ziel === seite || dateien.indexOf(ziel) < 0) continue;
        (nutzer[ziel] = nutzer[ziel] || {})[seite] = 1;
      }
    });
  });
  gross.forEach(function (seite) {
    const eigen = Object.keys(nutzer).filter(function (d) { const n = Object.keys(nutzer[d]); return n.indexOf(seite) >= 0 && n.every(function (x) { return gross.indexOf(x) >= 0; }) && dateien.indexOf(d) >= 0 && !/\.html$/.test(d); });
    aufWunsch[seite] = [seite].concat(eigen.sort());
  });
  const weg = {}; Object.keys(aufWunsch).forEach(function (s) { aufWunsch[s].forEach(function (d) { weg[d] = 1; }); });
  for (let i = dateien.length - 1; i >= 0; i--) if (weg[dateien[i]]) dateien.splice(i, 1);
  // Größe und Kennzeichen an den Kopf der Seite, damit basis.js fragen kann
  Object.keys(aufWunsch).forEach(function (seite) {
    const datei = path.join(ZIEL, seite);
    const bytes = aufWunsch[seite].reduce(function (n, d) { return n + fs.statSync(path.join(ZIEL, d)).size; }, 0);
    let h = fs.readFileSync(datei, 'utf8');
    h = h.replace(/<div id="seitenkopf"/, '<div id="seitenkopf" data-offline="auf-wunsch" data-offline-bytes="' + bytes + '"');
    fs.writeFileSync(datei, h);
  });
})();
const hash = crypto.createHash('sha1');
dateien.forEach(function (d) { hash.update(d); hash.update(fs.readFileSync(path.join(ZIEL, d))); });
Object.keys(aufWunsch).forEach(function (s) { aufWunsch[s].forEach(function (d) { hash.update(d); hash.update(fs.readFileSync(path.join(ZIEL, d))); }); });
const swDatei = path.join(ZIEL, 'sw.js');
let sw = fs.readFileSync(swDatei, 'utf8');
sw = sw.replace(/const STAND = '[^']*';/, "const STAND = '" + hash.digest('hex').slice(0, 10) + "';")
  .replace(/const DATEIEN = \[[\s\S]*?\n\];/, 'const DATEIEN = [\n' + ['./'].concat(dateien).map(function (d) { return '  ' + JSON.stringify(d); }).join(',\n') + '\n];')
  .replace(/const AUF_WUNSCH = \{[\s\S]*?\};/, 'const AUF_WUNSCH = ' + JSON.stringify(aufWunsch, null, 1) + ';');
fs.writeFileSync(swDatei, sw);

console.log('Gebaut nach _site/ (Version ' + VERSION + '): ' + eintraege.length + ' Seiten auf der Startseite, ' + (Object.keys(fragen).length - 1) + ' mit Fragen, ' + dateien.length + ' Dateien offline, ' + Object.keys(aufWunsch).length + ' große Seiten nur auf Wunsch');
