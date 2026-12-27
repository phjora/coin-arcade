// Rahmenspiel: Zustand, Spielleitung (auf dem Handy, das das Spiel erstellt hat) und Mitspieler-Seite.
// Der Spielleiter hält den Zustand S und sendet ihn komplett. Mitspieler senden Aktionen, bis S sie bestätigt.
import { store, tab, clamp } from './util.js?v=261227-2002';
import { connect, netKind } from './transport.js?v=261227-2002';
import { RULES, GAME_IDS } from './config.js?v=261227-2002';
import { FRAGEN } from '../data/fragen.js?v=261227-2002';
import { EMOJI } from '../data/emoji.js?v=261227-2002';
import { ANSAGEN } from '../data/ansagen.js?v=261227-2002';
import { WORTKETTE } from '../data/wortkette.js?v=261227-2002';
import { SCHAETZEN } from '../data/schaetzen.js?v=261227-2002';
import { PAARFRAGEN } from '../data/paarfragen.js?v=261227-2002';
import { REIHENFOLGE } from '../data/reihenfolge.js?v=261227-2002';
import { PUZZLE } from '../data/puzzle.js?v=261227-2002';
import { MARKEN } from '../data/marken.js?v=261227-2002';
import { OBJ, sizePair } from './sketch.js?v=261227-2002';
import { newDeck, evalHand, handName, payout } from './poker.js?v=261227-2002';
import { FIND_TARGETS, findLayout, findHit } from './find.js?v=261227-2002';
import { AUSSAGEN } from '../data/aussagen.js?v=261227-2002';
import { WOERTER } from '../data/woerter.js?v=261227-2002';
import { FLAGGEN } from '../data/flaggen.js?v=261227-2002';
import { ORTE } from '../data/orte.js?v=261227-2002';
import { LAENDER } from '../data/europa.js?v=261227-2002';
import { PASSTNICHT } from '../data/passtnicht.js?v=261227-2002';
import { SZENEN } from '../data/szenen.js?v=261227-2002';

// Alle Fragen in einem Topf. t = Fragenart: mc (vier Antworten) oder flag (Flagge zusammensetzen)
// Fragenlisten je Art (Gewichtung in RULES.mix). 'memo' wird erzeugt und braucht keine Liste.
const LISTS = { normal: FRAGEN, emoji: EMOJI, flag: FLAGGEN, brand: MARKEN, odd: PASSTNICHT.map(x => ({ f: 'Was passt nicht dazu?', a: x.a, r: x.r, w: x.w })) };
// Gültige Anordnung der Teile der aktuellen Sortierfrage (Flagge oder Markenfarben)
const isPerm = o => { const q = ses.S && ses.S.q, n = q && q.parts ? q.parts.length : 3; return Array.isArray(o) && o.length === n && new Set(o).size === n && o.every(k => Number.isInteger(k) && k >= 0 && k < n); };

export const me = { id: tab('co-id') || Math.random().toString(36).slice(2, 10), name: store('co-name') || '' };
tab('co-id', me.id);

export const ses = {
  mode: 'home',          // home | practice | game
  code: null, isHost: false, S: null, H: null, room: null,
  net: netKind === 'off' ? 'off' : 'on', netKind,
  deadline: 0, lastState: 0, joinedAt: 0,
  T: null,               // mein Wurfstand in dieser Runde
  my: { k: '', bet: null, ans: null, arr: null, call: null, vote: null }, // mein Einsatz und meine Antwort in dieser Runde
  pracGame: store('co-game') || 'basketball'
};
export const hooks = { ui() {}, shot() {}, newThrow() {} };
let lastSent = 0, dirty = false, lastHb = 0;

