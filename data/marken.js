// Farben sortieren: Farben in die richtige Reihenfolge bringen. f = Aufgabe, c = Farben in richtiger Reihenfolge,
// d = 'h' für übereinander (sonst nebeneinander), 'h slim' für schmal übereinander wie eine Ampel.
// Bewusst nur Dinge, die fast jeder kennt. Logos mit Buchstabenfarben (eBay, Google, Microsoft) waren zu schwer,
// Figuren aus Serien, Spielen und Filmen (Teletubbies, Mario, Hogwarts, Turtles) sind kein Allgemeinwissen.
const R = '#d81e2c', B = '#1f6fe0', G = '#ffcc00', GR = '#149954', S = '#16161d', O = '#ff8a1f', V = '#7a3fc4', P = '#ff5fa8', BR = '#7a4a22', SI = '#c9ccd6', BZ = '#b0703a', W = '#f4f4f4', HB = '#4aa3df';
export const MARKEN = [
  { f: 'Ampel von oben nach unten', c: [R, G, GR], d: 'h slim', s: 1 },
  { f: 'Medaillen: Platz 1, 2 und 3', c: [G, SI, BZ], s: 2 },
  { f: 'Eine Banane reift: von unreif bis überreif', c: [GR, G, BR], s: 1 },
  { f: 'Eine Tomate reift: vom Anfang bis zur Ernte', c: [GR, O, R], s: 1 },
  { f: 'Von kalt nach heiß', c: [B, G, O, R], s: 1 },
  { f: 'Deutsche Flagge von oben nach unten', c: [S, R, G], d: 'h', s: 1 },
  { f: 'Ein Blatt im Jahr: Sommer, Herbst, dann am Boden', c: [GR, O, BR], s: 2 },
  { f: 'Feuerwehr, Post, Polizei', c: [R, G, B], s: 2 },
  { f: 'Erst Wiese, dann Sand, dann Meer', c: [GR, G, B], s: 1 },
  { f: 'Feuer, Wasser, Gras', c: [R, B, GR], s: 1 },
  { f: 'Banane, Orange, Erdbeere', c: [G, O, R], s: 1 },
  { f: 'Karotte, Gurke, Tomate', c: [O, GR, R], s: 1 },
  { f: 'Schnee, Kohle, Gras', c: [W, S, GR], s: 1 },
  { f: 'Schlumpf, Frosch, Flamingo', c: [B, GR, P], s: 1 },
  { f: 'Zitrone, Himbeere, Schokolade', c: [G, P, BR], s: 1 },
  { f: 'Eisbär, Braunbär, Pink Panther', c: [W, BR, P], s: 1 },
  { f: 'Regenbogen von außen nach innen', c: [R, O, G, GR, B, V], s: 2 },
  { f: 'Skipisten von leicht nach schwer', c: [B, R, S], s: 2 },
  { f: 'Gemischt: Blau mit Gelb, Rot mit Gelb, Rot mit Blau', c: [GR, O, V], s: 2 },
  { f: 'Edelsteine: Rubin, Saphir, Smaragd, Amethyst', c: [R, B, GR, V], s: 2 },
  { f: 'Vereinsfarben: Dortmund, Schalke, Bremen', c: [G, B, GR], s: 2 },
  { f: 'Himmel: mittags, bei Sonnenuntergang, um Mitternacht', c: [HB, O, S], s: 2 },
  { f: 'Straßenschilder: Autobahn, Bundesstraße, Sehenswürdigkeit', c: [B, G, BR], s: 2 },
  { f: 'Olympische Ringe, obere Reihe von links', c: [B, S, R], s: 3 },
  { f: 'Formel-1-Reifen von weich nach hart', c: [R, G, W], s: 3 },
  { f: 'Karategürtel, die ersten vier: vom Anfänger aufwärts', c: [W, G, O, GR], s: 3 },
  { f: 'Snooker-Kugeln mit 1, 2, 3 und 4 Punkten', c: [R, G, GR, BR], s: 3 },
  { f: 'Snooker-Kugeln mit 4, 5, 6 und 7 Punkten', c: [BR, B, P, S], s: 3 },
  { f: 'Billardkugeln 1, 2, 3 und 8', c: [G, B, R, S], s: 3 },
  { f: 'Tour-de-France-Trikots: Gesamtsieger, bester Sprinter, bester Jungprofi', c: [G, GR, W], s: 3 },
  { f: 'Monopoly: Münchner Straße, Theaterstraße, Goethestraße, Hauptstraße, Schlossallee', c: [O, R, G, GR, B], s: 3 },
  { f: 'Regenbogen von innen nach außen', c: [V, B, GR, G, O, R], s: 3 }
];
const mk = (s, f, ...c) => MARKEN.push({ f, c, d: 'v', s });
mk(1, 'Tomate, Banane, Gurke', '#d81e2c', '#ffcc00', '#149954'); mk(1, 'Sonne, Himmel, Gras', '#ffcc00', '#4aa3df', '#149954'); mk(1, 'Ketchup, Mayo, Senf', '#d81e2c', '#f4f4f4', '#e0a800'); mk(1, 'Schneemann, Krähe, Kürbis', '#f4f4f4', '#16161d', '#ff8a1f');
mk(1, 'Milch, Kakao, Orangensaft', '#f4f4f4', '#7a4a22', '#ff8a1f'); mk(1, 'Feuerwehrauto, Banane, Frosch', '#d81e2c', '#ffcc00', '#149954'); mk(1, 'Flamingo, Rabe, Kanarienvogel', '#ff8fb8', '#16161d', '#ffcc00'); mk(1, 'Erdbeereis, Schokoeis, Vanilleeis', '#ff8fb8', '#7a4a22', '#f6e7a1');
mk(2, 'Pommes, Ketchup, Cola', '#ffcc00', '#d81e2c', '#3a1a12'); mk(2, 'Schaf, Schwein, Bär', '#f4f4f4', '#ff8fb8', '#7a4a22'); mk(2, 'Aubergine, Karotte, Erbse', '#5b2a86', '#ff8a1f', '#149954'); mk(2, 'Fußballkarten: erst die Verwarnung, dann der Platzverweis, dann der Rasen', '#ffcc00', '#d81e2c', '#149954');
mk(2, 'Vereinsfarben: Bayern München, Schalke, Wolfsburg', '#d81e2c', '#1f4aa8', '#65b32e'); 
mk(2, 'Parteien: SPD, Grüne, FDP', '#d81e2c', '#149954', '#ffcc00'); mk(3, 'Parteien: CDU, SPD, FDP', '#16161d', '#d81e2c', '#ffcc00'); mk(3, 'Planeten: Mars, Neptun, Venus', '#c1502e', '#2f5fd0', '#e8c37a');
mk(3, 'Edelsteine: Saphir, Citrin, Rubin', '#1f4aa8', '#ffcc00', '#d81e2c'); mk(3, 'Chemie: Lackmus in Säure, neutral, in Lauge', '#d81e2c', '#7b4bb0', '#1f4aa8'); mk(3, 'Mülltonnen: Papier, Verpackungen, Bio', '#1f4aa8', '#ffcc00', '#7a4a22');
