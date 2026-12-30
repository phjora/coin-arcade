// Hau den Lukas: Eine Säule aus Leuchtblöcken füllt und leert sich wie ein Pegel. Im richtigen Moment tippen,
// dann schlägt der Hammer zu und das Licht schießt so hoch, wie der Pegel gerade stand. Ganz oben läutet die Glocke.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, fx, pop, burst, DT, DISP } from '../stage.js?v=261230-1651';

// Säule unten und oben, 25 Blöcke: die obersten zwei läuten die Glocke, die drei darunter sind "knapp"
const X = 54, YB = 136, YT = 44, N = 25, SH = (YB - YT) / N, BELL = 23 / N, NEAR = 20 / N;
let emit = () => {};
let lvl = 1, ph = 0, armed = false, gold = false, hinted = false, puck = null, replayQ = [], label = '', labelT = 0, demoT = 0, ring = 0, hit = 0;
// Balken: Dreieckswelle von 0 bis 1, mit der Stufe schneller
const period = () => Math.max(0.52, 0.88 - 0.07 * (lvl - 1));
const mark = () => { const q = (ph / period()) % 1; return q < 0.5 ? q * 2 : 2 - q * 2; };
const yOf = m => YB - (YB - YT) * m;
function strike(m, g, own, quiet) { puck = { m, g: !!g, own, quiet, t: 0, st: 'up', at: 0 }; hit = 1; if (!quiet) { sfx.thunk(); fx.shake = 1.6; } }
function land(p, o) {
  const bell = p.m >= BELL, near = !bell && p.m >= NEAR, pts = (bell ? 3 : near ? 1 : 0) * (p.g ? 2 : 1), mult = bell ? 2 : near ? 1 : 0;
  p.ok = bell;
  if (bell) {
    ring = 1; burst(X, YT - 16, 26, p.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 30, v1: 60 });
    if (!p.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 2; if (p.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (!p.quiet && near) sfx.score();
  if (!p.quiet) pop(bell ? 'GLOCKE ' + (p.own ? (o.coins ? '×2' : '+' + pts) : '') : near ? 'KNAPP ' + (p.own ? (o.coins ? '×1' : '+' + pts) : '') : p.m < 0.35 ? 'Zu schwach' : 'Daneben', 50, bell ? 60 : 96, bell ? '#f9f871' : near ? '#2de2e6' : '#f4f1ff', bell ? 6.5 : 5, 1.2);
  if (bell || near) emit(p.own ? 'score' : 'rscore', { pts, ok: bell, mult });
}

export const lukas = {
  id: 'lukas', name: 'Hau den Lukas', tap: true,
  rules: 'Glocke 3 Punkte, knapp darunter 1.',
  goal: 'Tipp, wenn die Säule ganz voll ist.',
  coinGoal: 'Triffst du die gelben Blöcke, läutet die Glocke und dein Einsatz wird verdoppelt. Die pinken geben ihn zurück.',
  odds: 'Gelb ×2 · Pink ×1',
  init(e) { emit = e; },
  backdrop(g) {
    // Sockel
    g.fillStyle = '#05040d'; g.fillRect(X - 20, YB + 3, 40, 8); g.fillStyle = '#ff2e88'; g.fillRect(X - 20, YB + 3, 40, 0.9); g.fillRect(X - 20, YB + 10.1, 40, 0.9); g.fillRect(X - 20, YB + 3, 0.9, 8); g.fillRect(X + 19.1, YB + 3, 0.9, 8);
    g.fillStyle = '#f9f871'; g.font = '400 2.4px ' + DISP; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HAU DEN LUKAS', X, YB + 7.2);
  },
  reset() { puck = null; armed = false; replayQ = []; labelT = 0; },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  resetPhase() {},
  arm(g) { armed = true; gold = !!g; },
  disarm() { armed = false; },
  armed: () => armed,
  busy: () => !!puck,
  // Tippen genügt: Es zählt der Moment, in dem der Finger aufsetzt
  down() { if (!armed || puck) return; const m = mark(); hinted = true; armed = false; strike(m, gold, true, false); buzz(20); emit('launch', { m, g: gold }); },
  move() {}, up() {}, cancel() {},
  queueReplay(d) { if (d && isFinite(d.m) && replayQ.length < 6) replayQ.push({ n: String(d.n || '').slice(0, 14), m: clamp(+d.m, 0, 1), g: !!d.g }); },
  auto(e = 1) { return { m: Math.random() < 0.42 / Math.sqrt(e) ? BELL + Math.random() * (1 - BELL) : Math.random() < 0.45 ? NEAR + Math.random() * (BELL - NEAR) * 0.98 : 0.35 + Math.random() * (NEAR - 0.36), g: false }; },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    ph += DT; ring = Math.max(0, ring - DT * 1.6); hit = Math.max(0, hit - DT * 3); labelT = Math.max(0, labelT - DT);
    if (!puck && replayQ.length && o.replays) { const q = replayQ.shift(); strike(q.m, q.g, false, false); label = q.n; labelT = 2; }
    if (o.demo && !puck) { demoT -= DT; if (demoT <= 0) { demoT = 1.6; strike(0.3 + Math.random() * 0.7, Math.random() < 0.2, false, true); } }
    const p = puck; if (!p) return;
    p.t += DT;
    if (p.st === 'up') { if (p.t >= 0.55) { p.st = 'top'; p.t = 0; land(p, o); } }
    else if (p.st === 'top') { if (p.t >= 0.35) { p.st = 'down'; p.t = 0; } }
    else if (p.t >= 0.5) { puck = null; emit(p.own ? 'end' : 'rend', { ok: !!p.ok }); }
  },
  draw(o) {
    const R = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
    const p = puck; let m = 0;
    if (p) { const e = p.st === 'up' ? 1 - Math.pow(1 - clamp(p.t / 0.55, 0, 1), 2.2) : p.st === 'top' ? 1 : 1 - Math.pow(clamp(p.t / 0.5, 0, 1), 2); m = p.m * e; }
    const run = armed && !p, top = run ? Math.min(N - 1, Math.floor(mark() * N)) : p ? Math.min(N - 1, Math.floor(m * N)) : -1;
    // Säule: Rahmen und Leuchtblöcke, gefüllt bis zum Pegel, der oberste Block weiß
    R(X - 16, YT - 4, 32, YB - YT + 7, '#05040d');
    const fc = p && p.g || run && gold ? '#f9f871' : '#ff2e88';
    R(X - 16, YT - 4, 32, 1.2, fc); R(X - 16, YB + 1.8, 32, 1.2, fc); R(X - 16, YT - 4, 1.2, YB - YT + 7, fc); R(X + 14.8, YT - 4, 1.2, YB - YT + 7, fc);
    for (let i = 0; i < N; i++) {
      const c = i / N >= BELL - 0.001 ? '#f9f871' : i / N >= NEAR - 0.001 ? '#ff2e88' : '#2de2e6';
      cx.globalAlpha = i <= top ? 1 : 0.2; R(X - 12, YB - (i + 1) * SH + 0.5, 24, SH - 1, i === top ? '#ffffff' : c);
    }
    cx.globalAlpha = 1;
    // Beschriftung der Zonen
    const y2 = YT, yb = YB - 23 * SH, y1 = YB - 20 * SH;
    cx.textAlign = 'left'; cx.textBaseline = 'middle';
    R(X + 18.5, y2 + 0.5, 1.2, yb - y2 - 1, '#f9f871'); cx.font = '400 4.4px ' + DISP; cx.fillText(o.coins ? '×2' : '+3', X + 21.5, (y2 + yb) / 2 + 0.3);
    R(X + 18.5, yb + 0.5, 1.2, y1 - yb - 1, '#ff2e88'); cx.fillText(o.coins ? '×1' : '+1', X + 21.5, (yb + y1) / 2 + 0.3);
    R(X + 18.5, y1 + 0.5, 1.2, YB - y1 - 1, '#4b4780'); cx.fillStyle = '#8f8ab8'; cx.font = '400 2.8px ' + DISP; cx.fillText(o.coins ? 'WEG' : '0', X + 21.5, (y1 + YB) / 2);
    // Glocke mit Strahlen aus Kästchen
    const by = YT - 17, sw = Math.round(Math.sin(performance.now() / 40) * ring * 2.2);
    cx.save(); cx.translate(X + sw, by); cx.scale(1.8, 1.8);
    cx.fillStyle = ring > 0.5 ? '#ffffff' : '#f9f871'; cx.fillRect(-4, -4, 8, 6); cx.fillRect(-5, 2, 10, 2); cx.fillRect(-1, -6, 2, 2); cx.fillStyle = '#ff2e88'; cx.fillRect(-1, 4, 2, 2);
    cx.restore();
    if (ring > 0) { cx.globalAlpha = ring; const d = 13 + (1 - ring) * 12; for (let a = 0; a < 8; a++) R(X + Math.cos(a * Math.PI / 4) * d - 1, by + Math.sin(a * Math.PI / 4) * d - 1, 2, 2, a % 2 ? '#f9f871' : '#f4f1ff'); cx.globalAlpha = 1; }
    // Hammer und Schlagfläche links
    R(18, YB + 7, 16, 3, '#ff2e88');
    const au = p && p.g || run && gold, hc = au ? '#f9f871' : '#ff7a1a', hl = au ? '#ffffff' : '#ffb070', hd = au ? '#a8a53f' : '#c2500a', D = '#0d0b1e';
    if (hit > 0.45) { // zugeschlagen: Stiel waagerecht, Kopf auf der Schlagfläche
      R(3, YB - 1.3, 17, 4.1, D); R(4, YB - 0.5, 15, 2.5, '#8f8ab8'); R(4, YB - 0.5, 15, 0.9, '#c9c5e8'); R(5.5, YB - 0.5, 1.4, 2.5, '#ff2e88'); R(8.3, YB - 0.5, 1.4, 2.5, '#ff2e88');
      R(18, YB - 6, 10, 14, D); R(19, YB - 5, 8, 12, hc); R(19, YB - 5, 1.4, 12, hl); R(25.6, YB - 5, 1.4, 12, hd); R(19, YB - 5, 8, 2, '#f4f1ff'); R(19, YB + 5, 8, 2, '#f4f1ff');
      R(29, YB + 2, 2, 2, '#f9f871'); R(31, YB - 1, 2, 2, '#f4f1ff'); R(15, YB + 3, 2, 2, '#f9f871'); // Funken
    } else { // erhoben
      const b = run ? Math.round(Math.sin(performance.now() / 300)) : 0;
      R(21.9, YB - 18 + b, 4.1, 25.8 - b, D); R(22.7, YB - 18 + b, 2.5, 25 - b, '#8f8ab8'); R(22.7, YB - 18 + b, 0.9, 25 - b, '#c9c5e8'); R(22.7, YB + 1, 2.5, 1.4, '#ff2e88'); R(22.7, YB + 3.8, 2.5, 1.4, '#ff2e88');
      R(16, YB - 27 + b, 16, 10, D); R(17, YB - 26 + b, 14, 8, hc); R(17, YB - 26 + b, 14, 1.4, hl); R(17, YB - 19.4 + b, 14, 1.4, hd); R(17, YB - 26 + b, 2, 8, '#f4f1ff'); R(29, YB - 26 + b, 2, 8, '#f4f1ff');
    }
    if (run && !hinted) { const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 3.2px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('TIPP, WENN DIE SÄULE', 50, 152); cx.fillText('GANZ VOLL IST', 50, 157.5); cx.globalAlpha = 1; }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#ff7a1a'; cx.fillRect(8 + i * 7, 153, 5, 3); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' haut zu').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 5, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' haut zu', 50, 10.8); }
  }
};
