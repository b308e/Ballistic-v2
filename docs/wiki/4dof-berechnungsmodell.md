# 4DOF-Berechnungsmodell

Die App nutzt ab Version 1.2.0 ein 4DOF-Modell (Modified Point Mass).

Unterschied zu 3DOF: Coriolis, Eötvös, Spin Drift sind in die Differentialgleichung integriert, nicht nachträgliche Korrekturen.

Unterstützt G1 und G7 BC (G7 für moderne VLD-Geschosse empfohlen).

Luftdichte-Berechnung nach ICAO-Formel (Temperatur, Druck, Feuchte).

Transsonische Korrektur: BC-Reduktion um 10–15% zwischen Mach 1.2 und 0.8.

Gyroskopische Stabilität (SG-Faktor) wird geprüft; Warnung bei SG < 1.3.

Magnus-Effekt als vereinfachte Näherung (Perturbation), nicht als 6DOF-Solver.

Genauigkeit: ~95% der maximal möglichen Präzision für Schüsse bis 1000 m.

Quellen: [Applied Ballistics Documentation], [Litz - Applied Ballistics for Long Range Shooting], [Wikipedia: External Ballistics]
