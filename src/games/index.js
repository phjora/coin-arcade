import { cx, DISP } from '../stage.js?v=261222-0637';
// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js?v=261222-0637';
import { darts } from './darts.js?v=261222-0637';
import { soccer } from './soccer.js?v=261222-0637';
import { bowling } from './bowling.js?v=261222-0637';
import { slice } from './slice.js?v=261222-0637';
import { lukas } from './lukas.js?v=261222-0637';
import { golf } from './golf.js?v=261222-0637';
import { claw_ as claw } from './claw.js?v=261222-0637';
import { pool } from './pool.js?v=261222-0637';

// Blindrunde: Solange gesetzt wird, steht statt des Minispiels nur ein großes Fragezeichen da
const blind = {
  id: 'blind', name: 'Blindrunde', rules: '', goal: '', coinGoal: '', odds: '',
  init() {}, backdrop() {}, reset() {}, setLevel() {}, resetPhase() {}, arm() {}, disarm() {}, armed: () => false, busy: () => false,
  down() {}, move() {}, up() {}, cancel() {}, queueReplay() {}, clearReplays() {}, step() {},
  draw() {
    const b = Math.floor(performance.now() / 400) % 2;
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '400 44px ' + DISP;
    cx.fillStyle = '#ff2e88'; cx.fillText('?', 52, 42 + b); cx.fillStyle = '#f9f871'; cx.fillText('?', 50, 40 + b);
  }
};
export const GAMES = { basketball, darts, soccer, bowling, slice, lukas, golf, claw, pool, blind };
// Geplant, noch nicht gebaut
export const SOON = [];
