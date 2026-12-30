// Darts. Wischen nach oben: Das Tempo bestimmt die Höhe, die Richtung die Seite. Die Scheibe hängt still. Der türkise Punkt
// in der Mitte ist umso größer, je weniger Coins der Werfer hat (coins), und wird mit jeder Stufe etwas kleiner.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdots, fx, pop, burst, drawHint, pell, DT, DISP } from '../stage.js?v=261230-1651';

const CX = 50, CY = 42, RB = 27, HX = 50, HY = 132, DUR = 0.42;

let emit = () => {};
let R_BULL = 8, R_Y = 13, R_OK = 20, base_ = 8, less = 0; // Radien: Mitte, gelber Ring, pinker Ring
function rings(b) { R_BULL = b; R_Y = b + 5; R_OK = Math.min(RB - 3, b + 12); }
const want = () => clamp(base_ - less, 4.5, 12);
let dart = null, stuck = [], missed = [], armed = false, gold = false, drag = null, off = { x: 0, y: 0 }, hinted = false;
let endT = 0, endOk = false, endOwn = true, demoT = 0, wob = 0, replayQ = [], label = '', labelT = 0;
const bx = () => CX;

function land(d, o) {
  const dx = d.tx - bx(), dy = d.ty - CY, r = Math.hypot(dx, dy);
  const base = r < R_BULL ? 5 : r < R_Y ? 3 : r < R_OK ? 2 : r < RB ? 1 : 0, pts = base * (d.g ? 2 : 1), ok = r < R_OK;
  // Coin-Partie: Punkt in der Mitte mal 2, gelber Ring mal 1,5, pinker Ring mal 1 (Einsatz zurück), äußerer Ring nichts
  const mult = r < R_BULL ? 2 : r < R_Y ? 1.5 : r < R_OK ? 1 : 0;
  if (base) {
    stuck.push({ dx, dy, g: d.g }); if (stuck.length > 6) stuck.shift(); wob = 1;
    burst(d.tx, d.ty, base >= 3 ? 22 : 10, d.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871'], { up: 20, v1: 45 });
    if (!d.quiet) {
      sfx.thunk(); fx.shake = base >= 3 ? 2 : 1.1; fx.hype = Math.max(fx.hype, base / 5);
      if (base === 5) { sfx.gold(); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } else if (ok) sfx.score();
      if (d.own) buzz(base >= 3 ? [30, 40, 60] : 30);
      pop((base === 5 ? 'BULLSEYE ' : d.g ? 'GOLD ' : '') + (d.own ? (o.coins ? '×' + String(mult).replace('.', ',') : '+' + pts) : ''), bx(), CY - RB - 4, base === 5 || d.g ? '#f9f871' : ok ? '#2de2e6' : '#f4f1ff', base >= 3 ? 6.5 : 6);
    }
  } else {
    missed.push({ x: d.tx, y: d.ty, l: 0.8, g: d.g });
    if (!d.quiet) { sfx.floor(); pop(d.ty > CY + RB ? 'Zu kurz' : d.ty < CY - RB ? 'Zu hoch' : 'Daneben', 50, 98, '#f4f1ff', 4.6, 1.1); }
  }
  if (base) emit(d.own ? 'score' : 'rscore', { pts, ok, mult }); if (!d.demo) { endT = 0.45; endOk = ok; endOwn = d.own; }
}
// Pfeil, Spitze nach oben, um (x,y) gedreht
function drawDart(x, y, s, g, rot, alpha) {
  const R = (a, b, w, h, c) => { cx.fillStyle = c; cx.fillRect(a, b, w, h); }, D = '#0d0b1e';
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha; cx.translate(x, y); cx.rotate(rot || 0); cx.scale(s, s);
  R(-0.5, -11, 1, 5.5, '#f4f1ff');                                            // Spitze
  R(-2.2, -6.2, 4.4, 9.4, D); R(-1.5, -5.5, 3, 8, g ? '#f9f871' : '#ff7a1a'); // Griff mit Rand
  R(-1.5, -5.5, 1, 8, g ? '#ffffff' : '#ffb070'); R(-1.5, -3, 3, 0.8, D); R(-1.5, -0.8, 3, 0.8, D);
  R(-0.5, 2.5, 1, 4, '#2de2e6');                                              // Schaft
  const tri = (w0, y0, w1, y1, c) => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(-w0, y0); cx.lineTo(w0, y0); cx.lineTo(w1, y1); cx.lineTo(-w1, y1); cx.closePath(); cx.fill(); };
  tri(1.7, 5.1, 5, 11, D); tri(1, 5.5, 4.1, 10.5, '#ff2e88');                  // Flügel
  R(-0.5, 5.5, 1, 5.2, '#ff8fc0');
  cx.restore();
}
// steckender Pfeil, von vorn gesehen: Flügelkreuz aus Kästchen
function drawStuck(x, y, g, alpha) {
  cx.globalAlpha = alpha == null ? 1 : alpha;
  cx.fillStyle = '#0d0b1e'; cx.fillRect(x - 3, y - 1, 6, 2); cx.fillRect(x - 1, y - 3, 2, 6);
  cx.fillStyle = '#2de2e6'; cx.fillRect(x - 2.5, y - 0.5, 5, 1); cx.fillRect(x - 0.5, y - 2.5, 1, 5);
  cx.fillStyle = g ? '#f9f871' : '#ff7a1a'; cx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
  cx.globalAlpha = 1;
}
// Scheibe: Ringe in zwölf Feldern, abwechselnd etwas heller und dunkler
function drawBoard() {
  const a0 = -Math.PI / 2 - Math.PI / 12, ring = (r, cA, cB) => { for (let i = 0; i < 12; i++) { cx.fillStyle = i & 1 ? cA : cB; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, r, a0 + i * Math.PI / 6, a0 + (i + 1) * Math.PI / 6 + 0.01); cx.fill(); } };
  cx.fillStyle = '#2de2e6'; cx.beginPath(); cx.arc(0, 0, RB + 1.6, 0, Math.PI * 2); cx.fill();
  ring(RB, '#1c1642', '#151033'); ring(R_OK, '#e02677', '#ff2e88'); ring(R_Y, '#ecea62', '#f9f871');
  cx.fillStyle = '#2de2e6'; cx.beginPath(); cx.arc(0, 0, R_BULL, 0, Math.PI * 2); cx.fill();
}

