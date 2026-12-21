// Minigolf von oben: ein Schlag, der Ball muss ins Loch. Am Ball nach hinten ziehen: Die Richtung des Zugs bestimmt
// die Schussrichtung, die Länge die Stärke. Ein Pfeil zeigt beides an. Mit der Stufe kommen Hindernisse dazu.
import { clamp } from '../util.js?v=261221-1554';
import { sfx, buzz } from '../audio.js?v=261221-1554';
import { cx, pdots, pdisc, fx, pop, burst, DT, DISP } from '../stage.js?v=261221-1554';

// Bahn (innen), Abschlag- und Lochhöhe, Ballradius
const L = 16, R = 84, T = 28, B = 142, SY = 128, HY = 46, BR = 2.2;
const FR = 36;                    // Rollreibung: Bremsen pro Sekunde
const VMIN = 40, VMAX = 150;      // Tempo bei kürzestem und längstem Zug
const VC = 64;                    // schneller als das rollt der Ball über das Loch
const NEAR = 10;                  // bleibt der Ball so nah am Loch liegen, gibt es den Einsatz zurück
const PULL = 42;                  // Zuglänge für volle Stärke

let emit = () => {};
let lvl = 1, x0 = 50, hx = 50, hr = 4.3, kind = 'open', blocks = [], mv = null, bph = 0;
let ball = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, nextLay = null, holeFx = 0;

const bxOf = i => i === 0 && mv ? 50 + mv[0] * Math.sin(bph) : blocks[i][0];

