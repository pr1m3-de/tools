# Mikrocontroller-Simulator: strlen() und andere Textfunktionen fehlten

- **Ursache:** Der Simulator kannte `strlen`, `strcmp`, `atoi` und `atof` nicht, und eingebaute Funktionen nahmen grundsätzlich keinen Text an. Programme, die auf dem echten ESP32 laufen, brachen mit „Die Funktion gibt es nicht“ ab.
- **Behebung:** `strlen`, `strcmp`, `strncmp`, `atoi`, `atol` und `atof` nehmen Text (`const char *`, `String`) oder ein `char`-Feld.
