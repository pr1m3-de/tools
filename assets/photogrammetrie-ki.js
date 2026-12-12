/*
 * KI-Hilfe für die Photogrammetrie (freiwillig, mit eigenem Schlüssel)
 * ====================================================================
 * Die Berechnung läuft immer lokal. Nur wenn man hier einen Dienst einträgt und auf „Prüfen lassen“
 * tippt, geht eine Zusammenfassung (Zahlen und Protokoll, auf Wunsch kleine Vorschaubilder) an diesen Dienst.
 * Die Antwort ist ein Vorschlag: Diagnose, Tipps, Qualität, Fotos zum Weglassen und Bildpaare,
 * die bei der nächsten Berechnung zusätzlich geprüft werden.
 *
 * Schnittstellen: OpenAI-kompatibel (…/v1/chat/completions, auch lokale Programme und der lokale
 * Vermittler werkzeuge/ki-vermittler.js) und die Messages-Schnittstelle von Anthropic.
 *
 * Seite: PhotogrammetrieKI.einbinden({ lage: fn() → Objekt, bilder: fn(anzahl) → Promise<[{nr, url}]>, anwenden: fn(vorschlag) })
 */
(function () {
  'use strict';
  const SPEICHER = 'photogrammetrie-ki';
  const VORLAGEN = {
    mistral: { name: 'Mistral', art: 'openai', url: 'https://api.mistral.ai/v1', modell: 'mistral-medium-latest' },
    openai: { name: 'OpenAI', art: 'openai', url: 'https://api.openai.com/v1', modell: 'gpt-5-mini' },
    anthropic: { name: 'Claude (Anthropic)', art: 'anthropic', url: 'https://api.anthropic.com/v1', modell: 'claude-sonnet-5-5' },
    lokal: { name: 'Lokales Programm (z. B. Ollama, LM Studio)', art: 'openai', url: 'http://localhost:11434/v1', modell: 'llava' },
    vermittler: { name: 'Lokaler Vermittler (werkzeuge/ki-vermittler.js)', art: 'openai', url: 'http://localhost:8787/v1', modell: 'standard' },
    eigen: { name: 'Eigene Adresse (OpenAI-kompatibel)', art: 'openai', url: '', modell: '' }
  };
  const $ = function (id) { return document.getElementById(id); };
  let seite = null, laeuft = false, letzterVorschlag = null;

  function laden() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); } catch (e) { o = null; }
    if (!o || typeof o !== 'object') o = {};
    const v = VORLAGEN[o.dienst] ? o.dienst : 'mistral';
    return {
      dienst: v,
      url: typeof o.url === 'string' && /^https?:\/\/[^\s"'<>]{3,200}$/.test(o.url) ? o.url : VORLAGEN[v].url,
      modell: typeof o.modell === 'string' && o.modell.length < 80 ? o.modell : VORLAGEN[v].modell,
      schluessel: typeof o.schluessel === 'string' && o.schluessel.length < 300 ? o.schluessel : '',
      merken: !!o.schluessel,
      bilder: [0, 8, 24].indexOf(o.bilder) >= 0 ? o.bilder : 0
    };
  }
  function speichern() {
    const e = einstellungen();
    const o = { dienst: e.dienst, url: e.url, modell: e.modell, bilder: e.bilder };
    if ($('pg-ki-merken').checked) o.schluessel = e.schluessel;
    try { localStorage.setItem(SPEICHER, JSON.stringify(o)); } catch (x) { /* privates Fenster */ }
    try { if (!$('pg-ki-merken').checked) sessionStorage.setItem(SPEICHER + '-sitzung', e.schluessel); else sessionStorage.removeItem(SPEICHER + '-sitzung'); } catch (x) { /* egal */ }
  }
  function einstellungen() {
    return { dienst: $('pg-ki-dienst').value, url: $('pg-ki-url').value.trim().replace(/\/+$/, ''), modell: $('pg-ki-modell').value.trim(), schluessel: $('pg-ki-schluessel').value.trim(), bilder: Number($('pg-ki-bilder').value) || 0 };
  }

  const SYSTEM = [
    'Du hilfst bei einer Photogrammetrie im Browser (Struktur aus Bewegung mit ORB-ähnlichen Merkmalen, Essentialmatrix, schrittweiser Kameraausrichtung und Bündelausgleich, danach Tiefenkarten und Netz).',
    'Du bekommst eine Zusammenfassung der Fotos und der Berechnung, manchmal kleine Vorschaubilder. Finde heraus, warum es hakt, und schlage konkrete Schritte vor.',
    'Typische Ursachen: Fotos aus einem Standpunkt im Kreis gedreht (keine Parallaxe), zu wenig Überlappung, einfarbige Wände, Gegenlicht, Unschärfe, Zoom gewechselt, Weitwinkel- und Hauptkamera gemischt, Reihenfolge durcheinander.',
    'Antworte NUR mit einem JSON-Objekt, ohne Text davor oder danach, auf Deutsch, in diesem Aufbau:',
    '{"diagnose":"2 bis 5 kurze Sätze","tipps":["kurzer Tipp", "..."],"qualitaet":"schnell|normal|hoch|hd oder leer","innenraum":true|false,',
    '"weglassen":[Bildnummern, die schaden],"paare":[[Bildnummer, Bildnummer], ...],"nachfotografieren":"kurzer Text oder leer"}',
    '„paare“ nur, wenn du auf Vorschaubildern sicher siehst, dass zwei Fotos dieselbe Stelle zeigen. Bildnummern beginnen bei 1. Höchstens 40 Paare und 30 Fotos zum Weglassen.'
  ].join('\n');

  function anfrage(e, lage, bilder) {
    const text = 'Zusammenfassung:\n' + JSON.stringify(lage) + (lage.frage ? '\n\nFrage des Nutzers: ' + lage.frage : '');
    if (e.dienst === 'anthropic' || VORLAGEN[e.dienst].art === 'anthropic') {
      const inhalt = [{ type: 'text', text: text }];
      bilder.forEach(function (b) { inhalt.push({ type: 'text', text: 'Bild ' + b.nr + ':' }); inhalt.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b.url.split(',')[1] } }); });
      return {
        url: e.url + '/messages',
        kopf: { 'content-type': 'application/json', 'x-api-key': e.schluessel, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        koerper: { model: e.modell, max_tokens: 2000, system: SYSTEM, messages: [{ role: 'user', content: inhalt }] },
        lesen: function (j) { return (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('\n'); }
      };
    }
    const inhalt = bilder.length ? [{ type: 'text', text: text }] : text;
    bilder.forEach(function (b) { inhalt.push({ type: 'text', text: 'Bild ' + b.nr + ':' }); inhalt.push({ type: 'image_url', image_url: { url: b.url } }); });
    const kopf = { 'content-type': 'application/json' }; if (e.schluessel) kopf.authorization = 'Bearer ' + e.schluessel;
    return {
      url: e.url + '/chat/completions', kopf: kopf,
      koerper: { model: e.modell, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: inhalt }] },
      lesen: function (j) { const c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; return Array.isArray(c) ? c.map(function (x) { return x.text || ''; }).join('\n') : String(c || ''); }
    };
  }

  // Antwort streng prüfen: nur bekannte Felder, Zahlen in Grenzen, Texte kurz
  function pruefen(roh, nFotos) {
    const a = roh.indexOf('{'), b = roh.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('Die Antwort enthielt kein JSON.');
    const j = JSON.parse(roh.slice(a, b + 1));
    const kurz = function (t, n) { return typeof t === 'string' ? t.replace(/\s+/g, ' ').trim().slice(0, n) : ''; };
    const nr = function (x) { const v = Math.round(Number(x)); return isFinite(v) && v >= 1 && v <= nFotos ? v : 0; };
    const v = {
      diagnose: kurz(j.diagnose, 900),
      tipps: (Array.isArray(j.tipps) ? j.tipps : []).map(function (t) { return kurz(t, 240); }).filter(Boolean).slice(0, 8),
      qualitaet: ['schnell', 'normal', 'hoch', 'hd'].indexOf(j.qualitaet) >= 0 ? j.qualitaet : '',
      innenraum: j.innenraum === true,
      weglassen: (Array.isArray(j.weglassen) ? j.weglassen : []).map(nr).filter(function (x, i, l) { return x && l.indexOf(x) === i; }).slice(0, 30),
      paare: (Array.isArray(j.paare) ? j.paare : []).map(function (p) { return Array.isArray(p) ? [nr(p[0]), nr(p[1])] : [0, 0]; }).filter(function (p) { return p[0] && p[1] && p[0] !== p[1]; }).slice(0, 40),
      nachfotografieren: kurz(j.nachfotografieren, 400)
    };
    if (!v.diagnose && !v.tipps.length) throw new Error('Die Antwort war leer.');
    return v;
  }

  function status(t, fehler) { const s = $('pg-ki-status'); s.textContent = t; s.className = fehler ? 'pg-fehler' : 'hilfe'; s.hidden = !t; }
  function zeigen(v) {
    const box = $('pg-ki-antwort'); box.textContent = ''; box.hidden = false;
    const p = document.createElement('p'); p.textContent = v.diagnose; box.append(p);
    if (v.tipps.length) { const ul = document.createElement('ul'); v.tipps.forEach(function (t) { const li = document.createElement('li'); li.textContent = t; ul.append(li); }); box.append(ul); }
    const zus = [];
    if (v.qualitaet) zus.push('Qualität „' + v.qualitaet + '“');
    if (v.innenraum) zus.push('Einstellungen für Innenräume');
    if (v.paare.length) zus.push(v.paare.length + (v.paare.length === 1 ? ' zusätzliches Bildpaar' : ' zusätzliche Bildpaare') + ' prüfen');
    if (v.weglassen.length) zus.push((v.weglassen.length === 1 ? 'Foto ' : 'Fotos ') + v.weglassen.join(', ') + ' weglassen');
    if (v.nachfotografieren) { const q = document.createElement('p'); q.textContent = 'Nachfotografieren: ' + v.nachfotografieren; box.append(q); }
    $('pg-ki-anwenden').hidden = !zus.length;
    $('pg-ki-anwenden').textContent = zus.length ? 'Übernehmen: ' + zus.join(' · ') : '';
  }

  function fragen() {
    if (laeuft || !seite) return;
    const e = einstellungen();
    if (!/^https?:\/\//.test(e.url)) { status('Bitte die Adresse des Dienstes eintragen (beginnt mit https:// oder http://localhost).', true); return; }
    if (!e.modell) { status('Bitte ein Modell eintragen.', true); return; }
    if (!e.schluessel && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(e.url)) { status('Bitte den API-Schlüssel eintragen.', true); return; }
    speichern(); laeuft = true; $('pg-ki-fragen').disabled = true; status('Frage die KI …'); $('pg-ki-antwort').hidden = true; $('pg-ki-anwenden').hidden = true;
    const lage = seite.lage(); lage.frage = $('pg-ki-frage').value.trim().slice(0, 600);
    const steuerung = window.AbortController ? new AbortController() : null, uhr = setTimeout(function () { if (steuerung) steuerung.abort(); }, 120000);
    seite.bilder(e.bilder).then(function (bilder) {
      const a = anfrage(e, lage, bilder);
      return fetch(a.url, { method: 'POST', headers: a.kopf, body: JSON.stringify(a.koerper), signal: steuerung ? steuerung.signal : undefined }).then(function (r) {
        return r.text().then(function (t) {
          let j = null; try { j = JSON.parse(t); } catch (x) { j = null; }
          if (!r.ok) { const m = j && (j.error && (j.error.message || j.error) || j.message || j.detail); throw new Error('Der Dienst meldet ' + r.status + (m ? ': ' + String(typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 200) : '')); }
          if (!j) throw new Error('Die Antwort war kein JSON.');
          return a.lesen(j);
        });
      }, function (x) {
        if (x && x.name === 'AbortError') throw new Error('Keine Antwort nach 2 Minuten.');
        throw new Error('Keine Verbindung zum Dienst. Entweder ist die Adresse falsch, das Netz weg, oder der Dienst erlaubt keine Aufrufe direkt aus dem Browser. Dann den lokalen Vermittler (werkzeuge/ki-vermittler.js) starten und „Lokaler Vermittler“ wählen.');
      });
    }).then(function (text) {
      letzterVorschlag = pruefen(text, lage.fotos || 0); zeigen(letzterVorschlag); status('');
    }).catch(function (x) { status(String(x && x.message || x).slice(0, 400), true); })
      .then(function () { clearTimeout(uhr); laeuft = false; $('pg-ki-fragen').disabled = false; });
  }

  window.PhotogrammetrieKI = {
    einbinden: function (s) {
      seite = s;
      const sel = $('pg-ki-dienst');
      Object.keys(VORLAGEN).forEach(function (k) { const o = document.createElement('option'); o.value = k; o.textContent = VORLAGEN[k].name; sel.append(o); });
      const e = laden();
      sel.value = e.dienst; $('pg-ki-url').value = e.url; $('pg-ki-modell').value = e.modell; $('pg-ki-bilder').value = String(e.bilder); $('pg-ki-merken').checked = e.merken;
      let sitzung = ''; try { sitzung = sessionStorage.getItem(SPEICHER + '-sitzung') || ''; } catch (x) { sitzung = ''; }
      $('pg-ki-schluessel').value = e.schluessel || sitzung;
      sel.addEventListener('change', function () { const v = VORLAGEN[sel.value]; $('pg-ki-url').value = v.url; $('pg-ki-modell').value = v.modell; speichern(); });
      ['pg-ki-url', 'pg-ki-modell', 'pg-ki-bilder', 'pg-ki-merken'].forEach(function (id) { $(id).addEventListener('change', speichern); });
      $('pg-ki-schluessel-weg').addEventListener('click', function () { $('pg-ki-schluessel').value = ''; $('pg-ki-merken').checked = false; speichern(); status('Schlüssel aus diesem Browser gelöscht.'); });
      $('pg-ki-fragen').addEventListener('click', fragen);
      $('pg-ki-anwenden').addEventListener('click', function () { if (letzterVorschlag) { seite.anwenden(letzterVorschlag); $('pg-ki-anwenden').hidden = true; } });
    },
    pruefen: pruefen
  };
})();
