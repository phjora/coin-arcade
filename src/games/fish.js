// Angeln: ein Reaktionsspiel. Der Schwimmer zuckt ein paar Mal zur Täuschung, dann taucht er ganz ab: Jetzt tippen.
// Wer schnell ist, zieht einen dicken Fisch heraus, wer langsamer ist, einen kleinen. Zu früh oder zu spät ist der Fisch weg.
import { clamp } from '../util.js?v=261230-1651';
import { sfx, buzz } from '../audio.js?v=261230-1651';
import { cx, pdisc, pell, parc, fx, pop, burst, DT, DISP } from '../stage.js?v=261230-1651';

const FX = 44, WY = 84, TIPX = 74, TIPY = 40; // Schwimmer, Wasserlinie an seiner Stelle, Spitze der Rute
let emit = () => {};
let lvl = 1, armed = false, gold = false, hinted = false, wt = 0, plan = null, biteAt = 0, bit = false, plop = 0;
let pull = null, demoT = 0, replayQ = [], label = '', labelT = 0, rings = [];

// Zeit in Millisekunden nach dem Abtauchen: bis hier dicker Fisch, bis hier kleiner. Mit jeder Stufe etwas knapper.
const FAST = () => Math.max(340, 440 - 20 * (lvl - 1)), SLOW = () => FAST() + 260;
// Ablauf: ein bis drei Täuschungen (d = Tiefe, 1 wäre ganz unter Wasser), dann der Biss
function cast() {
  const n = Math.min(3, Math.floor(Math.random() * 2.2 + (lvl - 1) * 0.35)), f = []; let t = 0.8 + Math.random() * 0.7;
  for (let i = 0; i < n; i++) { f.push({ t, d: 0.3 + Math.random() * 0.22 }); t += 0.55 + Math.random() * 0.6; }
  plan = { f, bite: Math.max(1.5, t + Math.random() * 1.1) }; wt = 0; bit = false; rings = [];
}
const ring = (x, big) => { rings.push({ x, r: 2, l: 1, v: big ? 20 : 11 }); if (rings.length > 8) rings.shift(); };
// q: 2 = dicker Fisch, 1 = kleiner Fisch, 0 = zu spät, -1 = zu früh
const grade = (r, a, b) => r < 0 ? -1 : r <= a ? 2 : r <= b ? 1 : 0;
function reel(d, own, quiet) {
  const q = grade(d.r, d.a, d.b), kg = q === 2 ? 6 + clamp((d.a - d.r) / d.a, 0, 1) * 18 : q === 1 ? 0.4 + clamp((d.b - d.r) / (d.b - d.a), 0, 1) * 1.6 : 0;
  pull = { q, kg, r: d.r, g: !!d.g, own, quiet, t: 0, st: 'up', told: false };
  if (!quiet) { sfx.throw(); if (q > 0) sfx.swish(); }
  burst(FX, WY, q === 2 ? 26 : 12, ['#2de2e6', '#aef6f8', '#f4f1ff'], { up: 60, v1: 45 }); ring(FX, true); ring(FX + 1, false);
}
function tell(p, o) {
  const pts = (p.q === 2 ? 3 : p.q === 1 ? 1 : 0) * (p.g ? 2 : 1), mult = p.q === 2 ? 2 : p.q === 1 ? 1 : 0, ok = p.q === 2; p.told = true;
  const secs = (Math.round(p.r / 10) / 100).toFixed(2).replace('.', ',') + ' s';
  if (!p.quiet) {
    if (ok) { sfx.gold(); fx.hype = 1; fx.shake = 1.8; if (p.own) { buzz([30, 40, 60]); fx.slow = 0.2; fx.flash = 1; fx.flashC = '#f9f871'; } } else if (mult) { sfx.score(); if (p.own) buzz(30); } else { sfx.wrong(); if (p.own) buzz(40); }
    const m = p.own && mult ? (o.coins ? ' ×' + mult : ' +' + pts) : '';
    pop(ok ? 'DICKER FISCH' + m : mult ? 'KLEINER FISCH' + m : p.q < 0 ? 'ZU FRÜH' : 'ZU SPÄT', 50, 116, ok ? '#f9f871' : mult ? '#2de2e6' : '#f4f1ff', ok ? 5 : 4.8, 1.5);
    pop(p.q > 0 ? secs : p.q < 0 ? 'Er hatte nur gezuckt' : 'Der Fisch ist weg', 50, 125, '#f4f1ff', 3, 1.5);
  }
  if (mult) emit(p.own ? 'score' : 'rscore', { pts, ok, mult });
}
function drawFish(x, y, s, col, belly, a) {
  cx.save(); cx.translate(x, y); cx.rotate(a); cx.scale(s, s); const D = '#0d0b1e';
  // Maul zeigt nach oben (hängt an der Schnur), Schwanz nach unten
  const body = k => { cx.beginPath(); cx.ellipse(0, 9, 5.6 + k, 9.4 + k, 0, 0, Math.PI * 2); cx.fill(); }, tail = k => { cx.beginPath(); cx.moveTo(0, 16 - k); cx.lineTo(-6.4 - k, 26 + k); cx.lineTo(0, 23 + k); cx.lineTo(6.4 + k, 26 + k); cx.closePath(); cx.fill(); };
  cx.fillStyle = D; tail(0.9); body(0.8); cx.fillStyle = col; tail(0); body(0);
  cx.fillStyle = belly; cx.beginPath(); cx.ellipse(2.4, 10, 2.4, 7, 0, 0, Math.PI * 2); cx.fill();
  cx.fillStyle = col; cx.beginPath(); cx.moveTo(-5, 7); cx.lineTo(-9, 11); cx.lineTo(-5, 13); cx.closePath(); cx.fill();
  cx.strokeStyle = 'rgba(13,11,30,.35)'; cx.lineWidth = 0.6; for (const q of [9, 12, 15]) { cx.beginPath(); cx.arc(0, q - 2, 3.6, 0.5, 2.6); cx.stroke(); }
  pdisc(-1.6, 3.6, 1.7, '#ffffff'); pdisc(-1.6, 3.3, 0.9, D);
  cx.restore();
}
const gauss = () => Math.random() + Math.random() + Math.random() + Math.random() - 2;
// Wie tief ist der Schwimmer gerade? 0 = schwimmt oben, 1 = ganz weg
function depth() {
  if (pull) return pull.st === 'up' ? 1 : 0;
  if (!plan || !armed) return 0; if (bit) return clamp((performance.now() - biteAt) / 70, 0, 1);
  let d = 0; for (const f of plan.f) { const q = wt - f.t; if (q > 0 && q < 0.26) d = Math.max(d, f.d * Math.sin(q / 0.26 * Math.PI)); } return d;
}

