// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js?v=261220-1945';
import { darts } from './darts.js?v=261220-1945';
import { soccer } from './soccer.js?v=261220-1945';
import { bowling } from './bowling.js?v=261220-1945';
import { slice } from './slice.js?v=261220-1945';

export const GAMES = { basketball, darts, soccer, bowling, slice };
// Geplant, noch nicht gebaut
export const SOON = ['Billard'];
