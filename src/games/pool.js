// Billard von oben: ein Stoß. Die weiße Kugel muss die pinke in eine Tasche schieben. Gezogen wird wie beim Minigolf:
// nach hinten ziehen holt Schwung, loslassen stößt. Der Queue zieht sichtbar mit zurück, eine Hilfslinie zeigt, wo die
// Weiße die Pinke trifft. Mit der Stufe werden der Schnittwinkel größer, die Wege länger und die Taschen enger.
import { clamp, seeded } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdisc, fx, pop, burst, DT, DISP } from '../stage.js?v=261230-1651';

// Tisch (Spielfläche innen) und Kugelradius
const L = 13, R = 87, T = 28, B = 144, MY = (T + B) / 2, BR = 2.5;
const FR = 30;                    // Rollreibung: Bremsen pro Sekunde
const VMIN = 45, VMAX = 170;      // Tempo bei kürzestem und längstem Zug
const PULL = 42;                  // Zuglänge für volle Stärke
const NEAR = 11;                 // bleibt die Pinke so nah an einer Tasche liegen, gibt es den Einsatz zurück
// Sechs Taschen: vier Ecken, zwei Mitten. a = Richtung in den Tisch hinein, w = halber Winkel, aus dem man sie gut anspielt
const POCKETS = [
  { x: L + 0.6, y: T + 0.6, a: Math.PI / 4, w: 0.38 }, { x: R - 0.6, y: T + 0.6, a: Math.PI * 3 / 4, w: 0.38 },
  { x: L - 0.6, y: MY, a: 0, w: 0.6 }, { x: R + 0.6, y: MY, a: Math.PI, w: 0.6 },
  { x: L + 0.6, y: B - 0.6, a: -Math.PI / 4, w: 0.38 }, { x: R - 0.6, y: B - 0.6, a: -Math.PI * 3 / 4, w: 0.38 }
];
let emit = () => {};
let lvl = 1, pr = 6, c0 = { x: 50, y: 124 }, o0 = { x: 50, y: 70 };
let shot = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, nextLay = null;
// Zufall für die Aufstellung: im Training echter Zufall, in einer Partie für alle derselbe (seed). Dann bleibt nach dem Wurf
// die Endlage liegen (fixed), bis der nächste Wurf seine eigene Aufstellung bekommt.
let rnd = Math.random, fixed = false, stale = false, rest = null;
const inside = (p, m) => p.x > L + m && p.x < R - m && p.y > T + m && p.y < B - m;
function layout() {
  stale = false;
  rest = null;
  pr = Math.max(5.4, 6 - 0.15 * (lvl - 1));
  const maxCut = [8, 13, 18, 24, 30][Math.min(4, lvl - 1)] * Math.PI / 180;
  for (let i = 0; i < 80; i++) {
    const P = POCKETS[Math.floor(rnd() * 4)]; // Zieltasche oben oder in der Mitte, die Weiße liegt darunter
    const a = P.a + (rnd() * 2 - 1) * P.w, ux = Math.cos(a), uy = Math.sin(a);
    const d = 15 + lvl + rnd() * (4 + lvl * 1.5), o = { x: P.x + ux * d, y: P.y + uy * d };
    const cut = (rnd() * 2 - 1) * maxCut, wa = a + cut, dc = 14 + lvl * 1.5 + rnd() * (8 + lvl);
    const c = { x: o.x + ux * 2 * BR + Math.cos(wa) * dc, y: o.y + uy * 2 * BR + Math.sin(wa) * dc };
    if (!inside(o, 5) || !inside(c, 6) || c.y < o.y + 4) continue;
    if (POCKETS.some(q => Math.hypot(c.x - q.x, c.y - q.y) < 14)) continue;
    o0 = { x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 }; c0 = { x: Math.round(c.x * 10) / 10, y: Math.round(c.y * 10) / 10 }; return;
  }
  o0 = { x: 30, y: 50 }; c0 = { x: 56, y: 104 };
}
const layData = () => ({ lay: 1, cx: c0.x, cy: c0.y, ox: o0.x, oy: o0.y, pr, g: gold });
function setLay(q) { stale = false; rest = null; c0 = { x: q.cx, y: q.cy }; o0 = { x: q.ox, y: q.oy }; pr = q.pr; gold = q.g; }
function cleanLay(d) {
  if (!d || !isFinite(d.cx) || !isFinite(d.ox)) return null;
  return { cx: clamp(+d.cx, L + BR, R - BR), cy: clamp(+d.cy, T + BR, B - BR), ox: clamp(+d.ox, L + BR, R - BR), oy: clamp(+d.oy, T + BR, B - BR), pr: clamp(+d.pr || 6, 4, 6.5), g: !!d.g };
}
const mk = p => ({ x: p.x, y: p.y, vx: 0, vy: 0, sunk: 0, at: null });
function hit(vx, vy, g, own, quiet) {
  stale = true; shot = { c: mk(c0), o: mk(o0), g: !!g, own, quiet, st: 'roll', t: 0, at: 0, touched: false, ok: false };
  shot.c.vx = vx; shot.c.vy = vy; if (!quiet) sfx.thunk();
}
// Ein Teilschritt für eine Kugel: bremsen, rollen, in eine Tasche fallen oder an der Bande abprallen
function move(s, b, dt) {
  if (b.sunk) return;
  const sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const n = Math.max(0, sp - FR * dt); b.vx *= n / sp; b.vy *= n / sp; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  for (const q of POCKETS) if (Math.hypot(b.x - q.x, b.y - q.y) < pr) { b.sunk = 1; b.at = q; b.vx = b.vy = 0; if (!s.quiet) { sfx.floor(); if (s.own) buzz(25); } return; }
  let hitW = false;
  if (b.x < L + BR) { b.x = L + BR; b.vx = Math.abs(b.vx) * 0.8; hitW = true; } else if (b.x > R - BR) { b.x = R - BR; b.vx = -Math.abs(b.vx) * 0.8; hitW = true; }
  if (b.y < T + BR) { b.y = T + BR; b.vy = Math.abs(b.vy) * 0.8; hitW = true; } else if (b.y > B - BR) { b.y = B - BR; b.vy = -Math.abs(b.vy) * 0.8; hitW = true; }
  if (hitW && !s.quiet && Math.hypot(b.vx, b.vy) > 12) sfx.board();
}
function sub(s, dt) {
  move(s, s.c, dt); move(s, s.o, dt);
  if (s.c.sunk || s.o.sunk) return;
  let nx = s.o.x - s.c.x, ny = s.o.y - s.c.y, d = Math.hypot(nx, ny); if (d >= 2 * BR || d < 0.0001) return;
  nx /= d; ny /= d; const ov = (2 * BR - d) / 2; s.c.x -= nx * ov; s.c.y -= ny * ov; s.o.x += nx * ov; s.o.y += ny * ov;
  const vr = (s.c.vx - s.o.vx) * nx + (s.c.vy - s.o.vy) * ny; if (vr <= 0) return;
  const j = 0.98 * vr; s.c.vx -= j * nx; s.c.vy -= j * ny; s.o.vx += j * nx; s.o.vy += j * ny;
  if (!s.touched && !s.quiet) { sfx.rim(); if (s.own) buzz(15); } s.touched = true;
}
const nearPocket = b => POCKETS.some(q => Math.hypot(b.x - q.x, b.y - q.y) < NEAR);
function finish(s, o) {
  const foul = !!s.c.sunk, sunk = !!s.o.sunk && !foul, near = !sunk && !foul && s.touched && !s.o.sunk && nearPocket(s.o);
  const pts = (sunk ? 2 : near ? 1 : 0) * (s.g ? 2 : 1), mult = sunk ? 2 : near ? 1 : 0;
  s.st = 'done'; s.at = 0; s.ok = sunk;
  if (sunk) {
    burst(s.o.at.x, s.o.at.y, 24, s.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 28, v1: 55 });
    if (!s.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 1.6; if (s.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (near && !s.quiet) sfx.score(); else if (foul && !s.quiet) sfx.wrong();
  if (!s.quiet) pop(sunk ? 'VERSENKT ' + (s.own ? (o.coins ? '×2' : '+' + pts) : '') : foul ? 'Weiße versenkt' : near ? 'KNAPP ' + (s.own ? (o.coins ? '×1' : '+' + pts) : '') : !s.touched ? 'Nicht getroffen' : 'Daneben', 50, sunk ? 62 : 92, sunk ? '#f9f871' : near ? '#2de2e6' : '#f4f1ff', sunk ? 6.2 : 4.8, 1.2);
  if (sunk || near) emit(s.own ? 'score' : 'rscore', { pts, ok: sunk, mult });
}
// Aus dem Zug wird der Stoß: Richtung entgegen dem Zug, Stärke nach der Länge. Zu kurze Züge zählen nicht.
function aim(show) {
  const dx = drag.a.x - drag.b.x, dy = drag.a.y - drag.b.y, len = Math.hypot(dx, dy); if (len < (show ? 2 : 5)) return null;
  const p = clamp((len - 4) / PULL, 0, 1), v = VMIN + (VMAX - VMIN) * p;
  return { ux: dx / len, uy: dy / len, vx: dx / len * v, vy: dy / len * v, v, p };
}
// Wo trifft die Weiße in Richtung (ux, uy) zuerst: die Pinke (dann mit Geisterkugel) oder die Bande?
function firstContact(ux, uy) {
  const rx = o0.x - c0.x, ry = o0.y - c0.y, along = rx * ux + ry * uy, off2 = rx * rx + ry * ry - along * along, rr = 4 * BR * BR;
  if (along > 0 && off2 < rr) { const t = along - Math.sqrt(rr - off2); return { x: c0.x + ux * t, y: c0.y + uy * t, ball: true }; }
  let t = 1e9;
  if (ux < 0) t = Math.min(t, (L + BR - c0.x) / ux); else if (ux > 0) t = Math.min(t, (R - BR - c0.x) / ux);
  if (uy < 0) t = Math.min(t, (T + BR - c0.y) / uy); else if (uy > 0) t = Math.min(t, (B - BR - c0.y) / uy);
  return { x: c0.x + ux * t, y: c0.y + uy * t, ball: false };
}
function drawBall(x, y, r, col) {
  pdisc(x + r * 0.3, y + r * 0.4, r, 'rgba(0,0,0,.35)'); pdisc(x, y, r + 0.4, '#0d0b1e'); pdisc(x, y, r, col); pdisc(x - r * 0.32, y - r * 0.34, r * 0.26, 'rgba(255,255,255,.85)');
}

export const pool = {
  id: 'pool', name: 'Billard',
  rules: 'Versenkt 2 Punkte, knapp vor der Tasche 1.',
  goal: 'Zieh nach hinten und stoß die pinke Kugel mit der weißen in eine Tasche.',
  coinGoal: 'Zieh nach hinten und lass los: Die weiße Kugel muss die pinke in eine Tasche schieben. Versenkt verdoppelt den Einsatz, knapp vor der Tasche gibt es ihn zurück. Fällt die Weiße hinein, ist er weg.',
  odds: 'Versenkt ×2 · Knapp ×1',
  init(e) { emit = e; },
  backdrop() {},
  seed(n) { rnd = n == null ? Math.random : seeded(n); fixed = n != null; if (!shot && !armed) layout(); },
  reset() { nextLay = null; shot = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  // Wurf eines Bots: fresh stellt neu auf, falls die letzte Aufstellung schon bespielt ist
  fresh() { if (stale) layout(); },
  resetPhase() { nextLay = null; },
  lay() { return layData(); },
  arm(g) { if (rest) layout(); armed = true; gold = !!g; emit('layout', layData()); },
  disarm() { armed = false; drag = null; },
  armed: () => armed,
  busy: () => !!shot,
  down(p) { if (!armed || shot) return; drag = { a: p, b: p }; },
  move(p) { if (drag) drag.b = p; },
  up(p) {
    if (!drag) return; drag.b = p; const s = aim(); drag = null; if (!s || !armed || shot) return;
    hinted = true; armed = false; hit(s.vx, s.vy, gold, true, false); buzz(12);
    emit('launch', Object.assign(layData(), { lay: 0, vx: s.vx, vy: s.vy }));
  },
  cancel() { drag = null; },
  queueReplay(d) {
    const q = cleanLay(d); if (!q) return;
    if (d.lay) { if (armed) return; if (shot) nextLay = q; else setLay(q); return; }
    if (replayQ.length >= 6 || !isFinite(d.vx) || !isFinite(d.vy)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), q, vx: clamp(+d.vx, -VMAX, VMAX), vy: clamp(+d.vy, -VMAX, VMAX) });
  },
  auto(e = 1) { const c = firstAim(), a = Math.atan2(c.y - c0.y, c.x - c0.x) + (Math.random() + Math.random() - 1) * 0.07 * e, v = 90 + Math.random() * 45; return Object.assign(layData(), { lay: 0, g: false, vx: Math.cos(a) * v, vy: Math.sin(a) * v }); },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    labelT = Math.max(0, labelT - DT);
    if (!shot && replayQ.length && o.replays) { const r = replayQ.shift(); setLay(r.q); hit(r.vx, r.vy, r.q.g, false, false); label = r.n; labelT = 2.4; }
    if (o.demo && !shot) { demoT -= DT; if (demoT <= 0) { demoT = 1.2; layout(); const c = firstAim(); const a = Math.atan2(c.y - c0.y, c.x - c0.x) + (Math.random() * 2 - 1) * 0.03, v = 90 + Math.random() * 50; hit(Math.cos(a) * v, Math.sin(a) * v, false, false, true); } }
    const s = shot; if (!s) return;
    if (s.st === 'roll') {
      s.t += DT; for (let i = 0; i < 4; i++) sub(s, DT / 4);
      for (const b of [s.c, s.o]) if (b.sunk && b.sunk < 2) b.sunk = Math.min(2, b.sunk + DT * 4);
      const still = b => b.sunk || Math.hypot(b.vx, b.vy) < 1.5;
      if ((still(s.c) && still(s.o)) || s.t > 9) finish(s, o);
    } else {
      s.at += DT;
      if (s.at > 1) { shot = null; rest = fixed ? s : null; if (nextLay && !armed) { setLay(nextLay); nextLay = null; } if (s.own) { if (!fixed) layout(); emit('end', { ok: !!s.ok }); } else emit('rend', { ok: !!s.ok }); }
    }
  },
  draw(o) {
    const R_ = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); }, D = '#0d0b1e';
    // Tisch: Holzrahmen, Bande, blaues Tuch, Taschen
    R_(L - 8, T - 8, R - L + 16, B - T + 16, D); R_(L - 7, T - 7, R - L + 14, B - T + 14, '#7a4a22'); R_(L - 7, T - 7, R - L + 14, 1.4, '#a8713a');
    R_(L - 2.4, T - 2.4, R - L + 4.8, B - T + 4.8, '#0f3f63'); R_(L, T, R - L, B - T, '#1c6ea4');
    cx.fillStyle = 'rgba(255,255,255,.05)'; cx.fillRect(L, T, (R - L) / 2, B - T);
    cx.fillStyle = '#e9d9a6'; for (const y of [T + 20, MY - 19, MY + 19, B - 20]) { cx.fillRect(L - 5.2, y - 0.6, 1.2, 1.2); cx.fillRect(R + 4, y - 0.6, 1.2, 1.2); }
    for (const x of [L + 19, 50, R - 19]) { cx.fillRect(x - 0.6, T - 5.2, 1.2, 1.2); cx.fillRect(x - 0.6, B + 4, 1.2, 1.2); }
    // Ring für "knapp" um jede Tasche, nur auf dem Tuch
    cx.fillStyle = 'rgba(255,211,230,.75)';
    for (const q of POCKETS) for (let i = 0; i < 26; i++) { const a = i * Math.PI * 2 / 26, x = q.x + Math.cos(a) * NEAR, y = q.y + Math.sin(a) * NEAR; if (x > L + 0.6 && x < R - 0.6 && y > T + 0.6 && y < B - 0.6) { cx.beginPath(); cx.arc(x, y, 0.35, 0, 7); cx.fill(); } }
    for (const q of POCKETS) { pdisc(q.x, q.y, pr + 0.9, '#3d2410'); pdisc(q.x, q.y, pr, '#05040d'); }
    const s = shot || rest;
    if (s) {
      for (const [b, col] of [[s.o, '#ff2e88'], [s.c, s.g ? '#f9f871' : '#f4f1ff']]) {
        if (b.sunk >= 2) continue; const k = b.sunk ? clamp(1 - (b.sunk - 1), 0, 1) : 1, fade = s.st === 'done' && !fixed ? clamp(1 - (s.at - 0.6) / 0.4, 0, 1) : 1;
        const x = b.sunk ? b.x + (b.at.x - b.x) * (1 - k) : b.x, y = b.sunk ? b.y + (b.at.y - b.y) * (1 - k) : b.y;
        cx.globalAlpha = fade; drawBall(x, y, BR * (0.4 + 0.6 * k), col); cx.globalAlpha = 1;
      }
    } else if (!o.demo || armed) {
      drawBall(o0.x, o0.y, BR, '#ff2e88'); drawBall(c0.x, c0.y, BR, gold && armed ? '#f9f871' : '#f4f1ff');
      const a = drag && aim(true);
      if (a) {
        const c = a.p > 0.8 ? '#ff2e88' : a.p > 0.45 ? '#f9f871' : '#ffffff', fc = firstContact(a.ux, a.uy);
        // Hilfslinie bis zum ersten Kontakt, dort die Geisterkugel
        cx.strokeStyle = 'rgba(244,241,255,.75)'; cx.lineWidth = 0.45; cx.setLineDash([1.6, 1.6]); cx.beginPath(); cx.moveTo(c0.x + a.ux * (BR + 1), c0.y + a.uy * (BR + 1)); cx.lineTo(fc.x, fc.y); cx.stroke(); cx.setLineDash([]);
        cx.beginPath(); cx.arc(fc.x, fc.y, BR, 0, 7); cx.stroke();
        // Queue: liegt hinter der Weißen und geht mit dem Zug zurück
        const back = 2.5 + a.p * 13, x1 = c0.x - a.ux * (BR + back), y1 = c0.y - a.uy * (BR + back), x2 = x1 - a.ux * 46, y2 = y1 - a.uy * 46;
        cx.lineCap = 'round'; cx.strokeStyle = D; cx.lineWidth = 2.6; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
        cx.strokeStyle = '#e9c98a'; cx.lineWidth = 1.7; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke();
        cx.strokeStyle = '#5b3a1c'; cx.beginPath(); cx.moveTo(x1 - a.ux * 30, y1 - a.uy * 30); cx.lineTo(x2, y2); cx.stroke();
        cx.strokeStyle = '#f4f1ff'; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x1 - a.ux * 1.6, y1 - a.uy * 1.6); cx.stroke(); cx.lineCap = 'butt';
        // Stärke-Anzeige am Rand
        R_(1.5, B - 41, 4, 42, D); R_(2.5, B - 40 + 40 * (1 - a.p), 2, 40 * a.p, c);
      } else if (armed && !hinted) {
        const al = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = al; cx.fillStyle = '#2de2e6'; cx.font = '400 2.6px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
        cx.fillText('NACH HINTEN ZIEHEN UND LOSLASSEN', 50, 158.6); cx.globalAlpha = 1;
      }
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#f4f1ff'; cx.fillRect(3 + i * 4, 153, 3, 3); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' stößt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 5, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' stößt', 50, 10.8); }
  },
  // für Tests: der Stoß, der die Pinke gerade in die nächste gut erreichbare Tasche schickt
  ideal() { const g = firstAim(), a = Math.atan2(g.y - c0.y, g.x - c0.x); return { x: g.x, y: g.y, a }; }
};
// Geisterkugel-Punkt für die Tasche, die am besten in Linie liegt
function firstAim() {
  let best = null, bs = -2;
  for (const q of POCKETS) {
    const d = Math.hypot(q.x - o0.x, q.y - o0.y), ux = (q.x - o0.x) / d, uy = (q.y - o0.y) / d, gx = o0.x - ux * 2 * BR, gy = o0.y - uy * 2 * BR;
    const dc = Math.hypot(gx - c0.x, gy - c0.y), sc = ((gx - c0.x) / dc) * ux + ((gy - c0.y) / dc) * uy - d / 400;
    if (sc > bs) { bs = sc; best = { x: gx, y: gy }; }
  }
  return best;
}
