---
titel: Drehstrom – Erzeugung, Schaltungen und Leistung
stufe: mittel
beschreibung: Erzeugung im Drehstromgenerator, Strang- und Leiterspannung, Sternschaltung symmetrisch und unsymmetrisch mit Neutralleiterstrom, Neutralleiterbruch, Dreieckschaltung, Leistung bei Drehstrom.
---
# Drehstrom – Erzeugung, Schaltungen und Leistung

Name: ___  Datum: ___

Stern: $U = \sqrt3 \cdot U_\text{Str}$, $I = I_\text{Str}$ · Dreieck: $U = U_\text{Str}$, $I = \sqrt3 \cdot I_\text{Str}$ · $P = \sqrt3 \cdot U \cdot I \cdot \cos\varphi$ · $I_\text{N} = \sqrt{I_1^2 + I_2^2 + I_3^2 - I_1 I_2 - I_2 I_3 - I_3 I_1}$

## Aufgabe 1 – Erzeugung

1. Wie sind die drei Wicklungen im Generator angeordnet, und warum sind die Spannungen um 120° verschoben?
2. Wie viele Millisekunden liegen bei 50 Hz zwischen den Scheitelwerten von L1 und L2?
3. Was bedeutet Rechtsdrehfeld, und wie prüft man es?

:::lösung
1. Um je 120° am Umfang versetzt; das Polrad erreicht sie nacheinander im Abstand einer Drittelumdrehung.
2. $\tfrac{120°}{360°} \cdot 20\ \text{ms} = 6{,}67\ \text{ms}$
3. Die Außenleiter erreichen ihren Scheitel in der Reihenfolge L1, L2, L3. Prüfung mit einem Drehfeldrichtungsanzeiger.
:::

## Aufgabe 2 – Spannungen im Netz

1. Warum ist die Leiterspannung $\sqrt 3$-mal so groß wie die Strangspannung? Zeige es am Zeigerbild.
2. Berechne die Strangspannung in einem 690-V-Netz und die Leiterspannung zu 127 V.

:::lösung
1. Die Leiterspannung ist die Differenz zweier um 120° verschobener Strangspannungen: $2 \cdot U_\text{Str} \cdot \cos 30° = \sqrt 3 \cdot U_\text{Str}$.
2. $\tfrac{690\ \text{V}}{\sqrt 3} = 398\ \text{V}$; $127\ \text{V} \cdot \sqrt3 = 220\ \text{V}$
:::

## Aufgabe 3 – Symmetrischer Stern und Dreieck

Drei Heizwiderstände von je 40 Ω liegen am 400-V-Netz.

1. Berechne Strangspannung, Strom und Leistung in Sternschaltung.
2. Berechne Strangstrom, Leiterstrom und Leistung in Dreieckschaltung.
3. Vergleiche die Leistungen.

:::lösung
1. $U_\text{Str} = 231\ \text{V}$, $I = 5{,}77\ \text{A}$, $P = 4{,}0\ \text{kW}$
2. $I_\text{Str} = 10\ \text{A}$, $I = 17{,}3\ \text{A}$, $P = 12{,}0\ \text{kW}$
3. Im Dreieck ist die Leistung dreimal so groß.
:::

## Aufgabe 4 – Unsymmetrische Sternschaltung mit Neutralleiter

An 400/230 V hängen $R_1 = 46\ \Omega$, $R_2 = 92\ \Omega$ und $R_3 = 23\ \Omega$ in Stern mit Neutralleiter.

1. Berechne die Strangströme.
2. Bestimme den Neutralleiterstrom zeichnerisch (1 A ≙ 1 cm) und rechnerisch.
3. Welche Aufgabe hat der Neutralleiter?

:::lösung
1. $I_1 = 5\ \text{A}$, $I_2 = 2{,}5\ \text{A}$, $I_3 = 10\ \text{A}$
2. $I_\text{N} = \sqrt{25 + 6{,}25 + 100 - 12{,}5 - 25 - 50}\ \text{A} = 6{,}61\ \text{A}$
3. Er führt den Ausgleichsstrom und hält die Strangspannungen bei ungleicher Last auf 230 V.
:::

## Aufgabe 5 – Neutralleiter unterbrochen

In Aufgabe 4 bricht der Neutralleiter. Der Sternpunkt verschiebt sich; die Strangspannungen werden 261 V, 301 V und 151 V.

1. Berechne die Ströme und Leistungen der drei Widerstände.
2. Welche Gefahr entsteht für Geräte?

:::lösung
1. $I_1 = 5{,}67\ \text{A}$, $P_1 = 1479\ \text{W}$ (statt 1150 W); $I_2 = 3{,}27\ \text{A}$, $P_2 = 986\ \text{W}$ (statt 575 W); $I_3 = 6{,}55\ \text{A}$, $P_3 = 986\ \text{W}$ (statt 2300 W)
2. Geräte am schwach belasteten Strang bekommen Überspannung und können zerstört werden, am stark belasteten Strang Unterspannung.
:::

## Aufgabe 6 – Motorleistung

Ein Drehstrommotor gibt 11 kW ab, $\eta = 0{,}89$, $\cos\varphi = 0{,}85$, Netz 400 V.

1. Berechne die aufgenommene Wirkleistung, den Strom, die Schein- und Blindleistung.
2. Warum gibt das Typenschild die abgegebene Leistung an?

:::lösung
1. $P_1 = \tfrac{11\ \text{kW}}{0{,}89} = 12{,}36\ \text{kW}$, $I = \tfrac{P_1}{\sqrt3 \cdot 400\ \text{V} \cdot 0{,}85} = 21{,}0\ \text{A}$, $S = 14{,}5\ \text{kVA}$, $Q = 7{,}66\ \text{kvar}$
2. Sie ist die mechanische Leistung an der Welle, die für den Antrieb zählt.
:::

## Aufgabe 7 – Herd am Drehstrom

Ein Herd hat drei Heizkörper mit je 26,5 Ω.

1. Berechne die Gesamtleistung in Stern an 400/230 V.
2. Ein Monteur klemmt versehentlich in Dreieck an. Welche Leistung entsteht?
3. Im Dreieck fällt ein Außenleiter aus. Wie groß ist die Leistung jetzt?

:::lösung
1. $P = 3 \cdot \tfrac{(230\ \text{V})^2}{26{,}5\ \Omega} = 5{,}99\ \text{kW}$
2. $P = 3 \cdot \tfrac{(400\ \text{V})^2}{26{,}5\ \Omega} = 18{,}1\ \text{kW}$ – dreimal so viel, Überlastung.
3. Ein Heizkörper liegt voll an 400 V, zwei in Reihe an 400 V: Leistung halbiert auf 9,06 kW.
:::
