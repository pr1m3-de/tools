---
titel: Energie, Leistung und Wirkungsgrad
stufe: mittel
beschreibung: Elektrische Arbeit W = U·I·t, Ws, Wh und kWh, Zähler und Stromkosten, Leistung mit P = U²/R und P = I²·R, Belastbarkeit und Leistungshyperbel, Verlustleistung, Wirkungsgrad und Gesamtwirkungsgrad.
---
# Energie, Leistung und Wirkungsgrad

Name: ___  Datum: ___

Formeln: $W = U \cdot I \cdot t = P \cdot t$ · $P = U \cdot I = \dfrac{U^2}{R} = I^2 \cdot R$ · $K = W \cdot k$ · $P_\text{v} = P_\text{zu} - P_\text{ab}$ · $\eta = \dfrac{P_\text{ab}}{P_\text{zu}}$ · $\eta_\text{ges} = \eta_1 \cdot \eta_2 \cdots$ · $1\ \text{kWh} = 3{,}6 \cdot 10^{6}\ \text{Ws}$

## Aufgabe 1 – Energie wird umgewandelt

1. Ergänze: Energie lässt sich nicht erzeugen, sondern nur ___. Die Umwandlung elektrischer Energie in eine andere Form heißt ___.
2. Erzeuger oder Verbraucher? Solarmodul · Elektromotor · Akku beim Laden · Akku beim Entladen · Brennstoffzelle · Wasserkocher

:::lösung
1. umwandeln · elektrische Arbeit.
2. Erzeuger: Solarmodul, Akku beim Entladen, Brennstoffzelle. Verbraucher: Elektromotor, Akku beim Laden, Wasserkocher.
:::

## Aufgabe 2 – Einheiten

1. 540 000 Ws = ___ Wh = ___ kWh
2. 2,5 kWh = ___ Ws = ___ MJ
3. Warum gilt 1 Wh = 3600 Ws?

:::lösung
1. 150 Wh = 0,15 kWh
2. 9 000 000 Ws = 9 MJ (1 Ws = 1 J)
3. 1 h = 3600 s.
:::

## Aufgabe 3 – Kühlschrank

Ein Kühlschrank nimmt an 230 V im Betrieb 0,6 A auf und läuft 8 Stunden am Tag. Der Arbeitspreis beträgt 0,34 €/kWh.

1. Berechne die Arbeit pro Tag in kWh.
2. Berechne die Kosten pro Tag und pro Jahr.

:::lösung
1. $W = 230\ \text{V} \cdot 0{,}6\ \text{A} \cdot 8\ \text{h} = 1104\ \text{Wh} = 1{,}104\ \text{kWh}$
2. $K = 1{,}104\ \text{kWh} \cdot 0{,}34\ \tfrac{€}{\text{kWh}} = 0{,}38\ €$ pro Tag, $\cdot 365 = 137\ €$ pro Jahr
:::

## Aufgabe 4 – Zählerstand

Am 1. des Monats steht der Zähler auf 18 432,6 kWh, am Monatsende auf 18 791,3 kWh. Berechne Verbrauch und Kosten bei 0,32 €/kWh. Wie ist das Messwerk des Zählers angeschlossen?

:::lösung
$W = 18\,791{,}3\ \text{kWh} - 18\,432{,}6\ \text{kWh} = 358{,}7\ \text{kWh}$; $K = 358{,}7 \cdot 0{,}32\ € = 114{,}78\ €$. Der Strompfad liegt wie ein Strommesser in Reihe, der Spannungspfad wie ein Spannungsmesser parallel.
:::

## Aufgabe 5 – Heizkabel

Ein Frostschutz-Heizkabel an 230 V setzt in 24 h 1,8 kWh um. Berechne Stromstärke und Widerstand.

:::lösung
$I = \dfrac{W}{U \cdot t} = \dfrac{1800\ \text{Wh}}{230\ \text{V} \cdot 24\ \text{h}} = 0{,}326\ \text{A}$; $R = \dfrac{U}{I} = \dfrac{230\ \text{V}}{0{,}326\ \text{A}} = 705\ \Omega$
:::

## Aufgabe 6 – Doppelte Spannung

Ein Widerstand von 100 Ω liegt nacheinander an 3 V, 6 V und 9 V.

