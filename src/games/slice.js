// Schnippeln: Eine Welle aus sechs Früchten und ein paar Bomben fliegt hoch. Durch die Früchte wischen, Bomben meiden.
// Je mehr Früchte, desto besser. Eine Bombe beendet den Versuch sofort.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, fx, pop, burst, DT, DISP } from '../stage.js?v=261230-1651';

const G = 150, Y0 = 172, N = 6;
// Früchte als Pixelbilder, 9 x 9: # = Schale, o = Glanzlicht oder Fruchtfleisch, x = Blatt oder Stiel, . = leer
const ROUND = ['..#####..', '.#######.', '##o######', '#oo######', '#########', '#########', '#########', '.#######.', '..#####..'];
const SPR = ROUND;
// Rand: alle Kästchen, die an das Bild grenzen (11 x 11)
const outline = spr => Array.from({ length: 11 }, (_, j) => Array.from({ length: 11 }, (_, i) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const r = spr[j - 1 + b]; if (r && r[i - 1 + a] && r[i - 1 + a] !== '.') return '#'; } return '.'; }).join(''));
const OUT = outline(ROUND);
// Sorten: Farben [Schale, innen, Blatt], Bild, Größe und Trefferfläche im Verhältnis zur runden Frucht
const mk = (c, spr, size, hit, stem) => ({ c, spr, out: outline(spr), size, hit, stem });
const KINDS = [
  mk(['#ff2e88', '#f4f1ff', '#2de2e6'], ROUND, 1, 1, true),                                                                                      // Apfel
  mk(['#ff7a1a', '#f9f871', '#2de2e6'], ROUND, 1, 1, true),                                                                                      // Orange
  mk(['#f9f871', '#f4f1ff', '#2de2e6'], ['.......x.', '......o#.', '.....o##.', '.....###.', '#...###..', '##.####..', '.######..', '..####...', '.........'], 1.15, 0.8),   // Banane
  mk(['#2de2e6', '#ff2e88', '#f9f871'], ['.........', '#.......#', '##.....##', '#oo...oo#', '#ooooooo#', '##ooooo##', '.#######.', '..#####..', '.........'], 1.3, 1.05), // Melonenschnitz
  mk(['#ff2e88', '#f4f1ff', '#2de2e6'], ['....x....', '...x.x...', '..x...x..', '.x.....x.', '.##...##.', '#o##.#o##', '####.####', '####.####', '.##...##.'], 0.9, 0.72),  // Kirschen
  mk(['#ff2e88', '#f9f871', '#2de2e6'], ['...xxx...', '..xxxxx..', '.#######.', '.#o#o###.', '.###o#o#.', '..#o###..', '..#####..', '...###...', '....#....'], 0.82, 0.66)   // Erdbeere
];
const KIND = KINDS.map(k => k.c), GOLDC = ['#f9f871', '#f4f1ff', '#ff2e88'];
function px(rows, u, x0, y0, col, hi, lf) { for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) { const ch = rows[j][i]; if (ch === '.') continue; cx.fillStyle = ch === 'o' ? hi : ch === 'x' ? lf || col : col; cx.fillRect(x0 + i * u, y0 + j * u, u + 0.04, u + 0.04); } }

