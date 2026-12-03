---
titel: Reihen- und Parallelschaltung von R, L und C
stufe: schwer
beschreibung: RL- und RC-Reihenschaltung mit Spannungs- und Widerstandsdreieck, reale Spule aus Gleich- und Wechselstrommessung, RLC-Reihenschaltung sowie RL-, RC- und RLC-Parallelschaltung mit Stromdreieck.
---
# Reihen- und Parallelschaltung von R, L und C

Name: ___  Datum: ___

Reihe: $Z = \sqrt{R^2 + (X_L - X_C)^2}$, $U = \sqrt{U_R^2 + (U_L - U_C)^2}$, $\tan\varphi = \dfrac{X_L - X_C}{R}$ · Parallel: $I = \sqrt{I_R^2 + (I_C - I_L)^2}$, $Z = \dfrac{U}{I}$, $\tan\varphi = \dfrac{I_C - I_L}{I_R}$

## Aufgabe 1 – RL-Reihenschaltung

Ein Widerstand von 120 Ω und eine Spule mit 0,5 H liegen in Reihe an 230 V/50 Hz.

1. Berechne $X_L$, $Z$ und $I$.
2. Berechne $U_R$ und $U_L$. Warum ist $U_R + U_L > 230\ \text{V}$?
3. Berechne $\varphi$ und zeichne Spannungs- und Widerstandsdreieck.

:::lösung
1. $X_L = 157{,}1\ \Omega$, $Z = \sqrt{120^2 + 157{,}1^2}\ \Omega = 197{,}7\ \Omega$, $I = 1{,}16\ \text{A}$
2. $U_R = 139{,}6\ \text{V}$, $U_L = 182{,}8\ \text{V}$; die Spannungen sind um 90° verschoben und addieren sich geometrisch.
3. $\varphi = \tan^{-1}\tfrac{157{,}1}{120} = 52{,}6°$ (induktiv, $U$ eilt $I$ voraus)
:::

## Aufgabe 2 – RC-Reihenschaltung

2,2 kΩ und 1 µF liegen in Reihe an 230 V/50 Hz. Berechne $X_C$, $Z$, $I$, $U_R$, $U_C$ und $\varphi$.

:::lösung
$X_C = 3183\ \Omega$, $Z = 3869\ \Omega$, $I = 59{,}4\ \text{mA}$, $U_R = 130{,}8\ \text{V}$, $U_C = 189{,}2\ \text{V}$, $\varphi = -55{,}3°$ (kapazitiv, $I$ eilt voraus)
:::

## Aufgabe 3 – Reale Spule

An einer Spule misst man bei 12 V Gleichspannung 0,4 A und bei 230 V/50 Hz 1,2 A.

1. Berechne den Wicklungswiderstand $R$ und den Scheinwiderstand $Z$.
2. Berechne $X_L$, $L$ und $\varphi$.
3. Warum darf man die Spule nicht an 230 V Gleichspannung legen?

:::lösung
1. $R = 30\ \Omega$, $Z = 191{,}7\ \Omega$
2. $X_L = \sqrt{Z^2 - R^2} = 189{,}3\ \Omega$, $L = 0{,}60\ \text{H}$, $\varphi = 81{,}0°$
3. Dann wirkt nur $R = 30\ \Omega$: $I = 7{,}7\ \text{A}$ statt 1,2 A, die Wicklung verbrennt.
:::

## Aufgabe 4 – RLC-Reihenschaltung

50 Ω, 0,3 H und 22 µF liegen in Reihe an 230 V/50 Hz.

1. Berechne $X_L$, $X_C$, $Z$ und $I$.
2. Berechne die Teilspannungen. Welche ist größer als die angelegte Spannung?
3. Verhält sich die Schaltung induktiv oder kapazitiv? Berechne $\varphi$.

:::lösung
1. $X_L = 94{,}2\ \Omega$, $X_C = 144{,}7\ \Omega$, $Z = \sqrt{50^2 + 50{,}4^2}\ \Omega = 71{,}0\ \Omega$, $I = 3{,}24\ \text{A}$
2. $U_R = 161{,}9\ \text{V}$, $U_L = 305{,}2\ \text{V}$, $U_C = 468{,}6\ \text{V}$ – $U_L$ und $U_C$ liegen über 230 V.
3. Kapazitiv, da $X_C > X_L$; $\varphi = -45{,}3°$.
:::

## Aufgabe 5 – RL- und RC-Parallelschaltung

1. 100 Ω parallel zu 0,4 H an 230 V/50 Hz: Berechne $I_R$, $I_L$, $I$, $Z$ und $\varphi$.
2. 470 Ω parallel zu 4,7 µF an 230 V/50 Hz: Berechne $I_R$, $I_C$, $I$, $Z$ und $\varphi$.

:::lösung
1. $X_L = 125{,}7\ \Omega$; $I_R = 2{,}30\ \text{A}$, $I_L = 1{,}83\ \text{A}$, $I = 2{,}94\ \text{A}$, $Z = 78{,}2\ \Omega$, $\varphi = 38{,}5°$ induktiv
2. $X_C = 677\ \Omega$; $I_R = 0{,}489\ \text{A}$, $I_C = 0{,}340\ \text{A}$, $I = 0{,}596\ \text{A}$, $Z = 386\ \Omega$, $\varphi = 34{,}8°$ kapazitiv
:::

## Aufgabe 6 – RLC-Parallelschaltung

150 Ω, 0,6 H und 15 µF liegen parallel an 230 V/50 Hz.

1. Berechne alle Zweigströme, den Gesamtstrom und $Z$.
2. Warum ist der Gesamtstrom kaum größer als $I_R$?

:::lösung
1. $I_R = 1{,}533\ \text{A}$, $I_L = 1{,}220\ \text{A}$, $I_C = 1{,}084\ \text{A}$, $I = \sqrt{1{,}533^2 + 0{,}136^2}\ \text{A} = 1{,}54\ \text{A}$, $Z = 149\ \Omega$, $\varphi = 5{,}1°$ induktiv
2. $I_L$ und $I_C$ sind gegenphasig und heben sich fast auf; die Schaltung ist nahe an der Resonanz.
:::
