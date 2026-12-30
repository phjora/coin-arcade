// Suchbild: Ein Wimmelbild aus vielen Skizzen, genau eine davon ist das gesuchte Ding.
// Das Bild entsteht auf jedem Handy aus derselben Angabe { seed, t }, damit alle dasselbe sehen
// und der Spielleiter einen Treffer nachprüfen kann.
import { OBJ, EXTRA, drawObj } from './sketch.js?v=261230-1554';

export const FW = 360, FH = 480;
const COLS = 8, ROWS = 11, CW = FW / COLS, CH = FH / ROWS; // 88 Zeichnungen, absichtlich eng und durcheinander
const COL = ['#2de2e6', '#ff5fa2', '#f9f871', '#8cff9e', '#b89cff', '#ffb36b', '#f4f1ff'];
// Figuren mit Geste: als gesuchtes Ding brauchen sie einen Namen
const FIG = {
  jubel: 'die Figur, die jubelt', winken: 'die Figur, die winkt', zeigen: 'die Figur, die zur Seite zeigt',
  kellner: 'den Kellner mit Tablett', handy: 'die Figur mit Handy', daumenhoch: 'die Figur mit Daumen hoch'
};
const FIGS = ['mensch', 'kind', 'daumenhoch', 'daumenrunter', 'winken', 'zeigen', 'stopp', 'schulter', 'jubel', 'facepalm', 'kellner', 'handy'];
// Mensch und Schulkind sehen sich als Strichfigur zu ähnlich, die werden nie gesucht
const THINGS = Object.keys(OBJ).filter(k => k !== 'mensch' && k !== 'kind' && k !== 'nowitzki' && OBJ[k].d); // nur Skizzen: bunte Emojis fielen sofort auf
export const FIND_TARGETS = THINGS.concat(Object.keys(FIG));
export const findName = id => (OBJ[id] ? OBJ[id].akk : FIG[id]) || '';

const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wOf = id => (OBJ[id] || EXTRA[id]).w;

// Alle Dinge im Bild. Das gesuchte kommt genau einmal vor, alle anderen stammen aus einer kleinen Auswahl und wiederholen sich.
export function findLayout(fd) {
  const r = rng(fd.seed), fig = !!FIG[fd.t];
  // Wird eine Figur gesucht, stehen viele andere Figuren herum. Sonst mischen sich Dinge und ein paar Figuren.
  const figs = shuffle(FIGS.filter(k => k !== fd.t), r).slice(0, fig ? 7 : 3), things = shuffle(THINGS.filter(k => k !== fd.t), r).slice(0, fig ? 5 : 9);
  const pool = figs.concat(things), cells = shuffle(Array.from({ length: COLS * ROWS }, (_, i) => i), r);
  const items = cells.map((cell, k) => {
    const id = k ? pool[Math.floor(r() * pool.length)] : fd.t, w = wOf(id), hh = Math.min(38, 40 / w) * (0.8 + r() * 0.2);
    return { id, t: !k, x: Math.min(FW - 16, Math.max(16, (cell % COLS) * CW + CW / 2 + (r() - 0.5) * 26)), base: Math.min(FH - 3, Math.floor(cell / COLS) * CH + CH - 2 + (r() - 0.5) * 20), h: hh, w: w * hh, flip: r() < 0.5, col: COL[Math.floor(r() * COL.length)] };
  });
  return items.sort((a, b) => a.base - b.base);
}
export const findTarget = items => items.find(q => q.t);
// Trifft der Tipp das gesuchte Ding? Etwas Rand drumherum, damit ein Finger reicht.
export function findHit(items, x, y) {
  const q = findTarget(items); if (!q) return false;
  return Math.abs(x - q.x) <= Math.max(q.w / 2, 14) + 8 && y >= q.base - q.h - 9 && y <= q.base + 8;
}
export function drawFind(g, items, mark) {
  g.fillStyle = '#05040d'; g.fillRect(0, 0, FW, FH);
  for (const q of items) { g.save(); g.translate(q.x, 0); if (q.flip) g.scale(-1, 1); drawObj(g, q.id, 0, q.base, q.h, q.col, 1.5); g.restore(); }
  if (mark) {
    const q = findTarget(items), cy = q.base - q.h / 2, rad = Math.max(q.h, q.w) / 2 + 12;
    g.strokeStyle = '#3dff8b'; g.lineWidth = 4; g.beginPath(); g.arc(q.x, cy, rad, 0, 7); g.stroke();
  }
}
