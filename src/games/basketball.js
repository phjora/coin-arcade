// Basketball. Physik unverändert aus der ersten Fassung übernommen.
// x,y sind Bildschirm-Einheiten, z ist die Tiefe: 0 = Werfer, 1 = Ringmitte, ZB = Brett, ZW = Wand.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, parc, pdots, pdisc, pell, fx, pop, burst, drawHint, DT } from '../stage.js?v=261230-1651';

const GRAV = 600, HY = 48, RW = 14, RZ = 0.16, ZS = RW / RZ, ZB = 1.25, ZW = 1.6, R0 = 11, BX = 50, BY = 130;

function newBall(vx, vy, vz, gold) { return { x: BX, y: BY, z: 0, vx, vy, vz, t: 0, scored: false, rim: false, under: false, short: false, hard: false, done: false, rot: 0, bn: 0, fade: 0, gold: !!gold, ev: [], tr: [] }; }
function rad(b) { return R0 / (1 + Math.max(0, b.z)); }
function floorY(b) { return 95 + 48 / (1 + 1.09 * Math.max(0, b.z)); }
function stepBall(b, hx) {
  b.t += DT; b.vy += GRAV * DT; const py = b.y, pz = b.z; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; b.rot += b.vx * DT * 0.08 + DT * 4;
  const r = rad(b);
  // Ring: Kreis in der Tiefe, der Ball prallt an jeder Stelle davon ab
  let u = (b.x - hx) / RW, w = (b.z - 1) / RZ, rho = Math.hypot(u, w);
  if (rho > 0.05) {
    const dr = (rho - 1) * RW, dy = b.y - HY, d = Math.hypot(dr, dy), m = r + 1.2;
    if (d < m && d > 0) {
      const nr = dr / d, ny = dy / d, ur = u / rho, wr = w / rho, vn = (b.vx * ur + b.vz * ZS * wr) * nr + b.vy * ny, push = m - d;
      b.x += nr * push * ur; b.z += nr * push * wr / ZS; b.y += ny * push;
      if (vn < 0) { const j = -1.5 * vn; b.vx += j * nr * ur; b.vz += j * nr * wr / ZS; b.vy += j * ny; b.rim = true; if (vn < -40) b.ev.push('rim'); }
      u = (b.x - hx) / RW; w = (b.z - 1) / RZ; rho = Math.hypot(u, w);
    }
  }
  if (py < HY && b.y >= HY) {
    if (rho < 1) { if (!b.scored && !b.under) { b.scored = true; b.vx *= 0.3; b.vz *= 0.3; b.vy *= 0.6; b.ev.push('score'); } }
    else if (w < -1 && !b.hard) b.short = true;
  }
  if (py > HY && b.y <= HY && rho < 1) b.under = true;
  // Netz bremst, was drinsteckt
  if (b.y > HY && b.y < HY + 15 && rho < 1.1) { const k = 1 - 3 * DT; b.vx *= k; b.vz *= k; }
  // Brett (von vorn und von hinten) und Wand
  const onBoard = Math.abs(b.x - hx) < 27 + r * 0.5 && b.y > 12 - r * 0.5 && b.y < 50 + r * 0.5;
  if (onBoard && b.vz > 0 && pz < ZB - 0.06 && b.z >= ZB - 0.06) { b.z = ZB - 0.06; b.vz *= -0.55; b.hard = true; b.ev.push('board'); }
  else if (onBoard && b.vz < 0 && pz > ZB + 0.06 && b.z <= ZB + 0.06) { b.z = ZB + 0.06; b.vz *= -0.4; }
  if (b.vz > 0 && b.z >= ZW) { b.z = ZW; b.vz *= -0.4; b.hard = true; b.ev.push('wall'); }
  const fy = floorY(b);
  if (b.y + r > fy && b.vy > 0) { b.y = fy - r; if (b.vy > 70) { b.vy *= -0.5; b.vx *= 0.75; b.vz *= 0.75; b.ev.push('floor'); } else b.vy = 0; b.bn++; }
  if (b.bn > 0) b.fade += DT * 1.7;
  if (b.fade >= 1 || b.t > 6 || b.z < -0.4) b.done = true;
}
// Fingerwisch (virtuelle Einheiten pro Sekunde) -> Wurf. Das Tempo bestimmt stufenlos Weite und Bogenhöhe, die Richtung das Ziel.
// Kraft p von 0 bis 1: um 0,41 landet der Ball im Ring, darunter zu kurz, darüber Brett oder Wand.
function flickToShot(fx_, fy) {
  const sp = -fy; if (sp < 140) return null;
  const p = clamp((sp - 200) / 800, 0, 1), zt = 0.45 + 1.35 * p, vy = -(330 + 140 * p), tan = clamp(fx_ / sp, -1.2, 1.2), tH = (-vy + Math.sqrt(vy * vy - 2 * GRAV * (BY - HY))) / GRAV;
  return { vx: tan * -vy * 0.3, vy, vz: zt / tH };
}

