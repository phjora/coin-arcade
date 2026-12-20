// Arbeitstitel. Der endgültige Name ist noch offen .
export const NAME = 'Coin-Op';

// Reihenfolge = Reihenfolge bei "Gemischt".
export const GAME_IDS = ['basketball', 'darts'];

// Regeln der Coin-Partie. Die mit "Annahme" markierten Werte sind noch nicht bestätigt.
export const RULES = {
  startCoins: [10, 50, 100], // Modi nach Coin-Menge
  minBet: 1,                 // Annahme: Mindesteinsatz 1, alles setzen ist erlaubt
  missRefund: false,         // Annahme: Wurf verfehlt nach richtiger Antwort = Einsatz weg
  pity: 0.1,                 // Annahme: Wer pleite ist, bekommt zur nächsten Runde 10 % des Startwerts
  betSecs: 20,
  quizSecs: 20,
  throwSecs: 14              // Annahme: ein Wurf pro richtiger Antwort
};

// Supabase Realtime. Leer = lokaler Testmodus (nur Fenster desselben Browsers).
// Vorerst das bestehende Projekt "tyt" (Gratis-Tarif erlaubt kein drittes Projekt). Genutzt werden nur Broadcast-Kanäle, keine Tabellen.
// Der Schlüssel ist der öffentliche (publishable) und darf im Code stehen.
export const SUPABASE = { url: 'https://gglktzmglclnaqtuztnf.supabase.co', key: 'sb_publishable_t5yL-_iDGq47tCqaJDbdSw_KM85kRuI' };
