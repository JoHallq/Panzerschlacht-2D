# Panzerschlacht 2D: Bauplan

Schritt-für-Schritt-Plan zum Bauen des Spiels. Gedacht für eine neue Session, die ohne Vorwissen einsteigt. Arbeite die Schritte der Reihe nach ab. Jeder Schritt endet mit „Fertig, wenn“. Erst wenn das erfüllt ist, geht es weiter.

## 0. Bevor du anfängst

**Quelle der Wahrheit** ist das Design-Dokument [docs/design.html](docs/design.html). Es ist auch als Artifact veröffentlicht: https://claude.ai/artifact/JQHwdVYuBSfedeG3YtzjvT (Slug `8cebe79c-c3a4-4a0c-ad85-a258e4a88a7c`). Widerspricht dieser Plan dem Dokument, gilt das Dokument. Ändert der Nutzer eine Regel, trägst du sie dort ein und veröffentlichst das Artifact neu. Vor dem Veröffentlichen liest du die Live-Version: Der Nutzer bearbeitet die Seite manchmal direkt.

**Grafikstil** mit allen Varianten: [docs/stil.html](docs/stil.html), Artifact https://claude.ai/artifact/TX4HjwMbu4emFeZkA5Lz4Z. Gewählt ist „Neon-Vektor (angepasst)“.

**Umgebung**
- Windows 10, Repo-Ordner `f:\git\Tank-Shock`, GitHub: https://github.com/JoHallq/Panzerschlacht-2D (öffentlich, Branch `main`).
- Node.js 26 LTS und npm 11 sind installiert. Findet eine Shell `node` nicht: In Git Bash `export PATH="/c/Program Files/nodejs:$PATH"`, in PowerShell `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine')`.
- Python ist nicht installiert. Hilfsskripte deshalb in Node schreiben.
- `hallo =).txt` und `docs/grafikstil.html` gehören dem Nutzer. Nicht committen, nicht löschen.

