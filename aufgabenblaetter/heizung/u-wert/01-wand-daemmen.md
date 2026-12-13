---
titel: U-Wert einer Außenwand – vor und nach dem Dämmen
stufe: mittel
beschreibung: U-Wert einer Ziegelwand aus den Schichten, Wärmeverlust bei Normaußentemperatur, Dämmstärke für den GEG-Höchstwert und Ersparnis im Jahr.
---
# U-Wert einer Außenwand – vor und nach dem Dämmen

Name: ___  Datum: ___

Benötigte Formeln: $R = \dfrac{d}{\lambda}$, $U = \dfrac{1}{R_\text{si} + \sum \frac{d}{\lambda} + R_\text{se}}$, $\Phi = U \cdot A \cdot \Delta T$, $Q = U \cdot A \cdot G_\text{t} \cdot 24\ \text{h}$

Wärmeübergang nach DIN EN ISO 6946 (Wärmestrom waagerecht): $R_\text{si} = 0{,}13\ \text{m²K/W}$, $R_\text{se} = 0{,}04\ \text{m²K/W}$

## Aufgabe 1 – Altbauwand

Eine Außenwand besteht von innen nach außen aus 1,5 cm Innenputz ($\lambda = 0{,}70$), 24 cm Vollziegel ($\lambda = 0{,}68$) und 1,5 cm Außenputz ($\lambda = 0{,}87\ \text{W/(mK)}$).

1. Berechne die Wärmedurchlasswiderstände der drei Schichten.
2. Berechne den Wärmedurchgangswiderstand $R_\text{T}$ und den U-Wert der Wand.

:::lösung
Innenputz $R = \dfrac{0{,}015\ \text{m}}{0{,}70} = 0{,}021$, Ziegel $R = \dfrac{0{,}24\ \text{m}}{0{,}68} = 0{,}353$, Außenputz $R = \dfrac{0{,}015\ \text{m}}{0{,}87} = 0{,}017\ \text{m²K/W}$

$R_\text{T} = 0{,}13 + 0{,}021 + 0{,}353 + 0{,}017 + 0{,}04 = 0{,}561\ \text{m²K/W}$, $U = \dfrac{1}{0{,}561} = 1{,}78\ \text{W/(m²K)}$
:::

## Aufgabe 2 – Mit Dämmung

Auf die Wand kommt ein Wärmedämm-Verbundsystem mit 14 cm Mineralwolle ($\lambda = 0{,}035\ \text{W/(mK)}$).

1. Wie groß ist der neue U-Wert?
2. Hält die Wand den Höchstwert des Gebäudeenergiegesetzes für erneuerte Außenwände ($0{,}24\ \text{W/(m²K)}$) ein?

:::lösung
$R_\text{Dämmung} = \dfrac{0{,}14\ \text{m}}{0{,}035} = 4{,}000\ \text{m²K/W}$, $R_\text{T} = 0{,}561 + 4{,}000 = 4{,}561\ \text{m²K/W}$

$U = \dfrac{1}{4{,}561} = 0{,}219\ \text{W/(m²K)}$ – kleiner als 0,24, die Anforderung ist erfüllt.
:::

## Aufgabe 3 – Wärmeverlust bei Normaußentemperatur

Die Wand hat 30 m² (ohne Fenster). Innen sind es 20 °C, die Normaußentemperatur des Orts beträgt −12 °C.

1. Welcher Wärmestrom geht vor dem Dämmen durch die Wand?
2. Welcher danach?

:::lösung
$\Delta T = 20\ °\text{C} - (-12\ °\text{C}) = 32\ \text{K}$

Vorher $\Phi = 1{,}78 \cdot 30\ \text{m²} \cdot 32\ \text{K} = 1\,709\ \text{W}$, nachher $\Phi = 0{,}219 \cdot 30\ \text{m²} \cdot 32\ \text{K} = 210\ \text{W}$ – rund 88 % weniger.
:::

## Aufgabe 4 – Wie dick muss die Dämmung mindestens sein?

Welche Dämmstärke mit $\lambda = 0{,}035\ \text{W/(mK)}$ reicht gerade für $U = 0{,}24\ \text{W/(m²K)}$? Runde auf ganze Zentimeter auf.

:::tipp
Zuerst den nötigen Gesamtwiderstand $R_\text{T} = 1 / U$ bestimmen, dann den Widerstand der vorhandenen Wand abziehen.
:::

:::lösung
$R_\text{T} = \dfrac{1}{0{,}24} = 4{,}167\ \text{m²K/W}$, fehlt: $4{,}167 - 0{,}561 = 3{,}606\ \text{m²K/W}$

$d = 3{,}606 \cdot 0{,}035 = 0{,}126\ \text{m}$ – also mindestens 13 cm.
:::

## Aufgabe 5 – Ersparnis im Jahr

Die Gradtagzahl des Orts beträgt 3 500 Kd, die Wärme kostet 12 ct/kWh. Wie viel Energie und Geld spart die Dämmung aus Aufgabe 2 im Jahr an den 30 m²?

:::lösung
$Q_\text{vorher} = 1{,}78 \cdot 3\,500 \cdot 24 / 1000 = 149{,}5\ \text{kWh/m²}$, $Q_\text{nachher} = 0{,}219 \cdot 3\,500 \cdot 24 / 1000 = 18{,}4\ \text{kWh/m²}$

Ersparnis $= (149{,}5 - 18{,}4) \cdot 30\ \text{m²} = 3\,933\ \text{kWh}$, das sind $3\,933 \cdot 0{,}12\ € = 472\ €$ im Jahr (ohne Wirkungsgrad der Heizung).
:::
