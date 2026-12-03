---
titel: Sinusgrößen – Entstehung, Kenngrößen, Effektivwert
stufe: leicht
beschreibung: Warum Wechselstrom, Erzeugung im Generator, Scheitelwert, Periodendauer und Frequenz, Bogenmaß und Kreisfrequenz, Augenblickswerte berechnen und der Effektivwert.
---
# Sinusgrößen – Entstehung, Kenngrößen, Effektivwert

Name: ___  Datum: ___

Formeln: $f = \dfrac{1}{T}$ · $\omega = 2\pi f$ · $\alpha = \omega t$ · $u = \hat u \cdot \sin\alpha$ · $U = \dfrac{\hat u}{\sqrt 2}$ · $\alpha_\text{rad} = \alpha_° \cdot \dfrac{\pi}{180°}$

## Aufgabe 1 – Warum Wechselstrom?

1. Nenne zwei Vorteile der Wechselspannung gegenüber Gleichspannung bei der Energieversorgung.
2. Eine Leitung mit 6 Ω Widerstand soll 150 MW übertragen. Berechne Strom und Leitungsverluste bei 110 kV und bei 380 kV (vereinfacht wie Gleichstrom).
3. Um welchen Faktor sinken die Verluste? Woran liegt das?

:::lösung
1. Sie lässt sich mit Transformatoren einfach umspannen; Generatoren erzeugen sie direkt; Drehfelder für Motoren lassen sich leicht erzeugen.
2. 110 kV: $I = \tfrac{150\ \text{MW}}{110\ \text{kV}} = 1364\ \text{A}$, $P_\text{V} = I^2 R = 11{,}2\ \text{MW}$ (7,4 %). 380 kV: $I = 395\ \text{A}$, $P_\text{V} = 0{,}93\ \text{MW}$ (0,6 %).
3. Etwa um den Faktor 12 $= (380/110)^2$: Die Verluste hängen vom Quadrat des Stroms ab.
:::

## Aufgabe 2 – Spannung im Generator

1. Eine Leiterschleife dreht sich gleichmäßig im Magnetfeld. Bei welcher Stellung ist die induzierte Spannung am größten, bei welcher null?
2. Wie ändert sich die Spannung, wenn die Schleife schneller dreht?

:::lösung
1. Am größten, wenn die Leiter die Feldlinien senkrecht schneiden (Schleifenebene parallel zu den Feldlinien); null, wenn sie sich parallel zu den Feldlinien bewegen (Schleife senkrecht zum Feld).
2. Scheitelwert und Frequenz werden größer.
:::

## Aufgabe 3 – Periodendauer und Frequenz

1. Berechne die Periodendauer: 50 Hz · 60 Hz · 16,7 Hz · 2,5 kHz
2. Berechne die Frequenz für $T = 0{,}4\ \text{ms}$.
3. Am Oszilloskop ist die Zeitablenkung 5 ms/Teilung; eine Periode ist 4 Teilungen lang. Bestimme $T$ und $f$.

:::lösung
1. 20 ms · 16,7 ms · 59,9 ms · 400 µs
2. $f = \dfrac{1}{0{,}4\ \text{ms}} = 2{,}5\ \text{kHz}$
3. $T = 4 \cdot 5\ \text{ms} = 20\ \text{ms}$, $f = 50\ \text{Hz}$
:::

## Aufgabe 4 – Bogenmaß und Kreisfrequenz

1. Rechne ins Bogenmaß um: 60° · 135° · 360°
2. Rechne in Grad um: 2,2 rad · 0,5 rad
3. Berechne die Kreisfrequenz für 50 Hz, 16,7 Hz und 400 Hz.
4. Welche Frequenz gehört zu $\omega = 942{,}5\ \tfrac{1}{\text{s}}$?

:::lösung
1. 1,047 rad · 2,356 rad · $2\pi = 6{,}283$ rad
2. 126,1° · 28,6°
3. 314,2 1/s · 104,9 1/s · 2513 1/s
4. $f = \dfrac{\omega}{2\pi} = 150\ \text{Hz}$
:::

## Aufgabe 5 – Augenblickswerte

1. Eine Netzspannung hat $\hat u = 325\ \text{V}$. Berechne den Augenblickswert bei 40° und bei 250°.
2. Eine Spannung mit $\hat u = 12\ \text{V}$ und 60 Hz: Welcher Winkel ist nach 3 ms erreicht und welcher Augenblickswert liegt dann an?
3. Ein Strom mit $\hat \imath = 8\ \text{mA}$: Wie groß ist $i$ bei 36°?
4. Bei 48° misst man 18 V. Wie groß ist der Scheitelwert?

:::lösung
1. $u = 325\ \text{V} \cdot \sin 40° = 208{,}9\ \text{V}$; bei 250°: $-305{,}4\ \text{V}$
2. $\alpha = 360° \cdot f \cdot t = 64{,}8°$, $u = 12\ \text{V} \cdot \sin 64{,}8° = 10{,}9\ \text{V}$
3. $i = 8\ \text{mA} \cdot \sin 36° = 4{,}7\ \text{mA}$
4. $\hat u = \dfrac{18\ \text{V}}{\sin 48°} = 24{,}2\ \text{V}$
:::

## Aufgabe 6 – Effektivwert

1. Was bedeutet der Effektivwert? Erkläre mit zwei gleichen Lampen.
2. Berechne: Scheitelwert von 230 V und 400 V · Effektivwert von 12 V Scheitelwert · Scheitelwert eines Stroms von 6,5 A
3. Ein Kondensator liegt an 230 V Wechselspannung. Für welche Spannung muss er mindestens ausgelegt sein? Wie groß ist die Spannung von Spitze zu Spitze?

:::lösung
1. Der Effektivwert ist die Gleichspannung, die in einem Widerstand dieselbe Leistung umsetzt: Eine Lampe an Gleichspannung $U$ leuchtet so hell wie eine an Wechselspannung mit dem Effektivwert $U$.
2. 325,3 V · 565,7 V · 8,49 V · 9,19 A
3. Mindestens für den Scheitelwert 325 V; von Spitze zu Spitze $2 \cdot 325\ \text{V} = 651\ \text{V}$.
:::
