// Start: verdrahtet Bühne, Minispiele, Rahmenspiel und Oberfläche.
import { $, h, store } from './util.js';
import { NAME, GAME_IDS } from './config.js';
import { audio, sfx, toggleMute } from './audio.js';
import { cv, fx, DT, toV, resize, fit, setBackdrop, begin, end, stepFx, pop } from './stage.js';
import { GAMES, SOON } from './games/index.js';
import { ses, me, hooks, mine, tick, createGame, joinGame, quit, throwing, sendRes, sendShot, resume } from './session.js';
import { ui, bindUI } from './ui.js';

const prac = { pts: 0, thr: 0, streak: 0, best: 0 };
bindUI({ prac });

/* ---------- aktuelles Minispiel ---------- */
let game = null, gameId = '';
function useGame(id) {
  if (!GAMES[id]) id = GAME_IDS[0];
  if (id === gameId) return;
  if (game) game.reset();
  gameId = id; game = GAMES[id]; game.reset(); setBackdrop(game.backdrop);
}
const wantGame = () => ses.mode === 'game' && ses.S && ses.S.game ? ses.S.game : ses.pracGame;
const streak = () => ses.mode === 'practice' ? prac.streak : ses.T ? ses.T.streak : 0;

function onGame(type, d) {
  const T = ses.T, pr = ses.mode === 'practice';
  if (type === 'launch') {
    if (pr) prac.thr++;
    else if (T) { T.thr++; sendShot(gameId, d); sendRes(); }
  } else if (type === 'score') {
    if (pr) { prac.pts += d.pts; if (d.ok) { prac.streak++; if (prac.streak > prac.best) { prac.best = prac.streak; store('co-best-' + gameId, String(prac.best)); } } }
    else if (T) { T.pts += d.pts; if (d.ok) { T.made++; T.streak++; } sendRes(); }
    const s = streak(), word = { 3: 'HEISS!', 5: 'ON FIRE!', 8: 'UNAUFHALTSAM!', 12: 'LEGENDE!' }[s];
    if (d.ok && s >= 2) sfx.combo(s);
    if (d.ok && word) pop(word, 50, 88, '#f9f871', 7.5, 1.6);
  } else if (type === 'end') {
    if (pr) { if (!d.ok) prac.streak = 0; }
    else if (T) { if (!d.ok) T.streak = 0; if (T.thr >= T.balls) T.done = true; sendRes(); }
  }
  ui();
}
for (const id of GAME_IDS) GAMES[id].init(onGame);

function canThrow() {
  if (ses.mode === 'practice') return true;
  const T = ses.T; return throwing() && T.thr < T.balls && Date.now() < ses.deadline;
}
function nextIsGold() {
  if (ses.mode === 'practice') return prac.thr % 5 === 4;
  const T = ses.T; return !!(T && ses.S && ses.S.mode === 'duel' && T.thr === T.balls - 1);
}

hooks.ui = ui;
hooks.shot = m => { if (m.g === gameId && m.d && typeof m.d === 'object') game.queueReplay(Object.assign({}, m.d, { n: m.n })); };
hooks.newThrow = sits => { useGame(wantGame()); game.resetPhase(); if (!sits) sfx.go(); };

/* ---------- Zeiger ---------- */
cv.addEventListener('pointerdown', e => { audio(); game.down(toV(e)); try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
cv.addEventListener('pointermove', e => game.move(toV(e)));
cv.addEventListener('pointerup', e => game.up(toV(e)));
cv.addEventListener('pointercancel', () => game.cancel());

/* ---------- Bildschleife ---------- */
let lastT = 0, acc = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t;
  acc += dt * (fx.slow > 0 ? 0.3 : 1); fx.slow = Math.max(0, fx.slow - dt);
  fit(); useGame(wantGame());
  const S = ses.S, inGame = ses.mode === 'game' && S, pr = ses.mode === 'practice';
  const live = pr || (inGame && S.ph === 'throw'), ready = inGame && (S.ph === 'ready' || S.ph === 'tres');
  game.setLevel(pr ? 1 + Math.max(0, prac.streak - 2) * 0.5 : (live || ready) ? (+S.lvl || 1) : ses.mode === 'home' ? 1 : 0);
  if (!live && !ready) game.clearReplays();
  const want = canThrow();
  if (want && !game.armed() && !game.busy()) game.arm(nextIsGold());
  else if (!want && game.armed()) game.disarm();
  const o = { moving: live || ready || ses.mode === 'home', replays: (live || ready) && !throwing(), demo: ses.mode === 'home', hot: streak() >= 3, quiet: ses.mode === 'home' };
  while (acc >= DT) { acc -= DT; game.step(o); stepFx(); }
  begin();
  const T = ses.T; let reserve = 0;
  if (inGame && S.ph === 'throw' && T && throwing()) reserve = Math.max(0, T.balls - T.thr - (game.armed() ? 1 : 0));
  game.draw({ reserve, reserveGold: inGame && S.mode === 'duel' });
  end();
  requestAnimationFrame(frame);
}

/* ---------- Startseite ---------- */
document.title = NAME; $('title').textContent = NAME;
function disc() {
  $('disc').replaceChildren(
    ...GAME_IDS.map(id => { const b = h('button', ses.pracGame === id ? 'on' : '', GAMES[id].name); b.type = 'button'; b.setAttribute('aria-pressed', ses.pracGame === id); b.onclick = () => { audio(); ses.pracGame = id; store('co-game', id); disc(); }; return b; }),
    ...SOON.map(n => h('span', null, n)));
}
if (!GAME_IDS.includes(ses.pracGame)) ses.pracGame = GAME_IDS[0];
disc();
function readName() { me.name = ($('name').value || '').trim().slice(0, 14); store('co-name', me.name); return me.name; }
function awake() { try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); } catch (e) {} }
$('name').value = me.name;
$('bcreate').onclick = () => { audio(); if (!readName()) { $('name').focus(); return; } awake(); createGame(); };
$('bjoin').onclick = () => {
  audio(); const c = ($('code').value || '').trim().toLowerCase();
  if (!readName()) { $('name').focus(); return; }
  if (!/^[a-z]{4}$/.test(c)) { $('code').focus(); return; }
  awake(); joinGame(c);
};
$('bprac').onclick = () => {
  audio(); ses.mode = 'practice'; prac.pts = 0; prac.thr = 0; prac.streak = 0; prac.best = +(store('co-best-' + ses.pracGame) || 0);
  useGame(ses.pracGame); game.reset(); ui();
};
$('hquit').onclick = () => { game.reset(); quit(); };
$('hmute').onclick = () => { toggleMute(); ui(); };
// Beitritt per geteiltem Link: ?c=abcd
const qc = (new URLSearchParams(location.search).get('c') || '').toLowerCase();
if (/^[a-z]{4}$/.test(qc)) $('code').value = qc.toUpperCase();

useGame(wantGame());
setInterval(() => { tick(); ui(); }, 250);
resize(); resume(); ui(); requestAnimationFrame(frame);
