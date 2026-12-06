# Im Kopf leuchtete „Fächer“ weiter, wenn „Projekte“ gewählt war

- **Ursache:** Die Projektmappe steht auch als Seite im Bereich „Werkzeuge“ auf der Startseite. `bauen.js` schreibt dafür `data-bereich` an den Kopf, und `basis.js` hielt jede Seite mit Bereich für eine Fachseite. So waren auf der Projektmappe zwei Reiter als aktuell markiert.
- **Behebung:** „Fächer“ gilt nur noch, wenn weder die Projektmappe noch der Lernbereich offen ist. Dort leuchtet nur der eigene Reiter.
