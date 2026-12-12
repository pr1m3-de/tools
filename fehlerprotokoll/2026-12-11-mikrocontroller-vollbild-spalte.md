# Mikrocontroller-Simulator: schwarzer Block rechts im Vollbild

- **Ursache:** Die Seite legt die Spalten der Arbeitsfläche fest (170 px | Rest | 260 px). Diese Regel mit ID war stärker als das Vollbild-Layout. Klappte man im Vollbild die Eigenschaften ein, blieb die rechte Spalte leer stehen, und die Bauteilliste links war abgeschnitten.
- **Behebung:** Im Vollbild gelten die Spalten aus `vollbild.css`. Die Zeichenfläche wächst beim Einklappen mit.