export const fish = {
  id: 'fish', name: 'Angeln', tap: true,
  rules: 'Schnell getippt 3 Punkte, etwas langsamer 1.',
  goal: 'Warte, bis der Schwimmer ganz abtaucht. Dann sofort tippen.',
  coinGoal: 'Taucht der Schwimmer ganz ab, tipp sofort! Schnell verdoppelt den Einsatz, etwas langsamer bringt ihn zurück. Zu früh getippt: weg. Er zuckt vorher zur Täuschung.',
  odds: 'Schnell ×2 · Langsamer ×1',
  init(e) { emit = e; },
  backdrop(g, B) {
    fx.hole = [-999, 999]; // keine Equalizer-Balken im See
    // See bei Nacht: Mond, Berge, Wasser mit Lichtstreifen, Steg
    g.fillStyle = '#f9f871'; g.beginPath(); g.arc(20, 30, 8, 0, 7); g.fill(); g.fillStyle = '#0d0b1e'; g.beginPath(); g.arc(23.5, 27.6, 7, 0, 7); g.fill();
    g.fillStyle = '#1b1838'; g.beginPath(); g.moveTo(B.X0, 70); g.lineTo(B.X0, 58); g.lineTo(12, 46); g.lineTo(30, 60); g.lineTo(52, 42); g.lineTo(74, 60); g.lineTo(92, 50); g.lineTo(B.X1, 62); g.lineTo(B.X1, 70); g.fill();
    g.fillStyle = '#0c2f4a'; g.fillRect(B.X0, 70, B.W, B.Y1 - 70); g.fillStyle = '#0f3f63'; g.fillRect(B.X0, 70, B.W, 13); g.fillStyle = '#2de2e6'; g.fillRect(B.X0, 69.6, B.W, 0.8);
    g.fillStyle = 'rgba(249,248,113,.35)'; for (let i = 0; i < 6; i++) g.fillRect(20 - 7 + i, 73 + i * 4, 14 - i * 2, 0.9);
    g.fillStyle = 'rgba(45,226,230,.22)'; for (let i = 0; i < 22; i++) g.fillRect(B.X0 + (i * 37) % B.W, 74 + (i * 23) % 62, 7 + (i % 3) * 3, 0.6);
    g.fillStyle = '#5b3a1c'; g.fillRect(B.X0, 142, B.W, B.Y1 - 142); g.fillStyle = '#7a4a22'; for (let y = 142; y < B.Y1; y += 6) g.fillRect(B.X0, y, B.W, 5);
  },
  reset() { armed = false; pull = null; plan = null; replayQ = []; labelT = 0; rings = []; bit = false; },
  setLevel(l) { if (l > 0) lvl = l; },
  resetPhase() {},
  arm(g) { armed = true; gold = !!g; cast(); },
  disarm() { armed = false; plan = null; bit = false; },
  armed: () => armed,
  busy: () => !!pull,
  // Es zählt der Moment, in dem der Finger aufsetzt
  down(p) {
    if (!armed || pull || !plan || wt < 0.35) return; // direkt nach dem Auswerfen noch nicht: der Finger war vielleicht noch in Bewegung
    const now = p && isFinite(p.t) && Math.abs(p.t - performance.now()) < 500 ? p.t : performance.now();
    this.go(bit ? Math.max(0, now - biteAt) : -1);
  },
  move() {}, up() {}, cancel() {},
  go(r) { const d = { r: Math.round(r), a: FAST(), b: SLOW(), g: gold }; hinted = true; armed = false; plan = null; bit = false; emit('launch', d); reel(d, true, false); },
  queueReplay(d) { if (d && isFinite(d.r) && replayQ.length < 6) replayQ.push({ n: String(d.n || '').slice(0, 14), r: clamp(+d.r, -1, 5000), a: clamp(+d.a || 440, 200, 600), b: clamp(+d.b || 700, 300, 900), g: !!d.g }); },
  clearReplays() { replayQ.length = 0; },
  auto(e = 1) { return { r: Math.random() < 0.1 * e ? -1 : Math.round(Math.max(210, FAST() + 40 + gauss() * 190 * e)), a: FAST(), b: SLOW(), g: false }; },
  step(o) {
    labelT = Math.max(0, labelT - DT); plop = Math.max(0, plop - DT * 2);
    for (const r of rings) { r.l -= DT * 1.1; r.r += r.v * DT; } if (rings.length) rings = rings.filter(r => r.l > 0);
    if (!pull && !armed && replayQ.length && o.replays) { const q = replayQ.shift(); reel(q, false, false); label = q.n; labelT = 2.2; }
    if (o.demo && !pull) { demoT -= DT; if (demoT <= 0) { demoT = 1.6; reel({ r: 200 + Math.random() * 450, a: 440, b: 700, g: Math.random() < 0.2 }, false, true); } }
    if (armed && plan) {
      const p0 = wt; wt += DT;
      for (const f of plan.f) if (p0 < f.t && wt >= f.t) { ring(FX, false); if (!o.quiet) sfx.tick(); }
      if (!bit && wt >= plan.bite) { bit = true; biteAt = performance.now(); plop = 1; ring(FX, true); burst(FX, WY, 10, ['#2de2e6', '#f4f1ff'], { up: 40, v1: 25 }); sfx.thunk(); buzz(30); }
      if (bit && performance.now() - biteAt > SLOW() + 250) this.go(performance.now() - biteAt);
    }
    const p = pull; if (!p) return;
    p.t += DT;
    if (p.st === 'up' && p.t >= 0.45) { p.st = 'show'; p.t = 0; tell(p, o); }
    else if (p.st === 'show' && p.t >= 1.15) { pull = null; if (!p.quiet || p.own) emit(p.own ? 'end' : 'rend', { ok: p.q === 2 }); }
  },
  draw(o) {
    const t = performance.now() / 1000, d = depth(), p = pull;
    for (const r of rings) { cx.globalAlpha = clamp(r.l, 0, 1); cx.strokeStyle = '#aef6f8'; cx.lineWidth = 0.6; cx.beginPath(); cx.ellipse(r.x, WY + 1, r.r, r.r * 0.3, 0, 0, 7); cx.stroke(); } cx.globalAlpha = 1;
    // Rute: biegt sich beim Biss und beim Herausziehen
    const bend = p ? (p.st === 'up' ? 9 * Math.sin(clamp(p.t / 0.45, 0, 1) * Math.PI) : p.q === 2 ? 4 : 1) : bit ? 5 : d * 2.5, tx = TIPX - bend * 0.7, ty = TIPY + bend + Math.sin(t * 1.6) * 0.4;
    for (const [c, w] of [['#0d0b1e', 3], ['#a8713a', 1.8]]) { cx.strokeStyle = c; cx.lineWidth = w; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(97, 146); cx.quadraticCurveTo(90, 74 - bend, tx, ty); cx.stroke(); } cx.lineCap = 'butt';
    pdisc(92, 128, 4, '#0d0b1e'); pdisc(92, 128, 3.2, '#ff2e88'); pdisc(92, 128, 1.2, '#f4f1ff');
    // Schnur mit Schwimmer oder Fang
    let ex = FX, ey = WY + Math.sin(t * 2.2) * 0.7 - 8 + d * 13;
    if (p) { const k = p.st === 'up' ? 1 - Math.pow(1 - clamp(p.t / 0.45, 0, 1), 2) : 1; ex = FX + (50 - FX) * k; ey = WY + (58 - WY) * k + (p.st === 'show' ? Math.sin(p.t * 9) * 1.2 * (1 - p.t / 1.15) : 0); }
    cx.strokeStyle = 'rgba(244,241,255,.8)'; cx.lineWidth = 0.4; cx.beginPath(); cx.moveTo(tx, ty); cx.quadraticCurveTo((tx + ex) / 2 + 4, (ty + ey) / 2 + (p ? 0 : 12 - 10 * d), ex, ey); cx.stroke();
    if (p && p.q > 0) {
      const s = p.q === 2 ? 1.15 + p.kg / 40 : 0.6, a = p.st === 'up' ? -0.5 * (1 - p.t / 0.45) : Math.sin(p.t * 16) * 0.14 * (1 - p.t / 1.15);
      drawFish(ex, ey, s, p.g ? '#f9f871' : p.q === 2 ? '#ff7a1a' : '#2de2e6', p.q === 2 ? '#ffd9a8' : '#d8fbfc', a);
      if (p.st === 'show' && !p.quiet) { const w = p.kg.toFixed(1).replace('.', ',') + ' kg'; cx.font = '400 4px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const tw = cx.measureText(w).width + 5; cx.fillStyle = '#05040d'; cx.fillRect(ex - tw / 2, ey - 9, tw, 7); cx.fillStyle = '#f9f871'; cx.fillText(w, ex, ey - 5.2); }
    } else if (p) { // leerer Haken
      cx.strokeStyle = '#c9c5e8'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(ex, ey); cx.lineTo(ex, ey + 5); cx.stroke(); parc(ex - 2, ey + 5, 2, 2.6, '#c9c5e8', 1, 1);
    } else if (d < 0.98) { // Schwimmer: unterhalb der Wasserlinie abgeschnitten
      cx.save(); cx.beginPath(); cx.rect(FX - 12, 0, 24, WY + 1); cx.clip();
      const y = ey + 4, tl = Math.sin(t * 1.7) * 0.08; cx.translate(FX, y); cx.rotate(tl);
      cx.fillStyle = '#0d0b1e'; cx.fillRect(-0.9, -8, 1.8, 6); cx.fillStyle = '#f9f871'; cx.fillRect(-0.5, -7.6, 1, 6);
      pdisc(0, 1.6, 5.2, '#0d0b1e'); pdisc(0, 1.6, 4.5, '#f4f1ff'); cx.beginPath(); cx.arc(0, 1.6, 4.5, Math.PI, 0); cx.fillStyle = gold && armed ? '#f9f871' : '#ff2e88'; cx.fill(); pdisc(-1.6, -0.2, 1, '#ffffff');
      cx.restore(); cx.fillStyle = 'rgba(174,246,248,.55)'; pell(FX, WY + 1.2, 6.5, 1.1);
    }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    if (armed && bit) { const k = 1 + 0.12 * Math.sin(t * 40); cx.save(); cx.translate(FX, WY - 14); cx.scale(k, k); cx.font = '400 15px ' + DISP; cx.fillStyle = '#ff2e88'; cx.fillText('!', 0.8, 0.8); cx.fillStyle = '#f9f871'; cx.fillText('!', 0, 0); cx.restore(); }
    else if (armed) { cx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4); cx.fillStyle = '#2de2e6'; cx.font = '400 3.3px ' + DISP; cx.fillText(hinted ? 'WARTE …' : 'WARTE, BIS ER GANZ ABTAUCHT', 50, 112); if (!hinted) cx.fillText('DANN SOFORT TIPPEN', 50, 118); cx.globalAlpha = 1; }
    const left = o.reserve | 0;
    for (let i = 0; i < left; i++) { cx.save(); cx.translate(8 + i * 8, 154); pdisc(0, 0, 2.6, '#f4f1ff'); cx.beginPath(); cx.arc(0, 0, 2.6, Math.PI, 0); cx.fillStyle = o.reserveGold && i === left - 1 ? '#f9f871' : '#ff2e88'; cx.fill(); cx.restore(); }
    if (labelT > 0 && label) { cx.font = '700 5.2px Rubik,system-ui,sans-serif'; cx.textBaseline = 'alphabetic'; const w = cx.measureText(label + ' angelt').width + 6; cx.fillStyle = '#05040d'; cx.fillRect(50 - w / 2, 98.5, w, 8); cx.fillStyle = '#f4f1ff'; cx.fillText(label + ' angelt', 50, 104.3); }
  }
};
