// Greifautomat: Der Greifer fährt gleichmäßig hin und her. Ein Tipp stoppt ihn, dann senkt er sich und packt zu.
// Nichts ist gewürfelt: Ob der Greifer hält, hängt allein davon ab, wie mittig er über dem Preis steht.
// Der Stern ist klein und verdoppelt, die Kugeln sind groß und geben den Einsatz zurück.
import { clamp, seeded } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, fx, pop, burst, pdisc, DT, DISP } from '../stage.js?v=261230-1651';

// Kasten, Schiene, Boden und der Fahrweg des Greifers
const L = 9, R = 91, YR = 33, YF = 133, XA = 16, XB = 84, REST = 15, SLOTS = [20, 35, 50, 65, 80];
// Halteweite je Seite: Stern eng, Kugel weit. Bis zur Streifweite hebt der Greifer den Preis an und verliert ihn wieder.
const GS = 1.3, GB = 2.3, TS = 4.6, TB = 6.4, RS = 4.6, RB = 6;
let emit = () => {};
let watchT = 0; // Zuschauer: So lange fährt der Greifer mit, nachdem der Spieler zuletzt seinen Stand geschickt hat
let lvl = 1, ph = 0, armed = false, gold = false, hinted = false, claw = null, replayQ = [], label = '', labelT = 0, demoT = 0, nextLay = null, restX = 50;
let prizes = []; // [x, art] – art 1 = Stern, 0 = Kugel
// Zufall für die Aufstellung: im Training echter Zufall, in einer Partie für alle derselbe (seed). Dann bleibt nach dem Wurf
// die Endlage liegen (fixed), bis der nächste Wurf seine eigene Aufstellung bekommt.
let rnd = Math.random, fixed = false, stale = false;
function layout() {
  stale = false;
  const order = SLOTS.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const n = lvl >= 3 ? 2 : 3;
  prizes = order.slice(0, n + 1).map((s, k) => [SLOTS[s] + Math.round((rnd() * 2 - 1) * 1.5), k === 0 ? 1 : 0]).sort((a, b) => a[0] - b[0]);
}
// Eine Fahrt von Rand zu Rand dauert mit jeder Stufe kürzer
const sweep = () => Math.max(0.7, 1.15 - 0.08 * (lvl - 1));
const xNow = () => { const q = (ph / (2 * sweep())) % 1, m = q < 0.5 ? q * 2 : 2 - q * 2; return XA + (XB - XA) * m; };
// p = wo der Greifer in seiner Fahrt gerade ist, run = er fährt (der Spieler ist am Zug). Damit sehen Zuschauer ihn live fahren.
const layData = () => ({ lay: 1, pz: prizes.map(p => p.slice()), g: gold, p: ph, run: armed ? 1 : 0 });
function setLay(q) { stale = false; prizes = q.pz.map(p => p.slice()); gold = q.g; if (q.p != null && Math.abs(q.p - ph) > 0.35) ph = q.p; watchT = q.run ? 2.5 : 0; }
function cleanLay(d) {
  if (!d || !Array.isArray(d.pz) || d.pz.length < 1 || d.pz.length > 5) return null;
  return { pz: d.pz.map(p => [clamp(+p[0] || 50, XA, XB), p[1] ? 1 : 0]), g: !!d.g, p: isFinite(+d.p) ? +d.p : null, run: !!d.run };
}
// Ergebnis eines Griffs an der Stelle x: welcher Preis, und hält er (2), rutscht er ab (1) oder greift der Greifer ins Leere (0)
function judge(x) {
  let k = -1, d = 1e9; prizes.forEach((p, i) => { const e = Math.abs(p[0] - x); if (e < d) { d = e; k = i; } });
  if (k < 0) return { k: -1, q: 0 };
  const star = prizes[k][1] === 1;
  return { k, q: d <= (star ? GS : GB) ? 2 : d <= (star ? TS : TB) ? 1 : 0 };
}
function drop(x, g, own, quiet) { stale = true; const j = judge(x); claw = { x, g: !!g, own, quiet, st: 'down', t: 0, k: j.k, q: j.q, lift: 0, fall: 0, ok: false }; if (!quiet) sfx.thunk(); }
function land(c, o) {
  const star = c.q === 2 && prizes[c.k][1] === 1, ball = c.q === 2 && !star, pts = (star ? 3 : ball ? 1 : 0) * (c.g ? 2 : 1), mult = star ? 2 : ball ? 1 : 0;
  c.ok = star;
  if (star) {
    burst(c.x, YR + REST + 10, 26, c.g ? ['#f9f871', '#ffffff', '#ff2e88'] : ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'], { up: 30, v1: 60 });
    if (!c.quiet) { sfx.gold(); fx.hype = 1; fx.shake = 2; if (c.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } }
  } else if (!c.quiet && ball) sfx.score();
  if (!c.quiet) pop(star ? 'STERN ' + (c.own ? (o.coins ? '×2' : '+' + pts) : '') : ball ? 'KUGEL ' + (c.own ? (o.coins ? '×1' : '+' + pts) : '') : c.q === 1 ? 'Abgerutscht' : 'Daneben', 50, star ? 60 : 92, star ? '#f9f871' : ball ? '#2de2e6' : '#f4f1ff', star ? 6.5 : 5, 1.2);
  if (star || ball) emit(c.own ? 'score' : 'rscore', { pts, ok: star, mult });
}
// Tiefe, bis zu der sich der Greifer senkt: Die Nabe steht dann knapp über dem Preis, die Finger umfassen ihn
const depth = c => YF - (c.q && c.k >= 0 ? 2 * (prizes[c.k][1] ? RS : RB) + 3 : 9) - YR;

export const claw_ = {
  id: 'claw', name: 'Greifautomat', tap: true,
  rules: 'Stern 3 Punkte, Kugel 1.',
  goal: 'Tipp, wenn der Greifer genau über einem Preis steht.',
  coinGoal: 'Ein Tipp stoppt den Greifer. Der kleine Stern verdoppelt deinen Einsatz, eine Kugel gibt ihn zurück. Nur mittig gegriffen hält der Preis.',
  odds: 'Stern ×2 · Kugel ×1',
  init(e) { emit = e; },
  backdrop() {},
  seed(n) { rnd = n == null ? Math.random : seeded(n); fixed = n != null; if (!claw && !armed) layout(); },
  reset() { watchT = 0; nextLay = null; claw = null; replayQ = []; labelT = 0; armed = false; layout(); },
  setLevel(l) { lvl = Math.max(1, l || 1); },
  // Wurf eines Bots: fresh stellt neu auf, falls die letzte Aufstellung schon bespielt ist
  fresh() { if (stale) layout(); },
  resetPhase() { nextLay = null; watchT = 0; },
  lay() { return layData(); },
  arm(g) { armed = true; gold = !!g; emit('layout', layData()); },
  disarm() { armed = false; },
  armed: () => armed,
  busy: () => !!claw,
  pos: () => xNow(), // für Tests: wo der Greifer gerade steht
  // Tippen genügt: Es zählt der Moment, in dem der Finger aufsetzt
  down() { if (!armed || claw) return; const x = xNow(); hinted = true; armed = false; drop(x, gold, true, false); buzz(20); emit('launch', Object.assign(layData(), { lay: 0, x })); },
  move() {}, up() {}, cancel() {},
  queueReplay(d) {
    const q = cleanLay(d); if (!q) return;
    if (d.lay) { if (armed) return; if (claw) nextLay = q; else setLay(q); return; }
    if (replayQ.length >= 6 || !isFinite(d.x)) return;
    replayQ.push({ n: String(d.n || '').slice(0, 14), q, x: clamp(+d.x, XA, XB) });
  },
  auto(e = 1) { const s = prizes.find(p => p[1] === 1), b = prizes.filter(p => !p[1]), star = s && (!b.length || Math.random() < 0.6), p = star ? s : b[Math.floor(Math.random() * b.length)]; return Object.assign(layData(), { lay: 0, g: false, x: clamp((p ? p[0] : 50) + (Math.random() + Math.random() - 1) * (star ? 3 : 4.4) * e, XA, XB) }); },
  clearReplays() { replayQ.length = 0; },
  step(o) {
    ph += DT; labelT = Math.max(0, labelT - DT); watchT = Math.max(0, watchT - DT);
    if (!claw && replayQ.length && o.replays) { const r = replayQ.shift(); setLay(r.q); drop(r.x, r.q.g, false, false); label = r.n; labelT = 2.4; }
    if (o.demo && !claw) { demoT -= DT; if (demoT <= 0) { demoT = 1.4; layout(); const p = prizes[Math.floor(Math.random() * prizes.length)]; drop(clamp(p[0] + (Math.random() * 2 - 1) * 6, XA, XB), false, false, true); } }
    const c = claw; if (!c) return;
    c.t += DT;
    if (c.st === 'down') { if (c.t >= 0.65) { c.st = 'grip'; c.t = 0; if (!c.quiet) sfx.beep(); } }
    else if (c.st === 'grip') { if (c.t >= 0.28) { c.st = 'up'; c.t = 0; } }
    else if (c.st === 'up') {
      const e = clamp(c.t / 0.8, 0, 1);
      // Streifgriff: Der Preis kommt ein Stück mit und fällt dann zurück
      if (c.q === 1 && c.fall === 0) { c.lift = e; if (e >= 0.32) { c.fall = 0.001; if (!c.quiet) { sfx.wrong(); if (c.own) buzz(40); } } }
      if (c.fall > 0) c.fall = Math.min(1, c.fall + DT * 3.2);
      if (c.q === 2) c.lift = e;
      if (e >= 1) { c.st = 'show'; c.t = 0; land(c, o); }
    }
    else if (c.t >= (c.q === 2 ? 0.85 : 0.45)) {
      restX = c.x; claw = null; if (fixed && c.q === 2) prizes = prizes.filter((_, i) => i !== c.k);
      if (nextLay && !armed) { setLay(nextLay); nextLay = null; }
      if (c.own) { if (!fixed) layout(); emit('end', { ok: !!c.ok }); } else emit('rend', { ok: !!c.ok });
    }
  },
  draw(o) {
    const R_ = (x, y, w, h, col) => { cx.fillStyle = col; cx.fillRect(x, y, w, h); };
    const c = claw, run = (armed || watchT > 0) && !c, au = c ? c.g : run && gold, fc = au ? '#f9f871' : '#ff2e88';
    // Kasten: dunkles Glas, Rahmen, Schiene, Boden mit Ausgabeschacht
    R_(L, YR - 9, R - L, YF - YR + 17, '#05040d');
    cx.strokeStyle = fc; cx.lineWidth = 1.2; cx.strokeRect(L, YR - 9, R - L, YF - YR + 17);
    R_(L + 2, YR - 2, R - L - 4, 1.6, '#4b4780'); R_(L + 0.6, YF, R - L - 1.2, 7.4, '#1b1838'); R_(L + 0.6, YF, R - L - 1.2, 0.9, '#2de2e6');
    // Greifer: wo steht er, wie tief hängt er, wie weit ist er offen
    let x = restX, len = REST, open = 1;
    if (run) x = xNow();
    else if (c) {
      x = c.x; const D = depth(c);
      if (c.st === 'down') len = REST + (D - REST) * (1 - Math.pow(1 - clamp(c.t / 0.65, 0, 1), 2));
      else if (c.st === 'grip') { len = D; open = 1 - clamp(c.t / 0.28, 0, 1); }
      else if (c.st === 'up') { len = D - (D - REST) * clamp(c.t / 0.8, 0, 1); open = 0; }
      else { len = REST; open = 0; }
    }
    if (!c) restX = x;
    const hy = YR + len;
    // Preise: gehaltene und abrutschende folgen dem Greifer
    prizes.forEach((p, i) => {
      const star = p[1] === 1, r = star ? RS : RB; let px = p[0], py = YF - r;
      if (c && c.k === i && c.q && (c.st === 'up' || c.st === 'show')) {
        const D = depth(c), top = YR + D + r + 3;
        if (c.q === 2) { px += (c.x - p[0]) * Math.min(1, c.lift * 4); py = top - (D - REST) * c.lift; }
        else { const up = top - (D - REST) * c.lift; py = c.fall > 0 ? up + (YF - r - up) * c.fall * c.fall : up; px += (p[0] - c.x) * 0.5 * c.fall; }
      }
      if (star) {
        pdisc(px, py, r, '#f9f871'); pdisc(px - r * 0.3, py - r * 0.3, r * 0.28, '#ffffff');
        cx.fillStyle = '#0d0b1e'; cx.beginPath();
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.3 : r * 0.68; cx[k ? 'lineTo' : 'moveTo'](px + Math.cos(a) * q, py + Math.sin(a) * q); }
        cx.closePath(); cx.fill();
      } else { pdisc(px, py, r, '#ff2e88'); pdisc(px, py, r * 0.62, '#ff6aa8'); pdisc(px - r * 0.32, py - r * 0.34, r * 0.24, '#ffffff'); }
      // Wert steht am Preis: unter den liegenden, neben dem gehaltenen
      if (py > YF - r - 0.5) { cx.fillStyle = star ? '#f9f871' : '#ff8fb8'; cx.font = '400 2.6px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(o.coins ? (star ? '×2' : '×1') : (star ? '+3' : '+1'), px, YF + 4.2); }
    });
    // Lot: zeigt, wohin der Greifer fällt
    if (run) { cx.strokeStyle = 'rgba(244,241,255,.35)'; cx.lineWidth = 0.4; cx.setLineDash([1.4, 1.6]); cx.beginPath(); cx.moveTo(x, hy + 7); cx.lineTo(x, YF); cx.stroke(); cx.setLineDash([]); }
    // Laufkatze, Seil, Nabe und zwei Finger
    R_(x - 5, YR - 3.4, 10, 4.4, '#8f8ab8'); R_(x - 5, YR - 3.4, 10, 1.2, '#c9c5e8');
    cx.strokeStyle = '#c9c5e8'; cx.lineWidth = 0.7; cx.beginPath(); cx.moveTo(x, YR + 1); cx.lineTo(x, hy - 2); cx.stroke();
    pdisc(x, hy, 2.6, au ? '#f9f871' : '#2de2e6');
    const sp = 3.4 + 4.6 * open;
    cx.strokeStyle = au ? '#f9f871' : '#2de2e6'; cx.lineWidth = 1.3; cx.lineCap = 'round'; cx.lineJoin = 'round';
    [-1, 1].forEach(s => { cx.beginPath(); cx.moveTo(x + s * 1.4, hy + 1); cx.lineTo(x + s * (sp + 1.6), hy + 4.6); cx.lineTo(x + s * sp * 0.72, hy + 10.5); cx.stroke(); });
    cx.lineCap = 'butt';
    // Legende unter dem Kasten: was Stern und Kugel wert sind
    cx.font = '400 3px ' + DISP; cx.textBaseline = 'middle'; cx.textAlign = 'left';
    pdisc(17, 146.5, 2.4, '#f9f871'); cx.fillStyle = '#f9f871'; cx.fillText(o.coins ? 'STERN ×2' : 'STERN +3', 21.5, 146.8);
    pdisc(57, 146.5, 2.4, '#ff2e88'); cx.fillStyle = '#ff8fb8'; cx.fillText(o.coins ? 'KUGEL ×1' : 'KUGEL +1', 61.5, 146.8);
    if (run && armed && !hinted) { const a = 0.6 + 0.4 * Math.sin(performance.now() / 250); cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.font = '400 3.2px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('TIPP, WENN DER GREIFER', 50, 153); cx.fillText('ÜBER EINEM PREIS STEHT', 50, 157.5); cx.globalAlpha = 1; }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#ff7a1a'; cx.fillRect(8 + i * 7, 157, 5, 2); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; const tw = cx.measureText(label + ' greift zu').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - tw / 2, 5, tw, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' greift zu', 50, 10.8); }
  }
};
