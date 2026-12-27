// Start: verdrahtet Bühne, Minispiele, Rahmenspiel und Oberfläche.
import { $, store, hashStr } from './util.js?v=261227-1953';
import { NAME, GAME_IDS } from './config.js?v=261227-1953';
import { VERSION } from './version.js?v=261227-1953';
import { audio, sfx, toggleMute, buzz, IOS, hxSwitch } from './audio.js?v=261227-1953';
import { cv, fx, DT, toV, resize, fit, setBackdrop, begin, end, stepFx, pop } from './stage.js?v=261227-1953';
import { GAMES } from './games/index.js?v=261227-1953';
import { ses, me, hooks, mine, tick, createGame, joinGame, quit, throwing, sendRes, sendShot, resume, togglePause } from './session.js?v=261227-1953';
import { recordThrow } from './stats.js?v=261227-1953';
import { ui, bindUI } from './ui.js?v=261227-1953';

const prac = { pts: 0, thr: 0, streak: 0, best: 0 };

/* ---------- aktuelles Minispiel ---------- */
let game = null, gameId = '';
function useGame(id) {
  if (!GAMES[id]) id = GAME_IDS[0];
  if (id === gameId) return;
  if (game) game.reset();
  gameId = id; game = GAMES[id]; if (game.seed) game.seed(null); seedKey = ''; game.reset(); setBackdrop(game.backdrop);
}
// Im Menü läuft im Hintergrund irgendein Spiel, bei jeder Rückkehr ins Menü ein neu gewürfeltes
const rollMenu = () => GAME_IDS[Math.floor(Math.random() * GAME_IDS.length)];
let menuGame = rollMenu(), wasMenu = true;
const wantGame = () => {
  // Blindrunde: Beim Setzen ist das Minispiel verdeckt
  if (ses.mode === 'game' && ses.S && ses.S.game) { wasMenu = false; return ses.S.bl && ses.S.ph === 'bet' ? 'blind' : ses.S.game; }
  if (ses.mode === 'practice') { wasMenu = false; return ses.pracGame; }
  if (!wasMenu) { wasMenu = true; menuGame = rollMenu(); }
  return menuGame;
};
const streak = () => ses.mode === 'practice' ? prac.streak : ses.T ? ses.T.streak : 0;

function onGame(type, d) {
  const T = ses.T, pr = ses.mode === 'practice';
  if (type === 'layout') { if (!pr && T && throwing()) sendShot(gameId, d); return; }
  if (type === 'launch') {
    if (pr) prac.thr++;
    else if (T) { T.thr++; sendShot(gameId, d); sendRes(); }
  } else if (type === 'score') {
    if (pr) { prac.pts += d.pts; if (d.ok) { prac.streak++; if (prac.streak > prac.best) { prac.best = prac.streak; store('co-best-' + gameId, String(prac.best)); } } }
    else if (T) { T.pts += d.pts; if (d.ok) { T.made++; T.streak++; } T.mu = Math.max(T.mu || 0, Math.round((d.mult || 0) * 2)); sendRes(); }
    const s = streak(), word = { 3: 'HEISS!', 5: 'ON FIRE!', 8: 'UNAUFHALTSAM!', 12: 'LEGENDE!' }[s];
    if (d.ok && s >= 2) sfx.combo(s);
    if (d.ok && word) pop(word, 50, 88, '#f9f871', 7.5, 1.6);
  } else if (type === 'end') {
    if (!pr && T) recordThrow(!!d.ok);
    if (pr) { if (!d.ok) prac.streak = 0; }
    else if (T) { if (!d.ok) T.streak = 0; if (T.thr >= T.balls) T.done = true; sendRes(); }
  }
  ui();
}
for (const id of GAME_IDS) GAMES[id].init(onGame);

// Stufe für den aktuellen Wurf. Wirft in der Coin-Partie genau einer, gilt sein Zuschlag (der Führende wirft schwerer), auch bei den Zuschauern.
function lvlNow(S) {
  let l = +S.lvl || 1; const tw = S.tw || [];
  if (S.mode === 'coins' && tw.length === 1) { const p = S.p.find(x => x.id === tw[0]); if (p && p.hc) l = Math.min(Math.max(l, 6), l + p.hc); }
  return l;
}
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

