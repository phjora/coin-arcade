// Fußball: Freistoß über oder um die Mauer. Das Wischtempo bestimmt die Höhe, die Richtung das Ziel,
// und ein Bogen im Wisch gibt dem Ball Effet. Der Torwart steht nur.
import { clamp } from '../util.js?v=261220-1629';
import { sfx, buzz } from '../audio.js?v=261220-1629';
import { cx, fx, pop, burst, drawHint, DT, DISP } from '../stage.js?v=261220-1629';

// Welt: X = seitlich (0 = Tormitte), H = Höhe, t = Tiefe von 0 (Ball) bis 1 (Torlinie). Einheiten wie am Tor auf dem Bildschirm.
const GW = 38, GH = 44;        // halbe Torbreite, Torhöhe
const GY = 100, BY0 = 146;     // Boden am Tor und am Ball (Bildschirm)
const WT = 0.5, WH = 24, PW = 8; // Mauer: Tiefe, Höhe, Breite pro Spieler
const KW = 9, KH = 30;         // Torwart: halbe Reichweite, Höhe
const DUR = 0.95, G = 80, BR = 3;
const sc = t => 1 / (1 + 1.2 * t), S1 = sc(1);
const kf = t => sc(t) / S1;                                       // Maßstab in der Tiefe t
const gy = t => GY + (BY0 - GY) * ((sc(t) - S1) / (1 - S1));      // Bodenlinie in der Tiefe t
const sx = (X, t) => 50 + X * kf(t), sy = (H, t) => gy(t) - H * kf(t);

let emit = () => {};
let lvl = 1, wallX = -6, wallN = 3, gkX = 10;
let ball = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, netFx = 0, wallFx = 0, gkFx = 0;

const Xof = (b, t) => b.a * t + 0.5 * b.c * t * t;
const Hof = (b, t) => Math.max(0, b.v * t - 0.5 * G * t * t);

// Neue Aufstellung: Mauer auf einer Seite, Torwart eher auf der anderen
function layout() {
  wallN = lvl >= 5 ? 5 : lvl >= 3 ? 4 : 3;
  wallX = (Math.random() * 2 - 1) * 14;
  gkX = clamp(-wallX * 0.7 + (Math.random() * 2 - 1) * 7, -24, 24);
}
function result(b, ok, text, color) {
  b.st = 'after'; b.at = 0; b.ok = ok;
  if (!b.quiet && text) pop(text, 50, 50, color || '#f4f1ff', ok ? 6.5 : 4.8, ok ? 1.3 : 1.1);
}
function atWall(b, o) {
  const X = Xof(b, WT), H = Hof(b, WT);
  if (Math.abs(X - wallX) < wallN * PW / 2 + BR * 0.6 && H < WH + BR * 0.5) {
    b.fx = X; b.fh = H; b.ft = WT; wallFx = 1;
    if (!b.quiet) { sfx.board(); fx.shake = 2; if (b.own) buzz(25); }
    result(b, false, 'Mauer');
  }
}
function atGoal(b, o) {
  const X = Xof(b, 1), H = Hof(b, 1), inX = Math.abs(X) < GW - BR * 0.5, inH = H < GH - BR * 0.5;
  b.fx = X; b.fh = H; b.ft = 1;
  if (Math.abs(X - gkX) < KW + BR * 0.6 && H < KH) {
    gkFx = 1; if (!b.quiet) { sfx.thunk(); fx.shake = 1.4; if (b.own) buzz(25); }
    result(b, false, 'Gehalten');
  } else if (inX && inH) {
    const corner = Math.abs(X) > GW - 13 && H > GH - 15, pts = (corner ? 3 : 2) * (b.g ? 2 : 1);
    netFx = 1; b.goal = true;
    burst(sx(X, 1), sy(H, 1), corner ? 26 : 14, b.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 25, v1: 50 });
    if (!b.quiet) {
      if (b.g) sfx.gold(); else if (corner) sfx.swish(); else sfx.score();
      fx.hype = 1; fx.shake = 1.2;
      if (b.own) { buzz(corner ? [30, 40, 60] : 40); if (corner || b.g) { fx.slow = 0.2; fx.flash = 1; fx.flashC = b.g ? '#f9f871' : '#2de2e6'; } }
    }
    result(b, true, (b.g ? 'GOLD ' : corner ? 'WINKEL ' : 'TOR ') + (b.own ? (o.coins ? '×2' : '+' + pts) : ''), b.g ? '#f9f871' : corner ? '#2de2e6' : '#f4f1ff');
    if (b.own) emit('score', { pts, ok: true, mult: 2 });
  } else if (Math.abs(Math.abs(X) - GW) < BR && H < GH + BR) { if (!b.quiet) { sfx.rim(); fx.shake = 1.6; if (b.own) buzz(15); } result(b, false, 'Pfosten'); }
  else if (Math.abs(H - GH) < BR && Math.abs(X) < GW + BR) { if (!b.quiet) { sfx.rim(); fx.shake = 1.6; if (b.own) buzz(15); } result(b, false, 'Latte'); }
  else result(b, false, H >= GH ? 'Drüber' : 'Vorbei');
}
function kick(shot, g, own, quiet) { ball = { a: shot.a, c: shot.c, v: shot.v, g: !!g, own, quiet, t: 0, st: 'fly', at: 0, rot: 0 }; if (!quiet) sfx.throw(); }

