---
titel: Leistung, Resonanz und Siebschaltungen
stufe: schwer
beschreibung: Wirk-, Blind- und Scheinleistung, Leistungsdreieck und Wirkfaktor, Reihen- und Parallelschwingkreis mit Resonanzfrequenz und Güte, RC-Tiefpass und Hochpass mit Grenzfrequenz.
---
# Leistung, Resonanz und Siebschaltungen

Name: ___  Datum: ___

Formeln: $S = U \cdot I$, $P = S \cos\varphi$, $Q = S \sin\varphi$, $S = \sqrt{P^2 + Q^2}$ · $f_0 = \dfrac{1}{2\pi\sqrt{LC}}$ · Reihenkreis: $Q_\text{G} = \dfrac{X_0}{R}$ · RC-Glied: $f_\text{g} = \dfrac{1}{2\pi R C}$

## Aufgabe 1 – Drei Leistungen

Ein Motor nimmt an 230 V einen Strom von 6,5 A bei $\cos\varphi = 0{,}78$ auf.

1. Berechne $S$, $P$, $Q$ und $\varphi$.
2. Welche Leistung misst der Zähler im Haushalt? Wofür ist $S$ wichtig?

:::lösung
1. $S = 1495\ \text{VA}$, $P = 1166\ \text{W}$, $Q = 936\ \text{var}$, $\varphi = 38{,}7°$
2. Die Wirkleistung. Nach $S$ bzw. dem Strom werden Leitungen, Sicherungen und Transformatoren bemessen.
:::

## Aufgabe 2 – Leistungsdreieck

Ein Gerät hat 1,8 kW Wirkleistung bei $\cos\varphi = 0{,}6$ an 230 V.

1. Berechne $S$, $Q$ und den Strom. Zeichne das Leistungsdreieck (500 W ≙ 1 cm).
2. Wie groß wäre der Strom bei $\cos\varphi = 1$?

:::lösung
1. $S = 3000\ \text{VA}$, $Q = 2400\ \text{var}$, $I = 13{,}0\ \text{A}$
2. $I = 7{,}83\ \text{A}$ – bei schlechtem Wirkfaktor fließt viel mehr Strom für dieselbe Wirkleistung.
:::

## Aufgabe 3 – Reihenschwingkreis

$L = 0{,}1\ \text{H}$, $C = 1\ \mu\text{F}$ und $R = 20\ \Omega$ liegen in Reihe an 10 V.

1. Berechne die Resonanzfrequenz, den Strom und $X_L = X_C$ bei Resonanz.
2. Berechne $U_L$ und die Güte. Was fällt auf?
3. Berechne $Z$ und $I$ bei 600 Hz.

:::lösung
1. $f_0 = 503\ \text{Hz}$, $I = \tfrac{10\ \text{V}}{20\ \Omega} = 0{,}5\ \text{A}$, $X_0 = 316\ \Omega$
2. $U_L = U_C = 158\ \text{V}$, $Q_\text{G} = 15{,}8$ – die Teilspannungen sind fast 16-mal so groß wie die angelegte Spannung (Spannungsresonanz).
3. $X_L = 377\ \Omega$, $X_C = 265\ \Omega$, $Z = 113{,}5\ \Omega$, $I = 88\ \text{mA}$
:::

## Aufgabe 4 – Parallelschwingkreis

$L = 20\ \text{mH}$ und $C = 470\ \text{nF}$ liegen parallel an 12 V.

1. Berechne $f_0$ und die Zweigströme bei Resonanz.
2. Wie verhält sich der Gesamtstrom bei Resonanz (ideale Bauteile)? Wofür nutzt man das?
3. Welche Kapazität braucht man mit derselben Spule für 1 kHz?

:::lösung
1. $f_0 = 1642\ \text{Hz}$, $X_L = X_C = 206\ \Omega$, $I_L = I_C = 58\ \text{mA}$
2. Er wird sehr klein, der Kreis sperrt (Stromresonanz). Sperrkreis, Filter, Rundsteuersignale.
3. $C = \dfrac{1}{(2\pi f)^2 L} = 1{,}27\ \mu\text{F}$
:::

## Aufgabe 5 – RC-Tiefpass

$R = 1\ \text{k}\Omega$, $C = 100\ \text{nF}$, Eingangsspannung 10 V, Ausgang am Kondensator.

1. Berechne die Grenzfrequenz.
2. Berechne die Ausgangsspannung bei 200 Hz, bei $f_\text{g}$ und bei 8 kHz.
3. Wie wird daraus ein Hochpass?

:::lösung
1. $f_\text{g} = 1592\ \text{Hz}$
2. 9,92 V · 7,07 V (70,7 %) · 1,95 V
3. $R$ und $C$ tauschen: Ausgang am Widerstand.
:::

## Aufgabe 6 – Hochpass auslegen

Ein Hochpass mit 4,7 kΩ soll 50 Hz als Grenzfrequenz haben. Berechne $C$.

:::lösung
$C = \dfrac{1}{2\pi R f_\text{g}} = 677\ \text{nF}$, gewählt 680 nF.
:::
