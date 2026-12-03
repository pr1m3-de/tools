---
titel: Leiterwiderstand und Temperatur
stufe: mittel
beschreibung: Widerstand aus Werkstoff, Länge und Querschnitt, spezifischer Widerstand und Leitfähigkeit, Länge und Querschnitt berechnen, Kalt- und Heißleiter, Temperaturkoeffizient und Wicklungstemperatur.
---
# Leiterwiderstand und Temperatur

Name: ___  Datum: ___

Formeln: $R = \dfrac{\varrho \cdot l}{A} = \dfrac{l}{\gamma \cdot A}$, $\gamma = \dfrac{1}{\varrho}$ · $\Delta R = \alpha \cdot R_1 \cdot \Delta\vartheta$, $R_2 = R_1\,(1 + \alpha \cdot \Delta\vartheta)$, $\Delta\vartheta = \vartheta_2 - 20\ °\text{C}$

| Werkstoff | $\varrho_{20}$ in $\tfrac{\Omega \cdot \text{mm}^2}{\text{m}}$ | $\gamma_{20}$ in $\tfrac{\text{m}}{\Omega \cdot \text{mm}^2}$ | $\alpha_{20}$ in $\tfrac{1}{\text{K}}$ |
|---|---|---|---|
| Kupfer | 0,0178 | 56 | 0,0039 |
| Aluminium | 0,0278 | 36 | 0,0040 |
| Eisen | 0,10 | 10 | 0,0066 |
| Konstantan | 0,49 | 2,04 | ≈ 0 |

## Aufgabe 1 – Wovon hängt der Widerstand ab?

Ein Kupferdraht mit 1 m Länge und 1 mm² Querschnitt hat 0,0178 Ω.

1. Welchen Widerstand hat ein Kupferdraht mit 1 mm² bei 25 m und bei 50 m?
2. Welchen Widerstand hat der 50-m-Draht mit 2,5 mm²?
3. Ergänze mit „proportional“ oder „umgekehrt proportional“: $R$ ist zu $\varrho$ und $l$ ___, zu $A$ ___.

:::lösung
1. 0,445 Ω und 0,89 Ω – doppelte Länge, doppelter Widerstand.
2. $0{,}89\ \Omega : 2{,}5 = 0{,}356\ \Omega$ – größerer Querschnitt, kleinerer Widerstand.
3. proportional · umgekehrt proportional.
:::

## Aufgabe 2 – Aluminiumleitung

Berechne den Widerstand einer Aluminiumleitung mit 35 m Länge und 4 mm² Querschnitt. Führe die Einheitenkontrolle durch.

:::lösung
$[R] = \dfrac{\Omega \cdot \text{mm}^2 \cdot \text{m}}{\text{m} \cdot \text{mm}^2} = \Omega$; $R = \dfrac{0{,}0278 \cdot 35}{4}\ \Omega = 0{,}243\ \Omega$
:::

## Aufgabe 3 – Zuleitung zur Steckdose

Eine Steckdose ist 18 m vom Verteiler entfernt und mit 1,5 mm² Kupfer angeschlossen. Berechne den Widerstand von Hin- und Rückleiter zusammen.

:::lösung
Leiterlänge $l = 2 \cdot 18\ \text{m} = 36\ \text{m}$; $R = \dfrac{l}{\gamma \cdot A} = \dfrac{36\ \text{m}}{56\ \tfrac{\text{m}}{\Omega\,\text{mm}^2} \cdot 1{,}5\ \text{mm}^2} = 0{,}429\ \Omega$
:::

## Aufgabe 4 – Länge und Querschnitt bestimmen

1. Auf einer Spule ist Kupferdraht mit 0,5 mm². Man misst 3,2 Ω. Wie viel Draht ist auf der Spule?
2. Eine Aluminiumleitung von 120 m Länge soll höchstens 0,5 Ω haben. Welchen Querschnitt braucht sie mindestens, welchen Normquerschnitt wählst du (2,5 – 4 – 6 – 10 – 16 mm²)?

:::lösung
1. $l = R \cdot \gamma \cdot A = 3{,}2\ \Omega \cdot 56\ \tfrac{\text{m}}{\Omega\,\text{mm}^2} \cdot 0{,}5\ \text{mm}^2 = 89{,}6\ \text{m}$
2. $A = \dfrac{l}{\gamma \cdot R} = \dfrac{120}{36 \cdot 0{,}5}\ \text{mm}^2 = 6{,}67\ \text{mm}^2$ → 6 mm² ist zu klein, gewählt **10 mm²**.
:::

