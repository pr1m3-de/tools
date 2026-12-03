---
titel: Schlupf, Typenschild, Anlassen und Motorschutz
stufe: mittel
beschreibung: Aufbau der Asynchronmaschine, Drehfelddrehzahl, Schlupf und Läuferfrequenz, Drehmoment aus Leistung und Drehzahl, Typenschild auswerten, Anlaufstrom, Stern-Dreieck-Anlauf, Sanftanlauf und Motorschutz.
---
# Schlupf, Typenschild, Anlassen und Motorschutz

Name: ___  Datum: ___

Formeln: $n_\text{s} = \dfrac{f \cdot 60}{p}$ · $s = \dfrac{n_\text{s} - n}{n_\text{s}}$ · $f_2 = s \cdot f$ · $M = \dfrac{P}{2\pi n}$ bzw. $M = \dfrac{9550 \cdot P_\text{kW}}{n_\text{min}}$ · $P_1 = \sqrt3 \cdot U \cdot I \cdot \cos\varphi$ · $\eta = \dfrac{P_2}{P_1}$

## Aufgabe 1 – Aufbau

1. Benenne die Hauptteile eines Käfigläufermotors und ihre Aufgaben.
2. Warum dreht der Läufer nie genau mit der Drehfelddrehzahl?

:::lösung
1. Ständer mit Blechpaket und Drehstromwicklung (erzeugt das Drehfeld), Käfigläufer aus Blechpaket mit kurzgeschlossenen Stäben (in ihm wird Strom induziert), Welle mit Lagern, Gehäuse mit Lüfter, Klemmenkasten.
2. Nur wenn sich Drehfeld und Läufer relativ zueinander bewegen, wird Spannung im Läufer induziert und ein Drehmoment entsteht.
:::

## Aufgabe 2 – Drehzahl und Schlupf

1. Berechne die Drehfelddrehzahl für 4 Pole an 50 Hz und für 6 Pole an 50 Hz.
2. Ein 6-poliger Motor läuft mit 960 1/min. Berechne Schlupf und Läuferfrequenz.
3. Ein 4-poliger Motor mit 3 % Schlupf läuft an einem Umrichter mit 60 Hz. Wie schnell dreht er?

:::lösung
1. 1500 1/min · 1000 1/min
2. $s = \tfrac{1000 - 960}{1000} = 4\ \%$, $f_2 = 0{,}04 \cdot 50\ \text{Hz} = 2\ \text{Hz}$
3. $n_\text{s} = 1800\ \tfrac{1}{\text{min}}$, $n = 1800 \cdot 0{,}97 = 1746\ \tfrac{1}{\text{min}}$
:::

## Aufgabe 3 – Typenschild auswerten

Typenschild: 3~ Mot · 400/690 V Δ/Y · 28,5/16,5 A · 15 kW · cos φ 0,86 · 1465 1/min · 50 Hz · $I_\text{A}/I_\text{N} = 7{,}2$ · $M_\text{A}/M_\text{N} = 2{,}4$

1. In welcher Schaltung läuft der Motor am 400-V-Netz?
2. Berechne die aufgenommene Leistung und den Wirkungsgrad.
3. Berechne Bemessungsmoment, Schlupf, Anlaufstrom und Anlaufmoment.

:::lösung
1. In Dreieck: Jeder Strang verträgt 400 V.
2. $P_1 = \sqrt3 \cdot 400\ \text{V} \cdot 28{,}5\ \text{A} \cdot 0{,}86 = 16{,}98\ \text{kW}$, $\eta = \tfrac{15}{16{,}98} = 88{,}3\ \%$
3. $M_\text{N} = \tfrac{9550 \cdot 15}{1465}\ \text{Nm} = 97{,}8\ \text{Nm}$, $s = 2{,}3\ \%$, $I_\text{A} = 205\ \text{A}$, $M_\text{A} = 235\ \text{Nm}$
:::

## Aufgabe 4 – Stern-Dreieck-Anlauf

Der Motor aus Aufgabe 3 wird in Stern angelassen.

1. Auf welchen Teil sinken Anlaufstrom und Anlaufmoment? Berechne beide.
2. Für welche Antriebe eignet sich das Verfahren, für welche nicht?
3. Nenne zwei andere Verfahren zum sanften Anlauf.

:::lösung
1. Auf ein Drittel: $I_\text{A} = 68{,}4\ \text{A}$, $M_\text{A} = 78{,}2\ \text{Nm}$
2. Gut für Lüfter, Pumpen und Maschinen, die ohne Last anlaufen; ungeeignet für Antriebe mit hohem Losbrechmoment (Förderband unter Last, Kompressor gegen Druck).
3. Sanftanlaufgerät (Spannung steigt langsam an), Frequenzumrichter.
:::

## Aufgabe 5 – Motorschutz

1. Auf welchen Wert stellt man das Motorschutzrelais beim Direktanlauf ein, auf welchen beim Stern-Dreieck-Anlauf, wenn es in den Strangleitungen liegt?
2. Was schützt ein Motorschutzschalter, was ein Thermistorschutz in der Wicklung zusätzlich?
3. Warum braucht man beim Motor eine Schutzeinrichtung, die beim Anlauf nicht auslöst?

:::lösung
1. Direkt: Bemessungsstrom 28,5 A. Stern-Dreieck im Strang: $\tfrac{28{,}5\ \text{A}}{\sqrt3} = 16{,}5\ \text{A}$.
2. Der Motorschutzschalter schützt vor Überlast und Kurzschluss über den Strom. Der Thermistor misst die Wicklungstemperatur direkt und erkennt auch schlechte Kühlung oder häufiges Schalten.
3. Der Anlaufstrom ist ein Vielfaches des Bemessungsstroms, aber kurz; eine träge Kennlinie lässt ihn zu und löst bei dauernder Überlast aus.
:::
