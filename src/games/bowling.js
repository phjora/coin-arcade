// Bowling als Trickschuss: Alle Pins der Aufstellung müssen fallen. Die Wischrichtung bestimmt die Linie,
// ein Bogen im Wisch gibt dem Ball Drall. Die Pins stehen im klassischen Dreieck und stoßen sich gegenseitig um. Am leichtesten: zwei Pins dicht beieinander. Dann drei Pins, Splits und ein Pin hinter einer pendelnden Bande, ein Pin hinter einer festen Bande
// (nur mit Drall erreichbar) und ein Split aus zwei Pins (der erste muss in den zweiten fliegen).
import { clamp, seeded } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdots, pdisc, pell, fx, pop, burst, drawHint, DT, DISP } from '../stage.js?v=261230-1651';

// Bahn: x von -10 bis 10 (quer), y von 0 (Foullinie) bis 100 (Pins). t = y / 100.
const HW = 10, RB = 2.2, RP = 1.2, HIT = RB + RP + 0.5, YN = 146, YF = 56, KX = 3.4;
const sc = t => 1 / (1 + 1.7 * t), S1 = sc(1);
const gy = t => YF + (YN - YF) * ((sc(t) - S1) / (1 - S1));
const ku = t => KX * sc(t);                      // Bildschirm-Einheiten pro Bahn-Einheit in der Tiefe t
const sx = (x, y) => 50 + x * ku(y / 100), sy = y => gy(y / 100);

let emit = () => {};
let lvl = 1, x0 = 0, pins = [], block = null, kind = 'one', bph = 0;
// Die Bande steht fest (block.x) oder pendelt quer über die Bahn (block.mv)
const blockX = () => block.mv ? block.mv[0] * Math.sin(bph) : block.x;
let ball = null, armed = false, gold = false, drag = null, hinted = false, replayQ = [], label = '', labelT = 0, demoT = 0, ghost = false, nextLay = null, deckFx = 0;

