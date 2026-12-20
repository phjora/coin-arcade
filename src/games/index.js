// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js';
import { darts } from './darts.js';

export const GAMES = { basketball, darts };
// Geplant, noch nicht gebaut
export const SOON = ['Bowling', 'Billard', 'Freistoß', 'Fruit Ninja'];
