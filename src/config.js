// Arbeitstitel. Der endgültige Name ist noch offen .
export const NAME = 'Coin-Op';

// Reihenfolge = Reihenfolge bei "Gemischt".
export const GAME_IDS = ['basketball', 'darts', 'soccer', 'bowling', 'slice', 'lukas', 'golf', 'claw', 'pool', 'cans', 'fish'];

// Regeln der Coin-Partie. Die mit "Annahme" markierten Werte sind noch nicht bestätigt.
export const RULES = {
  startCoins: [10, 50, 100], // Modi nach Coin-Menge
  minBet: 1,                 // Annahme: Mindesteinsatz 1, alles setzen ist erlaubt
  // Wer keine Coins mehr hat, ist raus und schaut zu. Es gibt nichts geschenkt.
  // Wurf verfehlt nach richtiger Antwort = Einsatz weg. Auszahlung je Minispiel: siehe settleTurn in session.js.
  // Wie oft welche Fragenart kommt (Anteile): normale Quizfrage, Emoji-Rätsel, Flaggen-Puzzle, Markenfarben, Farbe merken, Drei Aussagen, Buchstabensalat.
  // Der Größenvergleich läuft nur als gemeinsame Runde (wer am nächsten dran ist, gewinnt). Mit size: 0.1 käme er auch als Einzelfrage
  mix: { normal: 0.2, emoji: 0.14, flag: 0.1, brand: 0.08, memo: 0.1, tf: 0.1, word: 0.08, odd: 0.08, gone: 0.06, cups: 0.06 },
  // Gemeinsame Runde nach jeder Runde: Ansage und Einsatz, der Höchste muss aufzählen
  // Fester Einsatz für alle: groupBet Coins, wer weniger hat, setzt alles (bei 10 Startcoins 2). Nur beim Wettduell ist der Einsatz frei.
  groupBet: 10,
  group: true, groupBidSecs: 45, groupSecs: 60,
  // Pausen in der gemeinsamen Runde, damit alle mitbekommen, was passiert: Ansage der Aufgabe, Ergebnis. Dazu die Zeit für Schätzfrage und Blitzzählen.
  groupIntroSecs: 10, groupResSecs: 11, estSecs: 20,
  spamSecs: 10, // Spammen: so lange wird gedrückt
  // Sprechblasen (Witze zu Bildern): abgeschaltet, weil sie nicht gut ankamen. true holt sie zurück in den Stapel (dazu 'cap' in fillBag eintragen).
  cap: false,
  // Imposter: Gewinnt der Erste die gemeinsame Runde, darf der Letzte einmal pro Partie dessen Spielwahl überschreiben
  imposter: true,
  // Anzeigen, die stehen bleiben, bis ALLE auf „Weiter“ getippt haben. Es gibt keine Zeitgrenze. Fehlt nach skipSecs Sekunden noch jemand
  // (Handy weg, Akku leer), kann der Spielleiter ohne ihn weitermachen.
  // bint = Einsätze, reveal = Auflösung, tres = Wurfergebnis, gres = Ergebnis der gemeinsamen Runde, scores = Zwischenstand
  hold: { bint: 1, reveal: 1, tres: 1, gres: 1, scores: 1, pres: 1, cres: 1, dres: 1 }, skipSecs: 20,
  // Schwierigkeit der Fragen (1 leicht, 2 mittel, 3 schwer) nach Coins im Verhältnis zu den Startcoins:
  // unter dem ersten Wert leicht, ab dem zweiten schwer, dazwischen mittel. In der gemeinsamen Runde zählt der Durchschnitt aller.
  levels: [1, 1.5],
  // Der Durchschnitt bleibt fast immer bei den Startcoins. Damit nicht nur die leichten Aufgaben kommen, wird gemischt: Chance auf leicht,
  // mittel, schwer, je nachdem, wie viele Coins die Gruppe im Schnitt hat.
  groupMix: [[0.5, 0.35, 0.15], [0.25, 0.45, 0.3], [0.1, 0.4, 0.5]],
  // Gemeinsame Runde: Alle Einsätze liegen im Topf. Wer die Aufgabe gewinnt, wirft um den ganzen Topf, sein halber Einsatz ist ihm sicher.
  // Auch wer richtig lag, aber nicht gewonnen hat, bekommt den halben Einsatz zurück. Was als richtig gilt:
  // Schätzen und Blitzzählen höchstens 10 % daneben (bei Jahreszahlen höchstens 10 Jahre), Karte höchstens so viele Kilometer, Stoppuhr höchstens so viele Millisekunden.
  // Größenvergleich: siehe sizeTol. Reihenfolge und Lichtfolge: alles richtig. Alle anderen Arten kennen kein Richtig, dort gibt es nichts zurück.
  groupRight: { est: 0.1, year: 10, mapDe: 80, mapEu: 300, stop: 500 },
  // Zweierrunde der beiden Letzten zur Halbzeit (ab drei Spielern)
  pair: true,
  // Aufholwürfe für den Letzten in der zweiten Hälfte der Partie
  catchup: true,
  // Duell: Wer weniger als die Hälfte der Coins des Ersten hat, kann ihn einmal pro Partie herausfordern (zweite Hälfte)
  duel: true,
  // Der alleinige Führende wirft so viele Stufen schwerer (0 = aus)
  leaderHandicap: 1,
  // Mini-Poker (All In oder Fold): Startchips, Zahl der Hände, Blinds je Hand (klein, groß), Sekunden Bedenkzeit
  poker: { chips: 100, hands: 3, blinds: [[5, 10], [10, 20], [20, 40]], secs: 20 },
  // Blindrunde: Mit dieser Wahrscheinlichkeit bleibt das Minispiel einer Runde bis nach dem Setzen geheim (nie in Runde 1, nie zweimal hintereinander)
  blind: 0.3,
  // Farbe merken: Abstand der falschen Töne zur richtigen Farbe (kleiner = schwerer, 0.03 ist schon sehr knapp)
  memoGap: 0.03,
  // Größenvergleich: Faktor, um den man danebenliegen darf (1.33 = ein Drittel)
  sizeTol: 1.33,
  betSecs: 45,
  quizSecs: 25,
  throwSecs: 14              // Annahme: ein Wurf pro richtiger Antwort
};

// Supabase Realtime. Leer = lokaler Testmodus (nur Fenster desselben Browsers).
// Vorerst das bestehende Projekt "tyt" (Gratis-Tarif erlaubt kein drittes Projekt). Genutzt werden nur Broadcast-Kanäle, keine Tabellen.
// Der Schlüssel ist der öffentliche (publishable) und darf im Code stehen.
export const SUPABASE = { url: 'https://gglktzmglclnaqtuztnf.supabase.co', key: 'sb_publishable_t5yL-_iDGq47tCqaJDbdSw_KM85kRuI' };
