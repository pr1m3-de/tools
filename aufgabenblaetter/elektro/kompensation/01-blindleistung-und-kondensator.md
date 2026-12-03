---
titel: Blindleistung und Kondensator berechnen
stufe: mittel
beschreibung: Warum Blindleistung stört, Wirkfaktor und Blindarbeit, die drei Leistungen, Prinzip der Kompensation, Kondensatorleistung und Kapazität einphasig berechnen, Zielwirkfaktor und Überkompensation.
---
# Blindleistung und Kondensator berechnen

Name: ___  Datum: ___

Formeln: $\cos\varphi = \dfrac{P}{S}$ · $Q = \sqrt{S^2 - P^2}$ · $Q_C = P \cdot (\tan\varphi_1 - \tan\varphi_2)$ · $C = \dfrac{Q_C}{2\pi f \cdot U^2}$

## Aufgabe 1 – Warum Blindleistung stört

In einer Halle hängen Leuchten mit zusammen 2,4 kW an 230 V.

1. Berechne Scheinleistung und Strom bei $\cos\varphi = 0{,}5$ und bei $\cos\varphi = 0{,}95$.
2. Nenne drei Nachteile großer Blindleistung für Betrieb und Netz.
3. Welchen Wirkfaktor verlangt der Netzbetreiber in der Regel mindestens?

:::lösung
1. $S = 4800\ \text{VA}$, $I = 20{,}9\ \text{A}$ · $S = 2526\ \text{VA}$, $I = 11{,}0\ \text{A}$
2. Größere Ströme belasten Leitungen, Transformatoren und Generatoren; höhere Leitungsverluste und Spannungsfall; Kosten für Blindarbeit; größere Querschnitte und Schutzorgane.
3. Mindestens 0,9 (induktiv wie kapazitiv).
:::

## Aufgabe 2 – Blindarbeit auf der Rechnung

Ein Betrieb verbraucht im Monat 18 000 kWh Wirkarbeit und 14 400 kvarh Blindarbeit. Der Netzbetreiber berechnet die Blindarbeit, die 50 % der Wirkarbeit übersteigt, mit 1,2 ct/kvarh (Annahme).

1. Berechne den mittleren Wirkfaktor.
2. Berechne die bezahlte Blindarbeit und die Kosten.

:::lösung
1. $\tan\varphi = \tfrac{14\,400}{18\,000} = 0{,}8$, $\cos\varphi = 0{,}78$
2. Frei sind 9000 kvarh; bezahlt werden 5400 kvarh, also 64,80 € im Monat.
:::

## Aufgabe 3 – Prinzip

1. Warum hebt ein Kondensator die Blindleistung eines Motors teilweise auf? Zeichne das Stromdreieck vorher und nachher.
2. Ändert sich durch die Kompensation die Wirkleistung des Motors? Ändert sich der Strom im Motor selbst?

:::lösung
1. Der Kondensatorstrom eilt der Spannung um 90° vor, der Blindstrom des Motors eilt 90° nach; beide sind gegenphasig und heben sich teilweise auf. Der Netzstrom wird kleiner.
2. Nein, die Wirkleistung bleibt gleich. Auch der Motorstrom bleibt gleich; nur die Zuleitung vor dem Kondensator wird entlastet.
:::

## Aufgabe 4 – Kondensator für einen Motor

Ein Wechselstrommotor nimmt an 230 V/50 Hz eine Wirkleistung von 2,2 kW bei $\cos\varphi_1 = 0{,}72$ auf. Er soll auf $\cos\varphi_2 = 0{,}95$ kompensiert werden.

1. Berechne die Kondensatorleistung.
2. Berechne die Kapazität.
3. Berechne den Netzstrom vorher und nachher.

:::lösung
1. $\varphi_1 = 43{,}9°$, $\varphi_2 = 18{,}2°$; $Q_C = 2{,}2\ \text{kW} \cdot (0{,}964 - 0{,}329) = 1{,}40\ \text{kvar}$
2. $C = \dfrac{1397\ \text{var}}{314{,}16\ \tfrac{1}{\text{s}} \cdot (230\ \text{V})^2} = 84\ \mu\text{F}$
3. $I_1 = 13{,}3\ \text{A}$, $I_2 = 10{,}1\ \text{A}$
:::

## Aufgabe 5 – Warum nicht auf 1?

1. Warum kompensiert man meist nur auf 0,95 und nicht auf 1?
2. Ein Betrieb hat 40 kW und 20 kvar induktiv. Es wird ein Kondensator mit 30 kvar zugeschaltet. Berechne den neuen Wirkfaktor und gib die Art an.

:::lösung
1. Der Gewinn zwischen 0,95 und 1 ist klein, der Aufwand groß. Bei schwankender Last droht Überkompensation mit Spannungsanhebung und Resonanzgefahr.
2. $Q = -10\ \text{kvar}$, $\cos\varphi = \tfrac{40}{\sqrt{40^2 + 10^2}} = 0{,}97$ kapazitiv – überkompensiert.
:::