let emit = () => {};
let ball = null, replay = null, replayQ = [], hoopPh = 0, hoopA = 0, hoopS = 1, tA = 0, tS = 1;
let armed = false, gold = false, drag = null, dragOff = { x: 0, y: 0 }, hinted = false, demoT = 0, trTick = 0, glow = 0, boardFx = 0;
const hoopX = () => 50 + hoopA * Math.sin(hoopPh);

function scored(b, own, quiet, coins) {
  const hx = hoopX(), swish = !b.rim, pts = (swish ? 3 : 2) * (b.gold ? 2 : 1);
  if (!quiet) {
    if (b.gold) sfx.gold(); else if (swish) sfx.swish(); else sfx.score();
    fx.hype = 1; glow = 1;
    if (own) { buzz(swish ? [30, 40, 60] : 40); if (swish || b.gold) { fx.slow = 0.2; fx.flash = 1; fx.flashC = b.gold ? '#f9f871' : '#2de2e6'; } }
  }
  burst(hx, HY + 6, swish ? 26 : 14, b.gold ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { w: RW });
  if (!quiet) pop((b.gold ? 'GOLD ' : swish ? 'SWISH ' : '') + (own ? (coins ? '×2' : '+' + pts) : ''), hx, HY - 9, b.gold ? '#f9f871' : swish ? '#2de2e6' : '#f4f1ff', swish || b.gold ? 6.5 : 6);
  emit(own ? 'score' : 'rscore', { pts, ok: true, mult: 2 });
}

