// Fußball: Freistoß über oder um die Mauer. Das Wischtempo bestimmt die Höhe, die Richtung das Ziel,
// und ein Bogen im Wisch gibt dem Ball Effet. Der Torwart steht nur. Von Mauer, Torwart, Pfosten und Latte prallt der Ball zurück. Der Freistoßpunkt wechselt bei jedem Schuss.
import { clamp, seeded } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdots, fx, pop, burst, drawHint, pdisc, pell, DT, DISP } from '../stage.js?v=261230-1651';

// Welt: X = seitlich (0 = Tormitte), H = Höhe, t = Tiefe von 0 (Ball) bis 1 (Torlinie). Einheiten wie am Tor auf dem Bildschirm.
const GW = 38, GH = 44;          // halbe Torbreite, Torhöhe
const GY = 112, BY0 = 150;       // Boden am Tor (Horizont der Kulisse) und am Ball
const WT = 0.55, WH = 26, PW = 9.5; // Mauer: Tiefe, Höhe, Breite pro Spieler
const KH = 31;                   // Torwart: Höhe
const DUR = 0.95, G = 80, BR = 3;
// dist = Abstand zum Tor von 0 (nah) bis 1 (weit), dq = Tiefenfaktor dazu, kw = halbe Reichweite des Torwarts
let dist = 0, dq = 1.2, kw = 11;
const sc = t => 1 / (1 + dq * t);
const kf = t => 2.2 * sc(t);                                      // Maßstab in der Tiefe t (am Tor: 1 bei nahem, kleiner bei weitem Freistoß)
const gy = t => { const s1 = sc(1); return GY + (BY0 - GY) * ((sc(t) - s1) / (1 - s1)); }; // Bodenlinie in der Tiefe t
const sx = (X, t) => 50 + X * kf(t), sy = (H, t) => gy(t) - H * kf(t);

let emit = () => {};
let lvl = 1, x0 = 0, wallX = -6, wallN = 3, gkX = 10;
let ball = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, netFx = 0, wallFx = 0, gkFx = 0, ghost = false, nextLay = null;

const Xof = (b, t) => b.x0 + b.a * t + 0.5 * b.c * t * t;
const Hof = (b, t) => Math.max(0, b.v * t - 0.5 * G * t * t);

