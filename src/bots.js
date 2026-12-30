// Bots: Mitspieler, die das Handy des Spielleiters steuert. Sie halten sich an dieselben Regeln und schicken dieselben Aktionen
// wie ein Handy (act), nur mit etwas Bedenkzeit. Würfe laufen als echte Würfe im Minispiel (throwBot), damit alle sie sehen.
// Sprechen können sie nicht: Bei Ansage und Wortkette zählen nur Menschen, auch beim Abstimmen.
import { RULES } from './config.js?v=261230-1651';
import { rank, suit } from './poker.js?v=261230-1651';
import { findLayout, findTarget } from './find.js?v=261230-1651';
import { SZENEN } from '../data/szenen.js?v=261230-1651';

export const BOT_NAMES = ['Bot Ada', 'Bot Kurt', 'Bot Ida', 'Bot Rolf', 'Bot Pia', 'Bot Uli', 'Bot Evi', 'Bot Olaf', 'Bot Mia'];
const R = Math.random, rnd = (a, b) => a + R() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[Math.floor(R() * a.length)];
const gauss = () => (R() + R() + R() + R() - 2) * 1.73; // Mittel 0, Streuung 1
// Wie oft liegt ein Bot richtig: leicht, mittel, schwer
const KNOW = [0.75, 0.6, 0.45];
// Stärke eines Bots (p.bs): 1 leicht, 2 mittel, 3 schwer. know = Zuschlag beim Wissen, e = Streuung beim Schätzen und Werfen,
// slow = Bedenkzeit, seq/find = Chance bei Lichtfolge und Suchbild, spam = Drücke pro Sekunde, luck = Treffer und Trostpreis bei nicht gezeigten Würfen
const SKILL = {
  1: { know: -0.22, e: 1.7, slow: 1.25, seq: 0.2, find: 0.5, spam: [3, 5], luck: [0.24, 0.44] },
  2: { know: 0, e: 1, slow: 1, seq: 0.45, find: 0.75, spam: [4, 7.2], luck: [0.42, 0.62] },
  3: { know: 0.22, e: 0.55, slow: 0.75, seq: 0.78, find: 0.93, spam: [6, 9], luck: [0.64, 0.82] }
};
export const BOT_LEVELS = ['', 'leicht', 'mittel', 'schwer'];
const skill = p => SKILL[p.bs] || SKILL[2];
export const botSpread = p => skill(p).e;
const TEXTE = [['Ich hab das im Griff.', 'Hast du nicht.'], ['Montag?', 'Montag.'], ['Wir müssen reden.', 'Bitte nicht jetzt.'], ['Das war so nicht geplant.', 'Welcher Plan?'], ['Steht dir gut.', 'Danke, war im Angebot.'], ['Wo ist die Bedienungsanleitung?', 'Hab ich gegessen.'], ['Ich dachte, du fährst.', 'Ich dachte, du fährst.'], ['Nur gucken, nicht anfassen.', 'Zu spät.'], ['Ist noch Kuchen da?', 'Definiere da.'], ['Fehler 404.', 'Neu starten?']];

const swap2 = o => { const i = Math.floor(R() * o.length); let j; do { j = Math.floor(R() * o.length); } while (j === i); [o[i], o[j]] = [o[j], o[i]]; return o; };
// Antwort auf eine Einzelfrage in der Form, die das Rahmenspiel erwartet
function answerFor(S, H, K) {
  const q = S.q, ok = R() < KNOW[(q.lv || 2) - 1] + K.know - (q.t === 'cups' ? 0.1 : 0);
  if (q.t === 'tf') { const a = H.qr.slice(); if (!ok) { const i = Math.floor(R() * a.length); a[i] = !a[i]; } return a; }
  if (q.t === 'flag') {
    const free = q.parts.map((_, k) => k), o = H.qr.map(c => free.splice(free.findIndex(k => q.parts[k] === c), 1)[0]);
    if (!ok) for (let n = 0; n < 20 && o.every((k, j) => q.parts[k] === H.qr[j]); n++) swap2(o);
    return o;
  }
  if (q.t === 'size') return H.qr * Math.exp(gauss() * 0.3 * K.e);
  if (ok) return H.qr; const n = q.a.length; return (H.qr + ri(1, n - 1)) % n;
}
function answerDelay(q) {
  if (q.t === 'cups') return 1700 + q.sw.length * q.ms + rnd(900, 2200);
  if (q.t === 'gone') return rnd(7500, 11000);
  if (q.t === 'memo') return rnd(4500, 7500);
  if (q.t === 'tf') return rnd(6000, 11000);
  if (q.t === 'flag') return rnd(5000, 9000) + (q.parts || []).length * 500;
  return rnd(4500, 9000);
}
// Blatt bewerten: Paar, hohe Karten und gleiche Farbe machen Mut
function brave(hc, first) { const a = rank(hc[0]), b = rank(hc[1]), hi = Math.max(a, b), lo = Math.min(a, b); const v = (a === b ? 0.55 + a / 30 : hi / 22 + lo / 40) + (suit(hc[0]) === suit(hc[1]) ? 0.06 : 0) + (first ? 0.08 : 0); return R() < v; }

