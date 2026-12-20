// Oberfläche: Leiste oben und Karten unten. Alles DOM, die Leinwand gehört den Minispielen.
import { $, h, clamp } from './util.js';
import { audio, sfx, isMuted, buzz } from './audio.js';
import { ses, me, mine, sync, quit, startMatch, rematch, setOpt, placeBet, answer, arrange } from './session.js';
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

const C = n => n + (n === 1 ? ' Coin' : ' Coins');
const turnP = () => ses.S.p.find(x => x.id === ses.S.turn);
const myTurn = () => ses.S.turn === me.id;

/* ---------- Münzeinwurf: Coins in den Automaten ziehen ---------- */
let betVal = 0, betKey = '', betBuilt = '';
function buildBet(kids, p) {
  const S = ses.S;
  kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + ' · danach ' + GAMES[S.game].name));
  if (!p) { kids.push(h('h2', null, 'Coins einwerfen'), h('p', null, 'Du schaust zu.')); return; }
  if (p.bet != null || ses.my.bet != null) {
    kids.push(h('h2', null, 'Eingeworfen'), h('div', 'big', String(p.bet != null ? p.bet : ses.my.bet)), h('p', null, 'Warte auf die anderen …'));
    const ul = h('ul', 'plist'); S.p.forEach(x => ul.append(h('li', x.id === me.id ? 'me' : '', null, [h('span', 'nm', x.n), h('span', 'pt', x.bet != null ? x.bet + ' C' : '…')]))); kids.push(ul);
    return;
  }
  if (betKey !== ses.my.k) { betKey = ses.my.k; betVal = 0; }
  betBuilt = ses.my.k;
  const have = p.sc; betVal = clamp(betVal, 0, have);
  const led = h('div', 'led'), slot = h('div', 'slot', null, [h('span', 'slit')]), hint = h('div', 'mhint', 'Coin einwerfen');
  const mach = h('div', 'machine', null, [h('div', 'mtop', null, [h('span', 'mlabel', 'Einsatz'), led]), slot, hint]);
  const purse = h('p', 'purse'), tray = h('div', 'tray');
  const start = btn('Start', '', () => { if (betVal >= 1) { sfx.go(); placeBet(betVal); } });
  const back = btn('Rückgabe', 'ghost', () => { if (betVal) { betVal = 0; sfx.beep(); upd(); } });
  const coinsEl = [];
  function upd() {
    led.textContent = String(betVal).padStart(3, '0'); purse.textContent = 'Im Beutel: ' + C(have - betVal);
    coinsEl.forEach(c => { c.el.disabled = c.v > have - betVal; });
    start.disabled = betVal < 1; start.classList.toggle('pulse', betVal >= 1);
    hint.textContent = betVal >= 1 ? 'Mehr einwerfen oder Start' : 'Coin einwerfen';
  }
  const overSlot = e => { const r = mach.getBoundingClientRect(); return e.clientX > r.left - 16 && e.clientX < r.right + 16 && e.clientY > r.top - 16 && e.clientY < r.bottom + 16; };
  function insert(g, v) {
    const r = slot.getBoundingClientRect(), w = g.offsetWidth;
    g.classList.add('in'); g.style.left = (r.left + r.width / 2 - w / 2) + 'px'; g.style.top = (r.top + r.height / 2 - w / 2) + 'px';
    setTimeout(() => {
      g.remove(); if (v > have - betVal || !led.isConnected) return;
      betVal += v; sfx.coin(); buzz(20); slot.classList.add('hit'); setTimeout(() => slot.classList.remove('hit'), 140); upd();
    }, 200);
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
      place(e); document.body.append(el); b.classList.add('lift'); mach.classList.add('aim');
    };
    b.onpointermove = e => { if (!g) return; if (Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > 8) g.moved = true; place(e); mach.classList.toggle('over', overSlot(e)); };
    b.onpointerup = e => {
      if (!g) return; const el = g.el, hit = !g.moved || overSlot(e); g = null; b.classList.remove('lift'); mach.classList.remove('aim', 'over');
      if (hit) insert(el, v); else el.remove(); // Antippen wirft die Münze auch ein
    };
    b.onpointercancel = drop;
    coinsEl.push({ el: b, v }); tray.append(b);
  });
  upd();
  kids.push(mach, purse, tray, h('div', 'row', null, [back, start]));
  kids.push(h('p', 'small', 'Zieh Coins in den Automaten. Richtige Antwort und Treffer verdoppeln den Einsatz, sonst ist er weg.'));
}
/* ---------- Flaggen-Puzzle: drei Teile, durch Ziehen oder Antippen tauschen ---------- */
let flagSel = -1, flagKey = '';
function flagEl(cols, dir, cls) { const f = h('div', 'flag ' + dir + (cls ? ' ' + cls : '')); cols.forEach(c => { const d = h('div', 'piece'); d.style.background = c; f.append(d); }); return f; }
function buildFlag(kids, q, reveal, mineNow) {
  const S = ses.S, tp = turnP(), perm = o => Array.isArray(o) && o.length === 3;
  if (flagKey !== ses.my.k + S.turn) { flagKey = ses.my.k + S.turn; flagSel = -1; }
  const order = reveal && perm(S.pick) ? S.pick : mineNow && perm(ses.my.arr) ? ses.my.arr : perm(S.arr) ? S.arr : [0, 1, 2];
  const locked = reveal || !mineNow || ses.my.ans != null;
  const f = flagEl(order.map(k => q.parts[k]), q.dir, reveal ? (tp && tp.ok ? 'good' : 'wrong') : locked ? '' : 'live');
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
        if (d.moved) { el.classList.add('lift'); el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; const j = at(e); ps.forEach((x, k) => x.classList.toggle('over', k === j && k !== i)); }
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
  if (reveal && tp && !tp.ok && Array.isArray(S.qa)) kids.push(h('p', 'small', 'Richtig wäre:'), flagEl(S.qa, q.dir, 'mini'));
}
/* ---------- Quiz: Einer ist dran, alle anderen sehen dasselbe und schauen zu ---------- */
function buildQuiz(kids, p, reveal) {
  const S = ses.S, q = S.q || { f: '', a: [] }, tp = turnP(), mineNow = myTurn();
  kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + ' · Einsatz ' + C(tp ? tp.bet || 0 : 0)));
  kids.push(h('h2', null, mineNow ? 'Du bist dran' : (tp ? tp.n : '?') + ' ist dran'), h('h3', 'q', q.f));
  const pick = reveal ? S.pick : (mineNow ? ses.my.ans : null);
  if (q.t === 'flag') buildFlag(kids, q, reveal, mineNow);
  else q.a.forEach((t, i) => {
    const b = h('button', 'opt' + (pick === i ? ' sel' : '') + (reveal && i === S.qa ? ' good' : '') + (reveal && pick === i && i !== S.qa ? ' wrong' : ''), t);
    b.type = 'button'; b.disabled = reveal || !mineNow || pick != null;
    b.onclick = () => { audio(); sfx.beep(); answer(i); };
    kids.push(b);
  });
  if (!reveal) { if (!mineNow) kids.push(h('p', 'small', 'Du schaust zu.')); return; }
  const ok = tp && tp.ok, bet = tp ? tp.bet || 0 : 0, none = S.pick === -1;
  if (mineNow) kids.push(h('p', ok ? 'good' : 'bad', ok ? 'Richtig! Du darfst werfen.' : (none ? 'Keine Antwort. ' : 'Falsch. ') + C(bet) + (bet === 1 ? ' ist weg.' : ' sind weg.')));
  else kids.push(h('p', ok ? 'good' : 'bad', (tp ? tp.n : '?') + (ok ? ' liegt richtig und darf werfen.' : (none ? ' hat nicht geantwortet. ' : ' liegt falsch. ') + C(bet) + (bet === 1 ? ' ist weg.' : ' sind weg.'))));
}
function build() {
  const c = $('card'), S = ses.S, p = mine(), kids = [];
  document.querySelectorAll('.coin.ghost').forEach(e => e.remove()); betBuilt = '';
  c.classList.toggle('tall', !!S && ['bet', 'quiz', 'reveal'].includes(S.ph));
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
    const g = GAMES[S.game], tp = isCoins() ? turnP() : null;
    kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n + ' · ' + g.name), h('div', 'big', String(Math.max(1, Math.ceil((ses.deadline - Date.now()) / 1000)))));
    if (isCoins()) {
      const bet = tp ? tp.bet || 0 : 0;
      kids.push(h('p', null, myTurn() ? 'Ein Wurf. ' + g.goal + ' Dann werden aus ' + bet + ' Coins ' + bet * 2 + '.' : (tp ? tp.n : '?') + ' wirft um ' + bet * 2 + ' Coins. Du schaust zu.'));
    } else {
      kids.push(h('p', null, (S.r >= 4 ? 'Das Ziel wandert schnell. ' : S.r >= 2 ? 'Das Ziel wandert schneller. ' : 'Das Ziel wandert. ') + S.balls + ' Würfe, der letzte ist Gold und zählt doppelt.'));
      kids.push(h('p', 'small', g.rules));
    }
  } else if (S.ph === 'tres') {
    const tp = turnP(), hit = tp && tp.gain > 0, bet = tp ? tp.bet || 0 : 0;
    kids.push(h('p', 'small', 'Runde ' + S.r + ' von ' + S.n), h('h2', null, myTurn() ? (hit ? 'Geschafft!' : 'Daneben') : (tp ? tp.n : '?') + (hit ? ' trifft!' : ' verfehlt')));
    kids.push(h('div', 'big' + (hit ? '' : ' neg'), (hit ? '+' : '−') + bet), h('p', hit ? 'good' : 'bad', hit ? 'Einsatz verdoppelt.' : 'Der Einsatz ist weg.'));
  } else if (S.ph === 'scores') {
    kids.push(h('h2', null, 'Stand nach Runde ' + S.r + ' von ' + S.n));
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
  const tp = isCoins() ? turnP() : null;
  if (S.ph === 'reveal') { if (tp && tp.ok) sfx.right(); else sfx.wrong(); }
  else if (S.ph === 'tres') { if (tp && tp.gain > 0) { sfx.jackpot(); fx.hype = 1; confettiRain(50); } else sfx.wrong(); }
  else if (S.ph === 'quiz') { if (myTurn()) { sfx.go(); buzz(60); } else sfx.beep(); }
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
  const phKey = S ? S.m + ':' + S.r + ':' + S.ph + ':' + (S.turn || '') : '';
  if (phKey !== lastPh) { lastPh = phKey; if (S) onPhase(S, p); }
  $('hcode').textContent = ses.code.toUpperCase();
  $('hround').textContent = S && S.r ? (isCoins() ? 'R ' : 'Runde ') + Math.min(S.r, S.n) + '/' + S.n : (p ? p.n : '');
  hc.hidden = !(S && isCoins() && p && S.ph !== 'lobby'); if (!hc.hidden) hc.textContent = C(p.sc);
  const timed = S && ['throw', 'ready', 'bet', 'quiz'].includes(S.ph), sec = Math.max(0, Math.ceil((ses.deadline - Date.now()) / 1000));
  $('htime').textContent = S && ['throw', 'bet', 'quiz'].includes(S.ph) ? String(sec) : '';
  if (timed && sec !== lastSec) { lastSec = sec; if (S.ph === 'ready' && sec > 0) sfx.beep(); else if (sec <= 3 && sec > 0) sfx.beep(); }
  const thr = !!S && S.ph === 'throw';
  card.hidden = thr; tick.hidden = !thr;
  if (thr) {
    const tk = JSON.stringify([S.turn, S.p.map(x => [x.id, x.pts, x.done, x.made, x.sc])]);
    if (tk !== lastTick) {
      lastTick = tk;
      tick.replaceChildren(...S.p.slice().sort((a, b) => (b.sc + b.pts) - (a.sc + a.pts)).map(x => h('span', 'chip' + (x.id === me.id ? ' me' : '') + (x.done ? ' done' : ''),
        isCoins() ? x.n + ' ' + x.sc + (x.id === S.turn ? ' ●' : '') : x.n + ' ' + (x.sc + (x.id === me.id && T ? T.pts : x.pts)))));
    }
    sub.hidden = false;
    if (isCoins()) {
      const tp = turnP();
      if (myTurn()) sub.textContent = T && T.done ? (T.made ? 'Geschafft!' : 'Daneben.') : 'Ein Wurf. Treffer verdoppelt deine ' + (p ? p.bet : 0) + ' Coins';
      else sub.textContent = (tp ? tp.n : '?') + ' wirft um ' + (tp ? (tp.bet || 0) * 2 : 0) + ' Coins';
    }
    else if (T && !T.done) sub.textContent = 'Diese Runde: ' + T.pts + ' Punkte' + (T.streak >= 3 ? ' · Serie ' + T.streak : '');
    else if (T) sub.textContent = T.pts + ' Punkte in dieser Runde. Du schaust den anderen zu.';
    else sub.textContent = 'Du schaust zu.';
  } else if (S && !ses.isHost && Date.now() - ses.lastState > 6000 && S.ph !== 'end') { sub.hidden = false; sub.textContent = 'Keine Verbindung zum Handy mit dem Spiel …'; }
  else sub.hidden = true;
  const key = JSON.stringify([ses.code, ses.net, !!ses.room, ses.isHost, ses.my, S && [S.ph, S.m, S.r, S.n, S.mode, S.disc, S.start, S.qa, S.turn, S.pick, S.turn === me.id ? 0 : S.arr, S.ph === 'ready' ? sec : 0, S.p.map(x => [x.id, x.n, x.sc, x.gain, x.bet, x.ad, x.ok])], !S && Date.now() - ses.joinedAt > 5000]);
  // Wer gerade Coins einwirft, wird nicht unterbrochen, nur weil ein anderer fertig ist
  const betting = !!S && S.ph === 'bet' && !!p && p.bet == null && ses.my.bet == null;
  if (betting && betVal > 0 && ses.deadline - Date.now() < 700) placeBet(betVal); // Zeit um: Eingeworfenes zählt
  if (key !== lastKey) { if (betting && betBuilt === ses.my.k) return; lastKey = key; if (!thr) build(); }
}