let emit = () => {};
let lvl = 1, wave = null, armed = false, gold = false, armT = 0, hinted = false, last = null, trail = [], halves = [], replayQ = [], label = '', labelT = 0, demoT = 0;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Dieselbe Zahl ergibt auf jedem Handy dieselbe Welle
function make(seed, l, g, own, quiet) {
  const r = rng(seed), nB = l >= 5 ? 3 : l >= 3 ? 2 : 1, rad = Math.max(5.2, 7.8 - 0.4 * l), objs = [];
  const add = (t0, bomb, type) => { const x0 = 14 + r() * 72, apex = 38 + r() * 48, vy = -Math.sqrt(2 * G * (Y0 - apex)), xt = 24 + r() * 52; const K = KINDS[type]; objs.push({ x0, t0, vx: (xt - x0) / (-vy / G), vy, r: bomb ? rad * 0.92 : rad * K.size, hr: bomb ? rad * 0.92 : rad * K.hit, bomb, type, cut: false, rot: r() * 6, sp: (r() - 0.5) * 5 }); };
  for (let i = 0; i < N; i++) add(i * 0.34 + r() * 0.26, false, i % KIND.length);
  for (let i = 0; i < nB; i++) add(0.2 + r() * 1.9, true, 0);
  return { seed, objs, t: 0, own, quiet, g: !!g, st: 'run', at: 0, k: 0, end: Math.max(...objs.map(o => o.t0)) };
}
function at(o, t) { const q = t - o.t0; if (q < 0) return null; const y = Y0 + o.vy * q + 0.5 * G * q * q; if (q > 0.3 && y > Y0 + 6) return null; return { x: o.x0 + o.vx * q, y, q }; }
function cut(i, dx, dy) {
  const w = wave, o = w && w.objs[i]; if (!o || o.cut || w.st !== 'run') return; const p = at(o, w.t); if (!p) return;
  o.cut = true;
  if (o.bomb) {
    w.st = 'boom'; w.at = 0;
    burst(p.x, p.y, 34, ['#ff2e88', '#f9f871', '#f4f1ff'], { up: 10, v0: 40, v1: 90 });
    if (!w.quiet) { sfx.board(); sfx.wrong(); fx.shake = 3; fx.flash = 1; fx.flashC = '#ff2e88'; if (w.own) buzz([60, 40, 90]); pop('BUMM', 50, 80, '#ff2e88', 8, 1.2); }
    return;
  }
  w.k++;
  const a = Math.atan2(dy, dx) || 0, c = KIND[o.type];
  for (const s of [-1, 1]) halves.push({ x: p.x, y: p.y, vx: o.vx + Math.cos(a + Math.PI / 2) * 26 * s, vy: o.vy + G * p.q + Math.sin(a + Math.PI / 2) * 26 * s - 18, a: a + (s > 0 ? 0 : Math.PI), w: s * 5, r: o.r, c: w.g ? GOLDC : c, k: o.type, l: 1.1 });
  burst(p.x, p.y, 9, [c[1], c[0], '#f4f1ff'], { up: 16, v1: 46 });
  if (!w.quiet) { sfx.throw(); if (w.own) buzz(12); if (w.k >= 2) sfx.combo(w.k); }
}
function finish(w, o) {
  // Alle sechs verdoppeln, fünf bringen den Einsatz zurück, darunter ist er weg
  const k = w.k, mult = k >= N ? 2 : k === N - 1 ? 1 : 0, pts = k * (w.g ? 2 : 1), ok = k >= N - 1;
  w.st = 'done'; w.at = 0;
  if (!w.quiet) {
    if (k >= N) { if (w.g) sfx.gold(); else sfx.swish(); fx.hype = 1; if (w.own) { fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } } else if (ok) sfx.score();
    pop((k >= N ? 'ALLE ' : '') + k + ' VON ' + N + (w.own ? '  ' + (o.coins ? '×' + String(mult).replace('.', ',') : '+' + pts) : ''), 50, 84, k >= N ? '#f9f871' : ok ? '#2de2e6' : '#f4f1ff', k >= N ? 6.5 : 5.4, 1.3);
  }
  if (k > 0) emit(w.own ? 'score' : 'rscore', { pts, ok, mult });
}
function drawFruit(x, y, r, c, type) {
  const K = KINDS[type || 0], u = 2 * r / 9, x0 = x - r, y0 = y - r;
  px(K.out, u, x0 - u, y0 - u, '#0d0b1e');                    // dunkler Rand
  px(K.spr, u, x0, y0, c[0], c[1], c[2]);
  if (K.stem) { cx.fillStyle = c[2]; cx.fillRect(x - u / 2, y0 - 2 * u, u, 2 * u); cx.fillRect(x + u / 2, y0 - 2 * u, 2 * u, u); } // Stiel und Blatt
}
function drawBomb(x, y, r, rot) {
  const u = 2 * r / 9, x0 = x - r, y0 = y - r;
  px(OUT, u, x0 - u, y0 - u, '#ff2e88');                      // pinker Rand als Warnung
  px(SPR, u, x0, y0, '#16161d', '#8f8ab8');
  cx.fillStyle = '#ff2e88'; for (let i = 2; i <= 6; i++) { cx.fillRect(x0 + i * u, y0 + i * u, u + 0.04, u + 0.04); cx.fillRect(x0 + (8 - i) * u, y0 + i * u, u + 0.04, u + 0.04); } // Kreuz
  cx.fillStyle = '#8f8ab8'; cx.fillRect(x + u, y0 - 2 * u, u, 2 * u); cx.fillRect(x + 2 * u, y0 - 3 * u, u, u);                                                  // Lunte
  cx.fillStyle = Math.sin(rot * 3) > 0 ? '#f9f871' : '#ff7a1a'; cx.fillRect(x + 3 * u, y0 - 4 * u, u * 1.4, u * 1.4);                                           // Funke
}

