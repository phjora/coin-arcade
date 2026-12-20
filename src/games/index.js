// Jedes Minispiel bietet dieselbe Schnittstelle (siehe basketball.js) und meldet dem Rahmenspiel nur:
// 'launch' (Wurfdaten), 'score' ({pts, ok}) und 'end' ({ok}).
import { basketball } from './basketball.js?v=261220-2049';
import { darts } from './darts.js?v=261220-2049';
import { soccer } from './soccer.js?v=261220-2049';
import { bowling } from './bowling.js?v=261220-2049';
import { slice } from './slice.js?v=261220-2049';
import { lukas } from './lukas.js?v=261220-2049';

export const GAMES = { basketball, darts, soccer, bowling, slice, lukas };
// Geplant, noch nicht gebaut
export const SOON = ['Billard'];
