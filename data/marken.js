// Markenfarben: Farben in die richtige Reihenfolge bringen. f = Aufgabe, c = Farben in richtiger Reihenfolge,
// d = 'h' für übereinander (sonst nebeneinander), 'h slim' für schmal übereinander wie eine Ampel.
const R = '#d81e2c', B = '#1f6fe0', G = '#ffcc00', GR = '#149954', S = '#16161d', W = '#f4f4f4', O = '#ff8a1f', V = '#7a3fc4', P = '#ff5fa8', T = '#2de2e6', BR = '#7a4a22', HB = '#7ec8f2';
export const MARKEN = [
  { f: 'Olympische Ringe von links nach rechts', c: [B, G, S, GR, R] },
  { f: 'Ampel von oben nach unten', c: [R, G, GR], d: 'h slim' },
  { f: 'Die vier Farben im Google-Schriftzug, in der Reihenfolge ihres ersten Auftretens', c: [B, R, G, GR] },
  { f: 'Die Buchstaben im eBay-Logo von links nach rechts', c: [R, B, G, GR] },
  { f: 'Microsoft-Logo: oben links, oben rechts, unten links, unten rechts', c: [R, GR, B, G] },
  { f: 'Regenbogen von außen nach innen', c: [R, O, G, GR, B, V] },
  { f: 'Twister-Matte: die Farbreihen von links nach rechts', c: [GR, G, B, R] },
  { f: 'Teletubbies vom größten zum kleinsten', c: [V, GR, G, R] },
  { f: 'Billardkugeln 1 bis 4', c: [G, B, R, V] },
  { f: 'Karate-Gürtel für Anfänger, der erste zuerst', c: [W, G, O, GR] },
  { f: 'Snooker: farbige Kugeln nach Wert, die niedrigste zuerst', c: [G, GR, BR, B] },
  { f: 'Hogwarts-Häuser: Gryffindor, Hufflepuff, Ravenclaw, Slytherin', c: [R, G, B, GR] },
  { f: 'Ninja Turtles: Leonardo, Raphael, Donatello, Michelangelo', c: [B, R, V, O] },
  { f: 'Pac-Man-Geister: Blinky, Pinky, Inky, Clyde', c: [R, P, T, O] },
  { f: 'Monopoly: die vier billigsten Straßengruppen, die billigste zuerst', c: [BR, HB, P, O] }
];
