#!/usr/bin/env node
/*
 * Lokaler KI-Vermittler für die Photogrammetrie-Seite
 * ===================================================
 * Manche KI-Dienste nehmen keine Aufrufe direkt aus dem Browser an (CORS). Dieses kleine Programm läuft
 * auf dem eigenen Rechner, nimmt die Anfrage der Seite auf http://localhost:8787/v1 entgegen und reicht sie
 * mit dem eigenen Schlüssel an den Dienst weiter. Der Schlüssel bleibt so auf dem Rechner und muss nicht
 * in den Browser.
 *
 * Start (Node.js 18 oder neuer, ohne Pakete):
 *   KI_ZIEL=https://api.mistral.ai/v1 KI_SCHLUESSEL=… KI_MODELL=mistral-medium-latest node werkzeuge/ki-vermittler.js
 *   Windows (PowerShell): $env:KI_ZIEL="https://api.mistral.ai/v1"; $env:KI_SCHLUESSEL="…"; node werkzeuge\ki-vermittler.js
 *
 * KI_ZIEL muss eine OpenAI-kompatible Schnittstelle sein (…/v1 mit /chat/completions).
 * Auf der Seite unter „KI-Hilfe“ den Dienst „Lokaler Vermittler“ wählen. Modell „standard“ nimmt KI_MODELL.
 * Optional: KI_PORT (Standard 8787), KI_HERKUNFT (erlaubte Seite, Standard https://tools.pr1m3.de und localhost).
 */
'use strict';
const http = require('http');
const ZIEL = String(process.env.KI_ZIEL || '').replace(/\/+$/, '');
const SCHLUESSEL = process.env.KI_SCHLUESSEL || '';
const MODELL = process.env.KI_MODELL || '';
const PORT = Number(process.env.KI_PORT) || 8787;
const HERKUNFT = (process.env.KI_HERKUNFT || 'https://tools.pr1m3.de').split(',').map(function (s) { return s.trim(); });

if (!/^https?:\/\//.test(ZIEL)) { console.error('Bitte KI_ZIEL setzen, z. B. KI_ZIEL=https://api.mistral.ai/v1'); process.exit(1); }
if (typeof fetch !== 'function') { console.error('Node.js 18 oder neuer nötig.'); process.exit(1); }

function erlaubt(o) { return !o || HERKUNFT.indexOf(o) >= 0 || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || o === 'null'; }

http.createServer(function (req, res) {
  const o = req.headers.origin;
  if (!erlaubt(o)) { res.writeHead(403); res.end('Herkunft nicht erlaubt'); return; }
  if (o) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Headers', 'content-type, authorization');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Private-Network', 'true'); // Chrome fragt das bei Aufrufen von einer Internetseite an localhost
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method !== 'POST' || req.url !== '/v1/chat/completions') { res.writeHead(404); res.end('Nur POST /v1/chat/completions'); return; }
  const teile = []; let groesse = 0;
  req.on('data', function (d) { groesse += d.length; if (groesse > 20e6) { res.writeHead(413); res.end('Anfrage zu groß'); req.destroy(); } else teile.push(d); });
  req.on('end', function () {
    let k;
    try { k = JSON.parse(Buffer.concat(teile).toString('utf8')); } catch (e) { res.writeHead(400); res.end('Kein JSON'); return; }
    if (MODELL && (!k.model || k.model === 'standard')) k.model = MODELL;
    const kopf = { 'content-type': 'application/json' };
    if (SCHLUESSEL) kopf.authorization = 'Bearer ' + SCHLUESSEL;
    fetch(ZIEL + '/chat/completions', { method: 'POST', headers: kopf, body: JSON.stringify(k) }).then(function (r) {
      return r.text().then(function (t) { res.writeHead(r.status, { 'content-type': 'application/json' }); res.end(t); console.log(new Date().toLocaleTimeString('de-DE'), 'Anfrage weitergereicht:', r.status); });
    }).catch(function (e) { res.writeHead(502, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: 'Vermittler erreicht den Dienst nicht: ' + e.message } })); });
  });
}).listen(PORT, '127.0.0.1', function () { console.log('KI-Vermittler läuft auf http://localhost:' + PORT + '/v1 → ' + ZIEL); });