export const byId = id => ses.S && ses.S.p.find(p => p.id === id);
export const mine = () => byId(me.id);
const coins = () => ses.S.mode === 'coins';
// Minispiele dieser Partie: Der Spielleiter wählt in der Lobby aus, welche mitspielen (mindestens eines)
export const pool = () => { const S = ses.S, a = S && Array.isArray(S.pool) ? GAME_IDS.filter(g => S.pool.includes(g)) : []; return a.length ? a : GAME_IDS; };
export function toggleGame(id) {
  const S = ses.S; if (!S || !ses.isHost || S.ph !== 'lobby' || !GAME_IDS.includes(id)) return;
  const a = pool(); if (a.includes(id) && a.length < 2) return;
  S.pool = GAME_IDS.filter(g => g === id ? !a.includes(g) : a.includes(g)); store('co-pool', JSON.stringify(S.pool)); dirty = true; hooks.ui();
}
// Ausgleich: Wer allein vorn liegt, wirft schwerer. Je größer der Vorsprung, desto mehr Stufen:
// eine Stufe immer, zwei ab dem 1,5-Fachen des Zweiten, drei ab dem Doppelten.
function setHandicap() {
  const S = ses.S; S.p.forEach(p => { p.hc = 0; }); if (!RULES.leaderHandicap) return;
  const top = S.p.filter(p => !p.out).sort((a, b) => b.sc - a.sc); if (top.length < 2 || top[0].sc <= top[1].sc) return;
  const k = top[0].sc / Math.max(1, top[1].sc); top[0].hc = k >= 2 ? 3 : k >= 1.5 ? 2 : 1;
}
// Drei Würfe statt einem: Aufholwürfe, Duell und Wettduell
const three = () => { const S = ses.S; return !!(S.cu || S.du || (S.g && S.g.kind === 'bet')); };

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
const TEST_KINDS = ['poker', 'call', 'chain', 'est', 'order', 'stop', 'puzzle', 'size', 'bet', 'map', 'count', 'seq', 'cap', 'find'];
export function createGame() {
  const abc = 'abcdefghjkmnpqrstuvwxyz'; let code = ''; for (let i = 0; i < 4; i++) code += abc[Math.floor(Math.random() * abc.length)];
  ses.code = code; ses.isHost = true; ses.mode = 'game';
  // m = Partie-Zähler, mode = coins | duel, disc = Disziplin oder 'mix', game = Minispiel dieser Runde, lvl = Schwierigkeit
  ses.S = { c: code, m: 0, ph: 'lobby', r: 0, n: 5, mode: 'coins', disc: 'mix', game: GAME_IDS[0], balls: 5, start: 50, lvl: 1, left: 0, p: [], q: null, qa: -1, turn: null, order: [], ti: 0, pick: -1, tw: [], g: null, cu: null };
  ses.H = { end: 0, used: [], ans: {}, qr: -1 };
  try { const a = JSON.parse(store('co-pool') || 'null'); if (Array.isArray(a)) ses.S.pool = a; } catch (e) {}
  // Testlink: Mit ?test=poker (oder einer anderen Art) kommt in dieser Partie nur diese gemeinsame Runde, ohne Einzelrunden dazwischen
  try { const t = new URLSearchParams(location.search).get('test'); if (TEST_KINDS.includes(t)) { ses.H.test = t; ses.S.test = t; } } catch (e) {}
  hostAct({ t: 'join', id: me.id, n: me.name }); enterRoom(code); hooks.ui();
}
function setPhase(ph, ms) { if (ph === 'gres' && ses.S.g) { groupSettle(); ms = Math.max(ms, RULES.groupResSecs * 1000); } ses.S.ph = ph; ses.H.end = Date.now() + ms; ses.deadline = ses.H.end; dirty = true; } // deadline sofort mitziehen: sonst hält die Anzeige beim Spielleiter die neue Phase kurz für abgelaufen
export function setOpt(k, v) { const S = ses.S; if (!S || !ses.isHost || S.ph !== 'lobby') return; S[k] = (k === 'n' || k === 'start') ? +v : v; dirty = true; hooks.ui(); }
// Wer neu lädt oder dessen Tab vom Handy geschlossen wurde, kommt mit neuer Kennung zurück. Meldet sich jemand mit einem
// Namen, dessen bisheriger Platz seit ein paar Sekunden still ist, übernimmt er diesen Platz samt Coins.
function adopt(oldId, newId) {
  const sw = o => JSON.parse(JSON.stringify(o).split(oldId).join(newId));
  ses.S = sw(ses.S); ses.H = sw(ses.H); ses.H.ls[newId] = Date.now(); dirty = true;
}
function hostAct(d) {
  const S = ses.S, H = ses.H; if (!S) return; const p = byId(d.id);
  if (!H.ls) H.ls = {}; H.ls[d.id] = Date.now();
  if (d.t === 'join' && !p) {
    const nm = String(d.n || '').trim().slice(0, 14), old = nm ? S.p.find(x => x.n === nm && x.id !== me.id && Date.now() - (H.ls[x.id] || 0) > 5000) : null;
    if (old) { adopt(old.id, d.id.slice(0, 12)); return; }
  }
  if (d.t === 'join') {
    if (!p && S.p.length < 10) S.p.push({ id: d.id.slice(0, 12), n: (String(d.n || '').trim().slice(0, 14)) || 'Spieler ' + (S.p.length + 1), sc: coins() && S.ph !== 'lobby' ? S.start : 0, pts: 0, made: 0, thr: 0, done: S.ph !== 'lobby', gain: 0, bet: null, ad: false, ok: null });
  }
  else if (!p) return;
  else if (d.t === 'res') {
    if (S.ph === 'throw' && d.r === S.r && d.m === S.m && (!coins() || (S.tw || []).includes(p.id))) {
      const balls = coins() ? (three() ? 3 : 1) : S.balls;
      p.thr = clamp(d.thr | 0, 0, balls); p.made = clamp(d.made | 0, 0, p.thr); p.pts = clamp(d.pts | 0, 0, p.thr * 10); p.done = !!d.done;
      p.mu = [2, 3, 4].includes(d.mu | 0) ? d.mu | 0 : 0; // Auszahlung mal zwei: 4 = doppelt, 3 = 1,5-fach, 2 = Einsatz zurück
    }
  }
  else if (d.t === 'bet') { if (S.ph === 'bet' && d.r === S.r && p.bet == null && p.sc > 0) { p.bet = clamp(d.v | 0, Math.min(RULES.minBet, p.sc), p.sc); p.sc -= p.bet; } }
  else if (d.t === 'ans') { if (S.ph === 'quiz' && d.r === S.r && p.id === S.turn && !p.ad) { const fl = S.q && S.q.t === 'flag', sz = S.q && S.q.t === 'size', tf = S.q && S.q.t === 'tf'; if (fl && !isPerm(d.i)) return; if (tf && !(Array.isArray(d.i) && d.i.length === S.q.st.length)) return; H.ans[p.id] = fl ? d.i.slice() : tf ? d.i.map(Boolean) : sz ? clamp(+d.i || 0, 0.05, 5) : d.i | 0; if (fl) S.arr = d.i.slice(); if (sz) S.arr = H.ans[p.id]; p.ad = true; } }
  // Flagge: Zwischenstand, damit die Zuschauer live mitsehen
  else if (d.t === 'arr') {
    if (S.ph === 'quiz' && d.r === S.r && p.id === S.turn && !p.ad && S.q) {
      if (S.q.t === 'flag' && isPerm(d.o)) S.arr = d.o.slice(); else if (S.q.t === 'size' && isFinite(+d.o)) S.arr = clamp(+d.o, 0.05, 5); else return;
    } else return;
  }
  // Gemeinsame Runde: Ansage und Einsatz (die Ansage bleibt geheim, bis alle abgegeben haben)
  else if (d.t === 'gbid') { if (S.ph === 'gbid' && d.r === S.r && p.bet == null && !p.out) { H.calls[p.id] = { n: clamp(d.call | 0, 0, 999), at: H.cseq++ }; p.bet = clamp(d.v | 0, Math.min(RULES.minBet, p.sc), p.sc); p.sc -= p.bet; } }
  // Stechen: neue Ansage, mindestens so hoch wie die alte
  else if (d.t === 'gtie') { if (S.ph === 'gtie' && d.r === S.r && S.g && S.g.tie && S.g.tie.includes(p.id) && !p.gt && d.k === S.g.tr) { H.tie[p.id] = { n: clamp(d.call | 0, S.g.tn, 999), at: H.cseq++ }; p.gt = true; } }
  // Wortkette: Stimme für den Sieger. Schätzfrage: eigene Zahl.
  else if (d.t === 'gwv') { const w = byId(d.w); if (S.ph === 'gwin' && d.r === S.r && w && !w.out) { H.wv[p.id] = w.id; p.gv = true; } }
  // Wortkette: Wecker verlangen (y), wieder zurücknehmen oder den laufenden Wecker stoppen (x)
  else if (d.t === 'gal') {
    if (S.ph === 'gwin' && d.r === S.r && S.g && !p.out) {
      if (d.x) { if (S.g.al) { S.g.al = 0; S.g.alv = []; H.end = Date.now() + 86400000; } }
      else if (!S.g.al) { const v = (S.g.alv || []).filter(id => id !== p.id); if (d.y) v.push(p.id); S.g.alv = v; }
      dirty = true;
    }
  }
  else if (d.t === 'gest') { if (S.ph === 'gest' && d.r === S.r && !p.out && !p.gv && isFinite(+d.n)) { H.est[p.id] = { n: Math.round(clamp(+d.n, 0, 1e9)), at: H.cseq++ }; p.gv = true; } }
  else if (d.t === 'gord') {
    const o = d.o;
    if (S.ph === 'gord' && d.r === S.r && !p.out && !p.gv && Array.isArray(o) && o.length === 4 && [0, 1, 2, 3].every(k => o.includes(k))) {
      H.oa[p.id] = { ok: o.every((k, j) => S.g.items[k] === H.ordQ.o[j]), at: H.cseq++ }; p.gv = true;
    }
  }
  else if (d.t === 'gpk') { const pk = S.g && S.g.pk; if (S.ph === 'gpk' && d.r === S.r && pk && pk.st === 'act' && pk.turn === p.id && d.h === pk.hn) pokerAct(p.id, !!d.a); }
  // Suchbild: Jeder hat genau einen Tipp. Trifft er, gewinnt er sofort. Daneben heißt raus.
  else if (d.t === 'gfd') { if (S.ph === 'gpuz' && d.r === S.r && !p.out && !p.gv && !H.pzWin && S.g.fd && isFinite(+d.x) && isFinite(+d.y)) { if (findHit(findLayout(S.g.fd), +d.x, +d.y)) H.pzWin = p.id; p.gv = true; } }
  else if (d.t === 'gpz') { const a = d.a; if (S.ph === 'gpuz' && d.r === S.r && !p.out && !H.pzWin && S.g.pz && Array.isArray(a) && a.length === S.g.pz.c * S.g.pz.r && a.every((k, j) => k === j)) { H.pzWin = p.id; p.gv = true; } }
  else if (d.t === 'gsz' && S.g && S.g.kind === 'map') { if (S.ph === 'gsz' && d.r === S.r && !p.out && !p.gv && isFinite(+d.lo) && isFinite(+d.la)) { H.mp[p.id] = { lo: clamp(+d.lo, -13, 44), la: clamp(+d.la, 33, 73), at: H.cseq++ }; p.gv = true; } }
  else if (d.t === 'gsz') { if (S.ph === 'gsz' && d.r === S.r && !p.out && !p.gv && isFinite(+d.u)) { H.sz[p.id] = { u: clamp(+d.u, 0.05, 5), at: H.cseq++ }; p.gv = true; } }
  else if (d.t === 'gstp') { if (S.ph === 'gstop' && d.r === S.r && !p.out && !p.gv && isFinite(+d.e)) { H.st[p.id] = { e: Math.round(clamp(+d.e, -60000, 60000)), at: H.cseq++ }; p.gv = true; } }
  // Sprechblasen: zwei Texte abgeben, danach eine Stimme für den witzigsten Vorschlag (nicht für den eigenen, außer zu zweit)
  else if (d.t === 'gcp') { if (S.ph === 'gcap' && d.r === S.r && !p.out && !p.gv) { const k = clamp(d.s | 0, 0, 2), f = (SZENEN[(S.g.scs || [])[k]] || {}).f, a = capClean(d.a), b = f ? '' : capClean(d.b); if (a || b) { H.cap[p.id] = { a, b, s: k, at: H.cseq++ }; p.gv = true; } } }
  else if (d.t === 'gcv') { const k = d.k | 0; if (S.ph === 'gcv' && d.r === S.r && !p.gv && S.g.caps && S.g.caps[k] && (S.g.self || H.capId[k] !== p.id)) { H.cv[p.id] = k; p.gv = true; } }
  // Zweierrunde: Einsatz der beiden, dann Wahl (die befragte Person sagt die Wahrheit, die beiden raten)
  else if (d.t === 'pbid') { if (S.ph === 'pbid' && d.r === S.r && S.pr && (p.id === S.pr.a || p.id === S.pr.b) && p.bet == null) { p.bet = clamp(d.v | 0, Math.min(RULES.minBet, p.sc), p.sc); p.sc -= p.bet; } }
  else if (d.t === 'ppk') {
    const i = d.i | 0;
    if (S.ph === 'pq' && d.r === S.r && S.pr && !p.ad && i >= 0 && i < 3) {
      if (p.id === S.pr.x) H.pr.t = i; else if (p.id === S.pr.a || p.id === S.pr.b) H.pr.g[p.id] = i; else return;
      p.ad = true;
    }
  }
  // Nur der Spielleiter: hängende Wortkette oder Ansage abbrechen, Einsätze zurück
  else if (d.t === 'gx') { if ((S.ph === 'gwin' || S.ph === 'gdo') && d.id === me.id && S.g) { refund(); S.g.who = null; S.turn = null; toScores(4000); } }
  else if (d.t === 'gvote') { if (S.ph === 'gdo' && d.r === S.r && S.g && p.id !== S.g.who) { H.votes[p.id] = !!d.y; p.gv = true; } }
  else if (d.t === 'gpick') { if (S.ph === 'gpick' && d.r === S.r && S.g && p.id === S.g.who && (S.g.opts || GAME_IDS).includes(d.g)) pickDone(d.g); }
  // Imposter: Der Letzte überschreibt die Wahl des Ersten (g = Spiel) oder lässt sie stehen (g leer)
  else if (d.t === 'gimp') { if (S.ph === 'gimp' && d.r === S.r && S.g && S.g.imp && p.id === S.g.imp.id) { if (pool().includes(d.g)) { S.g.imp.g = d.g; H.impUsed.push(p.id); groupGo(d.g); } else groupGo(S.g.pick); } }
  // Duell: Der Herausforderer nennt den Einsatz (0 = kein Duell)
  else if (d.t === 'dyes') {
    if (S.ph === 'dask' && d.r === S.r && S.du && p.id === S.du.a) {
      const v = d.v | 0, b = byId(S.du.b);
      if (v > 0 && b) { S.du.stake = clamp(v, 1, Math.min(p.sc, b.sc)); S.du.st = 'go'; S.tw = [p.id, b.id]; p.ok = b.ok = true; S.turn = null; setPhase('ready', 4000); }
      else { S.du = null; S.turn = null; if (!startCatch()) beginBet(); }
    }
  }
  // Aufholwürfe annehmen oder ablehnen
  else if (d.t === 'cyes') {
    if (S.ph === 'cask' && d.r === S.r && S.cu && p.id === S.cu.who) {
      if (d.y) H.end = Math.min(H.end, Date.now()); // „Los“ kürzt nur die Ansage ab
    }
  }
  else if (d.t === 'leave') { if (S.ph === 'lobby') S.p = S.p.filter(x => x !== p); }
  else return;
  dirty = true;
}
export function startMatch() {
  const S = ses.S; S.m++; S.p.forEach(x => { x.sc = coins() ? S.start : 0; x.gain = 0; x.out = false; x.rk = 0; x.rk0 = 0; }); S.r = 0; S.jp = 0; S.pz = 0; ses.H.used = []; ses.H.dueled = []; ses.H.impUsed = [];
  // Erste Partie in diesem Raum: Vor Runde 1 sehen alle kurz, wie das Spiel läuft. Der Spielleiter kann abkürzen.
  if (coins() && S.m === 1 && !ses.H.test) { S.g = null; S.cu = null; S.du = null; S.pr = null; S.turn = null; S.tw = []; setPhase('intro', 30000); } else nextRound();
  hooks.ui();
}
export function introGo() { const S = ses.S; if (S && ses.isHost && S.ph === 'intro') { ses.H.end = Date.now(); hooks.ui(); } }
export function rematch() { const S = ses.S; S.p.forEach(x => { x.sc = 0; x.gain = 0; x.out = false; }); S.r = 0; S.pz = 0; setPhase('lobby', 0); hooks.ui(); }
function resetRound() { ses.S.p.forEach(p => { p.pts = 0; p.made = 0; p.thr = 0; p.done = false; p.gain = 0; p.bet = null; p.ad = false; p.ok = null; p.mu = 0; p.call = null; p.gv = false; p.gt = false; p.gb = null; }); }
function nextRound() {
  const S = ses.S;
  S.g = null; S.cu = null; S.du = null; S.pr = null; S.sg = 0; S.tw = [];
  S.r++; if (S.r > S.n) { setPhase('end', 0); return; }
  // Coin-Partie: vorbei, sobald höchstens einer noch Coins hat
  if (coins() && S.r > 1) { const alive = S.p.filter(p => p.sc > 0).length; if (!alive || (S.p.length > 1 && alive < 2)) { S.r--; setPhase('end', 0); return; } }
  resetRound();
  S.game = gameFor(S.r); S.bl = 0;
  if (!coins()) { S.lvl = S.r; setPhase('ready', 3500); return; }
  S.lvl = Math.min(5, 1 + Math.floor((S.r - 1) / 2)); S.turn = null;
  // Wer pleite ist, ist raus: kein Einsatz, keine Frage, nur noch zuschauen
  S.p.forEach(p => { p.out = p.sc <= 0; p.hc = 0; });
  if (S.r > 1) setHandicap();
  // Duell und Aufholwürfe zeigen das Minispiel schon vorher, dann ist die Runde nicht blind
  if (ses.H.test) { S.sg = 1; if (startGroup()) return; }
  if (startDuel() || startCatch()) return;
  S.bl = isBlind(S.r) ? 1 : 0; beginBet();
}
// Coin-Partie: Wer bei 0 ist, ist raus. Sobald höchstens einer noch Coins hat, ist die Partie vorbei.
// Geprüft wird nur, wenn keine Einsätze mehr offen sind (vor dem Setzen und nach jeder Abrechnung).
function gameOver() {
  const S = ses.S; if (!coins()) return false;
  S.p.forEach(p => { p.out = p.sc <= 0; });
  const alive = S.p.filter(p => !p.out).length;
  if (alive && !(S.p.length > 1 && alive < 2)) return false;
  S.g = null; S.cu = null; S.du = null; S.pr = null; S.tw = []; S.turn = null; setPhase('end', 0); return true;
}
function beginBet() {
  const S = ses.S, H = ses.H;
  if (gameOver()) return;
  resetRound(); S.cu = null; S.du = null; S.tw = []; S.turn = null;
  S.p.forEach(p => { if (p.out) p.bet = 0; });
  S.q = null; S.qa = -1; S.pick = -1; H.ans = {}; setPhase('bet', RULES.betSecs * 1000);
}
// Duell: In der zweiten Hälfte darf ein weit Abgeschlagener den Ersten herausfordern. Wer weniger als die Hälfte
// der Coins des Ersten hat, kommt in die Verlosung, jeder höchstens einmal pro Partie. Der Herausforderer bestimmt
// den Einsatz (höchstens so viel, wie beide haben). Je 3 Würfe, wer mehr trifft, bekommt den Einsatz des anderen.
// Wann gibt es Duell und Aufholwürfe? Immer in der zweiten Hälfte. Schon ab Runde 2, wenn der Letzte fast am Ende ist:
// höchstens ein Drittel der Startcoins oder höchstens ein Drittel dessen, was der Führende hat.
function bonusTime() {
  const S = ses.S; if (S.r > Math.ceil(S.n / 2)) return true; if (S.r < 2) return false;
  const alive = S.p.filter(p => !p.out).sort((a, b) => a.sc - b.sc); if (alive.length < 2) return false;
  const last = alive[0], lead = alive[alive.length - 1];
  return last.sc * 3 <= S.start || last.sc * 3 <= lead.sc;
}
function startDuel() {
  const S = ses.S, H = ses.H; if (!RULES.duel || !bonusTime()) return false;
  const alive = S.p.filter(p => !p.out).sort((a, b) => b.sc - a.sc); if (alive.length < 2 || alive[0].sc === alive[1].sc) return false;
  if (!H.dueled) H.dueled = [];
  const lead = alive[0], cand = alive.slice(1).filter(p => p.sc * 2 < lead.sc && !H.dueled.includes(p.id));
  if (!cand.length) return false;
  const ch = cand[Math.floor(Math.random() * cand.length)]; H.dueled.push(ch.id);
  S.du = { a: ch.id, b: lead.id, stake: 0, max: Math.min(ch.sc, lead.sc), st: 'ask', w: null };
  S.turn = ch.id; setPhase('dask', 20000); return true;
}
// Aufholwürfe: In der zweiten Hälfte bekommt der Letzte vor der Runde 3 Würfe geschenkt (keine Abfrage, kein Einsatz).
// Preis = ein Viertel des Rückstands auf den Vorletzten (mindestens 1). Jeder Treffer zahlt den Preis einmal aus.
function startCatch() {
  const S = ses.S; if (!RULES.catchup || !bonusTime()) return false;
  const alive = S.p.filter(p => !p.out).sort((a, b) => a.sc - b.sc); if (alive.length < 2) return false;
  const last = alive[0], gap = alive[1].sc - last.sc; if (gap <= 0) return false;
  S.cu = { who: last.id, price: Math.max(1, Math.ceil(gap / 4)), st: 'ask', hits: 0 };
  S.turn = last.id; setPhase('cask', 6000); return true;
}
// Zieht einen Eintrag, der auf diesem Gerät noch nicht dran war. Das Gedächtnis liegt im Browser des Spielleiters
// und gilt über Partien hinweg: Erst wenn eine Liste durch ist, fängt sie von vorn an.
function draw(list, key) {
  let seen = {}; try { seen = JSON.parse(store('co-seen') || '{}') || {}; } catch (e) {}
  let used = Array.isArray(seen[key]) ? seen[key].filter(i => i < list.length) : [];
  let free = list.map((_, i) => i).filter(i => !used.includes(i)); if (!free.length) { used = []; free = list.map((_, i) => i); }
  const i = free[Math.floor(Math.random() * free.length)]; used.push(i); seen[key] = used; store('co-seen', JSON.stringify(seen)); lastDraw = key + ':' + i; return list[i];
}
let lastDraw = '';
// Mitzählen, wie oft eine Frage richtig beantwortet wird (auf dem Handy des Spielleiters). Daraus lässt sich später ablesen,
// welche Fragen zu leicht oder zu schwer sind.
function qstat(id, ok) {
  let q = {}; try { q = JSON.parse(store('co-qstats') || '{}') || {}; } catch (e) {}
  const v = q[id] || [0, 0]; v[0]++; if (ok) v[1]++; q[id] = v; store('co-qstats', JSON.stringify(q));
}
export function questionStats() {
  let q = {}; try { q = JSON.parse(store('co-qstats') || '{}') || {}; } catch (e) {}
  const names = { 'q-normal': ['Quiz', x => x.f], 'q-emoji': ['Emoji', x => x.e], 'q-flag': ['Flagge', x => x.wo], 'q-brand': ['Farben', x => x.f], 'q-word': ['Wort', x => x.w], 'q-odd': ['Passt nicht', x => x.a.join(', ')] }, lists = { 'q-odd': PASSTNICHT, 'q-normal': FRAGEN, 'q-emoji': EMOJI, 'q-flag': FLAGGEN, 'q-brand': MARKEN, 'q-word': WOERTER };
  return Object.keys(q).map(id => { const k = id.slice(0, id.lastIndexOf(':')), i = +id.slice(id.lastIndexOf(':') + 1), it = lists[k] && lists[k][i]; return it ? { kind: names[k][0], label: names[k][1](it), n: q[id][0], ok: q[id][1] } : null; }).filter(Boolean);
}
const capClean = t => String(t == null ? '' : t).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 60);
const refund = () => ses.S.p.forEach(p => { p.sc += p.bet || 0; p.bet = 0; });
// Gemeinsame Runde abrechnen, sobald das Ergebnis feststeht (einmal). Der Sieger bekommt den Topf (S.jp), der bis dahin drin lag.
// Wer verliert, aber richtig lag, bekommt die Hälfte seines Einsatzes zurück (abgerundet: aus 1 Coin wird nichts). Wer falsch lag
// oder nichts abgegeben hat, bekommt nichts. Der Rest wandert in den Topf für den Sieger der nächsten gemeinsamen Runde.
// Gibt es keinen Sieger, verlieren alle. Das Wettduell rechnet selbst ab.
function rightAns(p) {
  const g = ses.S.g, c = p.call, T = RULES.groupRight;
  if (g.kind === 'seq' && g.in && g.in.includes(p.id)) return true; // war fehlerfrei und ist erst in der Verlängerung gescheitert
  if (c == null) return false;
  if (g.kind === 'order') return c === 1;
  if (g.kind === 'est' || g.kind === 'count') return Math.abs(c - g.ans) <= Math.abs(g.ans) * T.est;
  if (g.kind === 'size') return c > 0 && Math.abs(Math.log(c / g.ans)) <= Math.log(RULES.sizeTol);
  if (g.kind === 'map') return c <= (g.mp === 'eu' ? T.mapEu : T.mapDe);
  if (g.kind === 'stop') return Math.abs(c) <= T.stop;
  if (g.kind === 'seq') return c >= g.sq.length;
  return false;
}
function groupSettle() {
  const S = ses.S, g = S.g; if (g.set || g.kind === 'bet') return; g.set = 1;
  const w = g.who && g.ok ? byId(g.who) : null;
  if (w && S.jp > 0) { w.sc += S.jp; g.jpWon = S.jp; S.jp = 0; }
  // Ansage nicht geschafft: Nur der Ansager verliert, die anderen werfen mit ihrem Einsatz
  const lost = S.p.filter(p => !p.out && p.bet > 0 && (g.who && !g.ok ? p.id === g.who : !w || p.id !== w.id));
  let t = 0;
  lost.forEach(p => { const back = rightAns(p) ? Math.floor(p.bet / 2) : 0; p.sc += back; p.gb = back; p.gain = back - p.bet; t += p.bet - back; p.bet = 0; });
  S.jp = (S.jp || 0) + t; g.jpIn = t; dirty = true;
}
// Imposter: Hat der alleinige Erste die gemeinsame Runde gewonnen und sein Spiel gewählt, darf der Letzte die Wahl überschreiben
// und aus allen Spielen wählen. Jeder darf das einmal pro Partie. Plätze = Stand des letzten Zwischenstands (rk).
function impFor() {
  const S = ses.S, H = ses.H, g = S.g, w = g.who && g.ok ? byId(g.who) : null; if (!RULES.imposter || !w || w.rk !== 1 || pool().length < 2) return null;
  const alive = S.p.filter(p => !p.out && p.rk > 0); if (alive.filter(p => p.rk === 1).length !== 1) return null;
  const last = Math.max(...alive.map(p => p.rk)); if (!H.impUsed) H.impUsed = [];
  const cand = alive.filter(p => p.rk === last && p.id !== w.id && !H.impUsed.includes(p.id));
  return cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
}
function pickDone(gameId) {
  const S = ses.S, imp = impFor();
  if (!imp) { groupGo(gameId); return; }
  S.game = gameId; S.g.pick = gameId; S.g.imp = { id: imp.id, g: null }; setPhase('gimp', 12000);
}
// Gemischter Stapel der gemeinsamen Runden: Jede Art kommt einmal dran, bevor eine wiederkommt (läuft über Partien hinweg weiter)
function ensureBag() {
  const H = ses.H; if (H.gbag && H.gbag.length) return;
  try { H.gbag = JSON.parse(store('co-gbag') || '[]'); } catch (e) { H.gbag = []; }
  if (!Array.isArray(H.gbag) || !H.gbag.length) fillBag();
}
function fillBag() { const H = ses.H; do { H.gbag = ['call', 'chain', 'est', 'order', 'stop', 'puzzle', 'size', 'bet', 'map', 'count', 'seq', 'cap', 'find'].sort(() => Math.random() - 0.5); } while (H.gbag[0] === H.gkind); }
// Sprechblasen brauchen mindestens drei, die mitschreiben: Zu zweit gäbe es niemanden, der unparteiisch abstimmt.
// Liegt die Runde zu zweit oben, rutscht sie im Stapel hinter die nächste andere Art und kommt später dran.
function nextKind() {
  const H = ses.H; ensureBag();
  if (H.test) { H.gbag = [H.test].concat(H.gbag.filter(k => k !== H.test)); return H.test; }
  if (H.gbag[0] === 'cap' && ses.S.p.filter(p => p.sc > 0).length < 3) {
    if (H.gbag.length < 2) fillBag();
    const i = H.gbag.findIndex(k => k !== 'cap'), k = H.gbag.splice(i, 1)[0];
    H.gbag = H.gbag.filter(x => x !== 'cap'); H.gbag.unshift(k); H.gbag.splice(1, 0, 'cap');
    store('co-gbag', JSON.stringify(H.gbag));
  }
  return H.gbag[0];
}
// Gemischt: Die Reihenfolge der Minispiele wird für jede Partie neu gewürfelt. Erst wenn alle dran waren, kommt eines wieder,
// und nie dasselbe zweimal hintereinander.
function gameFor(r) {
  const S = ses.S, H = ses.H, P = pool(); if (P.length === 1) return P[0];
  if (H.gsm !== S.m || !Array.isArray(H.gseq)) { H.gsm = S.m; H.gseq = []; }
  while (H.gseq.length < r) { let bag; do { bag = P.slice().sort(() => Math.random() - 0.5); } while (H.gseq.length && bag[0] === H.gseq[H.gseq.length - 1]); H.gseq.push(...bag); }
  return H.gseq[r - 1];
}
// Blindrunde: einmal je Runde ausgelost und gemerkt, damit Vorschau und Runde dasselbe sagen
function isBlind(r) {
  const H = ses.H;
  if (H.blr !== r) { const prev = H.blr === r - 1 && H.blv; H.blr = r; H.blv = coins() && pool().length > 1 && r > 1 && !prev && Math.random() < (RULES.blind || 0); }
  return H.blv;
}
// Was nach dem Zwischenstand kommt, damit es alle schon dort lesen können
function nextInfo() {
  const S = ses.S, H = ses.H, lastRound = S.r >= S.n, bl = !lastRound && coins() && isBlind(S.r + 1), round = lastRound ? { t: 'end' } : { t: 'round', r: S.r + 1, game: bl ? '' : gameFor(S.r + 1), bl: bl ? 1 : 0 };
  if (!coins()) return round;
  const alive = S.p.filter(p => p.sc > 0).length; if (!alive || (S.p.length > 1 && alive < 2)) return { t: 'end' };
  if (H.test && !lastRound) return { t: 'group', kind: H.test };
  if (!S.sg && RULES.group && alive >= 2) return { t: 'group', kind: nextKind() };
  if ((S.sg || 0) < 2 && !S.pr && RULES.pair && S.r === Math.ceil(S.n / 2) && S.p.length >= 3) return { t: 'pair' };
  return round;
}
// Zwischenstand: Platz jedes Spielers (rk) und sein Platz beim letzten Zwischenstand (rk0), dazu die Vorschau
function toScores(ms) {
  const S = ses.S, order = S.p.slice().sort((a, b) => b.sc - a.sc);
  S.p.forEach(p => { p.rk0 = p.rk || 0; p.rk = order.findIndex(x => x.sc === p.sc) + 1; });
  S.nx = nextInfo(); setPhase('scores', Math.max(ms, 9000));
}
// Gemeinsame Runde nach jeder Runde, in drei Arten, die sich abwechseln:
// call = Ansage (wer am meisten ansagt, muss aufzählen), chain = Wortkette (Sieger wirft), est = Schätzfrage (wer am nächsten liegt, wirft),
// order = Reihenfolge (der Schnellste mit richtiger Sortierung wirft), stop = Stoppuhr (wer blind am nächsten an null stoppt, wirft)
function startGroup() {
  const S = ses.S, H = ses.H;
  S.p.forEach(p => { p.out = p.sc <= 0; });
  const alive = S.p.filter(p => !p.out); if (!RULES.group || alive.length < 2) return false;
  setHandicap(); // nach der Einzelrunde neu: Der Stand hat sich geändert
  resetRound(); S.p.forEach(p => { if (p.out) p.bet = 0; });
  // Jede Art kommt einmal dran, bevor eine wiederkommt (gemischter Stapel, der über Partien hinweg weiterläuft)
  nextKind();
  const kind = H.gbag.shift(); H.gkind = kind; store('co-gbag', JSON.stringify(H.gbag));
  H.calls = {}; H.cseq = 0; H.votes = {}; H.wv = {}; H.est = {};
  S.g = { kind, topic: '', who: null, n: 0, ok: null, y: 0, no: 0 }; S.turn = null; S.tw = []; S.cu = null; S.du = null; S.pr = null;
  if (kind === 'call') S.g.topic = draw(ANSAGEN, 'call');
  else if (kind === 'chain') { S.g.topic = 'Wortkette: ' + draw(WORTKETTE, 'chain'); S.g.start = alive[(S.r - 1) % alive.length].id; }
  else if (kind === 'order') { H.ordQ = draw(REIHENFOLGE, 'order'); S.g.topic = 'Reihenfolge'; }
  else if (kind === 'stop') S.g.topic = 'Stoppuhr';
  else if (kind === 'size') S.g.topic = 'Größenvergleich';
  else if (kind === 'map') S.g.topic = 'Wo liegt das?';
  else if (kind === 'count') S.g.topic = 'Blitzzählen';
  else if (kind === 'seq') S.g.topic = 'Lichtfolge';
  else if (kind === 'find') S.g.topic = 'Suchbild';
  else if (kind === 'poker') S.g.topic = 'Mini-Poker';
  else if (kind === 'cap') S.g.topic = 'Sprechblasen';
  else if (kind === 'bet') {
    // Wettduell: Zwei werden ausgelost und spielen ein ausgelostes Spiel. Die anderen tippen auf den Sieger.
    const two = alive.slice().sort(() => Math.random() - 0.5);
    S.g.topic = 'Wettduell'; S.g.a = two[0].id; S.g.b = two[1].id; S.game = pool()[Math.floor(Math.random() * pool().length)];
  }
  else if (kind === 'puzzle') {
    // 6 bis 12 Teile, das Motiv wird auf jedem Handy aus der Angabe gezeichnet
    const grid = [[3, 2], [4, 2], [3, 3], [4, 3]][Math.floor(Math.random() * 4)];
    S.g.topic = 'Puzzle'; S.g.pz = { c: grid[0], r: grid[1], pic: Math.floor(Math.random() * PUZZLE.length), perm: null };
  }
  else { H.estQ = draw(SCHAETZEN, 'est'); S.g.topic = 'Schätzfrage'; }
  setPhase('gbid', RULES.groupBidSecs * 1000); return true;
}
// Zweierrunde: Einmal pro Partie (zur Halbzeit, nach der gemeinsamen Runde) raten die beiden Letzten, was ein Dritter gewählt hat.
// Liegen beide richtig, dürfen beide werfen. Sonst sind beide Einsätze weg.
function startPair() {
  const S = ses.S, H = ses.H; if (!RULES.pair || S.r !== Math.ceil(S.n / 2) || S.p.length < 3) return false;
  S.p.forEach(p => { p.out = p.sc <= 0; });
  const alive = S.p.filter(p => !p.out).sort((a, b) => a.sc - b.sc); if (alive.length < 2) return false;
  const a = alive[0], b = alive[1], others = S.p.filter(p => p !== a && p !== b), x = others[Math.floor(Math.random() * others.length)], q = draw(PAARFRAGEN, 'pair');
  resetRound(); S.p.forEach(p => { if (p !== a && p !== b) p.bet = 0; });
  S.g = null; S.cu = null; S.du = null; S.tw = []; S.turn = null;
  S.pr = { a: a.id, b: b.id, x: x.id, f: q.f.replace('{X}', x.n), o: q.o, t: -1, ga: -1, gb: -1, ok: null, st: 'bid' };
  H.pr = { t: null, g: {} }; setPhase('pbid', 25000); return true;
}
// Höchste Ansage muss ran. Bei Gleichstand gibt es ein Stechen (höchstens dreimal), erst danach entscheidet, wer schneller war.
function resolveCalls(c) {
  const S = ses.S, H = ses.H;
  if (!c.length) { refund(); nextRound(); return; }
  const max = Math.max(...c.map(p => p.call)), top = c.filter(p => p.call === max);
  if (top.length > 1 && (S.g.tr || 0) < 3) {
    S.g.tr = (S.g.tr || 0) + 1; S.g.tie = top.map(p => p.id); S.g.tn = max; H.tie = {}; top.forEach(p => { p.gt = false; });
    setPhase('gtie', 25000); return;
  }
  const best = top.sort((a, b) => H.calls[a.id].at - H.calls[b.id].at)[0];
  S.g.tie = null; S.g.who = best.id; S.g.n = best.call; S.turn = best.id; setPhase('gdo', RULES.groupSecs * 1000);
}
// Nach der Spielwahl: Geschafft = der Aufzähler wirft. Nicht geschafft = alle anderen mit Einsatz werfen.
function groupGo(gameId) {
  const S = ses.S; S.game = gameId;
  S.tw = S.g.ok ? [S.g.who] : S.p.filter(p => !p.out && p.id !== S.g.who && p.bet > 0).map(p => p.id);
  S.tw.forEach(id => { byId(id).ok = true; });
  S.turn = S.g.ok ? S.g.who : null;
  if (!S.tw.length) { groupEnd(); return; }
  setPhase('ready', 5000);
}
// Wettduell abrechnen: Mehr Treffer gewinnt, bei gleich vielen die Punkte. Wer gewinnt oder richtig getippt hat,
// bekommt seinen Einsatz doppelt zurück. Bei Unentschieden gehen alle Einsätze zurück.
function betEnd() {
  const S = ses.S, a = byId(S.g.a), b = byId(S.g.b);
  const w = !a || !b ? null : a.made !== b.made ? (a.made > b.made ? a : b) : a.pts !== b.pts ? (a.pts > b.pts ? a : b) : null;
  S.g.who = w ? w.id : null; S.g.res = [a ? a.made : 0, b ? b.made : 0];
  S.p.forEach(p => {
    if (p.out) return; const bet = p.bet || 0;
    if (!w) { p.sc += bet; p.gain = 0; return; }
    const right = p === a || p === b ? p === w : p.call === 1 ? w === a : p.call === 2 ? w === b : false;
    if (right) { p.sc += 2 * bet; p.gain = bet; } else p.gain = -bet;
  });
  S.turn = null; setPhase('gres', 9000);
}
function groupEnd() {
  const S = ses.S;
  S.p.forEach(p => {
    if (p.out) return;
    // Wer geworfen hat: Auszahlung wie immer, dazu der gewonnene Topf. Die Verlierer sind schon abgerechnet (groupSettle).
    if (S.tw.includes(p.id)) { settleTurn(p); if (S.g.jpWon && S.g.ok && p.id === S.g.who) p.gain = (p.gain || 0) + S.g.jpWon; }
  });
  S.turn = null; toScores(6500);
}
// Farbe aus dem OKLCH-Farbraum: Dort ist ein gleicher Abstand für das Auge überall etwa gleich groß,
// egal ob Rot, Grün oder Blau. null, wenn die Farbe am Bildschirm nicht darstellbar ist.
/* ---------- Mini-Poker: All In oder Fold ---------- */
// S.g.pk: seats = Sitzreihenfolge, ch = Chips vor sich, put = in dieser Hand gesetzt, a = Entscheidung ('a' All In, 'f' Fold, 'c' schon genug gesetzt),
// hc = die zwei eigenen Karten (jedes Handy zeigt nur die eigenen), bd = offene Tischkarten, st = deal | act | show | win
function pokerStart() {
  const S = ses.S, seats = S.p.filter(p => !p.out).map(p => p.id).sort(() => Math.random() - 0.5), ch = {};
  seats.forEach(id => { ch[id] = RULES.poker.chips; });
  S.g.pk = { n: RULES.poker.hands, hn: 0, seats, ch, btn: -1 };
  pokerDeal();
}
function pokerDeal() {
  const S = ses.S, H = ses.H, pk = S.g.pk, P = RULES.poker; pk.hn++;
  // Der Geber wandert jede Hand einen Platz weiter. Zu zweit setzt der Geber den kleinen Blind und entscheidet zuerst.
  let b = pk.btn; do { b = (b + 1) % pk.seats.length; } while (pk.ch[pk.seats[b]] <= 0); pk.btn = b;
  const from = pk.seats.slice(b).concat(pk.seats.slice(0, b)).filter(id => pk.ch[id] > 0), two = from.length === 2;
  const sb = two ? from[0] : from[1], bb = two ? from[1] : from[2], iB = from.indexOf(bb), bl = P.blinds[Math.min(pk.hn, P.blinds.length) - 1], deck = newDeck();
  pk.d = from[0]; pk.sb = sb; pk.bb = bb; pk.bl = bl; pk.ord = from.slice(iB + 1).concat(from.slice(0, iB + 1));
  pk.hc = {}; pk.put = {}; pk.a = {}; pk.bd = []; pk.res = null; pk.turn = null; pk.st = 'deal';
  from.forEach(id => { pk.hc[id] = [deck.pop(), deck.pop()]; pk.put[id] = 0; pk.a[id] = null; });
  H.pkBoard = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
  // Blinds gehen automatisch. Wer dafür alle Chips braucht, ist damit schon All In.
  const post = (id, v) => { const x = Math.min(pk.ch[id], v); pk.ch[id] -= x; pk.put[id] = x; if (!pk.ch[id]) pk.a[id] = 'a'; };
  post(sb, bl[0]); post(bb, bl[1]);
  setPhase('gpk', 4000);
}
// Wer ist als Nächstes dran? Der Reihe nach alle, die noch nicht entschieden haben. Der große Blind kommt zuletzt.
function pokerNext() {
  const pk = ses.S.g.pk, live = pk.ord.filter(id => pk.a[id] !== 'f');
  if (live.length > 1) {
    const top = Math.max(0, ...pk.ord.filter(id => pk.a[id] === 'a').map(id => pk.put[id]));
    for (const id of pk.ord) if (pk.a[id] == null) {
      // Wer mit seinem Blind schon so viel gesetzt hat wie das höchste All In, ist ohne Entscheidung dabei
      if (top > 0 && pk.put[id] >= top) { pk.a[id] = 'c'; continue; }
      pk.turn = id; pk.st = 'act'; setPhase('gpk', RULES.poker.secs * 1000); return;
    }
  }
  pokerShow();
}
function pokerAct(id, allin) {
  const pk = ses.S.g.pk;
  if (allin) { pk.put[id] += pk.ch[id]; pk.ch[id] = 0; pk.a[id] = 'a'; pk.ord.forEach(x => { if (pk.a[x] === 'c' && pk.put[x] < pk.put[id]) pk.a[x] = null; }); }
  else pk.a[id] = 'f';
  pk.turn = null; dirty = true; pokerNext();
}
function pokerShow() {
  const pk = ses.S.g.pk, live = pk.ord.filter(id => pk.a[id] !== 'f'); pk.turn = null;
  // Nur einer übrig: Er gewinnt, ohne seine Karten zu zeigen. Sonst werden die Karten aufgedeckt und die fünf Tischkarten kommen.
  if (live.length < 2) { pokerSettle(); return; }
  pk.st = 'show'; setPhase('gpk', 3000);
}
function pokerSettle() {
  const pk = ses.S.g.pk, H = ses.H, live = pk.ord.filter(id => pk.a[id] !== 'f'), val = {}, nm = {}, net = {};
  if (live.length > 1) live.forEach(id => { val[id] = evalHand(pk.hc[id].concat(H.pkBoard)); nm[id] = handName(val[id]); });
  const r = payout(pk.put, live, val, pk.ord);
  pk.ord.forEach(id => { const got = (r.win[id] || 0) + (r.back[id] || 0); pk.ch[id] += got; net[id] = got - pk.put[id]; });
  pk.res = { net, nm, win: Object.keys(r.win), solo: live.length < 2 ? 1 : 0 }; pk.st = 'win';
  setPhase('gpk', live.length < 2 ? 5000 : 8000);
}
function pokerTick(over) {
  const S = ses.S, H = ses.H, pk = S.g.pk; if (!pk) return;
  if (pk.st === 'deal') { if (over) pokerNext(); }
  else if (pk.st === 'act') { if (over && pk.turn) pokerAct(pk.turn, false); } // Zeit um: Fold
  else if (pk.st === 'show') {
    if (over) {
      if (pk.bd.length < 5) { pk.bd = H.pkBoard.slice(0, pk.bd.length < 3 ? 3 : pk.bd.length + 1); setPhase('gpk', pk.bd.length < 5 ? 2500 : 3000); }
      else pokerSettle();
    }
  }
  else if (pk.st === 'win' && over) {
    const left = pk.seats.filter(id => pk.ch[id] > 0);
    if (pk.hn < pk.n && left.length > 1) { pokerDeal(); return; }
    // Schluss: Wer die meisten Chips hat, gewinnt die gemeinsame Runde. Bei Gleichstand an der Spitze gewinnt niemand.
    const rank = pk.seats.slice().sort((a, b) => pk.ch[b] - pk.ch[a]), tie = rank.length > 1 && pk.ch[rank[0]] === pk.ch[rank[1]];
    S.p.forEach(p => { p.call = pk.ch[p.id] != null ? pk.ch[p.id] : null; }); pk.st = 'end';
    if (tie) { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 8000); }
    else { S.g.who = rank[0]; S.g.ok = true; S.turn = rank[0]; setPhase('gres', 9000); }
  }
}
function oklch(L, C, hDeg) {
  const h = hDeg * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  if (lin.some(v => v < -0.002 || v > 1.002)) return null;
  return '#' + lin.map(v => { v = Math.max(0, Math.min(1, v)); v = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
}
// Farbe merken: eine Farbe und drei Töne, die alle gleich weit entfernt sind (zweimal im Farbton, einmal in der Helligkeit)
function memoColors() {
  const d = RULES.memoGap;
  for (let n = 0; n < 60; n++) {
    const L = 0.56 + Math.random() * 0.2, C = 0.09 + Math.random() * 0.07, h = Math.random() * 360, dh = d / C * 180 / Math.PI, dl = Math.random() < 0.5 ? d : -d;
    const cols = [oklch(L, C, h), oklch(L, C, h + dh), oklch(L, C, h - dh), oklch(L + dl, C, h)];
    if (cols.every(Boolean) && new Set(cols).size === 4) return cols;
  }
  return ['#4a90d9', '#4a9bd0', '#5a86dd', '#5c9ee6'];
}
function seqMake(n) { let last = -1; return Array.from({ length: n }, () => { let v; do { v = Math.floor(Math.random() * 4); } while (v === last); last = v; return v; }); }
function pickKind() {
  const kinds = Object.keys(RULES.mix); let x = Math.random() * kinds.reduce((t, k) => t + RULES.mix[k], 0);
  for (const k of kinds) { x -= RULES.mix[k]; if (x < 0) return k; }
  return kinds[0];
}
function pickQuestion() {
  const S = ses.S, H = ses.H;
  // Erst die Fragenart nach Gewicht auslosen, dann daraus eine Frage, die auf diesem Gerät noch nicht dran war
  // Die Fragenart gilt für die ganze Runde: Alle bekommen dieselbe Art, nur eine andere Frage
  const kind = H.rkind || pickKind(); H.qid = null;
  S.qa = -1; S.arr = null; H.why = '';
  if (kind === 'gone') {
    // Was fehlt? Sechs Bilder kurz zeigen, dann fehlt eines. Zur Wahl stehen das fehlende und drei, die nie zu sehen waren.
    const ids = Object.keys(OBJ).sort(() => Math.random() - 0.5), show = ids.slice(0, 6), miss = show[Math.floor(Math.random() * 6)];
    const opts = [miss].concat(ids.slice(6, 9)).sort(() => Math.random() - 0.5);
    H.qr = opts.indexOf(miss); S.q = { t: 'gone', f: 'Merk dir die sechs Bilder. Welches fehlt danach?', show, left: show.filter(x => x !== miss).sort(() => Math.random() - 0.5), ids: opts, a: opts.map(x => OBJ[x].n) };
    return;
  }
  if (kind === 'cups') {
    // Hütchenspiel: Der Coin liegt unter einem von drei Bechern, dann werden Plätze getauscht
    const c = Math.floor(Math.random() * 3), n = 5 + Math.floor(Math.random() * 3), sw = []; let pos = c, last = -1;
    for (let i = 0; i < n; i++) { let k; do { k = Math.floor(Math.random() * 3); } while (k === last); last = k; const pair = [[0, 1], [1, 2], [0, 2]][k]; sw.push(pair); if (pos === pair[0]) pos = pair[1]; else if (pos === pair[1]) pos = pair[0]; }
    H.qr = pos; S.q = { t: 'cups', f: 'Unter welchem Becher liegt der Coin?', c, sw, ms: 430 - n * 10, a: ['Links', 'Mitte', 'Rechts'] };
    return;
  }
  if (kind === 'tf') {
    // Zwei Aussagen: jede wahr oder falsch, beide müssen stimmen (drei waren zu schwer)
    const two_ = [draw(AUSSAGEN, 'q-tf'), draw(AUSSAGEN, 'q-tf')];
    H.qr = two_.map(x => !!x.w); S.q = { t: 'tf', f: 'Wahr oder falsch? Beide müssen stimmen.', st: two_.map(x => x.s) };
    return;
  }
  if (kind === 'word') {
    // Buchstabensalat: Buchstaben mischen, bis sie nicht schon richtig liegen. Gewertet wird wie beim Flaggen-Puzzle.
    const q = draw(WOERTER, 'q-word'), L = Array.from(q.w); H.qid = lastDraw; let o; do { o = L.map((_, k) => k).sort(() => Math.random() - 0.5); } while (o.every((k, j) => L[k] === L[j]));
    H.qr = L; S.q = { t: 'flag', f: 'Buchstabensalat: ' + q.k, dir: 't', parts: o.map(k => L[k]) }; S.arr = L.map((_, k) => k);
    return;
  }
  if (kind === 'size') {
    // Größenvergleich: ein Objekt steht fest, das andere wird auf die richtige Größe gezogen
    const z = sizePair(); H.qr = z.r; S.q = { t: 'size', f: 'Zieh ' + OBJ[z.b].akk + ' auf die richtige Größe.', a: z.a, b: z.b };
    return;
  }
  if (kind === 'memo') {
    // Farbe merken: eine Farbe und drei ähnliche Töne
    const cols = memoColors();
    const o = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    H.qr = o.indexOf(0); S.q = { t: 'memo', f: 'Merk dir diese Farbe. Welche war es?', col: cols[0], a: o.map(k => cols[k]) };
    return;
  }
  const q = draw(LISTS[kind], 'q-' + kind); H.qid = lastDraw;
  if (kind === 'flag' || kind === 'brand') {
    // Teile mischen, bis sie nicht schon richtig liegen
    const n = q.c.length; let o; do { o = q.c.map((_, k) => k).sort(() => Math.random() - 0.5); } while (o.every((k, j) => q.c[k] === q.c[j]));
    H.qr = q.c; S.q = { t: 'flag', f: kind === 'flag' ? 'Setz die Flagge ' + q.wo + ' zusammen.' : q.f, dir: kind === 'flag' ? q.dir : q.d || 't', parts: o.map(k => q.c[k]) }; S.arr = q.c.map((_, k) => k);
  } else {
    // Antworten mischen, damit die richtige nicht immer an derselben Stelle steht
    const o = q.a.map((_, k) => k).sort(() => Math.random() - 0.5);
    H.qr = o.indexOf(q.r); S.q = { t: 'mc', f: q.f, a: o.map(k => q.a[k]), e: q.e || '' }; H.why = q.w || '';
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
  do { S.ti++; } while (S.ti < S.order.length && (!byId(S.order[S.ti]) || byId(S.order[S.ti]).out));
  if (S.ti >= S.order.length) { S.turn = null; toScores(6000); return; }
  S.turn = S.order[S.ti]; S.pick = -1; H.ans = {}; pickQuestion();
  // Aufgaben mit viel Zieherei oder Lesestoff bekommen mehr Zeit
  setPhase('quiz', (S.q.t === 'tf' ? 26 : S.q.parts && S.q.parts.length > 4 ? 32 : RULES.quizSecs) * 1000);
}
// Pause (nur Spielleiter): Solange sie läuft, schiebt sich das Ende der Phase mit, bei allen bleibt die Uhr stehen
export function togglePause() { const S = ses.S, H = ses.H; if (!S || !ses.isHost || S.ph === 'lobby' || S.ph === 'end') return; S.pz = S.pz ? 0 : 1; H.pzAt = Date.now(); dirty = true; hooks.ui(); }
function hostSend(now) {
  const S = ses.S, H = ses.H;
  S.left = Math.max(0, H.end - now); ses.deadline = H.end;
  if (dirty || now - lastSent > 600) {
    dirty = false; lastSent = now; send('state', S);
    tab('co-host', JSON.stringify({ S, H, t: now })); // übersteht ein Neuladen der Seite
  }
}
function hostTick() {
  const S = ses.S, H = ses.H; if (!S) return; const now = Date.now();
  if (S.pz) { H.end += now - (H.pzAt || now); H.pzAt = now; hostSend(now); return; }
  const over = now >= H.end, tp = byId(S.turn);
  if (S.ph === 'intro') { if (over) nextRound(); }
  else if (S.ph === 'bet') {
    if (over || S.p.every(p => p.bet != null)) {
      S.p.forEach(p => { if (p.bet == null) { p.bet = Math.min(RULES.minBet, p.sc); p.sc -= p.bet; } });
      // Reihenfolge: jede Runde fängt ein anderer an
      const ids = S.p.filter(p => !p.out).map(p => p.id), k = ids.length ? (S.r - 1) % ids.length : 0;
      S.order = ids.slice(k).concat(ids.slice(0, k)); S.ti = -1; H.rkind = pickKind();
      // Blindrunde: erst kurz aufdecken, was gespielt wird
      setPhase('bint', S.bl ? 6500 : 5000); // Einsätze zeigen, in der Blindrunde dazu das Minispiel aufdecken
    }
  } else if (S.ph === 'quiz') {
    if (over || !tp || tp.ad) {
      const fl = S.q && S.q.t === 'flag', sz = S.q && S.q.t === 'size', tf = S.q && S.q.t === 'tf';
      // Flagge: Läuft die Zeit ab, zählt die Anordnung, die gerade liegt
      S.qa = H.qr; if (H.why && S.q) S.q.why = H.why; S.pick = tp && H.ans[tp.id] != null ? H.ans[tp.id] : fl && isPerm(S.arr) ? S.arr : sz && typeof S.arr === 'number' ? S.arr : -1;
      // Größenvergleich als Einzelfrage (derzeit nicht im Mix): richtig ist, wer höchstens ein Drittel danebenliegt
      if (tp) { tp.ok = tf ? Array.isArray(S.pick) && S.pick.every((v, j) => v === H.qr[j]) : fl ? isPerm(S.pick) && S.pick.every((k, j) => S.q.parts[k] === H.qr[j]) : sz ? S.pick > 0 && Math.abs(Math.log(S.pick / H.qr)) <= Math.log(RULES.sizeTol) : S.pick === H.qr; if (!tp.ok) settleTurn(tp); if (H.qid) qstat(H.qid, tp.ok); }
      setPhase('reveal', 3500);
    }
  } else if (S.ph === 'reveal') {
    if (over) { if (tp && tp.ok) { S.tw = [tp.id]; setPhase('ready', 3000); } else nextTurn(); }
  } else if (S.ph === 'bint') { if (over) nextTurn(); }
  else if (S.ph === 'cask') { if (over) { const p = byId(S.cu && S.cu.who); if (p && !p.out) { p.bet = 0; p.ok = true; S.cu.st = 'go'; S.tw = [p.id]; setPhase('ready', 3500); } else { S.cu = null; beginBet(); } } } // Aufholwürfe kosten nichts und starten von selbst
  else if (S.ph === 'dask') { if (over) { S.du = null; S.turn = null; if (!startCatch()) beginBet(); } }
  else if (S.ph === 'dres') { if (over) beginBet(); }
  else if (S.ph === 'gbid' || S.ph === 'gintro') {
    const alive = S.p.filter(p => !p.out);
    // Nach dem Setzen erfahren alle gleichzeitig, was gespielt wird: kurze Zwischenkarte mit Countdown, dann die Aufgabe.
    // Ansage und Wettduell brauchen das nicht, dort gehört das Setzen schon zum Spiel.
    let go = S.ph === 'gintro' && over;
    if (S.ph === 'gbid' && (over || alive.every(p => p.bet != null))) {
      S.p.forEach(p => { if (p.bet == null) p.bet = 0; p.call = H.calls[p.id] ? H.calls[p.id].n : 0; });
      if (S.g.kind === 'call' || S.g.kind === 'bet') go = true; else setPhase('gintro', RULES.groupIntroSecs * 1000);
    }
    if (go) {
      if (S.g.kind === 'chain') { S.p.forEach(p => { p.gv = false; }); setPhase('gwin', 86400000); }
      else if (S.g.kind === 'est') { S.g.q = H.estQ.f; S.g.u = H.estQ.u || ''; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gest', RULES.estSecs * 1000); }
      else if (S.g.kind === 'order') {
        // Vier Einträge mischen, bis sie nicht schon richtig liegen
        const q = H.ordQ; let o; do { o = [0, 1, 2, 3].sort(() => Math.random() - 0.5); } while (o.every((k, j) => k === j));
        S.g.q = q.f; S.g.items = o.map(k => q.o[k]); H.oa = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gord', 35000);
      }
      else if (S.g.kind === 'puzzle') {
        const n = S.g.pz.c * S.g.pz.r; let o; do { o = Array.from({ length: n }, (_, k) => k).sort(() => Math.random() - 0.5); } while (o.every((k, j) => k === j) || (o.some((k, j) => k === j) && Math.random() < 0.9));
        S.g.pz.perm = o; H.pzWin = null; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gpuz', 120000);
      }
      else if (S.g.kind === 'poker') { S.p.forEach(p => { p.gv = false; p.call = null; }); pokerStart(); }
      else if (S.g.kind === 'find') {
        // Suchbild: Ein Ding wird gezeigt, wer es im Wimmelbild zuerst antippt, gewinnt sofort
        S.g.fd = { seed: Math.floor(Math.random() * 1e9), t: draw(FIND_TARGETS.map(t => ({ t })), 'find').t };
        H.pzWin = null; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gpuz', 60000);
      }
      else if (S.g.kind === 'bet') { S.tw = [S.g.a, S.g.b].filter(id => byId(id)); S.tw.forEach(id => { byId(id).ok = true; }); S.turn = null; setPhase('ready', 4000); }
      else if (S.g.kind === 'count') {
        // Blitzzählen: Ein Bild mit Coins und ein paar Störern blitzt kurz auf, dann schätzen alle die Zahl der Coins
        const n = 9 + Math.floor(Math.random() * 14); H.estQ = { f: 'Wie viele Coins waren zu sehen?', a: n, u: 'Coins' };
        S.g.q = H.estQ.f; S.g.u = 'Coins'; S.g.fl = { seed: Math.floor(Math.random() * 1e9), n, x: 4 + Math.floor(Math.random() * 5) };
        H.est = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gest', RULES.estSecs * 1000);
      }
      else if (S.g.kind === 'seq') {
        // Lichtfolge: Sechs Lichter blinken einmal vor, dann tippen alle nach. Wer am weitesten kommt, gewinnt.
        // Schaffen mehrere die ganze Folge, geht es für sie mit einem Licht mehr weiter (höchstens zehn).
        S.g.sq = seqMake(6); S.g.sqr = 0; S.g.in = null;
        H.st = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gstop', 50000);
      }
      else if (S.g.kind === 'cap') {
        // Sprechblasen: Alle schreiben, was die beiden Figuren im Bild sagen. Danach wird abgestimmt.
        // Drei verschiedene Bilder für alle: Wem zum ersten nichts einfällt, schaltet weiter (nur vorwärts)
        const two = SZENEN.filter(z => !z.f), line = SZENEN.filter(z => z.f === 'cap'), one = SZENEN.filter(z => z.f === 'one');
        // Jede Form einmal, in zufälliger Reihenfolge: zwei Sprechblasen, ein Satz unter dem Bild, eine Sprechblase
        S.g.scs = [draw(two, 'cap2'), draw(line, 'capc'), draw(one, 'cap1')].map(z => SZENEN.indexOf(z)).sort(() => Math.random() - 0.5);
        S.g.caps = null; H.cap = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gcap', 90000);
      }
      else if (S.g.kind === 'map') {
        // Wo liegt das? Alle tippen auf die Karte, der kleinste Abstand gewinnt
        // Mal Städte auf der Deutschlandkarte, mal Länder auf der Europakarte
        S.g.mp = Math.random() < 0.5 ? 'eu' : 'de'; H.mapQ = S.g.mp === 'eu' ? draw(LAENDER, 'mapeu') : draw(ORTE, 'map'); S.g.q = H.mapQ.f; H.mp = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gsz', 30000);
      }
      else if (S.g.kind === 'size') {
        const z = sizePair(); H.szR = z.r; S.g.sz = { a: z.a, b: z.b }; S.g.q = 'Zieh ' + OBJ[z.b].akk + ' auf die richtige Größe.'; H.sz = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gsz', 30000);
      }
      else if (S.g.kind === 'stop') {
        // Countdown von 8 bis 15 Sekunden, sichtbar sind nur die ersten drei Zahlen
        S.g.n = 8 + Math.floor(Math.random() * 8); H.st = {}; S.p.forEach(p => { p.gv = false; p.call = null; }); setPhase('gstop', (S.g.n + 9) * 1000);
      }
      else resolveCalls(alive.filter(p => p.call > 0));
    }
  } else if (S.ph === 'gpk') {
    pokerTick(over);
  } else if (S.ph === 'gord') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      const ok = alive.filter(p => H.oa[p.id] && H.oa[p.id].ok).sort((a, b) => H.oa[a.id].at - H.oa[b.id].at);
      S.g.ans = H.ordQ.o; S.p.forEach(p => { p.call = H.oa[p.id] ? (H.oa[p.id].ok ? 1 : 0) : null; });
      if (ok.length) { S.g.who = ok[0].id; S.g.ok = true; S.turn = ok[0].id; setPhase('gres', 7000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 6000); }
    }
  } else if (S.ph === 'gpuz') {
    // Wer zuerst fertig ist, gewinnt sofort
    if (H.pzWin) { S.g.who = H.pzWin; S.g.ok = true; S.turn = H.pzWin; setPhase('gres', S.g.kind === 'find' ? 8000 : 5000); }
    else if (over || (S.g.kind === 'find' && S.p.filter(p => !p.out).every(p => p.gv))) { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', S.g.kind === 'find' ? 8000 : 4500); }
  } else if (S.ph === 'gsz' && S.g.kind === 'map') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      const q = H.mapQ, km = m => Math.round(Math.hypot((m.lo - q.lo) * Math.cos(q.la * Math.PI / 180) * 111.3, (m.la - q.la) * 111.3));
      const c = alive.filter(p => H.mp[p.id]).sort((a, b) => km(H.mp[a.id]) - km(H.mp[b.id]) || H.mp[a.id].at - H.mp[b.id].at);
      S.g.ans = { lo: q.lo, la: q.la }; S.g.pins = c.map(p => ({ id: p.id, lo: H.mp[p.id].lo, la: H.mp[p.id].la })); S.p.forEach(p => { p.call = H.mp[p.id] ? km(H.mp[p.id]) : null; });
      if (c.length) { S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 9000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 4500); }
    }
  } else if (S.ph === 'gsz') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      const off = p => Math.abs(Math.log(H.sz[p.id].u / H.szR)), c = alive.filter(p => H.sz[p.id]).sort((a, b) => off(a) - off(b) || H.sz[a.id].at - H.sz[b.id].at);
      S.g.ans = H.szR; S.p.forEach(p => { p.call = H.sz[p.id] ? H.sz[p.id].u : null; });
      if (c.length) { S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 8000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 4500); }
    }
  } else if (S.ph === 'gstop' && S.g.kind === 'seq') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      // Die meisten richtigen Lichter gewinnen, bei Gleichstand der Schnellere. Wer keines schafft, gewinnt nicht.
      const inn = S.g.in ? alive.filter(p => S.g.in.includes(p.id)) : alive, n = S.g.sq.length;
      const perfect = inn.filter(p => H.st[p.id] && H.st[p.id].e >= n);
      if (perfect.length > 1 && n < 10) {
        // Verlängerung: nur die Fehlerfreien spielen weiter, mit einem Licht mehr
        S.g.in = perfect.map(p => p.id); S.g.sqr = (S.g.sqr || 0) + 1; S.g.sq = seqMake(n + 1);
        H.st = {}; S.p.forEach(p => { p.gv = !S.g.in.includes(p.id); p.call = null; }); setPhase('gstop', 50000); return;
      }
      const c = inn.filter(p => H.st[p.id] && H.st[p.id].e > 0).sort((a, b) => H.st[b.id].e - H.st[a.id].e || H.st[a.id].at - H.st[b.id].at);
      S.p.forEach(p => { p.call = H.st[p.id] ? clamp(H.st[p.id].e, 0, S.g.sq.length) : null; });
      if (c.length) { S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 7000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 4500); }
    }
  } else if (S.ph === 'gstop') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      const c = alive.filter(p => H.st[p.id]).sort((a, b) => Math.abs(H.st[a.id].e) - Math.abs(H.st[b.id].e) || H.st[a.id].at - H.st[b.id].at);
      S.p.forEach(p => { p.call = H.st[p.id] ? H.st[p.id].e : null; });
      if (c.length) { S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 7000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 4500); }
    }
  } else if (S.ph === 'gcap') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      const c = alive.filter(p => H.cap[p.id]);
      if (!c.length) { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 4500); }
      else if (c.length === 1) { const e = H.cap[c[0].id]; S.g.caps = [{ a: e.a, b: e.b, sc: S.g.scs[e.s], id: c[0].id, v: 0 }]; S.g.solo = 1; S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 8000); }
      else {
        // Gemischt und ohne Namen: Niemand soll wissen, von wem welcher Vorschlag ist. Zu zweit darf man auch für sich stimmen.
        const o = c.slice().sort(() => Math.random() - 0.5); H.capId = o.map(p => p.id); H.cv = {};
        S.g.caps = o.map(p => ({ a: H.cap[p.id].a, b: H.cap[p.id].b, sc: S.g.scs[H.cap[p.id].s] })); S.g.self = S.p.length === 2 ? 1 : 0;
        S.p.forEach(p => { p.gv = false; p.ck = H.capId.indexOf(p.id); }); setPhase('gcv', 45000);
      }
    }
  } else if (S.ph === 'gcv') {
    if (over || S.p.every(p => p.gv)) {
      // Die meisten Stimmen gewinnen. Gleichstand: Zu zweit gibt es keinen Sieger, sonst gewinnt, wer schneller abgegeben hat.
      const n = S.g.caps.map(() => 0); S.p.forEach(p => { const k = H.cv[p.id]; if (k != null && n[k] != null) n[k]++; });
      S.g.caps.forEach((e, k) => { e.id = H.capId[k]; e.v = n[k]; });
      const max = Math.max(...n), top = n.map((v, k) => k).filter(k => n[k] === max);
      let w = null;
      if (max > 0 && top.length === 1) w = top[0];
      else if (max > 0 && !S.g.self) { w = top.sort((a, b) => H.cap[H.capId[a]].at - H.cap[H.capId[b]].at)[0]; S.g.tb = 1; }
      S.p.forEach(p => { p.call = null; });
      if (w != null) { S.g.who = H.capId[w]; S.g.ok = true; S.turn = S.g.who; setPhase('gres', 12000); }
      else { S.g.who = null; S.g.ok = false; S.turn = null; setPhase('gres', 8000); }
    }
  } else if (S.ph === 'gwin') {
    // Wortkette wird am Tisch gespielt. Danach stimmen alle ab, wer gewonnen hat: Mehrheit entscheidet.
    const cnt = {}; S.p.forEach(p => { const v = H.wv[p.id]; if (v) cnt[v] = (cnt[v] || 0) + 1; });
    const ranked = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]), votes = ranked.reduce((t, k) => t + cnt[k], 0);
    if (JSON.stringify(S.g.cnt || {}) !== JSON.stringify(cnt)) { S.g.cnt = cnt; dirty = true; }
    // Wecker: Verlangen ihn alle bis auf einen (der gerade überlegt), laufen 10 Sekunden. Danach klingelt er kurz und ist wieder aus.
    const aliveN = S.p.filter(p => !p.out).length, need = Math.max(1, aliveN - 1);
    if (!S.g.al && (S.g.alv || []).length >= need) { S.g.al = 1; S.g.alv = []; H.end = now + 10000; dirty = true; }
    else if (S.g.al === 1 && now >= H.end) { S.g.al = 2; H.end = now + 3500; dirty = true; }
    else if (S.g.al === 2 && now >= H.end) { S.g.al = 0; H.end = now + 86400000; dirty = true; }
    let w = null;
    // Kein Zeitlimit: Die Runde endet nur durch die Abstimmung (oder wenn der Spielleiter sie abbricht)
    // Sieger ist, wer die Mehrheit aller Stimmen hat, oder nach vollständiger Abstimmung allein vorn liegt.
    // Bei Gleichstand gibt es keinen Sieger: Die Runde wartet, bis jemand seine Stimme ändert.
    const clear = ranked.length && (ranked.length === 1 || cnt[ranked[0]] > cnt[ranked[1]]);
    if (clear && (cnt[ranked[0]] * 2 > S.p.length || votes >= S.p.length)) w = ranked[0];
    const tied = !w && votes >= S.p.length; if (!!S.g.tied !== tied) { S.g.tied = tied; dirty = true; }
    if (w) { S.g.who = w; S.g.ok = true; S.turn = w; setPhase('gres', 4000); }
  } else if (S.ph === 'gest') {
    const alive = S.p.filter(p => !p.out);
    if (over || alive.every(p => p.gv)) {
      // Am nächsten dran gewinnt, bei gleichem Abstand der Schnellere
      const q = H.estQ, c = alive.filter(p => H.est[p.id]).sort((a, b) => Math.abs(H.est[a.id].n - q.a) - Math.abs(H.est[b.id].n - q.a) || H.est[a.id].at - H.est[b.id].at);
      S.g.ans = q.a; S.p.forEach(p => { p.call = H.est[p.id] ? H.est[p.id].n : null; });
      if (!c.length) { refund(); nextRound(); }
      else { S.g.who = c[0].id; S.g.ok = true; S.turn = c[0].id; setPhase('gres', 7000); }
    }
  } else if (S.ph === 'pbid') {
    const a = byId(S.pr.a), b = byId(S.pr.b);
    if (over || (a.bet != null && b.bet != null)) {
      [a, b].forEach(p => { if (p.bet == null) { p.bet = Math.min(RULES.minBet, p.sc); p.sc -= p.bet; } });
      S.p.forEach(p => { p.ad = false; }); S.pr.st = 'q'; setPhase('pq', 25000);
    }
  } else if (S.ph === 'pq') {
    const a = byId(S.pr.a), b = byId(S.pr.b), x = byId(S.pr.x);
    if (over || [a, b, x].every(p => p && p.ad)) {
      if (H.pr.t == null) { [a, b].forEach(p => { p.sc += p.bet || 0; p.gain = 0; }); S.pr.st = 'void'; setPhase('pres', 4500); }
      else {
        const ga = H.pr.g[a.id], gb = H.pr.g[b.id];
        S.pr.t = H.pr.t; S.pr.ga = ga == null ? -1 : ga; S.pr.gb = gb == null ? -1 : gb; S.pr.ok = ga === H.pr.t && gb === H.pr.t;
        if (!S.pr.ok) [a, b].forEach(p => { p.gain = -(p.bet || 0); });
        S.pr.st = 'res'; setPhase('pres', 6500);
      }
    }
  } else if (S.ph === 'pres') {
    if (over) {
      if (S.pr.ok) { S.tw = [S.pr.a, S.pr.b]; S.tw.forEach(id => { byId(id).ok = true; }); setPhase('ready', 3500); }
      else toScores(6000);
    }
  } else if (S.ph === 'gtie') {
    const tied = S.g.tie.map(byId).filter(Boolean);
    if (over || tied.every(p => p.gt)) {
      // Wer nichts Neues abgibt, bleibt bei seiner alten Ansage
      tied.forEach(p => { const t = H.tie[p.id]; if (t) { p.call = t.n; H.calls[p.id] = t; } });
      resolveCalls(tied);
    }
  } else if (S.ph === 'gdo') {
    // Die anderen stimmen ab: Mehrheit entscheidet, bei Gleichstand gilt es als geschafft
    const judges = S.p.filter(p => p.id !== S.g.who); let y = 0, n = 0;
    judges.forEach(p => { if (H.votes[p.id] === true) y++; else if (H.votes[p.id] === false) n++; });
    if (S.g.y !== y || S.g.no !== n) { S.g.y = y; S.g.no = n; dirty = true; }
    let res = null;
    if (y * 2 > judges.length) res = true; else if (n * 2 > judges.length) res = false;
    else if (y + n >= judges.length) res = y >= n; // kein Zeitlimit: entschieden wird nur durch die Stimmen
    if (res !== null) { S.g.ok = res; setPhase('gres', 3500); }
  } else if (S.ph === 'gres') {
    // Der Sieger wählt aus drei ausgelosten Spielen
    if (now >= H.end) { if (S.g.kind === 'bet') toScores(6000); else if (S.g.who) { S.g.opts = pool().slice().sort(() => Math.random() - 0.5).slice(0, 3); setPhase('gpick', 15000); } else toScores(7000); }
  }
  else if (S.ph === 'gpick') { if (over) { const o = S.g.opts || GAME_IDS; pickDone(o[Math.floor(Math.random() * o.length)]); } }
  else if (S.ph === 'gimp') { if (over) groupGo(S.g.pick); }
  else if (S.ph === 'ready') {
    if (over) {
      if (coins()) { S.p.forEach(p => { p.done = !S.tw.includes(p.id); }); setPhase('throw', three() ? 26000 : RULES.throwSecs * 1000); }
      else setPhase('throw', S.balls * 5000 + 8000);
    }
  } else if (S.ph === 'throw') {
    if (coins()) {
      if (now >= H.end + 3000 || S.tw.every(id => { const x = byId(id); return !x || x.done; })) {
        if (S.du) {
          // Mehr Treffer gewinnt, bei gleich vielen die Punkte. Sonst unentschieden und nichts passiert.
          const a = byId(S.du.a), b = byId(S.du.b), st = S.du.stake;
          const w = !a || !b ? null : a.made !== b.made ? (a.made > b.made ? a : b) : a.pts !== b.pts ? (a.pts > b.pts ? a : b) : null;
          if (w) { const l = w === a ? b : a, v = Math.min(st, l.sc); w.sc += v; l.sc -= v; w.gain = v; l.gain = -v; S.du.w = w.id; }
          S.du.st = 'res'; setPhase('dres', 5500);
        }
        else if (S.cu) { const p = byId(S.cu.who); if (p) { S.cu.hits = p.made; const pay = p.made * S.cu.price; p.sc += pay; p.gain = pay; } S.cu.st = 'res'; setPhase('cres', 4000); }
        else if (S.g && S.g.kind === 'bet') betEnd();
        else if (S.g) groupEnd();
        else if (S.pr) { S.tw.forEach(id => settleTurn(byId(id))); toScores(6000); }
        else { settleTurn(tp); setPhase('tres', 3000); }
      }
    }
    else if (now >= H.end + 3000 || S.p.every(p => p.done)) { settle(); toScores(5500); }
  } else if (S.ph === 'tres') { if (over) nextTurn(); }
  else if (S.ph === 'cres') { if (over) beginBet(); }
  else if (S.ph === 'scores') {
    if (over) {
      // Nach der normalen Runde kommt die gemeinsame Runde, danach (einmal pro Partie) die Zweierrunde, dann die nächste Runde
      let started = false;
      if (gameOver()) started = true;
      else if (coins()) {
        if (!S.sg) { S.sg = 1; started = startGroup(); }
        if (!started && S.sg === 1 && !H.test) { S.sg = 2; started = startPair(); }
      }
      if (!started) nextRound();
    }
  }
  hostSend(now);
}