// Neue Aufstellung: Freistoßpunkt links, mittig oder rechts, dazu Mauer und Torwart.
// Zufall für die Aufstellung: im Training echter Zufall, in einer Partie für alle derselbe (seed). Dann bleibt nach dem Wurf
// die Endlage liegen (fixed), bis der nächste Wurf seine eigene Aufstellung bekommt.
let rnd = Math.random, fixed = false, stale = false;
function layout() {
  stale = false;
  // Stufe 1 bis 6: weiter weg, größere Mauer, Torwart mit mehr Reichweite. Der Abstand schwankt zusätzlich von Schuss zu Schuss.
  const diff = clamp((lvl - 1) / 5, 0, 1);
  dist = clamp(rnd() * 0.45 + diff * 0.55, 0, 1); dq = 2.2 / (1 - 0.3 * dist) - 1;
  wallN = 3 + Math.round(diff * 2); kw = 10 + diff * 4;
  x0 = Math.round((rnd() * 2 - 1) * 11);
  // Die Mauer steht in der geraden Schusslinie (leicht versetzt). Wer treffen will, muss drüber oder mit Effet vorbei.
  const P = clamp(x0 * (1 + dq) + (rnd() * 2 - 1) * 5, -30, 30);
  const bsx = sx(x0, 0), f = (BY0 - gy(WT)) / (BY0 - GY), wsx = bsx + (sx(P, 1) - bsx) * f;
  wallX = (wsx - 50) / kf(WT);
  // Der Torwart steht auf der Seite, die die Mauer nicht deckt
  gkX = clamp((P > 0 ? -1 : 1) * (5 + rnd() * 13), -24, 24);
}
function setLay(L) { stale = false; dist = L.d; dq = 2.2 / (1 - 0.3 * dist) - 1; kw = L.kw; x0 = L.x0; wallX = L.wx; wallN = L.wn; gkX = L.gx; ghost = true; gold = L.g; }
function result(b, ok, text, color) {
  b.st = 'after'; b.at = 0; b.ok = ok;
  if (!b.quiet && text) pop(text, 50, 58, color || '#f4f1ff', ok ? 6.5 : 4.8, ok ? 1.3 : 1.1);
}
// Abpraller: Der Ball springt von Mauer, Torwart, Pfosten oder Latte zurück ins Feld (vt = Tempo in die Tiefe, vx seitlich, vh nach oben)
const side = b => (b.a + b.c * b.ft) / DUR * 0.3;
function rebound(b, vt, vx, vh) { b.reb = { t: b.ft, x: b.fx, h: b.fh, vt, vx, vh }; }
function atWall(b) {
  const X = Xof(b, WT), H = Hof(b, WT);
  if (Math.abs(X - wallX) < wallN * PW / 2 + BR * 0.6 && H < WH + BR * 0.5) {
    b.fx = X; b.fh = H; b.ft = WT; wallFx = 1;
    if (!b.quiet) { sfx.board(); fx.shake = 2; if (b.own) buzz(25); }
    rebound(b, -0.3, (X - wallX) * 1.6 + side(b) * 0.4, 16);
    result(b, false, 'Mauer');
  }
}
function atGoal(b, o) {
  const X = Xof(b, 1), H = Hof(b, 1), inX = Math.abs(X) < GW - BR * 0.5, inH = H < GH - BR * 0.5;
  b.fx = X; b.fh = H; b.ft = 1;
  // Torwart: Die Arme reichen nur auf Schulterhöhe ganz nach außen, weiter unten deckt er weniger ab
  if (Math.abs(X - gkX) < (H > KH * 0.5 ? kw + BR * 0.2 : kw * 0.75) && H < KH - 1) {
    gkFx = 1; if (!b.quiet) { sfx.thunk(); fx.shake = 1.4; if (b.own) buzz(25); }
    rebound(b, -0.28, (X >= gkX ? 1 : -1) * 22, 14);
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
    emit(b.own ? 'score' : 'rscore', { pts, ok: true, mult: 2 });
  } else if (Math.abs(Math.abs(X) - GW) < BR && H < GH + BR) { if (!b.quiet) { sfx.rim(); fx.shake = 1.6; if (b.own) buzz(15); } rebound(b, -0.42, (Math.abs(X) < GW ? -1 : 1) * Math.sign(X) * 24 + side(b) * 0.3, 0); result(b, false, 'Pfosten'); }
  else if (Math.abs(H - GH) < BR && Math.abs(X) < GW + BR) { if (!b.quiet) { sfx.rim(); fx.shake = 1.6; if (b.own) buzz(15); } rebound(b, -0.46, side(b), H < GH ? -38 : 30); result(b, false, 'Latte'); }
  else { b.past = true; b.over = H >= GH; result(b, false, b.over ? 'Drüber' : 'Vorbei'); }
}
function kick(shot, g, own, quiet) { stale = true; ball = { x0: shot.x0, a: shot.a, c: shot.c, v: shot.v, g: !!g, own, quiet, t: 0, st: 'fly', at: 0, rot: 0 }; if (!quiet) sfx.throw(); }