// Jeder Knopf gibt ein kurzes Tippen zurück
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('button')) buzz(10); }, true);

/* ---------- Zeiger ---------- */
// Nur der erste Finger zählt. Ein zweiter (aufliegender Daumen) mischt sich nicht in den Wisch.
let ptr = null, ptrAt = 0;
cv.addEventListener('pointerdown', e => {
  audio(); if (ptr !== null && e.timeStamp - ptrAt < 1500) return;
  ptr = e.pointerId; ptrAt = e.timeStamp; game.down(toV(e)); try { cv.setPointerCapture(e.pointerId); } catch (_) {}
});
// iPhone: Bei Spielen, die nur ein Tippen brauchen, liegt ein unsichtbarer Schalter über der Spielfläche, damit der Tipp spürbar tickt
let tapx = null;
if (IOS) { tapx = hxSwitch(); tapx.id = 'tapx'; tapx.className = ''; tapx.hidden = true; cv.after(tapx); tapx.addEventListener('pointerdown', e => { audio(); game.down(toV(e)); }); }
cv.addEventListener('pointermove', e => { if (e.pointerId !== ptr) return; ptrAt = e.timeStamp; game.move(toV(e)); });
cv.addEventListener('pointerup', e => { if (e.pointerId !== ptr) return; ptr = null; game.up(toV(e)); });
cv.addEventListener('pointercancel', e => { if (e.pointerId !== ptr) return; ptr = null; game.cancel(); });

/* ---------- Bildschleife ---------- */
let lastT = 0, acc = 0, laySent = '', layAt = 0, seedKey = '';
function frame(t) {
  const dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t;
  acc += dt * (fx.slow > 0 ? 0.3 : 1); fx.slow = Math.max(0, fx.slow - dt);
  fit(); useGame(wantGame());
  const S = ses.S, inGame = ses.mode === 'game' && S, pr = ses.mode === 'practice';
  const idle = ses.mode !== 'game' && ses.mode !== 'practice';
  const live = pr || (inGame && S.ph === 'throw'), ready = inGame && (S.ph === 'ready' || S.ph === 'tres');
  game.setLevel(pr ? 1 + Math.max(0, prac.streak - 2) * 0.5 : (live || ready) ? lvlNow(S) : idle ? 1 : 0);
  if (!live && !ready) game.clearReplays();
  // Schon beim Countdown schickt, wer gleich dran ist, seine Aufstellung an die Zuschauer (Fußball, Bowling)
  const rk = inGame && S.ph === 'ready' && (S.tw || []).includes(me.id) ? S.m + ':' + S.r + ':' + S.tw.join() + ':' + S.game : '';
  if (rk && rk !== laySent && game.lay) { laySent = rk; layAt = performance.now(); sendShot(gameId, game.lay()); }
  // Eine einzelne Nachricht kann verloren gehen oder beim Zuschauer zu früh ankommen. Deshalb bis zum Wurf alle 1,2 s wiederholen.
  if (game.lay && inGame && (rk || (S.ph === 'throw' && throwing() && game.armed())) && performance.now() - layAt > 1200) { layAt = performance.now(); sendShot(gameId, game.lay()); }
  // Werfen mehrere zugleich (Duell, Wettduell), bekommen alle dieselben Aufstellungen: aus Partie, Runde und Wurfnummer gewürfelt
  if (game.seed && !game.armed() && !game.busy()) {
    const multi = inGame && (ready || live) && (S.tw || []).length > 1 && S.tw.includes(me.id), T = ses.T;
    const sk = multi ? [S.c, S.m, S.r, S.game, S.g ? 'g' : S.du ? 'd' : 'x', throwing() && T ? T.thr : 0].join(':') : '';
    if (sk !== seedKey) { seedKey = sk; game.seed(sk ? hashStr(sk) : null); }
  }
  const want = canThrow();
  if (tapx) { const on = !!game.tap && game.armed(); if (tapx.hidden === on) tapx.hidden = !on; }
  if (want && !game.armed() && !game.busy()) game.arm(nextIsGold());
  else if (!want && game.armed()) game.disarm();
  const o = { moving: live || ready || idle, replays: (live || ready) && !throwing(), demo: idle, hot: streak() >= 3, quiet: idle, coins: !!inGame && S.mode === 'coins' };
  while (acc >= DT) { acc -= DT; game.step(o); stepFx(); }
  begin();
  const T = ses.T; let reserve = 0;
  if (inGame && S.ph === 'throw' && T && throwing()) reserve = Math.max(0, T.balls - T.thr - (game.armed() ? 1 : 0));
  game.draw({ reserve, reserveGold: inGame && S.mode === 'duel', coins: !!inGame && S.mode === 'coins' });
  end();
  requestAnimationFrame(frame);
}

