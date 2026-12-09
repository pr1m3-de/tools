---
titel: Übung Kompensation – fit für die Klassenarbeit
stufe: mittel
beschreibung: Zehn typische Prüfungsaufgaben mit Rechenweg: Leistungen, Leistungsdreieck, Laständerung, Kondensatorleistung bei mehreren Motoren, Kapazität in Stern und Dreieck, Strom, Leitungsquerschnitt, Blindarbeitskosten und Netzqualität.
---
# Übung Kompensation – fit für die Klassenarbeit

Name: ___  Datum: ___

Formeln: $P = U I \cos\varphi$; $P = \sqrt{3}\, U I \cos\varphi$; $S = \sqrt{P^2 + Q^2}$; $P_\text{zu} = \dfrac{P_\text{ab}}{\eta}$; $Q_C = P (\tan\varphi_1 - \tan\varphi_2)$; $C = \dfrac{Q_C}{\omega U^2}$; $C_\Delta = \dfrac{C}{3}$; $I_\text{b} \le I_\text{n} \le I_\text{z}$; $W_\text{bl} = Q \cdot t$

Netz: 230 V bzw. 400 V, 50 Hz. Erst die Formel, dann mit Einheiten einsetzen, Ergebnis mit Einheit.

## Aufgabe 1 – Leistungen einphasig

Ein Motor nimmt an 230 V den Strom 9,3 A bei $\cos\varphi = 0{,}68$ auf.

1. Berechne die Wirkleistung.
2. Berechne die Blindleistung.

:::lösung
1. $P = 230\ \text{V} \cdot 9{,}3\ \text{A} \cdot 0{,}68 \approx 1455\ \text{W}$
2. $\varphi = \cos^{-1} 0{,}68 = 47{,}16°$, $\sin\varphi = 0{,}7332$; $Q = 230\ \text{V} \cdot 9{,}3\ \text{A} \cdot 0{,}7332 \approx 1568\ \text{var}$
:::

## Aufgabe 2 – Leistungsdreieck

Eine Anlage nimmt $P = 6{,}2\ \text{kW}$ und $Q = 5{,}1\ \text{kvar}$ auf.

1. Berechne die Scheinleistung.
2. Berechne den Wirkfaktor.

:::lösung
1. $S = \sqrt{(6{,}2\ \text{kW})^2 + (5{,}1\ \text{kvar})^2} \approx 8{,}03\ \text{kVA}$
2. $\cos\varphi = \dfrac{6{,}2\ \text{kW}}{8{,}03\ \text{kVA}} \approx 0{,}77$
:::

## Aufgabe 3 – Laständerung bei gleicher Kompensation

Eine kompensierte Anlage arbeitet mit 20,5 kW bei $\cos\varphi_1 = 0{,}91$. Die Wirkleistung steigt auf 28,0 kW, die Blindleistung bleibt gleich.

1. Berechne die Blindleistung.
2. Berechne den neuen Wirkfaktor.

:::lösung
1. $S_1 = \dfrac{20{,}5\ \text{kW}}{0{,}91} \approx 22{,}53\ \text{kVA}$; $Q = \sqrt{S_1^2 - P_1^2} \approx 9{,}34\ \text{kvar}$
2. $S_2 = \sqrt{(28{,}0\ \text{kW})^2 + (9{,}34\ \text{kvar})^2} \approx 29{,}52\ \text{kVA}$; $\cos\varphi_2 = \dfrac{28{,}0}{29{,}52} \approx 0{,}95$
:::

## Aufgabe 4 – Mehrere gleiche Motoren

Vier gleiche Drehstrommotoren, Typenschild je 2,2 kW, $\eta = 0{,}84$, $\cos\varphi = 0{,}74$, sollen gemeinsam auf 0,93 kompensiert werden.

1. Berechne die aufgenommene Wirkleistung aller Motoren.
2. Berechne die Kondensatorleistung.

:::lösung
1. $P_\text{zu} = \dfrac{2{,}2\ \text{kW}}{0{,}84} \approx 2{,}619\ \text{kW}$ je Motor; $P = 4 \cdot 2{,}619\ \text{kW} \approx 10{,}48\ \text{kW}$
2. $\tan\varphi_1 = 0{,}9089$, $\tan\varphi_2 = 0{,}3952$; $Q_C = 10{,}48\ \text{kW} \cdot (0{,}9089 - 0{,}3952) \approx 5{,}38\ \text{kvar}$
:::

## Aufgabe 5 – Kondensatorleistung

Eine Anlage mit 12,5 kW soll von $\cos\varphi_1 = 0{,}70$ auf $\cos\varphi_2 = 0{,}95$ kompensiert werden.

1. Berechne beide Winkel und Tangenswerte.
2. Berechne $Q_C$.

:::lösung
1. $\varphi_1 = 45{,}57°$, $\tan\varphi_1 = 1{,}0202$; $\varphi_2 = 18{,}19°$, $\tan\varphi_2 = 0{,}3287$
2. $Q_C = 12{,}5\ \text{kW} \cdot (1{,}0202 - 0{,}3287) \approx 8{,}64\ \text{kvar}$
:::

