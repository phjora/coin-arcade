// Ton wird im Browser erzeugt, es gibt keine Dateien.
import { store } from './util.js?v=261221-1647';

let AC = null, muted = store('co-mute') === '1', nbuf = null;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; store('co-mute', muted ? '1' : '0'); if (!muted) audio(); }
export function audio() {
  if (muted) return;
  try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { AC = null; }
}
function tone(f, d, type, vol, f2, at) {
  if (!AC || muted || AC.state !== 'running') return;
  try {
    const t = AC.currentTime + (at || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
function noise(d, vol, f1, f2) {
  if (!AC || muted || AC.state !== 'running') return;
  try {
    if (!nbuf) { nbuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const a = nbuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = AC.currentTime, s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
    s.buffer = nbuf; fl.type = 'bandpass'; fl.Q.value = 0.9;
    fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(fl); fl.connect(g); g.connect(AC.destination); s.start(t); s.stop(t + d);
  } catch (e) {}
}
export const sfx = {
  throw() { noise(0.2, 0.18, 500, 2200); },
  rim() { tone(540, 0.14, 'square', 0.07, 310); tone(1350, 0.09, 'triangle', 0.06); },
  floor() { tone(120, 0.16, 'sine', 0.3, 58); },
  board() { tone(210, 0.14, 'triangle', 0.3, 95); noise(0.08, 0.2, 900, 400); },
  swish() { noise(0.38, 0.3, 3400, 800); tone(784, 0.12, 'triangle', 0.1, 0, 0.05); tone(1175, 0.2, 'triangle', 0.1, 0, 0.15); },
  score() { noise(0.22, 0.16, 2200, 900); tone(660, 0.12, 'triangle', 0.1); tone(880, 0.16, 'triangle', 0.09, 0, 0.1); },
  gold() { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 0, i * 0.08)); },
  beep() { tone(440, 0.09, 'square', 0.05); },
  go() { tone(880, 0.3, 'square', 0.06); },
  thunk() { tone(180, 0.1, 'triangle', 0.3, 80); noise(0.05, 0.25, 1800, 600); },
  tick() { tone(1500, 0.03, 'square', 0.03); },
  pad(i) { tone([330, 415, 494, 659][i & 3], 0.2, 'square', 0.06); },
  slot() { noise(0.06, 0.22, 2600, 700); tone(300, 0.08, 'triangle', 0.2, 140); }, // Coin klackt in den Schlitz
  payout() { for (let i = 0; i < 5; i++) { tone(1319 - i * 110, 0.06, 'square', 0.05, 0, i * 0.07); } },
  coin() { tone(988, 0.07, 'square', 0.06); tone(1319, 0.3, 'square', 0.06, 0, 0.07); },
  right() { [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'square', 0.05, 0, i * 0.09)); },
  wrong() { tone(220, 0.25, 'sawtooth', 0.07, 110); tone(160, 0.35, 'sawtooth', 0.07, 80, 0.18); },
  jackpot() { for (let i = 0; i < 6; i++) { tone(988, 0.05, 'square', 0.05, 0, i * 0.09); tone(1319, 0.08, 'square', 0.05, 0, i * 0.09 + 0.04); } },
  combo(n) { const f = 520 * Math.pow(1.12, Math.min(n, 10)); tone(f, 0.1, 'square', 0.05); tone(f * 1.5, 0.18, 'square', 0.05, 0, 0.08); },
  win() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.5 : 0.14, 'square', 0.06, 0, i * 0.13)); }
};
// Haptik, unabhängig vom Ton. Android: Vibration. iPhones kennen die nicht; dort tickt nur ein echter Schalter
// (<input type=checkbox switch>), den der Finger wirklich antippt. Deshalb liegt auf iPhones über jedem Knopf ein unsichtbarer Schalter.
export const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /[?&]hx=1/.test(location.search);
export function hxSwitch() { const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.className = 'hx'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); return i; }
if (IOS) {
  const isHx = e => !!(e.target && e.target.classList && e.target.classList.contains('hx'));
  // Knöpfe mit eigenem Ziehen (Coins, Sortieren) bleiben ohne Schalter, sonst ginge das Ziehen kaputt
  const arm = () => document.querySelectorAll('button').forEach(el => { if (el.disabled || el.onpointerdown || el.classList.contains('coin') || el.querySelector(':scope > input.hx')) return; if (getComputedStyle(el).position === 'static') el.classList.add('hx-rel'); el.append(hxSwitch()); });
  // Der Schalter muss wirklich umschalten dürfen, sonst tickt er nicht
  document.addEventListener('click', e => { if (isHx(e)) e.preventDefault = () => {}; }, true);
  document.addEventListener('change', e => { if (isHx(e)) e.stopImmediatePropagation(); }, true);
  document.addEventListener('input', e => { if (isHx(e)) e.stopImmediatePropagation(); }, true);
  const start = () => { new MutationObserver(arm).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden'] }); arm(); };
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
}
export function buzz(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}
