// Oberfläche: Leiste oben und Karten unten. Alles DOM, die Leinwand gehört den Minispielen.
import { $, h, clamp } from './util.js';
import { audio, sfx, isMuted } from './audio.js';
import { ses, me, mine, sync, quit, startMatch, rematch, setOpt, placeBet, answer } from './session.js';
import { RULES, GAME_IDS } from './config.js';
import { GAMES } from './games/index.js';
import { confettiRain, fx } from './stage.js';

let prac = null;
export function bindUI(o) { prac = o.prac; }

function btn(txt, cls, fn) { const b = h('button', 'btn ' + (cls || ''), txt); b.type = 'button'; b.onclick = () => { audio(); fn(); }; return b; }
function sel(label, opts, val, fn) {
  const s = h('select', 'field'); s.setAttribute('aria-label', label);
  opts.forEach(([v, t]) => { const o = h('option', null, t); o.value = v; if (String(v) === String(val)) o.selected = true; s.append(o); });
  s.onchange = () => fn(s.value); return s;
}
const isCoins = () => ses.S.mode === 'coins';
const discName = d => GAMES[d] ? GAMES[d].name : 'Gemischt';

function ranking(showGain) {
  const S = ses.S, ul = h('ol', 'plist'), unit = isCoins() ? ' C' : ' P';
  S.p.slice().sort((a, b) => b.sc - a.sc).forEach((p, i) => {
    const li = h('li', p.id === me.id ? 'me' : '', null, [h('span', 'rk', String(i + 1)), h('span', 'nm', p.n)]);
    if (showGain) li.append(h('span', 'gn' + (p.gain < 0 ? ' neg' : ''), (p.gain >= 0 ? '+' : '') + p.gain));
    li.append(h('span', 'pt', p.sc + unit)); ul.append(li);
  });
  return ul;
}
function share() {
  const url = location.origin + location.pathname + '?c=' + ses.code;
  if (navigator.share) navigator.share({ title: document.title, text: 'Spielcode ' + ses.code.toUpperCase(), url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { $('sharemsg') && ($('sharemsg').textContent = 'Link kopiert.'); }).catch(() => {});
}

let betVal = 1, betKey = '';
function buildBet(kids, p) {
  const S = ses.S;
  kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + ' · danach ' + GAMES[S.game].name), h('h2', null, 'Coins einwerfen'));
  if (!p) { kids.push(h('p', null, 'Du schaust zu.')); return; }
  if (p.bet != null || ses.my.bet != null) {
    kids.push(h('div', 'big', String(p.bet != null ? p.bet : ses.my.bet)), h('p', null, 'Eingeworfen. Warte auf die anderen …'));
    const ul = h('ul', 'plist'); S.p.forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', x.n), h('span', 'pt', x.bet != null ? x.bet + ' C' : '…')]))); kids.push(ul);
    return;
  }
  if (betKey !== ses.my.k) { betKey = ses.my.k; betVal = clamp(Math.round(p.sc / 5) || 1, 1, p.sc); }
  betVal = clamp(betVal, 1, p.sc);
  const val = h('div', 'big', String(betVal)), set = v => { betVal = clamp(Math.round(v), 1, p.sc); val.textContent = String(betVal); sfx.beep(); };
  const step = Math.max(1, Math.round(p.sc / 10));
  kids.push(h('p', null, 'Du hast ' + p.sc + ' Coins. Wie viele setzt du?'));
  kids.push(h('div', 'row bet', null, [btn('−', 'ghost sq', () => set(betVal - step)), val, btn('+', 'ghost sq', () => set(betVal + step))]));
  kids.push(h('div', 'row', null, [btn('Min', 'ghost', () => set(1)), btn('Hälfte', 'ghost', () => set(p.sc / 2)), btn('Alles', 'ghost', () => set(p.sc))]));
  kids.push(btn('Einwerfen', '', () => { sfx.coin(); placeBet(betVal); }));
  kids.push(h('p', 'small', 'Richtige Antwort und Treffer: Einsatz verdoppelt. Sonst ist er weg.'));
}
function buildQuiz(kids, p, reveal) {
  const S = ses.S, q = S.q || { f: '', a: [] };
  kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + (p && p.bet ? ' · dein Einsatz: ' + p.bet + ' Coins' : '')), h('h3', 'q', q.f));
  const pick = ses.my.ans;
  q.a.forEach((t, i) => {
    const b = h('button', 'opt' + (pick === i ? ' sel' : '') + (reveal && i === S.qa ? ' good' : '') + (reveal && pick === i && i !== S.qa ? ' wrong' : ''), t);
    b.type = 'button'; b.disabled = reveal || pick != null || !p;
    b.onclick = () => { audio(); sfx.beep(); answer(i); };
    kids.push(b);
  });
  if (reveal) {
    if (!p) kids.push(h('p', null, 'Du schaust zu.'));
    else if (p.ok) kids.push(h('p', 'good', 'Richtig! Du darfst werfen.'));
    else kids.push(h('p', 'bad', (pick == null ? 'Keine Antwort. ' : 'Falsch. ') + (p.bet || 0) + ' Coins sind weg.'));
  } else kids.push(h('p', 'small', S.p.filter(x => x.ad).length + ' von ' + S.p.length + ' haben geantwortet.'));
}
function build() {
  const c = $('card'), S = ses.S, p = mine(), kids = [];
  if (!S) {
    kids.push(h('h2', null, 'Suche Spiel ' + ses.code.toUpperCase() + ' …'));
    if (ses.net === 'off') kids.push(h('p', 'bad', 'Mehrspieler ist gerade nicht verfügbar.'));
    else if (Date.now() - ses.joinedAt > 5000) kids.push(h('p', null, 'Noch nichts gefunden. Stimmt der Code, und hat das Handy mit dem Spiel die Seite offen?'));
    kids.push(btn('Zurück', 'ghost', quit));
  } else if (S.ph === 'lobby') {
    kids.push(h('p', 'small', 'Spielcode'), h('div', 'code', S.c.toUpperCase()));
    kids.push(h('p', 'small', ses.room ? (ses.netKind === 'local' ? 'Lokaler Testmodus: Mitspieler öffnen die Seite in einem weiteren Fenster dieses Browsers.' : 'Alle anderen öffnen diese Seite und geben den Code ein.') : (ses.net === 'off' ? 'Mehrspieler ist hier gerade nicht verfügbar. Du kannst allein spielen.' : 'Raum wird geöffnet …')));
    const sm = h('p', 'small', ''); sm.id = 'sharemsg';
    if (ses.room && ses.netKind !== 'local') kids.push(btn('Link teilen', 'ghost', share), sm);
    const ul = h('ul', 'plist'); S.p.forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', x.n)]))); kids.push(ul);
    if (ses.isHost) {
      kids.push(h('div', 'row', null, [
        sel('Spielart', [['coins', 'Coin-Partie'], ['duel', 'Wurfduell']], S.mode, v => setOpt('mode', v)),
        sel('Disziplin', [['mix', 'Gemischt'], ...GAME_IDS.map(g => [g, GAMES[g].name])], S.disc, v => setOpt('disc', v))
      ]));
      const row = [sel('Anzahl Runden', [3, 5, 8].map(n => [n, n + ' Runden']), S.n, v => setOpt('n', v))];
      if (isCoins()) row.push(sel('Coins zum Start', RULES.startCoins.map(n => [n, n + ' Coins']), S.start, v => setOpt('start', v)));
      kids.push(h('div', 'row', null, row), btn('Los geht’s', '', startMatch));
    } else {
      kids.push(h('p', 'small', (isCoins() ? 'Coin-Partie mit ' + S.start + ' Coins' : 'Wurfduell') + ' · ' + discName(S.disc) + ' · ' + S.n + ' Runden'));
      kids.push(h('p', null, p ? 'Du bist drin. Gleich geht’s los.' : 'Trete bei …'));
    }
  } else if (S.ph === 'bet') buildBet(kids, p);
  else if (S.ph === 'quiz') buildQuiz(kids, p, false);
  else if (S.ph === 'reveal') buildQuiz(kids, p, true);
  else if (S.ph === 'ready') {
    const g = GAMES[S.game];
    kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + ' · ' + g.name), h('div', 'big', String(Math.max(1, Math.ceil((ses.deadline - Date.now()) / 1000)))));
    if (isCoins()) {
      kids.push(h('p', null, p && p.ok ? 'Ein Wurf. ' + g.goal + ' Dann werden aus ' + p.bet + ' Coins ' + p.bet * 2 + '.' : 'Diesmal schaust du zu.'));
    } else {
      kids.push(h('p', null, (S.r >= 4 ? 'Das Ziel wandert schnell. ' : S.r >= 2 ? 'Das Ziel wandert schneller. ' : 'Das Ziel wandert. ') + S.balls + ' Würfe, der letzte ist Gold und zählt doppelt.'));
      kids.push(h('p', 'small', g.rules));
    }
  } else if (S.ph === 'scores') {
    kids.push(h('h2', null, 'Stand nach Runde ' + S.r + ' von ' + S.n));
    if (isCoins() && p) kids.push(h('p', p.gain > 0 ? 'good' : p.gain < 0 ? 'bad' : '', p.gain > 0 ? 'Verdoppelt! +' + p.gain + ' Coins.' : p.gain < 0 ? (p.ok ? 'Daneben. ' : '') + (-p.gain) + ' Coins weg.' : 'Kein Einsatz verloren.'));
    kids.push(ranking(true));
  } else if (S.ph === 'end') {
    const top = S.p.slice().sort((a, b) => b.sc - a.sc)[0];
    kids.push(h('p', 'small', 'Endstand'), h('h2', null, top ? top.n + ' gewinnt!' : 'Vorbei'), ranking(false));
    const row = h('div', 'row'); if (ses.isHost) row.append(btn('Noch eine Partie', '', rematch));
    row.append(btn('Verlassen', 'ghost', quit)); kids.push(row);
  }
  c.replaceChildren(...kids); c.scrollTop = 0;
}
// Ton und Effekte beim Wechsel der Phase
function onPhase(S, p) {
  if (S.ph === 'reveal' && p) { if (p.ok) sfx.right(); else sfx.wrong(); }
  else if (S.ph === 'scores' && isCoins() && p) { if (p.gain > 0) { sfx.jackpot(); fx.hype = 1; confettiRain(50); } else if (p.gain < 0 && p.ok) sfx.wrong(); }
  else if (S.ph === 'end') { confettiRain(140); fx.hype = 1; sfx.win(); }
  else if (S.ph === 'bet') sfx.go();
}