## Aufgabe 6 – Kapazität

1. Ein Kondensator an 230 V soll 920 var liefern. Berechne seine Kapazität.
2. Eine Batterie aus drei Kondensatoren soll an 400 V die Blindleistung 22 kvar liefern. Berechne die Kapazität je Kondensator in Dreieck und in Stern.

:::lösung
1. $C = \dfrac{920\ \text{var}}{314{,}16\ \text{s}^{-1} \cdot (230\ \text{V})^2} \approx 55{,}4\ \mu\text{F}$
2. $C = \dfrac{22\,000\ \text{var}}{314{,}16\ \text{s}^{-1} \cdot (400\ \text{V})^2} \approx 437{,}7\ \mu\text{F}$; $C_\Delta \approx 145{,}9\ \mu\text{F}$; $C_\text{Y} \approx 437{,}7\ \mu\text{F}$ (dreimal so viel)
:::

## Aufgabe 7 – Strom vorher und nachher

Eine Drehstromanlage (400 V) nimmt 9,5 kW bei $\cos\varphi_1 = 0{,}67$ auf und wird auf $\cos\varphi_2 = 0{,}94$ kompensiert.

1. Berechne den Strom vorher und nachher.
2. Um wie viel Prozent sinkt der Strom?

:::lösung
1. $I_1 = \dfrac{9500\ \text{W}}{\sqrt{3} \cdot 400\ \text{V} \cdot 0{,}67} \approx 20{,}5\ \text{A}$; $I_2 = \dfrac{9500\ \text{W}}{\sqrt{3} \cdot 400\ \text{V} \cdot 0{,}94} \approx 14{,}6\ \text{A}$
2. um etwa 29 %
:::

## Aufgabe 8 – Leitungsquerschnitt nach der Kompensation

Ein Drehstrommotor nimmt 18 kW auf und wird von 0,72 auf 0,96 kompensiert. Kupferleitung, Verlegeart B2, 30 °C, 3 belastete Adern, Schutz durch Leitungsschutzschalter (Normwerte 16, 20, 25, 32, 40, 50, 63 A).

| Querschnitt | $I_\text{z}$ bei B2, 3 belastete Adern, 30 °C |
|---|---:|
| 2,5 mm² | 20 A |
| 4 mm² | 27 A |
| 6 mm² | 34 A |
| 10 mm² | 46 A |
| 16 mm² | 62 A |

1. Berechne den Betriebsstrom nach der Kompensation und wähle den Schutzschalter.
2. Bestimme den Mindestquerschnitt.
3. Welcher Querschnitt wäre ohne Kompensation nötig?

:::lösung
1. $I_\text{b} = \dfrac{18\,000\ \text{W}}{\sqrt{3} \cdot 400\ \text{V} \cdot 0{,}96} \approx 27{,}1\ \text{A}$; $I_\text{n} = 32\ \text{A}$
2. 4 mm² hat nur 27 A < 32 A; 6 mm² hat 34 A. $27{,}1\ \text{A} \le 32\ \text{A} \le 34\ \text{A}$, also 6 mm².
3. $I_\text{b} \approx 36{,}1\ \text{A}$, $I_\text{n} = 40\ \text{A}$, also 10 mm².
:::

## Aufgabe 9 – Kosten der Blindarbeit

Ein Betrieb nimmt im Mittel 540 kvar auf, an 23 Tagen je 10 h. Die Blindarbeit kostet 2,2 ct/kvarh (Annahme).

1. Berechne die Blindarbeit im Monat.
2. Berechne die Kosten.

:::lösung
1. $t = 23 \cdot 10\ \text{h} = 230\ \text{h}$; $W_\text{bl} = 540\ \text{kvar} \cdot 230\ \text{h} = 124\,200\ \text{kvarh}$
2. $124\,200\ \text{kvarh} \cdot 2{,}2\ \text{ct/kvarh} = 273\,240\ \text{ct} = 2732{,}40\ €$
:::

## Aufgabe 10 – Verständnis und Netzqualität

1. Welche Frequenz hat die 7. Harmonische?
2. Warum werden Kompensationsanlagen heute meist verdrosselt?
3. Was passiert bei Überkompensation?
4. Wozu dienen Entladewiderstände?

:::lösung
1. $7 \cdot 50\ \text{Hz} = 350\ \text{Hz}$
2. Ohne Drossel kann der Kondensator mit der Netzinduktivität bei einer Oberschwingung in Resonanz geraten und sie verstärken. Die Drossel legt die Resonanz darunter (bei 7 % auf 189 Hz) und schützt auch Rundsteuersignale.
3. Die Anlage wirkt kapazitiv, die Blindleistung fließt wieder über die Leitung, der Strom steigt.
4. Sie entladen die Kondensatoren nach dem Abschalten in 60 s auf unter 50 V.
:::
