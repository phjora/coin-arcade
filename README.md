# Coin-Op (Arbeitstitel)

Partyspiel für mehrere Handys im selben Raum: Coins einwerfen, Frage beantworten, am Automaten werfen.
Interne Notizen liegen lokal unter `docs/` und werden nicht mit veröffentlicht.

## Starten

    node tools/serve.mjs

Dann http://127.0.0.1:8790 öffnen. Es gibt keinen Build-Schritt.
Der Mehrspieler läuft über Supabase Realtime (Projekt „tyt“, nur Broadcast-Kanäle). Ist in `src/config.js` kein Zugang eingetragen, gilt der lokale Testmodus: Mitspieler sind dann weitere Fenster desselben Browsers.

## Aufbau

- `index.html`, `css/style.css`: Gerüst und Aussehen
- `src/config.js`: Name, Regeln der Coin-Partie, Supabase-Zugang
- `src/session.js`: Rahmenspiel (Lobby, Runden, Coins, Spielleitung)
- `src/transport.js`: einzige Stelle, die den Transport kennt (lokal oder Supabase Realtime)
- `src/stage.js`: Leinwand, Kulisse, Effekte
- `src/games/`: je Minispiel eine Datei mit gleicher Schnittstelle
- `src/ui.js`: Leiste und Karten
- `data/fragen.js`: Fragen mit vier Antworten (derzeit Platzhalter)
- `data/flaggen.js`: Flaggen-Puzzle
- `data/emoji.js`: Emoji-Rätsel
- `data/marken.js`: Farben sortieren (Farbe merken wird erzeugt und braucht keine Daten)
- `data/aussagen.js`, `data/woerter.js`: Drei Aussagen und Buchstabensalat
- `data/ansagen.js`, `data/wortkette.js`, `data/schaetzen.js`, `data/reihenfolge.js`: gemeinsame Runde (Ansage, Wortkette, Schätzfrage, Reihenfolge; die Stoppuhr braucht keine Daten)
- `data/paarfragen.js`: Zweierrunde der beiden Letzten

## Veröffentlichen

    node tools/stamp.mjs
    git commit -am "…" && git push

Das Stempeln hängt eine Versionsnummer an alle Dateien, damit Handys nach einem Update keine alten Dateien mischen. Die Nummer steht auf der Startseite.
