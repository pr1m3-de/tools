---
titel: Phasenverschiebung und Zeigerdiagramm
stufe: mittel
beschreibung: Phasenverschiebung aus Zeitdifferenz und Oszillogramm, voreilen und nacheilen, Zeigerdiagramm und Liniendiagramm, Zeiger grafisch und rechnerisch addieren mit Pythagoras und Zerlegung.
---
# Phasenverschiebung und Zeigerdiagramm

Name: ___  Datum: ___

Formeln: $\varphi = \dfrac{\Delta t}{T} \cdot 360°$ · senkrechte Zeiger: $U = \sqrt{U_1^2 + U_2^2}$, $\tan\alpha = \dfrac{U_2}{U_1}$ · Zerlegen: $U_x = U \cos\alpha$, $U_y = U \sin\alpha$

## Aufgabe 1 – Phasenverschiebung berechnen

1. Zwei Spannungen mit 50 Hz haben ihren Nulldurchgang (gleiche Richtung) 3 ms nacheinander. Berechne $\varphi$.
2. Wie groß ist $\Delta t$ bei 90° und 50 Hz, wie groß bei 90° und 100 Hz?
3. Welche Spannung eilt vor?

:::lösung
1. $\varphi = \dfrac{3\ \text{ms}}{20\ \text{ms}} \cdot 360° = 54°$
2. 5 ms; bei 100 Hz halb so viel, 2,5 ms.
3. Die Spannung, die ihren Nulldurchgang in gleicher Richtung früher hat.
:::

## Aufgabe 2 – Oszillogramm auswerten

Eine Periode ist 8 Teilungen lang, die Zeitablenkung ist 2 ms/Teilung. Der Nulldurchgang von $u_2$ liegt 1,5 Teilungen hinter dem von $u_1$.

1. Berechne $T$, $f$ und $\Delta t$.
2. Bestimme $\varphi$ und gib an, welche Spannung nacheilt.

:::lösung
1. $T = 16\ \text{ms}$, $f = 62{,}5\ \text{Hz}$, $\Delta t = 3\ \text{ms}$
2. $\varphi = \dfrac{1{,}5}{8} \cdot 360° = 67{,}5°$; $u_2$ eilt nach.
:::

## Aufgabe 3 – Zeigerdiagramm

1. Warum darf man nur Größen gleicher Frequenz in ein Zeigerdiagramm zeichnen?
2. In welche Richtung drehen Zeiger? Ein Zeiger liegt 300° gegen den Uhrzeigersinn weiter. Eilt er vor oder nach, und um wie viel?
3. Zeichne $\hat u_1 = 30\ \text{V}$ bei 0° und $\hat u_2 = 20\ \text{V}$, das um 60° voreilt. Übertrage beide in ein Liniendiagramm.

:::lösung
1. Nur dann bleibt der Winkel zwischen den Zeigern beim Drehen gleich, das Bild steht still.
2. Gegen den Uhrzeigersinn. 300° vor sind 60° nach: Er eilt um 60° nach.
3. Zwei Sinuskurven; $u_2$ erreicht seinen Scheitel 60° früher als $u_1$.
:::

## Aufgabe 4 – Senkrechte Zeiger

$U_1 = 9\ \text{V}$ und $U_2 = 12\ \text{V}$ (50 Hz) stehen senkrecht aufeinander.

1. Berechne die Gesamtspannung und ihren Scheitelwert.
2. Berechne den Winkel zwischen $U$ und $U_1$ und die zugehörige Zeitdifferenz.
3. Warum ist $U$ kleiner als $U_1 + U_2$?

:::lösung
1. $U = \sqrt{(9\ \text{V})^2 + (12\ \text{V})^2} = 15\ \text{V}$, $\hat u = 21{,}2\ \text{V}$
2. $\alpha = \tan^{-1}\tfrac{12}{9} = 53{,}1°$, $\Delta t = \tfrac{53{,}1°}{360°} \cdot 20\ \text{ms} = 2{,}95\ \text{ms}$
3. Die Scheitelwerte treten nicht gleichzeitig auf.
:::

## Aufgabe 5 – Zeiger zerlegen und addieren

$\hat u_1 = 25\ \text{V}$ bei 0° und $\hat u_2 = 18\ \text{V}$ bei 40° liegen in Reihe.

1. Zerlege $\hat u_2$ in x- und y-Anteil.
2. Berechne den Scheitelwert der Gesamtspannung und ihren Winkel.
3. Prüfe grafisch mit 5 V ≙ 1 cm.

:::lösung
1. $\hat u_{2x} = 18\ \text{V} \cdot \cos 40° = 13{,}79\ \text{V}$, $\hat u_{2y} = 18\ \text{V} \cdot \sin 40° = 11{,}57\ \text{V}$
2. $\hat u_x = 38{,}79\ \text{V}$, $\hat u = \sqrt{38{,}79^2 + 11{,}57^2}\ \text{V} = 40{,}5\ \text{V}$, $\alpha = \tan^{-1}\tfrac{11{,}57}{38{,}79} = 16{,}6°$
3. Zeigerpfeil etwa 8,1 cm lang.
:::

## Aufgabe 6 – Zwei Ströme

$\hat\imath_1 = 60\ \text{A}$ bei −30° und $\hat\imath_2 = 80\ \text{A}$ bei 45° fließen in einen Knoten. Berechne den Scheitelwert des Gesamtstroms und seinen Winkel.

:::lösung
x: $60 \cos(-30°) + 80 \cos 45° = 108{,}5\ \text{A}$; y: $60 \sin(-30°) + 80 \sin 45° = 26{,}6\ \text{A}$; $\hat\imath = 111{,}7\ \text{A}$ bei 13,8°.
:::

## Aufgabe 7 – Gleich große Zeiger

Zwei Spannungen von je 10 V sind um 120° verschoben. Wie groß ist ihre Summe? Was folgt daraus für 3 Zeiger mit 120°?

:::lösung
$U = 10\ \text{V}$ bei 60° (x: 5 V, y: 8,66 V). Drei gleich große Zeiger mit je 120° ergeben zusammen null – wie beim symmetrischen Drehstrom.
:::
