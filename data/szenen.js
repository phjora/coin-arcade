// Szenen für die Sprechblasen-Runde: zwei Figuren in einer Lage, zu der einem etwas einfällt.
// l, r = wer links und rechts spricht (für den Hinweis in der leeren Sprechblase).
// it = was im Bild steht, von hinten nach vorn: [Skizze, x (0 links bis 1 rechts), Höhe (Anteil der Bildhöhe), gespiegelt, angehoben, Rolle]
// Rolle 'l' oder 'r' = spricht in der linken oder rechten Sprechblase, sonst Kulisse.
export const SZENEN = [
  { l: 'der Mensch', r: 'der T-Rex', it: [['mensch', 0.2, 0.34, 0, 0, 'l'], ['trex', 0.68, 0.9, 1, 0, 'r']] },
  { l: 'der Elefant', r: 'der Bademeister', it: [['sprung', 0.3, 0.7], ['elefant', 0.35, 0.24, 0, 0.7, 'l'], ['mensch', 0.76, 0.32, 0, 0, 'r']] },
  { l: 'der linke Pinguin', r: 'der rechte Pinguin', it: [['pyramide', 0.5, 0.8], ['pinguin', 0.14, 0.34, 0, 0, 'l'], ['pinguin', 0.86, 0.34, 1, 0, 'r']] },
  { l: 'der Mensch', r: 'der Hund', it: [['tuer', 0.5, 0.75], ['mensch', 0.2, 0.66, 0, 0, 'l'], ['hund', 0.8, 0.3, 1, 0, 'r']] },
  { l: 'das Kind', r: 'die Giraffe', it: [['korb', 0.5, 0.52], ['kind', 0.2, 0.22, 0, 0, 'l'], ['giraffe', 0.82, 0.95, 1, 0, 'r']] },
  { l: 'der Strauß', r: 'der Pinguin', it: [['rakete', 0.5, 0.95], ['strauss', 0.2, 0.5, 0, 0, 'l'], ['pinguin', 0.8, 0.24, 1, 0, 'r']] },
  { l: 'der Mensch', r: 'der Elefant', it: [['telefon', 0.46, 0.55], ['mensch', 0.16, 0.42, 0, 0, 'l'], ['elefant', 0.78, 0.62, 1, 0, 'r']] },
  { l: 'der Hund', r: 'der T-Rex', it: [['hund', 0.18, 0.2, 0, 0, 'l'], ['trex', 0.68, 0.9, 1, 0, 'r']] },
  { l: 'das Kind', r: 'der Busfahrer', it: [['kind', 0.14, 0.26, 0, 0, 'l'], ['bus', 0.68, 0.5, 0, 0, 'r']] },
  { l: 'der linke Tourist', r: 'der rechte Tourist', it: [['pisa', 0.5, 0.92], ['mensch', 0.2, 0.34, 0, 0, 'l'], ['mensch', 0.8, 0.34, 0, 0, 'r']] },
  { l: 'die Giraffe', r: 'der Elefant', it: [['giraffe', 0.22, 0.95, 0, 0, 'l'], ['elefant', 0.72, 0.5, 1, 0, 'r']] },
  { l: 'das Kind', r: 'der Pinguin', it: [['haus', 0.5, 0.75], ['kind', 0.13, 0.3, 0, 0, 'l'], ['pinguin', 0.87, 0.3, 1, 0, 'r']] },
  { l: 'der Mensch im Baum', r: 'der Mensch unten', it: [['baum', 0.3, 0.68], ['mensch', 0.3, 0.26, 0, 0.66, 'l'], ['hund', 0.53, 0.16, 1], ['mensch', 0.8, 0.36, 0, 0, 'r']] },
  { l: 'der Pinguin', r: 'der Strauß', it: [['sprung', 0.3, 0.7], ['pinguin', 0.36, 0.2, 0, 0.7, 'l'], ['strauss', 0.76, 0.5, 1, 0, 'r']] },
  { l: 'der Reiter', r: 'der Polizist', it: [['trex', 0.32, 0.8, 0, 0, ''], ['mensch', 0.27, 0.28, 0, 0.44, 'l'], ['mensch', 0.82, 0.36, 0, 0, 'r']] },
  { l: 'der T-Rex', r: 'der Busfahrer', it: [['trex', 0.26, 0.8, 0, 0, 'l'], ['bus', 0.74, 0.48, 0, 0, 'r']] }
];
