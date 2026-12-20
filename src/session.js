// Rahmenspiel: Zustand, Spielleitung (auf dem Handy, das das Spiel erstellt hat) und Mitspieler-Seite.
// Der Spielleiter hält den Zustand S und sendet ihn komplett. Mitspieler senden Aktionen, bis S sie bestätigt.
import { store, tab, clamp } from './util.js?v=261220-1602';
import { connect, netKind } from './transport.js?v=261220-1602';
import { RULES, GAME_IDS } from './config.js?v=261220-1602';
import { FRAGEN } from '../data/fragen.js?v=261220-1602';
import { EMOJI } from '../data/emoji.js?v=261220-1602';
import { FLAGGEN } from '../data/flaggen.js?v=261220-1602';

// Alle Fragen in einem Topf. t = Fragenart: mc (vier Antworten) oder flag (Flagge zusammensetzen)
// k = Topf für die Gewichtung (RULES.mix)
const POOL = [...FRAGEN.map(q => Object.assign({ t: 'mc', k: 'normal' }, q)), ...EMOJI.map(q => Object.assign({ t: 'mc', k: 'emoji' }, q)), ...FLAGGEN.map(q => Object.assign({ t: 'flag', k: 'flag' }, q))];
const isPerm = o => Array.isArray(o) && o.length === 3 && [0, 1, 2].every(k => o.includes(k));

export const me = { id: tab('co-id') || Math.random().toString(36).slice(2, 10), name: store('co-name') || '' };
tab('co-id', me.id);

export const ses = {
  mode: 'home',          // home | practice | game
  code: null, isHost: false, S: null, H: null, room: null,
  net: netKind === 'off' ? 'off' : 'on', netKind,
  deadline: 0, lastState: 0, joinedAt: 0,
  T: null,               // mein Wurfstand in dieser Runde
  my: { k: '', bet: null, ans: null, arr: null }, // mein Einsatz und meine Antwort in dieser Runde
  pracGame: store('co-game') || 'basketball'
};
export const hooks = { ui() {}, shot() {}, newThrow() {} };
let lastSent = 0, dirty = false;

export const byId = id => ses.S && ses.S.p.find(p => p.id === id);
export const mine = () => byId(me.id);
const coins = () => ses.S.mode === 'coins';

/* ---------- Netz ---------- */
function send(topic, data) { if (ses.room) ses.room.emit(topic, data); }
export function act(d) { d.id = me.id; if (ses.isHost) hostAct(d); else send('act', d); }
async function enterRoom(c) {
  if (ses.net === 'off') return;
  try {
    const r = await connect(c); if (ses.code !== c) { r.leave(); return; }
    ses.room = r; r.on('state', onState); r.on('act', onAct); dirty = true;
  } catch (e) { console.error(e); ses.net = 'off'; }
  hooks.ui();
}
function onState(d) {
  if (ses.isHost) return;
  if (!d || typeof d !== 'object' || d.c !== ses.code || !Array.isArray(d.p) || typeof d.ph !== 'string') return;
  ses.S = d; ses.deadline = Date.now() + (+d.left || 0); ses.lastState = Date.now(); hooks.ui();
}
function onAct(d) {
  if (!d || typeof d !== 'object' || typeof d.id !== 'string') return;
  if (d.t === 'shot') { if (d.id !== me.id) hooks.shot(d); return; }
  if (ses.isHost) hostAct(d);
}

