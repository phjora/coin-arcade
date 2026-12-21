// Bühne: Leinwand, fester virtueller Platz 100 x 160, gemeinsame Kulisse und Effekte für alle Minispiele.
import { $, clamp } from './util.js?v=261221-1545';
import { NAME } from './config.js?v=261221-1545';

export const VW = 100, VH = 160, DT = 1 / 120;
export const DISP = '"Press Start 2P","Courier New",monospace';
export const cv = $('court'), cx = cv.getContext('2d');
export const view = { sc: 1, ox: 0, oy: 0, cw: 0, ch: 0, dpr: 1, X0: 0, X1: VW, Y0: 0, Y1: VH };
// shake: Wackeln, flash: Aufblitzen, hype: Publikum, slow: Zeitlupe in Sekunden
export const fx = { shake: 0, flash: 0, flashC: '#f4f1ff', hype: 0, slow: 0, pops: [], parts: [], hole: null };

let bg = null, extra = null, crowd = [];
export function setBackdrop(fn) { extra = fn; fx.hole = null; paintBg(); }
export function paintBg() {
  if (!cv.width || !cv.height) return;
  const { sc, ox, oy, dpr } = view;
  bg = document.createElement('canvas'); bg.width = cv.width; bg.height = cv.height;
  const g = bg.getContext('2d');
  g.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
  const X0 = -ox / sc - 2, X1 = VW + ox / sc + 2, Y0 = -oy / sc - 2, Y1 = VH + oy / sc + 2, W = X1 - X0;
  Object.assign(view, { X0, X1, Y0, Y1 });
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  g.fillStyle = '#0d0b1e'; g.fillRect(X0, Y0, W, 112 - Y0);
  for (let i = 0; i < 46; i++) { const x = X0 + rnd() * W, y = Y0 + rnd() * (66 - Y0), c = rnd(); g.fillStyle = c < 0.2 ? '#2de2e6' : c < 0.35 ? '#ff2e88' : 'rgba(244,241,255,.55)'; g.fillRect(x, y, 0.6, 0.6); }
  // Leuchtband
  g.fillStyle = '#05040d'; g.fillRect(X0, 70, W, 9); g.fillStyle = '#ff2e88'; g.fillRect(X0, 70, W, 0.6); g.fillRect(X0, 78.4, W, 0.6);
  g.fillStyle = '#f9f871'; g.font = '400 3.4px ' + DISP; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let x = -50; x < 160; x += 50) g.fillText(NAME.toUpperCase(), x + 25, 74.8);
  g.fillStyle = '#2de2e6'; for (let x = -50; x < 160; x += 50) g.fillRect(x - 0.8, 74, 1.6, 1.6);
  // Boden: Neongitter in Perspektive
  g.fillStyle = '#140f2e'; g.fillRect(X0, 112, W, Y1 - 112);
  g.strokeStyle = 'rgba(255,46,136,.6)'; g.lineWidth = 0.35; g.beginPath();
  for (let k = -14; k <= 14; k++) { g.moveTo(50 + k * 2.2, 112); g.lineTo(50 + k * 22, Y1); }
  for (let i = 1; i <= 9; i++) { const y = 112 + (Y1 - 112) * Math.pow(i / 9, 1.9); g.moveTo(X0, y); g.lineTo(X1, y); }
  g.stroke();
  g.strokeStyle = '#2de2e6'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(X0, 112); g.lineTo(X1, 112); g.stroke();
  // Pegelbalken als Publikum: werden pro Bild gezeichnet, damit sie mitgehen
  crowd = []; for (let x = X0; x < X1; x += 3) crowd.push({ x, h: 3 + rnd() * 17, c: rnd() < 0.5, f: 1.5 + rnd() * 3, o: rnd() * 6 });
  if (extra) extra(g, { X0, X1, Y0, Y1, W });
}
export function resize() {
  view.dpr = Math.min(2, window.devicePixelRatio || 1); view.cw = cv.clientWidth; view.ch = cv.clientHeight;
  cv.width = Math.round(view.cw * view.dpr); cv.height = Math.round(view.ch * view.dpr);
  view.sc = Math.min(view.cw / VW, view.ch / VH) || 1; view.ox = (view.cw - VW * view.sc) / 2; view.oy = (view.ch - VH * view.sc) / 2;
  paintBg();
}
addEventListener('resize', resize);
// Manche Handys melden eine Größenänderung nicht (z. B. beim Öffnen aus einer anderen App). Deshalb bei jedem Bild prüfen.
export function fit() { if (cv.clientWidth !== view.cw || cv.clientHeight !== view.ch || Math.min(2, window.devicePixelRatio || 1) !== view.dpr) resize(); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(paintBg);

// Pixelscheibe: Kreis aus Zeilen der Höhe u, damit runde Dinge eckig wie Pixelgrafik aussehen
export function pdisc(x, y, r, c, u) {
  u = u || r / 14; cx.fillStyle = c; const n = Math.max(1, Math.round(r / u));
  for (let j = -n; j < n; j++) { const yy = (j + 0.5) * u, w = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)) / u) * u; if (w > 0) cx.fillRect(x - w, y + j * u, 2 * w, u + 0.04); }
}
// Pixelellipse in drei Stufen (für Schatten), nimmt die gesetzte Füllfarbe
export function pell(x, y, rx, ry, g) { g = g || cx; const h = ry * 2 / 3; g.fillRect(x - rx * 0.62, y - ry, rx * 1.24, h); g.fillRect(x - rx, y - ry + h, rx * 2, h); g.fillRect(x - rx * 0.62, y - ry + 2 * h, rx * 1.24, h); }
// Halber Pixelbogen aus Kästchen: sign -1 = obere, 1 = untere Hälfte einer Ellipse. u = Strichstärke, gestuft wird halb so fein
export function parc(x, y, rx, ry, c, u, sign, g) {
  g = g || cx; g.fillStyle = c; const s = u / 4, n = Math.max(2, Math.round(rx / s)), w = rx / n;
  for (let i = -n; i < n; i++) { const xm = (i + 0.5) / n, q = Math.round(ry * Math.sqrt(1 - xm * xm) / s) * s * sign; g.fillRect(x + i * w, y + q - u / 2, w + 0.04, u); }
}
// Ring aus einzelnen Kästchen (Goldmarkierung, Zielkreis)
export function pdots(x, y, rx, c, n, ry) { cx.fillStyle = c; n = n || 12; ry = ry == null ? rx : ry; for (let i = 0; i < n; i++) { const a = i * Math.PI * 2 / n; cx.fillRect(x + Math.cos(a) * rx - 0.5, y + Math.sin(a) * ry - 0.5, 1, 1); } }

