// „Wo liegt das?“ – gemeinsame Runde. Alle tippen auf die Deutschlandkarte, der kleinste Abstand gewinnt.
// GRENZE: grober Umriss Deutschlands als [Länge, Breite], im Uhrzeigersinn ab der Emsmündung.
export const GRENZE = [
  [7.0, 53.3], [7.2, 53.7], [8.0, 53.7], [8.3, 53.5], [8.5, 53.6], [8.6, 53.9], [9.0, 53.9], [8.9, 54.1], [8.6, 54.3], [8.9, 54.5], [8.65, 54.9],
  [9.4, 54.8], [9.9, 54.8], [10.0, 54.5], [10.2, 54.4], [10.9, 54.4], [10.8, 54.0], [11.2, 54.0], [11.6, 54.1], [12.1, 54.2], [12.5, 54.5], [13.0, 54.4],
  [13.4, 54.7], [13.7, 54.3], [13.8, 54.1], [14.2, 53.9], [14.3, 53.3], [14.1, 52.9], [14.6, 52.6], [14.7, 52.1], [14.6, 51.8], [15.0, 51.3], [14.8, 50.9],
  [14.3, 51.0], [14.0, 50.8], [13.2, 50.5], [12.5, 50.4], [12.1, 50.3], [12.5, 49.8], [12.8, 49.3], [13.4, 48.9], [13.8, 48.8], [13.5, 48.6], [13.0, 48.3],
  [12.8, 48.1], [13.0, 47.8], [13.0, 47.5], [12.7, 47.7], [12.2, 47.6], [11.6, 47.6], [11.1, 47.4], [10.5, 47.5], [10.2, 47.3], [10.0, 47.5], [9.6, 47.5],
  [9.2, 47.7], [8.6, 47.8], [8.4, 47.6], [7.6, 47.6], [7.5, 48.1], [7.8, 48.6], [8.2, 49.0], [7.4, 49.2], [6.7, 49.2], [6.4, 49.5], [6.5, 49.8], [6.1, 50.1],
  [6.4, 50.3], [6.0, 50.75], [5.9, 51.05], [6.2, 51.4], [6.0, 51.8], [6.7, 51.9], [7.05, 52.25], [6.7, 52.5], [7.05, 52.65], [7.2, 53.2]
];
// f: Frage, la: Breite, lo: Länge
export const ORTE = [
  { f: 'Wo liegt Berlin?', la: 52.52, lo: 13.40 }, { f: 'Wo liegt Hamburg?', la: 53.55, lo: 10.00 }, { f: 'Wo liegt München?', la: 48.14, lo: 11.58 },
  { f: 'Wo liegt Köln?', la: 50.94, lo: 6.96 }, { f: 'Wo liegt Frankfurt am Main?', la: 50.11, lo: 8.68 }, { f: 'Wo liegt Stuttgart?', la: 48.78, lo: 9.18 },
  { f: 'Wo liegt Düsseldorf?', la: 51.23, lo: 6.78 }, { f: 'Wo liegt Leipzig?', la: 51.34, lo: 12.37 }, { f: 'Wo liegt Dortmund?', la: 51.51, lo: 7.47 },
  { f: 'Wo liegt Bremen?', la: 53.08, lo: 8.80 }, { f: 'Wo liegt Dresden?', la: 51.05, lo: 13.74 }, { f: 'Wo liegt Hannover?', la: 52.37, lo: 9.73 },
  { f: 'Wo liegt Nürnberg?', la: 49.45, lo: 11.08 }, { f: 'Wo liegt Kiel?', la: 54.32, lo: 10.14 }, { f: 'Wo liegt Rostock?', la: 54.09, lo: 12.14 },
  { f: 'Wo liegt Freiburg im Breisgau?', la: 47.99, lo: 7.85 }, { f: 'Wo liegt Kassel?', la: 51.31, lo: 9.48 }, { f: 'Wo liegt Erfurt?', la: 50.98, lo: 11.03 },
  { f: 'Wo liegt Magdeburg?', la: 52.13, lo: 11.63 }, { f: 'Wo liegt Saarbrücken?', la: 49.24, lo: 7.00 }, { f: 'Wo liegt Münster?', la: 51.96, lo: 7.63 },
  { f: 'Wo liegt Würzburg?', la: 49.79, lo: 9.93 }, { f: 'Wo liegt Regensburg?', la: 49.02, lo: 12.10 }, { f: 'Wo liegt Aachen?', la: 50.78, lo: 6.08 },
  { f: 'Wo liegt Heidelberg?', la: 49.41, lo: 8.69 }, { f: 'Wo liegt Konstanz?', la: 47.66, lo: 9.18 }, { f: 'Wo liegt Passau?', la: 48.57, lo: 13.46 },
  { f: 'Wo liegt Flensburg?', la: 54.78, lo: 9.44 }, { f: 'Wo liegt Trier?', la: 49.75, lo: 6.64 }, { f: 'Wo liegt Chemnitz?', la: 50.83, lo: 12.92 },
  { f: 'Wo liegt Augsburg?', la: 48.37, lo: 10.90 }, { f: 'Wo liegt Karlsruhe?', la: 49.01, lo: 8.40 }, { f: 'Wo liegt Bielefeld?', la: 52.02, lo: 8.53 },
  { f: 'Wo liegt Lübeck?', la: 53.87, lo: 10.69 }, { f: 'Wo liegt Schwerin?', la: 53.63, lo: 11.41 }, { f: 'Wo liegt Potsdam?', la: 52.40, lo: 13.06 },
  { f: 'Wo liegt Mainz?', la: 50.00, lo: 8.27 }, { f: 'Wo liegt Wolfsburg?', la: 52.42, lo: 10.79 }, { f: 'Wo liegt Görlitz?', la: 51.15, lo: 14.99 },
  { f: 'Wo liegt Cottbus?', la: 51.76, lo: 14.33 }, { f: 'Wo liegt Ulm?', la: 48.40, lo: 9.99 }, { f: 'Wo liegt Göttingen?', la: 51.53, lo: 9.93 },
  { f: 'Wo liegt Oldenburg?', la: 53.14, lo: 8.21 }, { f: 'Wo liegt Koblenz?', la: 50.36, lo: 7.59 }, { f: 'Wo liegt Bayreuth?', la: 49.95, lo: 11.58 },
  { f: 'Wo liegt Jena?', la: 50.93, lo: 11.59 }, { f: 'Wo liegt Cuxhaven?', la: 53.87, lo: 8.70 }, { f: 'Wo liegt Garmisch-Partenkirchen?', la: 47.49, lo: 11.10 },
  { f: 'Wo steht die Zugspitze?', la: 47.42, lo: 10.99 }, { f: 'Wo steht der Brocken?', la: 51.80, lo: 10.62 }, { f: 'Wo steht Schloss Neuschwanstein?', la: 47.56, lo: 10.75 },
  { f: 'Wo liegt die Loreley?', la: 50.14, lo: 7.73 }, { f: 'Wo liegt Kap Arkona auf Rügen?', la: 54.68, lo: 13.43 }, { f: 'Wo liegt Wacken?', la: 54.02, lo: 9.38 },
  { f: 'Wo liegt der Nürburgring?', la: 50.33, lo: 6.95 }, { f: 'Wo liegt der Europa-Park?', la: 48.27, lo: 7.72 }
];
