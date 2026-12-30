// Dosenwerfen: Sechs Dosen stehen als Pyramide auf dem Brett. Wischen nach oben: Das Tempo bestimmt die Höhe, die Richtung die Seite.
// Der Ball reißt mit, was er berührt. Was darauf stand, verliert den Halt und fällt hinterher. Unten in der Mitte räumt alles ab.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdisc, pell, pdots, fx, pop, burst, drawHint, DT, DISP } from '../stage.js?v=261230-1651';

const HX = 50, HY = 132, R0 = 8.5, R1 = 6, DUR = 0.4;   // Ball: Startpunkt, Größe in der Hand und am Brett, Flugzeit
const SY = 94, CW = 12.4, CH = 16, GAP = 13.2, FLOOR = 126; // Brett, Dosenmaße, Abstand, Boden vor der Bude
const COL = [['#ff2e88', '#ff8fc0', '#a8145a'], ['#2de2e6', '#aef6f8', '#14888b'], ['#ff7a1a', '#ffb98a', '#a84a08']];
// Plätze der Pyramide: x = Versatz zur Mitte, row = Reihe von unten, on = steht auf diesen Dosen
const SPOTS = [
  { x: -GAP, row: 0, on: [] }, { x: 0, row: 0, on: [] }, { x: GAP, row: 0, on: [] },
  { x: -GAP / 2, row: 1, on: [0, 1] }, { x: GAP / 2, row: 1, on: [1, 2] }, { x: 0, row: 2, on: [3, 4] }
];
let emit = () => {};
let lvl = 1, stack = [], ball = null, armed = false, gold = false, drag = null, off = { x: 0, y: 0 }, hinted = false;
let endT = 0, last = null, used = false, demoT = 0, replayQ = [], label = '', labelT = 0, drop = 0, tidy = 0;

