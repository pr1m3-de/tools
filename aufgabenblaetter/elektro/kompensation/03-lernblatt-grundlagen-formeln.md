---
titel: Lernblatt Kompensation – Grundlagen und Formeln
stufe: leicht
beschreibung: Zum Verstehen und Auswendiglernen: Wirk-, Blind- und Scheinleistung, Leistungsdreieck, was die Kompensation ändert, alle Formeln auf einen Blick, häufige Fehler und Kontrollfragen.
---
# Lernblatt Kompensation – Grundlagen und Formeln

Name: ___  Datum: ___

Kern in einem Satz: Ein Kondensator liefert die Blindleistung, die ein Motor braucht, direkt vor Ort. Sie muss dann nicht mehr über die Zuleitung fließen, und der Strom in der Zuleitung wird kleiner.

## Die drei Leistungen

| Leistung | Zeichen | Einheit | Bedeutung |
|---|---|---|---|
| Wirkleistung | $P$ | W | wird umgesetzt: Wärme, Licht, Bewegung |
| Blindleistung | $Q$ | var | pendelt zwischen Netz und Spule, baut das Magnetfeld auf |
| Scheinleistung | $S$ | VA | Gesamtbelastung von Leitung und Transformator, $S = U \cdot I$ |

Bild zum Merken: Bierglas. Das Bier ist $P$, der Schaum ist $Q$, das ganze Glas ist $S$.

## Das Leistungsdreieck

$P$ liegt waagrecht, $Q$ steht senkrecht darauf, $S$ ist die schräge Seite. Der Winkel $\varphi$ liegt zwischen $P$ und $S$.

$$S = \sqrt{P^2 + Q^2}$$

$$\cos\varphi = \frac{P}{S} \qquad \sin\varphi = \frac{Q}{S} \qquad \tan\varphi = \frac{Q}{P}$$

Der Wirkfaktor $\cos\varphi$ sagt, welcher Anteil der Scheinleistung wirklich arbeitet. Motoren haben oft 0,6 bis 0,85, das Ziel der Kompensation liegt meist bei 0,9 bis 0,97, aber nie genau bei 1.

## Was die Kompensation ändert

| Größe in der Zuleitung | durch Kompensation |
|---|---|
| Wirkleistung $P$, Spannung $U$ | bleibt gleich |
| Blindleistung $Q$, Scheinleistung $S$, Strom $I$ | wird kleiner |
| Wirkfaktor $\cos\varphi$ | wird größer |
| Winkel $\varphi$ | wird kleiner |

Entlastet wird nur die Leitung zwischen Kondensator und Netz. Zwischen Kondensator und Motor pendelt die Blindleistung weiter.

## Formeln zum Auswendiglernen

| Gesucht | Formel |
|---|---|
| Leistungen Wechselstrom | $S = U I$; $P = U I \cos\varphi$; $Q = U I \sin\varphi$ |
| Leistungen Drehstrom | $S = \sqrt{3}\, U I$; $P = \sqrt{3}\, U I \cos\varphi$; $Q = \sqrt{3}\, U I \sin\varphi$ |
| Aufgenommene Leistung | $P_\text{zu} = \dfrac{P_\text{ab}}{\eta}$ |
| Kondensatorleistung | $Q_C = P \cdot (\tan\varphi_1 - \tan\varphi_2)$ |
| Kreisfrequenz | $\omega = 2\pi f \approx 314{,}16\ \text{s}^{-1}$ bei 50 Hz |
| Kapazität (einphasig, Drehstrom gesamt) | $C = \dfrac{Q_C}{\omega U^2}$ |
| je Kondensator in Dreieck / Stern | $C_\Delta = \dfrac{C}{3}$; $C_\text{Y} = C = 3\,C_\Delta$ |
| Strom | $I = \dfrac{P}{\sqrt{3}\, U \cos\varphi}$ bzw. $I = \dfrac{P}{U \cos\varphi}$ |
| Leitungsschutz | $I_\text{b} \le I_\text{n} \le I_\text{z}$ |
| Blindarbeit | $W_\text{bl} = Q \cdot t$ |

Lernweg: Spalte „Formel“ abdecken, die linke Spalte lesen und die Formel aus dem Kopf aufschreiben.

:::tipp
Eselsbrücken: „PS ist cos“ ($\cos\varphi = P/S$). „Q ist das, was weg muss“ ($Q_C = P \cdot (\tan$ vorher $- \tan$ nachher$)$). „Stern braucht dreimal so viel“ ($C_\text{Y} = 3\,C_\Delta$). „Kompensation ändert nur den Schaum“.
:::

