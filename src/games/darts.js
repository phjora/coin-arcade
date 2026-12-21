// Darts. Wischen nach oben: Das Tempo bestimmt die Höhe, die Richtung die Seite. Die Scheibe pendelt.
import { clamp } from '../util.js?v=261221-1526';
import { sfx, buzz } from '../audio.js?v=261221-1526';
import { cx, pdots, fx, pop, burst, drawHint, pell, DT, DISP } from '../stage.js?v=261221-1526';

const CX = 50, CY = 42, RB = 27, R_OK = 17, R_Y = 9, R_BULL = 4, HX = 50, HY = 132, DUR = 0.42;

let emit = () => {};
let ph = 0, A = 0, tA = 0, S = 0.8;
let dart = null, stuck = [], missed = [], armed = false, gold = false, drag = null, off = { x: 0, y: 0 }, hinted = false;
let endT = 0, endOk = false, demoT = 0, wob = 0, replayQ = [], label = '', labelT = 0;
const bx = () => CX + A * Math.sin(ph);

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
  if (d.own) { if (base) emit('score', { pts, ok, mult }); endT = 0.45; endOk = ok; }
}
// Pfeil, Spitze nach oben, um (x,y) gedreht
function drawDart(x, y, s, g, rot, alpha) {
  const R = (a, b, w, h, c) => { cx.fillStyle = c; cx.fillRect(a, b, w, h); }, D = '#0d0b1e';
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha; cx.translate(x, y); cx.rotate(rot || 0); cx.scale(s, s);
  R(-0.5, -11, 1, 5.5, '#f4f1ff');                                            // Spitze
  R(-2.2, -6.2, 4.4, 9.4, D); R(-1.5, -5.5, 3, 8, g ? '#f9f871' : '#ff7a1a'); // Griff mit Rand
  R(-1.5, -5.5, 1, 8, g ? '#ffffff' : '#ffb070'); R(-1.5, -3, 3, 0.8, D); R(-1.5, -0.8, 3, 0.8, D);
  R(-0.5, 2.5, 1, 4, '#2de2e6');                                              // Schaft
  for (let i = 0; i < 4; i++) { R(-1.7 - i, 5.1 + i * 1.3, 3.4 + 2 * i, 1.9, D); }       // Flügel: Treppe mit Rand
  for (let i = 0; i < 4; i++) { R(-1 - i, 5.5 + i * 1.3, 2 + 2 * i, 1.3, '#ff2e88'); }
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
// Scheibe als Pixelbild: einmal in Zeilenstücke zerlegt, die Ringe in zwölf Feldern abwechselnd hell und dunkel
const U = 0.75, BOARD = (() => {
  const runs = [], n = Math.ceil((RB + 3) / U);
  const colAt = (x, y) => {
    const r = Math.hypot(x, y); if (r >= RB + 1.6) return null; if (r >= RB) return '#2de2e6';
    const w = Math.floor((Math.atan2(y, x) + Math.PI / 2 + Math.PI / 12 + 4 * Math.PI) / (Math.PI / 6)) & 1;
    return r < R_BULL ? '#2de2e6' : r < R_Y ? (w ? '#ecea62' : '#f9f871') : r < R_OK ? (w ? '#e02677' : '#ff2e88') : (w ? '#1c1642' : '#151033');
  };
  for (let j = -n; j < n; j++) { let c0 = null, i0 = 0; for (let i = -n; i <= n; i++) { const c = i < n ? colAt((i + 0.5) * U, (j + 0.5) * U) : null; if (c !== c0) { if (c0) runs.push([i0 * U, j * U, (i - i0) * U, c0]); c0 = c; i0 = i; } } }
  return runs;
})();

export const darts = {
  id: 'darts', name: 'Darts',
  rules: 'Mitte 5 Punkte, nach außen 3, 2 und 1.',
  goal: 'Triff das pinke Feld oder die Mitte.',
  coinGoal: 'Der türkise Punkt in der Mitte verdoppelt, der gelbe Ring bringt das 1,5-Fache, der pinke den Einsatz zurück. Außen ist der Einsatz weg.',
  odds: 'Mitte ×2 · Gelb ×1,5 · Pink ×1',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Abwurflinie am Boden
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.7; g.setLineDash([2.5, 2.5]); g.beginPath(); g.moveTo(20, 147); g.lineTo(80, 147); g.stroke(); g.setLineDash([]);
  },
  reset() { replayQ = []; labelT = 0; dart = null; stuck = []; missed = []; ph = 0; armed = false; drag = null; off.x = off.y = 0; endT = 0; },
  setLevel(l) { if (l <= 0) { tA = 0; return; } tA = Math.min(24, 5 + 4.5 * (l - 1)); S = 0.8 + 0.22 * (l - 1); },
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
    emit('launch', { tx, ty, ph, g: gold });
  },
  cancel() { drag = null; off.x = off.y = 0; },
  // Wurf eines Mitspielers als Wiederholung vormerken
  queueReplay(d) {
    if (replayQ.length >= 6 || !d || !isFinite(d.tx) || !isFinite(d.ty)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), tx: clamp(+d.tx, -60, 160), ty: clamp(+d.ty, -160, 140), ph: +d.ph || 0, g: !!d.g });
  },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    A += (tA - A) * 0.03; if (o.moving) ph += S * DT;
    wob = Math.max(0, wob - DT * 5); labelT = Math.max(0, labelT - DT);
    if (!dart && endT <= 0 && replayQ.length && o.replays) { const q = replayQ.shift(); ph = q.ph; dart = { tx: q.tx, ty: q.ty, t: 0, g: q.g, own: false, quiet: false }; label = q.n; labelT = 1.8; sfx.throw(); }
    if (o.demo && !dart) { demoT -= DT; if (demoT <= 0) { demoT = 1.5; dart = { tx: CX + (Math.random() - 0.5) * 44, ty: CY + (Math.random() - 0.5) * 44, t: 0, g: Math.random() < 0.2, own: false, quiet: true }; } }
    if (dart) { dart.t += DT; if (dart.t >= DUR) { const d = dart; dart = null; land(d, o); } }
    if (endT > 0) { endT -= DT; if (endT <= 0) emit('end', { ok: endOk }); }
    for (const m of missed) m.l -= DT; if (missed.length) missed = missed.filter(m => m.l > 0);
  },
  draw(o) {
    const x = bx(), k = 1 + wob * 0.04;
    // Aufhängung und Scheibe
    cx.fillStyle = '#2de2e6'; cx.fillRect(x - 9.5, -60, 1, CY - RB + 62); cx.fillRect(x + 8.5, -60, 1, CY - RB + 62);
    cx.save(); cx.translate(x, CY); cx.scale(k, k);
    for (const r of BOARD) { cx.fillStyle = r[3]; cx.fillRect(r[0], r[1], r[2] + 0.04, U + 0.04); }
    if (o.coins) { // Faktoren auf der Scheibe
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = '400 2.2px ' + DISP; cx.fillStyle = '#0d0b1e'; cx.fillText('×2', 0.2, 0.3); cx.fillText('×1,5', 0.2, -6.4);
      cx.font = '400 2.8px ' + DISP; cx.fillStyle = '#ffffff'; cx.fillText('×1', 0.2, -12.9); cx.fillStyle = '#8f8ab8'; cx.fillText('×0', 0.2, -21.8);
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
