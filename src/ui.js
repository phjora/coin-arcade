// Oberfläche: Leiste oben und Karten unten. Alles DOM, die Leinwand gehört den Minispielen.
import { $, h, clamp, store } from './util.js?v=261230-1651';
import { audio, sfx, isMuted, buzz, musicOn, musicMood } from './audio.js?v=261230-1651';
import { ses, me, mine, sync, quit, startMatch, rematch, setOpt, placeBet, goOn, introGo, answer, arrange, placeGroupBid, vote, pickGame, imposter, pool, toggleGame, togglePause, catchAnswer, placeTie, duelAnswer, voteWinner, estimate, pairBet, pairPick, sendOrder, sendStop, sendCap, voteCap, cancelGroup, alarm, sendPuzzle, sendFind, pokerMove, sizeLive, sendSize, sendPin, questionStats, groupBet, forceOn, addBot, removeBot, botLevel } from './session.js?v=261230-1651';
import { BOT_LEVELS } from './bots.js?v=261230-1651';
import { RULES, GAME_IDS } from './config.js?v=261230-1651';
import { GAMES, SOON } from './games/index.js?v=261230-1651';
import { OBJ, drawObj, SZ, sizeMax } from './sketch.js?v=261230-1651';
import { FW, FH, findLayout, findHit, drawFind, findName } from './find.js?v=261230-1651';
import { RANKS, SUITS, CATS, suit, rank, evalHand, handName, startHint, HINT } from './poker.js?v=261230-1651';
import { PUZZLE } from '../data/puzzle.js?v=261230-1651';
import { SZENEN } from '../data/szenen.js?v=261230-1651';
import { GRENZE } from '../data/orte.js?v=261230-1651';
import { EUROPA } from '../data/europa.js?v=261230-1651';
import { stats, resetStats, recordMatch, recordQuiz, recordDuel } from './stats.js?v=261230-1651';
import { cloudOk, cloudLink, cloudSync, cloudConnect, cloudUnlink } from './cloud.js?v=261230-1651';
import { confettiRain, fx } from './stage.js?v=261230-1651';

let prac = null;
let ctx = {};
export function bindUI(o) { prac = o.prac; ctx = o; }

// viewAt = seit wann die jetzige Ansicht steht. Wer doppelt tippt, trifft sonst mit dem zweiten Tipp einen Knopf der nächsten Ansicht
// (so kamen in der Lobby Bots dazu, die niemand wollte). Deshalb zählen Knöpfe erst kurz nach dem Wechsel.
let viewAt = 0, lobV = '';
function btn(txt, cls, fn) { const b = h('button', 'btn ' + (cls || ''), txt); b.type = 'button'; b.onclick = () => { audio(); if (performance.now() - viewAt < 350) return; fn(); }; return b; }
/* ---------- Kein Scrollen: Die Karte passt immer ganz auf den Bildschirm ----------
   Reicht der Platz unter der Leiste nicht, wird der Reihe nach gespart: erst die Schrittanzeige und der Abstand in der Tabelle (hud.tight),
   dann das Bild auf der Karte, zuletzt wird der ganze Inhalt verkleinert (cardK). */
let cardK = 1;
const MEDIA = '.mapcv,.fdcv,.szcv,.flcv,.flbox,.pzgrid,.swatch,.spam,.pads';
function fitCard(card, main) {
  if (card.hidden) return; const inn = card.querySelector('.cin'), hud = $('hud'), st = $('stage'); if (!inn || !st.clientHeight) return;
  const room = () => Math.floor(st.clientHeight - (hud.hidden ? 10 : hud.offsetHeight) - parseFloat(getComputedStyle(card).bottom) - (card.offsetHeight - card.clientHeight)), W = card.clientWidth;
  const f = card._fit; if (f && f.W === W && f.r === room() && f.h === inn.offsetHeight && f.n === inn.firstElementChild && f.t === hud.classList.contains('tight')) return;
  const med = inn.querySelector(MEDIA), H = () => inn.offsetHeight, wide = k => { inn.style.width = W / k + 'px'; return H() * k; };
  inn.style.transform = ''; if (med) med.style.width = med.style.height = med.style.maxHeight = ''; if (main) hud.classList.remove('tight');
  let k = 1, r = room(), hh = wide(1);
  if (hh > r && main && !hud.hidden) { hud.classList.add('tight'); r = room(); }
  if (hh > r && med) { const m = med.offsetHeight, w = med.offsetWidth, t = Math.max(m * 0.62, Math.min(m, 90), m - (hh - r)); if (med.tagName === 'CANVAS') med.style.maxHeight = t + 'px'; else if (med.classList.contains('swatch')) med.style.height = t + 'px'; else med.style.width = w * t / m + 'px'; hh = wide(1); }
  if (hh > r) { let lo = 0.4, hi = 1; for (let i = 0; i < 8; i++) { k = (lo + hi) / 2; if (wide(k) <= r) lo = k; else hi = k; } k = lo; hh = wide(k); }
  inn.style.transform = k < 1 ? 'scale(' + k + ')' : ''; card.style.height = Math.min(r, Math.ceil(hh)) + card.offsetHeight - card.clientHeight + 'px'; if (main) cardK = k;
  card._fit = { W, r: room(), h: H(), n: inn.firstElementChild, t: hud.classList.contains('tight'), k };
}
// Ab fünf Einträgen stehen Listen in zwei Spalten (von oben nach unten gelesen)
function cols(ul, n, from) { if (n > (from || 4)) { ul.classList.add('col2'); ul.style.gridTemplateRows = 'repeat(' + Math.ceil(n / 2) + ',auto)'; } return ul; }
// Lösung einer Aufgabe: klein die Einordnung, groß die Antwort, darunter die Begründung
const sol = (k, t, why) => h('div', 'sol', null, [h('span', 'sk', k), h('strong', null, t)].concat(why ? [h('span', 'sw', why)] : []));
function sel(label, opts, val, fn) {
  const s = h('select', 'field'); s.setAttribute('aria-label', label);
  opts.forEach(([v, t]) => { const o = h('option', null, t); o.value = v; if (String(v) === String(val)) o.selected = true; s.append(o); });
  s.onchange = () => fn(s.value); return s;
}
const isCoins = () => ses.S.mode === 'coins';
// Für Neulinge: auf jeder Karte groß, was gerade passiert, und darunter, was man jetzt tun soll
// Große Überschrift der Karte: klein die Einordnung, groß der Name (Minispiel oder Art der gemeinsamen Runde)
const head = (kicker, name) => h('div', 'head', null, [h('span', 'hk', kicker), h('strong', 'hn', name)]);
const ctr = t => h('p', 'ctr', t);
const say = (t, d) => h('div', 'say', null, [h('strong', null, t)].concat(d ? [h('span', null, d)] : []));
const lsel = (label, opts, val, fn) => h('label', 'lbl', null, [h('span', null, label), sel(label, opts, val, fn)]);
const poolName = () => { const P = pool(); return P.length === GAME_IDS.length ? 'alle Minispiele' : P.length < 3 ? P.map(g => GAMES[g].name).join(' + ') : P.length + ' Minispiele'; };

