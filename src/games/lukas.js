// Hau den Lukas: Ein Kraftbalken läuft am Turm auf und ab. Im richtigen Moment tippen,
// dann schießt der Schlitten so hoch, wie der Balken gerade stand. Ganz oben läutet die Glocke.
import { clamp } from '../util.js?v=261220-2017';
import { sfx, buzz } from '../audio.js?v=261220-2017';
import { cx, fx, pop, burst, DT, DISP } from '../stage.js?v=261220-2017';

const X = 50, YB = 138, YT = 34, BELL = 0.88, NEAR = 0.72; // Turm unten, oben, Schwellen für Glocke und "knapp"
let emit = () => {};
let lvl = 1, ph = 0, armed = false, gold = false, hinted = false, puck = null, replayQ = [], label = '', labelT = 0, demoT = 0, ring = 0, hit = 0;
// Balken: Dreieckswelle von 0 bis 1, mit der Stufe schneller
const period = () => Math.max(0.62, 1.15 - 0.09 * (lvl - 1));
const mark = () => { const q = (ph / period()) % 1; return q < 0.5 ? q * 2 : 2 - q * 2; };
const yOf = m => YB - (YB - YT) * m;
function strike(m, g, own, quiet) { puck = { m, g: !!g, own, quiet, t: 0, st: 'up', at: 0 }; hit = 1; if (!quiet) { sfx.thunk(); fx.shake = 1.6; } }
function land(p, o) {
  const bell = p.m >= BELL, near = !bell && p.m >= NEAR, pts = (bell ? 3 : near ? 1 : 0) * (p.g ? 2 : 1), mult = bell ? 2 : near ? 1 : 0;
  p.ok = bell;
  if (bell) {
    ring = 1; burst(X, YT - 6, 26, p.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 30, v1: 60 });
    if (!p.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 2; if (p.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (!p.quiet && near) sfx.score();
  if (!p.quiet) pop(bell ? 'GLOCKE ' + (p.own ? (o.coins ? '×2' : '+' + pts) : '') : near ? 'KNAPP ' + (p.own ? (o.coins ? '×1' : '+' + pts) : '') : p.m < 0.35 ? 'Zu schwach' : 'Daneben', X, bell ? 60 : 96, bell ? '#f9f871' : near ? '#2de2e6' : '#f4f1ff', bell ? 6.5 : 5, 1.2);
  if (p.own && (bell || near)) emit('score', { pts, ok: bell, mult });
}

export const lukas = {
  id: 'lukas', name: 'Hau den Lukas',
  rules: 'Glocke 3 Punkte, knapp darunter 1.',
  goal: 'Tipp, wenn der Balken ganz oben ist.',
  coinGoal: 'Läutet die Glocke, wird dein Einsatz verdoppelt. Knapp darunter gibt es ihn zurück.',
  odds: 'Glocke ×2 · knapp ×1',
  init(e) { emit = e; },
  backdrop(g) {
    // Sockel
    g.fillStyle = '#05040d'; g.fillRect(X - 16, YB + 2, 32, 8); g.strokeStyle = '#ff2e88'; g.lineWidth = 0.9; g.strokeRect(X - 16, YB + 2, 32, 8);
    g.fillStyle = '#f9f871'; g.font = '400 2.4px ' + DISP; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HAU DEN LUKAS', X, YB + 6.2);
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
  clearReplays() { replayQ.length = 0; },
  step(o) {
    ph += DT; ring = Math.max(0, ring - DT * 1.6); hit = Math.max(0, hit - DT * 5); labelT = Math.max(0, labelT - DT);
    if (!puck && replayQ.length && o.replays) { const q = replayQ.shift(); strike(q.m, q.g, false, false); label = q.n; labelT = 2; }
    if (o.demo && !puck) { demoT -= DT; if (demoT <= 0) { demoT = 1.6; strike(0.3 + Math.random() * 0.7, Math.random() < 0.2, false, true); } }
    const p = puck; if (!p) return;
    p.t += DT;
    if (p.st === 'up') { if (p.t >= 0.55) { p.st = 'top'; p.t = 0; land(p, o); } }
    else if (p.st === 'top') { if (p.t >= 0.35) { p.st = 'down'; p.t = 0; } }
    else if (p.t >= 0.5) { puck = null; if (p.own) emit('end', { ok: !!p.ok }); }
  },
  draw(o) {
    // Turm mit Skala
    cx.fillStyle = '#151033'; cx.fillRect(X - 5, YT - 2, 10, YB - YT + 4);
    cx.strokeStyle = '#2de2e6'; cx.lineWidth = 0.9; cx.strokeRect(X - 5, YT - 2, 10, YB - YT + 4);
    cx.fillStyle = 'rgba(249,248,113,.35)'; cx.fillRect(X - 5, yOf(1), 10, yOf(BELL) - yOf(1));                 // Glockenzone
    cx.fillStyle = 'rgba(255,46,136,.3)'; cx.fillRect(X - 5, yOf(BELL), 10, yOf(NEAR) - yOf(BELL));             // knapp
    cx.strokeStyle = 'rgba(45,226,230,.5)'; cx.lineWidth = 0.4; cx.beginPath(); for (let i = 1; i < 10; i++) { const y = yOf(i / 10); cx.moveTo(X - 5, y); cx.lineTo(X - 2.5, y); } cx.stroke();
    // Glocke
    const sw = Math.sin(performance.now() / 40) * ring * 2.2;
    cx.save(); cx.translate(X + sw, YT - 9);
    cx.fillStyle = ring > 0.5 ? '#ffffff' : '#f9f871'; cx.fillRect(-4, -4, 8, 6); cx.fillRect(-5, 2, 10, 2); cx.fillRect(-1, -6, 2, 2); cx.fillStyle = '#ff2e88'; cx.fillRect(-1, 4, 2, 2);
    cx.restore();
    if (ring > 0) { cx.globalAlpha = ring * 0.8; cx.strokeStyle = '#f9f871'; cx.lineWidth = 0.8; cx.beginPath(); cx.arc(X, YT - 8, 8 + (1 - ring) * 14, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    // Schlitten
    const p = puck; let m = 0, col = '#ff7a1a';
    if (p) { const e = p.st === 'up' ? 1 - Math.pow(1 - clamp(p.t / 0.55, 0, 1), 2.2) : p.st === 'top' ? 1 : 1 - Math.pow(clamp(p.t / 0.5, 0, 1), 2); m = p.m * e; if (p.g) col = '#f9f871'; }
    cx.fillStyle = col; cx.fillRect(X - 4, yOf(m) - 2.2, 8, 4.4); cx.fillStyle = '#0d0b1e'; cx.fillRect(X - 4, yOf(m) - 0.4, 8, 0.8);
    // Schlagfläche
    cx.fillStyle = '#ff2e88'; cx.fillRect(X - 9, YB + 0.6 + hit * 1.2, 18, 2.2 - hit * 0.8);
    // Kraftbalken neben dem Turm
    if (armed && !p) {
      const mk = mark(), y = yOf(mk), hot = mk >= BELL;
      cx.fillStyle = '#05040d'; cx.fillRect(X + 9, YT - 2, 5, YB - YT + 4); cx.strokeStyle = '#8f8ab8'; cx.lineWidth = 0.5; cx.strokeRect(X + 9, YT - 2, 5, YB - YT + 4);
      cx.fillStyle = hot ? '#f9f871' : '#f4f1ff'; cx.fillRect(X + 8, y - 1.4, 7, 2.8);
      cx.beginPath(); cx.moveTo(X + 7.6, y); cx.lineTo(X + 5.4, y - 1.8); cx.lineTo(X + 5.4, y + 1.8); cx.closePath(); cx.fill();
      if (gold) { cx.strokeStyle = '#f9f871'; cx.lineWidth = 0.5; cx.setLineDash([1.5, 1.5]); cx.strokeRect(X - 7, YT - 4, 14, YB - YT + 8); cx.setLineDash([]); }
      if (!hinted) { const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 3.2px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('TIPP, WENN DER BALKEN', X, 152); cx.fillText('GANZ OBEN IST', X, 157.5); cx.globalAlpha = 1; }
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#ff7a1a'; cx.fillRect(8 + i * 7, 153, 5, 3); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' haut zu').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 14, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' haut zu', 50, 19.8); }
  }
};