1. Berechne jeweils Strom und Leistung.
2. Leite $P = \dfrac{U^2}{R}$ und $P = I^2 \cdot R$ aus $P = U \cdot I$ und dem Ohmschen Gesetz her.
3. Begründe mit der Formel, warum die Leistung bei doppelter Spannung viermal so groß wird.

:::lösung
1. 3 V: 30 mA, 0,09 W · 6 V: 60 mA, 0,36 W · 9 V: 90 mA, 0,81 W
2. $I = \tfrac{U}{R}$ einsetzen: $P = U \cdot \tfrac{U}{R} = \tfrac{U^2}{R}$. $U = R \cdot I$ einsetzen: $P = R \cdot I \cdot I = I^2 R$.
3. $(2U)^2 = 4U^2$: Der Zähler wird viermal so groß, $R$ bleibt gleich.
:::

## Aufgabe 7 – Belastbarkeit

1. Ein Widerstand 220 Ω ist mit 0,5 W belastbar. Berechne die höchste Spannung und den höchsten Strom.
2. Eine Halogenlampe 12 V/50 W: Berechne Strom und Widerstand im Betrieb.

:::lösung
1. $U_\text{max} = \sqrt{P \cdot R} = \sqrt{0{,}5\ \text{W} \cdot 220\ \Omega} = 10{,}5\ \text{V}$; $I_\text{max} = \sqrt{\tfrac{P}{R}} = \sqrt{\tfrac{0{,}5\ \text{W}}{220\ \Omega}} = 47{,}7\ \text{mA}$
2. $I = \tfrac{50\ \text{W}}{12\ \text{V}} = 4{,}17\ \text{A}$; $R = \tfrac{U^2}{P} = \tfrac{144\ \text{V}^2}{50\ \text{W}} = 2{,}88\ \Omega$
:::

## Aufgabe 8 – Leistungshyperbel

1. Berechne für eine Leistung von 4 W die Stromstärke bei 20 V, 40 V und 80 V und zeichne die Punkte in ein $I$-$U$-Schaubild. Wie heißt die Kurve?
2. Ein Widerstand 400 Ω ist mit 4 W belastbar. Zeichne seine Kennlinie ein und lies $U_\text{max}$ und $I_\text{max}$ am Schnittpunkt ab. Prüfe durch Rechnung.

:::lösung
1. 200 mA, 100 mA, 50 mA – Leistungshyperbel: An jedem Punkt ist $U \cdot I = 4\ \text{W}$.
2. Gerade durch den Ursprung (z. B. 40 V bei 100 mA). Schnittpunkt bei $U_\text{max} = \sqrt{4 \cdot 400}\ \text{V} = 40\ \text{V}$, $I_\text{max} = 100\ \text{mA}$. Unterhalb der Hyperbel ist der Widerstand sicher betrieben.
:::

## Aufgabe 9 – Motor

Ein Motor nimmt 1,2 kW auf und gibt an der Welle 0,95 kW ab.

1. Berechne Verlustleistung und Wirkungsgrad.
2. Wohin geht die Verlustleistung?

:::lösung
1. $P_\text{v} = 1200\ \text{W} - 950\ \text{W} = 250\ \text{W}$; $\eta = \tfrac{950}{1200} = 0{,}79 = 79\ \%$
2. In Wärme (Wicklung, Eisen, Lager- und Luftreibung, Lüfter).
:::

## Aufgabe 10 – Gesamtwirkungsgrad

1. Ein Netzteil ($\eta_1 = 0{,}88$) speist einen Motor ($\eta_2 = 0{,}80$). Berechne den Gesamtwirkungsgrad und die Leistung aus dem Netz, wenn der Motor 440 W abgibt.
2. Ein Wechselrichter mit 96 % bekommt von den Modulen 2350 W. Wie viel speist er ein?
3. Eine Pumpe soll 3 kW abgeben, ihr Wirkungsgrad ist 85 %. Berechne aufgenommene Leistung und Verluste.

:::lösung
1. $\eta = 0{,}88 \cdot 0{,}80 = 0{,}704$; $P_\text{zu} = \dfrac{440\ \text{W}}{0{,}704} = 625\ \text{W}$ – nicht die Summe, sondern das Produkt der Einzelwirkungsgrade.
2. $P_\text{ab} = 0{,}96 \cdot 2350\ \text{W} = 2256\ \text{W}$
3. $P_\text{zu} = \dfrac{3\ \text{kW}}{0{,}85} = 3{,}53\ \text{kW}$; $P_\text{v} = 0{,}53\ \text{kW}$
:::
