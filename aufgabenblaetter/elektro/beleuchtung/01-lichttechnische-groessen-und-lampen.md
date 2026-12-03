---
titel: Lichttechnische Größen und Lampen
stufe: mittel
beschreibung: Licht am Arbeitsplatz, Lichtstrom, Raumwinkel, Lichtstärke, Beleuchtungsstärke, Leuchtdichte, Lichtausbeute, Lichtfarbe und Farbwiedergabe, Temperaturstrahler, Gasentladungslampen und LED mit Vorwiderstand.
---
# Lichttechnische Größen und Lampen

Name: ___  Datum: ___

Formeln: $E = \dfrac{\Phi}{A}$ in lx; $\Omega = \dfrac{A_\text{K}}{r^2}$ in sr; $I = \dfrac{\Phi}{\Omega}$ in cd; $E = \dfrac{I}{r^2} \cos\alpha$; $L = \dfrac{I}{A}$ in $\tfrac{\text{cd}}{\text{m}^2}$; $\eta = \dfrac{\Phi}{P}$ in $\tfrac{\text{lm}}{\text{W}}$; Kegel: $\Omega = 2\pi (1 - \cos\tfrac{\vartheta}{2})$

## Aufgabe 1 – Licht am Arbeitsplatz

1. Nenne vier Gütemerkmale einer guten Arbeitsplatzbeleuchtung.
2. Ordne typische Wartungswerte der Beleuchtungsstärke zu: Büro · Verkehrsweg · Werkstatt für Grobarbeit · Feinmontage.

:::lösung
1. Ausreichende Beleuchtungsstärke, gleichmäßige Verteilung, Begrenzung der Blendung, passende Lichtfarbe, gute Farbwiedergabe, flimmerfreies Licht, Schattigkeit.
2. Büro 500 lx · Verkehrsweg 100 lx · Grobarbeit 300 lx · Feinmontage 750 bis 1000 lx (Richtwerte nach DIN EN 12464-1 und ASR A3.4)
:::

## Aufgabe 2 – Lichtstrom, Raumwinkel und Lichtstärke

1. Ein Strahler gibt 1200 lm gleichmäßig in einen Kegel mit 60° Öffnungswinkel ab. Berechne Raumwinkel und Lichtstärke.
2. Eine Lampe gibt 680 lm auf eine Tischfläche von 1,6 m². Berechne die mittlere Beleuchtungsstärke.

:::lösung
1. $\Omega = 2\pi (1 - \cos 30°) = 0{,}842\ \text{sr}$, $I = \tfrac{1200\ \text{lm}}{0{,}842\ \text{sr}} = 1426\ \text{cd}$
2. $E = \tfrac{680\ \text{lm}}{1{,}6\ \text{m}^2} = 425\ \text{lx}$
:::

## Aufgabe 3 – Entfernungsgesetz

1. Ein Strahler mit 1500 cd hängt 2,0 m über dem Tisch. Wie groß ist $E$ senkrecht darunter?
2. Ein Punkt liegt 2,6 m entfernt, das Licht fällt unter 30° zur Senkrechten auf. Berechne $E$.
3. In welchem Abstand erzeugt eine Lichtquelle mit 900 cd genau 150 lx (senkrecht)?

:::lösung
1. $E = \tfrac{1500\ \text{cd}}{(2\ \text{m})^2} = 375\ \text{lx}$
2. $E = \tfrac{1500\ \text{cd}}{(2{,}6\ \text{m})^2} \cdot \cos 30° = 192\ \text{lx}$
3. $r = \sqrt{\tfrac{900\ \text{cd}}{150\ \text{lx}}} = 2{,}45\ \text{m}$
:::

## Aufgabe 4 – Leuchtdichte und Lichtausbeute

1. Eine Leuchtfläche von 40 cm² hat 120 cd. Eine klare Lampe hat bei gleicher Lichtstärke 2,4 cm². Berechne beide Leuchtdichten. Welche blendet?
2. Berechne die Lichtausbeute: LED-Röhre 4200 lm bei 29 W · Glühlampe 806 lm bei 60 W · LED-Lampe 806 lm bei 8,5 W.

:::lösung
1. $3\ \tfrac{\text{cd}}{\text{cm}^2} = 30\,000\ \tfrac{\text{cd}}{\text{m}^2}$ und $50\ \tfrac{\text{cd}}{\text{cm}^2} = 500\,000\ \tfrac{\text{cd}}{\text{m}^2}$; die kleine Fläche blendet stärker.
2. 144,8 lm/W · 13,4 lm/W · 94,8 lm/W
:::

## Aufgabe 5 – Lichtfarbe und Farbwiedergabe

1. Ordne zu: 2700 K · 4000 K · 6500 K – warmweiß, neutralweiß, tageslichtweiß. Wo setzt man sie ein?
2. Was gibt der Farbwiedergabeindex $R_\text{a}$ an? Welcher Wert gilt mindestens für Büros?

:::lösung
1. 2700 K warmweiß (Wohnen, Gastronomie), 4000 K neutralweiß (Büro, Schule, Werkstatt), 6500 K tageslichtweiß (Prüfplätze, Farbkontrolle).
2. Wie natürlich Farben unter der Lampe im Vergleich zu einem Bezugslicht erscheinen (höchstens 100). Büros: mindestens 80.
:::

## Aufgabe 6 – Lampenarten

1. Erkläre das Prinzip von Temperaturstrahler, Gasentladungslampe und LED.
2. Warum braucht eine Gasentladungslampe ein Vorschaltgerät?
3. Drei weiße LEDs (je 3,1 V, 20 mA) liegen in Reihe an 24 V. Berechne Vorwiderstand und seine Leistung. Warum betreibt man Leistungs-LEDs besser mit Konstantstrom?

:::lösung
1. Temperaturstrahler: Glühwendel wird so heiß, dass sie leuchtet (viel Wärme). Gasentladung: Strom durch Gas oder Dampf regt Atome zum Leuchten an, oft UV, das ein Leuchtstoff umwandelt. LED: Halbleiter-Übergang gibt beim Rekombinieren Licht ab.
2. Die Entladung hat eine fallende Kennlinie; ohne Strombegrenzung würde der Strom unbegrenzt steigen. Dazu kommt die Zündung.
3. $R = \tfrac{24\ \text{V} - 9{,}3\ \text{V}}{0{,}02\ \text{A}} = 735\ \Omega$, $P = 0{,}29\ \text{W}$. Der LED-Strom hängt stark von Spannung und Temperatur ab; Konstantstrom hält Helligkeit und Lebensdauer stabil.
:::