export const slice = {
  id: 'slice', name: 'Schnippeln',
  rules: 'Jede Frucht 1 Punkt. Eine Bombe beendet den Versuch.',
  goal: 'Wisch durch die Früchte, meide die Bomben.',
  coinGoal: 'Alle 6 Früchte verdoppeln den Einsatz, 5 bringen ihn zurück. Weniger oder eine Bombe: Einsatz weg.',
  odds: '6 von 6 ×2 · 5 von 6 ×1',
  init(e) { emit = e; },
  backdrop() {},
  reset() { wave = null; armed = false; trail = []; halves = []; replayQ = []; labelT = 0; last = null; },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  resetPhase() {},
  // Die Welle startet kurz nach dem Freigeben von allein
  arm(g) { armed = true; gold = !!g; armT = hinted ? 0.7 : 1.6; },
  disarm() { armed = false; },
  armed: () => armed,
  busy: () => !!wave,
  down(p) { last = p; trail = [{ x: p.x, y: p.y, l: 1 }]; },
  move(p) {
    if (!last) return; const a = last; last = p; trail.push({ x: p.x, y: p.y, l: 1 }); if (trail.length > 14) trail.shift();
    const w = wave; if (!w || !w.own || w.st !== 'run') return;
    const dx = p.x - a.x, dy = p.y - a.y, len = Math.hypot(dx, dy); if (len < 0.6) return;
    w.objs.forEach((o, i) => {
      if (o.cut) return; const q = at(o, w.t); if (!q) return;
      // Abstand der Frucht zur Wischstrecke
      const u = clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / (len * len), 0, 1), d = Math.hypot(q.x - (a.x + dx * u), q.y - (a.y + dy * u));
      if (d < o.hr + 1.5) { cut(i, dx, dy); emit('layout', { sl: 1, i, dx, dy }); }
    });
  },
  up() { last = null; },
  cancel() { last = null; },
  // Zuschauer: Start der Welle (seed) und einzelne Schnitte (sl) des Spielers
  queueReplay(d) {
    if (!d) return;
    if (d.sl) { if (wave && !wave.own) cut(d.i | 0, +d.dx || 1, +d.dy || 0); return; }
    if (replayQ.length < 4 && isFinite(d.seed)) replayQ.push({ n: String(d.n || '').slice(0, 14), seed: d.seed >>> 0, lvl: clamp(+d.lvl || 1, 1, 9), g: !!d.g, bot: clamp(d.bot | 0, 0, 3) });
  },
  auto(e = 1) { return { seed: Math.floor(Math.random() * 1e9), lvl, g: false, bot: e > 1 ? 1 : e < 1 ? 3 : 2 }; },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    labelT = Math.max(0, labelT - DT);
    for (const t of trail) t.l -= DT * 4; if (trail.length && trail[0].l <= 0) trail.shift();
    for (const hf of halves) { hf.l -= DT; hf.vy += G * DT; hf.x += hf.vx * DT; hf.y += hf.vy * DT; hf.a += hf.w * DT; } if (halves.length) halves = halves.filter(hf => hf.l > 0 && hf.y < 190);
    if (!wave && replayQ.length && o.replays) { const q = replayQ.shift(); wave = make(q.seed, q.lvl, q.g, false, false); if (q.bot) wave.objs.forEach(z => { z.bt = !z.bomb && Math.random() < [0, 0.72, 0.9, 0.98][q.bot] ? 0.75 + Math.random() * 0.6 : 0; }); label = q.n; labelT = 2.4; }
    if (!wave && o.demo) { demoT -= DT; if (demoT <= 0) { demoT = 1; wave = make(Math.floor(Math.random() * 1e9), 1, false, false, true); } }
    if (armed && !wave) {
      armT -= DT;
      if (armT <= 0) { const seed = Math.floor(Math.random() * 1e9); hinted = true; armed = false; wave = make(seed, lvl, gold, true, false); emit('launch', { seed, lvl, g: gold }); }
    }
    const w = wave; if (!w) return;
    if (w.st === 'run') {
      w.t += DT;
      w.objs.forEach((z, i) => { if (!z.bt || z.cut || w.t - z.t0 < z.bt) return; const q = at(z, w.t), near = q && w.objs.some(y => { if (!y.bomb || y.cut) return false; const c = at(y, w.t); return c && Math.hypot(c.x - q.x, c.y - q.y) < 9; }); if (near && Math.random() < 0.997) return; z.bt = 0; const dx = Math.random() - 0.5, dy = Math.random() - 0.5; if (q) { trail.push({ x: q.x - dx * 26, y: q.y - dy * 26, l: 1 }, { x: q.x + dx * 26, y: q.y + dy * 26, l: 1 }); cut(i, dx, dy); emit('botcut', { sl: 1, i, dx, dy }); } });
      if (w.quiet && Math.random() < 0.012) { const i = Math.floor(Math.random() * N); if (at(w.objs[i], w.t)) cut(i, 1, 0.3); } // Startseite: schnippelt von allein
      const open = w.objs.some(q => !q.cut && (w.t < q.t0 || at(q, w.t)));
      if (w.objs.filter(q => !q.bomb).every(q => q.cut) || (!open && w.t > w.end)) finish(w, o);
    } else {
      w.at += DT;
      if (w.at > (w.st === 'boom' ? 1 : 0.8)) { wave = null; emit(w.own ? 'end' : 'rend', { ok: w.st === 'done' && w.k >= N - 1 }); }
    }
  },
  draw(o) {
    const w = wave;
    if (w) {
      for (const q of w.objs) { if (q.cut) continue; const p = at(q, w.t); if (!p) continue; if (q.bomb) drawBomb(p.x, p.y, q.r, w.t + q.rot); else drawFruit(p.x, p.y, q.r, w.g ? GOLDC : KIND[q.type], q.type); }
    }
    for (const hf of halves) { // halbe Frucht als Pixelbild: Fruchtfleisch innen, Schale außen
      const u = 2 * hf.r / 9, left = hf.w < 0;
      cx.save(); cx.globalAlpha = clamp(hf.l * 2, 0, 1); cx.translate(hf.x, hf.y); cx.rotate(Math.round(hf.a / (Math.PI / 8)) * Math.PI / 8);
      const SP = KINDS[hf.k || 0].spr, at2 = (jj, ii) => (SP[jj] && SP[jj][ii]) || '.';
      for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) { const col = left ? i : 8 - i, ch = at2(j, col); if (ch === '.') continue; const edge = i === 0 || at2(j, left ? col - 1 : col + 1) === '.' || at2(j - 1, col) === '.' || at2(j + 1, col) === '.'; cx.fillStyle = ch === 'x' ? hf.c[2] : edge ? hf.c[0] : hf.c[1]; cx.fillRect((left ? i - 5 : 4 - i) * u, (j - 4.5) * u, u + 0.04, u + 0.04); }
      cx.restore();
    }
    if (trail.length > 1) { // Wischspur
      cx.lineCap = 'round'; cx.lineJoin = 'round';
      for (let i = 1; i < trail.length; i++) { const a = trail[i - 1], b = trail[i]; cx.strokeStyle = 'rgba(244,241,255,' + clamp(b.l, 0, 1) * 0.9 + ')'; cx.lineWidth = 0.6 + 2.2 * clamp(b.l, 0, 1); cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); }
    }
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    if (w && w.st !== 'boom' && !w.quiet) { cx.fillStyle = '#f9f871'; cx.font = '400 5px ' + DISP; cx.fillText(w.k + ' / ' + N, 50, 154); }
    if (armed && !w) {
      const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 3.6px ' + DISP;
      cx.fillText('WISCH DURCH DIE FRÜCHTE', 50, 96); cx.fillStyle = '#ff2e88'; cx.fillText('BOMBEN MEIDEN', 50, 104); cx.globalAlpha = 1;
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) drawFruit(8 + i * 8, 155, 3, o.reserveGold && i === left - 1 ? GOLDC : KIND[i % KIND.length], i % KIND.length);
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; const tw = cx.measureText(label + ' schnippelt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 60, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' schnippelt', 50, 65.8); }
  }
};