// Geht die Bande über die linke (-1) oder rechte (1) Seite an einem Balken der Breite w in der Mitte vorbei?
function bankFree(side, bx, w) {
  const wall = side < 0 ? L + BR : R - BR, mh = 2 * wall - hx, k = (SY - 86) / (SY - HY);
  let xm = x0 + (mh - x0) * k; if (side < 0 ? xm < wall : xm > wall) xm = 2 * wall - xm;
  return Math.abs(xm - bx) > w / 2 + BR + 2.5;
}
function layout() {
  const r = Math.random();
  hr = Math.max(3.3, 4.3 - 0.2 * (lvl - 1));
  x0 = 50 + Math.round((Math.random() * 2 - 1) * 20); hx = 50 + Math.round((Math.random() * 2 - 1) * 24);
  blocks = []; mv = null; bph = Math.random() * 6.28;
  kind = lvl < 3 ? 'open' : r < 0.5 ? 'mover' : 'bank';
  if (kind === 'bank') {
    // Balken auf der direkten Linie: Der Ball muss über die Bande
    const bx = (x0 + hx) / 2; let w = lvl >= 5 ? 30 : 24;
    if (!bankFree(-1, bx, w) && !bankFree(1, bx, w)) w = 18;
    if (bankFree(-1, bx, w) || bankFree(1, bx, w)) blocks = [[bx, 86, w, 5]]; else kind = 'mover';
  }
  if (kind === 'mover') {
    // Balken wandert quer über die Bahn: abpassen
    const fast = lvl >= 5; blocks = [[50, 86, fast ? 22 : 18, 5]]; mv = [fast ? 21 : 23, 1.2 + 0.12 * Math.min(lvl, 8)];
  }
}
const layData = () => ({ lay: 1, x0, hx, hr, k: kind, bl: blocks.map(b => b.slice()), mv, bph, g: gold });
function setLay(q) { x0 = q.x0; hx = q.hx; hr = q.hr; kind = q.k; blocks = q.bl.map(b => b.slice()); mv = q.mv; bph = q.bph; gold = q.g; }
function cleanLay(d) {
  if (!d || !Array.isArray(d.bl) || d.bl.length > 3) return null;
  return {
    x0: clamp(+d.x0 || 50, 26, 74), hx: clamp(+d.hx || 50, 22, 78), hr: clamp(+d.hr || 4.5, 3, 5), k: String(d.k || 'open'),
    bl: d.bl.map(b => [clamp(+b[0] || 50, L, R), clamp(+b[1] || 86, 60, 110), clamp(+b[2] || 10, 4, 34), clamp(+b[3] || 5, 3, 10)]),
    mv: Array.isArray(d.mv) ? [clamp(+d.mv[0] || 0, 0, 26), clamp(+d.mv[1] || 0, 0, 3)] : null, bph: +d.bph || 0, g: !!d.g
  };
}
function hit(vx, vy, g, own, quiet) { ball = { x: x0, y: SY, vx, vy, g: !!g, own, quiet, st: 'roll', t: 0, at: 0, far: false }; if (!quiet) sfx.thunk(); }
function bounce(b) { if (!b.quiet) { sfx.board(); if (b.own) buzz(10); } }
function finish(b, o, sunk) {
  const d = Math.hypot(b.x - hx, b.y - HY), near = !sunk && d < NEAR, pts = (sunk ? 2 : near ? 1 : 0) * (b.g ? 2 : 1), mult = sunk ? 2 : near ? 1 : 0;
  b.st = sunk ? 'sink' : 'rest'; b.at = 0; b.ok = sunk;
  if (sunk) {
    holeFx = 1; burst(hx, HY, 24, b.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 28, v1: 55 });
    if (!b.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 1.6; if (b.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (near && !b.quiet) sfx.score(); else if (!b.quiet) sfx.floor();
  if (!b.quiet) pop(sunk ? 'EINGELOCHT ' + (b.own ? (o.coins ? '×2' : '+' + pts) : '') : near ? 'KNAPP ' + (b.own ? (o.coins ? '×1' : '+' + pts) : '') : b.far ? 'Zu fest' : b.y > HY + NEAR ? 'Zu kurz' : 'Daneben', 50, sunk ? 62 : 100, sunk ? '#f9f871' : near ? '#2de2e6' : '#f4f1ff', sunk ? 6.2 : 4.8, 1.2);
  if (b.own && (sunk || near)) emit('score', { pts, ok: sunk, mult });
}
// Ein Teilschritt: rollen, an Banden und Balken abprallen, am Loch hängen bleiben oder hineinfallen
function roll(b, dt) {
  let sp = Math.hypot(b.vx, b.vy); if (sp > 0) { const n = Math.max(0, sp - FR * dt); b.vx *= n / sp; b.vy *= n / sp; sp = n; }
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.x < L + BR) { b.x = L + BR; b.vx = Math.abs(b.vx) * 0.85; bounce(b); } else if (b.x > R - BR) { b.x = R - BR; b.vx = -Math.abs(b.vx) * 0.85; bounce(b); }
  if (b.y < T + BR) { b.y = T + BR; b.vy = Math.abs(b.vy) * 0.85; b.far = true; bounce(b); } else if (b.y > B - BR) { b.y = B - BR; b.vy = -Math.abs(b.vy) * 0.85; bounce(b); }
  for (let i = 0; i < blocks.length; i++) {
    const q = blocks[i], cxm = bxOf(i), px = clamp(b.x, cxm - q[2] / 2, cxm + q[2] / 2), py = clamp(b.y, q[1] - q[3] / 2, q[1] + q[3] / 2);
    let nx = b.x - px, ny = b.y - py, d = Math.hypot(nx, ny); if (d >= BR) continue;
    if (d < 0.001) { nx = 0; ny = b.y < q[1] ? -1 : 1; d = 0; } else { nx /= d; ny /= d; }
    b.x += nx * (BR - d); b.y += ny * (BR - d);
    const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.85 * vn * nx; b.vy -= 1.85 * vn * ny; bounce(b); }
  }
  const dx = hx - b.x, dy = HY - b.y, dh = Math.hypot(dx, dy);
  if (dh < hr) {
    if (sp < VC) return true;
    b.vx += dx / (dh || 1) * 260 * dt; b.vy += dy / (dh || 1) * 260 * dt; // Lochkante lenkt schnelle Bälle ab
  }
  return false;
}