let lastKey = '', lastTick = '', lastSec = -1, lastPh = '';
export function ui() {
  const { mode } = ses;
  $('home').hidden = mode !== 'home'; $('hud').hidden = mode === 'home';
  $('netmsg').textContent = ses.net === 'off' ? 'Mehrspieler ist hier nicht verfügbar. Training geht.' : ses.netKind === 'local' ? 'Lokaler Testmodus: Mitspieler nur in Fenstern dieses Browsers.' : 'Mehrspieler bereit.';
  $('hmute').textContent = isMuted() ? 'Ton aus' : 'Ton an';
  const card = $('card'), sub = $('sub'), tick = $('ticker'), hc = $('hcoins');
  if (mode === 'home') { card.hidden = true; lastPh = ''; lastKey = ''; return; }
  if (mode === 'practice') {
    card.hidden = true; tick.hidden = true; hc.hidden = true;
    $('hcode').textContent = 'Training'; $('hround').textContent = prac.pts + ' Punkte'; $('htime').textContent = '';
    sub.hidden = false; sub.textContent = 'Serie ' + prac.streak + ' · Rekord ' + prac.best + (prac.streak > 2 ? ' · Ziel wird schneller' : ''); return;
  }
  sync();
  const S = ses.S, T = ses.T, p = mine();
  const phKey = S ? S.m + ':' + S.r + ':' + S.ph : '';
  if (phKey !== lastPh) { lastPh = phKey; if (S) onPhase(S, p); }
  $('hcode').textContent = ses.code.toUpperCase();
  $('hround').textContent = S && S.r ? (isCoins() ? 'R ' : 'Runde ') + Math.min(S.r, S.n) + '/' + S.n : (p ? p.n : '');
  hc.hidden = !(S && isCoins() && p && S.ph !== 'lobby'); if (!hc.hidden) hc.textContent = p.sc + ' Coins';
  const timed = S && ['throw', 'ready', 'bet', 'quiz'].includes(S.ph), sec = Math.max(0, Math.ceil((ses.deadline - Date.now()) / 1000));
  $('htime').textContent = S && ['throw', 'bet', 'quiz'].includes(S.ph) ? String(sec) : '';
  if (timed && sec !== lastSec) { lastSec = sec; if (S.ph === 'ready' && sec > 0) sfx.beep(); else if (sec <= 3 && sec > 0) sfx.beep(); }
  const thr = !!S && S.ph === 'throw';
  card.hidden = thr; tick.hidden = !thr;
  if (thr) {
    const tk = JSON.stringify(S.p.map(x => [x.id, x.pts, x.done, x.made, x.ok]));
    if (tk !== lastTick) {
      lastTick = tk;
      tick.replaceChildren(...S.p.slice().sort((a, b) => (b.sc + b.pts) - (a.sc + a.pts)).map(x => h('span', 'chip' + (x.id === me.id ? ' me' : '') + (x.done ? ' done' : ''),
        isCoins() ? x.n + (x.ok ? (x.done ? (x.made ? ' ✓' : ' ✕') : ' …') : ' –') : x.n + ' ' + (x.sc + (x.id === me.id && T ? T.pts : x.pts)))));
    }
    sub.hidden = false;
    if (isCoins()) {
      if (T && !T.done) sub.textContent = 'Ein Wurf. Treffer verdoppelt deine ' + (p ? p.bet : 0) + ' Coins';
      else if (T && p && p.ok) sub.textContent = T.made ? 'Geschafft! Einsatz verdoppelt.' : 'Daneben. Einsatz weg.';
      else sub.textContent = 'Du schaust zu.';
    }
    else if (T && !T.done) sub.textContent = 'Diese Runde: ' + T.pts + ' Punkte' + (T.streak >= 3 ? ' · Serie ' + T.streak : '');
    else if (T) sub.textContent = T.pts + ' Punkte in dieser Runde. Du schaust den anderen zu.';
    else sub.textContent = 'Du schaust zu.';
  } else if (S && !ses.isHost && Date.now() - ses.lastState > 6000 && S.ph !== 'end') { sub.hidden = false; sub.textContent = 'Keine Verbindung zum Handy mit dem Spiel …'; }
  else sub.hidden = true;
  const key = JSON.stringify([ses.code, ses.net, !!ses.room, ses.isHost, ses.my, S && [S.ph, S.m, S.r, S.n, S.mode, S.disc, S.start, S.qa, S.ph === 'ready' ? sec : 0, S.p.map(x => [x.id, x.n, x.sc, x.gain, x.bet, x.ad, x.ok])], !S && Date.now() - ses.joinedAt > 5000]);
  if (key !== lastKey) { lastKey = key; if (!thr) build(); }
}