## Aufgabe 5 – Leitfähigkeit und Heizdraht

1. Berechne die Leitfähigkeit von Aluminium aus seinem spezifischen Widerstand.
2. Ein Heizwiderstand aus Konstantan mit 0,3 mm Durchmesser soll 25 Ω haben. Wie lang muss der Draht sein?
3. Warum nimmt man für Messwiderstände Konstantan?

:::lösung
1. $\gamma = \dfrac{1}{0{,}0278}\ \tfrac{\text{m}}{\Omega\,\text{mm}^2} = 35{,}97 \approx 36\ \tfrac{\text{m}}{\Omega\,\text{mm}^2}$
2. $A = \dfrac{\pi \cdot (0{,}3\ \text{mm})^2}{4} = 0{,}0707\ \text{mm}^2$; $l = \dfrac{R \cdot A}{\varrho} = \dfrac{25 \cdot 0{,}0707}{0{,}49}\ \text{m} = 3{,}61\ \text{m}$
3. Sein Widerstand ändert sich mit der Temperatur fast nicht ($\alpha \approx 0$).
:::

## Aufgabe 6 – Kaltleiter und Heißleiter

1. Ergänze: Stoffe, die kalt besser leiten, heißen ___ (PTC), Stoffe, die heiß besser leiten, heißen ___ (NTC). Metalle sind ___.
2. Eine Glühlampe hat kalt 75 Ω und heiß 880 Ω. Ist der Draht ein Kalt- oder ein Heißleiter? Was bedeutet das für den Einschaltstrom?
3. Nenne je eine Anwendung für NTC und PTC.

:::lösung
1. Kaltleiter · Heißleiter · Kaltleiter.
2. Kaltleiter (Widerstand steigt mit der Temperatur). Beim Einschalten ist der Strom etwa zwölfmal so groß wie im Betrieb.
3. NTC: Temperaturfühler, Einschaltstrombegrenzung. PTC: Motorschutzfühler in der Wicklung, selbstregelnde Heizung, Überstromschutz.
:::

## Aufgabe 7 – Wicklung wird warm

Eine Kupferwicklung hat bei 20 °C 45 Ω. Berechne ihren Widerstand bei 75 °C.

:::lösung
$\Delta\vartheta = 75\ °\text{C} - 20\ °\text{C} = 55\ \text{K}$; $\Delta R = 0{,}0039\ \tfrac{1}{\text{K}} \cdot 45\ \Omega \cdot 55\ \text{K} = 9{,}65\ \Omega$; $R_2 = 45\ \Omega + 9{,}65\ \Omega = 54{,}65\ \Omega$
:::

## Aufgabe 8 – Wie warm ist die Motorwicklung?

Die Kupferwicklung eines Motors hat kalt (20 °C) 12 Ω. Nach einer Stunde Betrieb misst man 14,6 Ω. Berechne die Wicklungstemperatur.

:::lösung
$\Delta\vartheta = \dfrac{R_2 - R_1}{R_1 \cdot \alpha} = \dfrac{14{,}6\ \Omega - 12\ \Omega}{12\ \Omega \cdot 0{,}0039\ \tfrac{1}{\text{K}}} = 55{,}6\ \text{K}$; $\vartheta_2 = 20\ °\text{C} + 55{,}6\ \text{K} = 75{,}6\ °\text{C}$
:::

## Aufgabe 9 – Welcher Werkstoff?

1. Ein Draht hat bei 20 °C 100 Ω und bei 76 °C 122,4 Ω. Berechne $\alpha$ und bestimme den Werkstoff.
2. Eine Aluminium-Freileitung hat bei 20 °C den Widerstand 2 Ω. Welchen Widerstand hat sie bei −20 °C?

:::lösung
1. $\alpha = \dfrac{\Delta R}{R_1 \cdot \Delta\vartheta} = \dfrac{22{,}4\ \Omega}{100\ \Omega \cdot 56\ \text{K}} = 0{,}0040\ \tfrac{1}{\text{K}}$ → Aluminium.
2. $\Delta\vartheta = -40\ \text{K}$; $R_2 = 2\ \Omega \cdot (1 + 0{,}004 \cdot (-40)) = 1{,}68\ \Omega$ – kalt leitet Metall besser.
:::