export const golf = {
  id: 'golf', name: 'Minigolf',
  rules: 'Eingelocht 2 Punkte, knapp daneben 1.',
  goal: 'Zieh am Ball nach hinten und loche ein.',
  coinGoal: 'Zieh am Ball nach hinten: Je weiter, desto fester. Loch verdoppelt den Einsatz, im pinken Ring gibt es ihn zurück.',
  odds: 'Loch ×2 · Ring ×1',
  init(e) { emit = e; },
  backdrop() {},
  reset() { nextLay = null; ball = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  resetPhase() { nextLay = null; },
  lay() { return layData(); },
  arm(g) { armed = true; gold = !!g; emit('layout', layData()); },
  disarm() { armed = false; drag = null; },
  armed: () => armed,
  busy: () => !!ball,
  down(p) { if (!armed || ball) return; drag = { a: p, b: p }; },
  move(p) { if (drag) drag.b = p; },
  up(p) {
    if (!drag) return; drag.b = p; const s = aim(); drag = null; if (!s || !armed || ball) return;
    hinted = true; armed = false; hit(s.vx, s.vy, gold, true, false); buzz(12);
    emit('launch', Object.assign(layData(), { lay: 0, vx: s.vx, vy: s.vy }));
  },
  cancel() { drag = null; },
  queueReplay(d) {
    const q = cleanLay(d); if (!q) return;
    if (d.lay) { if (armed) return; if (ball) nextLay = q; else setLay(q); return; }
    if (replayQ.length >= 6 || !isFinite(d.vx) || !isFinite(d.vy)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), q, vx: clamp(+d.vx, -VMAX, VMAX), vy: clamp(+d.vy, -VMAX, VMAX) });
  },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    holeFx = Math.max(0, holeFx - DT * 2); labelT = Math.max(0, labelT - DT);
    if (mv && (o.moving || ball || armed)) bph += mv[1] * DT;
    if (!ball && replayQ.length && o.replays) { const r = replayQ.shift(); setLay(r.q); hit(r.vx, r.vy, r.q.g, false, false); label = r.n; labelT = 2.2; }
    if (o.demo && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.2; layout(); const v = 70 + Math.random() * 45, a = Math.atan2(HY - SY, hx - x0) + (Math.random() * 2 - 1) * 0.07; hit(Math.cos(a) * v, Math.sin(a) * v, Math.random() < 0.2, false, true); } }
    const b = ball; if (!b) return;
    if (b.st === 'roll') {
      b.t += DT; let sunk = false;
      for (let i = 0; i < 4 && !sunk; i++) sunk = roll(b, DT / 4);
      if (sunk) finish(b, o, true); else if (Math.hypot(b.vx, b.vy) < 2 || b.t > 7) finish(b, o, false);
    } else {
      b.at += DT;
      if (b.st === 'sink') { b.x += (hx - b.x) * 0.3; b.y += (HY - b.y) * 0.3; }
      if (b.at > 0.9) { ball = null; if (nextLay && !armed) { setLay(nextLay); nextLay = null; } if (b.own) { layout(); emit('end', { ok: !!b.ok }); } }
    }
  },
  draw(o) {
    const R_ = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); }, D = '#0d0b1e';
    // Bahn: Filz mit Streifen, Bande außen herum (hier gezeichnet, damit sie über der Kulisse liegt)
    R_(L - 4, T - 4, R - L + 8, B - T + 8, '#05040d'); R_(L - 3, T - 3, R - L + 6, B - T + 6, '#2de2e6'); R_(L, T, R - L, B - T, '#0f2a2e');
    cx.fillStyle = 'rgba(45,226,230,.06)'; for (let y = T; y < B; y += 19) cx.fillRect(L, y, R - L, 9.5);
    // Ring für "knapp" und das Loch mit Fahne
    pdots(hx, HY, NEAR, '#ff2e88', 22);
    pdisc(hx, HY, hr + 1, holeFx > 0.5 ? '#ffffff' : '#2de2e6', hr / 9); pdisc(hx, HY, hr, '#05040d', hr / 9);
    // Balken
    for (let i = 0; i < blocks.length; i++) {
      const q = blocks[i], x = bxOf(i) - q[2] / 2, y = q[1] - q[3] / 2, c = i === 0 && mv ? '#f9f871' : '#ff2e88';
      R_(x - 0.8, y - 0.8, q[2] + 1.6, q[3] + 1.6, D); R_(x, y, q[2], q[3], c); R_(x, y, q[2], 1.2, '#ffffff'); R_(x, y + q[3] - 1.2, q[2], 1.2, 'rgba(0,0,0,.35)');
    }
    // Abschlag
    R_(x0 - 6, SY + 4.5, 12, 1, 'rgba(45,226,230,.6)');
    const b = ball;
    // Fahne (hinter dem Ball, wenn er im Loch liegt)
    R_(hx - 0.5, HY - 15, 1, 15, '#f4f1ff'); R_(hx + 0.5, HY - 15, 6, 2, '#ff2e88'); R_(hx + 0.5, HY - 13, 4, 2, '#ff2e88'); R_(hx + 0.5, HY - 11, 2, 1.4, '#ff2e88');
    if (b) {
      const k = b.st === 'sink' ? clamp(1 - b.at / 0.35, 0, 1) : 1, fade = b.st === 'rest' ? clamp(1 - (b.at - 0.5) / 0.4, 0, 1) : 1;
      if (k > 0) { cx.globalAlpha = fade; drawBall(b.x, b.y, BR * k, b.g); cx.globalAlpha = 1; }
    } else if (!o.demo || armed) {
      drawBall(x0, SY, BR, gold && armed);
      const s = drag && aim(true);
      if (s) {
        // Pfeil in Schussrichtung: Kästchen, die mit der Stärke mehr und heller werden. Dazu die Zuglinie zum Finger.
        const n = 3 + Math.round(s.p * 9), c = s.p > 0.8 ? '#ff2e88' : s.p > 0.45 ? '#f9f871' : '#2de2e6', ux = s.vx / s.v, uy = s.vy / s.v;
        for (let i = 1; i <= n; i++) { const d = 3 + i * 3.2, z = i === n ? 2.6 : 1.4; R_(x0 + ux * d - z / 2, SY + uy * d - z / 2, z, z, c); }
        const hd = 3 + n * 3.2; for (const w of [-1, 1]) for (let j = 1; j <= 2; j++) R_(x0 + ux * (hd - j * 1.8) - uy * w * j * 1.8 - 0.8, SY + uy * (hd - j * 1.8) + ux * w * j * 1.8 - 0.8, 1.6, 1.6, c);
        cx.globalAlpha = 0.45; for (let i = 1; i <= 5; i++) R_(x0 - ux * s.len * i / 5 - 0.5, SY - uy * s.len * i / 5 - 0.5, 1, 1, '#f4f1ff'); cx.globalAlpha = 1;
        // Stärke-Anzeige am Rand
        R_(L - 9.5, B - 41, 4, 42, D); R_(L - 8.5, B - 40 + 40 * (1 - s.p), 2, 40 * s.p, c);
      } else if (armed && !hinted) {
        const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 3px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
        cx.fillText('AM BALL NACH HINTEN ZIEHEN', 50, 152); cx.fillText('UND LOSLASSEN', 50, 157); cx.globalAlpha = 1;
        const t = (performance.now() / 900) % 1; cx.globalAlpha = 1 - t; R_(x0 - 1, SY + 5 + t * 12, 2, 2, '#f4f1ff'); cx.globalAlpha = 1;
      }
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#f4f1ff'; cx.fillRect(3 + i * 4, 153, 3, 3); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' schlägt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 5, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' schlägt', 50, 10.8); }
  }
};
// Aus dem Zug wird der Schlag: Richtung entgegen dem Zug, Stärke nach der Länge. Zu kurze Züge zählen nicht.
function aim(show) {
  const dx = drag.a.x - drag.b.x, dy = drag.a.y - drag.b.y, len = Math.hypot(dx, dy); if (len < (show ? 2 : 5)) return null;
  const p = clamp((len - 4) / PULL, 0, 1), v = VMIN + (VMAX - VMIN) * p;
  return { vx: dx / len * v, vy: dy / len * v, v, p, len: Math.min(len, PULL + 4) };
}
function drawBall(x, y, r, g) {
  cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(x - r * 0.8, y + r * 0.7, r * 1.9, r * 0.6);
  pdisc(x, y, r + 0.6, '#0d0b1e', r / 6); pdisc(x, y, r, g ? '#f9f871' : '#f4f1ff', r / 6);
  cx.fillStyle = 'rgba(0,0,0,.18)'; cx.fillRect(x - r * 0.1, y + r * 0.2, r * 0.7, r * 0.5);
}