// Netz als Seilgeflecht: oben am Ring fest, hängt, schwingt und wird vom Ball verdrängt. Rein optisch.
const NS = 9, NL = 5; let mesh = null, meshL = null, lastHx = null;
function netRest(hx, i, k) { const f = i / (NS - 1), u = k / (NL - 1), e = 1 - (1 - u) * (1 - u), tx = hx - RW + f * 2 * RW, ty = HY + Math.sin(f * Math.PI) * 3.2, bot = RW * 0.58, bx = hx - bot + f * 2 * bot; return [tx + (bx - tx) * e, ty + (HY + 15 - ty) * u]; }
function netStep(hx, b1, b2) {
  if (!mesh) { mesh = []; meshL = []; for (let i = 0; i < NS; i++) for (let k = 0; k < NL; k++) { const p = netRest(hx, i, k); mesh.push({ x: p[0], y: p[1], px: p[0], py: p[1] }); const q = k ? netRest(hx, i, k - 1) : p; meshL.push(Math.hypot(p[0] - q[0], p[1] - q[1]) * 1.06); } }
  // Springt der Korb (Rundenstart, Wiederholung eines Wurfs), wandert das Netz mit, statt hinterherzuschleudern
  if (lastHx != null && Math.abs(hx - lastHx) > 1.2) { const d = hx - lastHx; for (const n of mesh) { n.x += d; n.px += d; } }
  lastHx = hx;
  for (let i = 0; i < NS; i++) for (let k = 0; k < NL; k++) {
    const n = mesh[i * NL + k], p = netRest(hx, i, k);
    if (k === 0) { n.x = n.px = p[0]; n.y = n.py = p[1]; continue; }
    const vx = (n.x - n.px) * 0.86, vy = (n.y - n.py) * 0.86; n.px = n.x; n.py = n.y;
    n.x += vx + (p[0] - n.x) * 0.07; n.y += vy + (p[1] - n.y) * 0.07;
  }
  for (const b of [b1, b2]) {
    if (!b || Math.abs(b.z - 1) > RZ * 1.7 || b.y < HY - 12 || b.y > HY + 32) continue;
    const r = rad(b) + 0.7, inside = Math.hypot((b.x - hx) / RW, (b.z - 1) / RZ) < 1.05;
    for (let i = 0; i < NS; i++) for (let k = 1; k < NL; k++) {
      const n = mesh[i * NL + k], dy = n.y - b.y; if (Math.abs(dy) >= r) continue;
      if (inside) { const g = i / (NS - 1) * 2 - 1, tx = b.x + g * Math.sqrt(r * r - dy * dy); if ((g < 0 && n.x > tx) || (g > 0 && n.x < tx)) n.x += (tx - n.x) * 0.45; n.y += clamp(b.vy, -100, 300) * DT * 0.1; }
      else { const dx = n.x - b.x, d = Math.hypot(dx, dy); if (d < r && d > 0) { n.x = b.x + dx / d * r; n.y = b.y + dy / d * r; } }
    }
  }
  for (let it = 0; it < 2; it++) for (let i = 0; i < NS; i++) for (let k = 1; k < NL; k++) {
    const a = mesh[i * NL + k - 1], n = mesh[i * NL + k], L = meshL[i * NL + k], dx = n.x - a.x, dy = n.y - a.y, d = Math.hypot(dx, dy);
    if (d > L) { const q = (d - L) / d; if (k === 1) { n.x -= dx * q; n.y -= dy * q; } else { a.x += dx * q * 0.5; a.y += dy * q * 0.5; n.x -= dx * q * 0.5; n.y -= dy * q * 0.5; } }
  }
}
function drawNet(hx) {
  if (!mesh) netStep(hx);
  // Netz aus Linien: nur jede zweite Schnur kreuzt, so bleiben offene Rauten. Dazu die beiden Außenkanten.
  cx.strokeStyle = '#2de2e6'; cx.lineWidth = 0.45; cx.beginPath();
  const seg = (a, b) => { cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); };
  for (let i = 0; i + 2 < NS; i += 2) for (let k = 0; k < NL - 1; k++) { seg(mesh[i * NL + k], mesh[(i + 2) * NL + k + 1]); seg(mesh[(i + 2) * NL + k], mesh[i * NL + k + 1]); }
  for (let k = 0; k < NL - 1; k++) { seg(mesh[k], mesh[k + 1]); seg(mesh[(NS - 1) * NL + k], mesh[(NS - 1) * NL + k + 1]); }
  cx.stroke();
}
// Ball mit Nähten, dreht sich stufenlos
function drawBall(x, y, r, rot, g, alpha) {
  const D = '#0d0b1e';
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
  pdisc(x, y, r * 1.1, D); pdisc(x, y, r, g ? '#f9f871' : '#ff7a1a');
  cx.translate(x, y); cx.rotate(rot || 0); cx.strokeStyle = D; cx.lineWidth = r * 0.11; cx.beginPath();
  cx.moveTo(-r, 0); cx.lineTo(r, 0); cx.moveTo(0, -r); cx.lineTo(0, r);
  cx.moveTo(-r * 0.72, -r * 0.69); cx.quadraticCurveTo(-r * 0.2, 0, -r * 0.72, r * 0.69); cx.moveTo(r * 0.72, -r * 0.69); cx.quadraticCurveTo(r * 0.2, 0, r * 0.72, r * 0.69);
  cx.stroke(); cx.restore();
}
function layerOf(b, hx) {
  if (b.z > ZB + 0.03) return 0; const w = (b.z - 1) / RZ, u = (b.x - hx) / RW;
  if (w > 1.05) return 1; if (w >= -1.05 && (Math.hypot(u, w) < 1 || w > 0)) return 2; return 3;
}
function drawShadow(b) { const r = rad(b), fy = floorY(b), hgt = clamp((fy - b.y) / 90, 0, 1); cx.fillStyle = 'rgba(0,0,0,' + (0.5 - hgt * 0.3) * (1 - b.fade) + ')'; pell(b.x, fy, r * (1.05 - hgt * 0.35), r * (0.26 - hgt * 0.08)); }
function drawFlying(b) {
  for (let i = 0; i < b.tr.length; i++) { const p = b.tr[i]; cx.fillStyle = (b.gold ? 'rgba(249,248,113,' : 'rgba(255,122,26,') + (0.08 + 0.07 * i) * (1 - b.fade) + ')'; const q = p[2] * (0.5 + 0.1 * i); cx.fillRect(p[0] - q / 2, p[1] - q / 2, q, q); }
  drawBall(b.x, b.y, rad(b), b.rot, b.gold, 1 - b.fade);
}

