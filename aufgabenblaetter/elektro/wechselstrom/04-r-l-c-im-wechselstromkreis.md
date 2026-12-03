---
titel: R, L und C im Wechselstromkreis
stufe: mittel
beschreibung: Wirkwiderstand, induktiver und kapazitiver Blindwiderstand, Phasenlage von Strom und Spannung, Abhängigkeit von der Frequenz und Vergleich der drei Bauteile.
---
# R, L und C im Wechselstromkreis

Name: ___  Datum: ___

Formeln: $R = \dfrac{U}{I}$ · $X_L = 2\pi f L$ · $X_C = \dfrac{1}{2\pi f C}$ · $X = \dfrac{U}{I}$ · Blindleistung $Q = U \cdot I$ in var

## Aufgabe 1 – Wirkwiderstand

Ein Heizwiderstand von 46 Ω liegt an 230 V/50 Hz.

1. Berechne Strom und Leistung.
2. Wie liegen Strom und Spannung zueinander? Zeichne Zeiger- und Liniendiagramm.
3. Wie ändert sich der Strom bei 60 Hz?

:::lösung
1. $I = 5\ \text{A}$, $P = 1150\ \text{W}$
2. In Phase, $\varphi = 0°$.
3. Gar nicht: $R$ hängt nicht von der Frequenz ab.
:::

## Aufgabe 2 – Spule

Eine ideale Spule mit 0,35 H liegt an 230 V/50 Hz.

1. Berechne $X_L$, den Strom und die Blindleistung.
2. Welche Größe eilt vor und um wie viel?
3. Warum nimmt eine ideale Spule keine Wirkleistung auf?

:::lösung
1. $X_L = 2\pi \cdot 50\ \text{Hz} \cdot 0{,}35\ \text{H} = 110\ \Omega$, $I = 2{,}09\ \text{A}$, $Q_L = 481\ \text{var}$
2. Die Spannung eilt dem Strom um 90° voraus („Induktivität: Strom kommt zu spät“).
3. Sie nimmt in einer Viertelperiode Energie für das Magnetfeld auf und gibt sie in der nächsten zurück.
:::

## Aufgabe 3 – Induktivität bestimmen

An einer Spule (Widerstand vernachlässigbar) misst man bei 24 V/50 Hz einen Strom von 150 mA. Berechne $X_L$ und $L$.

:::lösung
$X_L = \dfrac{24\ \text{V}}{0{,}15\ \text{A}} = 160\ \Omega$, $L = \dfrac{X_L}{2\pi f} = 0{,}509\ \text{H}$
:::

## Aufgabe 4 – Kondensator

Ein Kondensator mit 10 µF liegt an 230 V/50 Hz.

1. Berechne $X_C$, den Strom und die Blindleistung.
2. Welche Größe eilt vor?
3. Welche Kapazität lässt bei 230 V/50 Hz einen Strom von 0,5 A fließen?

:::lösung
1. $X_C = \dfrac{1}{2\pi \cdot 50\ \text{Hz} \cdot 10\ \mu\text{F}} = 318\ \Omega$, $I = 0{,}72\ \text{A}$, $Q_C = 166\ \text{var}$
2. Der Strom eilt der Spannung um 90° voraus.
3. $X_C = 460\ \Omega$, $C = \dfrac{1}{2\pi f X_C} = 6{,}92\ \mu\text{F}$
:::

## Aufgabe 5 – Frequenzabhängigkeit

Berechne für 25 Hz, 50 Hz, 100 Hz und 200 Hz den Blindwiderstand einer Spule mit 0,35 H und eines Kondensators mit 4,7 µF. Skizziere beide Verläufe über $f$.

| $f$ | 25 Hz | 50 Hz | 100 Hz | 200 Hz |
|---|---|---|---|---|
| $X_L$ | ___ | ___ | ___ | ___ |
| $X_C$ | ___ | ___ | ___ | ___ |

:::lösung
$X_L$: 55 Ω · 110 Ω · 220 Ω · 440 Ω (Gerade durch den Nullpunkt, proportional zu $f$). $X_C$: 1355 Ω · 677 Ω · 339 Ω · 169 Ω (Hyperbel, umgekehrt proportional zu $f$).
:::

## Aufgabe 6 – Vergleich

Ergänze für R, L und C: Phasenverschiebung · Verhalten bei Gleichstrom · Verhalten bei sehr hoher Frequenz · Leistungsart.

:::lösung
R: 0°, wirkt wie bei Wechselstrom, bleibt gleich, Wirkleistung. L: $u$ eilt 90° vor, wirkt wie ein Leiter (nur Drahtwiderstand), sperrt, induktive Blindleistung. C: $i$ eilt 90° vor, sperrt, wirkt wie ein Kurzschluss, kapazitive Blindleistung.
:::