export const darts = {
  id: 'darts', name: 'Darts',
  rules: 'Mitte 5 Punkte, nach außen 3, 2 und 1.',
  goal: 'Triff das pinke Feld oder die Mitte.',
  coinGoal: 'Der türkise Punkt in der Mitte verdoppelt. Je weniger Coins du hast, desto größer ist er. Sonst gilt: Gelb bringt das 1,5-Fache, Pink den Einsatz zurück, außen ist er weg.',
  odds: 'Mitte ×2 · Gelb ×1,5 · Pink ×1',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Abwurflinie am Boden
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.7; g.setLineDash([2.5, 2.5]); g.beginPath(); g.moveTo(20, 147); g.lineTo(80, 147); g.stroke(); g.setLineDash([]);
  },
  reset() { replayQ = []; labelT = 0; dart = null; stuck = []; missed = []; armed = false; drag = null; off.x = off.y = 0; endT = 0; },
  setLevel(l) { if (l > 0) less = Math.min(4, 0.5 * (l - 1)); },
  // k = Coins des Werfers geteilt durch die Startcoins: 0 = großer Punkt, ab dem 1,75-Fachen kleiner Punkt. null = ohne Coins.
  coins(k) { base_ = k == null ? 8 : clamp(12 - 4 * k, 5, 12); },
  resetPhase() { stuck = []; },
  arm(g) { armed = true; gold = !!g; },
  disarm() { armed = false; drag = null; off.x = off.y = 0; },
  armed: () => armed,
  busy: () => !!dart || endT > 0,
  down(p) { if (!armed || dart) return; drag = [p]; },
  move(p) { if (!drag) return; drag.push(p); off.x = clamp((p.x - drag[0].x) * 0.3, -6, 6); off.y = clamp((p.y - drag[0].y) * 0.3, -8, 5); },
  up(p) {
    if (!drag) return; const s = drag; drag = null; off.x = off.y = 0; s.push(p);
    const last = s[s.length - 1]; let first = last;
    for (let i = s.length - 1; i >= 0; i--) { if (last.t - s[i].t > 120) break; first = s[i]; }
    const dt = (last.t - first.t) / 1000; if (dt < 0.008 || !armed || dart) return;
    const fxv = (last.x - first.x) / dt, sp = -(last.y - first.y) / dt; if (sp < 140) return;
    // Tempo 550 trifft die Höhe der Mitte, wie beim Basketball
    const ty = HY - 2 - (Math.min(sp, 1200) - 160) * 0.225, tx = HX + clamp(fxv / sp, -1.2, 1.2) * (HY - ty) * 0.55;
    hinted = true; armed = false; dart = { tx, ty, t: 0, g: gold, own: true, quiet: false }; sfx.throw(); buzz(12);
    emit('launch', { tx, ty, b: R_BULL, g: gold });
  },
  cancel() { drag = null; off.x = off.y = 0; },
  // Wurf eines Mitspielers als Wiederholung vormerken
  queueReplay(d) {
    if (replayQ.length >= 6 || !d || !isFinite(d.tx) || !isFinite(d.ty)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), tx: clamp(+d.tx, -60, 160), ty: clamp(+d.ty, -160, 140), b: clamp(+d.b || 8, 3.5, 12), g: !!d.g });
  },
  auto(e = 1) { const n = () => (Math.random() + Math.random() + Math.random() - 1.5) * 21 * e; return { tx: CX + n(), ty: CY + n(), b: R_BULL, g: false }; },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    const w = want(); if (!dart && endT <= 0 && !armed && Math.abs(w - R_BULL) > 0.02) rings(R_BULL + (w - R_BULL) * 0.06); // wächst oder schrumpft sichtbar, aber nie während des Zielens
    wob = Math.max(0, wob - DT * 5); labelT = Math.max(0, labelT - DT);
    if (!dart && endT <= 0 && replayQ.length && o.replays) { const q = replayQ.shift(); rings(q.b); dart = { tx: q.tx, ty: q.ty, t: 0, g: q.g, own: false, quiet: false }; label = q.n; labelT = 1.8; sfx.throw(); }
    if (o.demo && !dart) { demoT -= DT; if (demoT <= 0) { demoT = 1.5; dart = { tx: CX + (Math.random() - 0.5) * 44, ty: CY + (Math.random() - 0.5) * 44, t: 0, g: Math.random() < 0.2, own: false, quiet: true, demo: true }; } }
    if (dart) { dart.t += DT; if (dart.t >= DUR) { const d = dart; dart = null; land(d, o); } }
    if (endT > 0) { endT -= DT; if (endT <= 0) emit(endOwn ? 'end' : 'rend', { ok: endOk }); }
    for (const m of missed) m.l -= DT; if (missed.length) missed = missed.filter(m => m.l > 0);
  },
  draw(o) {
    const x = bx(), k = 1 + wob * 0.04;
    // Aufhängung und Scheibe
    cx.fillStyle = '#2de2e6'; cx.fillRect(x - 9.5, -60, 1, CY - RB + 62); cx.fillRect(x + 8.5, -60, 1, CY - RB + 62);
    cx.save(); cx.translate(x, CY); cx.scale(k, k);
    drawBoard();
    if (o.coins) { // Faktoren auf der Scheibe
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = '400 2.2px ' + DISP; cx.fillStyle = '#0d0b1e'; cx.fillText('×2', 0.2, 0.3); cx.fillText('×1,5', 0.2, -(R_BULL + R_Y) / 2 + 0.2);
      cx.font = '400 2.8px ' + DISP; cx.fillStyle = '#ffffff'; cx.fillText('×1', 0.2, -(R_Y + R_OK) / 2 + 0.2); cx.fillStyle = '#8f8ab8'; cx.fillText('×0', 0.2, -(R_OK + RB) / 2 + 0.2);
    }
    for (const s of stuck) drawStuck(s.dx, s.dy, s.g);
    cx.restore();
    for (const m of missed) drawStuck(m.x, m.y, m.g, clamp(m.l * 2, 0, 1));
    if (dart) {
      const q = dart.t / DUR, e = 1 - (1 - q) * (1 - q);
      drawDart(HX + (dart.tx - HX) * e, HY + (dart.ty - HY) * e - Math.sin(q * Math.PI) * 9, 1 - 0.62 * q, dart.g, Math.atan2(dart.tx - HX, HY - dart.ty));
    }
    if (armed && !dart) {
      const bob = drag ? 0 : Math.sin(performance.now() / 320) * 1.1;
      cx.fillStyle = 'rgba(0,0,0,.5)'; pell(HX + off.x, 146, 6, 1.6);
      if (gold) { pdots(HX + off.x, HY + bob + off.y, 13, '#f9f871'); }
      drawDart(HX + off.x, HY + bob + off.y, 1, gold, off.x * 0.04);
      if (!hinted) drawHint(HY);
    }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const w = cx.measureText(label + ' wirft').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - w / 2, 82.5, w, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' wirft', 50, 88.3); }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) drawDart(50 - (left - 1) * 3.5 + i * 7, 154.5, 0.38, o.reserveGold && i === left - 1);
  }
};
