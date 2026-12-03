---
titel: Kompensationsarten, Drehstrom und Netzqualität
stufe: schwer
beschreibung: Einzel-, Gruppen- und Zentralkompensation, Kondensatoren in Stern und Dreieck, Oberschwingungen und THD-Wert, Resonanz mit dem Netz und verdrosselte Anlagen, gemischte Prüfungsübung.
---
# Kompensationsarten, Drehstrom und Netzqualität

Name: ___  Datum: ___

Formeln: $Q_C = P (\tan\varphi_1 - \tan\varphi_2)$ · Dreieck: $C_\Delta = \dfrac{Q_C}{3 \omega U^2}$ · Stern: $C_\text{Y} = \dfrac{Q_C}{\omega U^2} = 3\,C_\Delta$ · $\text{THD} = \dfrac{\sqrt{I_3^2 + I_5^2 + I_7^2 + \dots}}{I_1}$ · $f_\text{r} \approx f \sqrt{\dfrac{S_\text{k}}{Q_C}}$

## Aufgabe 1 – Kompensationsarten

Ordne zu und nenne je einen Vorteil und einen Nachteil: Einzelkompensation · Gruppenkompensation · Zentralkompensation mit Regler.

:::lösung
Einzel: Kondensator direkt am Verbraucher, schaltet mit ihm – entlastet alle Leitungen, aber viele Kondensatoren, schlecht ausgenutzt. Gruppe: ein Kondensator für mehrere Verbraucher an einer Verteilung – weniger Aufwand, Zuleitungen der Einzelgeräte nicht entlastet. Zentral: geregelte Anlage am Hauptverteiler, Stufen nach Bedarf – gute Ausnutzung, keine Überkompensation, aber das innere Netz bleibt belastet.
:::

## Aufgabe 2 – Gruppenkompensation

An einer Unterverteilung (400 V) laufen drei Motoren gleichzeitig: 7,5 kW bei 0,82; 4 kW bei 0,78; 11 kW bei 0,85 (aufgenommene Leistungen).

1. Berechne die gesamte Wirk- und Blindleistung und den Wirkfaktor.
2. Berechne die Kondensatorleistung für 0,95.

:::lösung
1. $Q$: 5,24 + 3,21 + 6,82 = 15,26 kvar; $P = 22{,}5\ \text{kW}$; $\cos\varphi = \tfrac{22{,}5}{\sqrt{22{,}5^2 + 15{,}26^2}} = 0{,}83$
2. $Q_C = 15{,}26\ \text{kvar} - 22{,}5\ \text{kW} \cdot 0{,}329 = 7{,}87\ \text{kvar}$
:::

## Aufgabe 3 – Kondensatoren im Drehstromnetz

Eine Anlage mit 45 kW wird an 400 V/50 Hz von 0,68 auf 0,95 kompensiert.

1. Berechne $Q_C$.
2. Berechne die Kapazität je Kondensator in Dreieck und in Stern.
3. Warum schaltet man fast immer in Dreieck?
4. Berechne den Netzstrom vorher und nachher.

:::lösung
1. $Q_C = 45\ \text{kW} \cdot (1{,}078 - 0{,}329) = 33{,}7\ \text{kvar}$
2. $C_\Delta = \dfrac{33{,}7\ \text{kvar}}{3 \cdot 314{,}16 \cdot (400\ \text{V})^2} = 224\ \mu\text{F}$; $C_\text{Y} = 671\ \mu\text{F}$
3. Im Dreieck liegt die volle Leiterspannung an: Für dieselbe Blindleistung reicht ein Drittel der Kapazität.
4. 95,5 A → 68,4 A
:::

## Aufgabe 4 – Oberschwingungen

Ein Frequenzumrichter zieht 16 A Grundschwingung, dazu 4 A (3.), 2,5 A (5.) und 1,2 A (7. Harmonische).

1. Berechne den THD-Wert und den Gesamteffektivwert.
2. Nenne drei Verursacher von Oberschwingungen.
3. Warum sind Oberschwingungen für Kondensatoren gefährlich?

:::lösung
1. $\text{THD} = \tfrac{\sqrt{16 + 6{,}25 + 1{,}44}}{16} = 30{,}4\ \%$; $I = \sqrt{16^2 + 4^2 + 2{,}5^2 + 1{,}2^2}\ \text{A} = 16{,}7\ \text{A}$
2. Frequenzumrichter, Schaltnetzteile, LED-Treiber, Phasenanschnittdimmer, USV.
3. $X_C$ sinkt mit steigender Frequenz: Oberschwingungsströme fließen bevorzugt in den Kondensator und überlasten ihn.
:::

## Aufgabe 5 – Resonanz mit dem Netz

Ein Netz hat an der Sammelschiene eine Kurzschlussleistung von 10 MVA.

1. Bei welcher Frequenz liegt die Resonanz mit 400 kvar und mit 100 kvar Kondensatorleistung?
2. Warum ist der erste Fall gefährlich?
3. Eine Anlage ist mit 7 % verdrosselt. Wo liegt ihre Reihenresonanz und warum hilft das?

:::lösung
1. $f_\text{r} = 50\ \text{Hz} \cdot \sqrt{\tfrac{10\,000}{400}} = 250\ \text{Hz}$; mit 100 kvar: 500 Hz.
2. 250 Hz ist die 5. Harmonische, die im Netz fast immer vorhanden ist: starke Ströme und Spannungsüberhöhung.
3. $f_\text{r} = \tfrac{50\ \text{Hz}}{\sqrt{0{,}07}} = 189\ \text{Hz}$ – unter der 5. Harmonischen; für alle Oberschwingungen wirkt die Anlage induktiv und kann nicht mit dem Netz in Resonanz geraten.
:::

## Aufgabe 6 – Prüfungsübung

Eine Werkstatt hat einen Leistungsmesser mit 28 kW und einen Strommesser mit 52 A an 400 V.

1. Berechne $S$, $\cos\varphi$ und $Q$.
2. Berechne die Kondensatorleistung für 0,95 und die Kapazität je Strang in Dreieck.
3. Wie groß ist der Strom danach?

:::lösung
1. $S = \sqrt3 \cdot 400\ \text{V} \cdot 52\ \text{A} = 36{,}0\ \text{kVA}$, $\cos\varphi = 0{,}777$, $Q = 22{,}7\ \text{kvar}$
2. $Q_C = 22{,}7 - 28 \cdot 0{,}329 = 13{,}5\ \text{kvar}$; $C_\Delta = 89\ \mu\text{F}$
3. $I = \tfrac{28\ \text{kW}}{\sqrt3 \cdot 400\ \text{V} \cdot 0{,}95} = 42{,}5\ \text{A}$
:::