function build() { stack = SPOTS.map((s, i) => ({ i, x: HX + s.x, y: SY - s.row * CH, vx: 0, vy: 0, a: 0, w: 0, st: 0, wait: 0, wob: 0, bn: 0, c: COL[(s.row + i) % 3] })); used = false; drop = 1; }
// So weit darf der Ball neben der Mitte landen, damit auch die beiden äußeren unteren Dosen mitgehen. Mit jeder Stufe enger.
const sweep = () => Math.max(1.6, 3.4 - 0.3 * (lvl - 1));
// Welche Dosen fallen bei einem Treffer an der Stelle (tx, ty)? Ergebnis je Dose: 0 steht, 1 getroffen, 2 verliert den Halt
function judge(tx, ty, sw) {
  const res = SPOTS.map(() => 0); if (ty > SY + 2) return res;
  SPOTS.forEach((s, i) => {
    const y1 = SY - s.row * CH, y0 = y1 - CH, dx = Math.max(0, Math.abs(tx - HX - s.x) - CW / 2), dy = Math.max(0, y0 - ty, ty - y1);
    if (Math.hypot(dx, dy) < R1 - 0.6) res[i] = 1;
  });
  if (res[1] && Math.abs(tx - HX) <= sw && ty > SY - CH - 4) res[0] = res[2] = 1;
  for (const i of [3, 4, 5]) if (!res[i] && SPOTS[i].on.some(k => res[k])) res[i] = 2;
  return res;
}
function hit(b, o) {
  const res = judge(b.tx, b.ty, b.sw), n = res.filter(Boolean).length; used = true;
  stack.forEach((c, i) => {
    if (!res[i]) { if (n) c.wob = 1; return; }
    const dx = c.x - b.tx, far = SPOTS[i].row;
    if (res[i] === 1) { c.st = 1; c.vx = dx * 4.2 + (dx >= 0 ? 7 : -7); c.vy = -46 - far * 8 - Math.abs(dx) * 0.6; c.w = (dx >= 0 ? 1 : -1) * (5 + Math.abs(dx) * 0.5); }
    else { const gone = SPOTS[i].on.filter(k => res[k]), side = gone.length === 1 ? Math.sign(SPOTS[gone[0]].x - SPOTS[i].x) : (i === 3 ? -1 : i === 4 ? 1 : b.tx > HX ? -1 : 1); c.st = 2; c.wait = 0.07 * far; c.vx = side * (9 + far * 3); c.vy = 0; c.w = side * 3.4; }
  });
  const pts = (n === 6 ? 3 : n === 5 ? 1 : 0) * (b.g ? 2 : 1), mult = n === 6 ? 2 : n === 5 ? 1 : 0, ok = n === 6;
  if (n) {
    burst(b.tx, b.ty, n === 6 ? 30 : 12, b.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 26, v1: 55 });
    if (!b.quiet) { sfx.rim(); sfx.thunk(); setTimeout(() => sfx.rim(), 130); if (n > 3) setTimeout(() => sfx.board(), 260); fx.shake = n === 6 ? 2.6 : 1.5; }
  } else if (!b.quiet) { if (b.ty > SY + 2 && b.ty < SY + 14) sfx.board(); else sfx.floor(); }
  if (!b.quiet) {
    if (ok) { sfx.gold(); fx.hype = 1; if (b.own) { fx.slow = 0.35; fx.flash = 1; fx.flashC = '#f9f871'; } } else if (mult) sfx.score();
    if (b.own) buzz(ok ? [30, 40, 60, 40, 90] : n ? [20, 30, 20] : 15);
    pop(ok ? 'ABGERÄUMT ' + (b.own ? (o.coins ? '×2' : '+' + pts) : '') : n ? n + ' VON 6' + (b.own && mult ? (o.coins ? ' ×1' : ' +' + pts) : '') : b.ty > SY + 2 ? 'Zu tief' : b.ty < SY - 3 * CH - 4 ? 'Zu hoch' : 'Daneben', 50, 38, ok ? '#f9f871' : mult ? '#2de2e6' : '#f4f1ff', ok ? 6 : 5, 1.4);
  }
  if (mult) emit(b.own ? 'score' : 'rscore', { pts, ok, mult });
  last = { own: b.own, ok }; endT = n ? 1.35 : 0.7;
}
function drawCan(c) {
  const [m, l, d] = c.c, w = CW - 0.6, hh = CH, e = 1.7;
  cx.save(); cx.translate(c.x, c.y - hh / 2); cx.rotate(c.a);
  const y0 = -hh / 2, y1 = hh / 2, X = -w / 2;
  cx.fillStyle = '#0d0b1e'; cx.fillRect(X - 0.6, y0 + e * 0.5, w + 1.2, hh - e); pell(0, y1 - e * 0.6, w / 2 + 0.6, e + 0.5); pell(0, y0 + e * 0.6, w / 2 + 0.6, e + 0.5);
  cx.fillStyle = m; cx.fillRect(X, y0 + e * 0.6, w, hh - e * 1.2); pell(0, y1 - e * 0.6, w / 2, e);
  cx.fillStyle = l; cx.fillRect(X + 1.2, y0 + 2, 1.7, hh - 3.4); cx.fillStyle = d; cx.fillRect(X + w - 2.6, y0 + 2, 2.6, hh - 3.4);
  // Etikett mit Stern
  cx.fillStyle = '#f4f1ff'; cx.fillRect(X, -2.6, w, 5.6); cx.fillStyle = 'rgba(13,11,30,.18)'; cx.fillRect(X + w - 2.6, -2.6, 2.6, 5.6);
  cx.fillStyle = m; cx.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? 0.95 : 2.2; cx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * q, 0.3 + Math.sin(a) * q); } cx.closePath(); cx.fill();
  cx.fillStyle = '#c9c5e8'; pell(0, y0 + e * 0.6, w / 2, e); cx.fillStyle = '#8f8ab8'; pell(0, y0 + e * 0.6, w / 2 - 1.2, e * 0.6);
  cx.restore();
}
function drawBall(x, y, r, g, rot) {
  pdisc(x, y, r * 1.08, '#0d0b1e'); pdisc(x, y, r, g ? '#f9f871' : '#f4f1ff');
  cx.save(); cx.translate(x, y); cx.rotate(rot || 0); cx.strokeStyle = '#ff2e88'; cx.lineWidth = r * 0.13;
  cx.beginPath(); cx.arc(-r * 1.15, 0, r * 0.85, -0.85, 0.85); cx.stroke(); cx.beginPath(); cx.arc(r * 1.15, 0, r * 0.85, Math.PI - 0.85, Math.PI + 0.85); cx.stroke();
  cx.restore();
}
const gauss = () => Math.random() + Math.random() + Math.random() + Math.random() - 2; // etwa −2 bis 2, Streuung rund 0,58
function toss(d, own, quiet) { ball = { tx: d.tx, ty: d.ty, sw: d.sw, g: !!d.g, own, quiet, t: 0, st: 'fly', rot: 0 }; if (!quiet) sfx.throw(); }