// Zeiger -> virtuelle Koordinaten
export function toV(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - view.ox) / view.sc, y: (e.clientY - r.top - view.oy) / view.sc, t: e.timeStamp }; }

export function pop(s, x, y, c, z, l) { l = l || 1.3; fx.pops.push({ s, x, y, c, z, l, l0: l }); }
export function burst(x, y, n, colors, o) {
  o = o || {};
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (o.v0 || 20) + Math.random() * (o.v1 || 60);
    fx.parts.push({ x: x + (Math.random() - 0.5) * (o.w || 0), y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 50), l: 0.7 + Math.random() * 0.6, c: colors[i % colors.length], s: 0.8 + Math.random() * 1.3, g: o.g == null ? 160 : o.g });
  }
}
export function confettiRain(n) {
  const C = ['#ff2e88', '#2de2e6', '#f9f871', '#f4f1ff'];
  for (let i = 0; i < (n || 110); i++) fx.parts.push({ x: view.X0 + Math.random() * (view.X1 - view.X0), y: view.Y0 - Math.random() * 60, vx: (Math.random() - 0.5) * 24, vy: 30 + Math.random() * 40, l: 2.6 + Math.random() * 1.6, c: C[i % 4], s: 1 + Math.random() * 1.6, g: 18 });
}
export function stepFx() {
  fx.shake = Math.max(0, fx.shake - DT * 7); fx.flash = Math.max(0, fx.flash - DT * 4); fx.hype = Math.max(0, fx.hype - DT * 0.7);
  for (const p of fx.pops) { p.l -= DT; p.y -= DT * 13; }
  for (const p of fx.parts) { p.l -= DT; p.vy += p.g * DT; p.x += p.vx * DT; p.y += p.vy * DT; }
  if (fx.pops.length) fx.pops = fx.pops.filter(p => p.l > 0);
  if (fx.parts.length) fx.parts = fx.parts.filter(p => p.l > 0);
}
export function begin() {
  const { dpr, cw, ch, sc, ox, oy } = view, t = performance.now() / 1000;
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (bg) cx.drawImage(bg, 0, 0, cw, ch); else { cx.fillStyle = '#0d0b1e'; cx.fillRect(0, 0, cw, ch); }
  cx.save(); cx.translate(ox + (Math.random() - 0.5) * fx.shake * sc, oy + (Math.random() - 0.5) * fx.shake * sc); cx.scale(sc, sc);
  for (const b of crowd) {
    if (fx.hole && b.x + 2.2 > fx.hole[0] && b.x < fx.hole[1]) continue;
    const hh = b.h * (1 + fx.hype * 0.7) + 0.7 * Math.sin(t * b.f + b.o) + fx.hype * 5 * (0.5 + 0.5 * Math.sin(t * b.f * 5 + b.o));
    cx.fillStyle = b.c ? 'rgba(255,46,136,' + (0.3 + fx.hype * 0.25) + ')' : 'rgba(45,226,230,' + (0.26 + fx.hype * 0.25) + ')';
    cx.fillRect(b.x, 111.5 - hh, 2.2, hh);
  }
}
export function end() {
  // Funken, Konfetti, Texte
  for (const p of fx.parts) { cx.globalAlpha = clamp(p.l * 1.6, 0, 1); cx.fillStyle = p.c; cx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s * 1.5); }
  cx.globalAlpha = 1; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
  for (const p of fx.pops) {
    const k = Math.min(1, (p.l0 - p.l) * 6);
    cx.globalAlpha = clamp(p.l * 2, 0, 1); cx.font = '400 ' + (p.z * (0.6 + 0.4 * k)) + 'px ' + DISP;
    cx.fillStyle = '#ff2e88'; cx.fillText(p.s, p.x + 0.6, p.y + 0.6); cx.fillStyle = p.c; cx.fillText(p.s, p.x, p.y);
  }
  cx.globalAlpha = 1; cx.restore();
  if (fx.flash > 0) { cx.globalAlpha = fx.flash * 0.28; cx.fillStyle = fx.flashC; cx.fillRect(0, 0, view.cw, view.ch); cx.globalAlpha = 1; }
}
// Wischhinweis über dem Wurfobjekt
export function drawHint(y, noText) {
  const a = 0.6 + 0.4 * Math.sin(performance.now() / 250), yy = y - 19 - (performance.now() / 40 % 8);
  cx.globalAlpha = a; cx.fillStyle = '#2de2e6'; cx.fillRect(49.2, yy, 1.6, 9); cx.fillRect(47.6, yy + 1.6, 4.8, 1.6); cx.fillRect(46, yy + 3.2, 8, 1.6); cx.globalAlpha = 1;
  if (noText) return;
  cx.fillStyle = '#2de2e6'; cx.font = '400 3.4px ' + DISP; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText('NACH OBEN WISCHEN', 50, y - 33);
}