## Häufige Fehler

1. $\sin 0{,}73$ oder $\tan 0{,}73$ eingetippt statt zuerst den Winkel $\varphi = \cos^{-1} 0{,}73$ zu bilden.
2. Leistung vom Typenschild nicht durch $\eta$ geteilt: Das Schild nennt die abgegebene Leistung.
3. Anzahl gleicher Motoren vergessen.
4. $Q_C$ in kvar statt in var in die Kapazitätsformel eingesetzt (Faktor 1000).
5. Kapazität in F nicht in µF umgerechnet ($1\ \text{F} = 10^6\ \mu\text{F}$).
6. Beim Querschnitt $I_\text{z}$ mit $I_\text{b}$ statt mit $I_\text{n}$ verglichen.

:::hinweis
Taschenrechner auf Grad (DEG) stellen. Ganze Rechnung in einer Zeile: $12{,}5 \cdot (\tan(\cos^{-1} 0{,}7) - \tan(\cos^{-1} 0{,}95))$. Tangenswerte mit vier bis fünf Stellen weiterrechnen.
:::

## Kompensationsarten und Regeln

| Art | Kondensator sitzt | passt für |
|---|---|---|
| Einzelkompensation | direkt am Verbraucher, schaltet mit ihm | großer Motor, gleichmäßige Last, lange Laufzeit |
| Gruppenkompensation | an der Unterverteilung | Maschinen, die immer gemeinsam laufen |
| Zentralkompensation | am Hauptverteiler, mehrere Stufen mit Blindleistungsregler | viele Verbraucher mit wechselnder Last |

- Nie auf $\cos\varphi = 1$: Kondensator und Induktivität bilden einen Schwingkreis, bei Resonanz droht Spannungsüberhöhung.
- Keine Überkompensation: Die Anlage wirkt sonst kapazitiv, und der Strom steigt wieder.
- Entladewiderstände bringen die Spannung nach dem Abschalten in 60 s unter 50 V. Erst messen, dann anfassen.

## Netzqualität

- Oberschwingungen sind Vielfache der Grundfrequenz: $f = \nu \cdot 50\ \text{Hz}$ (3. Harmonische 150 Hz, 5. Harmonische 250 Hz, 7. Harmonische 350 Hz).
- Ursache sind Verbraucher mit nicht linearer Kennlinie, z. B. Frequenzumrichter, Schaltnetzteile, gesteuerte Gleichrichter.
- Die 3. Harmonischen der drei Außenleiter addieren sich im Neutralleiter.
- Ein Kondensator kann mit der Netzinduktivität bei einer Oberschwingung in Resonanz geraten. Verdrosselte Kompensation (Drossel in Reihe, z. B. 7 % mit Resonanz bei 189 Hz) verhindert das und schont auch Rundsteuersignale.

## Aufgabe 1 – Kontrollfragen

1. Welche der drei Leistungen bezahlt man, welche belastet die Leitung?
2. Was passiert mit $P$, $Q$, $S$, $I$ und $\cos\varphi$, wenn man kompensiert?
3. Warum schaltet man Kompensationskondensatoren meist in Dreieck?
4. Warum kompensiert man nicht auf $\cos\varphi = 1$?

:::lösung
1. Bezahlt wird die Wirkleistung (Wirkarbeit), die Leitung trägt die Scheinleistung bzw. den Strom.
2. $P$ bleibt, $Q$, $S$ und $I$ werden kleiner, $\cos\varphi$ wird größer.
3. In Dreieck liegt jeder Kondensator an 400 V statt 230 V. Weil $Q$ mit $U^2$ wächst, braucht er nur ein Drittel der Kapazität.
4. Resonanzgefahr mit Spannungsüberhöhung und Überkompensation bei Teillast.
:::

## Aufgabe 2 – Formeln aus dem Kopf

Schreibe ohne Vorlage auf: $\cos\varphi$ aus $P$ und $S$, $S$ aus $P$ und $Q$, $Q_C$, $C$ einphasig, $C_\Delta$ und $C_\text{Y}$, den Strom bei Drehstrom.

:::lösung
$\cos\varphi = \dfrac{P}{S}$; $S = \sqrt{P^2 + Q^2}$; $Q_C = P (\tan\varphi_1 - \tan\varphi_2)$; $C = \dfrac{Q_C}{\omega U^2}$; $C_\Delta = \dfrac{Q_C}{3 \omega U^2}$; $C_\text{Y} = \dfrac{Q_C}{\omega U^2}$; $I = \dfrac{P}{\sqrt{3}\, U \cos\varphi}$
:::