export const cans = {
  id: 'cans', name: 'Dosenwerfen',
  rules: 'Alle sechs Dosen 3 Punkte, fünf 1 Punkt.',
  goal: 'Räum alle sechs Dosen mit einem Wurf ab.',
  coinGoal: 'Wisch nach oben und räum die Dosen ab. Alle sechs verdoppeln den Einsatz, fünf bringen ihn zurück. Tipp: Ziel unten in die Mitte.',
  odds: '6 Dosen ×2 · 5 Dosen ×1',
  init(e) { emit = e; build(); },
  backdrop(g, B) {
    // Bude: dunkle Rückwand, gestreifte Markise mit Bögen, Pfosten
    g.fillStyle = '#0a0818'; g.fillRect(8, 20, 84, SY - 18);
    g.fillStyle = '#4b4780'; g.fillRect(6, 20, 3, 92); g.fillRect(91, 20, 3, 92);
    for (let i = 0; i < 10; i++) { const x = 3 + i * 9.4; g.fillStyle = i % 2 ? '#f4f1ff' : '#ff2e88'; g.fillRect(x, 12, 9.4, 12); g.beginPath(); g.arc(x + 4.7, 24, 4.7, 0, Math.PI); g.fill(); }
    g.fillStyle = '#0d0b1e'; g.fillRect(3, 11, 94, 1);
  },
  reset() { ball = null; replayQ = []; labelT = 0; armed = false; drag = null; off.x = off.y = 0; endT = 0; build(); },
  setLevel(l) { if (l > 0) lvl = l; },
  resetPhase() {},
  // Vor jedem Wurf steht die Pyramide wieder
  fresh() { if (used && !ball) build(); },
  arm(g) { if (used) build(); armed = true; gold = !!g; },
  disarm() { armed = false; drag = null; off.x = off.y = 0; },
  armed: () => armed,
  busy: () => !!ball || endT > 0,
  down(p) { if (!armed || ball) return; drag = [p]; },
  move(p) { if (!drag) return; drag.push(p); off.x = clamp((p.x - drag[0].x) * 0.3, -6, 6); off.y = clamp((p.y - drag[0].y) * 0.3, -8, 5); },
  up(p) {
    if (!drag) return; const s = drag; drag = null; off.x = off.y = 0; s.push(p);
    const e = s[s.length - 1]; let first = e;
    for (let i = s.length - 1; i >= 0; i--) { if (e.t - s[i].t > 120) break; first = s[i]; }
    const dt = (e.t - first.t) / 1000; if (dt < 0.008 || !armed || ball) return;
    const fxv = (e.x - first.x) / dt, sp = -(e.y - first.y) / dt; if (sp < 140) return;
    // Tempo 500 trifft die Höhe der unteren Reihe. Die Höhe reagiert ruhiger als bei Darts, die Seite genauso.
    const ty = HY - 2 - (Math.min(sp, 1200) - 160) * 0.135, tx = HX + clamp(fxv / sp, -1.2, 1.2) * (HY - ty) * 0.55, d = { tx, ty, sw: sweep(), g: gold };
    hinted = true; armed = false; toss(d, true, false); buzz(12); emit('launch', d);
  },
  cancel() { drag = null; off.x = off.y = 0; },
  queueReplay(d) {
    if (replayQ.length >= 6 || !d || !isFinite(d.tx) || !isFinite(d.ty)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), tx: clamp(+d.tx, -60, 160), ty: clamp(+d.ty, -60, 140), sw: clamp(+d.sw || 3, 1, 4), g: !!d.g });
  },
  clearReplays() { replayQ.length = 0; },
  // Wurf eines Bots
  auto(e = 1) { return { tx: HX + gauss() * 7 * e, ty: SY - 9 + gauss() * 13 * e, sw: sweep(), g: false }; },
  step(o) {
    labelT = Math.max(0, labelT - DT); drop = Math.max(0, drop - DT * 3.5);
    if (!ball && endT <= 0 && replayQ.length && o.replays) { const q = replayQ.shift(); if (used) build(); toss(q, false, false); label = q.n; labelT = 1.8; }
    if (o.demo && !ball && endT <= 0) { demoT -= DT; if (demoT <= 0) { demoT = 0.9; if (used) build(); toss({ tx: HX + gauss() * 8, ty: SY - 8 + gauss() * 14, sw: 3, g: Math.random() < 0.2 }, false, true); } }
    // Nach dem Wurf wird die Pyramide von selbst wieder aufgebaut. Sonst sah der Nächste in Karte und Countdown nur den Trümmerhaufen.
    if (used && !ball && endT <= 0) { tidy += DT; if (tidy > 1.2) build(); } else tidy = 0;
    const b = ball;
    if (b) {
      b.t += DT; b.rot += DT * 9;
      if (b.st === 'fly' && b.t >= DUR) { b.st = 'fall'; b.x = b.tx; b.y = b.ty; b.vy = b.ty > SY + 2 && b.ty < SY + 14 ? -18 : 6; b.vx = (Math.random() - 0.5) * 10; b.far = !judge(b.tx, b.ty, b.sw).some(Boolean) && b.ty <= SY + 2; hit(b, o); }
      else if (b.st === 'fall') { b.vy += 260 * DT; b.x += b.vx * DT; b.y += b.vy * DT; if (b.y > FLOOR + 30 || b.t > 2) ball = null; }
    }
    for (const c of stack) {
      c.wob = Math.max(0, c.wob - DT * 1.4);
      if (!c.st) continue;
      if (c.wait > 0) { c.wait -= DT; continue; }
      if (c.st === 3) continue;
      c.vy += 230 * DT; c.x += c.vx * DT; c.y += c.vy * DT; c.a += c.w * DT;
      if (c.y > FLOOR && c.vy > 0) { c.y = FLOOR; if (c.bn++ < 2) { c.vy *= -0.34; c.vx *= 0.6; c.w *= 0.5; } else { c.st = 3; c.a = Math.round(c.a / (Math.PI / 2)) * Math.PI / 2; } }
    }
    if (endT > 0) { endT -= DT; if (endT <= 0 && last) { emit(last.own ? 'end' : 'rend', { ok: last.ok }); last = null; } }
  },
  draw(o) {
    // Brett
    cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(12, SY + 6, 76, 3);
    cx.fillStyle = '#0d0b1e'; cx.fillRect(10, SY - 0.6, 80, 7.2); cx.fillStyle = '#7a4a22'; cx.fillRect(11, SY, 78, 5.6); cx.fillStyle = '#a8713a'; cx.fillRect(11, SY, 78, 1.4);
    const b = ball, t = performance.now() / 1000;
    if (b && b.st === 'fall' && b.far) drawBall(b.x, b.y, R1 * 0.8, b.g, b.rot);
    for (const c of stack) if (!c.st || c.wait > 0) { const s = c.wob > 0 ? Math.sin(t * 26 + c.i) * c.wob * 0.07 : 0, y = c.y; c.a = s; c.y = y - drop * drop * (8 + SPOTS[c.i].row * 6); drawCan(c); c.y = y; }
    for (const c of stack) if (c.st && !(c.wait > 0)) drawCan(c);
    if (b) {
      if (b.st === 'fly') { const q = b.t / DUR, e = 1 - (1 - q) * (1 - q), x = HX + (b.tx - HX) * e, y = HY + (b.ty - HY) * e - Math.sin(q * Math.PI) * 11; drawBall(x, y, R0 + (R1 - R0) * q, b.g, b.rot); }
      else if (!b.far) drawBall(b.x, b.y, R1, b.g, b.rot);
    }
    if (armed && !b) {
      const bob = drag ? 0 : Math.sin(performance.now() / 320) * 1.1;
      cx.fillStyle = 'rgba(0,0,0,.5)'; pell(HX + off.x, 144, R0, R0 * 0.26);
      if (gold) pdots(HX + off.x, HY + bob + off.y, R0 + 2.5, '#f9f871');
      drawBall(HX + off.x, HY + bob + off.y, R0, gold, off.x * 0.05);
      if (!hinted) { drawHint(HY - 4, true); cx.fillStyle = '#2de2e6'; cx.font = '400 3.2px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('NACH OBEN WISCHEN', 50, 152); }
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) drawBall(50 - (left - 1) * 4 + i * 8, 155.5, 3, o.reserveGold && i === left - 1);
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const w = cx.measureText(label + ' wirft').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - w / 2, 102.5, w, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' wirft', 50, 108.3); }
  }
};