// Was tut dieser Bot in dieser Phase? null = nichts. ms = Bedenkzeit, go = die Aktion (wird erst nach der Zeit berechnet).
function planFor(S, H, p) {
  const g = S.g, r = S.r, K = skill(p), D = (a, b, go) => ({ ms: rnd(a, b), go });
  const people = S.p.some(x => !x.bot && !x.out);
  if (RULES.hold[S.ph]) return p.out ? null : D(people ? 500 : 4500, people ? 1500 : 6000, () => ({ t: 'ok', k: S.pc })); // Schauen nur noch Menschen zu, bleibt Zeit zum Lesen
  switch (S.ph) {
    case 'bet': return p.out ? null : D(1500, 6000, () => ({ t: 'bet', r, v: R() < 0.04 ? p.sc : Math.max(1, Math.round(p.sc * rnd(0.12, 0.45))) }));
    case 'quiz': return S.turn === p.id ? { ms: S.q.t === 'cups' ? answerDelay(S.q) : answerDelay(S.q) * Math.min(1.1, K.slow), go: () => ({ t: 'ans', r, i: answerFor(S, H, K) }) } : null;
    case 'gbid':
      if (p.out) return null;
      if (g.kind === 'call') return D(1500, 5000, () => ({ t: 'gbid', r, call: 0, v: 1 }));
      return D(2500, 7000, () => ({ t: 'gbid', r, call: g.a === p.id || g.b === p.id ? 0 : ri(1, 2), v: Math.max(1, Math.round(p.sc * rnd(0.1, 0.3))) }));
    case 'gest': return p.out ? null : D(g.kind === 'count' ? 6000 : 5000, 13000, () => { const a = H.estQ.a; return { t: 'gest', r, n: Math.max(0, g.yr ? a + gauss() * 14 * K.e : a * (1 + gauss() * K.e * (g.kind === 'count' ? 0.13 : 0.28))) }; });
    case 'gord': return p.out ? null : D(10000 * K.slow, 24000 * K.slow, () => { const o = H.ordQ.o.map(t => g.items.indexOf(t)); return { t: 'gord', r, o: R() < KNOW[(g.lv || 2) - 1] + K.know - 0.1 ? o : swap2(o) }; });
    case 'gpuz':
      if (p.out) return null;
      if (g.kind === 'find') return D(8000 * K.slow, 36000 * K.slow, () => { const q = findTarget(findLayout(g.fd)); return R() < K.find ? { t: 'gfd', r, x: q.x, y: q.base - q.h / 2 } : { t: 'gfd', r, x: q.x > 180 ? 30 : 330, y: q.base > 240 ? 40 : 440 }; });
      { const n = g.pz.c * g.pz.r; return D(n * 3600 * K.slow, n * 6500 * K.slow, () => ({ t: 'gpz', r, a: Array.from({ length: n }, (_, k) => k) })); }
    case 'gsz':
      if (p.out) return null;
      if (g.kind === 'map') { const k = (g.mp === 'eu' ? 3.4 : 0.9) * K.e; return D(4000, 11000, () => ({ t: 'gsz', r, lo: H.mapQ.lo + gauss() * k, la: H.mapQ.la + gauss() * k * 0.7 })); }
      return D(4000, 10000, () => ({ t: 'gsz', r, u: H.szR * Math.exp(gauss() * 0.3 * K.e) }));
    case 'gstop':
      if (p.out || p.gv) return null;
      if (g.kind === 'seq') { const n = g.sq.length; return { ms: (g.sqr ? 2600 : 1000) + n * 600 + n * rnd(450, 700) + 600, go: () => ({ t: 'gstp', r, e: R() < K.seq ? n : Math.max(1, n - ri(1, 3)) }) }; }
      if (g.kind === 'spam') return { ms: 3000 + RULES.spamSecs * 1000 + rnd(100, 700), go: () => ({ t: 'gstp', r, e: Math.round(RULES.spamSecs * rnd(K.spam[0], K.spam[1])) }) };
      { const e = gauss() * 850 * K.e; return { ms: 2200 + g.n * 1000 + e, go: () => ({ t: 'gstp', r, e }) }; }
    case 'gcap': return p.out ? null : D(9000, 20000, () => { const t = pick(TEXTE), s = 0, z = SZENEN[(g.scs || [])[s]] || {}; return { t: 'gcp', r, s, a: t[0], b: z.f ? '' : t[1] }; });
    case 'gcv': return D(4000, 9000, () => { const o = g.caps.map((_, k) => k).filter(k => g.self || H.capId[k] !== p.id); return { t: 'gcv', r, k: pick(o) }; });
    case 'gpk': { const pk = g.pk; return pk && pk.st === 'act' && pk.turn === p.id ? D(2200, 4500, () => ({ t: 'gpk', r, h: pk.hn, a: brave(pk.hc[p.id], !Object.values(pk.a).includes('a')) ? 1 : 0 })) : null; }
    case 'pbid': return S.pr && (S.pr.a === p.id || S.pr.b === p.id) ? D(2000, 5000, () => ({ t: 'pbid', r, v: Math.max(1, Math.round(p.sc * rnd(0.15, 0.5))) })) : null;
    case 'pq': return S.pr && [S.pr.a, S.pr.b, S.pr.x].includes(p.id) ? D(3000, 8000, () => ({ t: 'ppk', r, i: Math.floor(R() * S.pr.o.length) })) : null;
    case 'gpick': return S.turn === p.id ? D(2000, 4000, () => ({ t: 'gpick', r, g: pick(g.opts) })) : null;
    case 'gimp': return g.imp && g.imp.id === p.id ? D(2500, 5000, () => ({ t: 'gimp', r, g: R() < 0.6 ? pick(g.imp.o) : '' })) : null;
    case 'dask': return S.du && S.du.a === p.id ? D(2500, 4500, () => ({ t: 'dyes', r, v: R() < 0.7 ? Math.max(1, Math.round(S.du.max * rnd(0.3, 0.8))) : 0 })) : null;
  }
  return null;
}

