// Zweierrunde: Die beiden Letzten raten, was eine dritte Person gewählt hat. {X} wird durch den Namen ersetzt.
export const PAARFRAGEN = [
  { f: 'Was isst {X} am liebsten?', o: ['Döner', 'Pizza', 'Burger'] },
  { f: 'Was trinkt {X} am liebsten?', o: ['Bier', 'Wein', 'Cocktail'] },
  { f: 'Wo macht {X} am liebsten Urlaub?', o: ['Strand', 'Berge', 'Stadt'] },
  { f: 'Was wäre {X} am liebsten?', o: ['Reich', 'Berühmt', 'Unsterblich'] },
  { f: 'Was schaut {X} am liebsten?', o: ['Fußball', 'Serie', 'Reality-TV'] },
  { f: 'Was ist {X} morgens?', o: ['Frühaufsteher', 'Langschläfer', 'Schlummertasten-Profi'] },
  { f: 'Welches Haustier passt am besten zu {X}?', o: ['Hund', 'Katze', 'Keins'] },
  { f: 'Was bestellt {X} beim Italiener?', o: ['Pizza', 'Pasta', 'Salat'] },
  { f: 'Womit kommt {X} am liebsten ans Ziel?', o: ['Auto', 'Fahrrad', 'Bahn'] },
  { f: 'Was macht {X} an einem freien Abend?', o: ['Ausgehen', 'Zocken', 'Sofa und Film'] },
  { f: 'Welche Superkraft hätte {X} gern?', o: ['Fliegen', 'Unsichtbar sein', 'Gedanken lesen'] },
  { f: 'Was kommt bei {X} aufs Frühstücksbrot?', o: ['Süßes', 'Wurst oder Käse', 'Gar kein Frühstück'] },
  { f: 'Was kann {X} am wenigsten leiden?', o: ['Unpünktlichkeit', 'Schmatzen', 'Besserwisser'] },
  { f: 'Welche Jahreszeit mag {X} am liebsten?', o: ['Sommer', 'Winter', 'Herbst'] },
  { f: 'Was würde {X} auf eine einsame Insel mitnehmen?', o: ['Handy', 'Messer', 'Kumpel'] },
  { f: 'Was wäre {X} in einer Band?', o: ['Sänger', 'Schlagzeuger', 'Manager'] },
  { f: 'Was nimmt {X} im Kino?', o: ['Popcorn süß', 'Popcorn salzig', 'Nachos'] },
  { f: 'Wie reagiert {X} auf eine Spinne im Zimmer?', o: ['Raustragen', 'Draufhauen', 'Flüchten'] },
  { f: 'Was macht {X} mit einem Lottogewinn zuerst?', o: ['Haus kaufen', 'Weltreise', 'Kündigen'] },
  { f: 'Was ist {X} beim Spielen?', o: ['Schlechter Verlierer', 'Schlechter Gewinner', 'Ganz entspannt'] },
  { f: 'Welche Eissorte nimmt {X}?', o: ['Schokolade', 'Vanille', 'Erdbeere'] },
  { f: 'Was hört {X} am liebsten?', o: ['Rap', 'Rock', 'Schlager'] },
  { f: 'Wobei wird {X} zuerst schwach?', o: ['Schokolade', 'Chips', 'Gummibärchen'] },
  { f: 'Wie plant {X} einen Urlaub?', o: ['Alles durchgeplant', 'Spontan', 'Lässt andere planen'] },
  { f: "Was macht {X} bei Stress?", o: ["Essen", "Sport", "Schlafen"] },
  { f: "Was ist {X} auf einer Party?", o: ["Tanzfläche", "Küche", "Früh zu Hause"] },
  { f: "Was bestellt {X} an der Bar?", o: ["Bier", "Longdrink", "Wasser"] },
  { f: "Wie antwortet {X} auf Nachrichten?", o: ["Sofort", "Nach Stunden", "Gar nicht"] },
  { f: "Was sammelt {X} am ehesten?", o: ["Schuhe", "Technik", "Pfandflaschen"] },
  { f: "Was würde {X} nie essen?", o: ["Rosenkohl", "Fisch", "Pilze"] },
  { f: "Welchen Sport schaut {X} am liebsten?", o: ["Fußball", "Formel 1", "Darts"] },
  { f: "Was ist {X} im Auto?", o: ["Fahrer", "Beifahrer mit Navi", "Schläft hinten"] },
  { f: "Wohin geht {X} beim Volksfest zuerst?", o: ["Bierzelt", "Fahrgeschäft", "Essensstand"] },
  { f: "Was passiert {X} am ehesten?", o: ["Schlüssel vergessen", "Zug verpassen", "Handy fallen lassen"] },
  { f: 'Was bestellt {X} beim Döner?', o: ['Mit allem', 'Ohne Zwiebeln', 'Extra scharf'] },
  { f: 'Wie trinkt {X} Kaffee?', o: ['Schwarz', 'Mit Milch', 'Gar nicht'] },
  { f: 'Was macht {X} am Sonntagmorgen?', o: ['Ausschlafen', 'Sport', 'Großes Frühstück'] },
  { f: 'Welches Tier wäre {X} gern?', o: ['Adler', 'Löwe', 'Faultier'] },
  { f: 'Was wäre für {X} am schlimmsten?', o: ['Kein Handy', 'Kein Auto', 'Kein Bett'] },
  { f: 'Wie oft stellt {X} den Wecker neu?', o: ['Nie', 'Ein- bis zweimal', 'Bis es peinlich wird'] },
  { f: 'Was singt {X} beim Karaoke?', o: ['Schlager', 'Rock', 'Ich singe nicht'] },
  { f: 'Welche Rolle hätte {X} im Film?', o: ['Held', 'Bösewicht', 'Witzfigur'] },
  { f: 'Was tut {X} im Horrorfilm zuerst?', o: ['Weglaufen', 'Nachsehen', 'Mitlachen'] },
  { f: 'Was macht {X} bei Regen?', o: ['Trotzdem raus', 'Sofa', 'Beschweren'] },
  { f: 'Welches Fest mag {X} am liebsten?', o: ['Weihnachten', 'Geburtstag', 'Silvester'] },
  { f: 'Wofür gibt {X} zu viel Geld aus?', o: ['Essen', 'Kleidung', 'Technik'] },
  { f: 'Was kann {X} am besten?', o: ['Kochen', 'Reden', 'Schlafen'] },
  { f: 'Wie packt {X} den Koffer?', o: ['Tage vorher', 'Am Abend vorher', 'Kurz vor der Abfahrt'] },
  { f: 'Was nervt {X} im Kino?', o: ['Handylicht', 'Rascheln', 'Gerede'] },
  { f: 'Welchen Platz nimmt {X} im Flugzeug?', o: ['Fenster', 'Gang', 'Egal'] },
  { f: 'Wie isst {X} Pizza?', o: ['Mit der Hand', 'Mit Besteck', 'Gerollt'] },
  { f: 'Was macht {X} im Stau?', o: ['Singen', 'Schimpfen', 'Telefonieren'] },
  { f: 'Was wäre {X} im Mittelalter?', o: ['Ritter', 'Wirt', 'Hofnarr'] },
  { f: 'Wohin würde {X} auswandern?', o: ['Spanien', 'USA', 'Nirgendwohin'] },
  { f: 'Wer kocht bei {X}?', o: ['Selbst', 'Jemand anderes', 'Der Lieferdienst'] },
  { f: 'Was macht {X} mit einem Spinnennetz am Fenster?', o: ['Wegmachen', 'Lassen', 'Rufen, dass es jemand wegmacht'] },
  { f: 'Welche Uhrzeit ist für {X} die beste?', o: ['Morgen', 'Nachmittag', 'Nacht'] },
  { f: 'Was guckt {X} heimlich?', o: ['Trash-TV', 'Schnulzen', 'Tiervideos'] },
  { f: 'Wie reagiert {X} auf Komplimente?', o: ['Freut sich', 'Wird rot', 'Macht einen Witz'] },
  { f: 'Was macht {X} auf Hochzeiten?', o: ['Weinen', 'Tanzen', 'Am Buffet stehen'] },
  { f: 'Womit bezahlt {X} am liebsten?', o: ['Bar', 'Karte', 'Handy'] },
  { f: 'Was isst {X} am liebsten vom Grill?', o: ['Steak', 'Bratwurst', 'Gemüse oder Käse'] },
  { f: 'Wie voll ist der Handyakku von {X} meistens?', o: ['Fast voll', 'Halb voll', 'Gleich leer'] },
  { f: 'Was macht {X} bei einem Streit?', o: ['Ausdiskutieren', 'Schweigen', 'Nachgeben'] },
  { f: 'Welcher Snack gehört für {X} zum Film?', o: ['Popcorn', 'Nachos', 'Schokolade'] },
  { f: 'Was wäre {X} beim Zelten?', o: ['Begeistert', 'Leidend', 'Gar nicht erst dabei'] },
  { f: 'Wie schläft {X}?', o: ['Auf dem Rücken', 'Auf der Seite', 'Auf dem Bauch'] },
  { f: 'Was macht {X} mit alten Sachen?', o: ['Wegwerfen', 'Aufheben', 'Verkaufen'] }
];
const pf = t => t.split('\n').filter(Boolean).forEach(l => { const [f, o] = l.split('? '); PAARFRAGEN.push({ f: f + '?', o: o.split('|') }); });
pf(`Wohin geht {X} beim ersten Date? Essen gehen|Spazieren|Kino
Was macht {X} an Silvester? Große Party|Raclette zu Hause|Früh schlafen
Was findet man immer in der Tasche von {X}? Kaugummi|Alte Kassenzettel|Ladekabel
Was wäre {X} im Zoo? Affe|Löwe|Faultier
Was tut {X} bei einem Stromausfall? Kerzen suchen|Schlafen gehen|Sich beschweren
Welches Essen könnte {X} jeden Tag essen? Nudeln|Pizza|Sushi
Was macht {X} zuerst im Hotelzimmer? Aufs Bett springen|Minibar prüfen|WLAN suchen
Wie tanzt {X}? Mit vollem Einsatz|Nur mit dem Kopf|Gar nicht
Was würde {X} nie teilen? Pommes|Netflix-Passwort|Geheimnisse
Wie ist das Zimmer von {X}? Blitzblank|Kreatives Chaos|Wäschestuhl des Grauens
Womit könnte man {X} bestechen? Schokolade|Geld|Lob
Was ist {X} am Steuer? Rennfahrer|Sonntagsfahrer|Lieber Beifahrer
Was vergisst {X} am ehesten? Geburtstage|Schlüssel|Namen
Was macht {X} bei einem peinlichen Moment? Lachen|Rot werden|Flüchten
Welchen Sport würde {X} bei Olympia machen? Curling|Sprint|Turmspringen
Was wünscht sich {X} zum Geburtstag? Überraschungsparty|Ruhe|Geld
Was bestellt {X} im Freibad? Pommes|Eis|Currywurst
Wo sitzt {X} in der Schule? Erste Reihe|Mitte|Letzte Reihe
Was wäre das Lieblingsfach von {X}? Sport|Mathe|Pause
Wie viele Tabs hat {X} offen? Unter fünf|Zehn bis zwanzig|Man zählt nicht mehr
Was macht {X} bei einem Film mit traurigem Ende? Weinen|Einschlafen|Kritisieren
Wie kauft {X} ein? Mit Liste|Nach Lust|Hungrig, also zu viel
Was sagt {X} am häufigsten? Fünf Minuten noch|Kein Problem|Ich hab Hunger
Welches Jahrzehnt passt zu {X}? 70er|80er|90er
Was tut {X} bei Schnupfen? Weitermachen|Testament schreiben|Tee trinken
Was würde {X} bei „Wer wird Millionär“ machen? Früh aussteigen|Alles riskieren|Telefonjoker verbraten
Welche Pizza bestellt {X}? Margherita|Salami|Hawaii
Was wäre {X} auf einem Piratenschiff? Kapitän|Koch|Seekrank
Wie wacht {X} auf? Fröhlich|Brummig|Gar nicht
Welches Verkehrsmittel wäre {X}? Sportwagen|Fahrrad|Traktor
Was macht {X} auf einer langen Zugfahrt? Schlafen|Serie schauen|Fremde vollquatschen
Was würde {X} als Erstes verbieten? Montage|Rosenkohl|Wecker
Wie reagiert {X} aufs Verlieren? Mit Humor|Revanche fordern|Brett umwerfen
Was isst {X} nachts? Käse|Süßes|Reste von gestern
Welches Kostüm trägt {X}? Pirat|Superheld|Ich geh als ich
Was wäre der Superheldenname von {X}? Captain Hunger|Doktor Chaos|Schlafmaske
Was macht {X} am Strand? Braten in der Sonne|Beachvolleyball|Burg bauen
Wie lange braucht {X} im Bad? Fünf Minuten|Halbe Stunde|Nehmt euch was vor
Was hebt {X} ewig auf? Kartons|Konzertkarten|Kabel
Wer gewinnt gegen {X} im Armdrücken? Alle|Nur die Starken|Niemand
Was wäre {X} in einer WG? Putzplan-Chef|Kühlschrank-Plünderer|Nie da
Wie trinkt {X} Tee? Mit Zucker|Pur|Nur wenn krank
Welche Schlagzeile passt zu {X}? Verschlafen|Weltrekord|Vermisst im Möbelhaus
Was macht {X} im Fahrstuhl mit Fremden? Smalltalk|Handy anstarren|Treppe nehmen
Was wählt {X} beim Eisdielen-Besuch? Becher mit Sahne|Kugel in der Waffel|Kaffee
Worüber kann {X} stundenlang reden? Sport|Essen|Andere Leute
Was wäre die perfekte Belohnung für {X}? Nickerchen|Essen|Applaus`);
