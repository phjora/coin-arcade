// Statistik auf diesem Gerät: Partien, Siege, Serien, Quoten. Sie liegt lokal im Browser; wer mag, sichert sie mit Name und PIN
// zusätzlich in der Cloud (cloud.js).
import { store, tab } from './util.js?v=261221-2124';

const ZERO = { games: 0, wins: 0, streak: 0, best: 0, quiz: 0, quizOk: 0, quizRun: 0, quizBest: 0, thr: 0, hit: 0, maxCoins: 0, duels: 0, duelWins: 0 };
export function stats() { try { return Object.assign({}, ZERO, JSON.parse(store('co-stats') || '{}')); } catch (e) { return Object.assign({}, ZERO); } }
// statHook.saved wird nach jeder Änderung gerufen (die Cloud-Sicherung hängt sich hier ein)
export const statHook = { saved: null };
function save(s) { store('co-stats', JSON.stringify(s)); if (statHook.saved) statHook.saved(); }
export function writeStats(s) { store('co-stats', JSON.stringify(s)); }
export function resetStats() { save(ZERO); }
// Partie zu Ende. key verhindert, dass dieselbe Partie doppelt zählt (Neuladen). Liefert die Statistik danach.
export function recordMatch(key, won, coins, players) {
  const s = stats(); if (players < 2 || tab('co-stat-m') === key) return s;
  tab('co-stat-m', key);
  s.games++; if (won) { s.wins++; s.streak++; s.best = Math.max(s.best, s.streak); } else s.streak = 0;
  if (coins != null) s.maxCoins = Math.max(s.maxCoins, coins);
  save(s); return s;
}
export function recordQuiz(key, ok) {
  if (tab('co-stat-q') === key) return; tab('co-stat-q', key);
  const s = stats(); s.quiz++; if (ok) { s.quizOk++; s.quizRun++; s.quizBest = Math.max(s.quizBest, s.quizRun); } else s.quizRun = 0; save(s);
}
export function recordThrow(ok) { const s = stats(); s.thr++; if (ok) s.hit++; save(s); }
export function recordDuel(key, won) {
  if (tab('co-stat-d') === key) return; tab('co-stat-d', key);
  const s = stats(); s.duels++; if (won) s.duelWins++; save(s);
}
