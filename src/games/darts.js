// Darts. Wischen nach oben: Das Tempo bestimmt die Höhe, die Richtung die Seite. Die Scheibe pendelt.
import { clamp } from '../util.js?v=261220-1739';
import { sfx, buzz } from '../audio.js?v=261220-1739';
import { cx, fx, pop, burst, drawHint, DT } from '../stage.js?v=261220-1739';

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
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha; cx.translate(x, y); cx.rotate(rot || 0); cx.scale(s, s);
  cx.strokeStyle = '#f4f1ff'; cx.lineWidth = 0.7; cx.beginPath(); cx.moveTo(0, -10); cx.lineTo(0, -5); cx.stroke();
  cx.fillStyle = g ? '#f9f871' : '#ff7a1a'; cx.fillRect(-1.5, -5.5, 3, 8);
  cx.fillStyle = '#0d0b1e'; cx.fillRect(-1.5, -3, 3, 0.7); cx.fillRect(-1.5, -0.8, 3, 0.7);
  cx.strokeStyle = '#2de2e6'; cx.lineWidth = 0.9; cx.beginPath(); cx.moveTo(0, 2.5); cx.lineTo(0, 7); cx.stroke();
  cx.fillStyle = '#ff2e88'; cx.beginPath(); cx.moveTo(0, 4.5); cx.lineTo(4, 10); cx.lineTo(-4, 10); cx.closePath(); cx.fill();
  cx.restore();
}
// steckender Pfeil, von vorn gesehen
function drawStuck(x, y, g, alpha) {
  cx.globalAlpha = alpha == null ? 1 : alpha;
  cx.strokeStyle = '#ff2e88'; cx.lineWidth = 0.8; cx.beginPath(); cx.moveTo(x - 2.4, y - 2.4); cx.lineTo(x + 2.4, y + 2.4); cx.moveTo(x + 2.4, y - 2.4); cx.lineTo(x - 2.4, y + 2.4); cx.stroke();
  cx.fillStyle = g ? '#f9f871' : '#ff7a1a'; cx.beginPath(); cx.arc(x, y, 1.3, 0, 7); cx.fill();
  cx.globalAlpha = 1;
}

export const darts = {
  id: 'darts', name: 'Darts',
  rules: 'Mitte 5 Punkte, nach außen 3, 2 und 1.',
  goal: 'Triff das pinke Feld oder die Mitte.',
  coinGoal: 'Der Punkt in der Mitte verdoppelt, der gelbe Ring bringt das 1,5-Fache, der pinke den Einsatz zurück. Außen ist der Einsatz weg.',
  odds: 'Mitte ×2 · Gelb ×1,5 · Pink ×1',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Abwurflinie am Boden
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.7; g.setLineDash([2.5, 2.5]); g.beginPath(); g.moveTo(20, 147); g.lineTo(80, 147); g.stroke(); g.setLineDash([]);
  },
  reset() { replayQ = []; labelT = 0; dart = null; stuck = []; missed = []; ph = 0; armed = false; drag = null; off.x = off.y = 0; endT = 0; },
  setLevel(l) { if (l <= 0) { tA = 0; return; } tA = Math.min(24, 5 + 4.5 * (l - 1)); S = 0.8 + 0.22 * (l - 1); },
  resetPhase() { ph = 0; stuck = []; },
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
    cx.strokeStyle = '#2de2e6'; cx.lineWidth = 0.8; cx.beginPath(); cx.moveTo(x - 9, -60); cx.lineTo(x - 9, CY - RB + 2); cx.moveTo(x + 9, -60); cx.lineTo(x + 9, CY - RB + 2); cx.stroke();
    cx.save(); cx.translate(x, CY); cx.scale(k, k);
    cx.fillStyle = '#151033'; cx.beginPath(); cx.arc(0, 0, RB, 0, 7); cx.fill();
    cx.strokeStyle = 'rgba(45,226,230,.35)'; cx.lineWidth = 0.4; cx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + Math.PI / 12; cx.moveTo(Math.cos(a) * R_OK, Math.sin(a) * R_OK); cx.lineTo(Math.cos(a) * RB, Math.sin(a) * RB); }
    cx.stroke();
    cx.strokeStyle = '#2de2e6'; cx.lineWidth = 1.5; cx.beginPath(); cx.arc(0, 0, RB, 0, 7); cx.stroke();
    cx.fillStyle = 'rgba(255,46,136,' + (0.24 + wob * 0.2) + ')'; cx.beginPath(); cx.arc(0, 0, R_OK, 0, 7); cx.fill();
    cx.strokeStyle = '#ff2e88'; cx.lineWidth = 1.1; cx.beginPath(); cx.arc(0, 0, R_OK, 0, 7); cx.stroke();
    cx.fillStyle = '#151033'; cx.beginPath(); cx.arc(0, 0, 9, 0, 7); cx.fill();
    cx.strokeStyle = '#f9f871'; cx.lineWidth = 1; cx.beginPath(); cx.arc(0, 0, 9, 0, 7); cx.stroke();
    cx.fillStyle = '#f9f871'; cx.beginPath(); cx.arc(0, 0, R_BULL, 0, 7); cx.fill();
    if (o.coins) { // Faktoren auf der Scheibe
      cx.font = '700 3.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = '#0d0b1e'; cx.fillText('×2', 0, 0.2); cx.fillStyle = '#f9f871'; cx.fillText('×1,5', 0, -6.4); cx.fillStyle = '#ffd0e4'; cx.fillText('×1', 0, -13); cx.fillStyle = '#8f8ab8'; cx.fillText('×0', 0, -22);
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
      cx.fillStyle = 'rgba(0,0,0,.5)'; cx.beginPath(); cx.ellipse(HX + off.x, 146, 6, 1.6, 0, 0, 7); cx.fill();
      if (gold) { cx.strokeStyle = '#f9f871'; cx.lineWidth = 0.6; cx.setLineDash([1.5, 1.5]); cx.beginPath(); cx.arc(HX + off.x, HY + bob + off.y, 13, 0, 7); cx.stroke(); cx.setLineDash([]); }
      drawDart(HX + off.x, HY + bob + off.y, 1, gold, off.x * 0.04);
      if (!hinted) drawHint(HY);
    }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const w = cx.measureText(label + ' wirft').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - w / 2, 82.5, w, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' wirft', 50, 88.3); }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) drawDart(50 - (left - 1) * 3.5 + i * 7, 154.5, 0.38, o.reserveGold && i === left - 1);
  }
};