**Arbeitsweise**
- Der Nutzer schreibt Deutsch. Antworten, Spieltexte und Commit-Nachrichten sind auf Deutsch.
- Nach jedem fertigen Schritt: committen und pushen. Davor Tests und Build laufen lassen.
- Kurz zeigen, was spielbar ist. Danach nicht weiterbauen, ohne dass der Nutzer gesehen hat, was neu ist.
- Optisch prüfen: `npm run build`, dann `npx vite preview --port 4173` im Hintergrund und Edge headless (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe --headless=new --screenshot=… --window-size=1600,900`) mit eigenem `--user-data-dir` im Scratchpad. Für Klicks und Tasten Edge mit `--remote-debugging-port` starten und per DevTools-Protokoll steuern (Node hat `WebSocket` eingebaut). Danach den Browser mit `Browser.close` schließen, sonst bleiben Edge-Prozesse hängen, und den Vorschau-Server beenden.

## 1. Entscheidungen auf einen Blick

Kurzfassung. Details und Begründungen stehen im Design-Dokument.

**Zug**
- Wählbar im eigenen Spiel: *einzeln* (ein Panzer nach dem anderen) oder *gleichzeitig* (ein ganzes Team auf einmal, bei Alle gegen alle alle auf einmal).
- Standard bei Teams: gleichzeitig. Standard bei Alle gegen alle: einzeln.
- Ablauf: Fahren und Zielen passieren in einer Phase von 20 bis 40 s (einstellbar). Mit „Schuss bestätigen“ endet die Phase. Dann wird gewartet, bis alles vorbei ist (Flug, Explosionen, Wolken, fallende Panzer). Erst danach ist der Nächste dran.

**Gelände**
- Pixel-Maske. Explosionen sprengen runde Krater. Höhlen gibt es nicht: Erde ohne Boden darunter strömt sichtbar von oben nach (`Terrain.settle`, einmal pro Tick). Sie fällt nur senkrecht, nicht zur Seite (vom Nutzer so gewünscht).
- Panzer fallen, wenn unter ihnen kein Boden mehr ist. Es gibt keinen Fallschaden.
- Panzer kleben am Boden. Zu steile Hänge sind nicht befahrbar: Ohne Ketten-Punkte geht es bis etwa 40° hoch, voll ausgebaut bis etwa 80°.
- Ganz unten liegt ein unzerstörbarer Boden.
- Links und rechts steht eine unsichtbare Abprallwand, die nur ein Stück über das Gelände reicht.

**Treibstoff:** Reicht pro Zug nur für eine kurze Strecke und regeneriert jede Runde.

**Schaden**
- Eigenschaden und Teambeschuss sind an.
- Ein zerstörter Panzer explodiert: 30 Schaden in kleinem Radius, dazu ein Krater.
- Krits: Start bei 2 %, bis 20 % über den Tech-Tree. Krit-Schaden ×1,5, mit allen Spezial-Knoten ×2.
- Faustregel für Radius und Krater: Je mehr und je kleiner die Projektile, desto kleiner beides.

**Leben und Schild**
- 200 HP Standard. Im eigenen Match einstellbar: ×2, ×3 oder ×4.
- *Schild-Leiste*: eine zweite Leiste über den HP, die wie Extra-Leben wirkt. Bis 40 % der max. HP, aus dem Ast Chassis und aus Kisten.
- *Item Schild*: hält bis zum nächsten eigenen Zug, lässt alle Projektile abprallen und schluckt jeden Schaden.
- „Durch Schilde“ gibt es nicht.

**Flächenwirkungen** (Gestank, Feuer, Funken)
- Sie wirken nur im selben Zug, zum Beispiel 3 × 5 Schaden, danach verschwindet die Wolke.
- Es sind reine Schauwerte, keine Dauer-Effekte.

**x2- und x3-Felder**
- Nur das Projektil, das durch das Feld fliegt, wird verstärkt. Teilt es sich am Ende seiner Flugbahn, erben die Teile den Bonus.
- Jede Runde gibt es 40 % Chance auf ein neues Feld. Es erscheint in der Luft zwischen zwei Gegnern und bleibt 1 bis 3 Runden.

**Wind:** Wirkt auf normale Flugbahnen. Gerade Schüsse und alles, was senkrecht fällt oder steigt (Amboss, Bodenstoß), sind ausgenommen. Wind an/aus und die Höchststärke stellt man im Game Creator und in der Lobby ein.

**Bumper**
- Lila Striche in verschiedenen Längen und Winkeln sowie Kreise in verschiedenen Größen.
- Zufällig platziert, unzerstörbar, Geschosse prallen ab.

**Kisten**
- Komplett zufällig, ob, wann und wo.
- 50/50 liegend am Boden (hinfahren oder treffen) oder am Fallschirm (treffen; der Wind treibt sie ab).
- Inhalt: 2 bis 3 Dinge, nämlich Waffen jeder Stufe (auch nicht freigeschaltete, je 1 Schuss), Schild-Leiste oder Items.

**Items:** Schild (bis zum nächsten eigenen Zug unverwundbar), Sprung (an eine Stelle im Zielkreis, verbraucht den Zug nicht), Reparatur (50 % der max. Leben), Radar (zeigt einmal die ganze Flugbahn).

**Gelände bei Panzertreffern:** Trifft eine Waffe, die nicht in erster Linie eine Sprengwaffe ist, direkt einen Panzer, wird kein Gelände abgetragen, damit er nicht eingegraben wird (z. B. Knallerbse nein, Ananas ja).

**Waffen**
- 28 Familien mit 87 Stufen, alle Werte im Design-Dokument.
- Jede gezogene Waffe ist ein Einmal-Schuss. Zu Beginn zieht jeder etwa 12 zufällig aus seinem Pool, nach etwa 6 Runden kommen 12 dazu.
- Waffen-Einstellungen:
  - *Eigener Pool* (Standard).
  - *Ganzer Pool*: alle ziehen aus allem, für faire Matches.
  - *Alle Waffen*: nur gegen Bots, jede Waffe unbegrenzt, zum Ausprobieren.
- Stufen ausschließen bringt weniger XP: 1 ausgeschlossene Stufe ½, 2 Stufen ¼, 3 Stufen ⅛.

**Fortschritt**
- *Panzer-XP*: 1:1 zum eigenen Gesamtschaden.
- *Waffen-XP*: 1:1 zum Schaden mit dieser Waffe. Faustregel: etwa 5 bis 10 gute Treffer bis Stufe II, 20 bis 25 bis III, 30 bis 40 bis IV.
- *Münzen*: 1 Münze pro Runde, in der man Schaden macht. Eine Waffe kostet etwa 100 Münzen. Welche Waffen es zu kaufen gibt, legt der Nutzer noch fest.
- *Grundbestand* (entschieden 9.12.): Alle geplanten Waffen, 28 Familien mit allen 87 Stufen, hat jeder Spieler von Anfang an. Progression bekommen neue Waffen-Ideen, die der Nutzer noch ausarbeitet.
- *Level*: Der erste Aufstieg kostet 100 XP, alle 3 Level kommen 100 XP dazu. Jedes Level gibt 1 Prestige-Punkt, insgesamt 75.

**Tech-Tree**
- Drei Äste: Chassis, Ketten, Waffe.
- Aufbau je Ast: Knoten 0/6 → Spezial 1 (2 Punkte) → Knoten 0/6 → Spezial 2 (2) → Knoten 0/6 → Spezial 3 (3), also 25 Punkte pro Ast.
- Einen Knoten kann man erst kaufen, wenn der davor voll ist.
- Im Game Creator und in der Lobby abschaltbar.

**Modi:** Alle gegen alle, Teams, Juggernaut (Vorschlag im Dokument), Punkte (niemand geht kaputt, jeder Treffer bringt seinen Schaden als Punkte). Rundenlimit an/aus; ist es erreicht, gewinnen die meisten Rest-Leben. Spaßmodi kommen ganz am Ende.

**Bots:** 4 Stufen mit Zielfehler: Leicht ±8°, Mittel ±4°, Schwer ±1,5°, Unmöglich fast 0. Dazu Persönlichkeiten (Scharfschütze, Baumeister, Raufbold). Leicht trifft noch viel zu oft und wird in Schritt 2.0 deutlich schwächer.

**Multiplayer**
- Peer-to-Peer per WebRTC, nur Eingaben werden übertragen (Lockstep).
- Jeder rechnet nach, nach jeder Runde wird eine Prüfsumme verglichen.
- Verbindung weg: 30 s Zeit zum Wiederverbinden, sonst ist das Match verloren.
- Unterschiedliche Spielversionen werden blockiert.

**Kamera und Farben**
- Kein Zoom, die ganze Map immer im Vollbild.
- Ein Panzer ist etwa 1,8 % so breit und 1,2 % so hoch wie das Spielfeld.
- Du bist blau, Teammitglieder hellblau, Gegner rot.

**Grafik**
- Sauberer Vektor-Look aus Polygonen.
- Gelände: kantige Low-Poly-Flächen in matten Gras- und Erdtönen.
- Panzer: eckige, flach gefärbte Formen.
- Neon leuchten nur Spielobjekte (Bumper, x2, Kisten, Flugbahn, Geschosse, Anzeigen) auf dunklem Nachthimmel mit feinem Raster.
- Rund sind nur Bumper und x2-Felder.

**Noch offen**, siehe Abschnitt „Offene Fragen“ im Dokument. Bis der Nutzer antwortet, gelten die Empfehlungen:

| Frage | Annahme |
|---|---|
| Steuerung | Maus und Tastatur, Touch erst in Etappe 5 |
| Sprache | Deutsch, Texte aber von Anfang an in einer Sprachdatei |
| Online finden | erst nur per Match-Code |
| Konto | kein Konto, nur Spielername |
| Erstes Spielbares | 1 gegen 1 Bot mit 5 Waffen |

## 2. Technik und Aufbau

- **TypeScript + Vite + Canvas 2D**, keine Game-Engine. Tests mit **Vitest**.
- **Strikte Trennung**: Die Simulation weiß nichts von Bildschirm, Zeit oder Zufall des Browsers. So läuft sie im Test, im Bot und im Multiplayer identisch.

```
src/
  sim/       reine Spiellogik, deterministisch, kein DOM
    fixed.ts      Festkomma-Mathe, Sinus/Kosinus-Tabelle
    rng.ts        Zufall mit Seed
    terrain.ts    Pixel-Maske, Krater, Aufschütten, Absacken
    world.ts      Spielzustand, Tick, Prüfsumme
    tank.ts       Fahren, Steigung, Fallen, Leben, Schild
    projectile.ts Flug, Wind, Abprallen, Aufschlag
    weapons/      Verhaltensbausteine + Waffendaten
    turn.ts       Zugablauf (Phase Planen → Auflösen → Nächster)
  render/    Canvas-Zeichnen im Neon-Vektor-Stil
  ui/        Bildschirme (Home, Game Creator, Match, Ergebnis …)
  bot/       Bot-KI, nutzt die Simulation zum Durchprobieren
  net/       WebRTC, Lockstep, Prüfsummen (ab Etappe 3)
  i18n/      Texte
tests/
```

**Regeln für die Simulation**, ab dem ersten Tag. Sie nachträglich einzuführen ist teuer.

1. Nur ganze Zahlen und Festkomma (z. B. 1 Einheit = 1/256 Pixel). Kein `Math.sin`, `Math.random` oder `Date` in `sim/`. Winkel laufen über eine vorberechnete Tabelle mit ganzen Zahlen.
2. Fester Takt mit 60 Ticks pro Sekunde, unabhängig von der Bildrate. Das Rendering interpoliert nur.
3. Die Simulation bekommt Eingaben wie `{tankId, move, angle, power, weaponId, confirm}`. Andere Eingaben gibt es nicht.
4. Der Zustand ist serialisierbar. Aus Seed und Eingabeliste entsteht immer exakt derselbe Ablauf. Die Prüfsumme bildet ein Hash über den Zustand.
5. Waffen sind **Daten plus Verhaltensbausteine**, kein Sondercode pro Waffe. Bausteine sind zum Beispiel Anzahl und Streuung der Projektile, Abpraller, Aufteilen am Ende, Rollen, Graben, Leuchtsignal, ohne Schwerkraft, Radius, Geländewirkung (zerstört, kein Effekt, baut auf, ebnet ein), windfest und Flächenwolke.

**Logische Spielfeldgröße:** etwa 1600 × 900 Einheiten. Das Canvas skaliert auf den Bildschirm. Ein Panzer ist damit etwa 29 × 11 groß.

**Einheiten in `sim/`** (festgelegt in Schritt 1.2, siehe `src/sim/fixed.ts`): Positionen in 1/256 Pixel (`FP_ONE`). Winkel als ganze Zahl in Zehntelgrad von 0 bis 3599, 0 = rechts, 900 = oben. Sinus und Kosinus mit `sinA`/`cosA` im Maßstab 65536. Wurzeln mit `isqrt`. Zufall nur über `Rng` aus `rng.ts`, Prüfsumme über `Hasher` aus `hash.ts`. ESLint verbietet `Math.random`, `Math.sin`, `Date` usw. in `sim/`.

## 3. Etappe 1: Kern (erstes Spielbares)

Ziel: 1 gegen 1 gegen einen Bot, 5 Waffen, Wind, Fahren. Alles deterministisch, online spielbar über GitHub Pages.

Erledigte Schritte sind mit ✅ markiert. Weiter geht es beim ersten Schritt ohne Haken.

### 1.1 Projektgerüst ✅ erledigt
- Vite mit TypeScript (`npm create vite@latest`, Vorlage `vanilla-ts`) direkt im Repo. `README.md`, `docs/` und `.gitignore` bleiben erhalten.
- Vitest, ESLint und Prettier einrichten, Skripte `dev`, `build`, `test`.
- GitHub-Actions-Workflow, der bei jedem Push auf `main` baut und auf GitHub Pages veröffentlicht. `base` in der Vite-Konfiguration auf `/Panzerschlacht-2D/` setzen.
- Fertig, wenn `npm test` und `npm run build` grün sind und die leere Seite unter https://johallq.github.io/Panzerschlacht-2D/ erscheint. Pages muss eventuell einmal in den Repo-Einstellungen auf „GitHub Actions“ gestellt werden, das macht der Nutzer.

### 1.2 Festkomma, Zufall, Prüfsumme ✅ erledigt
- `fixed.ts`, `rng.ts` (z. B. mulberry32 auf ganzen Zahlen) und ein Hash über ein Zahlen-Array.
- Fertig, wenn Tests zeigen, dass gleicher Seed die gleiche Folge liefert und dass Sinus aus der Tabelle auf 1/1000 genau stimmt.

### 1.3 Gelände ✅ erledigt
- Höhenprofil aus dem Seed erzeugen (mehrere Sinus-Schichten), daraus die Pixel-Maske.
- Funktionen `carve(x, y, r)` (Krater) und `fill(x, y, r)` (Hügel, für die Beule). Dazu eine Abfrage „ist hier Boden?“.
- Einen unzerstörbaren Boden ganz unten anlegen.
- Fertig, wenn ein Test einen Krater sprengt und Überhänge stehen bleiben. (Später geändert: Erde rutscht nach, Höhlen gibt es nicht.)

### 1.4 Rendering im Grafikstil ✅ erledigt
- Gelände aus der Maske in Low-Poly-Polygone umwandeln (Umriss vereinfachen, dann in Dreiecke zerlegen). Grob und matt einfärben. Nach jeder Änderung neu berechnen und als Bild zwischenspeichern.
- Himmel, Raster und Panzer als flache Polygone. Leuchten nur für Flugbahn, Geschoss und Anzeige.
- `docs/stil.html` dient als Vorlage, die Funktion `neon()` enthält alle Farben.
- Fertig, wenn die Map mit zwei Panzern so aussieht wie die Neon-Karte in `docs/stil.html`.

### 1.5 Panzer und Fahren ✅ erledigt
- Umgesetzt in `src/sim/tank.ts` und `src/sim/world.ts` (`World.step(inputs)`, `World.hash()`, `World.isQuiet()`). Gefahren wird nur mit **A/D**, weil die Pfeiltasten zielen. Treibstoff: 150 px auf ebener Strecke (`FUEL_MAX`), 45 px/s. In der Demo füllt Enter den Treibstoff auf, bis der Zugablauf (1.7) das übernimmt.
- Verschüttet wird nie: Landet Erde auf dem Fuß eines Panzers, setzt `unbury` (`src/sim/tank.ts`) ihn in `World.step` nach `terrain.settle()` sofort auf die neue Oberfläche. Mit Test.
- Stand aus 1.3/1.4: `Terrain.surfaceY(x)` liefert die oberste Oberfläche und läuft von oben. Weil Erde nachrutscht, gibt es keine Höhlen; während des Rutschens kann aber kurz Erde über einem Panzer liegen. Für viele Abfragen pro Tick eventuell einen Höhen-Cache je Spalte ergänzen. Der Zugablauf (1.7) muss warten, bis `terrain.isSettled()` gilt. `Terrain.surfaceSlope(x, halfWidth)` liefert die Hangneigung in Zehntelgrad (positiv = steigt nach rechts).
- Die Demo in `src/main.ts` (Klick: Krater, Rechtsklick: Erde, R: neue Map) wird hier durch echte Panzer aus der Simulation ersetzt. Gezeichnet wird über `PanzerAnsicht` aus `src/render/tank.ts`.
- Panzer stehen auf dem Gelände und neigen sich mit dem Hang.
- Fahren mit A/D. Steigung über 40° ist gesperrt, der Wert ist für den späteren Tech-Tree einstellbar.
- Treibstoff pro Zug mit Regeneration jede Runde. Den genauen Wert beim Testen festlegen.
- Fallen, wenn kein Boden mehr darunter ist, ohne Schaden.
- Fertig, wenn ein Panzer über Hügel fährt, an steilen Hängen stoppt und nach einem Krater unter ihm herunterfällt.

### 1.6 Schießen und Flugbahn ✅ erledigt
- Umgesetzt in `src/sim/projectile.ts`, `World.shoot` und `World.step` (`confirm` in der Eingabe feuert), Zeichnen in `src/render/shot.ts`. Leertaste schießt. Solange ein Geschoss fliegt, geht kein zweiter Schuss.
- Geschosse rechnen in 1/4096 Pixel (`SUB_ONE`), damit schwacher Wind ganzzahlig wirkt. Kraft 100 = 12,6 px pro Tick, Schwerkraft etwa 0,1 px pro Tick², Wind ±20 (`WIND_MAX`), Randwand 140 px über dem Gelände am Rand (`WALL_ABOVE`).
- Vorläufiger Standardschuss `DEFAULT_SHOT`: Radius 30, Schaden 35. Ab 1.8 kommen die Werte aus den Waffendaten.
- `World.trails` hält die Spur des letzten Schusses je Panzer, bis er erneut schießt. `World.explosions` ist nur für die Anzeige. Wind wird vorerst einmal pro Map gewürfelt (`World.newWind`), ab 1.7 pro Runde.
- Kleine Lebensleiste über jedem Panzer, zerstörte Panzer bleiben blass stehen, bis 1.7 sie explodieren lässt.

Ursprünglicher Auftrag:
- Winkel und Kraft (0 bis 100) mit Maus und Tastatur. Gezielt wird mit dem Zielkreis aus `src/render/aim.ts` (Kegel: Richtung = Winkel, Länge = Kraft). Zielen geht rundum (0° bis 360°), auch nach unten. Es gibt keine Flugbahn-Vorschau.
- **Die Spur des letzten eigenen Schusses bleibt immer sichtbar**, bis man erneut schießt (Wunsch des Nutzers). Dafür die Flugbahn beim Simulieren aufzeichnen und dezent zeichnen.
- Projektil mit Schwerkraft und Wind. Aufschlag auf Gelände oder Panzer, Explosion mit Radius, Schaden nach Abstand. (Später geändert: voller Schaden, sobald die Explosion die Trefferfläche erreicht, sonst keiner.)
- Eigenschaden ist an. Unsichtbare Abprallwand links und rechts.
- Fertig, wenn man den Gegner treffen kann und der Krater zum Radius passt.

### 1.7 Zugablauf ✅ erledigt
- Umgesetzt in `src/sim/turn.ts` (`Match`: Phasen `plan`, `resolve`, `over`). `Match.step(inputs)` nimmt in der Planungsphase nur Eingaben des Panzers am Zug an. `Match.hash()` enthält die Prüfsumme der Welt plus den Zugzustand.
- Start per Zufall, Zugzeit 20 bis 40 s (Standard 30), Zeitablauf = Schuss verfällt. Nach dem Auflösen 40 Ticks Ruhe (`RESOLVE_PAUSE`). Zerstörte Panzer explodieren, sobald alles ruht (`WRECK_EXPLOSION`: 30 Schaden, Radius 24), danach wird erneut gewartet. Steht nur noch ein Team, ist Schluss; sterben alle, ist es unentschieden (`winner = -1`).
- Neuer Wind pro Runde, Treibstoff zu Beginn des eigenen Zugs voll. Enter tankt nicht mehr auf.
- Demo in `src/main.ts`: Blau gegen Rot abwechselnd an einem Rechner, bis der Bot (1.9) Rot übernimmt. Anzeige „BLAU IST DRAN“ mit Sekunden, am Ende „BLAU GEWINNT“ und Enter für ein neues Match. Texte stehen in `src/i18n/de.ts`.
- Das Rohr ist jetzt ein schmales Rechteck in Panzerfarbe (Wunsch des Nutzers).

Ursprünglicher Auftrag:
- Zustandsautomat: Planen (Timer 20 bis 40 s) → Auflösen (bis Ruhe herrscht) → Nächster. Vorerst nur der Modus *einzeln*.
- Pro Runde einen neuen Wind.
- Sieg und Niederlage. Ein zerstörter Panzer explodiert (30 Schaden plus Krater).
- Fertig, wenn ein ganzes 1-gegen-1-Match von Start bis Sieg durchläuft.

### 1.8 Fünf Waffen als Daten ✅ erledigt
- Daten in `src/sim/weapons/index.ts` (`WEAPONS`, `WeaponDef`). Bausteine in `src/sim/projectile.ts`: `count` und `spread` (Fächer), `interval` (Salve), `speed` (fest statt aus der Kraft), `gravity`, `windproof`, `bounces`, `terrain` (`destroy`, `none`, `build`), `damageFar` (Schaden steigt mit der Flugweite). Neue Waffen brauchen nur einen Eintrag, solange die Bausteine reichen.
- `fire` liefert alle Geschosse eines Schusses, `World.trails` hält je Panzer eine Spur pro Geschoss. Die Waffe kommt über `Input.weaponId` und steht in `Tank.weapon`. Der vorläufige `DEFAULT_SHOT` ist weg, die Tests nutzen die Knallerbse.
- HUD: Leiste unten (`src/render/panel.ts`) mit Leben x/y, Rüstung x/y, Items (vorbereitet, Anzahl 0), Waffen (Tasten 1 bis 5 oder Klick) und großem rotem Feuer-Knopf. Im Zielkreis bleibt die Stellung des letzten Schusses als grauer Kegel stehen (Wunsch des Nutzers).
- Nachträge nach 1.8: Schwerkraft halbiert (`GRAVITY` 203, doppelte Flugweite) und Wind mit (`WIND_ACCEL` 1). `Tank.armor`/`maxArmor` (Rüstung = Schild-Leiste, 40 % der Leben), `takeDamage` zieht erst Rüstung ab. `World.shotsFired` zählt Schüsse: Der Zugablauf endet auch, wenn ein Schuss noch im selben Tick aufschlägt (vorher konnte man nach unten endlos schießen).
- Festgelegte Werte stehen im Design-Dokument (Abschnitt Waffen). Mit 200 HP und 10 bis 30 Schaden pro Treffer dauert ein Match lange; das beim Abnehmen (1.12) mit dem Nutzer justieren.

Ursprünglicher Auftrag:
- Waffen-Datenmodell und Bausteine aus Abschnitt 2 bauen.
- Erste fünf Waffen, ausgewählt, damit möglichst viele Bausteine vorkommen:

  | Waffe | Prüft |
  |---|---|
  | Knallerbse | einfacher Schuss |
  | Dreierpack | mehrere Projektile, Streuung |
  | Hüpfer | Abprallen |
  | Beule | Gelände aufbauen |
  | Erbsenpistole | ohne Schwerkraft, windfest |

- Waffenleiste im HUD. Vorerst darf man unbegrenzt schießen, das Ziehen von Einmal-Waffen kommt in Etappe 2.
- Fertig, wenn alle fünf Waffen so funktionieren, wie das Design-Dokument sie beschreibt.

### 1.9 Bot ✅ erledigt
- Umgesetzt in `src/bot/bot.ts`. `evaluateShot` fliegt einen Schuss mit `stepProjectile` über dem heutigen Gelände, ohne die Welt zu ändern, und schätzt den Schaden (eigener Schaden zählt doppelt negativ). `planShot` sucht grob mit der Knallerbse-Flugbahn, bewertet die besten 4 Kandidaten mit allen Waffen (gerade Schüsse bekommen eine eigene Winkelsuche) und verfeinert dann. Etwa 130 bis 280 ms pro Zug.
- `withAimError` legt den Zielfehler der Stufe auf den Winkel. `BotPlayer` liefert pro Tick die Eingabe: `THINK_TICKS` denken, `AIM_TICKS` Ziel zeigen, dann schießen. Der Zufall kommt aus `World.hash()`, also deterministisch.
- Gemessene Trefferquote erster Schuss (30 Maps): Leicht 26 %, Mittel 36 %, Schwer 68 %, Unmöglich 100 %.
- Demo: Rot ist der Bot (Standard Mittel), B wechselt die Stufe. Der Test „Bot gegen Bot“ in `tests/bot.test.ts` spielt schon ein ganzes Match zweimal und vergleicht die Prüfsumme.
- Nachträge: Im Übungsmatch (`src/main.ts`) ist der Wind aus (`windMax: 0`, Wunsch des Nutzers). Prallt ein Geschoss an der Randwand ab, meldet `stepProjectile` das (`wall` im Ergebnis), `World.wallFlashes` hält es 45 Ticks, `zeichneWandblitz` lässt die Wand dort violett aufleuchten.
- Später: Das Planen läuft im Hauptthread und kann kurz ruckeln. Bei mehr Bots oder Waffen in einen Web Worker verlegen oder auf mehrere Ticks verteilen.

Ursprünglicher Auftrag:
- Der Bot probiert über die Simulation viele Winkel-Kraft-Paare durch und nimmt das beste. Danach kommt Streuung je nach Stufe dazu (±8°, ±4°, ±1,5°, ~0).
- Vorerst kein Fahren und keine Persönlichkeit.
- Fertig, wenn der Bot auf „Schwer“ meistens trifft und auf „Leicht“ oft daneben schießt.

### 1.10 Determinismus-Test ✅ erledigt
- Umgesetzt in `src/sim/save.ts`: `saveMatch(m)` gibt ein JSON-fähiges Objekt (`MatchSave`) zurück, `loadMatch(s)` baut World und Match daraus wieder auf. Gespeichert wird alles aus der Prüfsumme (Tick, Rng-Zustand, Wind, Schusszähler, Panzer, Geschosse, Gelände mit `version` und Rutschbereich, Zugzustand mit `hadTurn`, Zugzeit, `windMax`), dazu die Anzeige-Listen (Explosionen, Wand-Aufleuchten, Schussspuren). Ein Geschoss merkt sich per `trailIndex`, welche Schussspur seine ist, damit die Spur nach dem Laden weiterwächst.
- Die Maske ist lauflängenkodiert (`encodeRuns`/`decodeRuns`), ein neues Match ist so etwa 6 KB JSON statt 1,4 MB, nach einem ganzen Match mit Kratern etwa 14 KB. `SAVE_VERSION = 1`, andere Versionen lehnt `loadMatch` ab.
- Zugänge dafür: `Terrain.getSettleRange`/`setSettleRange`, `Match.state()` und ein dritter Konstruktor-Parameter `restore`, der den Zugzustand übernimmt, ohne Zufall zu ziehen.
- Test `tests/determinism.test.ts`: Nimmt ein Bot-gegen-Bot-Match mit Wind auf (Eingaben je Tick, Prüfsumme jede Sekunde) und spielt die Eingaben erneut ab: einmal durchgehend, einmal mit Speichern, JSON und Laden an besonderen Stellen (Planen mitten im Zug, Geschoss im Flug, Erde rutscht, Panzer fällt, Auflösen ruht, zweite Runde), einmal alle 500 Ticks. Erneutes Speichern nach dem Laden ergibt genau denselben Spielstand. Läuft in etwa 4 s bei jedem Build mit.
- Probe: Absichtlich eingebaute Fehler beim Laden (Rng-Zustand verschoben, Rutschbereich, Schusszähler oder `windMax` vergessen) lässt der Test jeweils scheitern.
- Nebenbei: `Hasher.bytes` rechnet mit lokaler Variable, gleiche Werte, etwa doppelt so schnell. Eine Prüfsumme kostet trotzdem etwa 2 ms (1,44 Mio. Masken-Bytes): nicht in jedem Tick berechnen.
- Die Bot-Spieler selbst (`BotPlayer`) werden nicht gespeichert. Für Multiplayer zählen nur Eingaben; ein Bot nach dem Laden fängt seinen Zug neu zu planen an.

Ursprünglicher Auftrag:
- Test: Gleicher Seed und gleiche Eingaben ergeben über ein ganzes Bot-gegen-Bot-Match dieselbe Prüfsumme, auch nach Serialisieren und Laden.
- Fertig, wenn der Test grün ist. Das ist die Grundlage für den Multiplayer.

### 1.11 Minimal-Oberfläche ✅ erledigt
- Umgesetzt in `src/main.ts` als Zustand `bildschirm`: `home` → `match` ⇄ `pause` → `ergebnis` → `match` (Nochmal) oder `home` (Menü). Die Simulation läuft nur im Match und im Ergebnis (dort nur, damit Explosionen ausklingen). Der Home-Bildschirm zeigt die Map des nächsten Matches, „Spielen“ spielt genau diese Map.
- Zeichnen und Layouts in `src/render/menu.ts`: `homeLayout`, `pauseLayout`, `ergebnisLayout`, `PAUSE_KNOPF`, Trefferprüfung mit `knopfTreffer`. Knöpfe mit abgeschrägten Ecken wie der Feuer-Knopf, der Knopf unter der Maus leuchtet.
- Tasten: Home Enter/Leertaste spielen, ←/→ Bot-Stufe. Match Esc Pause. Pause Esc/Enter weiter. Ergebnis Enter nochmal, Esc Menü. Fensterwechsel pausiert. B und R gibt es nicht mehr, die Hinweiszeile im HTML ist weg (Steuerung steht auf Home und in der Pause).
- Bot-Stufe im `localStorage` unter `panzerschlacht.botStufe`, Standard Mittel.
- `src/app/statistik.ts`: `Statistik` beobachtet das Match nach jedem Tick (Schüsse, Treffer, Schaden ausgeteilt und eingesteckt). Nicht Teil der Simulation und nicht in der Prüfsumme.
- Tests: `tests/statistik.test.ts` (Statistik passt über ein Bot-gegen-Bot-Match zur Simulation, verfallener Zug zählt nicht), `tests/menu.test.ts` (Knöpfe im Bild, ohne Überlappung, Pause-Knopf nicht auf der Leiste).
- Optisch geprüft mit Edge headless: Home, Stufenwahl, Match, Pause, Aufgeben, echtes Match-Ende gegen „Unmöglich“ (Niederlage nach 6 Runden, Statistik stimmt), Stufe nach Neuladen gemerkt.

Ursprünglicher Auftrag:
- Home mit „Spielen gegen Bot“ und Auswahl der Bot-Stufe. Danach das Match, danach ein Ergebnis-Bildschirm mit „Nochmal“.
- HUD: Leben, Schild-Leiste (vorerst leer), Treibstoff, Wind, Timer, Winkel, Kraft.
- Fertig, wenn der Nutzer die Pages-Seite öffnen und ohne Erklärung ein Match spielen kann.

### 1.12 Abnahme mit dem Nutzer ✅ erledigt
- Am 9.12. abgenommen („Gefällt mir so“), ohne Änderungen an Kraft, Schwerkraft, Treibstoff oder Radien. Etappe 1 ist damit fertig.

Ursprünglicher Auftrag:
- Link schicken und Feedback einholen. Werte wie Kraft, Schwerkraft, Treibstoff und Radius justieren.
- Neue Entscheidungen ins Design-Dokument eintragen.

## 4. Etappe 2: Modi und Map

Ziel: eigene Matches mit mehreren Panzern, Teams und Bots, allen 87 Waffenstufen, Map-Objekten, Kisten und Items. Weiterhin nur gegen Bots, Multiplayer kommt in Etappe 3. Alles bleibt deterministisch: Jeder Schritt, der die Simulation ändert, hält `tests/determinism.test.ts` grün und erweitert ihn, wenn neuer Zustand dazukommt (dann auch `src/sim/save.ts` und `SAVE_VERSION`).

Die offenen Fragen hat der Nutzer am 9.12. beantwortet, die Antworten stehen bei den Schritten unter „Entschieden“ und im Design-Dokument.

### 2.0 Nachbesserungen aus der Abnahme von Etappe 1
- **Bot „Leicht“ ist viel zu gut.** Der Nutzer saß nach einem Treffer in einem Loch fest und wurde dann Zug für Zug getroffen. Leicht muss deutlich öfter danebenschießen. Vorschlag (im Design-Dokument): höchstens etwa jeder zehnte Schuss trifft, Fehler auch bei der Kraft, und er wird von Zug zu Zug nicht genauer. Mittel entsprechend etwas schwächer, damit die Abstufung bleibt. Messen wie in 1.9 (Trefferquote über viele Maps, auch gegen einen Panzer in einer Grube) und im Test festhalten (`tests/bot.test.ts`).
- **Treffer am Panzer graben ihn nicht ein.** Trifft ein Geschoss direkt einen Panzer und ist die Waffe nicht in erster Linie eine Sprengwaffe, wird kein Gelände abgetragen (Schaden gibt es trotzdem). Beispiel des Nutzers: Knallerbse nein, Ananas ja. Umsetzung: neuer Wert in `WeaponDef` (z. B. `blastOnTank`), ausgewertet in `World.step`/`explodeAt`, wenn der Aufschlag ein Panzertreffer ist (`stepProjectile` muss das melden). Für die fünf vorhandenen Waffen festlegen und dem Nutzer zeigen; Vorschlag: Knallerbse, Dreierpack und Erbsenpistole graben nicht, der Hüpfer sprengt, die Beule baut wie bisher auf. Der Krater bei einem Aufschlag im Boden bleibt unverändert.
- Fertig, wenn beides umgesetzt, getestet und vom Nutzer gespielt ist.

### 2.1 Mehrere Panzer und Teams
- Bis 8 Panzer, beliebig auf Teams verteilt. Startplätze gleichmäßig über die Breite, Teams gemischt oder in Blöcken.
- Farben: du blau, dein Team hellblau, Gegner rot. Namen über den Panzern (Du, Bot 1, …).
- Zugsystem *einzeln* mit mehreren Panzern. Sieg, wenn nur noch ein Team steht (gibt es schon).
- Bot wählt sein Ziel unter allen Gegnern; Schaden am eigenen Team zählt in der Bewertung negativ.
- Statistik und Ergebnis für mehr als zwei Panzer: Platzierung nach Team, Tabelle je Panzer.
- Entschieden: Bei *einzeln* mit Teams wechseln sich die Teams ab (A1, B1, A2, B2, …), innerhalb eines Teams reihum; ist ein Team kleiner, kommen seine Panzer öfter dran.
- Fertig, wenn ein Match mit 4 Bots (alle gegen alle) und eines mit 2 gegen 2 bis zum Ende laufen und deterministisch sind.

### 2.2 Zugsystem „gleichzeitig“
- Alle Panzer eines Teams (bei alle gegen alle: alle) fahren und zielen zur selben Zeit. Jeder bestätigt für sich. Sind alle bestätigt oder ist die Zeit um, werden alle Schüsse zugleich abgefeuert und aufgelöst.
- Die Regel „kein Schuss, solange ein Geschoss fliegt“ gilt dann pro Zug, nicht pro Panzer.
- Fertig, wenn Teams gleichzeitig spielen (Standard bei Teams) und der Determinismus-Test auch dafür grün ist.

### 2.3 Game Creator, erste Fassung
- Neuer Knopf „Eigenes Match“ auf Home. Felder, die es schon gibt: Modus (alle gegen alle, Teams), Zugsystem, Zugzeit 20 bis 40 s, Runden, Leben (×1 bis ×4), Bots (Anzahl, Stufe, Team), Map (zufällig oder Seed), Wind an/aus und Höchststärke. Weitere Felder kommen mit ihren Schritten dazu.
- Einstellungen im Browser merken. „Spielen gegen Bot“ bleibt das schnelle 1-gegen-1 ohne Wind.
- Entschieden: Das Rundenlimit ist im Game Creator an- und abschaltbar, die Rundenzahl einstellbar. Ist es erreicht, gewinnt das Team mit den meisten Rest-Leben (plus Rüstung). Ohne Limit wird gespielt, bis nur noch ein Team steht.
- Fertig, wenn sich jede Kombination einstellen und spielen lässt.

### 2.4 Waffen, Paket 1: vorhandene Bausteine
- Alle Stufen der Familien, die mit den Bausteinen aus 1.8 auskommen: Knallerbse, Dreierpack, Hüpfer, Beule, Erbsenpistole, Rinnsal, Dauerfeuer, Adlerauge (Stufe I).
- Jede Stufe bekommt einen Test, der ihren Ablauf prüft.

### 2.5 Waffen, Paket 2: Aufteilen und Rollen
- Neue Bausteine: Aufteilen am Ende oder kurz vor dem Boden (auch mehrfach), Rollen am Boden, Rutschen, Funken am Einschlag.
- Familien: Ananas (ohne Ananasregen), Bruchpilot, Stachelbeere (ohne Kakteenhagel), Kullerkeks, Rückwärtsrolle, Bananenschale, Glühwürmchen, Hüpfburg.

### 2.6 Waffen, Paket 3: Graben, Untergrund, Leuchtsignal
- Neue Bausteine: Graben (mehrere Explosionen an einer Stelle), Explosionen im Boden, Flug durch den Boden mit umgekehrter Schwerkraft, Leuchtsignal (Angriff von oben oder unten), Anhalten über dem Gegner.
- Familien: Maulwurf, Erdloch, Wühlmaus, Luftpost, Amboss, dazu Ananasregen, Kakteenhagel, Maulwurfsauge, Spürnase.

### 2.7 Waffen, Paket 4: Sonderfälle
- Neue Bausteine: Flammen, die mehrmals brennen, waagerechte Wirkung, Explosionen im Kreis, Beben mit Ebnen, Schlange, Pendeln am Boden, Gestankwolke.
- Familien: Funke, Horizont, Gänseblümchen, Rüttelplatte, Blindschleiche, Reißverschluss, Schmied.
- Fertig, wenn alle 28 Familien mit 87 Stufen spielbar und getestet sind.

### 2.8 Einmal-Waffen und Waffen-Einstellungen
- Zu Beginn zieht jeder 12 Waffen, nach 6 Runden kommen 12 dazu. Jede gezogene Waffe feuert genau einmal.
- Einstellungen im Game Creator: Eigener Pool, Ganzer Pool, Alle Waffen (nur gegen Bots).
- Die Waffenleiste unten wird für 12 und mehr Waffen umgebaut (Raster mit Anzahl).
- Entschieden: Alle geplanten Waffen (28 Familien, alle 87 Stufen) sind der Grundbestand jedes Spielers. Progression bekommen später neue Waffen-Ideen, die der Nutzer noch ausarbeitet. Bis es die gibt, sind „Eigener Pool“ und „Ganzer Pool“ gleich; trotzdem beide Einstellungen anlegen.

### 2.9 Bumper
- Lila Striche und Kreise, zufällig platziert, unzerstörbar, Geschosse prallen ab. Im Game Creator an/aus.

### 2.10 x2- und x3-Felder
- Jede Runde 40 % Chance auf ein Feld in der Luft zwischen zwei Gegnern, es bleibt 1 bis 3 Runden. Verstärkt nur das Projektil, das hindurchfliegt; Teile erben den Bonus.

### 2.11 Kisten und Items
- Kisten komplett zufällig, 50/50 liegend oder am Fallschirm (treibt im Wind). Inhalt 2 bis 3 Dinge: Waffen jeder Stufe, Schild-Leiste oder Items.
- Items in der Leiste unten: Schild, Sprung, Reparatur, Radar.
- Entschieden: Sprung setzt den Panzer an eine Stelle im Zielkreis (ohne Schaden, verbraucht den Zug nicht). Reparatur gibt 50 % der maximalen Leben zurück. Radar zeigt beim nächsten Schuss die ganze Flugbahn als Vorschau, nur dieses eine Mal.

### 2.12 Juggernaut und Punkte-Modus
- Juggernaut nach dem Vorschlag im Design-Dokument.
- Entschieden: Im Punkte-Modus geht niemand kaputt. Jeder Treffer bringt so viele Punkte, wie er Schaden gemacht hätte; die Leben sinken nicht. Gespielt wird mit Rundenlimit, danach gewinnt, wer die meisten Punkte hat.

### 2.13 Portale
- Paarweise, fest oder zufällig. Ein Geschoss tritt mit gleicher Geschwindigkeit am anderen Portal aus.

### 2.14 Bots werden schlauer
- Bots fahren an bessere Stellen, rechnen Wind ein, zielen durch x2-Felder und holen Kisten. Persönlichkeiten: Scharfschütze, Baumeister, Raufbold.
- Das Planen wird teurer: in einen Web Worker verlegen oder auf mehrere Ticks verteilen.

### 2.15 Maps
- 8 bis 10 vorgefertigte Maps (z. B. Hügelland, Schlucht, Plateau, Doppelberg, Senke) als Generator-Parameter plus der Zufalls-Generator. Map-Code zum Teilen (Seed plus Parameter).

### 2.16 Abnahme mit dem Nutzer
- Link schicken, Feedback einholen, Werte justieren, Entscheidungen ins Design-Dokument.

Ursprüngliche Grobliste:

1. **Game Creator**, mit Feldern für:
   - Modus: Alle gegen alle, Teams, Juggernaut, Punkte.
   - Zugsystem: einzeln oder gleichzeitig.
   - Zugzeit, Runden.
   - Leben: Standard, ×2, ×3, ×4.
   - Bots: Anzahl, Stufe, Teams.
   - Map: fest, zufällig oder Seed.
   - Wind an/aus und Höchststärke.
   - Kisten, x2 und Bumper an/aus.
   - Waffen-Einstellung.
   - Tech-Tree an/aus.
2. Mehrere Panzer und Teams. Zugsystem *gleichzeitig*. Teambeschuss.
3. Alle 87 Waffenstufen als Daten. Wo nötig, neue Bausteine: Rollen, Graben, Leuchtsignal, Schlange, Pendeln, Amboss, Wolke, unterirdisch. Jede Waffe bekommt einen Test, der ihren Ablauf prüft.
4. Einmal-Waffen ziehen (12 zu Beginn, nach 6 Runden 12 dazu) und die drei Waffen-Einstellungen.
5. Bumper, x2- und x3-Felder, Kisten (liegend und am Fallschirm, 2 bis 3 Dinge) und Items (Schild, Sprung, Reparatur, Radar).
6. Juggernaut nach dem Vorschlag im Dokument. Punkte-Modus.
7. Portale (paarweise).
8. Bots fahren, nutzen Wind, x2 und Kisten. Bot-Persönlichkeiten.
9. 8 bis 10 vorgefertigte Maps plus Zufalls-Generator mit Seed.

## 5. Etappe 3: Multiplayer (Peer-to-Peer)

1. Verbindung per WebRTC über einen kostenlosen Vermittler (z. B. PeerJS-Cloud) mit Match-Code. Dazu ein STUN-Server.
2. Lobby mit denselben Optionen wie der Game Creator. Freie Plätze werden mit Bots gefüllt.
3. Lockstep: Nur Eingaben werden übertragen. Jeder rechnet und vergleicht nach jeder Runde die Prüfsumme. Bei einer Abweichung oder einer unmöglichen Eingabe wird das Match mit Hinweis beendet.
4. Spielversion beim Verbinden vergleichen und Unterschiede blockieren.
5. Verbindung weg: 30 s zum Wiederverbinden, danach verliert der Getrennte.
6. Schnell-Chat mit festen Sätzen.
7. Später: Lobby-Liste mit eigenem kleinen Vermittler, z. B. Cloudflare Workers im kostenlosen Tarif. Für strenge Netzwerke ein TURN-Relais.

## 6. Etappe 4: Karriere und Fortschritt

1. Speicherstand im Browser, mit Export und Import als Code, damit nichts verloren geht.
2. Panzer-XP, Waffen-XP, Münzen und Level-Kurve. XP-Multiplikatoren, auch beim Ausschließen von Stufen.
3. Forschung: Waffen mit Münzen kaufen, Stufen per Münzen oder Waffen-XP. Waffen-Tab mit Stufen-Ausschluss.
4. Tech-Tree mit Chassis, Ketten und Waffe nach der Tabelle im Dokument.
5. Garage: Farbe, Rumpf, Rohr, Spur.
6. Karriere-Weltkarte mit Gebieten und Boss-Panzern. Die erste Mission ist das Tutorial.
7. Trickshot-Bonus-XP.

## 7. Etappe 5: Feinschliff

Sound und Musik, Effekte, Map-Editor (nur Gelände, teilbar als Code), Touch-Steuerung, Mond- und Nacht-Maps, steigende Lava im Sudden Death, Ranglisten (erst mit Konten).

## 8. Danach

Spaßmodi wie Panzer-Fußball und Portal-Abpraller. Schwarze Löcher, Drohnen. Weitere Waffen, die über Level freigeschaltet werden, darunter Endgame-Waffen. Diese Liste liefert der Nutzer.

## 9. Fallstricke

- **Vitest-Wackler:** Lokal scheitern Testläufe manchmal schubweise mit `TypeError: Cannot read properties of undefined (reading 'config')` an `describe`, ein paar Minuten lang. Ursache unbekannt (nicht der Datei-Cache, nicht die Laufwerks-Schreibweise). Einfach erneut laufen lassen; in der CI trat es nie auf. Am 9.12. trat er in Git Bash dauerhaft auf, über PowerShell liefen dieselben Tests sofort grün: Tests dann über PowerShell starten.
- **node/npm in PowerShell:** Fehlen sie im PATH, vorne `$env:Path = "C:\Program Files\nodejs;" + $env:Path` setzen. Wird PowerShell aus einem anderen Skript heraus gestartet, ist `npx.ps1` gesperrt (Ausführungsrichtlinie): dann `npx.cmd` und `npm.cmd` aufrufen.
- **Prüfsumme kostet etwa 2 ms** (1,44 Mio. Masken-Bytes). Nicht in jedem Tick berechnen, auch nicht in Tests; der Determinismus-Test vergleicht jede Sekunde.
- **Determinismus** bricht leise. Dazu reicht ein `Math.random` oder eine Kommazahl in `sim/`. Der Test aus 1.10 läuft deshalb bei jedem Build mit.
- **Viele Projektile**, z. B. die Sintflut mit 48: Die Simulation muss das ohne Ruckeln schaffen. Treffer am Gelände über die Maske prüfen, nicht über Polygone.
- **Polygon-Gelände neu berechnen** ist teuer. Nur nach einer Geländeänderung neu zerlegen, nicht in jedem Frame.
- **Rechtliches**: Das Spiel ist ein eigenes Spiel im Genre. Keine Namen, Bilder, Texte oder Sounds aus anderen Spielen übernehmen. Das öffentliche Repo hat noch keine Lizenz. Den Nutzer vor der ersten echten Veröffentlichung danach fragen.
