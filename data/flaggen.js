// Flaggen-Puzzle: dreifarbige Flaggen bekannter Länder mit gleich breiten Streifen (Wappen und Symbole sind weggelassen).
// wo = Text nach "Setz die Flagge ...", dir = h (Streifen übereinander, von oben) oder v (nebeneinander, von links), c = Farben in richtiger Reihenfolge.
const S = '#16161d', R = '#d81e2c', G = '#ffcc00', W = '#f4f4f4', B = '#1f4aa8', GR = '#149954', O = '#ff8a1f', HB = '#4aa3df';
export const FLAGGEN = [
  { wo: 'von Deutschland', dir: 'h', c: [S, R, G] },
  { wo: 'der Niederlande', dir: 'h', c: [R, W, B] },
  { wo: 'von Russland', dir: 'h', c: [W, B, R] },
  { wo: 'von Ungarn', dir: 'h', c: [R, W, GR] },
  { wo: 'von Bulgarien', dir: 'h', c: [W, GR, R] },
  { wo: 'von Litauen', dir: 'h', c: [G, GR, R] },
  { wo: 'von Estland', dir: 'h', c: [HB, S, W] },
  { wo: 'von Österreich', dir: 'h', c: [R, W, R] },
  { wo: 'von Argentinien', dir: 'h', c: [HB, W, HB] },
  { wo: 'von Indien', dir: 'h', c: [O, W, GR] },
  { wo: 'von Frankreich', dir: 'v', c: [B, W, R] },
  { wo: 'von Italien', dir: 'v', c: [GR, W, R] },
  { wo: 'von Irland', dir: 'v', c: [GR, W, O] },
  { wo: 'von Belgien', dir: 'v', c: [S, G, R] },
  { wo: 'von Rumänien', dir: 'v', c: [B, G, R] },
  { wo: 'von Peru', dir: 'v', c: [R, W, R] },
  { wo: 'von Nigeria', dir: 'v', c: [GR, W, GR] }
];