function drawBall(x, y, r, rot, g, alpha) {
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha; cx.translate(x, y);
  cx.fillStyle = g ? '#f9f871' : '#f4f1ff'; cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill();
  cx.save(); cx.clip(); cx.rotate(rot); cx.fillStyle = '#0d0b1e';
  const q = r * 0.42; cx.fillRect(-q / 2, -q / 2, q, q);
  for (let i = 0; i < 4; i++) { cx.rotate(Math.PI / 2); cx.fillRect(r * 0.72, -q / 2, q, q); }
  cx.restore();
  cx.strokeStyle = '#0d0b1e'; cx.lineWidth = Math.max(0.35, r * 0.1); cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.stroke();
  cx.restore();
}
// Eckige Figur: Fuß unten Mitte bei (x,y), Breite w, Höhe hh
function drawMan(x, y, w, hh, body, line, arms) {
  const head = w * 0.5;
  cx.fillStyle = body; cx.fillRect(x - w / 2, y - hh + head + 0.6, w, hh - head - 0.6);
  cx.fillStyle = '#0d0b1e'; cx.fillRect(x - 0.4, y - hh * 0.32, 0.8, hh * 0.32);
  cx.fillStyle = line; cx.fillRect(x - w / 2, y - hh * 0.62, w, hh * 0.09);
  cx.fillStyle = '#f4f1ff'; cx.fillRect(x - head / 2, y - hh, head, head);
  if (arms) { cx.fillStyle = body; cx.fillRect(x - arms, y - hh + head + 1, arms * 2, 2.6); cx.fillStyle = '#f9f871'; cx.fillRect(x - arms - 0.4, y - hh + head + 0.4, 3, 3.8); cx.fillRect(x + arms - 2.6, y - hh + head + 0.4, 3, 3.8); }
}
function ballPos(b) {
  if (b.st === 'fly') { const t = b.t; return { x: sx(Xof(b, t), t), y: sy(Hof(b, t), t), g: gy(t), r: 6.5 * sc(t), t }; }
  // Nach der Entscheidung: im Tor fliegt er ein Stück weiter, sonst fällt er an Ort und Stelle
  const k = Math.min(1, b.at / 0.5), t = b.goal ? 1 + 0.12 * k : b.ft, H = b.goal ? Math.max(0, b.fh * (1 - k * 0.6)) : b.fh * (1 - k) * (1 - k);
  return { x: sx(b.fx, t), y: sy(H, t), g: gy(t), r: 6.5 * sc(t), t };
}