// Zwischenstand, der sich bewegt: erst der alte Stand, dann rutschen die Zeilen auf ihre neuen Plätze und die Coins zählen hoch oder runter
let tableDone = '';
function scoreTable() {
  const S = ses.S, unit = isCoins() ? ' C' : ' P', key = S.c + ':' + S.m + ':' + S.r + ':' + (S.sg || 0) + (S.pr ? 'p' : S.g ? 'g' : ''), ul = cols(h('ol', 'plist'), S.p.length, 5);
  const now = S.p.slice().sort((a, b) => b.sc - a.sc), was = S.p.slice().sort((a, b) => (b.sc - b.gain) - (a.sc - a.gain));
  const mk = (p, i, old) => {
    const out = isCoins() && p.sc <= 0 && !old, g = p.gain || 0;
    const li = h('li', (p.id === me.id ? 'me' : '') + (out ? ' out' : ''), null, [h('span', 'rk', String(i + 1)), h('span', 'nm', p.n + (out ? ' · raus' : '')), h('span', 'mv', ''), h('span', 'gn' + (g < 0 ? ' neg' : ''), old ? '' : (g >= 0 ? '+' : '') + g), h('span', 'pt', (old ? p.sc - g : p.sc) + unit)]);
    li.dataset.id = p.id; return li;
  };
  if (tableDone === key) { now.forEach((p, i) => { const li = mk(p, i, false), o = was.indexOf(p), mv = li.children[2]; if (o > i) { mv.textContent = '▲'; mv.classList.add('up'); } else if (o < i) { mv.textContent = '▼'; mv.classList.add('dn'); } ul.append(li); }); return ul; }
  was.forEach((p, i) => ul.append(mk(p, i, true)));
  setTimeout(() => {
    if (!ul.isConnected) return; tableDone = key;
    const rows = [...ul.children], top = new Map(rows.map(li => [li.dataset.id, li.getBoundingClientRect()]));
    now.forEach((p, i) => {
      const li = rows.find(x => x.dataset.id === p.id), o = was.indexOf(p), g = p.gain || 0, [rk, nm, mv, gn, pt] = li.children;
      ul.append(li); rk.textContent = String(i + 1); gn.textContent = (g >= 0 ? '+' : '') + g;
      if (o > i) { mv.textContent = '▲'; mv.classList.add('up'); } else if (o < i) { mv.textContent = '▼'; mv.classList.add('dn'); }
      if (isCoins() && p.sc <= 0) { li.classList.add('out'); nm.textContent = p.n + ' · raus'; }
      let n = 0; const from = p.sc - g, iv = setInterval(() => { n++; pt.textContent = Math.round(from + g * n / 10) + unit; if (n >= 10) clearInterval(iv); }, 60); // Coins zählen
    });
    [...ul.children].forEach(li => { const o = top.get(li.dataset.id), q = li.getBoundingClientRect(), dx = (o.left - q.left) / cardK, dy = (o.top - q.top) / cardK; if (dx || dy) { li.style.transition = 'none'; li.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; li.style.zIndex = dy > 0 ? 2 : 1; requestAnimationFrame(() => requestAnimationFrame(() => { li.style.transition = 'transform .7s steps(10)'; li.style.transform = ''; })); } });
    if (now.some((p, i) => was.indexOf(p) !== i)) sfx.right(); else sfx.beep();
  }, 1500);
  return ul;
}
const KINDS = { call: 'Ansage', chain: 'Wortkette', est: 'Schätzfrage', order: 'Reihenfolge', stop: 'Stoppuhr', puzzle: 'Puzzle', size: 'Größenvergleich', bet: 'Wettduell', map: 'Wo liegt das?', count: 'Blitzzählen', seq: 'Lichtfolge', cap: 'Sprechblasen', spam: 'Spammen', find: 'Suchbild', poker: 'Mini-Poker' };
function ranking(showGain, crown, moves) {
  const S = ses.S, ul = cols(h('ol', 'plist'), ses.S.p.length, 5), unit = isCoins() ? ' C' : ' P';
  S.p.slice().sort((a, b) => b.sc - a.sc).forEach((p, i) => {
    const li = h('li', (crown && i === 0 ? 'top ' : '') + (p.id === me.id ? 'me' : '') + (isCoins() && p.sc <= 0 ? ' out' : ''), null, [h('span', 'rk', String(i + 1)), h('span', 'nm', p.n + (isCoins() && p.sc <= 0 ? ' · raus' : ''))]);
    if (moves) li.append(h('span', 'mv' + (p.rk0 && p.rk < p.rk0 ? ' up' : p.rk0 && p.rk > p.rk0 ? ' dn' : ''), p.rk0 && p.rk < p.rk0 ? '▲' : p.rk0 && p.rk > p.rk0 ? '▼' : ''));
    if (showGain) li.append(h('span', 'gn' + (p.gain < 0 ? ' neg' : ''), (p.gain >= 0 ? '+' : '') + p.gain));
    li.append(h('span', 'pt', p.sc + unit)); ul.append(li);
  });
  return ul;
}
function share(b) {
  const url = location.origin + location.pathname + '?c=' + ses.code;
  if (navigator.share) navigator.share({ title: document.title, text: 'Spielcode ' + ses.code.toUpperCase(), url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { b.textContent = 'Link kopiert'; }).catch(() => {});
}

const C = n => n + (n === 1 ? ' Coin' : ' Coins');
// Balken oben in der Karte: gelb, wenn ich dran bin, sonst gedämpft mit dem Namen des Aktiven
// Banner für alles, was alle zur selben Zeit machen (im Gegensatz zu „einer ist dran, die anderen schauen zu“)
// Topf: Einsätze aus einer gemeinsamen Runde ohne Sieger. Kasten mit Betrag und Erklärung.
// Was ein Wurf um den Topf bringt, aus der Gewinnzeile des Minispiels übersetzt
const potOdds = g => g.odds.replace('×2', 'ganzer Topf').replace('×1,5', '¾ vom Topf').replace('×1', 'halber Topf') + ' · Daneben: halber Einsatz zurück';
// Kurzfassung für die Leiste beim Werfen
const potOddsShort = g => g.odds.replace('×2', 'alles').replace('×1,5', '¾').replace('×1', '½');
const inPot = () => { const S = ses.S; return !!S.g && S.g.kind !== 'bet'; };
// Schwierigkeit als Text mit Punkten
const LV = ['', 'leicht ●○○', 'mittel ●●○', 'schwer ●●●'];
const lvTag = (lv, why) => h('p', 'lvtag l' + lv, null, [h('b', null, LV[lv]), why ? h('span', null, why) : null].filter(Boolean));
const potBox = (n, txt) => h('div', 'potbox', null, [h('span', 'potico', '◉'), h('span', 'potn', C(n)), h('span', 'pott', txt)]);
// Fuß der Ergebniskarte einer gemeinsamen Runde: Topf für den Sieger, was ich zurückbekomme, was jetzt im Topf liegt
// (der Topf selbst steht oben in der Tabelle, deshalb hier nur ein Satz)
function gresFoot(kids, w, picks) {
  const S = ses.S, g = S.g, p = mine(), mineW = !!w && w.id === me.id, pk = picks || w;
  if (p && p.gb != null) kids.push(h('p', p.gb > 0 ? 'good' : 'bad', p.gb > 0 ? 'Du lagst auch richtig: ' + C(p.gb) + ' (halber Einsatz) zurück.' : 'Dein Einsatz (' + C(p.stk || 0) + ') bleibt im Topf.'));
  if (!pk) { kids.push(h('p', 'bad', 'Kein Sieger.' + (S.jp > 0 ? ' ' + C(S.jp) + ' bleiben im Topf für die nächste gemeinsame Runde.' : ''))); return; }
  const who = pk.id === me.id ? 'Du suchst' : pk.n + ' sucht';
  kids.push(h('p', w ? 'good' : 'bad', w ? who + ' gleich das Spiel aus und ' + (mineW ? 'wirfst' : 'wirft') + ' um ' + (S.jp > 0 ? C(S.jp) : 'den Topf') + '.' : 'Die anderen werfen um ' + (S.jp > 0 ? C(S.jp) : 'den Topf') + '. ' + who + ' das Spiel aus.'));
}
const resBar = () => h('div', 'turnbar all', 'Ergebnis · ' + (KINDS[ses.S.g.kind] || ''));
const simBar = label => h('div', 'turnbar all sim', null, [h('span', 'simtag', 'Alle gleichzeitig'), h('span', null, label)]);
function turnBar() { const tp = turnP(); return myTurn() ? h('div', 'turnbar mine', '▶ Du bist dran') : h('div', 'turnbar', null, [h('span', 'simtag', 'Nacheinander'), h('span', null, 'Zuschauen · ' + (tp ? tp.n : '?') + ' ist dran')]); }
const turnP = () => ses.S.p.find(x => x.id === ses.S.turn);
const myTurn = () => ses.S.turn === me.id;

/* ---------- Münzeinwurf: Coins in den Automaten ziehen ---------- */
let betVal = 0, betKey = '', betBuilt = '';
// Blindrunde: nach dem Setzen wird aufgedeckt, welches Minispiel kommt
// Nach dem Setzen: Alle Einsätze stehen noch einmal groß da, bevor es losgeht. In der Blindrunde wird hier das Minispiel aufgedeckt.
function buildBlind(kids) {
  const S = ses.S, g = GAMES[S.game];
  kids.push(head(S.bl ? 'Blindrunde aufgedeckt' : 'Runde ' + S.r + ' von ' + S.n + ' · Minispiel', g.name), h('p', 'small ctr', g.odds));
  // Wer anfängt, steht groß da; darunter alle in der Reihenfolge, in der sie drankommen, mit ihrem Einsatz
  const ord = (S.order || []).map(id => S.p.find(x => x.id === id)).filter(Boolean), first = ord[0];
  if (first) kids.push(h('div', 'starter' + (first.id === me.id ? ' me' : ''), null, [h('span', 'st1', 'Es beginnt · kleinster Einsatz zuerst'), h('span', 'st2', first.id === me.id ? 'Du' : first.n)]));
  // Dazu die Tabelle: Platz und Coins vor dem Setzen
  const was = x => x.sc + (x.bet || 0), tab = S.p.slice().sort((a, b) => was(b) - was(a));
  const many = ord.length > 4, ol = cols(h('ol', 'plist tight bets order'), ord.length);
  ord.forEach((x, i) => ol.append(h('li', (x.id === me.id ? 'me' : '') + (i === 0 ? ' first' : ''), null, [h('span', 'no', String(i + 1)), h('span', 'nm', null, [x.id === me.id ? 'Du' : x.n, h('small', null, (many ? '' : 'Platz ' + (tab.findIndex(y => was(y) === was(x)) + 1) + ' · Frage ') + (LV[x.lv] || ''))]), h('span', 'pt', many ? String(x.bet || 0) : 'setzt ' + C(x.bet || 0))])));
  kids.push(ol, h('p', 'small ctr', 'Je mehr Coins jemand hat, desto schwerer ist seine Frage.'));
}
// Anleitung vor der ersten Runde: drei Schritte, die sich in jeder Runde wiederholen
function buildIntro(kids) {
  const S = ses.S, host = S.p[0], step = (n, t, d) => h('li', null, null, [h('span', 'no', String(n)), h('div', null, null, [h('strong', null, t), h('span', null, d)])]);
  kids.push(h('div', 'turnbar all', 'So läuft das Spiel'));
  kids.push(ctr(S.n + ' Runden. Wer am Ende die meisten Coins hat, gewinnt.'));
  kids.push(h('ol', 'howto', null, [
    step(1, 'Setzen', 'Coins einwerfen.'),
    step(2, 'Frage', 'Falsch: Einsatz weg.'),
    step(3, 'Wurf', 'Treffer: Einsatz verdoppelt.')
  ]));
  kids.push(h('p', 'small', 'Dazwischen: eine Aufgabe für alle, jeder legt ' + stake() + ' in den Topf. Je mehr Coins du hast, desto schwerer die Fragen. Wer 0 Coins hat, ist raus.'));
  kids.push(ses.isHost ? btn('Los geht’s', '', introGo) : h('p', null, (host ? host.n : 'Der Spielleiter') + ' startet gleich.'));
}
function buildBet(kids, p) {
  const S = ses.S;
  kids.push(head('Runde ' + S.r + ' von ' + S.n + ' · ' + (S.bl ? 'Blindrunde' : 'Minispiel'), S.bl ? 'Geheim' : GAMES[S.game].name));
  if (!p) { kids.push(h('p', null, 'Du schaust zu.')); return; }
  if (p.out) { kids.push(h('h2', null, 'Du bist raus'), h('p', 'bad', 'Keine Coins mehr. Ab jetzt schaust du zu.')); return; }
  if (p.bet != null || ses.my.bet != null) {
    kids.push(h('h2', 'ctr', 'Gesetzt: ' + C(p.bet != null ? p.bet : ses.my.bet)), ctr('Warte auf die anderen …'));
    return;
  }
  kids.push(h('h2', 'ctr', 'Wie viel setzt du?'));
  machine(kids, p, placeBet, '');
}
// Der Automat mit Einwurf. onStart bekommt den Einsatz.
function machine(kids, p, onStart, note) {
  const S = ses.S;
  if (betKey !== ses.my.k) { betKey = ses.my.k; betVal = 0; }
  betBuilt = ses.my.k;
  const have = p.sc; betVal = clamp(betVal, 0, have);
  // Automatenfront: Lampenreihe, Leuchtschrift, Anzeige, Metallplatte mit Schlitz und unten die Rückgabeklappe
  const led = h('div', 'led'), slit = h('span', 'slit'), slot = h('div', 'slot', null, [h('i'), h('i'), h('i'), h('i'), slit, h('span', 'slbl', 'Coins')]), hint = h('span', null, 'Münzen antippen');
  const lamps = h('div', 'lamps', null, Array.from({ length: 12 }, () => h('b'))), hatch = h('div', 'hatch');
  const mach = h('div', 'machine', null, [lamps, h('div', 'marq', null, [hint]), h('div', 'mmid', null, [h('div', 'mleft', null, [h('span', 'mlabel', 'Einsatz'), led]), slot]), hatch]);
  const purse = h('p', 'purse'), tray = h('div', 'tray');
  const start = btn('Einsatz bestätigen', '', () => { if (betVal >= 1) { sfx.go(); onStart(betVal); } });
  const back = btn('Zurücknehmen', 'ghost', () => {
    if (!betVal) return;
    // Die Coins purzeln unten aus der Klappe
    const n = Math.min(8, Math.max(1, Math.round(betVal / Math.max(1, have) * 8)));
    for (let i = 0; i < n; i++) setTimeout(() => { if (!hatch.isConnected) return; const m = h('span', 'minicoin'); m.style.left = (10 + Math.random() * 78) + '%'; hatch.append(m); setTimeout(() => m.remove(), 380); }, i * 70);
    betVal = 0; sfx.payout(); buzz([12, 40, 12, 40, 12]); upd();
  });
  const coinsEl = [];
  function upd() {
    led.textContent = String(betVal).padStart(3, '0'); purse.textContent = 'Du hast noch ' + C(have - betVal);
    coinsEl.forEach(c => { c.el.disabled = c.v > have - betVal; });
    start.disabled = betVal < 1; start.classList.toggle('pulse', betVal >= 1);
    const allin = betVal >= have && have > 0, lit = betVal ? Math.max(1, Math.round(betVal / have * 12)) : 0;
    hint.textContent = allin ? 'Alles gesetzt!' : betVal >= 1 ? 'Mehr – oder bestätigen' : 'Münzen antippen';
    [...lamps.children].forEach((b, i) => b.classList.toggle('on', i < lit)); mach.classList.toggle('allin', allin);
  }
  const overSlot = e => { const r = mach.getBoundingClientRect(); return e.clientX > r.left - 16 && e.clientX < r.right + 16 && e.clientY > r.top - 16 && e.clientY < r.bottom + 16; };
  function insert(g, v) {
    // Der Coin fliegt über den Schlitz, dreht sich hochkant und fällt hinein
    const r = slit.getBoundingClientRect(), q = g.getBoundingClientRect(), dx = r.left + r.width / 2 - (q.left + q.width / 2), cy = q.top + q.height / 2; buzz(20);
    const at = (y, flat, op) => ({ transform: 'translate(' + dx + 'px,' + (y - cy) + 'px)' + (flat ? ' scaleX(.15)' : ''), opacity: op == null ? 1 : op });
    const land = () => {
      g.remove(); if (v > have - betVal || !led.isConnected) return;
      betVal += v; if (betVal >= have) sfx.jackpot(); else sfx.coin(); buzz(betVal >= have ? [30, 40, 60] : [15, 30, 25]);
      slot.classList.add('hit'); mach.classList.add('thud'); led.classList.add('bump'); setTimeout(() => { slot.classList.remove('hit'); mach.classList.remove('thud'); led.classList.remove('bump'); }, 180); upd();
    };
    const top = r.top - q.height / 2 - 6;
    try {
      g.animate([{ transform: 'translate(0,0)' }, at(top), at(top, true), at(r.top + r.height / 2, true), at(r.bottom, true, 0)], { duration: 440, easing: 'steps(14)', fill: 'forwards' });
      setTimeout(() => sfx.slot(), 290); setTimeout(land, 450); // Zeitgeber statt Animationsende, damit der Coin auch zählt, wenn die Animation stockt
    } catch (e) { setTimeout(land, 200); }
  }
  [1, 5, 10, 25, 50].filter(v => v <= Math.max(1, S.start)).forEach(v => {
    const b = h('button', 'coin', String(v)); b.type = 'button'; b.setAttribute('aria-label', v + ' Coins einwerfen');
    let g = null;
    const place = e => { g.el.style.left = (e.clientX - g.ox) + 'px'; g.el.style.top = (e.clientY - g.oy) + 'px'; };
    const drop = () => { if (g) { g.el.remove(); g = null; } b.classList.remove('lift'); mach.classList.remove('aim', 'over'); };
    b.onpointerdown = e => {
      if (b.disabled || g) return; audio(); try { b.setPointerCapture(e.pointerId); } catch (_) {}
      const r = b.getBoundingClientRect(), el = b.cloneNode(true);
      el.className = 'coin ghost'; el.style.width = r.width + 'px'; el.style.height = r.height + 'px';
      g = { el, ox: e.clientX - r.left, oy: e.clientY - r.top, x0: e.clientX, y0: e.clientY, moved: false };
      place(e); document.body.append(el); b.classList.add('lift'); mach.classList.add('aim'); buzz(8);
    };
    b.onpointermove = e => { if (!g) return; if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 8) g.moved = true; place(e); const ov = overSlot(e); if (ov && !mach.classList.contains('over')) { buzz(10); sfx.tick(); } mach.classList.toggle('over', ov); };
    b.onpointerup = e => {
      if (!g) return; const el = g.el, hit = !g.moved || overSlot(e); g = null; b.classList.remove('lift'); mach.classList.remove('aim', 'over');
      if (hit) insert(el, v); else el.remove(); // Antippen wirft die Münze auch ein
    };
    b.onpointercancel = drop;
    coinsEl.push({ el: b, v }); tray.append(b);
  });
  upd();
  kids.push(mach, purse, tray, h('div', 'row', null, [back, start]));
  if (note) kids.push(h('p', 'small', note));
}
/* ---------- Gemeinsame Runde: ansagen, setzen, aufzählen, abstimmen ---------- */
let gCall = null, gKey = '', tieKey = '', estVal = null, ordKey = '', ordArr = [0, 1, 2, 3], ordSel = -1, pzKey = '', pzArr = [], pzSel = -1, stopKey = '', stopT0 = 0, stopIv = 0, flKey = '', flT0 = 0, sqKey = '', sqT0 = 0, sqN = 0, sqOk = 0, capKey = '', capA = '', capB = '', capSel = -1, capStep = 0;
const secs = ms => (ms >= 0 ? '+' : '−') + (Math.abs(ms) / 1000).toFixed(2).replace('.', ',') + ' s';
// Größenvergleich: links steht das feste Objekt, rechts wird das andere durch Ziehen größer oder kleiner.
// u = Höhe rechts geteilt durch Höhe links. truth = echtes Verhältnis (nur bei der Auflösung).
let szVal = 1, szKey = '', szSent = 0;
const meters = h_ => h_ < 1 ? String(Math.round(h_ * 1000) / 10).replace('.', ',') + ' cm' : (h_ < 10 ? String(h_).replace('.', ',') : Math.round(h_)) + ' m';
// Karten in Pixeln: Deutschland (Städte) und Europa (Länder). o.map: welche Karte, o.pin: eigener Tipp, o.onPin: Karte ist antippbar,
// o.ans: Lösung, o.pins: alle Tipps mit Namen
const mk = (lo0, lo1, la1, la0, kx, cols, polys) => { const w = (lo1 - lo0) * kx, h = la0 - la1; return { lo0, la0, kx, cols, rows: Math.round(cols * h / w), w, h, polys, grid: null }; };
const MAPS = { de: mk(5.5, 15.4, 47.0, 55.2, 0.63, 40, [GRENZE]), eu: mk(-11.5, 42.5, 34.2, 71.6, 0.6, 96, EUROPA) };
let mapVal = null, mapKey = '';
function landGrid(MAP) {
  if (MAP.grid) return MAP.grid;
  const hit = (P, lo, la) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [x1, y1] = P[i], [x2, y2] = P[j]; if ((y1 > la) !== (y2 > la) && lo < (x2 - x1) * (la - y1) / (y2 - y1) + x1) c = !c; } return c; };
  const inside = (lo, la) => MAP.polys.some(P => hit(P, lo, la));
  MAP.grid = [];
  for (let r = 0; r < MAP.rows; r++) { const row = []; for (let c = 0; c < MAP.cols; c++) row.push(inside(MAP.lo0 + (c + 0.5) / MAP.cols * MAP.w / MAP.kx, MAP.la0 - (r + 0.5) / MAP.rows * MAP.h)); MAP.grid.push(row); }
  return MAP.grid;
}
function mapCanvas(o) {
  const MAP = MAPS[o.map] || MAPS.de;
  const cv = document.createElement('canvas'), CS = MAP.cols > 60 ? 7 : 12, W = MAP.cols * CS, H = MAP.rows * CS; cv.width = W; cv.height = H; cv.className = 'mapcv' + (o.onPin ? ' live' : '') + (o.ans ? ' res' : '');
  const g = cv.getContext('2d'), grid = landGrid(MAP), X = lo => (lo - MAP.lo0) * MAP.kx / MAP.w * W, Y = la => (MAP.la0 - la) / MAP.h * H;
  const dot = (lo, la, fill, edge, r) => { const x = Math.round(X(lo)), y = Math.round(Y(la)); g.fillStyle = edge; g.fillRect(x - r - 3, y - r - 3, 2 * r + 6, 2 * r + 6); g.fillStyle = fill; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const paint = pin => {
    g.clearRect(0, 0, W, H);
    for (let r = 0; r < MAP.rows; r++) for (let c = 0; c < MAP.cols; c++) if (grid[r][c]) {
      const edge = !(grid[r - 1] && grid[r - 1][c]) || !(grid[r + 1] && grid[r + 1][c]) || !grid[r][c - 1] || !grid[r][c + 1];
      g.fillStyle = edge ? '#2de2e6' : (r + c) % 2 ? '#2a2466' : '#2e2870'; g.fillRect(c * CS, r * CS, CS, CS);
    }
    if (o.ans) {
      (o.pins || []).forEach(q => { if (q.win) { g.strokeStyle = '#f9f871'; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(X(q.lo), Y(q.la)); g.lineTo(X(o.ans.lo), Y(o.ans.la)); g.stroke(); g.setLineDash([]); } });
      (o.pins || []).forEach(q => {
        dot(q.lo, q.la, q.me ? '#f9f871' : '#f4f1ff', '#0d0b1e', 6);
        g.font = '700 20px Rubik, system-ui, sans-serif'; g.textBaseline = 'middle'; const tw = g.measureText(q.n).width, x = X(q.lo) + 14 + tw > W ? X(q.lo) - 14 - tw : X(q.lo) + 14;
        g.fillStyle = 'rgba(13,11,30,.8)'; g.fillRect(x - 3, Y(q.la) - 13, tw + 6, 26); g.fillStyle = q.me ? '#f9f871' : '#f4f1ff'; g.fillText(q.n, x, Y(q.la) + 1);
      });
      dot(o.ans.lo, o.ans.la, '#ff2e88', '#f9f871', 8);
    } else if (pin) dot(pin.lo, pin.la, '#f9f871', '#ff2e88', 7);
  };
  paint(o.pin);
  if (o.onPin) {
    let down = false;
    const set = e => { const r = cv.getBoundingClientRect(), lo = MAP.lo0 + clamp((e.clientX - r.left) / r.width, 0, 1) * MAP.w / MAP.kx, la = MAP.la0 - clamp((e.clientY - r.top) / r.height, 0, 1) * MAP.h; paint({ lo, la }); o.onPin(lo, la); };
    cv.onpointerdown = e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (_) {} audio(); buzz(10); set(e); };
    cv.onpointermove = e => { if (down) set(e); };
    cv.onpointerup = cv.onpointercancel = () => { down = false; };
  }
  return cv;
}
// Größenvergleich, solange getippt wird: a steht fest, b wird gezogen
function sizeCanvas(a, b, u, o) {
  const c = document.createElement('canvas'), W = 320, H = 250, D = 2, base = 222, HA = SZ.a, XB = 232, top = sizeMax(b), vmin = 14 / HA, vmax = top / HA; c.width = W * D; c.height = H * D; c.className = 'szcv' + (o.live ? ' live' : '');
  const g = c.getContext('2d');
  const paint = v => {
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(45,226,230,.5)'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(8, base + 0.5); g.lineTo(W - 8, base + 0.5); g.stroke(); g.setLineDash([]);
    const hb = clamp(HA * v, 14, top); drawObj(g, a, 86, base, HA, '#f4f1ff', 2); drawObj(g, b, XB, base, hb, '#ff2e88', 2);
    if (o.live) { // Griff: Linie an der Oberkante mit Pfeilen
      const y = base - hb; g.strokeStyle = '#f9f871'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(170, y); g.lineTo(300, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#f9f871'; g.beginPath(); g.moveTo(304, y - 9); g.lineTo(310, y - 2); g.lineTo(298, y - 2); g.closePath(); g.fill(); g.beginPath(); g.moveTo(304, y + 9); g.lineTo(310, y + 2); g.lineTo(298, y + 2); g.closePath(); g.fill();
    }
    g.font = '500 11px Rubik,system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#f4f1ff'; g.fillText(OBJ[a].n, 84, 240, 148); g.fillStyle = '#ff5fa2'; g.fillText(OBJ[b].n, XB, 240, 148);
  };
  paint(clamp(u, vmin, vmax));
  if (o.live) {
    let on = false; const set = e => { const r = c.getBoundingClientRect(), y = (e.clientY - r.top) / r.height * H, v = clamp((base - y) / HA, vmin, vmax); paint(v); o.onChange(v); };
    c.onpointerdown = e => { audio(); on = true; try { c.setPointerCapture(e.pointerId); } catch (_) {} set(e); };
    c.onpointermove = e => { if (on) set(e); };
    c.onpointerup = c.onpointercancel = () => { on = false; };
  }
  return c;
}
// Abweichung in Worten: v = Tipp, t = richtiges Verhältnis
const sizeOff = (v, t) => { const d = Math.round((v / t - 1) * 100); return d === 0 ? 'genau richtig' : Math.abs(d) + ' % zu ' + (d > 0 ? 'groß' : 'klein'); };
// Auflösung: links das feste Objekt a, daneben das gesuchte b in echter Größe, beide im selben Maßstab und so groß wie möglich, daneben für jeden Tipp eine Linie auf der getippten Höhe mit Namen.
// tips = [{ n, v, win, me }]. Weit entfernte Tipps landen mit Pfeil am Bildrand, damit die übrigen gut zu unterscheiden bleiben.
function sizeResult(a, b, truth, tips) {
  const n = tips.length, W = 320, H = Math.max(250, n * 19 + 60), D = 2, base = H - 26, full = base - 16; const c = document.createElement('canvas'); c.width = W * D; c.height = H * D; c.className = 'szcv';
  const g = c.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
  const top = clamp(Math.max(1.12, ...tips.map(q => q.v / truth * 1.04)), 1.12, 1.9), hT = Math.min(full / top, full * truth, 166 / (OBJ[b].w + OBJ[a].w / truth)), hA = hT / truth, yOf = v => base - Math.min(full, hT * v / truth), X1 = 190, X2 = 214, gapX = Math.max(8, (X1 - 4 - hT * OBJ[b].w - hA * OBJ[a].w) / 3), xA = 4 + gapX + hA * OBJ[a].w / 2, xB = X1 - gapX - hT * OBJ[b].w / 2;
  g.strokeStyle = 'rgba(45,226,230,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, base + 0.5); g.lineTo(X1, base + 0.5); g.stroke();
  drawObj(g, a, xA, base, hA, '#f4f1ff', 2); drawObj(g, b, xB, base, hT, '#ff2e88', 2.2);
  // Schilder von oben nach unten so verteilen, dass sie sich nicht überdecken
  const ls = tips.map(q => ({ q, y: yOf(q.v), over: hT * q.v / truth > full })).concat([{ real: 1, y: yOf(truth) }]).sort((p, r) => p.y - r.y || (p.real ? 1 : -1)), gap = Math.min(21, (base - 12) / ls.length);
  ls.forEach((l, i) => { l.ty = Math.max(l.y, i ? ls[i - 1].ty + gap : 11); }); for (let i = ls.length - 1, m = base - 8; i >= 0; i--) { ls[i].ty = Math.min(ls[i].ty, m); m = ls[i].ty - gap; }
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const order = l => l.real ? 2 : l.q.win ? 1 : 0;
  ls.slice().sort((p, r) => order(p) - order(r)).forEach(l => {
    const col = l.real ? '#f9f871' : l.q.win ? '#8cff9e' : l.q.me ? '#2de2e6' : '#ff5fa2';
    g.strokeStyle = col; g.lineWidth = l.real || l.q.win ? 2.4 : 1.3; if (!l.real && !l.q.win) g.setLineDash([4, 3]); g.beginPath(); g.moveTo(6, l.y); g.lineTo(X1, l.y); g.stroke(); g.setLineDash([]);
    g.lineWidth = 1; g.beginPath(); g.moveTo(X1, l.y); g.lineTo(X2 - 4, l.ty); g.stroke();
    const name = l.real ? 'Echt: ' + meters(OBJ[b].h) : (l.over ? '↑ ' : '') + (l.q.win ? '★ ' : '') + l.q.n, solid = l.real || l.q.win;
    g.font = '700 11.5px Rubik,system-ui,sans-serif'; const w = Math.min(W - X2 - 2, g.measureText(name).width + 10);
    if (solid) { g.fillStyle = col; g.fillRect(X2 - 4, l.ty - gap / 2 + 1.5, w, gap - 3); } g.fillStyle = solid ? '#0d0b1e' : col; g.fillText(name, X2 + 1, l.ty + 0.5, W - X2 - 8);
  });
  g.font = '500 11px Rubik,system-ui,sans-serif'; g.textBaseline = 'alphabetic';
  // Namen mit Höhe unter beiden Objekten
  g.textAlign = 'left'; g.fillStyle = '#f4f1ff'; g.fillText(OBJ[a].n + ' ' + meters(OBJ[a].h), 6, H - 8, 150); g.textAlign = 'right'; g.fillStyle = '#ff5fa2'; g.fillText(OBJ[b].n + ' ' + meters(OBJ[b].h), W - 6, H - 8, 150);
  return c;
}
// Sprechblasen-Runde: Bild mit Figuren (links türkis, rechts pink), dazu je nach Bild zwei Sprechblasen, eine Sprechblase oder ein Satz darunter
function capScene(i) {
  const sc = SZENEN[i] || SZENEN[0], c = document.createElement('canvas'), W = 320, H = 150, D = 2, base = 138, top = 126; c.width = W * D; c.height = H * D; c.className = 'szcv capcv';
  const g = c.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
  g.strokeStyle = 'rgba(244,241,255,.35)'; g.lineWidth = 1; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(8, base + 0.5); g.lineTo(W - 8, base + 0.5); g.stroke(); g.setLineDash([]);
  sc.it.forEach(([id, x, hh, flip, lift, role]) => {
    g.save(); g.translate(x * W, 0); if (flip) g.scale(-1, 1);
    drawObj(g, id, 0, base - (lift || 0) * top, hh * top, role === 'l' ? '#2de2e6' : role === 'r' ? '#ff5fa2' : role === 'c' ? '#f4f1ff' : 'rgba(244,241,255,.5)', role ? 2.4 : 1.6);
    g.restore();
  });
  return c;
}
// Bild samt Textfeldern in der passenden Form. left/right sind fertige Elemente (Text oder Eingabefeld).
function capFrame(i, left, right) {
  const sc = SZENEN[i] || SZENEN[0], xl = (sc.it.find(q => q[5] === 'l') || [0, 0.25])[1], xr = (sc.it.find(q => q[5] === 'r') || [0, 0.75])[1];
  const mk = (cls, kid, tx) => { const b = h('div', 'bub ' + cls, null, [kid]); b.style.setProperty('--tx', clamp(tx * 100, 14, 86) + '%'); return b; };
  if (sc.f === 'cap') return [capScene(i), h('div', 'bub ln', null, [left])];
  if (sc.f === 'one') return [h('div', 'bubs one', null, [mk('bl', left, xl)]), capScene(i)];
  return [h('div', 'bubs', null, [mk('bl', left, xl / 0.49), mk('br', right, (xr - 0.51) / 0.49)]), capScene(i)];
}
const capTxt = t => h('span', 'bubt' + (t ? '' : ' none'), t || '…');
const capShow = e => capFrame(e.sc, capTxt(e.a), capTxt(e.b));
const capLines = x => (SZENEN[x.sc] || {}).f ? [h('span', 'cl', x.a || '…')] : [h('span', 'cl', x.a || '…'), h('span', 'cr', x.b || '…')];
function buildCap(kids, p) {
  const S = ses.S, g = S.g, scs = g.scs || [0, 1, 2], nameOf = id => { const x = S.p.find(y => y.id === id); return x ? (x.id === me.id ? 'Du' : x.n) : '?'; };
  if (S.ph === 'gcap') {
    kids.push(simBar('Sprechblasen'));
    if (!p || p.out) { kids.push(h('p', null, 'Die anderen schreiben gerade einen Witz zu einem Bild. Gleich darfst du mit abstimmen.')); return; }
    if (ses.my.cap || p.gv) { const m = ses.my.cap; kids.push(say('Abgegeben', 'Warte, bis alle fertig sind. Danach stimmt ihr ab.')); if (m) kids.push(...capShow({ sc: scs[m.s], a: m.a, b: m.b })); return; }
    if (capKey !== ses.my.k) { capKey = ses.my.k; capA = ''; capB = ''; capStep = 0; }
    const i = scs[capStep], sc = SZENEN[i] || SZENEN[0], left = 2 - capStep;
    const ta = (val, ph, set) => { const t = h('textarea', 'bubin'); t.maxLength = 60; t.rows = sc.f === 'cap' ? 2 : 3; t.placeholder = ph; t.value = val; t.setAttribute('aria-label', ph); t.autocomplete = 'off'; t.oninput = () => { set(t.value); }; return t; };
    const A = ta(capA, sc.f === 'cap' ? 'Dein Satz zum Bild' : 'Was sagt ' + sc.l + '?', v => { capA = v; }), B = ta(capB, 'Was sagt ' + sc.r + '?', v => { capB = v; });
    kids.push(h('h2', 'ctr', 'Schreib einen Witz zum Bild'));
    kids.push(h('p', 'capstep', 'Bild ' + (capStep + 1) + ' von 3'), ...capFrame(i, A, B));
    kids.push(btn('Abgeben', '', () => { if (!A.value.trim() && (sc.f || !B.value.trim())) { A.focus(); return; } sendCap(A.value, sc.f ? '' : B.value, capStep); }));
    if (left > 0) kids.push(btn('Anderes Bild (noch ' + left + ' · kein Zurück)', 'ghost', () => { capStep++; capA = ''; capB = ''; lastKey = ''; betBuilt = ''; ui(); }));
    betBuilt = ses.my.k; return;
  }
  const caps = g.caps || [];
  if (S.ph === 'gcv') {
    const own = p ? p.ck : -1, can = k => g.self || k !== own;
    kids.push(simBar('Abstimmen'));
    if (ses.my.cv != null || (p && p.gv)) { kids.push(say('Deine Stimme zählt', 'Warte auf die anderen …')); const e = caps[ses.my.cv]; if (e) kids.push(...capShow(e)); return; }
    if (capKey !== ses.my.k + 'v') { capKey = ses.my.k + 'v'; capSel = caps.findIndex((e, k) => can(k)); }
    const e = caps[capSel] || caps[0];
    kids.push(h('h2', 'ctr', 'Welcher Witz ist am besten?'), ...capShow(e));
    kids.push(btn('Für diesen stimmen', '', () => { if (capSel >= 0 && can(capSel)) voteCap(capSel); }), h('p', 'small', g.self ? 'Antippen zum Ansehen. Nur wenn ihr euch einig seid, gibt es einen Sieger.' : 'Antippen zum Ansehen:'));
    caps.forEach((x, k) => { const b = h('button', 'opt capopt' + (k === capSel ? ' sel' : ''), null, capLines(x).concat(k === own ? [h('span', 'cown', g.self ? 'von dir' : 'von dir · nicht wählbar')] : [])); b.type = 'button'; b.disabled = !can(k); b.onclick = () => { audio(); capSel = k; lastKey = ''; ui(); }; kids.push(b); });
    return;
  }
  // Ergebnis: Sieger, sein Vorschlag im Bild, darunter alle Vorschläge mit Namen und Stimmen
  const w = g.who ? S.p.find(x => x.id === g.who) : null, mineW = g.who === me.id, win = caps.find(x => x.id === g.who);
  kids.push(resBar());
  if (w) kids.push(winBox(w, g.solo ? (mineW ? 'hast als Einziger etwas geschrieben' : 'hat als Einziger etwas geschrieben') : (mineW ? 'hast den besten Witz' : 'hat den besten Witz')));
  else kids.push(h('h2', null, caps.length ? 'Ihr seid euch nicht einig' : 'Niemand hat etwas geschrieben'));
  if (win) kids.push(...capShow(win));
  if (caps.length > 1) {
    const ul = h('ul', 'plist caplist');
    caps.slice().sort((a, b) => (b.id === g.who) - (a.id === g.who) || b.v - a.v).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', null, [h('b', null, nameOf(x.id))].concat(capLines(x))), h('span', 'pt', x.v + (x.v === 1 ? ' Stimme' : ' Stimmen'))])));
    kids.push(ul);
    if (g.tb && w) kids.push(h('p', 'small', 'Gleichstand bei den Stimmen. ' + (mineW ? 'Du warst' : w.n + ' war') + ' schneller fertig.'));
  }
  gresFoot(kids, w);
}
function buildSizeQ(kids, q, reveal, mineNow) {
  const S = ses.S, k = S.m + ':' + S.r + ':' + S.turn; if (szKey !== k) { szKey = k; szVal = 1; }
  const live = !reveal && mineNow && ses.my.ans == null;
  const u = reveal ? (S.pick > 0 ? S.pick : 1) : mineNow ? szVal : typeof S.arr === 'number' ? S.arr : 1;
  if (reveal) { const tp = turnP(); kids.push(sizeResult(q.a, q.b, S.qa, S.pick > 0 ? [{ n: tp ? tp.n : '?', v: S.pick, win: tp && tp.ok, me: mineNow }] : [])); return; }
  kids.push(sizeCanvas(q.a, q.b, u, { live, onChange: v => { szVal = v; const now = Date.now(); if (now - szSent > 250) { szSent = now; sizeLive(v); } } }));
  if (live) kids.push(h('p', 'small', 'Zieh im Bild nach oben oder unten. ' + OBJ[q.a].n + ' steht fest.'), btn('Fertig', '', () => { sfx.go(); answer(szVal); }));
  else if (!reveal && mineNow) kids.push(h('p', 'small', 'Abgegeben.'));
}
// Puzzle-Bild aus der Motiv-Angabe zeichnen (auf jedem Handy gleich aufgebaut) und als Bild-Adresse zurückgeben
const pzCache = {};
function puzzleImage(i) {
  if (pzCache[i]) return pzCache[i];
  const m = PUZZLE[i % PUZZLE.length], c = document.createElement('canvas'), W = 480, H = 320; c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = m.c[0]; g.fillRect(0, 0, W, H);
  g.fillStyle = m.c[1]; g.beginPath(); g.moveTo(0, H); g.lineTo(W, 0); g.lineTo(W, H); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(13,11,30,.28)'; g.lineWidth = 10; for (let x = -H; x < W; x += 44) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
  g.fillStyle = 'rgba(13,11,30,.82)'; g.beginPath(); g.arc(W / 2, H / 2, 118, 0, 7); g.fill();
  g.strokeStyle = '#f4f1ff'; g.lineWidth = 8; g.beginPath(); g.arc(W / 2, H / 2, 118, 0, 7); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '150px system-ui,"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.fillText(m.e, W / 2, H / 2 + 10);
  g.font = '64px system-ui,"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  [[58, 52], [W - 58, 52], [58, H - 46], [W - 58, H - 46]].forEach((q, k) => g.fillText(m.s[k], q[0], q[1]));
  g.strokeStyle = '#0d0b1e'; g.lineWidth = 12; g.strokeRect(0, 0, W, H);
  return pzCache[i] = c.toDataURL('image/jpeg', 0.85);
}
// Ansage wählen: Schieberegler, große Zahl darüber, Tippfeld für alles über dem Regler
function picker(kids, min, val, onChange, max) {
  const big = h('div', 'big', String(val));
  const rng = h('input', 'rng'); rng.type = 'range'; rng.min = min; rng.max = max || Math.max(100, min + 50); rng.step = 1; rng.value = Math.min(val, +rng.max); rng.setAttribute('aria-label', 'Ansage');
  const num = h('input', 'field num sm'); num.type = 'number'; num.inputMode = 'numeric'; num.min = min; num.max = max || 999; num.placeholder = 'oder Zahl tippen'; num.setAttribute('aria-label', 'Ansage als Zahl');
  const set = (v, from) => { v = clamp(v | 0, min, max || 999); big.textContent = String(v); if (from !== rng) rng.value = Math.min(v, +rng.max); if (from !== num) num.value = ''; onChange(v); };
  rng.oninput = () => set(+rng.value, rng);
  num.oninput = () => { if (num.value !== '') set(parseInt(num.value, 10) || min, num); };
  kids.push(big, rng, num);
}
// Stechen: Wer dieselbe höchste Ansage hat, sagt neu an
function buildTie(kids, p) {
  const S = ses.S, g = S.g, tied = g.tie.map(id => S.p.find(x => x.id === id)).filter(Boolean), inIt = g.tie.includes(me.id);
  kids.push(h('div', 'turnbar all', 'Stechen'), h('h3', 'q', g.topic));
  kids.push(h('p', null, tied.map(x => x.n).join(' und ') + ' haben ' + (tied.length === 2 ? 'beide ' : 'alle ') + g.tn + ' angesagt. Sagt neu an, höher oder niedriger. Die höchste neue Ansage muss ran.'));
  if (!inIt) { kids.push(h('p', 'small', 'Du schaust zu.')); return; }
  const sent = ses.my.tie && ses.my.tie.k === g.tr;
  if (sent || (p && p.gt)) { kids.push(h('p', null, 'Abgegeben' + (sent ? ': ' + ses.my.tie.n : '') + '. Warte …')); return; }
  if (tieKey !== ses.my.k + ':' + g.tr) { tieKey = ses.my.k + ':' + g.tr; gCall = g.tn; }
  picker(kids, 1, gCall || g.tn, v => { gCall = v; });
  kids.push(btn('Abgeben', '', () => placeTie(gCall || g.tn)));
  betBuilt = ses.my.k;
}
// Fester Einsatz der gemeinsamen Runde als Text
const stake = () => C(groupBet({ sc: 1e9 }));
// Ein Satz Erklärung je Art, für die Zwischenkarte nach dem Setzen
const INTRO = {
  chain: 'Reihum am Tisch: Das nächste Wort beginnt mit dem letzten Buchstaben des vorigen. Beispiel: Tiger → Reh → Hund.',
  est: 'Schätz eine Zahl. Am nächsten dran gewinnt.',
  count: 'Ein Bild blitzt auf. Zähl die gelben Coins.',
  order: 'Sortier vier Dinge. Der Schnellste gewinnt.',
  stop: 'Du siehst nur die ersten drei Zahlen. Stopp blind bei null.',
  seq: 'Lichter blinken vor. Tipp sie in derselben Reihenfolge nach. Wer die meisten richtig hat, gewinnt.',
  puzzle: 'Setz das Bild zusammen. Der Schnellste gewinnt.',
  poker: 'Jeder bekommt 100 Chips und zwei Karten. Du hast immer nur zwei Möglichkeiten: All In oder Fold. Nach drei Händen gewinnt, wer die meisten Chips hat.',
  find: 'Find die gesuchte Zeichnung im Bild. Du hast nur einen Tipp: Daneben ist raus.',
  size: 'Zieh ein Objekt auf die richtige Größe. Am nächsten dran gewinnt.',
  map: 'Tipp auf die Karte, wo es liegt. Am nächsten dran gewinnt.',
  spam: 'Ein großer Knopf. Drück ihn ' + RULES.spamSecs + ' Sekunden lang, so oft du kannst. Wer am häufigsten drückt, gewinnt.',
  cap: 'Schreib einen Witz zum Bild. Danach stimmen alle ab.'
};
function buildGIntro(kids) {
  const S = ses.S, g = S.g, st = g.kind === 'chain' ? S.p.find(x => x.id === g.start) : null;
  const left = () => Math.ceil((ses.deadline - Date.now()) / 1000), big = h('div', 'big', ''), show = () => { const n = left(); big.textContent = n > 3 ? '\u00a0' : String(Math.max(1, n)); };
  kids.push(head('Gemeinsame Runde', KINDS[g.kind] || g.topic));
  if (g.kind === 'chain') kids.push(h('h3', 'q ctr', g.topic.replace('Wortkette: ', 'Thema: ')));
  kids.push(ctr((INTRO[g.kind] || '') + (st ? ' ' + (st.id === me.id ? 'Du beginnst.' : st.n + ' beginnt.') : '')), big);
  { const t = (S.jp || 0) + S.p.reduce((n, x) => n + (x.bet || 0), 0); if (t) kids.push(potBox(t, 'im Topf. Jeder legt ' + stake() + ' hinein' + (S.p.some(x => !x.out && x.bet < Math.max(...S.p.map(y => y.bet || 0))) ? ', wer weniger hat, alles' : '') + '. Der Sieger wirft darum.')); }
  if (g.lv) kids.push(lvTag(g.lv, 'nach den Coins aller Spieler'));
  show(); clearInterval(stopIv); stopIv = setInterval(show, 100);
}
function buildGBid(kids, p) {
  const S = ses.S, g = S.g;
  // Diese Karte gibt es nur bei Ansage und Wettduell. Bei allen anderen Arten ist der Einsatz fest, dort geht es gleich mit der Erklärung los.
  kids.push(head('Gemeinsame Runde', KINDS[g.kind]));
  if (g.kind === 'call') { kids.push(h('h3', 'q ctr', g.topic)); if (g.lv) kids.push(lvTag(g.lv, 'nach den Coins aller Spieler')); }
  if (S.jp > 0 && g.kind !== 'bet') kids.push(potBox(S.jp, 'liegen schon im Topf'));
  if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
  if (p.bet != null || ses.my.bet != null) {
    kids.push(h('h2', 'ctr', 'Gesetzt: ' + C(p.bet != null ? p.bet : ses.my.bet)), ctr((g.kind === 'call' ? 'Ansage ' + ses.my.call + ' · ' : '') + (g.kind === 'bet' && ses.my.call ? 'Tipp auf ' + ((S.p.find(x => x.id === (ses.my.call === 1 ? g.a : g.b)) || {}).n || '?') + ' · ' : '') + 'Warte auf die anderen …'));
    return;
  }
  if (g.kind === 'bet') {
    const a = S.p.find(x => x.id === g.a), b = S.p.find(x => x.id === g.b), an = a ? a.n : '?', bn = b ? b.n : '?', inIt = g.a === me.id || g.b === me.id;
    kids.push(h('p', null, an + ' gegen ' + bn + ': je 3 Versuche ' + GAMES[S.game].name + '. Wer mehr trifft, gewinnt.'));
    if (gKey !== ses.my.k) { gKey = ses.my.k; gCall = null; }
    if (inIt) { machine(kids, p, v => placeGroupBid(0, v), 'Du spielst mit. Sieg: Einsatz ×2.'); return; }
    if (!gCall) {
      kids.push(h('p', null, 'Wer gewinnt? Tipp ab, dann setzt du.'), h('div', 'row', null, [btn(an, 'alt', () => { gCall = 1; lastKey = ''; betBuilt = ''; ui(); }), btn(bn, 'alt', () => { gCall = 2; lastKey = ''; betBuilt = ''; ui(); })]));
      betBuilt = ses.my.k; return;
    }
    kids.push(h('p', null, 'Dein Tipp: ' + (gCall === 1 ? an : bn)));
    machine(kids, p, v => placeGroupBid(gCall, v), 'Richtig getippt: Einsatz ×2.');
    return;
  }
  if (gKey !== ses.my.k) { gKey = ses.my.k; gCall = null; }
  kids.push(ctr('Wie viele schaffst du in ' + RULES.groupSecs + ' Sekunden? Die höchste Ansage muss ran.'));
  picker(kids, 1, gCall == null ? 10 : gCall, v => { gCall = v; });
  kids.push(btn('Ansagen', '', () => { sfx.go(); placeGroupBid(gCall == null ? 10 : gCall, groupBet(p)); }));
  kids.push(h('p', 'small', 'Jeder legt ' + stake() + ' in den Topf. Geschafft: Du wirfst darum. Nicht geschafft: Die anderen werfen darum.'));
  betBuilt = ses.my.k;
}
function buildGroup(kids, p) {
  const S = ses.S, g = S.g, tp = turnP(), mineNow = myTurn(), nm = tp ? tp.n : '?';
  if (S.ph === 'gpick' || S.ph === 'gimp') { buildPick(kids); return; }
  if (g.kind === 'cap') { buildCap(kids, p); return; }
  if (g.kind === 'poker' && (S.ph === 'gpk' || S.ph === 'gres')) { buildPoker(kids, p); return; }
  if (S.ph === 'gres' && g.kind === 'bet') {
    const f = id => S.p.find(x => x.id === id), a = f(g.a), b = f(g.b), w = g.who ? f(g.who) : null, ul = h('ul', 'plist'), res = g.res || [0, 0];
    kids.push(h('div', 'turnbar all', 'Wettduell'), w ? winBox(w, w.id === me.id ? 'gewinnst das Wettduell' : 'gewinnt das Wettduell') : h('h2', null, 'Unentschieden'));
    kids.push(h('div', 'big', res[0] + ' : ' + res[1]), h('p', 'small', (a ? a.n : '?') + ' gegen ' + (b ? b.n : '?') + (w ? '' : ' · alle Einsätze gehen zurück')));
    S.p.filter(x => !x.out).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', x.n + (x.id === g.a || x.id === g.b ? ' · spielt' : x.call ? ' · tippt ' + ((x.call === 1 ? a : b) || {}).n : ' · kein Tipp')), h('span', 'gn' + (x.gain < 0 ? ' neg' : ''), (x.gain >= 0 ? '+' : '') + x.gain)])));
    cols(ul, ul.children.length); kids.push(ul); return;
  }
  if (S.ph === 'gwin') {
    // Wortkette: wird am Tisch gespielt, hier stimmen alle über den Sieger ab
    const st = S.p.find(x => x.id === g.start), cnt = g.cnt || {};
    kids.push(h('div', 'turnbar all sim', null, [h('span', 'simtag', 'Am Tisch reihum'), h('span', null, 'Wortkette')]), h('h3', 'q ctr', g.topic.replace('Wortkette: ', 'Thema: ')));
    kids.push(say('Das nächste Wort beginnt mit dem letzten Buchstaben des vorigen', 'Beispiel: Tiger → Reh → Hund. ' + (st ? (st.id === me.id ? 'Du beginnst' : st.n + ' beginnt') : 'Einer beginnt') + ', dann reihum. Kein Wort oder Wiederholung: raus.'));
    kids.push(h('h2', 'ctr', 'Wer hat gewonnen?'));
    if (g.tied) kids.push(h('p', 'bad', 'Gleichstand. Einigt euch und stimmt neu ab, vorher geht es nicht weiter.'));
    kids.push(h('div', 'grid2', null, S.p.filter(x => !x.out && !x.bot).map(x => btn(x.n + (cnt[x.id] ? ' · ' + cnt[x.id] : ''), 'slim ' + (ses.my.vote === x.id ? '' : 'ghost'), () => voteWinner(x.id)))));
    // Wecker: Braucht jemand zu lange, können die anderen 10 Sekunden einschalten
    const alive = S.p.filter(x => !x.out && !x.bot), need = Math.max(1, alive.length - 1), alv = g.alv || [], want = alv.includes(me.id);
    clearInterval(stopIv); if (g.al !== 2) alRang = false;
    if (g.al === 1) {
      const num = h('span', 'alnum', ''), show = () => { const t = String(Math.max(0, Math.ceil((ses.deadline - Date.now()) / 1000))); if (t !== num.textContent) { if (num.textContent) sfx.beep(); num.textContent = t; } };
      show(); stopIv = setInterval(show, 100);
      kids.push(h('div', 'alarm run', null, [h('span', 'alico', '⏰'), num, h('span', 'altxt', 'Wort oder raus!')]), btn('Wort kam – Wecker aus', 'alt', () => alarm(false, true)));
    } else if (g.al === 2) { if (!alRang) { alRang = true; sfx.wrong(); buzz([200, 100, 200]); } kids.push(h('div', 'alarm rang', null, [h('span', 'alico', '⏰'), h('span', 'altxt', 'Zeit um! Wer dran war, ist raus.')])); }
    else kids.push(btn(want ? '⏰ Wecker verlangt (' + alv.length + ' von ' + need + ') – zurücknehmen' : '⏰ Zu langsam? Wecker verlangen' + (alv.length ? ' (' + alv.length + ' von ' + need + ')' : ''), want ? '' : 'ghost', () => alarm(!want)));
    if (ses.isHost) kids.push(btn('Runde abbrechen (Einsätze zurück)', 'ghost', cancelGroup));
    return;
  }
  if (S.ph === 'gest') {
    kids.push(simBar(g.kind === 'count' ? 'Blitzzählen' : 'Schätzfrage'), h('h3', 'q', g.q || ''));
    if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
    if (g.kind === 'count' && g.fl && ses.my.est == null && !p.gv) {
      // Erst Achtung, dann das Bild für 2,5 Sekunden, dann die Eingabe. Wer neu lädt, bekommt das Bild nicht noch einmal.
      if (flKey !== ses.my.k) { flKey = ses.my.k; flT0 = performance.now() + 900; }
      const el = performance.now() - flT0;
      if (el < 2500) {
        const box = h('div', 'flbox', null, [h('div', 'big', 'Achtung')]); kids.push(box, h('p', 'small', 'Zähl nur die gelben Coins.'));
        const show = () => { if (!box.isConnected) return; box.replaceChildren(flashCanvas(g.fl)); sfx.go(); };
        if (el >= 0) box.replaceChildren(flashCanvas(g.fl)); else setTimeout(show, -el);
        setTimeout(() => { if (box.isConnected && ses.my.est == null) { lastKey = ''; betBuilt = ''; ui(); } }, 2500 - el + 30);
        betBuilt = ses.my.k; return;
      }
    }
    if (ses.my.est != null || p.gv) { kids.push(h('p', null, 'Deine Schätzung: ' + (ses.my.est != null ? ses.my.est : '…') + '. Warte auf die anderen …')); return; }
    const inp = h('input', 'field num'); inp.type = 'number'; inp.inputMode = 'numeric'; inp.min = 0; inp.placeholder = 'Deine Zahl'; inp.setAttribute('aria-label', 'Deine Schätzung'); if (estVal != null) inp.value = estVal;
    inp.oninput = () => { estVal = inp.value === '' ? null : inp.value; };
    kids.push(inp, btn('Abgeben', '', () => { if (inp.value === '') { inp.focus(); return; } const v = inp.value; estVal = null; estimate(parseFloat(v)); }));
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gord') {
    kids.push(simBar('Reihenfolge'), h('h3', 'q', g.q || ''));
    if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
    if (ses.my.ord != null || p.gv) { kids.push(h('p', null, 'Abgegeben. Warte auf die anderen …')); return; }
    if (ordKey !== ses.my.k) { ordKey = ses.my.k; ordArr = [0, 1, 2, 3]; ordSel = -1; }
    // Liste per Ziehen sortieren: Eintrag greifen, an die neue Stelle schieben, loslassen
    const list = h('div', 'ordlist'), els = [];
    ordArr.forEach((k, pos) => {
      const o = h('div', 'opt ord', g.items[k]); let d = null;
      const rest = () => { d = null; els.forEach(x => { x.style.transform = ''; x.classList.remove('lift'); }); };
      o.onpointerdown = e => { audio(); try { o.setPointerCapture(e.pointerId); } catch (_) {} const rs = els.map(x => x.getBoundingClientRect()); d = { y: e.clientY, rs, step: (rs.length > 1 ? rs[1].top - rs[0].top : rs[0].height) / cardK, tgt: pos }; o.classList.add('lift'); };
      o.onpointermove = e => {
        if (!d) return; const dy = e.clientY - d.y, mid = d.rs[pos].top + d.rs[pos].height / 2 + dy;
        d.tgt = d.rs.filter((r, j) => j !== pos && r.top + r.height / 2 < mid).length;
        o.style.transform = 'translateY(' + dy / cardK + 'px)';
        els.forEach((x, j) => { if (j !== pos) x.style.transform = pos < d.tgt && j > pos && j <= d.tgt ? 'translateY(' + -d.step + 'px)' : pos > d.tgt && j >= d.tgt && j < pos ? 'translateY(' + d.step + 'px)' : ''; });
      };
      o.onpointerup = () => { if (!d) return; const t = d.tgt; rest(); if (t !== pos) { const m = ordArr.splice(pos, 1)[0]; ordArr.splice(t, 0, m); sfx.beep(); buzz(10); lastKey = ''; betBuilt = ''; ui(); } };
      o.onpointercancel = rest;
      els.push(o); list.append(o);
    });
    kids.push(list, h('p', 'small', 'Zieh die Einträge in die richtige Reihenfolge.'), btn('Fertig', '', () => { sfx.go(); sendOrder(ordArr); }));
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gpuz' && g.kind === 'find') { buildFind(kids, p); return; }
  if (S.ph === 'gpuz') {
    const z = g.pz, n = z.c * z.r;
    kids.push(simBar('Puzzle'));
    if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
    if (ses.my.pz != null) { kids.push(h('h2', null, 'Fertig!'), h('p', null, 'Warte kurz …')); return; }
    if (pzKey !== ses.my.k) { pzKey = ses.my.k; pzArr = z.perm.slice(); pzSel = -1; }
    const url = puzzleImage(z.pic), grid = h('div', 'pzgrid'), tiles = [];
    grid.style.gridTemplateColumns = 'repeat(' + z.c + ',1fr)';
    const paint = pos => { const k = pzArr[pos], t = tiles[pos]; t.style.backgroundPosition = (z.c > 1 ? (k % z.c) / (z.c - 1) * 100 : 0) + '% ' + (z.r > 1 ? Math.floor(k / z.c) / (z.r - 1) * 100 : 0) + '%'; t.classList.toggle('ok', k === pos); };
    const at = e => tiles.findIndex(el => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    const swap = (i, j) => { [pzArr[i], pzArr[j]] = [pzArr[j], pzArr[i]]; paint(i); paint(j); pzSel = -1; tiles.forEach(x => x.classList.remove('sel')); sfx.beep(); buzz(10); if (pzArr.every((k, q) => k === q)) { sfx.right(); sendPuzzle(pzArr); } };
    for (let pos = 0; pos < n; pos++) {
      const t = h('div', 'pz'); t.style.backgroundImage = 'url(' + url + ')'; t.style.backgroundSize = z.c * 100 + '% ' + z.r * 100 + '%'; t.style.aspectRatio = (3 / z.c) + ' / ' + (2 / z.r);
      let d = null; const rest = () => { d = null; t.classList.remove('lift'); t.style.transform = ''; tiles.forEach(x => x.classList.remove('over')); };
      t.onpointerdown = e => { audio(); try { t.setPointerCapture(e.pointerId); } catch (_) {} d = { x: e.clientX, y: e.clientY, moved: false }; };
      t.onpointermove = e => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 8) d.moved = true; if (d.moved) { t.classList.add('lift'); t.style.transform = 'translate(' + dx / cardK + 'px,' + dy / cardK + 'px)'; const j = at(e); tiles.forEach((x, q) => x.classList.toggle('over', q === j && q !== pos)); } };
      t.onpointerup = e => {
        if (!d) return; const moved = d.moved; rest();
        if (moved) { const j = at(e); if (j >= 0 && j !== pos) swap(pos, j); }
        else if (pzSel < 0) { pzSel = pos; t.classList.add('sel'); } else if (pzSel === pos) { pzSel = -1; t.classList.remove('sel'); } else swap(pzSel, pos);
      };
      t.onpointercancel = rest;
      tiles.push(t); grid.append(t); paint(pos);
    }
    kids.push(grid, h('p', 'small', 'Zieh ein Teil auf ein anderes, um sie zu tauschen.'));
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gsz' && g.kind === 'map') {
    kids.push(simBar('Wo liegt das?'), h('h3', 'q', g.q || ''));
    if (!p || p.out) { kids.push(mapCanvas({ map: g.mp }), h('p', null, 'Du schaust zu.')); return; }
    if (ses.my.sz != null || p.gv) { kids.push(mapCanvas({ map: g.mp, pin: typeof ses.my.sz === 'object' ? ses.my.sz : null }), h('p', null, 'Abgegeben. Warte auf die anderen …')); return; }
    if (mapKey !== ses.my.k) { mapKey = ses.my.k; mapVal = null; }
    const done = btn('Fertig', '', () => { if (!mapVal) return; sfx.go(); sendPin(mapVal.lo, mapVal.la); }); done.disabled = !mapVal;
    kids.push(mapCanvas({ map: g.mp, pin: mapVal, onPin: (lo, la) => { mapVal = { lo, la }; done.disabled = false; } }), h('p', 'small', 'Tipp auf die Karte.'), done);
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gsz') {
    kids.push(simBar('Größenvergleich'), h('h3', 'q', g.q || ''));
    if (!p || p.out) { kids.push(sizeCanvas(g.sz.a, g.sz.b, 1, {}), h('p', null, 'Du schaust zu.')); return; }
    if (ses.my.sz != null || p.gv) { kids.push(sizeCanvas(g.sz.a, g.sz.b, ses.my.sz || 1, {}), h('p', null, 'Abgegeben. Warte auf die anderen …')); return; }
    if (szKey !== ses.my.k) { szKey = ses.my.k; szVal = 1; }
    kids.push(sizeCanvas(g.sz.a, g.sz.b, szVal, { live: true, onChange: v => { szVal = v; } }));
    kids.push(h('p', 'small', 'Zieh im Bild nach oben oder unten. ' + OBJ[g.sz.a].n + ' steht fest.'), btn('Fertig', '', () => { sfx.go(); sendSize(szVal); }));
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gstop' && g.kind === 'seq') {
    const sq = g.sq || [];
    kids.push(simBar('Lichtfolge'));
    if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
    const more = g.sqr > 0, inIt = !g.in || g.in.includes(me.id);
    if (more) kids.push(h('div', 'starter', null, [h('span', 'st1', 'Verlängerung · mehrere fehlerfrei'), h('span', 'st2', sq.length + ' Lichter')]));
    if (!inIt) { kids.push(h('p', null, 'Du bist raus. ' + (g.in || []).map(id => { const x = S.p.find(y => y.id === id); return x ? x.n : '?'; }).join(' und ') + ' spielen um den Sieg.')); return; }
    if (ses.my.stop != null || p.gv) { kids.push(h('h2', null, ses.my.stop != null ? ses.my.stop + ' von ' + sq.length + ' richtig' : 'Abgegeben'), h('p', null, 'Warte auf die anderen …')); return; }
    if (sqKey !== ses.my.k) { sqKey = ses.my.k; sqT0 = performance.now() + (more ? 2600 : 1000); sqN = 0; sqOk = 0; }
    const STEP = 600, endShow = sqT0 + sq.length * STEP, info = h('h2', null, 'Merk dir die Folge'), sp = g.sp || [0, 1, 2, 3], sp2 = g.sp2 || sp, moved = sp.some((v, i) => v !== sp2[i]), pads = [0, 1, 2, 3].map(i => { const b = h('button', 'pad p' + i); b.type = 'button'; b.setAttribute('aria-label', ['Pink', 'Türkis', 'Gelb', 'Orange'][i]); return b; });
    const lit = (i, ms) => { pads[i].classList.add('on'); sfx.pad(i); setTimeout(() => pads[i].classList.remove('on'), ms); };
    // Vorspielen: jedes Licht 380 ms an, alle 600 ms das nächste
    sq.forEach((v, k) => { const d = sqT0 + k * STEP - performance.now(); if (d > -50) setTimeout(() => { if (pads[0].isConnected) lit(v, 380); }, Math.max(0, d)); });
    const grid = h('div', 'pads', null, sp.map(c => pads[c])), foot = h('p', 'small', 'Merk dir die Farben. Sie liegen jedes Mal anders.');
    // Farbplätze: beim Zeigen sp, danach sp2. Haben sie getauscht, steht es groß da und die Felder springen kurz.
    const myTurn_ = () => {
      if (!info.isConnected && performance.now() < endShow) return;
      if (moved) { grid.replaceChildren(...sp2.map(c => pads[c])); grid.classList.add('swap'); }
      info.textContent = 'Jetzt du: ' + sqN + ' von ' + sq.length; foot.textContent = moved ? 'Achtung: Die Farben haben die Plätze getauscht! Tipp dieselben Farben.' : 'Tipp alle ' + sq.length + ' Farben in derselben Reihenfolge.';
    };
    if (performance.now() >= endShow) myTurn_(); else setTimeout(() => { if (info.isConnected) { myTurn_(); if (moved) sfx.go(); } }, endShow - performance.now());
    pads.forEach((b, i) => { b.onclick = () => {
      if (performance.now() < endShow || ses.my.stop != null) return;
      // Kein Abbruch bei einem Fehler: Jeder tippt die ganze Folge, gezählt wird am Ende, wie viele Lichter an der richtigen Stelle waren
      if (sqN >= sq.length) return;
      if (sq[sqN] === i) sqOk++; sqN++; lit(i, 160); info.textContent = 'Jetzt du: ' + sqN + ' von ' + sq.length;
      if (sqN >= sq.length) { if (sqOk >= sq.length) sfx.right(); else sfx.thunk(); sendStop(sqOk); }
    }; });
    kids.push(info, grid, foot);
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gstop' && g.kind === 'spam') { buildSpam(kids, p); return; }
  if (S.ph === 'gstop') {
    kids.push(simBar('Stoppuhr'));
    if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
    if (ses.my.stop != null || p.gv) { kids.push(h('h2', null, 'Gestoppt'), h('p', null, 'Warte auf die anderen …')); return; }
    if (stopKey !== ses.my.k) { stopKey = ses.my.k; stopT0 = performance.now() + 2200; }
    // Sichtbar sind nur die ersten drei Zahlen, danach läuft die Uhr blind weiter
    const big = h('div', 'big', 'Bereit'), show = () => { const el = (performance.now() - stopT0) / 1000; big.textContent = el < 0 ? 'Bereit' : el < 3 ? String(g.n - Math.floor(el)) : '?'; };
    show(); stopIv = setInterval(show, 50);
    const stop = btn('Stopp', '', () => { const el = performance.now() - stopT0; if (el < 0) return; clearInterval(stopIv); sfx.thunk(); sendStop(el - g.n * 1000); });
    stop.classList.add('huge');
    kids.push(big, stop, h('p', 'small', 'Drück Stopp, wenn der Countdown bei null wäre.'));
    betBuilt = ses.my.k;
    return;
  }
  if (S.ph === 'gres' && (g.kind === 'order' || g.kind === 'stop' || g.kind === 'puzzle' || g.kind === 'size' || g.kind === 'map' || g.kind === 'seq' || g.kind === 'spam' || g.kind === 'find')) {
    const w = g.who ? S.p.find(x => x.id === g.who) : null, mineW = g.who === me.id, list = S.p.filter(x => !x.out), ul = cols(h('ul', 'plist'), list.length);
    kids.push(resBar()); if (w) kids.push(winBox(w, (mineW ? 'gewinnst' : 'gewinnt') + ' die Runde'));
    if (g.kind === 'order') {
      kids.push(h('h3', 'q', g.q || ''), h('ol', 'solord', null, (g.ans || []).map((t, i) => h('li', null, null, [h('b', null, String(i + 1)), h('span', null, t)]))));
      list.forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', x.call === 1 ? 'richtig' : x.call === 0 ? 'falsch' : '–')])));
    } else if (g.kind === 'seq') {
      kids.push(h('h2', null, 'Die Folge'), h('div', 'sqrow', null, (g.sq || []).map(v => h('b', 'p' + v))));
      list.sort((a, b) => (b.call == null ? -1 : b.call) - (a.call == null ? -1 : a.call)).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', x.call == null ? (g.in ? 'vorher raus' : '–') : x.call + ' von ' + (g.sq || []).length)])));
    } else if (g.kind === 'spam') {
      kids.push(h('h2', null, w ? w.call + '-mal in ' + RULES.spamSecs + ' Sekunden' : 'Keiner hat gedrückt'));
      list.sort((a, b) => (b.call || 0) - (a.call || 0)).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', String(x.call || 0))])));
    } else if (g.kind === 'map') {
      const nameOf = id => { const x = S.p.find(y => y.id === id); return x ? x.n : '?'; };
      kids.push(h('h3', 'q', g.q || ''), mapCanvas({ map: g.mp, ans: g.ans, pins: (g.pins || []).map(q => ({ lo: q.lo, la: q.la, n: nameOf(q.id), me: q.id === me.id, win: q.id === g.who })) }));
      list.sort((a, b) => (a.call == null ? 1e9 : a.call) - (b.call == null ? 1e9 : b.call)).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', x.call == null ? '–' : x.call + ' km')])));
    } else if (g.kind === 'size') {
      const off = x => x.call == null ? 1e9 : Math.abs(Math.log(x.call / g.ans)); list.sort((a, b) => (b.id === g.who) - (a.id === g.who) || off(a) - off(b));
      kids.push(sizeResult(g.sz.a, g.sz.b, g.ans, list.filter(x => x.call != null).map(x => ({ n: x.n, v: x.call, win: x.id === g.who, me: x.id === me.id }))));
      ul.classList.add('under'); list.forEach((x, i) => ul.append(h('li', (x.id === me.id ? 'me' : '') + (x.id === g.who ? ' szwin' : ''), null, [h('span', 'nm', (x.call == null ? '' : (i + 1) + '. ') + x.n), h('span', 'pt', x.call == null ? 'kein Tipp' : sizeOff(x.call, g.ans))])));
    } else if (g.kind === 'find') {
      kids.push(h('h2', null, w ? (mineW ? 'Du hast es zuerst gefunden!' : w.n + ' hat es zuerst gefunden') : 'Keiner hat es gefunden'), findCanvas(g.fd, true).c, h('p', 'small', 'Der grüne Kreis zeigt, wo es war.'));
    } else if (g.kind === 'puzzle') {
      kids.push(h('h2', null, w ? (mineW ? 'Du warst am schnellsten!' : w.n + ' war am schnellsten') : 'Keiner ist fertig geworden'));
    } else {
      kids.push(h('h2', null, 'Ziel: ' + g.n + ' Sekunden'));
      list.sort((a, b) => (a.call == null ? 1e9 : Math.abs(a.call)) - (b.call == null ? 1e9 : Math.abs(b.call))).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', x.call == null ? 'nicht gestoppt' : secs(x.call))])));
    }
    kids.push(ul);
    gresFoot(kids, w);
    return;
  }
  kids.push(S.ph === 'gres' ? resBar() : turnBar(), h('h3', 'q', g.kind === 'est' || g.kind === 'count' ? g.q || g.topic : g.topic));
  if (S.ph === 'gres' && (g.kind === 'est' || g.kind === 'count')) {
    kids.push(winBox(tp, mineNow ? 'bist am nächsten dran' : 'ist am nächsten dran'), sol('Richtig ist', g.ans + (g.u ? ' ' + g.u : '')));
    if (g.kind === 'count' && g.fl) kids.push(flashCanvas(g.fl, true));
    const ul = cols(h('ul', 'plist'), S.p.filter(x => !x.out && x.call != null).length);
    S.p.filter(x => !x.out && x.call != null).sort((a, b) => Math.abs(a.call - g.ans) - Math.abs(b.call - g.ans)).forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', (x.id === g.who ? '★ ' : '') + x.n), h('span', 'pt', String(x.call))])));
    kids.push(ul); gresFoot(kids, tp);
    return;
  }
  if (S.ph === 'gres' && g.kind === 'chain') {
    kids.push(winBox(tp, mineNow ? 'gewinnst die Wortkette' : 'gewinnt die Wortkette')); gresFoot(kids, tp);
    return;
  }
  if (S.ph === 'gdo') {
    // Großer Timer mitten auf der Karte, die letzten zehn Sekunden pink
    const tm = h('div', 'bigtime', ''), bar = h('i'), total = Math.max(1, RULES.groupSecs), showT = () => { const ms = Math.max(0, ses.deadline - Date.now()), sec = Math.ceil(ms / 1000); tm.firstChild.textContent = String(sec); tm.classList.toggle('low', sec <= 10); bar.style.width = Math.min(100, ms / (total * 10)) + '%'; };
    tm.append(h('span', 'btn-n', ''), h('span', 'btl', 'Sekunden für ' + g.n + (g.n === 1 ? ' Begriff' : ' Begriffe')), h('span', 'btbar', null, [bar]));
    showT(); clearInterval(stopIv); stopIv = setInterval(showT, 100);
    kids.push(tm);
    kids.push(h('p', 'small', 'Ansagen: ' + S.p.filter(x => !x.out && !x.bot).map(x => x.n + ' ' + (x.call || 0)).join(' · ')));
    if (mineNow) kids.push(h('p', null, 'Zähl laut auf. Die anderen entscheiden, ob du es geschafft hast.'));
    else if (ses.my.vote == null) kids.push(h('p', null, 'Hat ' + nm + ' es geschafft?'), h('div', 'row', null, [btn('Geschafft', '', () => vote(true)), btn('Nicht geschafft', 'alt', () => vote(false))]));
    else kids.push(h('p', null, 'Deine Stimme: ' + (ses.my.vote ? 'geschafft' : 'nicht geschafft') + '.'));
    kids.push(h('p', 'small', 'Stimmen: ' + (g.y || 0) + ' geschafft, ' + (g.no || 0) + ' nicht geschafft'));
    if (ses.isHost) kids.push(btn('Runde abbrechen (Einsätze zurück)', 'ghost', cancelGroup));
  } else if (S.ph === 'gres') {
    kids.push(winBox(tp, g.ok ? (mineNow ? 'hast es geschafft' : 'hat es geschafft') : (mineNow ? 'hast es nicht geschafft' : 'hat es nicht geschafft'), !g.ok));
    gresFoot(kids, g.ok ? tp : null, tp);
  }
}
// Spammen: runder Knopf mit Zähler. Drei Sekunden Vorlauf, dann zählt jeder Druck, auch mit zwei Daumen im Wechsel.
let spKey = '', spT0 = 0, spN = 0;
const spamLeft = () => spT0 + RULES.spamSecs * 1000 - performance.now();
function buildSpam(kids, p) {
  kids.push(simBar(KINDS.spam));
  if (!p || p.out) { kids.push(h('p', null, 'Du schaust zu.')); return; }
  if (ses.my.stop != null || p.gv) { kids.push(h('h2', null, (ses.my.stop != null ? ses.my.stop : spN) + '-mal gedrückt'), h('p', null, 'Warte auf die anderen …')); return; }
  if (spKey !== ses.my.k) { spKey = ses.my.k; spN = 0; spT0 = performance.now() + 3000; }
  const num = h('b', null, ''), sub = h('span', null, ''), b = h('button', 'spam', null, [num, sub]), bar = h('i'), info = h('h2', 'ctr', ''); let was = '';
  b.type = 'button'; b.setAttribute('aria-label', 'Drücken');
  const show = () => {
    const l = spamLeft(), wait = l - RULES.spamSecs * 1000, on = wait <= 0 && l > 0, st = wait > 0 ? 'w' + Math.ceil(wait / 1000) : on ? 'on' : 'end';
    num.textContent = wait > 0 ? String(Math.ceil(wait / 1000)) : String(spN); sub.textContent = wait > 0 ? 'Gleich …' : 'Drück!';
    info.textContent = wait > 0 ? 'Finger bereit' : 'Noch ' + Math.max(0, Math.ceil(l / 1000)) + (Math.ceil(l / 1000) === 1 ? ' Sekunde' : ' Sekunden'); bar.style.width = clamp(l / (RULES.spamSecs * 10), 0, 100) + '%';
    if (st !== was) { was = st; b.classList.toggle('on', on); if (st[0] === 'w') sfx.beep(); else if (on) { sfx.go(); buzz(40); } }
    if (l <= 0) { clearInterval(stopIv); if (ses.my.stop == null) { sfx.jackpot(); buzz([40, 40, 80]); sendStop(spN); } }
  };
  // Jeder Finger zählt beim Aufsetzen, ein gehaltener Finger zählt nicht weiter
  b.onpointerdown = e => { e.preventDefault(); audio(); const l = spamLeft(); if (l <= 0 || l > RULES.spamSecs * 1000) return; spN++; num.textContent = String(spN); sfx.tick(); buzz(8); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); };
  b.oncontextmenu = e => e.preventDefault();
  show(); clearInterval(stopIv); stopIv = setInterval(show, 50);
  kids.push(info, h('div', 'spbar', null, [bar]), b, h('p', 'small ctr', 'So oft wie möglich drücken. Zwei Daumen sind erlaubt.'));
  betBuilt = ses.my.k;
}
// Spielauswahl nach der gemeinsamen Runde. Danach kann der Imposter dazwischenfunken: Der Letzte überschreibt die Wahl des Ersten.
function buildPick(kids) {
  const S = ses.S, g = S.g, tp = turnP(), mineNow = myTurn(), nm = tp ? tp.n : '?';
  if (S.ph === 'gimp') {
    const im = S.p.find(x => x.id === g.imp.id), iAm = g.imp.id === me.id, inm = im ? im.n : '?';
    kids.push(h('div', 'turnbar ' + (iAm ? 'mine' : 'all'), iAm ? '▶ Du bist der Imposter' : 'Imposter'));
    kids.push(head(mineNow ? 'Du hast gewählt' : nm + ' hat gewählt', GAMES[g.pick].name));
    if (!iAm) { kids.push(ctr(inm + ' ist Letzter und darf die Wahl einmal überschreiben. Zur Auswahl stehen drei andere Spiele …')); return; }
    if (ses.my.imp != null) { kids.push(ctr('Entschieden.')); return; }
    kids.push(h('h2', 'ctr', 'Anderes Spiel für ' + nm + '?'), h('p', 'small ctr', 'Geht nur einmal pro Partie.'));
    kids.push(h('div', 'grid2', null, (g.imp.o || []).map(id => btn(GAMES[id].name, 'alt', () => imposter(id)))), btn('Nein, Wahl lassen', 'ghost', () => imposter('')));
    return;
  }
  kids.push(turnBar());
  if (mineNow) kids.push(h('h2', 'ctr', g.ok ? 'Such dir dein Spiel aus' : 'Was müssen die anderen spielen?'), h('div', 'grid2', null, (g.opts || GAME_IDS).map(id => btn(GAMES[id].name, 'alt', () => pickGame(id)))));
  else kids.push(h('h2', 'ctr', nm + ' sucht das Spiel aus …'));
}
/* ---------- Zweierrunde: Die beiden Letzten raten, was ein Dritter gewählt hat ---------- */
function buildPair(kids, p) {
  const S = ses.S, r = S.pr, f = id => S.p.find(x => x.id === id), a = f(r.a), b = f(r.b), x = f(r.x), an = a ? a.n : '?', bn = b ? b.n : '?', xn = x ? x.n : '?';
  const inPair = r.a === me.id || r.b === me.id, isX = r.x === me.id;
  kids.push(h('div', 'turnbar all', 'Zweierrunde'));
  if (S.ph === 'pbid') {
    kids.push(h('h3', 'q', 'Eine Frage über ' + (isX ? 'dich' : xn)));
    kids.push(h('p', null, an + ' und ' + bn + ' müssen beide richtig tippen, was ' + (isX ? 'du wählst' : xn + ' wählt') + '. Dann dürfen beide werfen.'));
    if (!inPair) { kids.push(h('p', 'small', isX ? 'Gleich wählst du deine ehrliche Antwort.' : 'Du schaust zu.')); return; }
    if (p.bet != null || ses.my.bet != null) { kids.push(h('p', null, 'Eingeworfen: ' + C(p.bet != null ? p.bet : ses.my.bet) + '. Warte …')); return; }
    machine(kids, p, pairBet, 'Liegt einer von euch falsch, sind beide Einsätze weg.');
    return;
  }
  kids.push(h('h3', 'q', r.f));
  const done = S.ph === 'pres', pick = done ? -1 : ses.my.ans, can = !done && (inPair || isX) && pick == null;
  r.o.forEach((t, i) => {
    const o = h('button', 'opt' + (pick === i ? ' sel' : '') + (done && i === r.t ? ' good' : ''), t);
    o.type = 'button'; o.disabled = !can; o.onclick = () => { audio(); sfx.beep(); pairPick(i); }; kids.push(o);
  });
  if (!done) { kids.push(h('p', 'small', isX ? (pick == null ? 'Was stimmt für dich? Die beiden sehen deine Wahl erst am Ende.' : 'Gewählt. Warte auf die beiden …') : inPair ? (pick == null ? 'Was glaubst du, was ' + xn + ' wählt?' : 'Getippt. Warte …') : 'Du schaust zu.')); return; }
  if (r.st === 'void') { kids.push(h('p', null, xn + ' hat nicht geantwortet. Die Einsätze gehen zurück.')); return; }
  const line = (n, g) => n + ': ' + (g >= 0 ? r.o[g] : 'kein Tipp') + (g === r.t ? ' ✓' : ' ✕');
  kids.push(h('p', null, line(an, r.ga)), h('p', null, line(bn, r.gb)));
  kids.push(h('p', r.ok ? 'good' : 'bad', r.ok ? 'Beide richtig! ' + an + ' und ' + bn + ' dürfen werfen.' : 'Nicht beide richtig. Die Einsätze sind weg.'));
}
/* ---------- Duell: Abgeschlagener gegen den Ersten ---------- */
let duKey = '', duVal = 1;
const duP = () => { const d = ses.S.du, f = id => ses.S.p.find(x => x.id === id); return [f(d.a), f(d.b)]; };
function buildDuel(kids, p) {
  const S = ses.S, d = S.du, [a, b] = duP(), an = a ? a.n : '?', bn = b ? b.n : '?', g = GAMES[S.game], iAm = d.a === me.id;
  if (S.ph === 'dask') {
    kids.push(turnBar(), h('h2', null, 'Duell'));
    if (iAm) {
      if (ses.my.du != null) { kids.push(h('p', null, ses.my.du ? 'Herausgefordert um ' + C(ses.my.du) + ' …' : 'Kein Duell.')); return; }
      if (duKey !== ses.my.k) { duKey = ses.my.k; duVal = Math.max(1, Math.round(d.max / 2)); }
      kids.push(h('p', null, 'Du liegst weit hinten. Fordere ' + bn + ' heraus: je 3 Würfe ' + g.name + ', wer mehr trifft, bekommt den Einsatz des anderen. Du bestimmst den Einsatz.'));
      picker(kids, 1, duVal, v => { duVal = v; }, d.max);
      kids.push(h('div', 'row', null, [btn('Kein Duell', 'ghost', () => duelAnswer(0)), btn('Herausfordern', '', () => duelAnswer(duVal))]));
      betBuilt = ses.my.k;
    } else kids.push(h('p', null, an + ' darf ' + (d.b === me.id ? 'dich' : bn) + ' zum Duell herausfordern und überlegt den Einsatz …'));
  } else {
    const w = d.w ? S.p.find(x => x.id === d.w) : null, mineIn = d.a === me.id || d.b === me.id;
    kids.push(h('div', 'turnbar all', 'Duell'), (w ? winBox(w, w.id === me.id ? 'gewinnst das Duell' : 'gewinnt das Duell') : h('h2', null, 'Unentschieden')));
    kids.push(h('div', 'big', (a ? a.made : 0) + ' : ' + (b ? b.made : 0)), h('p', 'small', an + ' gegen ' + bn + ' · Treffer aus 3 Würfen'));
    kids.push(h('p', w ? (mineIn && w.id !== me.id ? 'bad' : 'good') : '', w ? C(Math.abs(w.gain)) + ' wechseln zu ' + (w.id === me.id ? 'dir' : w.n) + '.' : 'Keiner verliert etwas.'));
  }
}
/* ---------- Aufholwürfe für den Letzten ---------- */
function buildCatch(kids, p) {
  const S = ses.S, c = S.cu, tp = turnP(), mineNow = myTurn(), nm = tp ? tp.n : '?';
  kids.push(turnBar(), h('h2', null, 'Aufholwürfe'));
  if (S.ph === 'cask') {
    // Ansage für alle: Wer wirft, was, und was ein Treffer bringt. Keine Abfrage, kein Einsatz.
    kids.push(h('div', 'starter' + (mineNow ? ' me' : ''), null, [h('span', 'st1', 'Letzter Platz · 3 Würfe geschenkt'), h('span', 'st2', mineNow ? 'Du' : nm)]));
    kids.push(h('p', null, '3 Würfe ' + GAMES[S.game].name + ' ohne Einsatz. Jeder Treffer bringt ' + C(c.price) + '.'));
    kids.push(mineNow ? btn('Los', '', () => catchAnswer(true)) : h('p', 'small', 'Du schaust ' + nm + ' gleich beim Werfen zu.'));
  } else {
    const gain = tp ? tp.gain : 0;
    kids.push(h('p', null, c.hits + ' von 3 Treffern'), h('div', 'big' + (gain < 0 ? ' neg' : ''), gain > 0 ? '+' + gain : gain < 0 ? '−' + (-gain) : '±0'));
  }
}
/* ---------- Flaggen-Puzzle: drei Teile, durch Ziehen oder Antippen tauschen ---------- */
let flagSel = -1, flagKey = '';
// Teile sind Farben (#...) oder Buchstaben (Buchstabensalat)
function flagEl(cols, dir, cls) { const f = h('div', 'flag ' + dir + (cls ? ' ' + cls : '')); cols.forEach(c => { const d = h('div', 'piece'); if (c[0] === '#') d.style.background = c; else { d.textContent = c; d.classList.add('ltr'); } f.append(d); }); return f; }
function buildFlag(kids, q, reveal, mineNow) {
  const S = ses.S, tp = turnP(), perm = o => Array.isArray(o) && o.length === q.parts.length;
  if (flagKey !== ses.my.k + S.turn) { flagKey = ses.my.k + S.turn; flagSel = -1; }
  const order = reveal && perm(S.pick) ? S.pick : mineNow && perm(ses.my.arr) ? ses.my.arr : perm(S.arr) ? S.arr : q.parts.map((_, k) => k);
  const locked = reveal || !mineNow || ses.my.ans != null;
  if (reveal && tp && !tp.ok && Array.isArray(S.qa)) { kids.push(h('p', 'solk', 'So ist es richtig'), flagEl(S.qa, q.dir, 'good'), h('p', 'small ctr', (mineNow ? 'Du hast' : tp.n + ' hat') + ' so gelegt:'), flagEl(order.map(k => q.parts[k]), q.dir, 'mini wrong')); return; }
  const f = flagEl(order.map(k => q.parts[k]), q.dir, reveal ? 'good' : locked ? '' : 'live');
  kids.push(f);
  if (!locked) {
    const ps = [...f.children];
    const swap = (i, j) => { const o = order.slice(); [o[i], o[j]] = [o[j], o[i]]; flagSel = -1; sfx.beep(); buzz(10); arrange(o); };
    const at = e => ps.findIndex(el => { const r = el.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    ps.forEach((el, i) => {
      if (i === flagSel) el.classList.add('sel');
      let d = null;
      const rest = () => { d = null; el.classList.remove('lift'); el.style.transform = ''; ps.forEach(x => x.classList.remove('over')); };
      el.onpointerdown = e => { audio(); try { el.setPointerCapture(e.pointerId); } catch (_) {} d = { x: e.clientX, y: e.clientY, moved: false }; };
      el.onpointermove = e => {
        if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 8) d.moved = true;
        if (d.moved) { el.classList.add('lift'); el.style.transform = 'translate(' + dx / cardK + 'px,' + dy / cardK + 'px)'; const j = at(e); ps.forEach((x, k) => x.classList.toggle('over', k === j && k !== i)); }
      };
      el.onpointerup = e => {
        if (!d) return; const moved = d.moved; rest();
        if (moved) { const j = at(e); if (j >= 0 && j !== i) swap(i, j); }
        else if (flagSel < 0) { flagSel = i; el.classList.add('sel'); }
        else if (flagSel === i) { flagSel = -1; el.classList.remove('sel'); }
        else swap(flagSel, i);
      };
      el.onpointercancel = rest;
    });
    kids.push(h('p', 'small', 'Zieh ein Teil auf ein anderes, um die beiden zu tauschen.'), btn('Fertig', '', () => { sfx.go(); answer(order); }));
  } else if (!reveal && mineNow) kids.push(h('p', 'small', 'Abgegeben.'));
}
// Farbe merken: Die Farbe ist zweieinhalb Sekunden zu sehen, dann kommen die vier Töne zur Auswahl
let memoKey = '', memoT0 = 0;
// Was fehlt? Raster aus gezeichneten Objekten; mark hebt das fehlende in der Auflösung hervor
function objGrid(ids, mark) {
  // Bis sechs Bilder drei nebeneinander, darüber vier
  const n = ids.length > 6 ? 4 : 3, c = document.createElement('canvas'), W = n * 110, H = ids.length > 3 ? 200 : 100, D = 2; c.width = W * D; c.height = H * D; c.className = 'szcv';
  const g = c.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
  ids.forEach((id, i) => {
    const cx = 55 + (i % n) * 110, base = 88 + Math.floor(i / n) * 100, o = OBJ[id], hpx = Math.min(70, 92 / Math.max(0.3, o.w));
    if (id === mark) { g.fillStyle = 'rgba(249,248,113,.14)'; g.fillRect(cx - 52, base - 82, 104, 92); g.strokeStyle = '#f9f871'; g.lineWidth = 2; g.strokeRect(cx - 52, base - 82, 104, 92); }
    drawObj(g, id, cx, base, hpx, id === mark ? '#f9f871' : '#2de2e6', 2.5);
  });
  return c;
}
let goneKey = '', goneT0 = 0;
// Blitzzählen: Coins und Störer auf einem Raster aus 8 x 6 Feldern, aus der Zahl seed auf jedem Handy gleich. small = Auflösung
// Mini-Poker: eine Spielkarte. c = Zahl 0 bis 51, ohne c die Rückseite.
function pcard(c, cls) {
  if (c == null) return h('span', 'pc back ' + (cls || ''));
  return h('span', 'pc ' + (suit(c) === 1 || suit(c) === 2 ? 'red ' : '') + (cls || ''), null, [h('b', null, RANKS[rank(c)]), h('i', null, SUITS[suit(c)])]);
}
function buildPoker(kids, p) {
  const S = ses.S, g = S.g, pk = g.pk, nameOf = id => { const x = S.p.find(y => y.id === id); return x ? (id === me.id ? 'Du' : x.n) : '?'; };
  if (S.ph === 'gres') {
    const w = g.who ? S.p.find(x => x.id === g.who) : null, mineW = g.who === me.id, ul = h('ul', 'plist');
    kids.push(resBar());
    if (w) kids.push(winBox(w, (mineW ? 'gewinnst' : 'gewinnt') + ' das Poker')); else kids.push(h('h2', null, 'Gleichstand an der Spitze'));
    pk.seats.slice().sort((a, b) => pk.ch[b] - pk.ch[a]).forEach(id => ul.append(h('li', id === me.id ? 'me' : '', null, [h('span', 'nm', nameOf(id) + (id === g.who ? ' · die meisten Chips' : '')), h('span', 'pt', pk.ch[id] + ' Chips')])));
    kids.push(ul);
    gresFoot(kids, w);
    return;
  }
  const mineIn = !!pk.hc[me.id], myA = pk.a[me.id], myTurnNow = pk.st === 'act' && pk.turn === me.id, live = pk.ord.filter(id => pk.a[id] !== 'f'), open = (pk.st === 'show' || pk.st === 'win') && live.length > 1;
  const pot = pk.ord.reduce((t, id) => t + pk.put[id], 0), res = pk.res;
  kids.push(h('div', 'turnbar ' + (myTurnNow ? 'mine' : 'all'), myTurnNow ? '▶ Du bist dran' : 'Mini-Poker · Hand ' + pk.hn + ' von ' + pk.n));
  // Ein Satz dazu, was gerade passiert und was zu tun ist
  if (pk.st === 'deal') kids.push(say('Hand ' + pk.hn + ' von ' + pk.n + ': Die Karten sind verteilt', (pk.sb === me.id ? 'Du setzt' : nameOf(pk.sb) + ' setzt') + ' automatisch ' + pk.bl[0] + ' Chips (kleiner Blind), ' + (pk.bb === me.id ? 'du' : nameOf(pk.bb)) + ' ' + pk.bl[1] + ' (großer Blind). Gleich geht es reihum.'));
  else if (myTurnNow) kids.push(say('All In oder Fold?', 'All In: alle Chips setzen. Fold: aussteigen' + (pk.put[me.id] ? ', die ' + pk.put[me.id] + ' Chips im Pot sind dann weg.' : ', das kostet nichts.') + ' Ohne Tipp zählt es als Fold.'));
  else if (pk.st === 'act') kids.push(say(nameOf(pk.turn) + ' überlegt', 'All In oder Fold? Danach geht es reihum weiter.' + (mineIn && myA == null ? ' Du kommst auch noch dran.' : '')));
  else if (pk.st === 'show') kids.push(say('Karten auf den Tisch', 'Fünf Karten kommen in die Mitte. Es gewinnt, wer aus seinen zwei und den fünf Tischkarten die beste Hand hat.'));
  else if (res) {
    const ws = res.win, iWin = ws.includes(me.id), names = ws.map(nameOf).join(' und ');
    kids.push(say(ws.length > 1 ? names + ' teilen sich den Pot' : (iWin ? 'Du gewinnst die Hand' : names + ' gewinnt die Hand'), res.solo ? 'Alle anderen sind ausgestiegen.' : ws.length > 1 ? 'Beide haben die gleiche Hand: ' + res.nm[ws[0]] + '.' : 'Mit ' + res.nm[ws[0]] + '.'));
  }
  // Tischmitte: Pot und die fünf Gemeinschaftskarten
  kids.push(h('div', 'pkmid', null, [h('div', 'pkpot', null, [h('span', null, 'Im Pot'), h('b', null, String(pk.st === 'win' ? 0 : pot)), h('span', null, 'Blinds ' + pk.bl[0] + ' / ' + pk.bl[1])]), h('div', 'pkboard', null, [0, 1, 2, 3, 4].map(i => pcard(pk.bd[i], 'mid')))]));
  // Alle am Tisch
  const ul = h('ul', 'plist pkseats' + (pk.seats.length > 4 ? ' col2' : ''));
  pk.seats.forEach(id => {
    const inH = !!pk.hc[id], a = pk.a[id], tags = [];
    if (id === pk.d && inH) tags.push('Geber'); if (id === pk.sb && inH) tags.push('kleiner Blind'); if (id === pk.bb && inH) tags.push('großer Blind');
    const stat = !inH ? 'keine Chips mehr' : a === 'f' ? 'Fold' : a === 'a' ? 'ALL IN' : a === 'c' ? 'dabei' : pk.turn === id ? 'überlegt …' : 'wartet';
    const net = res && inH ? res.net[id] : null;
    const cards = inH && open && a !== 'f' ? h('span', 'pkhand', null, pk.hc[id].map(c => pcard(c, 'sm'))) : null;
    ul.append(h('li', (id === me.id ? 'me ' : '') + (a === 'f' || !inH ? 'out ' : '') + (pk.turn === id ? 'turn ' : '') + (res && res.win.includes(id) ? 'won' : ''), null, [
      h('span', 'nm', null, [h('b', null, nameOf(id)), h('small', null, [tags.join(' · '), inH && pk.put[id] && pk.st !== 'win' ? pk.put[id] + ' gesetzt' : '', res && res.nm[id] ? res.nm[id] : ''].filter(Boolean).join(' · '))]),
      cards, h('span', 'pkst' + (a === 'a' ? ' all' : a === 'f' ? ' fold' : ''), net != null ? (net > 0 ? '+' + net : net < 0 ? '−' + (-net) : '±0') : stat),
      h('span', 'pt', pk.ch[id] + ' Chips')
    ].filter(Boolean)));
  });
  kids.push(ul);
  // Eigene Karten, groß, mit einer Einschätzung für alle, die kein Poker kennen
  if (p && mineIn) {
    const hc = pk.hc[me.id], hint = startHint(hc), full = pk.bd.length ? handName(evalHand(hc.concat(pk.bd))) : '';
    kids.push(h('div', 'pkmine' + (myA === 'f' ? ' fold' : ''), null, [h('div', 'pkhand', null, hc.map(c => pcard(c, 'big'))), h('div', 'pkhint', null, [h('span', null, myA === 'f' ? 'Deine Karten (ausgestiegen)' : 'Deine Karten'), h('b', null, full || hint[0]), full ? null : h('i', 's' + hint[1], HINT[hint[1]])].filter(Boolean))]));
    if (myTurnNow) {
      const all = btn('All In', 'huge pkall', () => { sfx.gold(); buzz(30); pokerMove(true); }), fold = btn('Fold', 'huge ghost', () => { sfx.thunk(); pokerMove(false); });
      all.append(h('small', null, pk.ch[me.id] + ' Chips setzen')); fold.append(h('small', null, 'aussteigen'));
      kids.push(h('div', 'row', null, [fold, all]));
    }
  } else if (p && !p.out && pk.seats.includes(me.id)) kids.push(h('p', 'small', 'Du hast keine Chips mehr und schaust den Rest zu.'));
  else kids.push(h('p', 'small', 'Du schaust zu.'));
  // Kleine Hilfe: Reihenfolge der Hände
  const det = h('details', 'pkhelp', null, [h('summary', null, 'Was schlägt was?'), h('ol', null, CATS.slice().reverse().map((c, i) => h('li', null, c + [' (fünf in Reihe, gleiche Farbe)', ' (vier gleiche)', ' (Drilling und Paar)', ' (fünf gleiche Farbe)', ' (fünf in Reihe)', ' (drei gleiche)', '', '', ''][i]))), h('p', 'small', 'Oben schlägt unten. Nach ' + pk.n + ' Händen gewinnt, wer die meisten Chips hat.')]);
  if (!myTurnNow) kids.push(det);
}
// Suchbild: das Wimmelbild. mark = gesuchtes Ding einkreisen (fürs Ergebnis).
function findCanvas(fd, mark) {
  const c = h('canvas', 'fdcv' + (mark ? ' res' : '')); c.width = FW * 2; c.height = FH * 2; const g = c.getContext('2d'); g.scale(2, 2);
  const items = findLayout(fd); drawFind(g, items, mark);
  return { c, g, items };
}
// Kleines Bild des gesuchten Dings mit Namen, damit jeder weiß, wonach er sucht
function findWanted(fd, note) {
  const c = h('canvas', 'fdtg'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.scale(2, 2);
  const q = findLayout(fd).find(x => x.t), k = Math.min(52 / q.h, 52 / q.w); drawObj(g, q.id, 32, 58, q.h * k, '#f4f1ff', 2);
  return h('div', 'fdrow', null, [c, h('div', null, null, [h('strong', null, 'Such ' + findName(fd.t)), h('span', null, note)])]);
}
function buildFind(kids, p) {
  const S = ses.S, fd = S.g.fd;
  const v = findCanvas(fd, false);
  if (!p || p.out) { kids.push(findWanted(fd, 'Du schaust zu.'), v.c); return; }
  if (ses.my.pz != null) { kids.push(ses.my.pz[2] ? h('h2', 'ctr', 'Gefunden!') : h('h2', 'ctr bad', 'Daneben – du bist raus'), ctr('Warte auf die anderen …')); return; }
  kids.push(findWanted(fd, 'Nur ein Tipp: Daneben ist raus.'));
  v.c.classList.add('live');
  v.c.onpointerdown = e => {
    audio(); e.preventDefault();
    const r = v.c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * FW, y = (e.clientY - r.top) / r.height * FH, hit = findHit(v.items, x, y);
    if (hit) { sfx.gold(); buzz(30); } else { sfx.wrong(); buzz(60); }
    sendFind(x, y, hit);
  };
  kids.push(v.c);
  betBuilt = ses.my.k;
}
function flashCanvas(fl, small) {
  const W = 320, H = 240, c = h('canvas', 'flcv' + (small ? ' res' : '')); c.width = W; c.height = H; const g = c.getContext('2d');
  let a = fl.seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cells = Array.from({ length: 48 }, (_, i) => i); for (let i = 47; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const R = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
  R(0, 0, W, H, '#05040d');
  cells.slice(0, fl.n + fl.x).forEach((cell, k) => {
    const u = 4, x = Math.round(((cell % 8) * 40 + 10 + r() * 12) / u) * u, y = Math.round((Math.floor(cell / 8) * 40 + 10 + r() * 12) / u) * u;
    if (k < fl.n) { // Coin: gelbe Pixelscheibe mit Rand
      R(x + u, y, 3 * u, 5 * u, '#a8a53f'); R(x, y + u, 5 * u, 3 * u, '#a8a53f'); R(x + u, y + u, 3 * u, 3 * u, '#f9f871'); R(x + 2 * u, y + u, u, 3 * u, '#a8a53f'); R(x + u, y + u, u, u, '#ffffff');
    } else if (k % 2) { R(x, y, 5 * u, 5 * u, '#ff2e88'); R(x + u, y + u, 3 * u, 3 * u, '#05040d'); }  // Störer: pinker Rahmen
    else { R(x + 2 * u, y, u, 5 * u, '#2de2e6'); R(x, y + 2 * u, 5 * u, u, '#2de2e6'); R(x + u, y + u, 3 * u, 3 * u, '#2de2e6'); } // Störer: türkiser Stern
  });
  return c;
}
function goneHold(S, q, kids) {
  const ms = q.show.length > 6 ? 6000 : 4000, k = S.m + ':' + S.r + ':' + S.turn;
  if (goneKey !== k) { goneKey = k; goneT0 = performance.now(); setTimeout(() => { lastKey = ''; ui(); }, ms + 100); }
  if (performance.now() - goneT0 >= ms) return false;
  kids.push(objGrid(q.show, null), h('p', 'small', 'Gleich verschwinden sie.'));
  return true;
}
// Hütchenspiel: Der Becher hebt sich kurz, dann werden die Plätze getauscht. Danach tippt man den Becher an.
let cupsKey = '', cupsT0 = 0;
function buildCups(kids, q, reveal, mineNow, pick) {
  const S = ses.S, k = S.m + ':' + S.r + ':' + S.turn; if (cupsKey !== k) { cupsKey = k; cupsT0 = performance.now(); }
  const c = document.createElement('canvas'), W = 330, H = 170, D = 2; c.width = W * D; c.height = H * D; c.className = 'szcv';
  const N = q.n || 3, gap = [0, 0, 0, 100, 78, 64][N], z = [0, 0, 0, 1, 0.92, 0.78][N], SX = Array.from({ length: N }, (_, i) => W / 2 + (i - (N - 1) / 2) * gap);
  const g = c.getContext('2d'), SHOW = 1300, DOWN = 400, total = SHOW + DOWN + q.sw.length * q.ms, hint = h('p', 'small', '');
  const cup = (x, lift, hi) => {
    g.save(); g.translate(x, 128 - lift); g.scale(z, z); g.fillStyle = hi ? '#f9f871' : '#ff2e88'; g.fillRect(-24, -60, 48, 12); g.fillRect(-29, -48, 58, 16); g.fillRect(-34, -32, 68, 32);
    g.fillStyle = hi ? '#a8a53f' : '#b01f5f'; g.fillRect(-34, -8, 68, 8); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-18, -54, 6, 40); g.restore();
  };
  const coin = x => { g.save(); g.translate(x, 128); g.scale(z, z); g.fillStyle = '#a8a53f'; g.fillRect(-13, -20, 26, 20); g.fillStyle = '#f9f871'; g.fillRect(-10, -17, 20, 14); g.restore(); };
  const paint = () => {
    const t = reveal ? total + 1 : performance.now() - cupsT0;
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#2de2e6'; g.fillRect(14, 130, W - 28, 4);
    if (reveal) {
      if (S.qa >= 0) coin(SX[S.qa]);
      SX.forEach((x, i) => cup(x, i === S.qa ? 46 : 0, i === S.pick)); return false;
    }
    if (t < SHOW + DOWN) { const lift = t < SHOW ? 46 : 46 * (1 - (t - SHOW) / DOWN); coin(SX[q.c]); SX.forEach((x, i) => cup(x, i === q.c ? lift : 0, false)); return true; }
    if (t < total) {
      const n = Math.floor((t - SHOW - DOWN) / q.ms), f = (t - SHOW - DOWN) / q.ms - n, at = SX.map(x => [x, 0]);
      // Ein Schritt: ein Tausch oder zwei gleichzeitig. Finte: Die beiden Becher zucken nur aufeinander zu und wieder zurück.
      for (const [a, b, fake] of q.sw[n]) { const e = fake ? 0.42 * Math.sin(f * Math.PI) : f * f * (3 - 2 * f), arc = Math.sin(f * Math.PI) * (fake ? 7 : 16); at[a] = [SX[a] + (SX[b] - SX[a]) * e, arc]; at[b] = [SX[b] + (SX[a] - SX[b]) * e, -arc * 0.5]; }
      at.slice().sort((p, r) => r[1] - p[1]).forEach(p => cup(p[0], p[1], false));
      return true;
    }
    SX.forEach((x, i) => cup(x, 0, i === pick)); return false;
  };
  const ready = () => reveal || performance.now() - cupsT0 >= total;
  const text = () => { hint.textContent = reveal ? '' : !ready() ? 'Augen auf den Becher …' : pick != null ? 'Getippt.' : mineNow ? 'Tipp auf einen Becher.' : 'Wo liegt er?'; };
  const loop = () => { const more = paint(); text(); if (more && (c.isConnected || performance.now() - cupsT0 < 400)) requestAnimationFrame(loop); };
  paint(); text(); requestAnimationFrame(loop);
  // Auch ohne laufende Animation (Karte im Hintergrund) am Ende einmal neu zeichnen
  if (!reveal) setTimeout(() => { if (c.isConnected) { paint(); text(); } }, Math.max(0, total - (performance.now() - cupsT0)) + 60);
  if (!reveal && mineNow && pick == null) {
    c.classList.add('live'); c.style.cursor = 'pointer';
    c.onpointerdown = e => { if (!ready()) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; let i = 0; SX.forEach((sx, j) => { if (Math.abs(sx - x) < Math.abs(SX[i] - x)) i = j; }); audio(); sfx.thunk(); buzz(20); answer(i); };
  }
  kids.push(c, hint);
}
function memoHold(S, q, kids) {
  const k = S.m + ':' + S.r + ':' + S.turn;
  if (memoKey !== k) { memoKey = k; memoT0 = performance.now(); setTimeout(() => { lastKey = ''; ui(); }, 2600); }
  if (performance.now() - memoT0 >= 2500) return false;
  const sw = h('div', 'swatch'); sw.style.background = q.col;
  kids.push(sw, h('p', 'small', 'Gleich verschwindet sie.'));
  return true;
}
// Aussagen: jede als wahr oder falsch markieren, alle müssen stimmen
let tfSel = [], tfKey = '';
function buildTf(kids, q, reveal, mineNow) {
  const S = ses.S, k = S.m + ':' + S.r + ':' + S.turn; if (tfKey !== k || tfSel.length !== q.st.length) { tfKey = k; tfSel = q.st.map(() => null); }
  const live = !reveal && mineNow && ses.my.ans == null, pick = reveal ? (Array.isArray(S.pick) ? S.pick : []) : mineNow ? (Array.isArray(ses.my.ans) ? ses.my.ans : tfSel) : [];
  if (reveal && Array.isArray(S.qa)) {
    // Auflösung: neben jeder Aussage groß, ob sie stimmt, darunter der Tipp
    q.st.forEach((t, i) => { const v = S.qa[i], ok = pick[i] === v; kids.push(h('div', 'tfrow truth ' + (ok ? 'ok' : 'no'), null, [h('p', 'tfs', t), h('div', 'tfans', null, [h('strong', v ? 'yes' : 'nope', v ? 'Stimmt' : 'Stimmt nicht'), h('span', null, 'Getippt: ' + (pick[i] == null ? 'nichts' : pick[i] ? 'Wahr' : 'Falsch') + (ok ? ' ✓' : ' ✕'))])])); });
    return;
  }
  q.st.forEach((t, i) => {
    const truth = reveal && Array.isArray(S.qa) ? S.qa[i] : null, mk = (label, val) => {
      const b = h('button', 'btn tfb ' + (pick[i] === val ? '' : 'ghost') + (truth === val ? ' right' : ''), label); b.type = 'button'; b.disabled = !live;
      b.onclick = () => { audio(); sfx.beep(); tfSel[i] = val; lastKey = ''; ui(); }; return b;
    };
    kids.push(h('div', 'tfrow' + (reveal ? (pick[i] === truth ? ' ok' : ' no') : ''), null, [h('p', 'tfs', t), h('div', 'row', null, [mk('Wahr', true), mk('Falsch', false)])]));
  });
  if (live) { const b = btn('Fertig', '', () => { if (tfSel.every(v => v !== null)) { sfx.go(); answer(tfSel.slice()); } }); b.disabled = tfSel.some(v => v === null); kids.push(b); }
}
// Deutlicher Kasten für den Sieger einer Runde, eines Duells oder der Partie
function winBox(who, what, lose) {
  const mineW = who && who.id === me.id;
  return h('div', 'winbox' + (lose ? ' lose' : '') + (mineW ? ' me' : ''), null, [h('div', 'star', lose ? '✕' : '★'), h('div', 'who', who ? (mineW ? 'Du' : who.n) : '?'), h('div', 'what', what)]);
}
/* ---------- Quiz: Einer ist dran, alle anderen sehen dasselbe und schauen zu ---------- */
function buildQuiz(kids, p, reveal) {
  const S = ses.S, q = S.q || { f: '', a: [] }, tp = turnP(), mineNow = myTurn();
  kids.unshift(turnBar());
  if (q.lv && !reveal) kids.push(lvTag(q.lv, (mineNow ? 'Du hast ' : (tp ? tp.n : '?') + ' hat ') + C(tp ? tp.sc + (tp.bet || 0) : 0) + (tp && tp.bet ? ', davon ' + tp.bet + ' gesetzt' : '')));
  kids.push(h('h3', 'q', q.f)); if (q.e) kids.push(h('div', 'emo', q.e));
  const pick = reveal ? S.pick : (mineNow ? ses.my.ans : null);
  if (q.t === 'gone') { if (!reveal && goneHold(S, q, kids)) return; kids.push(objGrid(reveal ? q.show : q.left, reveal && S.qa >= 0 ? q.ids[S.qa] : null)); }
  if (q.t === 'cups') buildCups(kids, q, reveal, mineNow, pick);
  else if (q.t === 'flag') buildFlag(kids, q, reveal, mineNow);
  else if (q.t === 'size') buildSizeQ(kids, q, reveal, mineNow);
  else if (q.t === 'tf') buildTf(kids, q, reveal, mineNow);
  else if (q.t === 'memo' && !reveal && memoHold(S, q, kids)) return;
  else if (q.t === 'gone') {
    // Zur Wahl stehen die Bilder selbst, nicht ihre Namen: Man erkennt das Bild wieder, statt das Wort dafür zu suchen
    kids.push(h('div', 'picopts', null, q.ids.map((id, i) => {
      const b = h('button', 'opt pic' + (pick === i ? ' sel' : '') + (reveal && i === S.qa ? ' good' : '') + (reveal && pick === i && i !== S.qa ? ' wrong' : ''));
      const cv = document.createElement('canvas'), D = 2; cv.width = 120 * D; cv.height = 78 * D; const g = cv.getContext('2d'); g.setTransform(D, 0, 0, D, 0, 0);
      drawObj(g, id, 60, 72, Math.min(58, 78 / Math.max(0.3, OBJ[id].w)), reveal && i === S.qa ? '#0d0b1e' : '#2de2e6', 2.5);
      b.append(cv); b.type = 'button'; b.setAttribute('aria-label', q.a[i]); b.disabled = reveal || !mineNow || pick != null;
      b.onclick = () => { audio(); sfx.beep(); answer(i); };
      return b;
    })));
  }
  else if (reveal && q.t === 'mc' && S.qa >= 0) {
    // Auflösung: die richtige Antwort groß mit Begründung, darunter alle Antworten zum Vergleich
    const odd = q.a.length === 4 && q.f.startsWith('Was passt nicht');
    kids.push(sol(odd ? 'Passt nicht dazu' : 'Richtige Antwort', q.a[S.qa], q.why));
    if (odd) kids.push(h('p', 'solk', 'Diese drei gehören zusammen'));
    kids.push(h('div', odd ? 'solset three' : 'solset', null, q.a.map((t, i) => odd && i === S.qa ? null : h('span', (i === S.qa ? 'good' : '') + (pick === i && i !== S.qa ? ' wrong' : ''), t + (pick === i && i !== S.qa ? ' ✕' : ''))).filter(Boolean)));
  }
  else if (q.t !== 'cups') q.a.forEach((t, i) => {
    const b = h('button', 'opt' + (pick === i ? ' sel' : '') + (reveal && i === S.qa ? ' good' : '') + (reveal && pick === i && i !== S.qa ? ' wrong' : ''), t);
    if (q.t === 'memo') { b.textContent = reveal && i === S.qa ? '✓' : reveal && pick === i ? '✕' : ''; b.style.background = t; b.classList.add('sw'); }
    b.type = 'button'; b.disabled = reveal || !mineNow || pick != null;
    b.onclick = () => { audio(); sfx.beep(); answer(i); };
    kids.push(b);
  });
  if (!reveal) return;
  const ok = tp && tp.ok, bet = tp ? tp.bet || 0 : 0, none = S.pick === -1;
  if (mineNow) kids.push(h('p', ok ? 'good' : 'bad', ok ? 'Richtig! Du darfst werfen.' : (none ? 'Keine Antwort. ' : 'Falsch. ') + C(bet) + (bet === 1 ? ' ist weg.' : ' sind weg.')));
  else kids.push(h('p', ok ? 'good' : 'bad', (tp ? tp.n : '?') + (ok ? ' liegt richtig und darf werfen.' : (none ? ' hat nicht geantwortet. ' : ' liegt falsch. ') + C(bet) + (bet === 1 ? ' ist weg.' : ' sind weg.'))));
}
// Lobby. Bots und Minispiele haben eine eigene Unterseite (lobV), damit auf der ersten nur steht, was jede Runde braucht.
function lobbyGo(v) { lobV = v; lastKey = ''; viewAt = performance.now(); ui(); }
function buildLobby(kids, p) {
  const S = ses.S, P = pool(), bots = S.p.filter(x => x.bot);
  if (ses.isHost && lobV === 'bots') {
    kids.push(h('div', 'turnbar all', 'Bots'), h('p', 'small', 'Computer-Mitspieler. Bei Ansage und Wortkette machen sie nicht mit.'));
    const ul = h('ul', 'plist tight');
    bots.forEach(x => {
      const l = h('button', 'rm', BOT_LEVELS[x.bs || 2]), r = h('button', 'rm', '✕'); l.type = r.type = 'button'; l.setAttribute('aria-label', x.n + ': Stärke ändern'); r.setAttribute('aria-label', x.n + ' entfernen');
      l.onclick = () => { audio(); sfx.beep(); botLevel(x.id); }; r.onclick = () => { audio(); removeBot(x.id); }; ul.append(h('li', null, null, [h('span', 'nm', x.n), l, r]));
    });
    if (bots.length) kids.push(ul, h('p', 'small', 'Tipp auf die Stärke, um sie zu ändern.'));
    if (S.p.length < 10) kids.push(h('p', null, 'Bot dazunehmen:'), h('div', 'row', null, [1, 2, 3].map(l => btn(BOT_LEVELS[l], 'alt slim', () => { sfx.coin(); addBot(l); })))); else kids.push(h('p', 'small', 'Die Runde ist voll (10 Spieler).'));
    kids.push(btn('Fertig', '', () => lobbyGo(''))); return;
  }
  if (ses.isHost && lobV === 'games') {
    kids.push(h('div', 'turnbar all', 'Minispiele: ' + P.length + ' von ' + GAME_IDS.length), h('p', 'small', 'Antippen zum An- und Abwählen.'));
    kids.push(h('div', 'togs', null, GAME_IDS.map(id => { const on = P.includes(id), b = h('button', 'tog' + (on ? ' on' : ''), (on ? '✓ ' : '') + GAMES[id].name); b.type = 'button'; b.setAttribute('aria-pressed', String(on)); b.onclick = () => { audio(); toggleGame(id); }; return b; })));
    kids.push(btn('Fertig', '', () => lobbyGo(''))); return;
  }
  const net = ses.room ? (ses.netKind === 'local' ? 'Lokaler Testmodus: Mitspieler öffnen die Seite in einem weiteren Fenster dieses Browsers.' : 'Alle anderen öffnen diese Seite und geben den Code ein.') : ses.net === 'off' ? 'Mehrspieler ist hier gerade nicht verfügbar. Du kannst allein spielen.' : 'Raum wird geöffnet …';
  const cr = h('div', 'coderow', null, [h('div', 'code', S.c.toUpperCase())]); if (ses.room && ses.netKind !== 'local') { const sb = btn('Link teilen', 'ghost slim', () => share(sb)); cr.append(sb); }
  kids.push(cr, h('p', 'small', net));
  const ul = cols(h('ul', 'plist tight'), S.p.length, 3); S.p.forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', x.n + (x.id === me.id ? ' (du)' : '')), x.bot ? h('span', 'bl', BOT_LEVELS[x.bs || 2]) : null].filter(Boolean)))); kids.push(h('p', 'small', 'Schon dabei (' + S.p.length + '):'), ul);
  if (ses.isHost) {
    if (S.test) kids.push(say('Testmodus: nur ' + (KINDS[S.test] || S.test), 'In dieser Partie kommt immer nur diese gemeinsame Runde.'));
    kids.push(h('div', 'row', null, [btn('Minispiele ' + P.length + '/' + GAME_IDS.length, 'ghost slim', () => lobbyGo('games')), btn('Bots: ' + (bots.length || 'keine'), 'ghost slim', () => lobbyGo('bots'))]));
    const row = [lsel('Spielart', [['coins', 'Fragen'], ['duel', 'Nur Werfen']], S.mode, v => setOpt('mode', v)), lsel('Länge', [3, 5, 8].map(n => [n, n + ' Runden']), S.n, v => setOpt('n', v))];
    if (isCoins()) row.push(lsel('Start', RULES.startCoins.map(n => [n, n + ' Coins']), S.start, v => setOpt('start', v)));
    kids.push(h('div', 'row opts', null, row), h('p', 'small ctr', 'Du leitest das Spiel. Tipp auf „Los geht’s“, wenn alle in der Liste stehen.'), btn('Los geht’s', '', startMatch));
  } else {
    kids.push(h('p', 'small', (isCoins() ? 'Coin-Partie mit ' + S.start + ' Coins' : 'Wurfduell') + ' · ' + poolName() + ' · ' + S.n + ' Runden'));
    if (S.test) kids.push(h('p', 'small', 'Testmodus: nur ' + (KINDS[S.test] || S.test) + '.'));
    const host = S.p[0]; kids.push(p ? say('Du bist dabei', (host && host.id !== me.id ? host.n : 'Der Spielleiter') + ' startet das Spiel gleich. Du musst jetzt nichts tun.') : h('p', null, 'Trete bei …'));
  }
}
// Stimmung der Musik: beim Wurf flotter, bei Aufgaben leiser, still, wenn es auf Gehör, Taktgefühl oder Reden ankommt
function music() {
  const S = ses.mode === 'game' ? ses.S : null, ph = S ? S.ph : '';
  musicMood(!S ? (ses.mode === 'practice' ? 'throw' : 'calm') : S.pz || ph === 'gstop' || ph === 'gwin' || ph === 'gdo' ? 'off' : ph === 'throw' || ph === 'ready' ? 'throw' : ['quiz', 'gest', 'gord', 'gpuz', 'gsz', 'gpk', 'gtie', 'pq'].includes(ph) ? 'soft' : 'calm', !S || ses.isHost);
}
function build() {
  const c = $('card'), S = ses.S, p = mine(), kids = [];
  document.querySelectorAll('.coin.ghost').forEach(e => e.remove()); betBuilt = ''; clearInterval(stopIv);
  c.classList.toggle('watch', !!S && S.mode === 'coins' && !!S.turn && S.turn !== me.id && ['quiz', 'reveal', 'ready', 'tres', 'gdo', 'gpick', 'cask', 'cres', 'dask'].includes(S.ph));
  c.classList.toggle('tall', !!S && ['bet', 'quiz', 'reveal'].includes(S.ph));
  if (!S) {
    kids.push(h('h2', null, 'Suche Spiel ' + ses.code.toUpperCase() + ' …'));
    if (ses.net === 'off') kids.push(h('p', 'bad', 'Mehrspieler ist gerade nicht verfügbar.'));
    else if (Date.now() - ses.joinedAt > 5000) kids.push(h('p', null, 'Noch nichts gefunden. Stimmt der Code, und hat das Handy mit dem Spiel die Seite offen?'));
    kids.push(btn('Zurück', 'ghost', quit));
  } else if (S.ph === 'lobby') {
    buildLobby(kids, p);
  } else if (S.ph === 'intro') buildIntro(kids);
  else if (S.ph === 'bet') buildBet(kids, p);
  else if (S.ph === 'bint') buildBlind(kids);
  else if (S.ph === 'gbid') buildGBid(kids, p);
  else if (S.ph === 'gintro') buildGIntro(kids);
  else if (S.ph === 'gtie') buildTie(kids, p);
  else if (['gwin', 'gest', 'gord', 'gstop', 'gpuz', 'gsz', 'gcap', 'gcv', 'gpk', 'gdo', 'gres', 'gpick', 'gimp'].includes(S.ph)) buildGroup(kids, p);
  else if (['pbid', 'pq', 'pres'].includes(S.ph)) buildPair(kids, p);
  else if (S.ph === 'cask' || S.ph === 'cres') buildCatch(kids, p);
  else if (S.ph === 'dask' || S.ph === 'dres') buildDuel(kids, p);
  else if (S.ph === 'quiz') buildQuiz(kids, p, false);
  else if (S.ph === 'reveal') buildQuiz(kids, p, true);
  else if (S.ph === 'ready') {
    const g = GAMES[S.game], tp = isCoins() ? turnP() : null;
    const im = S.g && S.g.imp && S.g.imp.g ? S.p.find(x => x.id === S.g.imp.id) : null;
    kids.push(head(im ? 'Imposter! ' + (im.id === me.id ? 'Du hast' : im.n + ' hat') + ' getauscht' : 'Minispiel', g.name), h('div', 'big', String(Math.max(1, Math.ceil((ses.deadline - Date.now()) / 1000)))));
    if (isCoins()) {
      const bet = tp ? tp.bet || 0 : 0, iThrow = (S.tw || []).includes(me.id);
      if (S.g && S.g.kind === 'bet') { const f = id => S.p.find(x => x.id === id), da = f(S.g.a), db = f(S.g.b); kids.unshift(h('div', 'turnbar' + (iThrow ? ' mine' : ''), iThrow ? '▶ Wettduell: du spielst' : 'Zuschauen · Wettduell')); kids.push(h('p', null, (da ? da.n : '?') + ' gegen ' + (db ? db.n : '?') + ': je 3 Versuche. Wer mehr trifft, gewinnt.')); }
      else if (S.du) { const [da, db] = duP(); kids.unshift(h('div', 'turnbar' + (iThrow ? ' mine' : ''), iThrow ? '▶ Duell: du wirfst' : 'Zuschauen · Duell')); kids.push(h('p', null, (da ? da.n : '?') + ' gegen ' + (db ? db.n : '?') + ': je 3 Würfe. Wer mehr trifft, bekommt ' + C(S.du.stake) + ' vom anderen.')); }
      else if (S.cu) { kids.unshift(turnBar()); kids.push(h('p', null, (myTurn() ? 'Du hast' : (tp ? tp.n : '?') + ' hat') + ' 3 Würfe. Jeder Treffer bringt ' + C(S.cu.price) + '.')); }
      else if (inPot()) {
        const n = (S.tw || []).length, pp = iThrow ? p : tp;
        kids.unshift(h('div', 'turnbar' + (iThrow ? ' mine' : ''), iThrow ? '▶ Du wirfst' : 'Zuschauen · ' + (n === 1 && tp ? tp.n + ' wirft' : 'die anderen werfen')));
        kids.push(potBox(S.jp || 0, n > 1 ? 'im Topf. Wer trifft, teilt sich den Topf.' : 'im Topf. ' + (iThrow ? 'Ein Wurf, und er gehört dir.' : (tp ? tp.n : '?') + ' wirft darum.')));
        if (iThrow) kids.push(h('p', null, g.goal)); kids.push(h('p', 'small', potOdds(g)));
        if (n === 1 && pp && pp.hc) kids.push(h('p', 'small', (iThrow ? 'Du führst' : pp.n + ' führt') + ', deshalb ' + (pp.hc > 1 ? pp.hc + ' Stufen' : 'eine Stufe') + ' schwerer.'));
      }
      else if (S.turn) { kids.unshift(turnBar()); kids.push(h('p', null, myTurn() ? 'Ein Wurf um ' + C(bet) + '. ' + g.coinGoal : (tp ? tp.n : '?') + ' wirft um ' + C(bet) + '.')); if (!myTurn()) kids.push(h('p', 'small', g.odds)); if (tp && tp.hc) kids.push(h('p', 'small', (myTurn() ? 'Du führst' : tp.n + ' führt') + ', deshalb ' + (tp.hc > 1 ? tp.hc + ' Stufen' : 'eine Stufe') + ' schwerer.')); }
      else { kids.unshift(h('div', 'turnbar' + (iThrow ? ' mine' : ''), iThrow ? '▶ Du wirfst' : 'Zuschauen · die anderen werfen')); kids.push(h('p', null, iThrow ? 'Ein Wurf um ' + C(p ? p.bet || 0 : 0) + '. ' + g.coinGoal : 'Du schaust zu.'), h('p', 'small', g.odds)); }
    } else {
      kids.push(h('p', null, (S.r >= 4 ? 'Das Ziel wandert schnell. ' : S.r >= 2 ? 'Das Ziel wandert schneller. ' : 'Das Ziel wandert. ') + S.balls + ' Würfe, der letzte ist Gold und zählt doppelt.'));
      kids.push(h('p', 'small', g.rules));
    }
  } else if (S.ph === 'tres') {
    const tp = turnP(), mu = tp ? tp.mu || 0 : 0, gain = tp ? tp.gain : 0;
    kids.push(turnBar(), winBox(tp, mu ? (myTurn() ? 'triffst' : 'trifft') : (myTurn() ? 'gehst leer aus' : 'geht leer aus'), !mu));
    kids.push(h('div', 'big' + (gain < 0 ? ' neg' : ''), gain > 0 ? '+' + gain : gain < 0 ? '−' + (-gain) : '±0'));
    kids.push(h('p', gain < 0 ? 'bad' : 'good', mu === 4 ? 'Einsatz verdoppelt.' : mu === 3 ? 'Das 1,5-Fache zurück.' : mu === 2 ? 'Einsatz zurück.' : 'Der Einsatz ist weg.'));
  } else if (S.ph === 'scores') {
    // Zwischenstand: Wo stehe ich, was hat sich geändert, wie viele Runden noch, was kommt als Nächstes
    const nx = S.nx || {}, left = S.n - S.r, unit = isCoins() ? 'Coins' : 'Punkte';
    kids.push(h('div', 'turnbar all', S.pr ? 'Zweierrunde vorbei' : S.g ? 'Gemeinsame Runde vorbei' : 'Runde ' + S.r + ' von ' + S.n + ' vorbei'));
    if (p) {
      const g = p.gain || 0;
      kids.push(h('div', 'mybox', null, [h('span', 'place', 'Platz ' + (p.rk || '?') + ' von ' + S.p.length), h('span', 'mine', p.sc + ' ' + unit), h('span', 'chg' + (g < 0 ? ' neg' : g > 0 ? ' pos' : ''), g > 0 ? '+' + g : g < 0 ? '−' + (-g) : '±0')]));
    }
    kids.push(scoreTable());
    // Gemeinsame Runde: Was ist aus dem Topf geworden?
    if (inPot()) (S.g.res || []).forEach(x => { const q = S.p.find(y => y.id === x.id); if (q) kids.push(h('p', x.mu ? 'good' : 'bad', (q.id === me.id ? 'Du' : q.n) + (x.mu ? (q.id === me.id ? ' triffst' : ' trifft') + ' und ' + (q.id === me.id ? 'holst ' : 'holt ') + C(x.got) + ' aus dem Topf.' : (q.id === me.id ? ' wirfst' : ' wirft') + ' daneben und ' + (q.id === me.id ? 'bekommst ' : 'bekommt ') + (x.got ? C(x.got) + ' zurück.' : 'nichts zurück.')))); });
    if (S.jp > 0) kids.push(potBox(S.jp, 'bleiben im Topf für die nächste gemeinsame Runde.'));
    const what = nx.t === 'group' ? 'Gemeinsame Runde' : nx.t === 'pair' ? 'Zweierrunde der beiden Letzten' : nx.t === 'round' ? 'Runde ' + nx.r + (nx.bl ? ' · Blindrunde' : ' mit ' + (GAMES[nx.game] ? GAMES[nx.game].name : '')) : 'Siegerehrung';
    kids.push(h('div', 'nextbox', null, [h('span', 'lbl', 'Als Nächstes'), h('span', 'val', what), h('span', 'lbl', nx.t === 'end' ? 'Das war die letzte Runde' : left > 0 ? 'Noch ' + left + (left === 1 ? ' Runde' : ' Runden') + ' zu spielen' : 'Die letzte Runde läuft')]));
  } else if (S.ph === 'end') {
    const top = S.p.slice().sort((a, b) => b.sc - a.sc)[0];
    kids.push(h('p', 'small', 'Endstand'), (top ? winBox(S.p.filter(x => x.sc === top.sc).length > 1 ? { id: '', n: S.p.filter(x => x.sc === top.sc).map(x => x.n).join(' & ') } : top, S.p.filter(x => x.sc === top.sc).length > 1 ? 'teilen sich den Sieg' : top.id === me.id ? 'gewinnst die Partie' : 'gewinnt die Partie') : h('h2', null, 'Vorbei')), ranking(false, true));
    // Eigene Serie über mehrere Partien (ab zwei Spielern)
    if (p && S.p.length > 1) {
      const won = !!top && p.sc === top.sc, st = recordMatch(S.c + ':' + S.m, won, isCoins() ? p.sc : null, S.p.filter(x => !x.bot).length); // Partien nur gegen Bots zählen nicht
      kids.push(h('p', won ? 'good' : 'small', won ? (st.streak > 1 ? st.streak + ' Siege in Folge! ' : 'Sieg! ') + 'Insgesamt ' + st.wins + ' von ' + st.games + ' Partien gewonnen.' : 'Deine Bilanz: ' + st.wins + ' von ' + st.games + ' Partien gewonnen.' + (st.best > 1 ? ' Beste Serie: ' + st.best + '.' : '')));
    }
    const row = h('div', 'row'); if (ses.isHost) row.append(btn('Noch eine Partie', '', rematch));
    else kids.push(h('p', null, 'Bleib hier: ' + (S.p[0] ? S.p[0].n : 'Der Spielleiter') + ' kann gleich eine neue Partie starten.'));
    row.append(btn('Verlassen', 'ghost', () => { if (ses.isHost || confirm('Wirklich verlassen? Für eine neue Partie müsstest du wieder beitreten.')) quit(); })); kids.push(row);
  }
  // Anzeigen zum Lesen bleiben stehen, bis alle „Weiter“ getippt haben. Text und Zustand aktualisiert okBar(), ohne die Karte neu zu bauen.
  if (S && RULES.hold[S.ph] && p) { const b = btn('Weiter', '', goOn), sk = btn('', 'ghost', forceOn); b.id = 'okbtn'; sk.id = 'okskip'; sk.hidden = true; kids.push(h('div', 'okbar', null, [b, h('span', 'oktxt', ''), sk])); }
  $('cin').replaceChildren(...kids); okBar();
}
let okKey = '', okT0 = 0;
function okBar() {
  const S = ses.S, b = $('okbtn'), p = mine(); if (!b || !S || !RULES.hold[S.ph]) return;
  const need = S.p.filter(x => !x.out), rdy = need.filter(x => x.rd).length, me_ = ses.my.ok === S.pc || (p && p.rd), out = p && p.out;
  b.hidden = !!me_ || !!out;
  // Es fehlen: höchstens drei Namen, sonst die Zahl. Ohne Zeitgrenze: Erst wenn alle getippt haben, geht es weiter.
  const miss = need.filter(x => !x.rd && !(me_ && x.id === me.id)), who = miss.length > 3 ? miss.slice(0, 2).map(x => x.n).join(', ') + ' und ' + (miss.length - 2) + ' weitere' : miss.map(x => x.n).join(miss.length === 2 ? ' und ' : ', ');
  const t = !miss.length ? 'Alle bereit' : me_ || out ? 'Warte auf ' + who : rdy + ' von ' + need.length + ' bereit. Weiter geht es, wenn alle getippt haben.';
  // Notausgang für den Spielleiter, falls ein Handy weg ist
  if (okKey !== S.c + ':' + S.pc) { okKey = S.c + ':' + S.pc; okT0 = Date.now(); }
  const sk = $('okskip'), show = ses.isHost && (me_ || out) && miss.length > 0 && Date.now() - okT0 > RULES.skipSecs * 1000;
  if (sk) { if (sk.hidden === !!show) sk.hidden = !show; const l = 'Ohne ' + (miss.length === 1 ? miss[0].n : miss.length + ' Spieler') + ' weiter'; if (show && sk.textContent !== l) sk.textContent = l; }
  if (b.nextSibling.textContent !== t) b.nextSibling.textContent = t;
}
// Ton und Effekte beim Wechsel der Phase
function onPhase(S, p) {
  const tp = isCoins() ? turnP() : null;
  if (S.ph === 'reveal') { if (tp && tp.ok) sfx.right(); else sfx.wrong(); if (tp && tp.id === me.id) recordQuiz(S.c + ':' + S.m + ':' + S.r, !!tp.ok); }
  else if (S.ph === 'tres') { if (tp && tp.gain > 0) { sfx.jackpot(); fx.hype = 1; confettiRain(50); } else if (tp && tp.mu) sfx.coin(); else sfx.wrong(); }
  else if (S.ph === 'quiz') { if (myTurn()) { sfx.go(); buzz(60); } else sfx.beep(); }
  else if (S.ph === 'end') { confettiRain(140); fx.hype = 1; sfx.win(); }
  else if (['bet', 'bint', 'gbid', 'gintro', 'gtie', 'gwin', 'gest', 'gord', 'gstop', 'gpuz', 'gsz', 'gcap', 'gcv', 'gpk', 'pbid', 'pq'].includes(S.ph)) sfx.go();
  else if (S.ph === 'pres') { if (S.pr && S.pr.ok) sfx.right(); else sfx.wrong(); }
  else if (S.ph === 'gdo') { if (myTurn()) { sfx.go(); buzz(60); } else sfx.beep(); }
  else if (S.ph === 'gres') { if (S.g && S.g.ok) sfx.right(); else sfx.wrong(); }
  else if (S.ph === 'gimp') { sfx.go(); if (S.g && S.g.imp && S.g.imp.id === me.id) buzz([60, 40, 60]); }
  else if (S.ph === 'cask') sfx.beep();
  else if (S.ph === 'dask') { sfx.go(); if (S.du && (S.du.a === me.id || S.du.b === me.id)) buzz(60); }
  else if (S.ph === 'dres') { if (S.du && (S.du.a === me.id || S.du.b === me.id) && S.du.w) recordDuel(S.c + ':' + S.m + ':' + S.r, S.du.w === me.id); if (S.du && S.du.w === me.id) { sfx.jackpot(); confettiRain(60); } else if (S.du && S.du.w && (S.du.a === me.id || S.du.b === me.id)) sfx.wrong(); else sfx.coin(); }
  else if (S.ph === 'cres') { if (tp && tp.gain > 0) { sfx.jackpot(); confettiRain(40); } else if (tp && tp.gain < 0) sfx.wrong(); else sfx.coin(); }
}

let lastKey = '', lastTick = '', lastSec = -1, lastPh = '', alRang = false, pauseAt = 0;
let splashKey = '', qPage = 0;
function splash(mine, txt, sub) {
  document.querySelectorAll('.splash').forEach(e => e.remove());
  const el = h('div', 'splash' + (mine ? ' mine' : ''), null, [h('span', 'sp1', sub ? 'Spieler ' + sub : 'Jetzt'), h('span', 'sp2', txt)]);
  document.body.append(el); setTimeout(() => el.remove(), 1700);
}
// Wo sind wir gerade? Jede Runde hat zwei Teile (Fragerunde, gemeinsame Runde), dazu kommen Extras. Jeder Teil läuft in
// denselben vier Schritten: Setzen, Aufgabe, Wurf, Stand.
function whereAmI(S) {
  if (!S || S.mode !== 'coins' || S.ph === 'lobby' || S.ph === 'end') return null;
  const ph = S.ph, ex = S.du ? 'Duell' : S.cu ? 'Aufholwürfe' : S.pr ? 'Zweierrunde' : null;
  if (S.ph === 'intro') return null;
  const part = ex || (S.g ? 'Gemeinsame Runde' : 'Einzelrunde');
  const step = ['bet', 'gbid', 'pbid', 'dask', 'cask'].includes(ph) ? 0 : ['quiz', 'reveal', 'bint', 'gintro', 'gtie', 'gdo', 'gwin', 'gest', 'gord', 'gstop', 'gpuz', 'gsz', 'gcap', 'gcv', 'gpk', 'pq', 'pres'].includes(ph) ? 1 : ['ready', 'throw', 'tres', 'gres', 'gpick', 'gimp'].includes(ph) ? 2 : 3;
  return { part, step };
}
let stepKey = '', doneMap = {}, doneKey = '', rosterKey = '', rosterDone = {};
// Ton, wenn ein Mitspieler in einer Phase fertig ist, in der alle gleichzeitig dran sind (der Haken steht in der Spielerleiste)
function watchDone(S) {
  const par = ['bet', 'gbid', 'gtie', 'gest', 'gord', 'gstop', 'gsz', 'gcap', 'gcv', 'pbid', 'pq'].includes(S.ph), k = S.m + ':' + S.r + ':' + S.ph + ':' + (S.g ? S.g.tr || 0 : 0);
  if (k !== doneKey) { doneKey = k; doneMap = {}; S.p.forEach(x => { doneMap[x.id] = true; }); if (par) S.p.forEach(x => { doneMap[x.id] = isDone(S, x); }); return; }
  if (!par) return;
  S.p.forEach(x => { const d = isDone(S, x); if (d && !doneMap[x.id] && x.id !== me.id && !x.out) sfx.beep(); doneMap[x.id] = d; });
}
const isDone = (S, x) => RULES.hold[S.ph] ? !!x.rd : S.ph === 'bet' || S.ph === 'gbid' || S.ph === 'pbid' ? x.bet != null : S.ph === 'gtie' ? !!x.gt : S.ph === 'pq' ? !!x.ad : !!x.gv;
export function ui() { draw_(); const c = $('card'); fitCard($('home')); fitCard(c, true); }
addEventListener('resize', () => ui());
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { document.querySelectorAll('.card').forEach(c => { c._fit = null; }); ui(); });
function draw_() {
  const { mode } = ses;
  $('home').hidden = mode !== 'home'; $('hud').hidden = mode === 'home' || mode === 'pick' || mode === 'stats' || mode === 'qstats';
  $('netmsg').textContent = ses.net === 'off' ? 'Mehrspieler ist hier nicht verfügbar. Training geht.' : ses.netKind === 'local' ? 'Lokaler Testmodus: Mitspieler nur in Fenstern dieses Browsers.' : 'Mehrspieler bereit.';
  const tk = (() => { try { return new URLSearchParams(location.search).get('test'); } catch (e) { return null; } })();
  if (tk && KINDS[tk]) $('netmsg').textContent = 'Testmodus „' + KINDS[tk] + '“: Einer tippt auf „Neues Spiel“, die anderen geben den Code ein. ' + $('netmsg').textContent;
  $('ver').textContent = 'Version ' + (ctx.version || '?');
  $('hmute').textContent = isMuted() ? '🔇' : musicOn() ? '🎵' : '🔊'; $('hmute').setAttribute('aria-label', isMuted() ? 'Ton ist aus' : musicOn() ? 'Musik und Töne sind an' : 'Nur Töne sind an');
  music();
  const card = $('card'), sub = $('sub'), tick = $('ticker'), hc = $('hcoins');
  // Pause: Jeder Spieler darf anhalten und weiterlaufen lassen. Bei allen liegt solange ein Schild über dem Spiel.
  const G = mode === 'game' ? ses.S : null, pz = !!G && !!G.pz;
  $('hpause').hidden = !(G && mine() && G.ph !== 'lobby' && G.ph !== 'end'); $('pause').hidden = !pz;
  if (pz) { $('bresume').hidden = !mine(); $('pausetxt').textContent = (G.pzn && G.pzn !== (mine() || {}).n ? G.pzn + ' hat' : 'Du hast') + ' das Spiel angehalten. Jeder kann es weiterlaufen lassen.'; if (!pauseAt) pauseAt = performance.now(); }
  else if (pauseAt) {
    // Weiter: Uhren, die nur auf diesem Handy laufen (Stoppuhr, Lichtfolge, Merkbilder), um die Pause verschieben
    const d = performance.now() - pauseAt; pauseAt = 0; stopT0 += d; flT0 += d; sqT0 += d; cupsT0 += d; memoT0 += d; goneT0 += d; lastKey = ''; betBuilt = '';
    [2700, 4200].forEach(ms => setTimeout(() => { lastKey = ''; ui(); }, ms));
  }
  if (mode !== 'game') { $('steps').hidden = true; stepKey = ''; }
  if (mode === 'home') { card.hidden = true; lastPh = ''; lastKey = ''; return; }
  if (mode === 'qstats') {
    // Auswertung der Fragen auf diesem Handy: Was wird selten, was fast immer richtig beantwortet?
    card.hidden = false;
    if (lastKey !== 'qstats') {
      lastKey = 'qstats'; card.className = 'card';
      const all = questionStats().filter(x => x.n >= 2).sort((a, b) => a.ok / a.n - b.ok / b.n), ul = h('ul', 'plist tight'), PP = 10, pages = Math.max(1, Math.ceil(all.length / PP)); qPage = clamp(qPage, 0, pages - 1);
      all.slice(qPage * PP, qPage * PP + PP).forEach(x => ul.append(h('li', null, null, [h('span', 'nm', x.kind + ': ' + x.label), h('span', 'pt', x.ok + ' von ' + x.n)])));
      $('cin').replaceChildren(h('h2', null, 'Fragen-Auswertung'), h('p', 'small', all.length ? 'Schwerste zuerst. Gezählt wird auf dem Handy, das die Partien leitet, ab zwei Versuchen pro Frage.' : 'Noch keine Frage wurde zweimal gestellt. Die Liste füllt sich mit jeder Partie, die dieses Handy leitet.'), ul,
        ...(pages > 1 ? [h('div', 'row', null, [btn('◀', 'ghost slim', () => { qPage--; lastKey = ''; ui(); }), h('p', 'pgno', (qPage + 1) + ' / ' + pages), btn('▶', 'ghost slim', () => { qPage++; lastKey = ''; ui(); })])] : []), btn('Zurück', '', () => { lastKey = ''; ses.mode = 'stats'; ui(); }));
    }
    return;
  }
  if (mode === 'stats') {
    card.hidden = false;
    if (lastKey !== 'stats') {
      lastKey = 'stats'; card.className = 'card';
      const s = stats(), pct = (a, b) => b ? ' (' + Math.round(a / b * 100) + ' %)' : '', row = (k, v) => h('li', null, null, [h('span', 'nm', k), h('span', 'pt', String(v))]), ul = h('ul', 'plist tight');
      ul.append(row('Partien', s.games), row('Siege', s.wins + pct(s.wins, s.games)), row('Siege in Folge', s.streak), row('Beste Siegesserie', s.best),
        row('Richtige Antworten', s.quizOk + ' von ' + s.quiz + pct(s.quizOk, s.quiz)), row('Beste Antwortserie', s.quizBest),
        row('Treffer', s.hit + ' von ' + s.thr + pct(s.hit, s.thr)), row('Duelle gewonnen', s.duelWins + ' von ' + s.duels), row('Meiste Coins am Ende', s.maxCoins));
      cols(ul, 9 + GAME_IDS.length); GAME_IDS.forEach(id => ul.append(row('Rekord ' + GAMES[id].name, +(store('co-best-' + id) || 0))));
      // Cloud-Sicherung: Name plus PIN, damit die Statistik einen geleerten Browser übersteht und auf andere Geräte mitkommt
      const cl = h('div', 'cloud'), link = cloudLink(), again = () => { lastKey = ''; ui(); };
      if (!cloudOk) cl.append(h('p', 'small', 'Cloud-Sicherung ist hier nicht verfügbar.'));
      else if (link) {
        const t = link.at ? new Date(link.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'noch nie';
        cl.append(h('p', 'small', (link.err ? 'Letzter Abgleich fehlgeschlagen. ' : '') + 'In der Cloud gesichert als ' + link.name + '. Letzter Abgleich: ' + t + '.'),
          h('div', 'row', null, [btn('Jetzt abgleichen', 'ghost slim', e => { cloudSync().then(again); }), btn('Trennen', 'ghost slim', () => { cloudUnlink(); again(); })]));
      } else {
        const nm = h('input', 'field'), pin = h('input', 'field pin'), msg = h('p', 'small', 'Sichern oder zurückholen: Name und eine vierstellige PIN, die du dir merkst. Mit denselben Angaben holst du alles auf jedem Gerät zurück.');
        nm.maxLength = 14; nm.placeholder = 'Name'; nm.value = me.name || ''; nm.autocomplete = 'off'; nm.setAttribute('aria-label', 'Name für die Sicherung');
        pin.maxLength = 4; pin.placeholder = 'PIN'; pin.inputMode = 'numeric'; pin.autocomplete = 'off'; pin.setAttribute('aria-label', 'Vierstellige PIN');
        const go = btn('Sichern', 'alt', () => {
          if (!nm.value.trim() || !/^\d{4}$/.test(pin.value)) { msg.textContent = 'Bitte einen Namen und genau vier Ziffern eingeben.'; msg.className = 'bad'; return; }
          go.disabled = true; msg.className = 'small'; msg.textContent = 'Gleiche ab …';
          cloudConnect(nm.value, pin.value).then(ok => { if (ok) again(); else { go.disabled = false; msg.textContent = 'Das hat nicht geklappt. Besteht eine Internetverbindung?'; msg.className = 'bad'; } });
        });
        cl.append(msg, h('div', 'row', null, [nm, pin]), go);
      }
      $('cin').replaceChildren(h('h2', null, 'Statistik'), h('p', 'small', 'Es zählen Partien ab zwei Spielern.'), ul, cl,
        h('div', 'row', null, [btn('Zurücksetzen', 'ghost', () => { if (confirm('Statistik wirklich löschen?')) { resetStats(); cloudSync(true); lastKey = ''; ui(); } }), btn('Zurück', '', () => { lastKey = ''; ses.mode = 'home'; ui(); })]), btn('Fragen-Auswertung', 'ghost slim', () => { lastKey = ''; ses.mode = 'qstats'; ui(); }));
    }
    return;
  }
  if (mode === 'pick') {
    // Training: Disziplin wählen. Nur hier steht die Übersicht der Minispiele.
    card.hidden = false;
    if (lastKey !== 'pick') {
      lastKey = 'pick'; card.className = 'card';
      $('cin').replaceChildren(h('h2', null, 'Training'), h('p', null, 'Welche Disziplin?'),
        h('div', 'grid2', null, GAME_IDS.map(id => btn(GAMES[id].name, id === ses.pracGame ? '' : 'alt', () => { lastKey = ''; ctx.startPractice(id); }))),
        ...(SOON.length ? [h('p', 'small', 'Kommt noch:'), h('div', 'soon', null, SOON.map(n => h('span', null, n)))] : []),
        btn('Zurück', 'ghost', () => { lastKey = ''; ses.mode = 'home'; ui(); }));
    }
    return;
  }
  if (mode === 'practice') {
    card.hidden = true; tick.hidden = true; hc.hidden = true;
    $('hcode').hidden = false; $('hcode').textContent = 'Training'; $('hround').textContent = prac.pts + ' Punkte'; $('htime').textContent = '';
    sub.classList.remove('watch'); sub.hidden = false; sub.textContent = 'Serie ' + prac.streak + ' · Rekord ' + prac.best + (prac.streak > 2 ? ' · Ziel wird schneller' : ''); return;
  }
  sync();
  const S = ses.S, T = ses.T, p = mine();
  const phKey = S ? S.m + ':' + S.r + ':' + S.ph + ':' + (S.turn || '') : '';
  // Wechsel des Spielers: kurz und groß einblenden, wer jetzt dran ist
  if (S && S.ph === 'quiz' && S.turn && isCoins()) {
    const sk = S.m + ':' + S.r + ':' + S.turn;
    if (sk !== splashKey) { splashKey = sk; const tp = S.p.find(x => x.id === S.turn), i = (S.order || []).indexOf(S.turn), n = (S.order || []).length; if (tp) splash(tp.id === me.id, tp.id === me.id ? 'Du bist dran' : tp.n + ' ist dran', i >= 0 && n > 1 ? (i + 1) + ' von ' + n : ''); }
  }
  if (phKey !== lastPh) { lastPh = phKey; viewAt = performance.now(); if (S && S.ph !== 'lobby') lobV = ''; betBuilt = ''; if (S) onPhase(S, p); } // neue Phase: Die Karte darf wieder neu gebaut werden, auch wenn jemand die Setzzeit hat ablaufen lassen
  $('hcode').textContent = 'Code ' + ses.code.toUpperCase(); $('hcode').hidden = !!S && S.ph !== 'lobby'; // im Spiel braucht niemand den Code, der Platz gehört Runde, Coins und Zeit
  // Phasenanzeige unter der Leiste
  const w = whereAmI(S), sk = w ? w.part + w.step : '', st = $('steps');
  if (sk !== stepKey) { stepKey = sk; st.hidden = !w; if (w) st.replaceChildren(h('span', 'part', w.part), ...['1 Setzen', '2 Aufgabe', '3 Wurf', '4 Stand'].map((t, i) => h('span', 'step' + (i === w.step ? ' on' : i < w.step ? ' past' : ''), t))); }
  if (S) watchDone(S);
  $('hround').textContent = S && S.r ? 'Runde ' + Math.min(S.r, S.n) + ' von ' + S.n : (p ? p.n : '');
  hc.hidden = !(S && isCoins() && p && S.ph !== 'lobby'); if (!hc.hidden) hc.textContent = C(p.sc);
  const seqPh = !!S && S.ph === 'gstop' && !!S.g && S.g.kind === 'seq'; // Lichtfolge zeigt ihre Zeit, die Stoppuhr natürlich nicht
  const pkAct = !!S && S.ph === 'gpk' && !!S.g && !!S.g.pk && S.g.pk.st === 'act'; // Poker zeigt die Zeit nur, solange jemand überlegt
  const timed = seqPh || pkAct || S && ['throw', 'ready', 'bet', 'quiz', 'gbid', 'gtie', 'gest', 'gord', 'gpuz', 'gsz', 'gcap', 'gcv', 'gdo', 'gpick', 'gimp', 'cask', 'dask', 'pbid', 'pq'].includes(S.ph), sec = Math.max(0, Math.ceil((ses.deadline - Date.now()) / 1000));
  $('htime').textContent = seqPh || pkAct || S && ['throw', 'bet', 'quiz', 'gbid', 'gtie', 'gest', 'gord', 'gpuz', 'gsz', 'gcap', 'gcv', 'gdo', 'gpick', 'gimp', 'cask', 'dask', 'pbid', 'pq', 'intro'].includes(S.ph) ? sec + ' s' : '';
  if (timed && sec !== lastSec) { lastSec = sec; if (S.ph === 'ready' && sec > 0) sfx.beep(); else if (sec <= 3 && sec > 0) sfx.beep(); }
  const thr = !!S && S.ph === 'throw';
  // Coin-Partie: Reihenfolge der Spieler, der Aktive ist gelb hinterlegt
  const strip = !!S && isCoins() && !!S.turn && ['quiz', 'reveal', 'ready', 'tres', 'gdo', 'gres', 'gpick', 'cask', 'cres', 'dask'].includes(S.ph);
  // Beim Wurf in der Coin-Partie bleibt die Leiste schmal, damit sie das Ziel nicht verdeckt
  const duelThr = thr && !isCoins();
  // Beim Setzen steht oben die Tabelle der Coins (Stand vor dem Einsatz)
  const table = !!S && isCoins() && (S.ph === 'bet' || S.ph === 'gbid' || S.ph === 'pbid');
  // Spielerleiste: Außerhalb des Wurfs stehen alle Spieler groß über dem Spielfeld, mit Coins und dem, was sie gerade tun
  const roster = !!S && isCoins() && !['lobby', 'intro', 'scores', 'end'].includes(S.ph);
  card.hidden = thr; tick.hidden = !(duelThr || strip || table || roster); tick.classList.toggle('roster', roster); tick.classList.toggle('mini', roster && thr); tick.classList.toggle('two', roster && !thr && S.p.length > 4); tick.classList.toggle('many', roster && thr && S.p.length > 3); sub.classList.remove('watch');
  if (roster) {
    const tk = 'R' + JSON.stringify([S.ph, S.turn, S.ti, S.jp, S.p.map(x => [x.id, x.n, x.sc, x.bet, x.stk, x.gain, x.ad, x.gv, x.gt, x.rd, x.out])]);
    if (tk !== lastTick) {
      lastTick = tk;
      const hide = S.ph === 'bet' || S.ph === 'gbid' || S.ph === 'pbid', wait = !!RULES.hold[S.ph] || ['bet', 'gbid', 'gest', 'gord', 'gstop', 'gsz', 'gcap', 'gcv'].includes(S.ph), part1 = !S.g && !S.pr && !S.cu && !S.du && ['quiz', 'reveal', 'ready', 'tres'].includes(S.ph);
      const coinsOf = x => x.sc + (hide ? x.bet || 0 : 0), list = S.p.slice().sort((a, b) => coinsOf(b) - coinsOf(a)), rk = 'D' + S.m + ':' + S.r + ':' + S.ph;
      if (rk !== rosterKey) { rosterKey = rk; rosterDone = {}; list.forEach(x => { if (isDone(S, x)) rosterDone[x.id] = true; }); }
      tick.replaceChildren(...list.map(x => {
        const out = x.sc <= 0 && !(x.bet > 0), turn = x.id === S.turn, done = isDone(S, x), idx = (S.order || []).indexOf(x.id), had = part1 && idx > -1 && idx < S.ti;
        let st = '', cls = '';
        if (out) { st = 'raus'; cls = ' out'; }
        else if (turn) { st = 'dran'; cls = ' turn'; }
        else if (had) { const g = x.gain || 0; st = g > 0 ? '+' + g : g < 0 ? '−' + (-g) : '±0'; cls = g > 0 ? ' pos' : g < 0 ? ' neg' : ''; }
        else if (wait || S.ph === 'gtie' || S.ph === 'pbid' || S.ph === 'pq') { if (done) { st = '✓'; cls = ' done' + (rosterDone[x.id] ? '' : ' pop'); rosterDone[x.id] = true; } else if (wait) { st = '…'; cls = ' wait'; } }
        // Einsatz: beim Setzen geheim (nur „gesetzt“), danach steht er bis zum Ende der Runde da, auch wenn er schon verloren ist
        const be = out ? '' : hide ? (x.bet > 0 ? (S.p.length > 4 ? '✓' : 'gesetzt') : '…') : x.bet > 0 || x.stk > 0 ? String(x.bet || x.stk) : '–';
        return h('span', 'ptile' + (x.id === me.id ? ' me' : '') + cls, null, [h('span', 'rk', (list.findIndex(y => coinsOf(y) === coinsOf(x)) + 1) + '.'), h('span', 'nm', x.n), h('span', 'st', st), h('span', 'be', be), h('span', 'co', String(coinsOf(x)))]);
      }));
      // Kopfzeile mit den Spaltennamen, in der gemeinsamen Runde unten der Topf
      const hd = () => h('span', 'thead', null, [h('span', 'nm', 'Spieler'), h('span', 'be', 'Einsatz'), h('span', 'co', hide ? 'Coins' : 'Übrig')]);
      if (!thr) { tick.prepend(hd()); if (S.p.length > 4) tick.prepend(hd()); }
      if (inPot()) { const t = (S.jp || 0) + (S.g.set || hide ? 0 : S.p.reduce((n, x) => n + (x.bet || 0), 0)); if (t || !hide) tick.append(h('span', 'tpot', null, [h('span', null, '◉ Im Topf'), h('b', null, String(t))])); }
    }
  } else if (duelThr || strip || table) {
    const tk = JSON.stringify([S.turn, S.ph === 'throw', table, S.p.map(x => [x.id, x.pts, x.done, x.made, x.sc])]);
    if (tk !== lastTick) {
      lastTick = tk;
      const list = strip ? (S.order || []).map(id => S.p.find(x => x.id === id)).filter(Boolean) : table ? S.p.slice().sort((a, b) => (b.sc + (b.bet || 0)) - (a.sc + (a.bet || 0))) : S.p.slice().sort((a, b) => (b.sc + b.pts) - (a.sc + a.pts));
      tick.replaceChildren(...list.map(x => h('span', 'chip' + (x.id === me.id ? ' me' : '') + (strip ? (x.id === S.turn ? ' turn' : '') : (x.done && !table ? ' done' : '')),
        strip ? (x.id === S.turn ? '▶ ' : '') + x.n + ' ' + x.sc : table ? x.n + ' ' + (x.sc + (x.bet || 0)) : x.n + ' ' + (x.sc + (x.id === me.id && T ? T.pts : x.pts)))));
    }
  }
  if (thr) {
    sub.hidden = false;
    if (isCoins()) {
      const tp = turnP(), iThrow = (S.tw || []).includes(me.id);
      if (S.g && S.g.kind === 'bet') { const f = id => S.p.find(x => x.id === id), da = f(S.g.a), db = f(S.g.b); sub.textContent = 'Wettduell · ' + (da ? da.n + ' ' + da.made : '?') + ' : ' + (db ? db.made + ' ' + db.n : '?'); }
      else if (S.du) { const [da, db] = duP(); sub.textContent = 'Duell · ' + (da ? da.n + ' ' + da.made : '?') + ' : ' + (db ? db.made + ' ' + db.n : '?'); }
      else if (iThrow) sub.textContent = T && T.done ? 'Fertig.' : S.cu ? 'Jeder Treffer bringt ' + C(S.cu.price) : inPot() ? potOddsShort(GAMES[S.game]) : GAMES[S.game].odds;
      else sub.textContent = (tp ? tp.n + ' wirft' : 'Die anderen werfen') + ' · ' + (S.cu ? 'Aufholwürfe' : inPot() ? 'um den Topf' : GAMES[S.game].odds);
      sub.classList.toggle('watch', !iThrow);
    }
    else if (T && !T.done) sub.textContent = 'Diese Runde: ' + T.pts + ' Punkte' + (T.streak >= 3 ? ' · Serie ' + T.streak : '');
    else if (T) sub.textContent = T.pts + ' Punkte in dieser Runde. Du schaust den anderen zu.';
    else sub.textContent = 'Du schaust zu.';
  } else if (S && !ses.isHost && Date.now() - ses.lastState > 6000 && S.ph !== 'end') { sub.hidden = false; sub.textContent = 'Keine Verbindung zum Handy mit dem Spiel …'; }
  else sub.hidden = true;
  const key = JSON.stringify([lobV, ses.code, ses.net, !!ses.room, ses.isHost, Object.assign({}, ses.my, { ok: 0 }), S && [S.ph, S.m, S.r, S.n, S.mode, S.pool, S.start, S.qa, S.turn, S.pick, S.turn === me.id ? 0 : S.arr, S.ph === 'ready' ? sec : 0, S.p.map(x => [x.id, x.n, x.sc, x.gain, x.bet, x.ad, x.ok, x.mu, x.out, x.call, x.gv, x.gt, x.hc, x.rk, x.rk0]), S.g, S.cu, S.tw, S.du, S.pr, S.nx, S.jp, S.p.map(x => x.gb)], !S && Date.now() - ses.joinedAt > 5000]);
  // Wer gerade Coins einwirft, wird nicht unterbrochen, nur weil ein anderer fertig ist
  const betting = !!S && (S.ph === 'bet' || S.ph === 'gbid' || S.ph === 'pbid') && !!p && !p.out && p.bet == null && ses.my.bet == null;
  if (betting && betVal > 0 && betKey === ses.my.k && ses.deadline - Date.now() < 700) { // Zeit um: Eingeworfenes zählt – aber nur, was in dieser Runde eingeworfen wurde
    if (S.ph === 'bet') placeBet(betVal); else if (S.ph === 'pbid') pairBet(betVal); else if (S.g && S.g.kind === 'bet') placeGroupBid(gCall || 0, betVal); 
  }
  if (betting && S.ph === 'gbid' && S.g && S.g.kind === 'call' && gCall && gKey === ses.my.k && ses.deadline - Date.now() < 700) placeGroupBid(gCall, groupBet(p)); // Zeit um: eingestellte Ansage zählt
  const tying = !!S && S.ph === 'gtie' && !!S.g && !!S.g.tie && S.g.tie.includes(me.id) && !!p && !p.gt && !(ses.my.tie && ses.my.tie.k === S.g.tr);
  if (tying && gCall && ses.deadline - Date.now() < 700) placeTie(gCall); // Zeit um: eingestellte Zahl zählt
  const guessing = !!S && !!p && !p.out && !p.gv && ((S.ph === 'gest' && ses.my.est == null) || (S.ph === 'gord' && ses.my.ord == null) || (S.ph === 'gstop' && ses.my.stop == null) || (S.ph === 'gpuz' && ses.my.pz == null) || (S.ph === 'gsz' && ses.my.sz == null) || (S.ph === 'gcap' && !ses.my.cap));
  if (guessing && S.ph === 'gsz' && S.g && S.g.kind === 'map') { if (mapVal && ses.deadline - Date.now() < 700) sendPin(mapVal.lo, mapVal.la); } // Zeit um: der gesetzte Punkt zählt
  else if (guessing && S.ph === 'gsz' && ses.deadline - Date.now() < 700) sendSize(szVal); // Zeit um: aktuelle Größe zählt
  if (guessing && S.ph === 'gstop' && S.g && S.g.kind === 'seq' && sqKey === ses.my.k && ses.deadline - Date.now() < 700) sendStop(sqOk); // Zeit um: bisheriger Stand zählt
  if (guessing && S.ph === 'gstop' && S.g && S.g.kind === 'spam' && spKey === ses.my.k && ses.deadline - Date.now() < 700) sendStop(spN);
  if (guessing && S.ph === 'gcap' && capKey === ses.my.k && (capA.trim() || capB.trim()) && ses.deadline - Date.now() < 700) sendCap(capA, (SZENEN[(S.g.scs || [])[capStep]] || {}).f ? '' : capB, capStep); // Zeit um: Getipptes zählt
  okBar();
  const asking = !!S && S.ph === 'dask' && !!S.du && S.du.a === me.id && ses.my.du == null;
  if (key !== lastKey) { if ((betting || tying || asking || guessing) && betBuilt === ses.my.k) return; lastKey = key; if (!thr) build(); }
}