/* ---------- Startseite ---------- */
document.title = NAME; $('title').textContent = NAME;
if (!GAME_IDS.includes(ses.pracGame)) ses.pracGame = GAME_IDS[0];
// Den Browser bitten, die gespeicherten Daten (Statistik, Rekorde) nicht von sich aus zu löschen. Ob er das zusagt, entscheidet er selbst.
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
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
// Training: erst die Disziplin wählen
$('bprac').onclick = () => { audio(); ses.mode = 'pick'; ui(); };
$('bstats').onclick = () => { audio(); ses.mode = 'stats'; ui(); };
function startPractice(id) {
  ses.pracGame = id; store('co-game', id);
  ses.mode = 'practice'; prac.pts = 0; prac.thr = 0; prac.streak = 0; prac.best = +(store('co-best-' + ses.pracGame) || 0);
  useGame(ses.pracGame); game.reset(); ui();
}
bindUI({ prac, startPractice, version: VERSION });
// Mitten in einer Partie wird nachgefragt, damit niemand durch einen versehentlichen Tipp rausfliegt
$('hquit').onclick = () => {
  const S = ses.S;
  if (ses.mode === 'game' && S && S.ph !== 'lobby' && S.ph !== 'end' && !confirm(ses.isHost ? 'Partie wirklich beenden? Du leitest das Spiel, für alle ist dann Schluss.' : 'Partie wirklich verlassen?')) return;
  game.reset(); quit();
};
$('hmute').onclick = () => { toggleMute(); ui(); };
$('hpause').onclick = $('bresume').onclick = () => { audio(); togglePause(); };
// Beitritt per geteiltem Link: ?c=abcd
const qc = (new URLSearchParams(location.search).get('c') || '').toLowerCase();
if (/^[a-z]{4}$/.test(qc)) $('code').value = qc.toUpperCase();
else { // letzter Spielcode der vergangenen 30 Minuten, falls das Handy die Seite neu geladen hat
  try { const l = JSON.parse(store('co-last') || 'null'); if (l && Date.now() - l.t < 1800000 && /^[a-z]{4}$/.test(l.c)) $('code').value = l.c.toUpperCase(); } catch (e) {}
}

useGame(wantGame());
setInterval(() => { tick(); ui(); }, 250);
resize(); resume(); ui(); requestAnimationFrame(frame);

/* ---------- Aktualisierung ---------- */
// Beim Öffnen und bei jeder Rückkehr zur Seite nachsehen, ob es eine neuere Version gibt, und dann selbst neu laden.
// Nie mitten in einer Partie oder im Training. Die neue Adresse trägt die Version, damit keine alte Seite aus dem Zwischenspeicher kommt.
let upAt = 0;
async function checkUpdate() {
  if (ses.mode === 'game' || ses.mode === 'practice' || Date.now() - upAt < 20000) return; upAt = Date.now();
  try {
    const t = await (await fetch('src/version.js?t=' + Date.now(), { cache: 'no-store' })).text(), m = /VERSION = '([\d-]+)'/.exec(t);
    if (!m || m[1] <= VERSION || ses.mode === 'game' || ses.mode === 'practice') return;
    const u = new URL(location.href); if (u.searchParams.get('v') === m[1]) return;
    u.searchParams.set('v', m[1]); location.replace(u.href);
  } catch (e) {}
}
checkUpdate();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
addEventListener('pageshow', checkUpdate);
