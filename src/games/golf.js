// Minigolf von oben: ein Schlag, der Ball muss ins Loch. Am Ball nach hinten ziehen: Die Richtung des Zugs bestimmt
// die Schussrichtung, die Länge die Stärke. Ein Pfeil zeigt beides an. Loch und Abschlag liegen jedes Mal anders weit
// auseinander, mit der Stufe kommen feste Hindernisse dazu (wandernde waren leichter als feste und sind wieder raus).
import { clamp, seeded } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdots, pdisc, fx, pop, burst, DT, DISP } from '../stage.js?v=261230-1651';

// Bahn (innen) und Ballradius. Abschlag (x0, sy) und Loch (hx, hy) liegen jedes Mal woanders.
const L = 12, R = 88, T = 24, B = 142, BR = 2.2;
const FR = 36;                    // Rollreibung: Bremsen pro Sekunde
const VMIN = 40, VMAX = 130;      // Tempo bei kürzestem und längstem Zug
const VC = 44;                    // schneller als das rollt der Ball über das Loch
const NEAR = 7.5;                   // bleibt der Ball so nah am Loch liegen, gibt es den Einsatz zurück
const PULL = 34;                  // Zuglänge für volle Stärke. Unter dem Abschlag muss dafür noch Platz auf dem Bildschirm sein

let emit = () => {};
let lvl = 1, x0 = 50, sy = 124, hx = 50, hy = 46, hr = 4.3, kind = 'open', blocks = [];
let ball = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, nextLay = null, holeFx = 0;

const bxOf = i => blocks[i][0];

