// Mini-Poker „All In oder Fold“: reine Regeln ohne Spielzustand.
// Karte = Zahl 0 bis 51: Wert = c % 13 (0 = Zwei … 12 = Ass), Farbe = floor(c / 13) (0 Pik, 1 Herz, 2 Karo, 3 Kreuz).
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'];
export const SUITS = ['♠', '♥', '♦', '♣'];
const NAME1 = ['Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn', 'Bube', 'Dame', 'König', 'Ass'];
const NAMEN = ['Zweien', 'Dreien', 'Vieren', 'Fünfen', 'Sechsen', 'Siebenen', 'Achten', 'Neunen', 'Zehnen', 'Buben', 'Damen', 'Könige', 'Asse'];
export const CATS = ['Höchste Karte', 'Ein Paar', 'Zwei Paare', 'Drilling', 'Straße', 'Flush', 'Full House', 'Vierling', 'Straight Flush'];
export const rank = c => c % 13, suit = c => Math.floor(c / 13);

export function newDeck() { const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; }

// Höchste Karte einer Straße in einer Liste von Werten (oder -1). Ass zählt auch als Eins (A-2-3-4-5).
function straightTop(rs) {
  const has = Array(13).fill(false); rs.forEach(r => { has[r] = true; });
  for (let t = 12; t >= 4; t--) if (has[t] && has[t - 1] && has[t - 2] && has[t - 3] && has[t - 4]) return t;
  return has[12] && has[0] && has[1] && has[2] && has[3] ? 3 : -1;
}
// Beste Fünf-Karten-Hand aus zwei bis sieben Karten. Ergebnis: Liste zum Vergleichen, [Kategorie, Werte …]
export function evalHand(cards) {
  const cnt = Array(13).fill(0), bySuit = [[], [], [], []];
  cards.forEach(c => { cnt[rank(c)]++; bySuit[suit(c)].push(rank(c)); });
  const desc = [...Array(13).keys()].reverse(), of = n => desc.filter(r => cnt[r] === n), kick = (not, n) => desc.filter(r => cnt[r] && !not.includes(r)).slice(0, n);
  const fl = bySuit.find(s => s.length >= 5);
  if (fl) { const t = straightTop(fl); if (t >= 0) return [8, t]; }
  const four = of(4), three = of(3), two = of(2);
  if (four.length) return [7, four[0], ...kick([four[0]], 1)];
  if (three.length && (three.length > 1 || two.length)) return [6, three[0], Math.max(three.length > 1 ? three[1] : -1, two.length ? two[0] : -1)];
  if (fl) return [5, ...fl.slice().sort((a, b) => b - a).slice(0, 5)];
  const st = straightTop(desc.filter(r => cnt[r])); if (st >= 0) return [4, st];
  if (three.length) return [3, three[0], ...kick([three[0]], 2)];
  if (two.length > 1) return [2, two[0], two[1], ...kick([two[0], two[1]], 1)];
  if (two.length) return [1, two[0], ...kick([two[0]], 3)];
  return [0, ...kick([], 5)];
}
export function cmpHand(a, b) { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] == null ? -1 : a[i]) - (b[i] == null ? -1 : b[i]); if (d) return d; } return 0; }
// Name der Hand in Worten, z. B. „Paar Könige“
export function handName(v) {
  const c = v[0];
  if (c === 8) return v[1] === 12 ? 'Royal Flush' : 'Straight Flush bis ' + NAME1[v[1]];
  if (c === 7) return 'Vierling ' + NAMEN[v[1]];
  if (c === 6) return 'Full House (' + NAMEN[v[1]] + ' und ' + NAMEN[v[2]] + ')';
  if (c === 5) return 'Flush, höchste Karte ' + NAME1[v[1]];
  if (c === 4) return 'Straße bis ' + NAME1[v[1]];
  if (c === 3) return 'Drilling ' + NAMEN[v[1]];
  if (c === 2) return 'Zwei Paare (' + NAMEN[v[1]] + ' und ' + NAMEN[v[2]] + ')';
  if (c === 1) return 'Paar ' + NAMEN[v[1]];
  return 'Höchste Karte ' + NAME1[v[1]];
}
// Einschätzung der zwei Startkarten für Leute, die kein Poker kennen: [Text, Stärke 0 bis 3]
export function startHint(two) {
  const a = Math.max(rank(two[0]), rank(two[1])), b = Math.min(rank(two[0]), rank(two[1])), same = suit(two[0]) === suit(two[1]);
  if (a === b) return ['Paar ' + NAMEN[a], a >= 6 ? 3 : 2];
  const txt = NAME1[a] + ' und ' + NAME1[b] + (same ? ', gleiche Farbe' : '');
  const pts = a + b + (same ? 2 : 0) + (a - b <= 2 ? 1 : 0) + (a === 12 ? 3 : 0);
  return [txt, pts >= 22 ? 3 : pts >= 17 ? 2 : pts >= 12 ? 1 : 0];
}
export const HINT = ['schwache Karten', 'mittlere Karten', 'gute Karten', 'sehr gute Karten'];

// Auszahlung. put = { id: gesetzte Chips }, live = Liste der Spieler, die nicht ausgestiegen sind, val = { id: Handwert } (nur nötig bei mehreren).
// Nebenpots: Wer weniger gesetzt hat, kann von jedem Gegner höchstens so viel gewinnen, wie er selbst gesetzt hat.
// Ergebnis: { win: { id: Auszahlung }, back: { id: zurück, weil niemand mitgehen konnte } }
export function payout(put, live, val, order) {
  const win = {}, back = {}, ids = Object.keys(put).filter(id => put[id] > 0);
  const levels = [...new Set(ids.map(id => put[id]))].sort((a, b) => a - b); let prev = 0;
  for (const lv of levels) {
    const inPot = ids.filter(id => put[id] >= lv), amount = (lv - prev) * inPot.length, can = inPot.filter(id => live.includes(id)); prev = lv;
    if (inPot.length === 1) { back[inPot[0]] = (back[inPot[0]] || 0) + amount; continue; } // überzähliger Einsatz geht zurück
    let best = can;
    if (can.length > 1) { const top = can.reduce((m, id) => (cmpHand(val[id], val[m]) > 0 ? id : m), can[0]); best = can.filter(id => cmpHand(val[id], val[top]) === 0); }
    if (!best.length) best = live.slice(0, 1); // alle in dieser Stufe ausgestiegen: an den, der noch dabei ist
    best = best.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const share = Math.floor(amount / best.length); let rest = amount - share * best.length;
    best.forEach(id => { win[id] = (win[id] || 0) + share + (rest-- > 0 ? 1 : 0); });
  }
  return { win, back };
}
