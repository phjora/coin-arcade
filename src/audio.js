// Ton wird im Browser erzeugt, es gibt keine Dateien.
import { store } from './util.js?v=261230-1651';

let AC = null, muted = store('co-mute') === '1', nbuf = null;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; store('co-mute', muted ? '1' : '0'); if (!muted) audio(); }
// Knopf in der Leiste: Musik und Töne, nur Töne, alles aus
export function cycleSound() {
  if (muted) { toggleMute(); store('co-music', '1'); } else if (musicOn()) store('co-music', '0'); else toggleMute();
}
export function audio() {
  if (muted) return;
  try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (e) { AC = null; }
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
/* ---------- Musik ----------
   Eigene kleine Automatenmelodie, wird Note für Note erzeugt (keine Datei). Ohne eigene Wahl spielt sie nur auf dem Handy des Spielleiters
   (und im Menü), sonst liefen am Tisch mehrere Handys durcheinander. mood: calm, throw (flotter), soft (leiser), off. */
const N = m => 440 * Math.pow(2, (m - 69) / 12);
// Je Stück: bpm, Akkordfolge (Grundton als MIDI-Nummer, m = Moll), Melodie in Achteln über acht Takte (0 = Pause, Zahl = Halbtöne über A3)
const TUNES = {
  calm: { bpm: 104, ch: [[45, 1], [41, 0], [48, 0], [43, 0], [45, 1], [41, 0], [43, 0], [40, 0]],
    mel: [12, 0, 15, 0, 19, 0, 15, 12, 20, 0, 19, 0, 15, 0, 12, 0, 19, 0, 22, 0, 19, 15, 0, 0, 17, 0, 14, 0, 10, 0, 14, 0, 12, 0, 15, 0, 19, 0, 24, 0, 20, 0, 24, 20, 15, 0, 0, 0, 17, 0, 19, 0, 22, 0, 19, 17, 11, 0, 14, 0, 19, 0, 0, 0] },
  throw: { bpm: 138, ch: [[45, 1], [45, 1], [48, 0], [43, 0], [41, 0], [41, 0], [40, 0], [40, 0]],
    mel: [24, 24, 0, 22, 24, 0, 19, 0, 24, 24, 0, 27, 26, 0, 22, 0, 27, 27, 0, 26, 27, 0, 24, 0, 26, 0, 22, 0, 19, 0, 22, 0, 24, 0, 20, 0, 24, 0, 27, 0, 24, 20, 0, 15, 20, 0, 24, 0, 23, 0, 19, 0, 23, 0, 26, 0, 23, 23, 0, 26, 28, 0, 0, 0] }
};
let mood = 'off', lead = true, tune = '', step = 0, nextAt = 0, bus = null;
export const musicOn = () => { const v = store('co-music'); return !muted && (v === '1' || (v !== '0' && lead)); };
export function musicMood(m, isLead) { mood = m; lead = isLead; }
function note(f, at, d, type, vol) {
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, at); g.gain.setValueAtTime(vol, at + d * 0.6); g.gain.linearRampToValueAtTime(0.0001, at + d); o.connect(g); g.connect(bus); o.start(at); o.stop(at + d + 0.02);
}
// Taktgeber: plant immer ein kleines Stück voraus, damit die Musik auch bei ruckelnden Bildern gleichmäßig läuft
function playMusic() {
  const on = !!AC && AC.state === 'running' && musicOn() && mood !== 'off' && !document.hidden;
  if (bus) bus.gain.setTargetAtTime(on ? (mood === 'soft' ? 0.35 : 1) : 0, AC.currentTime, on ? 0.25 : 0.08);
  if (!on) { nextAt = 0; return; }
  if (!bus) { bus = AC.createGain(); bus.gain.value = 0.35; bus.connect(AC.destination); }
  const want = mood === 'throw' ? 'throw' : 'calm'; if (want !== tune) { tune = want; step = 0; }
  if (nextAt < AC.currentTime) nextAt = AC.currentTime + 0.06;
  while (nextAt < AC.currentTime + 0.5) {
    const T = TUNES[tune], e = 30 / T.bpm, i = step % 64, [root, minor] = T.ch[i >> 3], b = i % 8, m = T.mel[i], tri = [0, minor ? 3 : 4, 7, 12];
    if (b % 2 === 0 || tune === 'throw') note(N(root + (b === 6 ? 12 : 0) - (root > 45 ? 12 : 0)), nextAt, e * 0.8, 'triangle', 0.085);
    note(N(root + 24 + tri[[0, 1, 2, 3, 2, 1, 2, 1][b]]), nextAt, e * 0.45, 'square', 0.008);
    // Melodie nur in jedem zweiten Durchgang, damit es nicht leiert
    if (m && (step >> 6) % 2 === 0) note(N(57 + m), nextAt, e * 0.9, 'square', 0.017);
    step++; nextAt += e;
  }
}
setInterval(() => { try { playMusic(); } catch (e) {} }, 120);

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