// Ausgedachtes Ergebnis, falls der Wurf nicht gezeigt werden kann (der Spielleiter wirft selbst oder hat das Handy weggelegt)
const luck = p => { const x = R(), l = skill(p).luck; return x < l[0] ? { pts: 2, ok: true, mult: 2 } : x < l[1] ? { pts: 1, ok: false, mult: 1 } : null; };
function addThrow(st, res) { st.thr++; if (res) { st.pts += res.pts | 0; if (res.ok) st.made++; st.mu = Math.max(st.mu, Math.round((res.mult || 0) * 2)); } }
function sendThrow(e, id, st, balls) { e.act({ t: 'res', id, r: e.S.r, m: e.S.m, thr: st.thr, made: st.made, pts: st.pts, mu: st.mu, done: st.thr >= balls }); }

function throws(e, B, now) {
  const { S, H } = e, coins = S.mode === 'coins', balls = e.balls, list = S.p.filter(p => p.bot && (coins ? (S.tw || []).includes(p.id) : true));
  if (!list.length) return;
  const stOf = id => B.thr[id] || (B.thr[id] = { thr: 0, made: 0, pts: 0, mu: 0, at: now + rnd(1500, 3500) });
  if (!coins) { // Nur Werfen: Alle werfen gleichzeitig, jeder Bot in seinem eigenen Takt
    for (const p of list) { const st = stOf(p.id); if (st.thr < balls && now >= st.at) { addThrow(st, luck(p)); st.at = now + rnd(2600, 4600); sendThrow(e, p.id, st, balls); } }
    return;
  }
  if (B.run) { if (now - B.run.at > 10000) { const st = stOf(B.run.id); addThrow(st, luck(S.p.find(x => x.id === B.run.id) || {})); sendThrow(e, B.run.id, st, balls); B.run = null; B.next = now + 800; } return; }
  if (now < (B.next || B.t0 + 1000)) return;
  const p = list.find(x => stOf(x.id).thr < balls); if (!p) return; const st = stOf(p.id);
  const todo = list.reduce((n, x) => n + balls - stOf(x.id).thr, 0), left = H.end + 2500 - now;
  // Wirft der Spielleiter gerade selbst, warten die Bots, solange die Zeit für ihre Würfe noch reicht
  if (e.busy()) { if (left > todo * 4500) return; }
  else if (left > 3500 && e.throwBot(p, st.thr)) { B.run = { id: p.id, at: now }; return; }
  addThrow(st, luck(p)); sendThrow(e, p.id, st, balls); B.next = now + 700;
}
// Ein gezeigter Wurf ist fertig: res = { pts, ok, mult } oder null für daneben
export function botThrown(e, id, res) {
  const B = e.H.bt; if (!B || !B.run || B.run.id !== id || e.S.ph !== 'throw') return;
  const st = B.thr[id]; B.run = null; B.next = Date.now() + 900; addThrow(st, res); sendThrow(e, id, st, e.balls);
}
// e: S, H, act (Aktion abschicken), balls (Würfe je Spieler), throwBot(p, n), busy() = Spielleiter wirft selbst
export function botTick(e, now) {
  const { S, H } = e, bots = S.p.filter(p => p.bot); if (!bots.length || S.ph === 'lobby' || S.ph === 'end') return;
  if (!H.bt || H.bt.k !== S.pc) H.bt = { k: S.pc, t0: now, due: {}, thr: {}, run: null, next: 0 };
  const B = H.bt;
  if (S.ph === 'throw') { throws(e, B, now); return; }
  for (const p of bots) {
    if (B.due[p.id] === undefined) { const x = planFor(S, H, p); B.due[p.id] = x ? now + x.ms : null; }
    if (B.due[p.id] === null || now < B.due[p.id]) continue;
    B.due[p.id] = null; const x = planFor(S, H, p); if (x) e.act(Object.assign({ id: p.id }, x.go()));
    if (H.bt !== B || S.pc !== B.k) return; // Die Aktion hat die Phase gewechselt
  }
}