/* ---------- Mitspieler ---------- */
export function joinGame(c) {
  ses.code = c; ses.isHost = false; ses.S = null; ses.H = null; ses.mode = 'game'; ses.joinedAt = Date.now(); lastSent = 0;
  tab('co-join', c); store('co-last', JSON.stringify({ c, t: Date.now() })); enterRoom(c); hooks.ui();
}
function clientTick() {
  const S = ses.S;
  if (ses.mode !== 'game' || ses.isHost || !ses.room) return;
  const now = Date.now(); if (now - lastSent < 800) return; lastSent = now;
  const p = mine();
  if (!S || !p) { send('act', { t: 'join', id: me.id, n: me.name }); return; }
  // Lebenszeichen, damit der Spielleiter weiß, dass dieser Platz besetzt ist
  if (now - lastHb > 2400) { lastHb = now; send('act', { t: 'hb', id: me.id }); }
  if (S.ph === 'bet' && ses.my.bet != null && p.bet == null) send('act', { t: 'bet', id: me.id, r: S.r, v: ses.my.bet });
  if (S.ph === 'gbid' && ses.my.bet != null && p.bet == null) send('act', { t: 'gbid', id: me.id, r: S.r, call: ses.my.call, v: ses.my.bet });
  if (S.ph === 'dask' && S.du && S.du.a === me.id && ses.my.du != null) send('act', { t: 'dyes', id: me.id, r: S.r, v: ses.my.du });
  if (S.ph === 'gtie' && S.g && ses.my.tie && ses.my.tie.k === S.g.tr && !p.gt) send('act', { t: 'gtie', id: me.id, r: S.r, k: S.g.tr, call: ses.my.tie.n });
  if (S.ph === 'gwin' && ses.my.vote != null && !p.gv) send('act', { t: 'gwv', id: me.id, r: S.r, w: ses.my.vote });
  if (S.ph === 'gord' && ses.my.ord != null && !p.gv) send('act', { t: 'gord', id: me.id, r: S.r, o: ses.my.ord });
  if (S.ph === 'gpuz' && ses.my.pz != null && !p.gv) send('act', S.g && S.g.kind === 'find' ? { t: 'gfd', id: me.id, r: S.r, x: ses.my.pz[0], y: ses.my.pz[1] } : { t: 'gpz', id: me.id, r: S.r, a: ses.my.pz });
  if (S.ph === 'gsz' && ses.my.sz != null && !p.gv) send('act', typeof ses.my.sz === 'object' ? { t: 'gsz', id: me.id, r: S.r, lo: ses.my.sz.lo, la: ses.my.sz.la } : { t: 'gsz', id: me.id, r: S.r, u: ses.my.sz });
  if (S.ph === 'gstop' && ses.my.stop != null && !p.gv) send('act', { t: 'gstp', id: me.id, r: S.r, e: ses.my.stop });
  if (S.ph === 'gcap' && ses.my.cap && !p.gv) send('act', { t: 'gcp', id: me.id, r: S.r, a: ses.my.cap.a, b: ses.my.cap.b, s: ses.my.cap.s });
  if (S.ph === 'gpk' && ses.my.pk && S.g && S.g.pk && S.g.pk.st === 'act' && S.g.pk.turn === me.id && S.g.pk.hn === ses.my.pk.h) send('act', { t: 'gpk', id: me.id, r: S.r, h: ses.my.pk.h, a: ses.my.pk.a });
  if (S.ph === 'gimp' && ses.my.imp != null && S.g && S.g.imp && S.g.imp.id === me.id) send('act', { t: 'gimp', id: me.id, r: S.r, g: ses.my.imp });
  if (S.ph === 'gcv' && ses.my.cv != null && !p.gv) send('act', { t: 'gcv', id: me.id, r: S.r, k: ses.my.cv });
  if (S.ph === 'gest' && ses.my.est != null && !p.gv) send('act', { t: 'gest', id: me.id, r: S.r, n: ses.my.est });
  if (S.ph === 'pbid' && ses.my.bet != null && p.bet == null) send('act', { t: 'pbid', id: me.id, r: S.r, v: ses.my.bet });
  if (S.ph === 'pq' && ses.my.ans != null && !p.ad) send('act', { t: 'ppk', id: me.id, r: S.r, i: ses.my.ans });
  if (S.ph === 'gdo' && ses.my.vote != null && !p.gv) send('act', { t: 'gvote', id: me.id, r: S.r, y: ses.my.vote });
  if (S.ph === 'quiz' && S.turn === me.id && ses.my.ans != null && !p.ad) send('act', { t: 'ans', id: me.id, r: S.r, i: ses.my.ans });
  if (S.ph === 'throw' && ses.T && ses.T.k === tkey()) sendRes();
}
export function tick() { if (ses.isHost) hostTick(); clientTick(); }
export function quit() {
  if (ses.mode === 'game' && !ses.isHost) send('act', { t: 'leave', id: me.id });
  if (ses.room) { ses.room.leave(); ses.room = null; }
  tab('co-host', null); tab('co-join', null);
  ses.mode = 'home'; ses.code = null; ses.isHost = false; ses.S = null; ses.H = null; ses.T = null; ses.my = { k: '', bet: null, ans: null, arr: null, call: null, vote: null }; hooks.ui();
}
// Nach jedem neuen Zustand: eigenen Rundenstand anlegen
export function sync() {
  const S = ses.S, p = mine(); if (!S) return;
  const tk = tkey(); let k = (ses.code || '') + ':' + S.m + ':' + S.r + (S.g ? ':g' : S.pr ? ':p' : '') + (S.g && S.g.sqr ? ':s' + S.g.sqr : ''); // mit Raumcode: sonst gilt in einem neuen Raum der Einsatz aus Runde 1 des alten
  if (ses.my.k !== k) ses.my = { k, bet: null, ans: null, arr: null, call: null, vote: null, tie: null, du: null, est: null, ord: null, stop: null, pz: null, sz: null, cap: null, cv: null, pk: null, imp: null };
  if (S.ph === 'throw' && p && (!ses.T || ses.T.k !== tk)) {
    const sits = coins() && !(S.tw || []).includes(me.id); k = tk;
    ses.T = { k, r: S.r, balls: coins() ? (three() ? 3 : 1) : S.balls, thr: 0, made: 0, pts: 0, streak: 0, mu: 0, done: sits };
    hooks.newThrow(sits);
  }
}
// Schlüssel für den Wurfstand: in der Coin-Partie pro Spieler, der dran ist
function tkey() { const S = ses.S; return S.m + ':' + S.r + (coins() ? ':' + (S.g ? 'g' : S.cu ? 'c' : S.du ? 'd' : S.pr ? 'p' : '') + (S.tw || []).join(',') : ''); }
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
export function placeGroupBid(call, v) { const S = ses.S, p = mine(); if (!S || !p || S.ph !== 'gbid' || ses.my.bet != null) return; ses.my.call = clamp(call | 0, 0, 999); ses.my.bet = clamp(v | 0, 1, p.sc); act({ t: 'gbid', r: S.r, call: ses.my.call, v: ses.my.bet }); hooks.ui(); }
export function vote(y) { const S = ses.S; if (!S || S.ph !== 'gdo' || ses.my.vote != null) return; ses.my.vote = !!y; act({ t: 'gvote', r: S.r, y: !!y }); hooks.ui(); }
export function pickGame(g) { const S = ses.S; if (!S || S.ph !== 'gpick') return; act({ t: 'gpick', r: S.r, g }); hooks.ui(); }
export function imposter(g) { const S = ses.S; if (!S || S.ph !== 'gimp' || !S.g || !S.g.imp || S.g.imp.id !== me.id || ses.my.imp != null) return; ses.my.imp = g || ''; act({ t: 'gimp', r: S.r, g: ses.my.imp }); hooks.ui(); }
export function catchAnswer(y) { const S = ses.S; if (!S || S.ph !== 'cask') return; act({ t: 'cyes', r: S.r, y: !!y }); hooks.ui(); }
export function placeTie(call) { const S = ses.S; if (!S || S.ph !== 'gtie' || !S.g || (ses.my.tie && ses.my.tie.k === S.g.tr)) return; ses.my.tie = { k: S.g.tr, n: clamp(call | 0, S.g.tn, 999) }; act({ t: 'gtie', r: S.r, k: S.g.tr, call: ses.my.tie.n }); hooks.ui(); }
export function duelAnswer(v) { const S = ses.S; if (!S || S.ph !== 'dask' || !S.du || S.du.a !== me.id || ses.my.du != null) return; ses.my.du = Math.max(0, v | 0); act({ t: 'dyes', r: S.r, v: ses.my.du }); hooks.ui(); }
export function voteWinner(id) { const S = ses.S; if (!S || S.ph !== 'gwin') return; ses.my.vote = id; act({ t: 'gwv', r: S.r, w: id }); hooks.ui(); }
export function estimate(n) { const S = ses.S; if (!S || S.ph !== 'gest' || ses.my.est != null || !isFinite(n)) return; ses.my.est = Math.round(clamp(+n, 0, 1e9)); act({ t: 'gest', r: S.r, n: ses.my.est }); hooks.ui(); }
export function pairBet(v) { const S = ses.S, p = mine(); if (!S || !p || S.ph !== 'pbid' || ses.my.bet != null) return; ses.my.bet = clamp(v | 0, 1, p.sc); act({ t: 'pbid', r: S.r, v: ses.my.bet }); hooks.ui(); }
export function pairPick(i) { const S = ses.S; if (!S || S.ph !== 'pq' || ses.my.ans != null) return; ses.my.ans = i; act({ t: 'ppk', r: S.r, i }); hooks.ui(); }
export function sendOrder(o) { const S = ses.S; if (!S || S.ph !== 'gord' || ses.my.ord != null) return; ses.my.ord = o.slice(); act({ t: 'gord', r: S.r, o: ses.my.ord }); hooks.ui(); }
export function sendStop(e) { const S = ses.S; if (!S || S.ph !== 'gstop' || ses.my.stop != null) return; ses.my.stop = Math.round(e); act({ t: 'gstp', r: S.r, e: ses.my.stop }); hooks.ui(); }
export function alarm(y, x) { const S = ses.S; if (!S || S.ph !== 'gwin') return; act({ t: 'gal', r: S.r, y: !!y, x: !!x }); hooks.ui(); }
export function cancelGroup() { const S = ses.S; if (!S || !ses.isHost) return; act({ t: 'gx', r: S.r }); hooks.ui(); }
export function pokerMove(allin) { const S = ses.S, pk = S && S.g && S.g.pk; if (!pk || S.ph !== 'gpk' || pk.st !== 'act' || pk.turn !== me.id) return; ses.my.pk = { h: pk.hn, a: allin ? 1 : 0 }; act({ t: 'gpk', r: S.r, h: pk.hn, a: ses.my.pk.a }); hooks.ui(); }
export function sendFind(x, y, hit) { const S = ses.S; if (!S || S.ph !== 'gpuz' || ses.my.pz != null) return; ses.my.pz = [Math.round(x), Math.round(y), hit ? 1 : 0]; act({ t: 'gfd', r: S.r, x: ses.my.pz[0], y: ses.my.pz[1] }); hooks.ui(); }
export function sendPuzzle(a) { const S = ses.S; if (!S || S.ph !== 'gpuz' || ses.my.pz != null) return; ses.my.pz = a.slice(); act({ t: 'gpz', r: S.r, a: ses.my.pz }); hooks.ui(); }
// Größenvergleich: Zwischenstand für die Zuschauer (ohne die eigene Karte neu aufzubauen) und Abgabe in der gemeinsamen Runde
export function sizeLive(u) { const S = ses.S; if (!S || S.ph !== 'quiz' || S.turn !== me.id || ses.my.ans != null) return; act({ t: 'arr', r: S.r, o: u }); }
export function sendPin(lo, la) { const S = ses.S; if (!S || S.ph !== 'gsz' || ses.my.sz != null) return; ses.my.sz = { lo, la }; act({ t: 'gsz', r: S.r, lo, la }); hooks.ui(); }
export function sendSize(u) { const S = ses.S; if (!S || S.ph !== 'gsz' || ses.my.sz != null) return; ses.my.sz = u; act({ t: 'gsz', r: S.r, u }); hooks.ui(); }
export function sendCap(a, b, s) { const S = ses.S; if (!S || S.ph !== 'gcap' || ses.my.cap) return; a = capClean(a); b = capClean(b); if (!a && !b) return; ses.my.cap = { a, b, s: s | 0 }; act({ t: 'gcp', r: S.r, a, b, s: s | 0 }); hooks.ui(); }
export function voteCap(k) { const S = ses.S; if (!S || S.ph !== 'gcv' || ses.my.cv != null) return; ses.my.cv = k; act({ t: 'gcv', r: S.r, k }); hooks.ui(); }
