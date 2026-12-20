// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js?v=261220-1739';
import { darts } from './darts.js?v=261220-1739';
import { soccer } from './soccer.js?v=261220-1739';

export const GAMES = { basketball, darts, soccer };
// Geplant, noch nicht gebaut
export const SOON = ['Bowling', 'Billard', 'Fruit Ninja'];
