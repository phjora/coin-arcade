// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js?v=261220-1824';
import { darts } from './darts.js?v=261220-1824';
import { soccer } from './soccer.js?v=261220-1824';
import { bowling } from './bowling.js?v=261220-1824';

export const GAMES = { basketball, darts, soccer, bowling };
// Geplant, noch nicht gebaut
export const SOON = ['Billard', 'Fruit Ninja'];
