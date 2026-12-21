// Farben sortieren: Farben in die richtige Reihenfolge bringen. f = Aufgabe, c = Farben in richtiger Reihenfolge,
// d = 'h' für übereinander (sonst nebeneinander), 'h slim' für schmal übereinander wie eine Ampel.
// Bewusst nur Dinge, die fast jeder kennt. Logos mit Buchstabenfarben (eBay, Google, Microsoft) waren zu schwer,
// Figuren aus Serien, Spielen und Filmen (Teletubbies, Mario, Hogwarts, Turtles) sind kein Allgemeinwissen.
const R = '#d81e2c', B = '#1f6fe0', G = '#ffcc00', GR = '#149954', S = '#16161d', O = '#ff8a1f', V = '#7a3fc4', P = '#ff5fa8', BR = '#7a4a22', SI = '#c9ccd6', BZ = '#b0703a';
export const MARKEN = [
  { f: 'Olympische Ringe von links nach rechts', c: [B, G, S, GR, R] },
  { f: 'Ampel von oben nach unten', c: [R, G, GR], d: 'h slim' },
  { f: 'Regenbogen von außen nach innen', c: [R, O, G, GR, B, V] },
  { f: 'Medaillen: Platz 1, 2 und 3', c: [G, SI, BZ] },
  { f: 'Eine Banane reift: von unreif bis überreif', c: [GR, G, BR] },
  { f: 'Eine Tomate reift: vom Anfang bis zur Ernte', c: [GR, O, R] },
  { f: 'Von kalt nach heiß', c: [B, G, O, R] },
  { f: 'Deutsche Flagge von oben nach unten', c: [S, R, G], d: 'h' },
  { f: 'Ein Blatt im Jahr: Sommer, Herbst, dann am Boden', c: [GR, O, BR] },
  { f: 'Feuerwehr, Post, Polizei', c: [R, G, B] },
  { f: 'Erst Wiese, dann Sand, dann Meer', c: [GR, G, B] }
];