// Ball mit Flecken, dreht sich stufenlos
function drawBall(x, y, r, rot, g, alpha) {
  const D = '#0d0b1e';
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
  pdisc(x, y, r * 1.1, D); pdisc(x, y, r, g ? '#f9f871' : '#f4f1ff');
  cx.beginPath(); cx.arc(x, y, r, 0, Math.PI * 2); cx.clip();
  pdisc(x, y, r * 0.32, D);
  for (let i = 0; i < 5; i++) { const a = (rot || 0) + i * Math.PI * 2 / 5; pdisc(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, r * 0.3, D); }
  cx.restore();
}
// Pixelfigur von vorn: Füße unten Mitte bei (x,y), Gesamthöhe hh. reach > 0 = Torwart mit ausgebreiteten Armen.
function drawPlayer(x, y, hh, jersey, accent, reach, slim) {
  const u = hh / 104, v = u * (slim || 1), R = (a, b, w, h_, c) => { cx.fillStyle = c; cx.fillRect(x + a * v, y - b * u, w * v, h_ * u); };
  // Schatten am Boden
  cx.fillStyle = 'rgba(0,0,0,.45)'; pell(x, y, 20 * v, 4 * u);
  for (const s of [-1, 1]) {
    R(s * 9 - 6.5, 5, 13, 5, '#f4f1ff');        // Schuh
    R(s * 9 - 5.5, 22, 11, 17, accent);         // Stutzen
    R(s * 9 - 5.5, 32, 11, 10, '#e9c9b8');      // Bein
  }
  R(-19, 47, 38, 15, '#3a2f8f');                // Hose
  R(-20, 82, 40, 35, jersey);                   // Trikot
  R(-20, 70, 40, 5, accent);                    // Bruststreifen
  if (reach) {
    const ar = reach / v;                        // Arme waagerecht, Handschuhe außen
    R(-ar, 82, ar - 20, 9, jersey); R(20, 82, ar - 20, 9, jersey);
    R(-ar - 3, 85, 12, 14, '#f9f871'); R(ar - 9, 85, 12, 14, '#f9f871');
  } else {
    R(-28, 82, 8, 28, jersey); R(20, 82, 8, 28, jersey);     // Arme am Körper
    R(-12, 52, 24, 8, '#e9c9b8');                            // Hände vorn zusammen
  }
  R(-4, 86, 8, 4, '#e9c9b8');                   // Hals
  R(-10, 104, 20, 18, '#e9c9b8');               // Kopf
  R(-10, 104, 20, 5, '#0d0b1e');                // Haare
  R(-6, 96, 3, 3, '#0d0b1e'); R(3, 96, 3, 3, '#0d0b1e');     // Augen
}
function ballPos(b) {
  if (b.st === 'fly') { const t = b.t; return { x: sx(Xof(b, t), t), y: sy(Hof(b, t), t) - 6.5 * sc(t), g: gy(t), r: 6.5 * sc(t), t }; }
  // Am Tor vorbei oder drüber: Der Ball fliegt weiter in die Tiefe, drüber steigt er in den Himmel
  if (b.past) { const t = 1 + b.at / DUR, H = b.over ? b.fh + Math.max(b.v - G, 18) * (t - 1) : Hof(b, t); return { x: sx(Xof(b, t), t), y: sy(H, t) - 6.5 * sc(t), g: gy(t), r: 6.5 * sc(t), t }; }
  if (b.reb) { const q = b.reb; return { x: sx(q.x, q.t), y: sy(q.h, q.t) - 6.5 * sc(q.t), g: gy(q.t), r: 6.5 * sc(q.t), t: q.t }; }
  // Nach der Entscheidung: im Tor fliegt er ein Stück weiter, sonst fällt er an Ort und Stelle
  const k = Math.min(1, b.at / 0.5), t = b.goal ? 1 + 0.12 * k : b.ft, H = b.goal ? Math.max(0, b.fh * (1 - k * 0.6)) : b.fh * (1 - k) * (1 - k);
  return { x: sx(b.fx, t), y: sy(H, t) - 6.5 * sc(t), g: gy(t), r: 6.5 * sc(t), t };
}

