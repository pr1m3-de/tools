# 3D-Betrachter: Namen aus 3MF-Dateien zeigten XML-Zeichen wie „&amp;“

- **Ursache:** Beim Lesen der Attribute wurden die XML-Ersatzzeichen (`&amp;`, `&lt;`, `&quot;` …) nicht zurückgewandelt.
- **Behebung:** `attr` in `assets/3d-formate.js` wandelt die fünf festen Ersatzzeichen zurück.