export const basketball = {
  id: 'basketball', name: 'Basketball',
  rules: 'Treffer 2 Punkte, ohne Ringberührung 3.',
  goal: 'Triff den Korb.',
  coinGoal: 'Triff den Korb, dann wird dein Einsatz verdoppelt.',
  odds: 'Treffer ×2',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Deckenschiene, an der der Korb hängt, und Wurfkreis am Boden
    g.fillStyle = '#2de2e6'; g.fillRect(B.X0, 5, B.W, 0.7);
    g.fillStyle = '#2de2e6'; for (let i = -14; i <= 14; i += 2) { const xm = i / 15; g.fillRect(50 + i * 2 - 0.8, 150 - Math.round(8 * Math.sqrt(1 - xm * xm) / 0.8) * 0.8, 1.6, 0.8); }
  },
  reset() { ball = null; replay = null; replayQ = []; hoopPh = 0; armed = false; drag = null; dragOff.x = dragOff.y = 0; },
  // Stufe 0 = Korb steht, ab 1 wandert er, mit jeder Stufe weiter und schneller
  setLevel(l) { if (l <= 0) { tA = 0; return; } tA = Math.min(30, 10 + 5.5 * (l - 1)); tS = 0.9 + 0.28 * (l - 1); },
  // Der Korb pendelt durch, er springt zum Rundenstart nicht zurück in die Mitte
  resetPhase() {},
  arm(g) { armed = true; gold = !!g; },
  disarm() { armed = false; drag = null; dragOff.x = dragOff.y = 0; },
  armed: () => armed,
  busy: () => !!ball,
  down(p) { if (!armed || ball) return; drag = [p]; },
  move(p) { if (!drag) return; drag.push(p); dragOff.x = clamp((p.x - drag[0].x) * 0.3, -6, 6); dragOff.y = clamp((p.y - drag[0].y) * 0.3, -8, 5); },
  up(p) {
    if (!drag) return; const s = drag; drag = null; dragOff.x = dragOff.y = 0; s.push(p);
    const last = s[s.length - 1]; let first = last;
    for (let i = s.length - 1; i >= 0; i--) { if (last.t - s[i].t > 120) break; first = s[i]; }
    const dt = (last.t - first.t) / 1000; if (dt < 0.008 || !armed || ball) return;
    const shot = flickToShot((last.x - first.x) / dt, (last.y - first.y) / dt); if (!shot) return;
    hinted = true; armed = false; ball = newBall(shot.vx, shot.vy, shot.vz, gold); sfx.throw(); buzz(12);
    emit('launch', { vx: shot.vx, vy: shot.vy, vz: shot.vz, ph: hoopPh, g: gold });
  },
  cancel() { drag = null; dragOff.x = dragOff.y = 0; },
  // Wurf eines Mitspielers als Wiederholung vormerken
  queueReplay(d) {
    if (replayQ.length >= 6 || !d || !isFinite(d.vx) || !isFinite(d.vy)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), vx: clamp(+d.vx, -200, 200), vy: clamp(+d.vy, -480, -320), vz: clamp(+d.vz || 1, 0.3, 2.5), ph: +d.ph || 0, g: !!d.g });
  },
  // Bot: zielt dorthin, wo der Korb bei der Ankunft hängt, und trifft das mal besser, mal schlechter
  // e = Streuung: 1 mittlerer Bot, größer = schlechter, kleiner = besser (gilt für alle Minispiele)
  auto(e = 1) {
    const s = flickToShot(0, -(528 + (Math.random() + Math.random() - 1) * 60 * e)), T_ = 1 / s.vz, ph = hoopPh, hx = 50 + hoopA * Math.sin(ph + hoopS * T_);
    return { vx: (hx - BX) / T_ + (Math.random() + Math.random() - 1) * 14 * e, vy: s.vy, vz: s.vz, ph, g: false };
  },
  clearReplays() { replayQ.length = 0; },
  // o: moving (Korb läuft), replays (Wiederholungen abspielen), demo (Startseite), hot (Serie), quiet (kein Ton)
  step(o) {
    hoopA += (tA - hoopA) * 0.03; hoopS = tS;
    if (o.moving) hoopPh += hoopS * DT;
    trTick++; glow = Math.max(0, glow - DT * 2.2); boardFx = Math.max(0, boardFx - DT * 5);
    if (!ball && !replay && replayQ.length && o.replays) { const q = replayQ.shift(); replay = newBall(q.vx, q.vy, q.vz, q.g); replay.n = q.n; hoopPh = q.ph; }
    if (o.demo && !replay && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.6; const d = flickToShot((Math.random() - 0.5) * 40, -(455 + Math.random() * 150)); replay = newBall(d.vx, d.vy, d.vz, Math.random() < 0.2); } }
    for (const own of [true, false]) {
      const b = own ? ball : replay; if (!b) continue;
      stepBall(b, hoopX());
      if (trTick % 3 === 0) { b.tr.push([b.x, b.y, rad(b)]); if (b.tr.length > 6) b.tr.shift(); }
      for (const ev of b.ev) {
        if (ev === 'score') scored(b, own, o.quiet, o.coins);
        else if (!o.quiet) {
          if (ev === 'rim') { sfx.rim(); fx.shake = 1.6; if (own) buzz(15); }
          else if (ev === 'board') { sfx.board(); fx.shake = 2.2; boardFx = 1; if (own) buzz(25); }
          else if (ev === 'wall') sfx.floor();
          else if (ev === 'floor' && b.bn < 2) sfx.floor();
        }
      }
      b.ev.length = 0;
      if (own && o.hot && trTick % 2 === 0 && !b.bn) fx.parts.push({ x: b.x + (Math.random() - 0.5) * rad(b), y: b.y + (Math.random() - 0.5) * rad(b), vx: (Math.random() - 0.5) * 14, vy: -10 - Math.random() * 20, l: 0.35 + Math.random() * 0.25, c: Math.random() < 0.5 ? '#f9f871' : '#ff2e88', s: 1 + Math.random() * 1.4, g: -30 });
      if (b.done) {
        if (own) {
          ball = null;
          if (!b.scored) pop(b.short ? 'Zu kurz' : b.hard ? 'Zu fest' : 'Daneben', 50, 98, '#f4f1ff', 4.6, 1.1);
          emit('end', { ok: b.scored });
        } else { replay = null; emit('rend', { ok: b.scored }); }
      }
    }
    netStep(hoopX(), ball, replay);
  },
  // o: reserve (Bälle im Vorrat), reserveGold (letzter Vorratsball ist Gold)
  draw(o) {
    const hx = hoopX(), b = ball || replay, lay = b ? layerOf(b, hx) : -1;
    if (b) drawShadow(b);
    if (lay === 0) drawFlying(b);
    // Aufhängung und Brett
    cx.fillStyle = '#2de2e6'; cx.fillRect(hx - 5, 3.8, 10, 3); cx.fillRect(hx - 11, 6.8, 1.2, 5.2); cx.fillRect(hx + 9.8, 6.8, 1.2, 5.2);
    cx.fillStyle = '#151033'; cx.fillRect(hx - 27, 12, 54, 38);
    if (boardFx > 0) { cx.fillStyle = 'rgba(45,226,230,' + boardFx * 0.35 + ')'; cx.fillRect(hx - 27, 12, 54, 38); }
    cx.strokeStyle = '#2de2e6'; cx.lineWidth = 1.5; cx.strokeRect(hx - 27, 12, 54, 38);
    cx.strokeStyle = '#ff2e88'; cx.lineWidth = 1.1; cx.strokeRect(hx - 9.5, 27, 19, 17);
    cx.fillStyle = '#ff2e88'; cx.fillRect(hx - 3, 44, 6, 3.4);
    // hintere Ringhälfte, Ball, Netz, vordere Ringhälfte
    if (lay === 1) drawFlying(b);
    parc(hx, HY, RW, 3.3, '#a8a53f', 1.7, -1);
    if (lay === 2) drawFlying(b);
    drawNet(hx);
    parc(hx, HY, RW, 3.3, glow > 0.5 ? '#ffffff' : '#f9f871', 2.2, 1);
    if (glow > 0) { const k = 1 - glow; cx.globalAlpha = glow * 0.8; parc(hx, HY, RW * (1 + k * 1.4), 3.3 * (1 + k * 2.6), '#f9f871', 1.1, -1); parc(hx, HY, RW * (1 + k * 1.4), 3.3 * (1 + k * 2.6), '#f9f871', 1.1, 1); cx.globalAlpha = 1; }
    if (lay === 3) drawFlying(b);
    // Ball in der Hand und Ballvorrat
    if (armed && !ball) {
      const bob = drag ? 0 : Math.sin(performance.now() / 320) * 1.1;
      cx.fillStyle = 'rgba(0,0,0,.5)'; pell(BX + dragOff.x, 143, R0 * 1.02, R0 * 0.27);
      if (gold) { pdots(BX + dragOff.x, BY + bob + dragOff.y, R0 + 2.5, '#f9f871'); }
      drawBall(BX + dragOff.x, BY + bob + dragOff.y, R0, dragOff.x * 0.05, gold);
      if (!hinted) drawHint(BY);
    }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) drawBall(50 - (left - 1) * 4.2 + i * 8.4, 154.5, 3.3, 0, o.reserveGold && i === left - 1);
    if (replay && replay.n) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const w = cx.measureText(replay.n + ' wirft').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - w / 2, 63.5, w, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(replay.n + ' wirft', 50, 69.3); }
  }
};
