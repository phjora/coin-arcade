// Flaggen-Puzzle: dreifarbige Flaggen mit gleich breiten Streifen.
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
  { wo: 'von Armenien', dir: 'h', c: [R, B, O] },
  { wo: 'von Sierra Leone', dir: 'h', c: [GR, W, HB] },
  { wo: 'von Gabun', dir: 'h', c: [GR, G, B] },
  { wo: 'des Jemen', dir: 'h', c: [R, W, S] },
  { wo: 'von Bolivien', dir: 'h', c: [R, G, GR] },
  { wo: 'von Frankreich', dir: 'v', c: [B, W, R] },
  { wo: 'von Italien', dir: 'v', c: [GR, W, R] },
  { wo: 'von Irland', dir: 'v', c: [GR, W, O] },
  { wo: 'von Belgien', dir: 'v', c: [S, G, R] },
  { wo: 'von Rumänien', dir: 'v', c: [B, G, R] },
  { wo: 'von Mali', dir: 'v', c: [GR, G, R] },
  { wo: 'von Guinea', dir: 'v', c: [R, G, GR] },
  { wo: 'der Elfenbeinküste', dir: 'v', c: [O, W, GR] }
];