// Geht die Bande über die linke (-1) oder rechte (1) Seite an einem Balken der Breite w auf Höhe my vorbei?
function bankFree(side, bx, w, my) {
  const wall = side < 0 ? L + BR : R - BR, mh = 2 * wall - hx, k = (sy - my) / (sy - hy);
  let xm = x0 + (mh - x0) * k; if (side < 0 ? xm < wall : xm > wall) xm = 2 * wall - xm;
  return Math.abs(xm - bx) > w / 2 + BR + 2.5;
}
// Zufall für die Aufstellung: im Training echter Zufall, in einer Partie für alle derselbe (seed). Dann bleibt nach dem Wurf
// die Endlage liegen (fixed), bis der nächste Wurf seine eigene Aufstellung bekommt.
let rnd = Math.random, fixed = false, stale = false, rest = null;
function layout() {
  stale = false;
  rest = null;
  const r = rnd();
  hr = Math.max(3.1, 3.9 - 0.2 * (lvl - 1));
  x0 = 50 + Math.round((rnd() * 2 - 1) * 28); hx = 50 + Math.round((rnd() * 2 - 1) * 29); sy = 108 + Math.round(rnd() * 20);
  blocks = [];
  kind = lvl < 2 ? 'open' : r < 0.5 ? 'gate' : 'bank';
  // Entfernung wechselt von Schlag zu Schlag: nah, mittel oder weit. Mit Hindernis braucht es etwas Platz.
  hy = Math.round(kind === 'open' ? 38 + rnd() * (sy - 38 - 36) : 38 + rnd() * Math.max(4, sy - 38 - 62));
  const my = (sy + hy) / 2, lx = x0 + (hx - x0) * 0.5;
  if (kind === 'bank') {
    // Balken auf der direkten Linie: Der Ball muss über die Bande
    let w = lvl >= 5 ? 26 : 21;
    if (!bankFree(-1, lx, w, my) && !bankFree(1, lx, w, my)) w = 15;
    if (bankFree(-1, lx, w, my) || bankFree(1, lx, w, my)) blocks = [[lx, my, w, 5]]; else kind = 'gate';
  }
  if (kind === 'gate') {
    // Tor: zwei Balken von den Banden, dazwischen eine Lücke auf der direkten Linie
    const gap = lvl >= 5 ? 6.8 : 8, a = lx - gap / 2, b = lx + gap / 2;
    blocks = [[(L + a) / 2, my, a - L, 5], [(b + R) / 2, my, R - b, 5]];
  }
}
const layData = () => ({ lay: 1, x0, sy, hx, hy, hr, k: kind, bl: blocks.map(b => b.slice()), g: gold });
function setLay(q) { stale = false; rest = null; x0 = q.x0; sy = q.sy; hx = q.hx; hy = q.hy; hr = q.hr; kind = q.k; blocks = q.bl.map(b => b.slice()); gold = q.g; }
function cleanLay(d) {
  if (!d || !Array.isArray(d.bl) || d.bl.length > 3) return null;
  return {
    x0: clamp(+d.x0 || 50, 18, 82), sy: clamp(+d.sy || 124, 104, 136), hx: clamp(+d.hx || 50, 18, 82), hy: clamp(+d.hy || 46, 34, 104), hr: clamp(+d.hr || 4.3, 3, 5), k: String(d.k || 'open'),
    bl: d.bl.map(b => [clamp(+b[0] || 50, L, R), clamp(+b[1] || 86, 50, 120), clamp(+b[2] || 10, 1, 56), clamp(+b[3] || 5, 3, 10)]), g: !!d.g
  };
}
function hit(vx, vy, g, own, quiet) { stale = true; ball = { x: x0, y: sy, vx, vy, g: !!g, own, quiet, st: 'roll', t: 0, at: 0, far: false }; if (!quiet) sfx.thunk(); }
function bounce(b) { if (!b.quiet) { sfx.board(); if (b.own) buzz(10); } }
function finish(b, o, sunk) {
  const d = Math.hypot(b.x - hx, b.y - hy), near = !sunk && d < NEAR, pts = (sunk ? 2 : near ? 1 : 0) * (b.g ? 2 : 1), mult = sunk ? 2 : near ? 1 : 0;
  b.st = sunk ? 'sink' : 'rest'; b.at = 0; b.ok = sunk;
  if (sunk) {
    holeFx = 1; burst(hx, hy, 24, b.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 28, v1: 55 });
    if (!b.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 1.6; if (b.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (near && !b.quiet) sfx.score(); else if (!b.quiet) sfx.floor();
  if (!b.quiet) pop(sunk ? 'EINGELOCHT ' + (b.own ? (o.coins ? '×2' : '+' + pts) : '') : near ? 'KNAPP ' + (b.own ? (o.coins ? '×1' : '+' + pts) : '') : b.far ? 'Zu fest' : b.y > hy + NEAR ? 'Zu kurz' : 'Daneben', 50, sunk ? 62 : 100, sunk ? '#f9f871' : near ? '#2de2e6' : '#f4f1ff', sunk ? 6.2 : 4.8, 1.2);
  if (sunk || near) emit(b.own ? 'score' : 'rscore', { pts, ok: sunk, mult });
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
  const dx = hx - b.x, dy = hy - b.y, dh = Math.hypot(dx, dy);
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
  // n = Startwert für gleiche Aufstellungen bei allen, null = wieder echter Zufall
  seed(n) { rnd = n == null ? Math.random : seeded(n); fixed = n != null; if (!ball && !armed) layout(); },
  reset() { nextLay = null; ball = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  // Wurf eines Bots: fresh stellt neu auf, falls die letzte Aufstellung schon bespielt ist
  fresh() { if (stale) layout(); },
  resetPhase() { nextLay = null; },
  lay() { return layData(); },
  arm(g) { if (rest) layout(); armed = true; gold = !!g; emit('layout', layData()); },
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
  auto(e = 1) {
    // Direkt aufs Loch, bei einem Balken im Weg über die freie Bande
    let tx = hx, d = Math.hypot(hx - x0, hy - sy); const q = blocks[0];
    if (kind === 'bank' && q) { const side = bankFree(-1, q[0], q[2], q[1]) ? -1 : 1, wall = side < 0 ? L + BR : R - BR; tx = 2 * wall - hx; d = Math.hypot(tx - x0, hy - sy) * 1.06; }
    const v = Math.sqrt(2 * FR * d) + 6 + Math.random() * 24 * e, a = Math.atan2(hy - sy, tx - x0) + (Math.random() + Math.random() - 1) * 0.09 * e;
    return Object.assign(layData(), { lay: 0, g: false, vx: Math.cos(a) * v, vy: Math.sin(a) * v });
  },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    holeFx = Math.max(0, holeFx - DT * 2); labelT = Math.max(0, labelT - DT);
    if (!ball && replayQ.length && o.replays) { const r = replayQ.shift(); setLay(r.q); hit(r.vx, r.vy, r.q.g, false, false); label = r.n; labelT = 2.2; }
    if (o.demo && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.2; layout(); const v = Math.sqrt(2 * FR * Math.hypot(hx - x0, hy - sy)) + 8 + Math.random() * 30, a = Math.atan2(hy - sy, hx - x0) + (Math.random() * 2 - 1) * 0.07; hit(Math.cos(a) * v, Math.sin(a) * v, Math.random() < 0.2, false, true); } }
    const b = ball; if (!b) return;
    if (b.st === 'roll') {
      b.t += DT; let sunk = false;
      for (let i = 0; i < 4 && !sunk; i++) sunk = roll(b, DT / 4);
      if (sunk) finish(b, o, true); else if (Math.hypot(b.vx, b.vy) < 2 || b.t > 7) finish(b, o, false);
    } else {
      b.at += DT;
      if (b.st === 'sink') { b.x += (hx - b.x) * 0.3; b.y += (hy - b.y) * 0.3; }
      if (b.at > 0.9) { ball = null; rest = fixed ? b : null; if (nextLay && !armed) { setLay(nextLay); nextLay = null; } if (b.own) { if (!fixed) layout(); emit('end', { ok: !!b.ok }); } else emit('rend', { ok: !!b.ok }); }
    }
  },
  draw(o) {
    const R_ = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); }, D = '#0d0b1e';
    // Bahn: heller Betonrand, grüner Filz mit gemähten Streifen, Abschlagmatte. Hier gezeichnet, damit sie über der Kulisse liegt.
    R_(L - 5.5, T - 5.5, R - L + 11, B - T + 11, D); R_(L - 4.5, T - 4.5, R - L + 9, B - T + 9, '#e4e1f2'); R_(L - 4.5, B + 2.5, R - L + 9, 2, '#aaa6c4'); R_(L - 1, T - 1, R - L + 2, B - T + 2, '#0b3d22');
    R_(L, T, R - L, B - T, '#1f8f4d'); cx.fillStyle = '#27a058'; for (let y = T; y < B; y += 20) cx.fillRect(L, y, R - L, Math.min(10, B - y)); // letzter Streifen endet an der Bande
    R_(x0 - 9, sy - 5, 18, 12, '#156b39'); cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 0.5; cx.strokeRect(x0 - 9, sy - 5, 18, 12);
    for (const dx of [-5, 0, 5]) pdisc(x0 + dx, sy + 4, 0.6, 'rgba(255,255,255,.7)');
    // Ring für "knapp" und das Loch mit Fahne
    pdots(hx, hy, NEAR, '#ffd3e6', 22);
    pdisc(hx, hy, hr + 0.9, holeFx > 0.5 ? '#ffffff' : '#0b3d22'); pdisc(hx, hy, hr, '#05040d');
    // Balken
    for (let i = 0; i < blocks.length; i++) {
      const q = blocks[i], x = bxOf(i) - q[2] / 2, y = q[1] - q[3] / 2, c = '#ff2e88';
      R_(x - 0.8, y - 0.8, q[2] + 1.6, q[3] + 1.6, D); R_(x, y, q[2], q[3], c); R_(x, y, q[2], 1.2, '#ffffff'); R_(x, y + q[3] - 1.2, q[2], 1.2, 'rgba(0,0,0,.35)');
    }
    const b = ball || rest;
    // Fahne (hinter dem Ball, wenn er im Loch liegt)
    R_(hx - 0.5, hy - 15, 1, 15, '#f4f1ff'); R_(hx + 0.5, hy - 15, 6, 2, '#ff2e88'); R_(hx + 0.5, hy - 13, 4, 2, '#ff2e88'); R_(hx + 0.5, hy - 11, 2, 1.4, '#ff2e88');
    if (b) {
      const k = b.st === 'sink' ? clamp(1 - b.at / 0.35, 0, 1) : 1, fade = b.st === 'rest' && !fixed ? clamp(1 - (b.at - 0.5) / 0.4, 0, 1) : 1;
      if (k > 0) { cx.globalAlpha = fade; drawBall(b.x, b.y, BR * k, b.g); cx.globalAlpha = 1; }
    } else if (!o.demo || armed) {
      drawBall(x0, sy, BR, gold && armed);
      const s = drag && aim(true);
      if (s) {
        // Pfeil in Schussrichtung: Kästchen, die mit der Stärke mehr und heller werden. Dazu die Zuglinie zum Finger.
        const n = 3 + Math.round(s.p * 9), c = s.p > 0.8 ? '#ff2e88' : s.p > 0.45 ? '#f9f871' : '#ffffff', ux = s.vx / s.v, uy = s.vy / s.v;
        for (let i = 1; i <= n; i++) { const d = 3 + i * 3.2, z = i === n ? 2.6 : 1.4; R_(x0 + ux * d - z / 2, sy + uy * d - z / 2, z, z, c); }
        const hd = 3 + n * 3.2; for (const w of [-1, 1]) for (let j = 1; j <= 2; j++) R_(x0 + ux * (hd - j * 1.8) - uy * w * j * 1.8 - 0.8, sy + uy * (hd - j * 1.8) + ux * w * j * 1.8 - 0.8, 1.6, 1.6, c);
        cx.globalAlpha = 0.45; for (let i = 1; i <= 5; i++) R_(x0 - ux * s.len * i / 5 - 0.5, sy - uy * s.len * i / 5 - 0.5, 1, 1, '#f4f1ff'); cx.globalAlpha = 1;
        // Stärke-Anzeige am Rand
        R_(L - 10.5, B - 41, 4, 42, D); R_(L - 9.5, B - 40 + 40 * (1 - s.p), 2, 40 * s.p, c);
      } else if (armed && !hinted) {
        const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 2.6px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
        cx.fillText('AM BALL ZURÜCKZIEHEN UND LOSLASSEN', 50, 153.5); cx.globalAlpha = 1;
        const t = (performance.now() / 900) % 1; cx.globalAlpha = 1 - t; R_(x0 - 1, sy + 5 + t * 12, 2, 2, '#f4f1ff'); cx.globalAlpha = 1;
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
  pdisc(x + r * 0.35, y + r * 0.45, r, 'rgba(0,0,0,.3)');
  pdisc(x, y, r + 0.5, '#0d0b1e'); pdisc(x, y, r, g ? '#f9f871' : '#f4f1ff');
}