const easy = () => kind === 'one' || kind === 'pair';
// Klassisches Pin-Dreieck: Pin 1 vorn, dahinter 2-3, 4-5-6, 7 bis 10. S = Abstand in der Reihe, RD = Abstand der Reihen.
const S = 5.2, RD = 3.7, RACK = {};
{ let n = 1; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) RACK[n++] = [(i - r / 2) * S, 88 + r * RD]; }
const SETS = {
  pair: [[2, 3], [4, 5], [5, 6], [1, 4], [1, 6], [8, 9], [1, 8], [1, 9]],                                    // zwei Pins dicht beieinander
  rack: [[2, 3, 5], [4, 5, 6], [1, 4, 6], [2, 3, 4], [2, 3, 6], [1, 2, 6], [1, 3, 4], [2, 3, 7], [2, 3, 10], [1, 8, 9]], // drei Pins: Kette oder Dreieck
  split: [[5, 7], [5, 10], [2, 6], [3, 4], [4, 9], [6, 8], [4, 6]]                                           // Splits: der erste muss in den zweiten fliegen
};
// Neue Aufstellung je nach Stufe
// Zufall für die Aufstellung: im Training echter Zufall, in einer Partie für alle derselbe (seed). Dann bleibt nach dem Wurf
// die Endlage liegen (fixed), bis der nächste Wurf seine eigene Aufstellung bekommt.
let rnd = Math.random, fixed = false, stale = false;
function layout() {
  stale = false;
  const r = rnd(), pick = lvl >= 5 ? (r < 0.3 ? 'one' : r < 0.6 ? 'bank' : 'split') : lvl >= 3 ? (r < 0.45 ? 'rack' : r < 0.75 ? 'one' : 'bank') : 'pair';
  kind = pick; block = null;
  if (SETS[pick]) {
    // Pins aus dem klassischen Dreieck, keine Bande
    const set = SETS[pick][Math.floor(rnd() * SETS[pick].length)];
    pins = set.map(n => ({ x: RACK[n][0], y: RACK[n][1] })); x0 = Math.round((rnd() * 2 - 1) * 6);
  } else if (pick === 'bank') {
    // Pin hinter einer Bande, der Ball liegt seitlich versetzt: Die gerade Linie ist zu, es geht nur mit Drall
    const bx = (rnd() * 2 - 1) * 3, side = rnd() < 0.5 ? -1 : 1;
    block = { x: bx, y: 53 }; pins = [{ x: bx, y: 95 }]; x0 = clamp(bx + side * 5.5, -8, 8);
  } else {
    // Ein Pin, davor pendelt die Bande: Man muss die Lücke abpassen. Mit der Stufe pendelt sie schneller.
    pins = [{ x: (rnd() * 2 - 1) * 6.5, y: 95 }]; x0 = Math.round((rnd() * 2 - 1) * 6);
    block = { x: 0, y: 53, mv: [4.2, 0.6 + 0.15 * (lvl - 1)] };
  }
  pins.forEach(p => { p.down = false; p.fall = 0; p.dir = 0; p.nx = 0; p.ny = 0; });
}
const layData = () => ({ lay: 1, x0, k: kind, pins: pins.map(p => [p.x, p.y]), bl: block ? block.x : null, mv: block && block.mv ? block.mv : null, bph, g: gold });
function setLay(L) { stale = false; x0 = L.x0; kind = L.k; pins = L.pins.map(q => ({ x: q[0], y: q[1], down: false, fall: 0, dir: 0, nx: 0, ny: 0 })); block = L.bl == null ? null : { x: L.bl, y: 53, mv: L.mv }; if (Math.abs(L.bph - bph) > 0.4) bph = L.bph; gold = L.g; ghost = true; }
function cleanLay(d) {
  if (!Array.isArray(d.pins) || !d.pins.length || d.pins.length > 3) return null;
  return { x0: clamp(+d.x0 || 0, -8, 8), k: String(d.k || 'one'), pins: d.pins.map(q => [clamp(+q[0] || 0, -9, 9), clamp(+q[1] || 95, 80, 100)]), bl: d.bl == null ? null : clamp(+d.bl, -9, 9), mv: Array.isArray(d.mv) ? [clamp(+d.mv[0] || 0, 0, 7), clamp(+d.mv[1] || 0, 0, 4)] : null, bph: +d.bph || 0, g: !!d.g };
}
function knock(p, dir, b) {
  if (p.down) return; p.down = true; p.dir = dir; p.fall = 0; deckFx = 1;
  if (!b.quiet) { sfx.thunk(); fx.shake = Math.max(fx.shake, 1.6); if (b.own) buzz(25); }
  burst(sx(p.x, p.y), sy(p.y) - 6 * ku(p.y / 100), 8, ['#f4f1ff', '#ff2e88', '#2de2e6'], { up: 20, v1: 40 });
}
// Ein getroffener Pin fliegt in Stoßrichtung (nx, ny) und reißt mit, was auf seiner Bahn steht. Der gibt den Stoß weiter.
const FLY = 12, SWEEP = 3.4;
function fly(p, nx, ny, b, depth) {
  if (p.down) return; knock(p, nx >= 0 ? 1 : -1, b); p.nx = nx; p.ny = ny;
  if (depth > 5) return;
  for (const q of pins) {
    if (q.down) continue; const rx = q.x - p.x, ry = q.y - p.y, f = rx * nx + ry * ny;
    if (f <= 0 || f > FLY || Math.abs(rx * ny - ry * nx) > SWEEP) continue;
    const l = Math.hypot(rx, ry) || 1; fly(q, rx / l, ry / l, b, depth + 1);
  }
}
function kick(shot, g, own, quiet) { stale = true; ball = { x0: shot.x0, a: shot.a, c: shot.c, p: shot.p, g: !!g, own, quiet, s: 0, st: 'roll', at: 0, rot: 0, x: shot.x0, gut: 0 }; if (!quiet) sfx.throw(); }
function finish(b, o) {
  const all = pins.every(p => p.down), any = pins.some(p => p.down);
  b.st = 'after'; b.at = 0; b.ok = all;
  if (all) {
    const pts = (easy() ? 2 : 3) * (b.g ? 2 : 1);
    if (!b.quiet) {
      if (b.g) sfx.gold(); else if (!easy()) sfx.swish(); else sfx.score();
      fx.hype = 1; if (b.own && (!easy() || b.g)) { fx.slow = 0.2; fx.flash = 1; fx.flashC = b.g ? '#f9f871' : '#2de2e6'; }
      pop((b.g ? 'GOLD ' : easy() ? 'TREFFER ' : 'TRICKSCHUSS ') + (b.own ? (o.coins ? '×2' : '+' + pts) : ''), 50, 44, b.g ? '#f9f871' : easy() ? '#f4f1ff' : '#2de2e6', easy() ? 6 : 5.6);
    }
    emit(b.own ? 'score' : 'rscore', { pts, ok: true, mult: 2 });
  } else if (!b.quiet) pop(b.why || (any ? 'Einer steht noch' : 'Daneben'), 50, 44, '#f4f1ff', 4.8, 1.1);
}
// Kugel mit drei Löchern, dreht sich stufenlos
function drawBall(x, y, r, rot, g, alpha) {
  const u = r / 4, co = Math.cos(rot || 0), si = Math.sin(rot || 0);
  cx.save(); cx.globalAlpha = alpha == null ? 1 : alpha;
  pdisc(x, y, r * 1.1, '#0d0b1e'); pdisc(x, y, r, g ? '#f9f871' : '#ff2e88');
  for (const [a, b] of [[-1.1, -1.5], [1.1, -1.5], [0, 0.4]]) pdisc(x + (a * co - b * si) * u, y + (a * si + b * co) * u, r * 0.14, '#0d0b1e');
  cx.restore();
}
// Pin: Bauch, Hals mit zwei Ringen, Kopf
function drawPin(p) {
  // Umgestoßene Pins rutschen ein Stück in Stoßrichtung
  const sl = p.down ? 5 * (1 - Math.exp(-p.fall * 6)) : 0, wx = p.x + (p.nx || 0) * sl, wy = p.y + (p.ny || 0) * sl;
  const k = ku(wy / 100), x = sx(wx, wy), y = sy(wy), u = 12 * k / 16;
  cx.save(); cx.translate(x, y);
  if (p.down) { cx.rotate(p.dir * Math.min(1, p.fall * 4) * 1.45); cx.globalAlpha = clamp(1.6 - p.fall * 1.4, 0, 1); }
  else { cx.fillStyle = 'rgba(0,0,0,.45)'; pell(0, 0, 3 * u, 0.8 * u); }
  // Pin aus runden Formen: Bauch, Hals, Kopf, zwei Ringe
  cx.fillStyle = '#f4f1ff';
  cx.beginPath(); cx.ellipse(0, -4.6 * u, 3 * u, 4.6 * u, 0, 0, Math.PI * 2); cx.fill();
  cx.fillRect(-1.2 * u, -13 * u, 2.4 * u, 6 * u);
  cx.beginPath(); cx.arc(0, -14.6 * u, 2 * u, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = '#ff2e88'; cx.fillRect(-1.2 * u, -11.9 * u, 2.4 * u, 0.7 * u); cx.fillRect(-1.2 * u, -10.6 * u, 2.4 * u, 0.7 * u);
  cx.restore();
}

export const bowling = {
  id: 'bowling', name: 'Bowling',
  rules: 'Alle Pins müssen fallen. Ein Pin 2 Punkte, Trickschuss 3.',
  goal: 'Räum alle Pins ab.',
  coinGoal: 'Räum alle Pins ab, dann wird dein Einsatz verdoppelt.',
  odds: 'Abgeräumt ×2',
  init(e) { emit = e; },
  backdrop(g, B) {
    // Bahn läuft vom Spieler in die Tiefe und deckt Wand, Leuchtband und Publikum dahinter ab
    fx.hole = [50 - 13 * ku(0.34), 50 + 13 * ku(0.34)]; // hier zeichnet die Bühne kein Publikum über die Bahn
    const L = (x, y) => [50 + x * ku(y / 100), gy(y / 100)], poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
    poly([L(-13, -6), L(13, -6), L(13, 104), L(-13, 104)], '#07061a');                  // Rinnen
    poly([L(-HW, -6), L(HW, -6), L(HW, 104), L(-HW, 104)], '#1b1546');                   // Lauffläche
    g.strokeStyle = 'rgba(45,226,230,.16)'; g.lineWidth = 0.3; g.beginPath();
    for (let x = -8; x <= 8; x += 2) { const a = L(x, -6), b = L(x, 104); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    g.strokeStyle = '#2de2e6'; g.lineWidth = 0.9; g.beginPath();
    for (const x of [-HW, HW]) { const a = L(x, -6), b = L(x, 104); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke();
    g.strokeStyle = '#ff2e88'; g.lineWidth = 0.8; g.beginPath(); { const a = L(-HW, 0), b = L(HW, 0); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); } g.stroke(); // Foullinie
    g.fillStyle = '#ff2e88'; for (const x of [-6, -3, 0, 3, 6]) { const q = L(x, 26 - Math.abs(x) * 1.2), k = ku(0.26); g.beginPath(); g.moveTo(q[0], q[1] - 1.6 * k); g.lineTo(q[0] + 0.5 * k, q[1]); g.lineTo(q[0] - 0.5 * k, q[1]); g.closePath(); g.fill(); } // Pfeile
    // Kasten am Bahnende
    const a = L(-13, 104), b = L(13, 104); g.fillStyle = '#05040d'; g.fillRect(a[0], a[1] - 22, b[0] - a[0], 22);
    g.strokeStyle = '#ff2e88'; g.lineWidth = 0.9; g.strokeRect(a[0], a[1] - 22, b[0] - a[0], 22);
    g.fillStyle = '#f9f871'; g.font = '400 2.6px ' + DISP; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TRICK SHOT', 50, a[1] - 18.6);
  },
  // n = Startwert für gleiche Aufstellungen bei allen, null = wieder echter Zufall
  seed(n) { rnd = n == null ? Math.random : seeded(n); fixed = n != null; if (!ball && !armed) { layout(); ghost = fixed; } },
  reset() { ghost = false; nextLay = null; ball = null; replayQ = []; labelT = 0; armed = false; drag = null; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  // Wurf eines Bots: fresh stellt neu auf, falls die letzte Aufstellung schon bespielt ist
  fresh() { if (stale) layout(); },
  resetPhase() { nextLay = null; },
  // Nach der Wiederholung eines fremden Wurfs liegen die Pins noch. Wer selbst dran ist, bekommt immer eine frische Aufstellung,
  // sonst zählte jeder Wurf als abgeräumt.
  lay() { if (!ball && !armed && (!pins.length || pins.some(p => p.down))) layout(); return layData(); },
  // Was beim Countdown zu sehen ist, wird auch gespielt. Eine neue Aufstellung gibt es erst nach dem eigenen Wurf.
  arm(g) { if (!pins.length || pins.some(p => p.down)) layout(); armed = true; gold = !!g; ghost = false; emit('layout', layData()); },
  disarm() { armed = false; drag = null; },
  armed: () => armed,
  busy: () => !!ball,
  down(p) { if (!armed || ball) return; drag = [p]; },
  move(p) { if (drag) drag.push(p); },
  up(p) {
    if (!drag) return; const all = drag; drag = null; all.push(p);
    const s = all.filter(z => p.t - z.t <= 260); if (s.length < 2) return;
    const a = s[0], b = s[s.length - 1]; let first = b;
    for (let i = s.length - 1; i >= 0; i--) { if (b.t - s[i].t > 120) break; first = s[i]; }
    const dt = (b.t - first.t) / 1000, up = a.y - b.y; if (dt < 0.008 || up < 6 || !armed || ball) return;
    const sp = -(b.y - first.y) / dt; if (sp < 140) return;
    // Richtung der ersten Hälfte = Linie, Unterschied zur zweiten Hälfte = Drall. Langsame Bälle drehen stärker.
    const m = s.find(q => a.y - q.y >= up / 2) || b;
    let t0 = (m.x - a.x) / Math.max(3, a.y - m.y), t1 = (b.x - m.x) / Math.max(3, m.y - b.y);
    if (s.length < 5 || m === b) t0 = t1 = (b.x - a.x) / Math.max(3, up);
    t0 = clamp(t0, -1, 1); t1 = clamp(t1, -1.4, 1.4);
    const pw = clamp((sp - 200) / 800, 0, 1), shot = { x0, a: t0 * 38, c: clamp(t1 - t0, -1.2, 1.2) * 46 * (1.3 - 0.6 * pw), p: pw };
    hinted = true; armed = false; kick(shot, gold, true, false); buzz(12);
    emit('launch', Object.assign(layData(), { lay: 0, a: shot.a, c: shot.c, p: shot.p }));
  },
  cancel() { drag = null; },
  queueReplay(d) {
    if (!d) return; const L = cleanLay(d); if (!L) return;
    if (d.lay) { if (armed) return; if (ball) nextLay = L; else setLay(L); return; }
    if (replayQ.length >= 6 || !isFinite(d.a) || !isFinite(d.c)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), L, a: clamp(+d.a, -50, 50), c: clamp(+d.c, -90, 90), p: clamp(+d.p || 0, 0, 1) });
  },
  auto(e = 1) {
    // Gerade auf den vordersten Pin (etwas zur Seite des nächsten), hinter einer festen Bande mit Drall außen herum
    const t = pins[0], n = pins[1], aim = t.x + (n ? clamp((t.x - n.x) * 0.25, -1.4, 1.4) : 0) + (Math.random() + Math.random() - 1) * 2.6 * e, s = t.y / 100, bend = block && !block.mv ? (x0 > block.x ? -1 : 1) * (55 + Math.random() * 22) : (Math.random() - 0.5) * 6;
    return Object.assign(layData(), { lay: 0, g: false, a: (aim - x0 - 0.5 * bend * s * s) / s, c: bend, p: 0.35 + Math.random() * 0.4 });
  },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    deckFx = Math.max(0, deckFx - DT * 3); labelT = Math.max(0, labelT - DT);
    if (block && block.mv && (o.moving || ball)) bph += block.mv[1] * DT;
    for (const p of pins) if (p.down) p.fall += DT;
    if (!ball && replayQ.length && o.replays) { const q = replayQ.shift(); setLay(q.L); ghost = false; kick({ x0: q.L.x0, a: q.a, c: q.c, p: q.p }, q.L.g, false, false); label = q.n; labelT = 2.2; }
    if (o.demo && !ball) { demoT -= DT; if (demoT <= 0) { demoT = 1.6; layout(); const tx = pins[0].x + (Math.random() * 2 - 1) * 5; kick({ x0, a: tx - x0, c: 0, p: 0.5 }, Math.random() < 0.2, false, true); } }
    const b = ball; if (!b) return;
    if (b.st === 'roll') {
      const T = 2.1 - 1.3 * b.p, reach = 1.06; // lasche Würfe rollen langsam, kommen aber immer hinten an
      b.s += DT / T; b.rot += DT * (5 + b.p * 9);
      const y = b.s * 100;
      if (!b.gut) { b.x = b.x0 + b.a * b.s + 0.5 * b.c * b.s * b.s; if (Math.abs(b.x) > HW - 0.4) { b.gut = Math.sign(b.x); b.why = 'Rinne'; if (!b.quiet) sfx.floor(); } }
      if (b.gut) b.x = b.gut * (HW + 1.5);
      else {
        if (block && Math.abs(y - (block.y + 3)) < 3 + RB * 0.8 && Math.abs(b.x - blockX()) < 1.9 + RB * 0.7) { b.why = 'Bande'; if (!b.quiet) { sfx.board(); fx.shake = 2; if (b.own) buzz(25); } finish(b, o); return; }
        // Der Ball stößt den Pin von sich weg: voll getroffen fliegt er nach hinten, dünn angeschnitten zur Seite
        for (const p of pins) { if (p.down) continue; const dx = p.x - b.x, dy = p.y - y, l = Math.hypot(dx, dy); if (l <= HIT) fly(p, dx / (l || 1), dy / (l || 1), b, 0); }
      }
      if (b.s >= reach) { if (reach < 1) b.why = 'Zu lasch'; finish(b, o); }
    } else {
      b.at += DT;
      if (b.at > 0.9) { ball = null; if (nextLay && !armed) { setLay(nextLay); nextLay = null; } if (b.own) { if (!fixed) layout(); emit('end', { ok: !!b.ok }); } else emit('rend', { ok: !!b.ok }); }
    }
  },
  draw(o) {
    const bx0 = sx(x0, 2), by0 = sy(2);
    if (deckFx > 0) { const a = sx(-13, 104), b = sx(13, 104), y = sy(104); cx.fillStyle = 'rgba(249,248,113,' + deckFx * 0.25 + ')'; cx.fillRect(a, y - 22, b - a, 22); }
    for (const p of [...pins].sort((a, b) => b.y - a.y)) drawPin(p); // hintere zuerst
    const ballT = ball ? clamp(ball.s, 0, 1.04) : 0, drawB = () => {
      const y = ballT * 100, k = ku(ballT), X = sx(ball.x, y), Y = sy(y), r = RB * k, fade = ball.st === 'after' ? clamp(1 - (ball.at - 0.3) / 0.5, 0, 1) : 1;
      cx.fillStyle = 'rgba(0,0,0,' + 0.45 * fade + ')'; pell(X, Y, r, r * 0.3);
      drawBall(X, Y - r, r, ball.rot, ball.g, fade);
    };
    if (ball && block && ballT * 100 > block.y + 3) drawB();
    if (block) { // Bande: Absperrung mit Warnstreifen auf zwei Füßen
      const k = ku(block.y / 100), a = sx(blockX() - 2.2, block.y), b = sx(blockX() + 2.2, block.y), y = sy(block.y), w = b - a, u = w / 8, D = '#0d0b1e';
      cx.fillStyle = 'rgba(0,0,0,.45)'; pell((a + b) / 2, y, w * 0.6, 1.1 * k);
      cx.fillStyle = D; cx.fillRect(a + 0.5 * u, y - 2.5 * u, 2 * u, 2.5 * u); cx.fillRect(b - 2.5 * u, y - 2.5 * u, 2 * u, 2.5 * u);       // Füße mit Rand
      cx.fillStyle = '#8f8ab8'; cx.fillRect(a + u, y - 2.5 * u, u, 2 * u); cx.fillRect(b - 2 * u, y - 2.5 * u, u, 2 * u);
      cx.fillStyle = D; cx.fillRect(a - 0.5 * u, y - 5 * u, w + u, 3 * u);                                                              // Warnbalken: acht Kästchen im Schachbrett
      for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { cx.fillStyle = (i + j) % 2 ? '#ff2e88' : '#f9f871'; cx.fillRect(a + i * u, y - 4.5 * u + j * u, u + 0.05, u + 0.05); }
    }
    if (ball && !(block && ballT * 100 > block.y + 3)) drawB();
    const still = (armed || ghost) && !ball;
    if (still) {
      const r = RB * ku(0.02), bob = armed && !drag ? Math.sin(performance.now() / 320) * 0.5 : 0;
      cx.fillStyle = 'rgba(0,0,0,.5)'; pell(bx0, by0, r, r * 0.3);
      if (gold) { pdots(bx0, by0 - r + bob, r + 2.4, '#f9f871'); }
      drawBall(bx0, by0 - r + bob, r, 0, gold);
    }
    if (armed && !ball) {
      if (drag && drag.length > 1) {
        cx.strokeStyle = '#f9f871'; cx.lineWidth = 1.1; cx.lineCap = 'square'; cx.lineJoin = 'round'; cx.setLineDash([2, 1.6]); cx.beginPath();
        drag.forEach((q, i) => { if (i) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); }); cx.stroke(); cx.setLineDash([]);
      }
      if (!hinted) { cx.save(); cx.translate(bx0 - 50, 0); drawHint(by0 - 4, true); cx.restore(); cx.fillStyle = '#2de2e6'; cx.font = '400 3px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('WISCHEN · BOGEN GIBT DRALL', 50, 157.5); }
    }
    const leftN = o.reserve | 0;
    for (let i = 0; i < leftN; i++) drawBall(6 + i * 7.5, 155, 3, 0, o.reserveGold && i === leftN - 1);
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' wirft').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 30, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' wirft', 50, 35.8); }
  }
};