/* ---------- Spielleitung ---------- */
export function createGame() {
  const abc = 'abcdefghjkmnpqrstuvwxyz'; let code = ''; for (let i = 0; i < 4; i++) code += abc[Math.floor(Math.random() * abc.length)];
  ses.code = code; ses.isHost = true; ses.mode = 'game';
  // m = Partie-Zähler, mode = coins | duel, disc = Disziplin oder 'mix', game = Minispiel dieser Runde, lvl = Schwierigkeit
  ses.S = { c: code, m: 0, ph: 'lobby', r: 0, n: 5, mode: 'coins', disc: 'mix', game: GAME_IDS[0], balls: 5, start: 50, lvl: 1, left: 0, p: [], q: null, qa: -1, turn: null, order: [], ti: 0, pick: -1 };
  ses.H = { end: 0, used: [], ans: {}, qr: -1 };
  hostAct({ t: 'join', id: me.id, n: me.name }); enterRoom(code); hooks.ui();
}
function setPhase(ph, ms) { ses.S.ph = ph; ses.H.end = Date.now() + ms; dirty = true; }
export function setOpt(k, v) { const S = ses.S; if (!S || !ses.isHost || S.ph !== 'lobby') return; S[k] = (k === 'n' || k === 'start') ? +v : v; dirty = true; hooks.ui(); }
function hostAct(d) {
  const S = ses.S, H = ses.H; if (!S) return; const p = byId(d.id);
  if (d.t === 'join') {
    if (!p && S.p.length < 10) S.p.push({ id: d.id.slice(0, 12), n: (String(d.n || '').trim().slice(0, 14)) || 'Spieler ' + (S.p.length + 1), sc: coins() && S.ph !== 'lobby' ? S.start : 0, pts: 0, made: 0, thr: 0, done: S.ph !== 'lobby', gain: 0, bet: null, ad: false, ok: null });
  }
  else if (!p) return;
  else if (d.t === 'res') {
    if (S.ph === 'throw' && d.r === S.r && d.m === S.m && (!coins() || p.id === S.turn)) {
      const balls = coins() ? 1 : S.balls;
      p.thr = clamp(d.thr | 0, 0, balls); p.made = clamp(d.made | 0, 0, p.thr); p.pts = clamp(d.pts | 0, 0, p.thr * 10); p.done = !!d.done;
      p.mu = [2, 3, 4].includes(d.mu | 0) ? d.mu | 0 : 0; // Auszahlung mal zwei: 4 = doppelt, 3 = 1,5-fach, 2 = Einsatz zurück
    }
  }
  else if (d.t === 'bet') { if (S.ph === 'bet' && d.r === S.r && p.bet == null && p.sc > 0) { p.bet = clamp(d.v | 0, Math.min(RULES.minBet, p.sc), p.sc); p.sc -= p.bet; } }
  else if (d.t === 'ans') { if (S.ph === 'quiz' && d.r === S.r && p.id === S.turn && !p.ad) { const fl = S.q && S.q.t === 'flag'; if (fl && !isPerm(d.i)) return; H.ans[p.id] = fl ? d.i.slice() : d.i | 0; if (fl) S.arr = d.i.slice(); p.ad = true; } }
  // Flagge: Zwischenstand, damit die Zuschauer live mitsehen
  else if (d.t === 'arr') { if (S.ph === 'quiz' && d.r === S.r && p.id === S.turn && !p.ad && S.q && S.q.t === 'flag' && isPerm(d.o)) S.arr = d.o.slice(); }
  else if (d.t === 'leave') { if (S.ph === 'lobby') S.p = S.p.filter(x => x !== p); }
  else return;
  dirty = true;
}
export function startMatch() {
  const S = ses.S; S.m++; S.p.forEach(x => { x.sc = coins() ? S.start : 0; x.gain = 0; x.out = false; }); S.r = 0; ses.H.used = []; nextRound(); hooks.ui();
}
export function rematch() { const S = ses.S; S.p.forEach(x => { x.sc = 0; x.gain = 0; x.out = false; }); S.r = 0; setPhase('lobby', 0); hooks.ui(); }
function nextRound() {
  const S = ses.S, H = ses.H;
  S.r++; if (S.r > S.n) { setPhase('end', 0); return; }
  // Coin-Partie: vorbei, sobald höchstens einer noch Coins hat
  if (coins() && S.r > 1) { const alive = S.p.filter(p => p.sc > 0).length; if (!alive || (S.p.length > 1 && alive < 2)) { S.r--; setPhase('end', 0); return; } }
  S.p.forEach(p => { p.pts = 0; p.made = 0; p.thr = 0; p.done = false; p.gain = 0; p.bet = null; p.ad = false; p.ok = null; p.mu = 0; });
  S.game = GAME_IDS.includes(S.disc) ? S.disc : GAME_IDS[(S.r - 1) % GAME_IDS.length];
  if (coins()) {
    S.lvl = Math.min(5, 1 + Math.floor((S.r - 1) / 2));
    // Wer pleite ist, ist raus: kein Einsatz, keine Frage, nur noch zuschauen
    S.p.forEach(p => { if (p.sc <= 0) { p.out = true; p.bet = 0; } });
    S.q = null; S.qa = -1; S.turn = null; S.pick = -1; H.ans = {}; setPhase('bet', RULES.betSecs * 1000);
  } else { S.lvl = S.r; setPhase('ready', 3500); }
}
function pickQuestion() {
  const S = ses.S, H = ses.H;
  // Erst die Fragenart nach Gewicht auslosen, dann daraus eine Frage, die in dieser Partie noch nicht dran war
  const kinds = Object.keys(RULES.mix); let x = Math.random() * kinds.reduce((t, k) => t + RULES.mix[k], 0), kind = kinds[0];
  for (const k of kinds) { x -= RULES.mix[k]; if (x < 0) { kind = k; break; } }
  const all = POOL.map((_, i) => i).filter(i => POOL[i].k === kind);
  let free = all.filter(i => !H.used.includes(i)); if (!free.length) { H.used = H.used.filter(i => !all.includes(i)); free = all; }
  const i = free[Math.floor(Math.random() * free.length)], q = POOL[i];
  H.used.push(i); S.qa = -1; S.arr = null;
  if (q.t === 'flag') {
    // Teile mischen, bis sie nicht schon richtig liegen
    let o; do { o = [0, 1, 2].sort(() => Math.random() - 0.5); } while (o.every((k, j) => q.c[k] === q.c[j]));
    H.qr = q.c; S.q = { t: 'flag', f: 'Setz die Flagge ' + q.wo + ' zusammen.', dir: q.dir, parts: o.map(k => q.c[k]) }; S.arr = [0, 1, 2];
  } else {
    // Antworten mischen, damit die richtige nicht immer an derselben Stelle steht
    const o = q.a.map((_, k) => k).sort(() => Math.random() - 0.5);
    H.qr = o.indexOf(q.r); S.q = { t: 'mc', f: q.f, a: o.map(k => q.a[k]), e: q.e || '' };
  }
}
// Duell: Punkte der Runde gutschreiben
function settle() { ses.S.p.forEach(p => { p.gain = p.pts; p.sc += p.pts; }); }
// Coin-Partie: Einsatz des Spielers abrechnen, der gerade dran war
function settleTurn(p) {
  if (!p) return; const bet = p.bet || 0;
  // Auszahlung = Einsatz mal Faktor, immer auf ganze Coins aufgerundet. Faktor 0 = Einsatz weg.
  const pay = p.ok ? Math.ceil(bet * (p.mu || 0) / 2) : 0;
  p.sc += pay; p.gain = pay - bet;
}
// Coin-Partie: Der Nächste ist dran und bekommt eine eigene Frage. Alle anderen schauen zu.
function nextTurn() {
  const S = ses.S, H = ses.H;
  do { S.ti++; } while (S.ti < S.order.length && !byId(S.order[S.ti]));
  if (S.ti >= S.order.length) { S.turn = null; setPhase('scores', 6000); return; }
  S.turn = S.order[S.ti]; S.pick = -1; H.ans = {}; pickQuestion(); setPhase('quiz', RULES.quizSecs * 1000);
}
function hostTick() {
  const S = ses.S, H = ses.H; if (!S) return; const now = Date.now(), over = now >= H.end, tp = byId(S.turn);
  if (S.ph === 'bet') {
    if (over || S.p.every(p => p.bet != null)) {
      S.p.forEach(p => { if (p.bet == null) { p.bet = Math.min(RULES.minBet, p.sc); p.sc -= p.bet; } });
      // Reihenfolge: jede Runde fängt ein anderer an
      const ids = S.p.filter(p => !p.out).map(p => p.id), k = ids.length ? (S.r - 1) % ids.length : 0;
      S.order = ids.slice(k).concat(ids.slice(0, k)); S.ti = -1; nextTurn();
    }
  } else if (S.ph === 'quiz') {
    if (over || !tp || tp.ad) {
      const fl = S.q && S.q.t === 'flag';
      // Flagge: Läuft die Zeit ab, zählt die Anordnung, die gerade liegt
      S.qa = H.qr; S.pick = tp && H.ans[tp.id] != null ? H.ans[tp.id] : fl && isPerm(S.arr) ? S.arr : -1;
      if (tp) { tp.ok = fl ? isPerm(S.pick) && S.pick.every((k, j) => S.q.parts[k] === H.qr[j]) : S.pick === H.qr; if (!tp.ok) settleTurn(tp); }
      setPhase('reveal', 3500);
    }
  } else if (S.ph === 'reveal') {
    if (over) { if (tp && tp.ok) setPhase('ready', 3000); else nextTurn(); }
  } else if (S.ph === 'ready') {
    if (over) { if (coins()) { S.p.forEach(p => { p.done = p.id !== S.turn; }); setPhase('throw', RULES.throwSecs * 1000); } else setPhase('throw', S.balls * 5000 + 8000); }
  } else if (S.ph === 'throw') {
    if (coins()) { if (now >= H.end + 3000 || !tp || tp.done) { settleTurn(tp); setPhase('tres', 3000); } }
    else if (now >= H.end + 3000 || S.p.every(p => p.done)) { settle(); setPhase('scores', 5500); }
  } else if (S.ph === 'tres') { if (over) nextTurn(); }
  else if (S.ph === 'scores') { if (over) nextRound(); }
  S.left = Math.max(0, H.end - now); ses.deadline = H.end;
  if (dirty || now - lastSent > 600) {
    dirty = false; lastSent = now; send('state', S);
    tab('co-host', JSON.stringify({ S, H, t: now })); // übersteht ein Neuladen der Seite
  }
}

