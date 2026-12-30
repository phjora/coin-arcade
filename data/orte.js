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
  { f: 'Wo liegt Berlin?', la: 52.52, lo: 13.40, s: 1 }, { f: 'Wo liegt Hamburg?', la: 53.55, lo: 10.00, s: 1 }, { f: 'Wo liegt München?', la: 48.14, lo: 11.58, s: 1 },
  { f: 'Wo liegt Köln?', la: 50.94, lo: 6.96, s: 1 }, { f: 'Wo liegt Frankfurt am Main?', la: 50.11, lo: 8.68, s: 1 }, { f: 'Wo liegt Stuttgart?', la: 48.78, lo: 9.18, s: 1 },
  { f: 'Wo liegt Düsseldorf?', la: 51.23, lo: 6.78, s: 2 }, { f: 'Wo liegt Leipzig?', la: 51.34, lo: 12.37, s: 2 }, { f: 'Wo liegt Dortmund?', la: 51.51, lo: 7.47, s: 2 },
  { f: 'Wo liegt Bremen?', la: 53.08, lo: 8.80, s: 1 }, { f: 'Wo liegt Dresden?', la: 51.05, lo: 13.74, s: 1 }, { f: 'Wo liegt Hannover?', la: 52.37, lo: 9.73, s: 2 },
  { f: 'Wo liegt Nürnberg?', la: 49.45, lo: 11.08, s: 2 }, { f: 'Wo liegt Kiel?', la: 54.32, lo: 10.14, s: 1 }, { f: 'Wo liegt Rostock?', la: 54.09, lo: 12.14, s: 2 },
  { f: 'Wo liegt Freiburg im Breisgau?', la: 47.99, lo: 7.85, s: 2 }, { f: 'Wo liegt Kassel?', la: 51.31, lo: 9.48, s: 3 }, { f: 'Wo liegt Erfurt?', la: 50.98, lo: 11.03, s: 2 },
  { f: 'Wo liegt Magdeburg?', la: 52.13, lo: 11.63, s: 3 }, { f: 'Wo liegt Saarbrücken?', la: 49.24, lo: 7.00, s: 2 }, { f: 'Wo liegt Münster?', la: 51.96, lo: 7.63, s: 2 },
  { f: 'Wo liegt Würzburg?', la: 49.79, lo: 9.93, s: 3 }, { f: 'Wo liegt Regensburg?', la: 49.02, lo: 12.10, s: 2 }, { f: 'Wo liegt Aachen?', la: 50.78, lo: 6.08, s: 3 },
  { f: 'Wo liegt Heidelberg?', la: 49.41, lo: 8.69, s: 3 }, { f: 'Wo liegt Konstanz?', la: 47.66, lo: 9.18, s: 3 }, { f: 'Wo liegt Passau?', la: 48.57, lo: 13.46, s: 3 },
  { f: 'Wo liegt Flensburg?', la: 54.78, lo: 9.44, s: 3 }, { f: 'Wo liegt Trier?', la: 49.75, lo: 6.64, s: 3 }, { f: 'Wo liegt Chemnitz?', la: 50.83, lo: 12.92, s: 3 },
  { f: 'Wo liegt Augsburg?', la: 48.37, lo: 10.90, s: 2 }, { f: 'Wo liegt Karlsruhe?', la: 49.01, lo: 8.40, s: 3 }, { f: 'Wo liegt Bielefeld?', la: 52.02, lo: 8.53, s: 3 },
  { f: 'Wo liegt Lübeck?', la: 53.87, lo: 10.69, s: 2 }, { f: 'Wo liegt Schwerin?', la: 53.63, lo: 11.41, s: 3 }, { f: 'Wo liegt Potsdam?', la: 52.40, lo: 13.06, s: 2 },
  { f: 'Wo liegt Mainz?', la: 50.00, lo: 8.27, s: 2 }, { f: 'Wo liegt Wolfsburg?', la: 52.42, lo: 10.79, s: 3 }, 
  { f: 'Wo liegt Ulm?', la: 48.40, lo: 9.99, s: 3 }, { f: 'Wo liegt Göttingen?', la: 51.53, lo: 9.93, s: 3 },
  { f: 'Wo liegt Koblenz?', la: 50.36, lo: 7.59, s: 3 }, 
  { f: 'Wo liegt Garmisch-Partenkirchen?', la: 47.49, lo: 11.10, s: 3 },
  { f: 'Wo steht die Zugspitze?', la: 47.42, lo: 10.99, s: 1 }, { f: 'Wo steht Schloss Neuschwanstein?', la: 47.56, lo: 10.75, s: 2 },
  { f: 'Wo liegt der Nürburgring?', la: 50.33, lo: 6.95, s: 3 }, { f: 'Wo liegt der Europa-Park?', la: 48.27, lo: 7.72, s: 3 },
  // Nur Orte, die man kennt: unbekannte Berge, Felsen und Kleinstädte sind raus
  { f: 'Wo liegt Bonn?', la: 50.73, lo: 7.10, s: 2 }, { f: 'Wo liegt Essen?', la: 51.46, lo: 7.01, s: 2 }, { f: 'Wo liegt Mannheim?', la: 49.49, lo: 8.47, s: 2 },
  { f: 'Wo liegt Ingolstadt?', la: 48.77, lo: 11.42, s: 3 }, { f: 'Wo liegt die Insel Sylt?', la: 54.90, lo: 8.33, s: 1 }, { f: 'Wo liegt die Insel Rügen?', la: 54.42, lo: 13.40, s: 1 },
  { f: 'Wo liegt der Bodensee?', la: 47.60, lo: 9.40, s: 1 },
  { f: 'Wo liegt Wiesbaden?', la: 50.08, lo: 8.24, s: 2 },
  { f: 'Wo liegt Braunschweig?', la: 52.27, lo: 10.52, s: 3 },
  { f: 'Wo liegt Oldenburg?', la: 53.14, lo: 8.21, s: 3 },
  { f: 'Wo liegt Osnabrück?', la: 52.28, lo: 8.05, s: 3 },
  { f: 'Wo liegt Halle an der Saale?', la: 51.48, lo: 11.97, s: 3 },
  { f: 'Wo liegt Jena?', la: 50.93, lo: 11.59, s: 3 },
  { f: 'Wo liegt Weimar?', la: 50.98, lo: 11.33, s: 3 },
  { f: 'Wo liegt Cottbus?', la: 51.76, lo: 14.33, s: 3 },
  { f: 'Wo liegt Bayreuth?', la: 49.94, lo: 11.58, s: 3 },
  { f: 'Wo liegt Bamberg?', la: 49.89, lo: 10.89, s: 3 },
  { f: 'Wo liegt Rosenheim?', la: 47.86, lo: 12.12, s: 3 },
  { f: 'Wo liegt Kempten?', la: 47.73, lo: 10.32, s: 3 },
  { f: 'Wo liegt Paderborn?', la: 51.72, lo: 8.75, s: 3 },
  { f: 'Wo liegt Bochum?', la: 51.48, lo: 7.22, s: 2 },
  { f: 'Wo liegt Duisburg?', la: 51.43, lo: 6.76, s: 2 },
  { f: 'Wo liegt Wuppertal?', la: 51.26, lo: 7.15, s: 2 },
  { f: 'Wo liegt Gelsenkirchen?', la: 51.52, lo: 7.10, s: 2 },
  { f: 'Wo liegt Mönchengladbach?', la: 51.19, lo: 6.44, s: 2 },
  { f: 'Wo liegt Leverkusen?', la: 51.03, lo: 7.00, s: 2 },
  { f: 'Wo liegt Cuxhaven?', la: 53.86, lo: 8.69, s: 2 },
  { f: 'Wo liegt Bremerhaven?', la: 53.55, lo: 8.58, s: 2 },
  { f: 'Wo steht der Brocken im Harz?', la: 51.80, lo: 10.62, s: 2 },
  { f: 'Wo liegt der Chiemsee?', la: 47.88, lo: 12.45, s: 2 },
  { f: 'Wo liegt die Müritz?', la: 53.43, lo: 12.70, s: 3 },
  { f: 'Wo steht die Wartburg?', la: 50.97, lo: 10.31, s: 3 },
  { f: 'Wo steht die Loreley am Rhein?', la: 50.14, lo: 7.73, s: 3 },
  { f: 'Wo liegt der Hockenheimring?', la: 49.33, lo: 8.57, s: 3 },
  { f: 'Wo liegt Greifswald?', la: 54.10, lo: 13.38, s: 3 },
  { f: 'Wo liegt Görlitz?', la: 51.15, lo: 14.99, s: 3 }
];
// Dritte Ladung in Kurzform: Schwierigkeit, Name (oder ganze Frage), Breite, Länge
const o = (s, n, la, lo) => ORTE.push({ f: n.endsWith('?') ? n : 'Wo liegt ' + n + '?', la, lo, s });
[ // Leicht: Bundesländer, Landschaften, bekannte Bauwerke
  ['die Mitte von Bayern', 48.95, 11.4], ['die Mitte von Baden-Württemberg', 48.55, 9.05], ['die Mitte von Hessen', 50.6, 9.0], ['die Mitte von Niedersachsen', 52.75, 9.15], ['die Mitte von Nordrhein-Westfalen', 51.5, 7.55],
  ['die Mitte von Sachsen', 51.05, 13.35], ['die Mitte von Thüringen', 50.9, 11.0], ['die Mitte von Sachsen-Anhalt', 52.0, 11.7], ['die Mitte von Mecklenburg-Vorpommern', 53.75, 12.55], ['die Mitte von Schleswig-Holstein', 54.2, 9.8],
  ['die Mitte von Rheinland-Pfalz', 49.95, 7.35], ['das Saarland', 49.38, 6.95], ['der Schwarzwald', 48.25, 8.2], ['der Harz', 51.75, 10.65], ['das Ruhrgebiet', 51.5, 7.2], ['der Bayerische Wald', 49.0, 13.1], ['das Allgäu', 47.65, 10.3],
  ['die Insel Usedom', 53.95, 14.0], ['die Insel Fehmarn', 54.45, 11.15], ['die Insel Helgoland', 54.18, 7.89], ['Wo findet das Oktoberfest statt?', 48.13, 11.55], ['Wo steht der Kölner Dom?', 50.94, 6.96], ['Wo steht das Brandenburger Tor?', 52.52, 13.38],
  ['Wo ist die Reeperbahn?', 53.55, 9.96], ['Wo spielt der FC Bayern seine Heimspiele?', 48.22, 11.62], ['Wo spielt Borussia Dortmund seine Heimspiele?', 51.49, 7.45], ['Wo spielt Schalke 04 seine Heimspiele?', 51.55, 7.07],
  ['Wo spielt der HSV seine Heimspiele?', 53.59, 9.9], ['Wo spielt Werder seine Heimspiele?', 53.07, 8.84], ['Wo steht die Dresdner Frauenkirche?', 51.05, 13.74], ['Wo ist Deutschlands größter Flughafen?', 50.03, 8.56], ['Wo stehen die Bremer Stadtmusikanten?', 53.08, 8.81],
  ['Wo sitzt der Bundestag?', 52.52, 13.37], ['Wo wird der VW Golf gebaut?', 52.43, 10.79], ['Wo steht das Ulmer Münster?', 48.4, 9.99], ['Wo findet die Kieler Woche statt?', 54.32, 10.14]
].forEach(a => o(1, ...a));
[ // Mittel
  ['Wo spielt der SC Freiburg seine Heimspiele?', 48.02, 7.83], ['Wo spielt RB Leipzig seine Heimspiele?', 51.35, 12.35], ['Wo spielt Eintracht Frankfurt seine Heimspiele?', 50.07, 8.65], ['Wo spielt Borussia Mönchengladbach seine Heimspiele?', 51.17, 6.39],
  ['die Lüneburger Heide', 53.1, 9.95], ['der Spreewald', 51.9, 14.0], ['die Eifel', 50.3, 6.75], ['die Sächsische Schweiz', 50.93, 14.1], ['der Königssee', 47.55, 12.98], ['der Starnberger See', 47.9, 11.31], ['der Ammersee', 48.0, 11.12],
  ['Wo steht der Watzmann?', 47.55, 12.92], ['Wo stehen die Kreidefelsen auf Rügen?', 54.57, 13.66], ['Wo fließt die Mosel in den Rhein?', 50.37, 7.61], ['Wo ist der Heide Park Soltau?', 53.02, 9.87], ['Wo ist das Phantasialand?', 50.8, 6.88], ['Wo ist das Legoland Deutschland?', 48.42, 10.3],
  ['Wo findet das Wacken Open Air statt?', 54.02, 9.38], ['die Insel Norderney', 53.71, 7.15], ['die Insel Borkum', 53.59, 6.7], ['Wo wurde Goethe geboren?', 50.11, 8.68], ['Wo sitzt Mercedes-Benz?', 48.78, 9.23], ['Wo sitzt Audi?', 48.78, 11.42], ['Wo sitzt Adidas?', 49.58, 10.91],
  ['Wo findet der Christkindlesmarkt mit dem Christkind statt?', 49.45, 11.08], ['Wo wurde Beethoven geboren?', 50.73, 7.1], ['Wo findet die Documenta statt?', 51.31, 9.48], ['Wo steht die Semperoper?', 51.05, 13.74], ['Wo steht die Elbphilharmonie?', 53.54, 9.98],
  ['Darmstadt', 49.87, 8.65], ['Offenbach', 50.1, 8.77], ['Heilbronn', 49.14, 9.22], ['Tübingen', 48.52, 9.06], ['Krefeld', 51.33, 6.56], ['Oberhausen', 51.47, 6.86], ['Stralsund', 54.31, 13.09], ['Wilhelmshaven', 53.53, 8.11], ['Wittenberg', 51.87, 12.65], ['Lüneburg', 53.25, 10.41],
  ['Fulda', 50.55, 9.68], ['Marburg', 50.81, 8.77], ['Kaiserslautern', 49.44, 7.77], ['Baden-Baden', 48.76, 8.24], ['Fürth', 49.48, 10.99], ['Erlangen', 49.6, 11.0], ['Landshut', 48.54, 12.15], ['Berchtesgaden', 47.63, 13.0], ['Lindau am Bodensee', 47.55, 9.68], ['Frankfurt an der Oder', 52.34, 14.55],
  ['Hameln, die Stadt des Rattenfängers', 52.1, 9.36], ['Sankt Peter-Ording', 54.3, 8.65], ['Warnemünde', 54.17, 12.08], ['Ludwigshafen', 49.48, 8.44], ['Rothenburg ob der Tauber', 49.38, 10.18], ['Oberstdorf', 47.41, 10.28]
].forEach(a => o(2, ...a));
[ // Schwer
  ['Pforzheim', 48.89, 8.7], ['Reutlingen', 48.49, 9.2], ['Hagen', 51.36, 7.47], ['Hamm', 51.68, 7.82], ['Solingen', 51.17, 7.08], ['Siegen', 50.87, 8.02], ['Gütersloh', 51.91, 8.38], ['Hildesheim', 52.15, 9.95], ['Salzgitter', 52.15, 10.33], ['Celle', 52.62, 10.08],
  ['Stade', 53.6, 9.48], ['Emden', 53.37, 7.21], ['Husum', 54.48, 9.05], ['Neumünster', 54.07, 9.98], ['Wismar', 53.89, 11.46], ['Neubrandenburg', 53.56, 13.26], ['Brandenburg an der Havel', 52.41, 12.55], ['Dessau', 51.83, 12.24], ['Gera', 50.88, 12.08], ['Eisenach', 50.98, 10.32],
  ['Gotha', 50.95, 10.7], ['Suhl', 50.61, 10.69], ['Zwickau', 50.72, 12.49], ['Plauen', 50.49, 12.14], ['Bautzen', 51.18, 14.42], ['Meißen', 51.16, 13.47], ['Gießen', 50.58, 8.68], ['Wetzlar', 50.55, 8.5], ['Worms', 49.63, 8.36], ['Speyer', 49.32, 8.43], ['Offenburg', 48.47, 7.94],
  ['Friedrichshafen', 47.65, 9.48], ['Ravensburg', 47.78, 9.61], ['Memmingen', 47.98, 10.18], ['Schweinfurt', 50.05, 10.23], ['Aschaffenburg', 49.97, 9.15], ['Coburg', 50.26, 10.96], ['Hof an der Saale', 50.32, 11.92], ['Straubing', 48.88, 12.57], ['Füssen', 47.57, 10.7],
  ['Minden', 52.29, 8.92], ['Detmold', 51.94, 8.88], ['Kleve', 51.79, 6.14], ['Oberhof', 50.7, 10.73], ['Winterberg', 51.19, 8.53], ['Timmendorfer Strand', 53.99, 10.78], ['Heidenheim', 48.68, 10.15], ['Sinsheim', 49.25, 8.88], ['Schwäbisch Hall', 49.11, 9.74], ['Göppingen', 48.7, 9.65],
  ['Quedlinburg', 51.79, 11.15], ['Wernigerode', 51.83, 10.79], ['Goslar', 51.91, 10.43], ['Amberg', 49.44, 11.86], ['Weiden in der Oberpfalz', 49.68, 12.16], ['Ansbach', 49.3, 10.57], ['Bad Tölz', 47.76, 11.56], ['Lingen im Emsland', 52.52, 7.32], ['Itzehoe', 53.92, 9.52],
  ['Wo steht der Feldberg im Schwarzwald?', 47.87, 8.0], ['Wo steht die Burg Hohenzollern?', 48.32, 8.97], ['Wo steht die Völklinger Hütte?', 49.25, 6.85], ['Wo steht das Kyffhäuserdenkmal?', 51.41, 11.11], ['Wo steht das Hermannsdenkmal?', 51.91, 8.84], ['das Steinhuder Meer', 52.47, 9.33],
  ['der Edersee', 51.18, 9.0], ['der Sachsenring', 50.79, 12.69], ['Wo steht die Steinerne Brücke mit der Alten Wurstkuchl?', 49.02, 12.1], ['Wo entspringt die Donau?', 48.0, 8.4], ['Wo beginnt der Nord-Ostsee-Kanal an der Elbe?', 53.89, 9.13]
].forEach(a => o(3, ...a));
