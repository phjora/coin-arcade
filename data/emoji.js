// Emoji-Rätsel. e = Emojis, f = Frage, a = vier Antworten, r = Index der richtigen Antwort.
// Die Reihenfolge der Antworten wird beim Stellen der Frage gemischt.
const FILM = 'Welcher Film ist gesucht?', WORT = 'Welches Wort ist gesucht?', REDE = 'Welche Redewendung ist gesucht?';
export const EMOJI = [
  { e: '🦁👑', f: FILM, a: ['Der König der Löwen', 'Madagascar', 'Das Dschungelbuch', 'Die Chroniken von Narnia'], r: 0 },
  { e: '🚢🧊💔', f: FILM, a: ['Titanic', 'Die Eiskönigin', 'Fluch der Karibik', 'Der Sturm'], r: 0 },
  { e: '🕷️🧑', f: FILM, a: ['Spider-Man', 'Ant-Man', 'Batman', 'Venom'], r: 0 },
  { e: '👻🚫', f: FILM, a: ['Ghostbusters', 'Casper', 'Scream', 'Beetlejuice'], r: 0 },
  { e: '🧙‍♂️💍🌋', f: FILM, a: ['Der Herr der Ringe', 'Harry Potter', 'Die Chroniken von Narnia', 'Eragon'], r: 0 },
  { e: '🐠🔍', f: FILM, a: ['Findet Nemo', 'Arielle, die Meerjungfrau', 'Der weiße Hai', 'Große Haie – Kleine Fische'], r: 0 },
  { e: '🦖🏝️', f: FILM, a: ['Jurassic Park', 'King Kong', 'Godzilla', 'Ice Age'], r: 0 },
  { e: '⚡👓🧙', f: FILM, a: ['Harry Potter', 'Der Herr der Ringe', 'Percy Jackson', 'Merlin'], r: 0 },
  { e: '👽🚲🌕', f: FILM, a: ['E.T.', 'Alien', 'Men in Black', 'Star Wars'], r: 0 },
  { e: '🏠🎈🎈🎈', f: FILM, a: ['Oben', 'Mary Poppins', 'Kevin – Allein zu Haus', 'In 80 Tagen um die Welt'], r: 0 },
  { e: '❄️👸⛄', f: FILM, a: ['Die Eiskönigin', 'Schneewittchen', 'Ice Age', 'Die Schneekönigin'], r: 0 },
  { e: '🐀👨‍🍳', f: FILM, a: ['Ratatouille', 'Stuart Little', 'Kung Fu Panda', 'Feivel, der Mauswanderer'], r: 0 },
  { e: '🖐️👞', f: WORT, a: ['Handschuh', 'Fußball', 'Handtasche', 'Schuhband'], r: 0 },
  { e: '✈️⚓', f: WORT, a: ['Flughafen', 'Flugzeugträger', 'Luftschiff', 'Wasserflugzeug'], r: 0 },
  { e: '🐴💪', f: WORT, a: ['Pferdestärke', 'Muskelkater', 'Kraftfutter', 'Reitsport'], r: 0 },
  { e: '🧊🐻', f: WORT, a: ['Eisbär', 'Waschbär', 'Braunbär', 'Schneehase'], r: 0 },
  { e: '🦷🧚', f: WORT, a: ['Zahnfee', 'Zahnarzt', 'Feenstaub', 'Milchzahn'], r: 0 },
  { e: '💡🗼', f: WORT, a: ['Leuchtturm', 'Glühbirne', 'Fernsehturm', 'Lichtschalter'], r: 0 },
  { e: '🐛📚', f: WORT, a: ['Bücherwurm', 'Leseratte', 'Seidenraupe', 'Bibliothek'], r: 0 },
  { e: '🐘🏺🏬', f: REDE, a: ['Wie ein Elefant im Porzellanladen', 'Wie ein Fisch im Wasser', 'Die Katze im Sack kaufen', 'Perlen vor die Säue werfen'], r: 0 },
  { e: '🐱👜💰', f: REDE, a: ['Die Katze im Sack kaufen', 'Auf den Hund gekommen', 'Da liegt der Hund begraben', 'Schwein gehabt'], r: 0 },
  { e: '🪰🪰👋', f: REDE, a: ['Zwei Fliegen mit einer Klappe schlagen', 'Mit Kanonen auf Spatzen schießen', 'Den Vogel abschießen', 'Die Flöhe husten hören'], r: 0 },
  { e: '🦟➡️🐘', f: REDE, a: ['Aus einer Mücke einen Elefanten machen', 'Zwei Fliegen mit einer Klappe schlagen', 'Wie ein Elefant im Porzellanladen', 'Die Flöhe husten hören'], r: 0 },
  { e: '🍅👀', f: REDE, a: ['Tomaten auf den Augen haben', 'Ein Auge zudrücken', 'Äpfel mit Birnen vergleichen', 'Rot sehen'], r: 0 },
  { e: '🐷🍀', f: REDE, a: ['Schwein gehabt', 'Perlen vor die Säue werfen', 'Die Sau rauslassen', 'Glück im Unglück'], r: 0 },
  { e: '🔨📌🗣️', f: REDE, a: ['Den Nagel auf den Kopf treffen', 'Mit dem Kopf durch die Wand', 'Hals über Kopf', 'Auf Holz klopfen'], r: 0 },
  { e: '🍎🍐⚖️', f: REDE, a: ['Äpfel mit Birnen vergleichen', 'In den sauren Apfel beißen', 'Der Apfel fällt nicht weit vom Stamm', 'Die Waage halten'], r: 0 }
];