/* ---------- Mitspieler ---------- */
export function joinGame(c) {
  ses.code = c; ses.isHost = false; ses.S = null; ses.H = null; ses.mode = 'game'; ses.joinedAt = Date.now(); lastSent = 0;
  tab('co-join', c); enterRoom(c); hooks.ui();
}
function clientTick() {
  const S = ses.S;
  if (ses.mode !== 'game' || ses.isHost || !ses.room) return;
  const now = Date.now(); if (now - lastSent < 800) return; lastSent = now;
  const p = mine();
  if (!S || !p) { send('act', { t: 'join', id: me.id, n: me.name }); return; }
  if (S.ph === 'bet' && ses.my.bet != null && p.bet == null) send('act', { t: 'bet', id: me.id, r: S.r, v: ses.my.bet });
  if (S.ph === 'quiz' && S.turn === me.id && ses.my.ans != null && !p.ad) send('act', { t: 'ans', id: me.id, r: S.r, i: ses.my.ans });
  if (S.ph === 'throw' && ses.T && ses.T.k === tkey()) sendRes();
}
export function tick() { if (ses.isHost) hostTick(); clientTick(); }
export function quit() {
  if (ses.mode === 'game' && !ses.isHost) send('act', { t: 'leave', id: me.id });
  if (ses.room) { ses.room.leave(); ses.room = null; }
  tab('co-host', null); tab('co-join', null);
  ses.mode = 'home'; ses.code = null; ses.isHost = false; ses.S = null; ses.H = null; ses.T = null; hooks.ui();
}
// Nach jedem neuen Zustand: eigenen Rundenstand anlegen
export function sync() {
  const S = ses.S, p = mine(); if (!S) return;
  const tk = tkey(); let k = S.m + ':' + S.r;
  if (ses.my.k !== k) ses.my = { k, bet: null, ans: null, arr: null };
  if (S.ph === 'throw' && p && (!ses.T || ses.T.k !== tk)) {
    const sits = coins() && S.turn !== me.id; k = tk;
    ses.T = { k, r: S.r, balls: coins() ? 1 : S.balls, thr: 0, made: 0, pts: 0, streak: 0, mu: 0, done: sits };
    hooks.newThrow(sits);
  }
}
// Schlüssel für den Wurfstand: in der Coin-Partie pro Spieler, der dran ist
function tkey() { const S = ses.S; return S.m + ':' + S.r + (coins() ? ':' + S.turn : ''); }
export function throwing() { const S = ses.S, T = ses.T; return ses.mode === 'game' && !!S && S.ph === 'throw' && !!T && T.k === tkey() && !T.done; }
export function sendRes() { const T = ses.T, S = ses.S; if (T && S) act({ t: 'res', m: S.m, r: T.r, made: T.made, pts: T.pts, thr: T.thr, mu: T.mu, done: T.done }); }
export function sendShot(game, d) { send('act', { t: 'shot', id: me.id, n: me.name, g: game, d }); }
export function placeBet(v) { const S = ses.S, p = mine(); if (!S || !p || S.ph !== 'bet' || ses.my.bet != null) return; ses.my.bet = clamp(v | 0, 1, p.sc); act({ t: 'bet', r: S.r, v: ses.my.bet }); hooks.ui(); }
export function answer(i) { const S = ses.S; if (!S || S.ph !== 'quiz' || S.turn !== me.id || ses.my.ans != null) return; ses.my.ans = i; if (Array.isArray(i)) ses.my.arr = i; act({ t: 'ans', r: S.r, i }); hooks.ui(); }
export function arrange(o) { const S = ses.S; if (!S || S.ph !== 'quiz' || S.turn !== me.id || ses.my.ans != null) return; ses.my.arr = o; act({ t: 'arr', r: S.r, o }); hooks.ui(); }

// Laufendes Spiel über ein Neuladen der Seite retten
export function resume() {
  try {
    const d = JSON.parse(tab('co-host') || 'null');
    if (d && d.S && d.H && Date.now() - d.t < 600000 && d.S.ph !== 'end') {
      ses.code = d.S.c; ses.isHost = true; ses.mode = 'game'; ses.S = d.S; ses.H = d.H; dirty = true; enterRoom(ses.code); return;
    }
  } catch (e) {}
  const c = tab('co-join'); if (c && me.name) joinGame(c);
}
