// Flaggen-Puzzle: dreifarbige Flaggen bekannter Länder mit gleich breiten Streifen (Wappen und Symbole sind weggelassen).
// wo = Text nach "Setz die Flagge ...", dir = h (Streifen übereinander, von oben) oder v (nebeneinander, von links), c = Farben in richtiger Reihenfolge.
const S = '#16161d', R = '#d81e2c', G = '#ffcc00', W = '#f4f4f4', B = '#1f4aa8', GR = '#149954', O = '#ff8a1f', HB = '#4aa3df';
export const FLAGGEN = [
  { wo: 'der Niederlande', dir: 'h', c: [R, W, B], s: 1 },
  { wo: 'von Russland', dir: 'h', c: [W, B, R], s: 2 },
  { wo: 'von Ungarn', dir: 'h', c: [R, W, GR], s: 2 },
  { wo: 'von Indien', dir: 'h', c: [O, W, GR], s: 2 },
  { wo: 'von Frankreich', dir: 'v', c: [B, W, R], s: 1 },
  { wo: 'von Italien', dir: 'v', c: [GR, W, R], s: 1 },
  { wo: 'von Irland', dir: 'v', c: [GR, W, O], s: 2 },
  { wo: 'von Belgien', dir: 'v', c: [S, G, R], s: 1 },
  { wo: 'von Rumänien', dir: 'v', c: [B, G, R], s: 2 },
  { wo: 'Deutschlands', dir: 'h', c: [S, R, G], s: 1 },
  { wo: 'Österreichs', dir: 'h', c: [R, W, R], s: 1 },
  { wo: 'von Luxemburg', dir: 'h', c: [R, W, HB], s: 2 },
  { wo: 'von Bulgarien', dir: 'h', c: [W, GR, R], s: 2 },
  { wo: 'von Kroatien', dir: 'h', c: [R, W, B], s: 2 },
  { wo: 'von Slowenien', dir: 'h', c: [W, B, R], s: 2 },
  { wo: 'von Serbien', dir: 'h', c: [R, B, W], s: 2 },
  { wo: 'von Ägypten', dir: 'h', c: [R, W, S], s: 2 },
  { wo: 'des Iran', dir: 'h', c: [GR, W, R], s: 2 },
  { wo: 'von Mexiko', dir: 'v', c: [GR, W, R], s: 2 },
  { wo: 'von Peru', dir: 'v', c: [R, W, R], s: 2 },
  { wo: 'von Nigeria', dir: 'v', c: [GR, W, GR], s: 2 },
  { wo: 'von Estland', dir: 'h', c: [HB, S, W], s: 3 },
  { wo: 'von Litauen', dir: 'h', c: [G, GR, R], s: 3 },
  { wo: 'von Armenien', dir: 'h', c: [R, B, O], s: 3 },
  { wo: 'der Elfenbeinküste', dir: 'v', c: [O, W, GR], s: 3 },
  { wo: 'von Mali', dir: 'v', c: [GR, G, R], s: 3 },
  { wo: 'von Guinea', dir: 'v', c: [R, G, GR], s: 3 },
  { wo: 'von Kamerun', dir: 'v', c: [GR, R, G], s: 3 },
  { wo: 'von Ghana', dir: 'h', c: [R, G, GR], s: 3 },
  { wo: 'von Äthiopien', dir: 'h', c: [GR, G, R], s: 3 },
  { wo: 'von Bolivien', dir: 'h', c: [R, G, GR], s: 3 },
  { wo: 'von Sierra Leone', dir: 'h', c: [GR, W, HB], s: 3 },
  { wo: 'von Gabun', dir: 'h', c: [GR, G, HB], s: 3 },
  { wo: 'des Niger', dir: 'h', c: [O, W, GR], s: 3 },
  { wo: 'der Republik Moldau', dir: 'v', c: [B, G, R], s: 3 }
];
FLAGGEN.push({ wo: 'des Jemen', dir: 'h', c: [R, W, S], s: 3 }, { wo: 'des Tschad', dir: 'v', c: [B, G, R], s: 3 }, { wo: 'des Senegal', dir: 'v', c: [GR, G, R], s: 3 }, { wo: 'von Paraguay', dir: 'h', c: [R, W, B], s: 3 }, { wo: 'des Irak', dir: 'h', c: [R, W, S], s: 3 });
// Abgeschaltet: nur zwei verschiedene Farben, da ist die Lösung ohne Wissen klar
[10, 19, 20].forEach(i => { FLAGGEN[i].off = 1; });
