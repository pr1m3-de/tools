---
titel: Hydraulischer Widder – Fördermenge und Auslegung
stufe: mittel
beschreibung: Funktion der Rammpumpe, Fördermenge und Wirkungsgrad, Formel von Eytelwein, Druckstoß nach Joukowsky und eine kleine Anlage für eine Viehtränke.
---
# Hydraulischer Widder – Fördermenge und Auslegung

Name: ___  Datum: ___

Benötigte Formeln: $q = \eta \cdot Q \cdot \dfrac{h}{H}$, $\eta = 0{,}258 \cdot \sqrt{12{,}8 - \dfrac{H}{h}}$, $\Delta p = \rho \cdot a \cdot \Delta v$, $\Delta h = \dfrac{a \cdot \Delta v}{g}$, $V_\text{L} = 20 \ldots 50 \cdot \dfrac{q}{n}$

Zum Ausprobieren: [Hydraulischer Widder](../../../sanitaer/hydraulischer-widder.html)

## Aufgabe 1 – Funktion

1. Bringe in die richtige Reihenfolge: Druckventil öffnet – Wasser läuft am Stoßventil ab und wird schneller – Stoßventil fällt wieder auf – Stoßventil schlägt zu.
2. Woher kommt die Energie zum Heben?
3. Welche Aufgabe hat der Windkessel?

:::lösung
1. Wasser wird schneller, Stoßventil schlägt zu, Druckventil öffnet, Stoßventil fällt wieder auf.
2. Aus dem Gefälle: Viel Wasser fällt ein kleines Stück und hebt wenig Wasser ein großes Stück.
3. Das Luftpolster fängt den Stoß auf und drückt das Wasser zwischen den Schlägen gleichmäßig nach oben.
:::

## Aufgabe 2 – Fördermenge

Zulauf 40 l/min, Fallhöhe 2 m, Förderhöhe 15 m, Wirkungsgrad 60 %.

1. Berechne die Fördermenge in l/min.
2. Wie viel Wasser kommt am Tag oben an?
3. Wie viel Wasser läuft je Minute am Widder ab?

:::lösung
1. $q = 0{,}6 \cdot 40 \cdot \dfrac{2}{15} = 3{,}2\ \tfrac{\text{l}}{\text{min}}$
2. $3{,}2 \cdot 1440 = 4608\ \text{l}$
3. $40 - 3{,}2 = 36{,}8\ \tfrac{\text{l}}{\text{min}}$
:::

## Aufgabe 3 – Wirkungsgrad messen

Ein Eimer mit 10 l ist am Zulauf in 8 s voll. Oben laufen in 4 min 12 l aus. Fallhöhe 2,5 m, Förderhöhe 30 m.

1. Berechne Zulauf und Fördermenge in l/min.
2. Berechne den Wirkungsgrad.

:::lösung
1. $Q = \dfrac{10}{8} \cdot 60 = 75\ \tfrac{\text{l}}{\text{min}}$, $q = \dfrac{12}{4} = 3\ \tfrac{\text{l}}{\text{min}}$
2. $\eta = \dfrac{q \cdot H}{Q \cdot h} = \dfrac{3 \cdot 30}{75 \cdot 2{,}5} = 0{,}48 = 48\ \%$
:::

## Aufgabe 4 – Wirkungsgrad nach Eytelwein

Zulauf 60 l/min, Fallhöhe 2,5 m.

1. Berechne Wirkungsgrad und Fördermenge für 10 m Förderhöhe.
2. Wiederhole die Rechnung für 25 m.
3. Bis zu welcher Förderhöhe gilt die Formel hier?

:::lösung
1. $\dfrac{H}{h} = 4$, $\eta = 0{,}258 \cdot \sqrt{8{,}8} = 0{,}765$, $q = 0{,}765 \cdot \dfrac{60}{4} = 11{,}5\ \tfrac{\text{l}}{\text{min}}$
2. $\dfrac{H}{h} = 10$, $\eta = 0{,}258 \cdot \sqrt{2{,}8} = 0{,}432$, $q = 0{,}432 \cdot \dfrac{60}{10} = 2{,}6\ \tfrac{\text{l}}{\text{min}}$
3. $H = 12{,}8 \cdot 2{,}5 = 32\ \text{m}$; dort wird der Wirkungsgrad null.
:::

## Aufgabe 5 – Stahl oder PE?

Beim Schließen des Stoßventils fließt das Wasser mit 1,4 m/s. Die Druckwelle läuft im Stahlrohr mit 1300 m/s, im PE-Rohr mit 300 m/s. Fallhöhe 3 m, Förderhöhe 40 m.

1. Berechne den Druckstoß in bar für beide Rohre.
2. Rechne beide in eine Wasserhöhe um.
3. Welches Rohr ist besser geeignet?

:::lösung
1. Stahl: $\Delta p = 1000 \cdot 1300 \cdot 1{,}4 = 1{,}82 \cdot 10^6\ \text{Pa} = 18{,}2\ \text{bar}$; PE: $4{,}2\ \text{bar}$
2. Stahl: $\Delta h = \dfrac{1300 \cdot 1{,}4}{9{,}81} = 186\ \text{m}$; PE: $43\ \text{m}$
3. Stahl. Mit PE sind höchstens etwa $3 + 43 = 46\ \text{m}$ erreichbar, das liegt nur knapp über den nötigen 40 m.
:::

## Aufgabe 6 – Viehtränke

Eine Weide braucht 3000 l Wasser am Tag und liegt 24 m über dem Widder. Der Bach liefert 2 m Fallhöhe, der Wirkungsgrad wird mit 50 % angesetzt. Die Triebleitung hat 40 mm Innendurchmesser, der Widder schlägt 50-mal je Minute.

1. Welcher Zulauf ist nötig?
2. In welchem Bereich darf die Länge der Triebleitung liegen (mindestens $5h$, $L/D$ zwischen 150 und 1000)?
3. Wie groß soll das Luftpolster im Windkessel sein?
4. Was ist vor dem Bau rechtlich zu klären?

:::lösung
1. $q = \dfrac{3000}{1440} = 2{,}08\ \tfrac{\text{l}}{\text{min}}$, $Q = \dfrac{q \cdot H}{\eta \cdot h} = \dfrac{2{,}08 \cdot 24}{0{,}5 \cdot 2} = 50\ \tfrac{\text{l}}{\text{min}}$
2. $5h = 10\ \text{m}$, $150 \cdot D = 6\ \text{m}$, $1000 \cdot D = 40\ \text{m}$: also 10 bis 40 m.
3. Je Schlag $\dfrac{2{,}08}{50} = 0{,}042\ \text{l}$, Luftpolster $0{,}8$ bis $2{,}1\ \text{l}$.
4. Ob die Wasserentnahme eine Erlaubnis braucht: Auskunft gibt die untere Wasserbehörde.
:::