export const soccer = {
  id: 'soccer', name: 'Fußball',
  rules: 'Tor 2 Punkte, in den Winkel 3.',
  goal: 'Triff ins Tor.',
  coinGoal: 'Triff ins Tor, dann wird dein Einsatz verdoppelt.',
  odds: 'Tor ×2',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Strafraumlinien und Freistoßpunkt
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(50 - GW - 10, GY); g.lineTo(50 - (GW + 10) * 1.6, 126); g.lineTo(50 + (GW + 10) * 1.6, 126); g.lineTo(50 + GW + 10, GY); g.stroke();
    g.setLineDash([2.5, 2.5]); g.beginPath(); g.ellipse(50, BY0 + 2, 18, 5, 0, 0, 7); g.stroke(); g.setLineDash([]);
  },
  reset() { ball = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  resetPhase() { layout(); },
  arm(g) { armed = true; gold = !!g; layout(); },
  disarm() { armed = false; drag = null; },
  armed: () => armed,
  busy: () => !!ball,
  down(p) { if (!armed || ball) return; drag = [p]; },
  move(p) { if (drag) drag.push(p); },
  up(p) {
    if (!drag) return; const s = drag; drag = null; s.push(p);
    const a = s[0], b = s[s.length - 1]; let first = b;
    for (let i = s.length - 1; i >= 0; i--) { if (b.t - s[i].t > 120) break; first = s[i]; }
    const dt = (b.t - first.t) / 1000, up = a.y - b.y; if (dt < 0.008 || up < 6 || !armed || ball) return;
    const sp = -(b.y - first.y) / dt; if (sp < 140) return;
    // Richtung der ersten Hälfte = Abschuss, Unterschied zur zweiten Hälfte = Effet
    let m = s.find(q => a.y - q.y >= up / 2) || b;
    let t0 = (m.x - a.x) / Math.max(3, a.y - m.y), t1 = (b.x - m.x) / Math.max(3, m.y - b.y);
    if (s.length < 5 || m === b) t0 = t1 = (b.x - a.x) / Math.max(3, up);
    t0 = clamp(t0, -1, 1); t1 = clamp(t1, -1.4, 1.4);
    const shot = { a: t0 * 90, c: clamp(t1 - t0, -1.2, 1.2) * 110, v: 38 + 80 * clamp((sp - 200) / 800, 0, 1) };
    hinted = true; armed = false; kick(shot, gold, true, false); buzz(12);
    emit('launch', { a: shot.a, c: shot.c, v: shot.v, wx: wallX, wn: wallN, gx: gkX, g: gold });
  },
  cancel() { drag = null; },
  queueReplay(d) {
    if (replayQ.length >= 6 || !d || !isFinite(d.a) || !isFinite(d.c) || !isFinite(d.v)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), a: clamp(+d.a, -90, 90), c: clamp(+d.c, -140, 140), v: clamp(+d.v, 38, 118), wx: clamp(+d.wx || 0, -14, 14), wn: clamp(d.wn | 0, 3, 5), gx: clamp(+d.gx || 0, -24, 24), g: !!d.g });
  },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    netFx = Math.max(0, netFx - DT * 2); wallFx = Math.max(0, wallFx - DT * 4); gkFx = Math.max(0, gkFx - DT * 4); labelT = Math.max(0, labelT - DT);
    if (!ball && replayQ.length && o.replays) { const q = replayQ.shift(); wallX = q.wx; wallN = q.wn; gkX = q.gx; kick(q, q.g, false, false); label = q.n; labelT = 2; }
    if (o.demo && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.4; layout(); kick({ a: (Math.random() * 2 - 1) * 40, c: (Math.random() * 2 - 1) * 50, v: 60 + Math.random() * 30 }, Math.random() < 0.2, false, true); } }
    const b = ball; if (!b) return;
    b.rot += DT * (6 + b.c * 0.08);
    if (b.st === 'fly') {
      const pt = b.t; b.t += DT / DUR;
      if (pt < WT && b.t >= WT) atWall(b, o);
      if (b.st === 'fly' && b.t >= 1) { b.t = 1; atGoal(b, o); }
    } else {
      b.at += DT;
      if (b.at > 0.85) { ball = null; if (b.own) emit('end', { ok: !!b.ok }); }
    }
  },
  draw(o) {
    const x0 = 50 - GW, x1 = 50 + GW, top = GY - GH, bp = ball ? ballPos(ball) : null, fade = ball && ball.st === 'after' ? clamp(1 - (ball.at - 0.45) / 0.4, 0, 1) : 1;
    // Tor: Netz, dann Pfosten und Latte
    cx.fillStyle = 'rgba(13,11,30,.88)'; cx.fillRect(x0, top, GW * 2, GH); // Tor deckt Leuchtband und Publikum dahinter ab
    if (netFx > 0) { cx.fillStyle = 'rgba(249,248,113,' + netFx * 0.22 + ')'; cx.fillRect(x0, top, GW * 2, GH); }
    cx.strokeStyle = 'rgba(45,226,230,.45)'; cx.lineWidth = 0.4; cx.beginPath();
    for (let x = x0 + 4.75; x < x1; x += 4.75) { cx.moveTo(x, top); cx.lineTo(x, GY); }
    for (let y = top + 4.4; y < GY; y += 4.4) { cx.moveTo(x0, y); cx.lineTo(x1, y); }
    cx.stroke();
    cx.strokeStyle = '#f9f871'; cx.lineWidth = 2; cx.lineJoin = 'miter'; cx.beginPath(); cx.moveTo(x0, GY); cx.lineTo(x0, top); cx.lineTo(x1, top); cx.lineTo(x1, GY); cx.stroke();
    // Torwart (steht nur)
    drawMan(50 + gkX, GY, 8, KH, gkFx > 0 ? '#f4f1ff' : '#ff2e88', '#0d0b1e', KW);
    if (bp && bp.t > WT) { cx.fillStyle = 'rgba(0,0,0,' + 0.4 * fade + ')'; cx.beginPath(); cx.ellipse(bp.x, bp.g, bp.r, bp.r * 0.28, 0, 0, 7); cx.fill(); drawBall(bp.x, bp.y, bp.r, ball.rot, ball.g, fade); }
    // Mauer
    const k = kf(WT), w = PW * k, base = gy(WT), left = 50 + (wallX - wallN * PW / 2) * k;
    for (let i = 0; i < wallN; i++) drawMan(left + w * (i + 0.5), base, w - 1.4, WH * k, wallFx > 0 ? '#3a3470' : '#1f1a47', '#2de2e6');
    cx.strokeStyle = '#2de2e6'; cx.lineWidth = 0.6; cx.strokeRect(left, base - WH * k + w * 0.25, w * wallN, WH * k - w * 0.25);
    if (bp && bp.t <= WT) { cx.fillStyle = 'rgba(0,0,0,' + 0.4 * fade + ')'; cx.beginPath(); cx.ellipse(bp.x, bp.g, bp.r, bp.r * 0.28, 0, 0, 7); cx.fill(); drawBall(bp.x, bp.y, bp.r, ball.rot, ball.g, fade); }
    // Ball am Freistoßpunkt, Wischspur zeigt den Bogen
    if (armed && !ball) {
      const bob = drag ? 0 : Math.sin(performance.now() / 320) * 0.6;
      cx.fillStyle = 'rgba(0,0,0,.5)'; cx.beginPath(); cx.ellipse(50, BY0 + 0.5, 6.6, 1.8, 0, 0, 7); cx.fill();
      if (gold) { cx.strokeStyle = '#f9f871'; cx.lineWidth = 0.6; cx.setLineDash([1.5, 1.5]); cx.beginPath(); cx.arc(50, BY0 - 6.5 + bob, 9, 0, 7); cx.stroke(); cx.setLineDash([]); }
      drawBall(50, BY0 - 6.5 + bob, 6.5, 0, gold);
      if (drag && drag.length > 1) {
        cx.strokeStyle = '#2de2e6'; cx.lineWidth = 1.1; cx.lineCap = 'square'; cx.lineJoin = 'round'; cx.setLineDash([2, 1.6]); cx.beginPath();
        drag.forEach((q, i) => { if (i) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); }); cx.stroke(); cx.setLineDash([]);
      }
      if (!hinted) { drawHint(BY0 + 4, true); cx.fillStyle = '#2de2e6'; cx.font = '400 3px ' + DISP; cx.textAlign = 'center'; cx.fillText('WISCHEN · BOGEN GIBT EFFET', 50, 158.5); }
    }
    const leftN = o.reserve | 0;
    for (let i = 0; i < leftN; i++) drawBall(50 - (leftN - 1) * 4.2 + i * 8.4, 154.5, 3.3, 0, o.reserveGold && i === leftN - 1);
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' schießt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 42, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' schießt', 50, 47.8); }
  }
};