export const soccer = {
  id: 'soccer', name: 'Fußball',
  rules: 'Tor 2 Punkte, in den Winkel 3.',
  goal: 'Triff ins Tor.',
  coinGoal: 'Triff ins Tor, dann wird dein Einsatz verdoppelt.',
  odds: 'Tor ×2',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Rasen bis zur Torlinie, darauf Strafraum, Torraum und Elfmeterpunkt
    g.fillStyle = '#0f2a2e'; g.fillRect(B.X0, GY, B.W, B.Y1 - GY);
    for (let i = 0; i < 5; i++) { const a = gy(1 - i * 0.2), b = gy(1 - i * 0.2 - 0.1); g.fillStyle = 'rgba(45,226,230,.07)'; g.fillRect(B.X0, a, B.W, b - a); }
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(B.X0, GY); g.lineTo(B.X1, GY); g.stroke();
  },
  // n = Startwert für gleiche Aufstellungen bei allen, null = wieder echter Zufall
  seed(n) { rnd = n == null ? Math.random : seeded(n); fixed = n != null; if (!ball && !armed) { layout(); ghost = fixed; } },
  reset() { ghost = false; nextLay = null; ball = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  // Wurf eines Bots: fresh stellt neu auf, falls die letzte Aufstellung schon bespielt ist
  fresh() { if (stale) layout(); },
  resetPhase() { nextLay = null; },
  // Aktuelle Aufstellung für die Zuschauer
  lay() { return { lay: 1, x0, wx: wallX, wn: wallN, gx: gkX, d: dist, kw, g: gold }; },
  // Die neue Aufstellung geht sofort an die Zuschauer, damit sie dasselbe Bild sehen wie der Schütze
  // Was beim Countdown zu sehen ist, wird auch geschossen. Eine neue Aufstellung gibt es erst nach dem eigenen Schuss.
  arm(g) { armed = true; gold = !!g; ghost = false; emit('layout', this.lay()); },
  disarm() { armed = false; drag = null; },
  armed: () => armed,
  busy: () => !!ball,
  down(p) { if (!armed || ball) return; drag = [p]; },
  move(p) { if (drag) drag.push(p); },
  up(p) {
    if (!drag) return; const all = drag; drag = null; all.push(p);
    // Nur der eigentliche Wisch zählt (die letzten 260 ms), nicht das Zurechtrücken des Fingers davor
    const s = all.filter(z => p.t - z.t <= 260); if (s.length < 2) return;
    const a = s[0], b = s[s.length - 1]; let first = b;
    for (let i = s.length - 1; i >= 0; i--) { if (b.t - s[i].t > 120) break; first = s[i]; }
    const dt = (b.t - first.t) / 1000, up = a.y - b.y; if (dt < 0.008 || up < 6 || !armed || ball) return;
    const sp = -(b.y - first.y) / dt; if (sp < 140) return;
    // Richtung der ersten Hälfte = Abschuss, Unterschied zur zweiten Hälfte = Effet
    const m = s.find(q => a.y - q.y >= up / 2) || b;
    let t0 = (m.x - a.x) / Math.max(3, a.y - m.y), t1 = (b.x - m.x) / Math.max(3, m.y - b.y);
    if (s.length < 5 || m === b) t0 = t1 = (b.x - a.x) / Math.max(3, up);
    t0 = clamp(t0, -1, 1); t1 = clamp(t1, -1.4, 1.4);
    // Gerade nach oben gewischt fliegt der Ball auch auf dem Bildschirm gerade nach oben
    // Aus größerem Abstand wirken Richtung, Effet und Tempo stärker: Das Tor ist ein kleineres Ziel
    const far = 1 + 0.6 * dist, shot = { x0, a: x0 * dq + t0 * 90 * far, c: clamp(t1 - t0, -1.2, 1.2) * 110 * far, v: 38 + 80 * clamp((sp - 200) / 800, 0, 1) * (1 + 0.2 * dist) };
    hinted = true; armed = false; kick(shot, gold, true, false); buzz(12);
    emit('launch', { x0, a: shot.a, c: shot.c, v: shot.v, wx: wallX, wn: wallN, gx: gkX, d: dist, kw, g: gold });
  },
  cancel() { drag = null; },
  queueReplay(d) {
    if (d && d.lay) { // Aufstellung des Schützen übernehmen (nur wer selbst gerade nicht schießt)
      const L = { x0: clamp(+d.x0 || 0, -11, 11), wx: clamp(+d.wx || 0, -30, 30), wn: clamp(d.wn | 0, 3, 5), gx: clamp(+d.gx || 0, -24, 24), d: clamp(+d.d || 0, 0, 1), kw: clamp(+d.kw || 11, 8, 16), g: !!d.g };
      if (armed) return; if (ball) nextLay = L; else setLay(L);
      return;
    }
    if (replayQ.length >= 6 || !d || !isFinite(d.a) || !isFinite(d.c) || !isFinite(d.v)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), x0: clamp(+d.x0 || 0, -11, 11), a: clamp(+d.a, -220, 220), c: clamp(+d.c, -220, 220), v: clamp(+d.v, 38, 140), d: clamp(+d.d || 0, 0, 1), kw: clamp(+d.kw || 11, 8, 16), wx: clamp(+d.wx || 0, -30, 30), wn: clamp(d.wn | 0, 3, 5), gx: clamp(+d.gx || 0, -24, 24), g: !!d.g });
  },
  // Auf die freie Torseite, mit Effet um die Mauer oder drüber
  auto(e = 1) { const X = -Math.sign(gkX) * (GW * 0.62) + (Math.random() + Math.random() - 1) * 12 * e, c = (Math.random() - 0.5) * 130; return { x0, a: X - x0 - 0.5 * c, c, v: 68 + Math.random() * 22, wx: wallX, wn: wallN, gx: gkX, d: dist, kw, g: false }; },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    netFx = Math.max(0, netFx - DT * 2); wallFx = Math.max(0, wallFx - DT * 4); gkFx = Math.max(0, gkFx - DT * 4); labelT = Math.max(0, labelT - DT);
    if (!ball && replayQ.length && o.replays) { const q = replayQ.shift(); dist = q.d; dq = 2.2 / (1 - 0.3 * dist) - 1; kw = q.kw; x0 = q.x0; wallX = q.wx; wallN = q.wn; gkX = q.gx; ghost = false; kick(q, q.g, false, false); label = q.n; labelT = 2; }
    if (o.demo && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.4; layout(); kick({ x0, a: x0 * dq + (Math.random() * 2 - 1) * 35, c: (Math.random() * 2 - 1) * 50, v: 60 + Math.random() * 30 }, Math.random() < 0.2, false, true); } }
    const b = ball; if (!b) return;
    b.rot += DT * (6 + b.c * 0.08);
    if (b.st === 'fly') {
      const pt = b.t; b.t += DT / DUR;
      if (pt < WT && b.t >= WT) atWall(b);
      if (b.st === 'fly' && b.t >= 1) { b.t = 1; atGoal(b, o); }
    } else {
      b.at += DT;
      if (b.reb) { const q = b.reb; q.t = Math.max(0.05, q.t + q.vt * DT); q.x += q.vx * DT; q.vh -= 190 * DT; q.h += q.vh * DT; if (q.h < 0) { q.h = -q.h * 0.5; q.vh = -q.vh * 0.5; q.vx *= 0.7; q.vt *= 0.7; } }
      if (b.at > (b.reb ? 1.15 : 0.85)) { ball = null; if (nextLay && !armed) { setLay(nextLay); nextLay = null; } if (b.own) { if (!fixed) layout(); emit('end', { ok: !!b.ok }); } else emit('rend', { ok: !!b.ok }); }
    }
  },
  draw(o) {
    const Z = kf(1), xl = 50 - GW * Z, xr = 50 + GW * Z, top = GY - GH * Z, bp = ball ? ballPos(ball) : null, fade = ball && ball.st === 'after' ? clamp(1 - (ball.at - (ball.reb ? 0.75 : 0.45)) / 0.4, 0, 1) : 1;
    const drawB = () => { cx.fillStyle = 'rgba(0,0,0,' + 0.4 * fade + ')'; pell(bp.x, bp.g, bp.r, bp.r * 0.28); drawBall(bp.x, bp.y, bp.r, ball.rot, ball.g, fade); };
    // Torraum und Strafraum wandern mit dem Abstand
    cx.strokeStyle = 'rgba(45,226,230,.85)'; cx.lineWidth = 0.7;
    for (const [hw, t] of [[GW + 9, 0.86], [GW + 26, 0.6]]) { cx.beginPath(); cx.moveTo(50 - hw * Z, GY); cx.lineTo(50 - hw * kf(t), gy(t)); cx.lineTo(50 + hw * kf(t), gy(t)); cx.lineTo(50 + hw * Z, GY); cx.stroke(); }
    if (bp && ball.past) drawB(); // hinter dem Tor
    // Tor: dunkler Grund, Netz, dann Pfosten und Latte. Es steht auf der Torlinie.
    cx.fillStyle = 'rgba(13,11,30,.86)'; cx.fillRect(xl, top, xr - xl, GY - top);
    if (netFx > 0) { cx.fillStyle = 'rgba(249,248,113,' + netFx * 0.22 + ')'; cx.fillRect(xl, top, xr - xl, GY - top); }
    cx.strokeStyle = 'rgba(45,226,230,.4)'; cx.lineWidth = 0.4; cx.beginPath();
    for (let x = xl + 4.75 * Z; x < xr - 0.5; x += 4.75 * Z) { cx.moveTo(x, top); cx.lineTo(x, GY); }
    for (let y = top + 4.4 * Z; y < GY - 0.5; y += 4.4 * Z) { cx.moveTo(xl, y); cx.lineTo(xr, y); }
    cx.stroke();
    cx.fillStyle = '#f4f1ff'; cx.fillRect(xl - 1.2, top - 1.2, 2.4, GY - top + 1.2); cx.fillRect(xr - 1.2, top - 1.2, 2.4, GY - top + 1.2); cx.fillRect(xl - 1.2, top - 1.2, xr - xl + 2.4, 2.4);
    cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(xl - 2.4, GY - 0.6, 4.8, 1.6); cx.fillRect(xr - 2.4, GY - 0.6, 4.8, 1.6);
    // Torwart (steht nur)
    drawPlayer(50 + gkX * Z, GY, KH * Z, gkFx > 0 ? '#f4f1ff' : '#ff2e88', '#f9f871', kw * Z, 0.7);
    if (bp && bp.t > WT && !ball.past) drawB();
    // Mauer: Spieler Schulter an Schulter
    const k = kf(WT), w = PW * k, base = gy(WT), left = 50 + (wallX - wallN * PW / 2) * k;
    for (let i = 0; i < wallN; i++) drawPlayer(left + w * (i + 0.5), base, WH * k * (i % 2 ? 0.96 : 1), wallFx > 0 ? '#f4f1ff' : '#2de2e6', '#ff2e88', 0, w / (54 * WH * k / 104));
    if (bp && bp.t <= WT) drawB();
    // Ball am Freistoßpunkt, Wischspur zeigt den Bogen
    if (armed && !ball) {
      const bx = sx(x0, 0), bob = drag ? 0 : Math.sin(performance.now() / 320) * 0.6;
      pdots(bx, BY0, 12, '#2de2e6', 16, 3.2);
      cx.fillStyle = 'rgba(0,0,0,.5)'; pell(bx, BY0 + 0.3, 6.6, 1.8);
      if (gold) { pdots(bx, BY0 - 6.5 + bob, 9, '#f9f871'); }
      drawBall(bx, BY0 - 6.5 + bob, 6.5, 0, gold);
      cx.fillStyle = '#f4f1ff'; cx.font = '400 2.6px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText(Math.round(18 + 14 * dist) + ' M', bx, BY0 + 8); // Entfernung zum Tor
      if (drag && drag.length > 1) {
        cx.strokeStyle = '#f9f871'; cx.lineWidth = 1.1; cx.lineCap = 'square'; cx.lineJoin = 'round'; cx.setLineDash([2, 1.6]); cx.beginPath();
        drag.forEach((q, i) => { if (i) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); }); cx.stroke(); cx.setLineDash([]);
      }
      if (!hinted) { cx.save(); cx.translate(bx - 50, 0); drawHint(BY0 + 2, true); cx.restore(); cx.fillStyle = '#2de2e6'; cx.font = '400 3px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('WISCHEN · BOGEN GIBT EFFET', 50, 158.5); }
    }
    // Zuschauer: Ball liegt am Freistoßpunkt des Schützen
    if (ghost && !armed && !ball) { const bx = sx(x0, 0); cx.fillStyle = 'rgba(0,0,0,.5)'; pell(bx, BY0 + 0.3, 6.6, 1.8); drawBall(bx, BY0 - 6.5, 6.5, 0, gold); cx.fillStyle = '#f4f1ff'; cx.font = '400 2.6px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText(Math.round(18 + 14 * dist) + ' M', bx, BY0 + 8); }
    const leftN = o.reserve | 0;
    for (let i = 0; i < leftN; i++) drawBall(6 + i * 7.5, 156, 3, 0, o.reserveGold && i === leftN - 1);
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' schießt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 52, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' schießt', 50, 57.8); }
  }
};
