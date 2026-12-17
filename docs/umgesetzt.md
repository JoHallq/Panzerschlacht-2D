# Panzerschlacht 2D: Wie die Schritte umgesetzt sind

Archiv zum Bauplan. Für jeden erledigten Schritt: Dateien, Konstanten, Messwerte, Nachträge und der ursprüngliche Auftrag.
Nicht ganz lesen: gezielt mit Grep nach der Schrittnummer (z. B. `### 1.6`) oder nach einem Dateinamen suchen.

## Etappe 1: Kern (erstes Spielbares), fertig und abgenommen am 9.12.

Ziel war: 1 gegen 1 gegen einen Bot, 5 Waffen, Wind, Fahren. Alles deterministisch, online spielbar über GitHub Pages.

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

## Etappe 2: Modi und Map

### 2.0 Nachbesserungen aus der Abnahme von Etappe 1 ✅ erledigt
- **Bot:** `AIM_SKILL` in `src/bot/bot.ts` ersetzt `AIM_ERROR`: je Stufe Winkelfehler, Kraftfehler und `honest` (Chance in Prozent, ernsthaft zu zielen). Sonst sucht `nearMiss` mit wachsendem Fehler (bis 30 Versuche) einen Schuss, der laut `evaluateShot` niemanden trifft und höchstens 300 px vom Gegner landet; findet sie keinen, zielt der Bot ernsthaft. `withAimError(world, tankId, plan, level, rng)` hat jetzt die Welt als Argument. Schwer und Unmöglich ziehen genau dieselben Zufallszahlen wie vorher.
- Werte: Leicht ±8°, Kraft ±8, ernsthaft 20 %. Mittel ±4°, Kraft ±2, ernsthaft 80 %. Schwer ±1,5°, Unmöglich 0.
- Messung mit `tests/bot-messung.test.ts` (übersprungen, zum Messen `.skip` entfernen; etwa 2 Minuten). Ohne Wind, erster Schuss auf 30 Maps / 6 Schüsse in Folge gegen einen Panzer in einer Grube auf 8 Maps in 1340, 870 und 520 px Abstand. Vorher: Leicht 37 / 42 %, Mittel 50 / 48 %, Schwer 60 / 72 %. Nachher: Leicht 7 / 7 %, Mittel 17 / 32 %, Schwer 60 / 75 %, Unmöglich 100 / 100 %.
- Tests in `tests/bot.test.ts`: Abstufung (Leicht höchstens 15 % über 96 Schüsse, Mittel dazwischen, Schwer mindestens 60 %), Leicht gegen einen Panzer in einer Grube (5 Züge auf 3 Maps).
- **Panzertreffer:** `stepProjectile` meldet beim Aufschlag `tank: true`, wenn er in einer Trefferfläche liegt. `WeaponDef.blastOnTank` (Standard false, nur der Hüpfer true). `World.step` setzt bei einem Panzertreffer einer Waffe ohne `blastOnTank` die Geländewirkung `destroy` auf `none`; Aufbauen bleibt. Kein neuer Zustand, `SAVE_VERSION` unverändert. Tests in `tests/weapons.test.ts` („Direkter Treffer am Panzer“).

Ursprünglicher Auftrag:
- Bot „Leicht“ ist viel zu gut: höchstens etwa jeder zehnte Schuss trifft, Fehler auch bei der Kraft, von Zug zu Zug nicht genauer. Mittel etwas schwächer. Messen und im Test festhalten.
- Trifft eine Waffe, die nicht in erster Linie eine Sprengwaffe ist, direkt einen Panzer, wird kein Gelände abgetragen (Knallerbse nein, Ananas ja). Der Krater bei einem Aufschlag im Boden bleibt.

### Umbau für parallele Arbeit (vor 2.4) ✅ erledigt
- Waffendaten je Paket in `src/sim/weapons/paket1.ts` bis `paket4.ts` (ohne id), Typen und `BASIS` in `weapons/typ.ts`. `WEAPONS` hängt die Pakete aneinander, die id ist die Stelle. Neue Felder `familie`, `stufe`, `bausteine`. Tests suchen Waffen über `waffeNamens(name)`.
- Verhaltensbausteine in `src/sim/bausteine/`: Schnittstelle und Regeln in `typ.ts` (Haken `abschuss`, `flug`, `boden`, `aufschlag`, `effekt`), Liste je Paket in `paket2.ts` bis `paket4.ts`. `flug` und `boden` ändern nur das Geschoss (der Bot rechnet damit voraus), alles mit Welt-Wirkung kommt in `aufschlag` oder `effekt`.
- `Projectile.st` (Bausteinzustand, ganze Zahlen) und `Projectile.boost` (Schadensfaktor fürs x2-Feld, Teile erben ihn). `World.effekte` mit `addEffekt`, `World.spawn` für neue Geschosse, beide rechnen ab dem nächsten Tick. Solange Effekte laufen, ist die Welt nicht ruhig.
- `World.hurt(t, schaden, ursache)` ist der einzige Weg, auf dem Panzer Schaden nehmen (Punkte-Modus, Statistik). `explode` bekommt dafür einen Rückruf.
- Zeichnen: `src/render/effekte/` mit Zeichnern je Effekt-art und eigenen Geschoss-Zeichnern je Baustein-art, Listen je Paket.
- Vorläufig `LEISTE` in `weapons/index.ts`: die Waffen in der Leiste unten und beim Bot, bis 2.8 die gezogenen Einmal-Waffen bringt.
- `SAVE_VERSION` 3 (Effekte und `st`). Test: `tests/bausteine.test.ts` mit einem Test-Baustein (`testBaustein`).

### 2.1 Mehrere Panzer und Teams ✅ erledigt
- `src/sim/setup.ts`: `startColumns(n)` (8 % bis 92 % der Breite, gleichmäßig), `aufstellung(teams, 'gemischt' | 'bloecke', seed)` mischt Teams und Plätze im Team mit eigenem Zufall aus dem Seed. `MAX_TANKS = 8`.
- `src/sim/turn.ts`: `Match.teams`, `Match.ffa` (jedes Team ein Panzer), `active` (wer planen darf), `turn` (Zugzähler), `lastOfTeam` (Reihum im Team), `isActive(id)`. `nextTurn` nimmt das nächste Team mit Lebenden und darin den nächsten nach dem letzten; neue Runde, wenn alle Lebenden in `hadTurn` sind. Rundenlimit (`roundLimit`, `finishByLife`) und Leben je Panzer (`TankSetup.hp`) gehören zu 2.3.
- `World.observer` (`WorldObserver`: `shot`, `damage(cause, target, loss)`), `explodeAt(blast, x, y, cause)` mit `{ shooter }` oder `{ wreck }`. Die Statistik (`src/app/statistik.ts`) hängt sich daran, rechnet Schaden dem Verursacher zu (Wrack: wer es zuletzt getroffen hat) und liefert `platzierung()` (Teams mit Überlebenden nach Rest-Leben, dann nach Reihenfolge des Ausscheidens). `beobachte()` gibt es nicht mehr.
- Bot: `chooseTarget` (waagerechter Abstand plus 3 × Leben plus Rüstung, kleinster Wert), `BotPlayer` nutzt `match.isActive` und `match.turn`, plant bei mehreren aktiven Bots um `THINK_STAGGER` = 6 Ticks je Platz versetzt.
- Oberfläche: Mensch ist immer Panzer 0 (`MENSCH` in `src/ui/spieler.ts`), Farben `self`/`team`/`enemy` nach `seiteVon`, Namen über den Panzern (`nameVon`, `zeichneName` in `src/render/hud.ts`), Zuganzeige `zugText` in `src/ui/matchAnsicht.ts`. Ergebnis: Spalte je Panzer nach Platzierung, Zeile „Platz“; wer aufgibt, landet hinten.
- Spielstand Version 2 (`SAVE_VERSION`), dazu kaputte Umlaute in `save.ts` repariert.
- Tests `tests/teams.test.ts`: Aufstellung, Reihenfolge einzeln und gleichzeitig, Zielwahl, vier Bot-Matches (4 alle gegen alle einzeln, 2 gegen 2 einzeln und gleichzeitig, 3 alle gegen alle gleichzeitig) bis zum Ende, reproduzierbar über die aufgenommenen Eingaben, Statistik passend. Dauert etwa 25 s.

### 2.2 Zugsystem „gleichzeitig“ ✅ erledigt
- `MatchOptions.turnMode` (`'einzeln'` Standard, `'gleichzeitig'`). `planTogether`: Eingaben nur von aktiven, nicht eingeloggten Panzern, ohne `confirm` an die Welt; `confirm` legt einen `LockedShot` an. Sind alle eingeloggt oder die Zeit um, feuert `fireLocked` in id-Reihenfolge mit `World.shoot(t, true)` (ohne die Sperre „es fliegt schon etwas“). Nicht Eingeloggte schießen nicht.
- Aktiv ist das ganze Team, im Alle-gegen-alle alle; dort ist jeder Zug eine Runde.
- Test: Speichern und Laden mitten im Zug mit einem eingeloggten Schuss ergibt dieselbe Prüfsumme.

### 2.3 Game Creator, erste Fassung ✅ erledigt
- `main.ts` aufgeteilt (Subagent): `src/ui/app.ts` (Bildschirme, Takt, Match-Art `schnell`/`eigen`), `src/ui/eingabe.ts`, `src/ui/matchAnsicht.ts`, `src/ui/spieler.ts` (Steuerer je Panzer). Neuer Bildschirm `creator`.
- `src/ui/einstellungen.ts`: `Einstellungen`, `bereinigen`, `teamsDerPanzer`, `problem` (kein Gegner-Team), `matchAus(e, seed)`, gemerkt unter `panzerschlacht.creator`. Standard: Teams, gleichzeitig, 30 s, Bot 1 in deinem Team und zwei Bots in Team B (2 gegen 2).
- Bildschirm (Subagent): `src/ui/creator.ts` (Klasse `Creator`: `knoepfe`, `klick`, `taste`, `zeichne`), `src/render/creator.ts` (Layout und Zeichnen), `src/i18n/creator.ts`. Knopf-ids `feld:-`/`feld:+`, `map:wuerfeln`, `bot:<i>:team|stufe:-|+`, `bot:<i>:weg`, `bot+`, `spielen`, `zurueck`. Tests `tests/creator.test.ts`, `tests/einstellungen.test.ts`.
- Home: Knopf „Eigenes Match“ (Taste E) neben „Spielen gegen Bot“.
- Rundenlimit in der Simulation: Nach der letzten Runde gewinnt das Team mit den meisten Rest-Leben plus Rüstung, bei Gleichstand unentschieden.
- `tools/screenshot.mjs` verträgt jetzt Ablaufdateien mit BOM (PowerShell schreibt eins).

Ursprünglicher Auftrag 2.1 bis 2.3:
#### 2.1 Mehrere Panzer und Teams
- Bis 8 Panzer, beliebig auf Teams verteilt. Startplätze gleichmäßig über die Breite, Teams gemischt oder in Blöcken.
- Farben: du blau, dein Team hellblau, Gegner rot. Namen über den Panzern (Du, Bot 1, …).
- Zugsystem *einzeln* mit mehreren Panzern. Sieg, wenn nur noch ein Team steht (gibt es schon).
- Bot wählt sein Ziel unter allen Gegnern; Schaden am eigenen Team zählt in der Bewertung negativ.
- Statistik und Ergebnis für mehr als zwei Panzer: Platzierung nach Team, Tabelle je Panzer.
- Entschieden: Bei *einzeln* mit Teams wechseln sich die Teams ab (A1, B1, A2, B2, …), innerhalb eines Teams reihum; ist ein Team kleiner, kommen seine Panzer öfter dran.
- Fertig, wenn ein Match mit 4 Bots (alle gegen alle) und eines mit 2 gegen 2 bis zum Ende laufen und deterministisch sind.

#### 2.2 Zugsystem „gleichzeitig“
- Alle Panzer eines Teams (bei alle gegen alle: alle) fahren und zielen zur selben Zeit. Jeder bestätigt für sich. Sind alle bestätigt oder ist die Zeit um, werden alle Schüsse zugleich abgefeuert und aufgelöst.
- Die Regel „kein Schuss, solange ein Geschoss fliegt“ gilt dann pro Zug, nicht pro Panzer.
- Fertig, wenn Teams gleichzeitig spielen (Standard bei Teams) und der Determinismus-Test auch dafür grün ist.

#### 2.3 Game Creator, erste Fassung
- Neuer Knopf „Eigenes Match“ auf Home. Felder, die es schon gibt: Modus (alle gegen alle, Teams), Zugsystem, Zugzeit 20 bis 40 s, Runden, Leben (×1 bis ×4), Bots (Anzahl, Stufe, Team), Map (zufällig oder Seed), Wind an/aus und Höchststärke. Weitere Felder kommen mit ihren Schritten dazu.
- Einstellungen im Browser merken. „Spielen gegen Bot“ bleibt das schnelle 1-gegen-1 ohne Wind.
- **`src/main.ts` aufteilen** (hat nach 1.11 knapp 580 Zeilen, der Game Creator käme dazu). Vorschlag: `src/ui/app.ts` (Bildschirm-Zustand, Takt, Wechsel zwischen Bildschirmen), `src/ui/eingabe.ts` (Maus und Tastatur, je Bildschirm), `src/ui/matchAnsicht.ts` (Szene, Zielanzeige, HUD, Leiste zeichnen), `src/ui/spieler.ts` (Zielwerte, Waffenwahl, Bot-Eingaben je Panzer), `src/ui/creator.ts` (Game Creator). `main.ts` startet nur noch. Erst aufteilen und prüfen, dass alles gleich aussieht (Ablauf `tools/ablauf-ui.json`), dann den Game Creator bauen.
- Entschieden: Das Rundenlimit ist im Game Creator an- und abschaltbar, die Rundenzahl einstellbar. Ist es erreicht, gewinnt das Team mit den meisten Rest-Leben (plus Rüstung). Ohne Limit wird gespielt, bis nur noch ein Team steht.
- Fertig, wenn sich jede Kombination einstellen und spielen lässt.


## Welle 1 (10.12.): 2.4, 2.5, 2.7, 2.12, 2.15 ✅ erledigt

Parallel gebaut von drei Subagents (Sonnet) in eigenen Worktrees, danach zusammengeführt. Die festgelegten Werte stehen im Design-Dokument (Abschnitt Waffen „Festgelegt in 2.4/2.5/2.7“, Juggernaut „Umgesetzt in 2.12“, Spielregeln „Maps (2.15)“). `SAVE_VERSION` 4.

### 2.4 und 2.5 Waffen, Pakete 1 und 2
- Daten: `src/sim/weapons/paket1.ts`, `paket2.ts`. Bausteine in `src/sim/bausteine/`: `aufteilen` (wann aufschlag/boden, teile, schalen, stufen, behalten, verteilung …), `rollen` (tempo, weg, rueckwaerts, Schneeball über schadenStart/radiusStart), `rutschen` (nur Teile mit st `rutschen.schale`), `funken` (Effekt mit welt.rng), `springen` (Hüpfburg). Gemeinsame Bodenbewegung in `bodenlauf.ts`, Hilfen in `hilfe.ts`. Zeichner `render/effekte/funken.ts`.
- Tests: `tests/paket1.test.ts`, `paket2.test.ts`, `paket2-bausteine.test.ts`, Hilfe `tests/waffen-hilfe.ts`.
- Der Bot rechnet Rollen und Rutschen über die Haken mit, Aufteilen und Funken (Haken aufschlag) nicht.
- `tests/teams.test.ts`: Die Platzierung wird nur bei einem Sieger gegen den Sieger geprüft (verschobene Waffen-ids ändern den Bot-Zufall, ein Lauf endete unentschieden).

### 2.7 Waffen, Paket 4
- Daten: `src/sim/weapons/paket4.ts`. Bausteine: `flammen`, `waagerecht` (kette/strahl), `kreis` (mehrfach eintragbar), `beben` (`ebneEin` schreibt direkt in die Maske), `schlange`, `pendeln`, `gestankwolke`, `ambossfall` (Effekt mit eigener Fallrechnung), `maennchen` (nur Zeichner). Hilfen in `p4hilfe.ts`. Zeichner in `src/render/effekte/`.
- Rüttelplatte: `terrain: none`, Radius 0, die Wirkung steckt im Baustein. Familie des Schmieds heißt „Schmied“ (erste Stufe Garle).
- Tests: `tests/paket4.test.ts`, `paket4-determinismus.test.ts`, Hilfe `tests/paket4-hilfe.ts`.

### 2.12 Juggernaut und Punkte-Modus
- Logik in `src/sim/modus.ts` (`MatchOptions.modus`: normal, punkte, juggernaut). `World.hurt` verzweigt nach Spielart, `World.modus` (in Prüfsumme und Spielstand), `World.feinde(a, b)` statt Team-Vergleich (Bot, Statistik). Im Match: `jaegerZuege`, `lastJaeger`, `waffenFaktor(id)` für 2.8.
- Konstanten: `JAEGER_ZUEGE` 2, `JUGGERNAUT_PUNKTE_FAKTOR` 2, `JUGGERNAUT_WAFFEN_FAKTOR` 2, `STANDARD_PUNKTE_RUNDEN` 10.
- Anzeige: `src/render/punkte.ts` (Punktetafel), Zeile „Punkte“ im Ergebnis.
- Tests: `tests/modus.test.ts`, Determinismus-Test mit Punkte- und Juggernaut-Lauf.

### 2.15 Maps
- `src/sim/maps.ts` (MAPS, Map-Code `FORM-BASIS-HOEHE-WELLE-STAERKE-SEED`, `mapVon`), `src/sim/mapform.ts` (Formen frei, berg, doppelberg, senke, schlucht, plateau), `Terrain.generate` mit `MapParams`; `STANDARD_MAP` erzeugt das alte Gelände. `sichereStartspalten` läuft in `World.create` nur mit Map.
- Game Creator: Zeilen SPIELART, MAP, SEED, MAP-CODE (Tippen, Strg+V). Alte Einstellung `mapZufall` wird übersetzt.
- Tests: `tests/maps.test.ts`, Erweiterungen in `creator.test.ts`, `einstellungen.test.ts`.

### Ursprünglicher Auftrag

#### Auftrag 2.4 Waffen, Paket 1: vorhandene Bausteine
- Alle Stufen der Familien, die mit den Bausteinen aus 1.8 auskommen: Knallerbse, Dreierpack, Hüpfer, Beule, Erbsenpistole, Rinnsal, Dauerfeuer, Adlerauge (Stufe I).
- Jede Stufe bekommt einen Test, der ihren Ablauf prüft.

#### Auftrag 2.5 Waffen, Paket 2: Aufteilen und Rollen
- Neue Bausteine: Aufteilen am Ende oder kurz vor dem Boden (auch mehrfach), Rollen am Boden, Rutschen, Funken am Einschlag.
- Familien: Ananas (ohne Ananasregen), Bruchpilot, Stachelbeere (ohne Kakteenhagel), Kullerkeks, Rückwärtsrolle, Bananenschale, Glühwürmchen, Hüpfburg.

#### Auftrag 2.7 Waffen, Paket 4: Sonderfälle
- Neue Bausteine: Flammen, die mehrmals brennen, waagerechte Wirkung, Explosionen im Kreis, Beben mit Ebnen, Schlange, Pendeln am Boden, Gestankwolke.
- Familien: Funke, Horizont, Gänseblümchen, Rüttelplatte, Blindschleiche, Reißverschluss, Schmied.
- Fertig, wenn alle 28 Familien mit 87 Stufen spielbar und getestet sind.

#### Auftrag 2.12 Juggernaut und Punkte-Modus
- Juggernaut nach dem Vorschlag im Design-Dokument.
- Entschieden: Im Punkte-Modus geht niemand kaputt. Jeder Treffer bringt so viele Punkte, wie er Schaden gemacht hätte; die Leben sinken nicht. Gespielt wird mit Rundenlimit, danach gewinnt, wer die meisten Punkte hat.

#### Auftrag 2.15 Maps
- 8 bis 10 vorgefertigte Maps (z. B. Hügelland, Schlucht, Plateau, Doppelberg, Senke) als Generator-Parameter plus der Zufalls-Generator. Map-Code zum Teilen (Seed plus Parameter).

## Welle 2 (10.12.): 2.6, 2.8, Items aus 2.11, 2.9, 2.10, 2.13 ✅ erledigt

Wieder drei Subagents (Sonnet) parallel. Werte und Entscheidungen im Design-Dokument (Waffen „Festgelegt in 2.6“, „Umgesetzt in 2.8“; Spielregeln „Umgesetzt in 2.9, 2.10 und 2.13“, „Umgesetzt in 2.11“). `SAVE_VERSION` 5. Konflikte beim Zusammenführen nur in Creator, Einstellungen, MatchOptions, `nextTurn` und Determinismus-Test (beide Seiten behalten).

### 2.6 Waffen, Paket 3
- `src/sim/weapons/paket3.ts` (auch Ananasregen, Kakteenhagel, Maulwurfsauge, Spürnase). Bausteine: `graben`, `untergrund` (reihe/zufall), `wuehlen` (umgekehrte Schwerkraft im Boden), `anhalten` (oben/unten über dem Gegner), `leuchtsignal` (angriff oben/unten, Bomben als Geschosse derselben Waffe mit st `leuchtsignal.bombe`), `spuernase`, `durchschuss`. Zeichner in `render/effekte/`.
- Amboss und Bodenstoß halten über Panzern anderer Teams; der Flug-Haken kennt `welt.feinde` nicht, im Juggernaut also nach Teams.
- Tests: `tests/paket3*.test.ts`, Hilfe `tests/paket3-hilfe.ts`; Test auf 87 Waffen und lückenlose Stufen.

### 2.8 Einmal-Waffen und 2.11 Items
- `src/sim/vorrat.ts` (Ziehen, Nachschub, `gibWaffe`, `gibItem`, `hatWaffe`, `verbrauche`), `src/sim/items.ts` (`nutzeItem`, `flugvorschau` fürs Radar), `src/sim/schild.ts` (`schildPrallAb`). Tank-Felder `waffen`, `unbegrenzt`, `items`, `schild`, `radar`. `Input` hat `item`, `itemX`, `itemY`. `MatchOptions.waffen` (eigen, ganz, alle) und `items`; ohne `waffen` darf jeder alles (Tests).
- Leiste: `src/render/waffenRaster.ts`, `src/render/items.ts`, `src/ui/leiste.ts`; `panelLayout(breite, anzahlItems)`, `panelTreffer(l, raster, x, y)`. `LEISTE` und `waffenSeite.ts` sind weg.
- Bot: `botWaffen` (je Familie die höchste Stufe, höchstens 8). Zeitgrenze in `tests/bot.test.ts` 800 ms (bester von 3 Läufen).
- Tests: `tests/vorrat.test.ts`, `items.test.ts`, `leiste.test.ts`.

### 2.9, 2.10, 2.13 Map-Objekte
- `src/sim/objekte.ts` (Zustand `World.objekte`, `objekteSchritt` pro Pixel-Schritt im Flug, `objekteNeueRunde`), `src/sim/objektePlatz.ts` (Platzierung), `src/render/objekte.ts`. `stepProjectile` hat den optionalen Parameter `objekte`, der Bot gibt ihn mit. Felder setzen `boost = max(boost, faktor)`. Portale merken sich `portal.drin` in `p.st`.
- `World.isQuiet` ignoriert `vy` zerstörter Panzer (vorher hing das Auflösen, wenn ein Panzer im Fallen starb).
- Für 2.14: `evaluateShot` im Bot rechnet `boost` noch nicht ein.
- Tests: `tests/objekte.test.ts`, Determinismus-Lauf mit allen Objekten.

### Ursprünglicher Auftrag

#### Auftrag 2.6 Waffen, Paket 3: Graben, Untergrund, Leuchtsignal
- Neue Bausteine: Graben (mehrere Explosionen an einer Stelle), Explosionen im Boden, Flug durch den Boden mit umgekehrter Schwerkraft, Leuchtsignal (Angriff von oben oder unten), Anhalten über dem Gegner.
- Familien: Maulwurf, Erdloch, Wühlmaus, Luftpost, Amboss, dazu Ananasregen, Kakteenhagel, Maulwurfsauge, Spürnase.
- Fertig, wenn alle 28 Familien mit 87 Stufen spielbar und getestet sind.

#### Auftrag 2.8 Einmal-Waffen und Waffen-Einstellungen
- Zu Beginn zieht jeder 12 Waffen, nach 6 Runden kommen 12 dazu. Jede gezogene Waffe feuert genau einmal.
- Einstellungen im Game Creator: Eigener Pool, Ganzer Pool, Alle Waffen (nur gegen Bots).
- Die Waffenleiste unten wird für 12 und mehr Waffen umgebaut (Raster mit Anzahl).
- Entschieden: Alle geplanten Waffen (28 Familien, alle 87 Stufen) sind der Grundbestand jedes Spielers. Progression bekommen später neue Waffen-Ideen, die der Nutzer noch ausarbeitet. Bis es die gibt, sind „Eigener Pool“ und „Ganzer Pool“ gleich; trotzdem beide Einstellungen anlegen.

#### Auftrag 2.9 Bumper
- Lila Striche und Kreise, zufällig platziert, unzerstörbar, Geschosse prallen ab. Im Game Creator an/aus.

#### Auftrag 2.10 x2- und x3-Felder
- Jede Runde 40 % Chance auf ein Feld in der Luft zwischen zwei Gegnern, es bleibt 1 bis 3 Runden. Verstärkt nur das Projektil, das hindurchfliegt; Teile erben den Bonus.

#### Auftrag 2.13 Portale
- Paarweise, fest oder zufällig. Ein Geschoss tritt mit gleicher Geschwindigkeit am anderen Portal aus.

## Nachbesserungen nach Welle 2 (10.12.) ✅ erledigt

Wünsche des Nutzers nach dem Ansehen von Welle 1 und 2. Regeln im Design-Dokument (Map-Objekte „geändert am 10.12.“, „Leiste unten“, „Training (10.12.)“). `SAVE_VERSION` 6.

### Map-Objekte: jedes hält eine Runde
- `src/sim/objektePlatz.ts`: nur noch `objekteNeueRunde` (auch beim Matchbeginn aus `World.create`), räumt alles weg und würfelt neu. Konstanten `BUMPER_WUERFE` 3, `BUMPER_CHANCE` 50, `KREIS_PROZENT` 50, `STRICH_LAENGE` 40–80, `KREIS_RADIUS` 44–60 (Kreis immer größer als der längste Strich), `PORTAL_CHANCE` 33 (ein Paar), `FELD_CHANCE` 33 (ein Feld).
- `Feld.bleibt` und `PortalArt` sind weg; `ObjekteOptionen.portale` ist ein boolean. Alte Einstellungen „fest“/„zufall“ werden in `bereinigen` zu `true`.
- Die Bumper-Regel „Linie 50 %, Kreis 50 %, höchstens 3“ ist als 3 Würfe zu je 50 % mit halb Strich, halb Kreis umgesetzt (im Schnitt 1,5 pro Runde). Soll es anders sein, nur die Konstanten ändern.

### Spielart Training (gegen Dummys)
- `SpielModus` `'training'` in `src/sim/modus.ts`. `Match`: Waffen immer `'alle'`, Zugsystem einzeln, kein Rundenlimit, jeder für sich; nur `TRAINING_SPIELER` (0) ist dran, jeder Zug ist eine neue Runde. `World.hurt` behandelt Training wie den Punkte-Modus (keine Leben weg, Schaden zählt als Punkte).
- Game Creator: feste Zeilen ohne Pfeile, Bots heißen DUMMY und haben keine Stufe, Hinweiszeile `info` (keine XP und Münzen). Im Match Tafel „SCHADEN“ nur mit dir, Ergebnis „TRAINING BEENDET“.
- Typen des Zugablaufs (`MatchOptions`, `MatchState`, `LockedShot`, `Phase`, `TurnMode`) liegen jetzt in `src/sim/matchTypen.ts`, `turn.ts` exportiert sie weiter.
- Tests: `tests/training.test.ts` (auch Determinismus mit Speichern und Laden).

### Schadenszahlen
- `src/app/schadenZahlen.ts`: `SchadenZahlen` legt für jeden Treffer eine eigene Zahl an (sichtbar `ZAHL_DAUER` 90 Ticks). Kurz hintereinander (`ZAHL_BELEGT` 24 Ticks) bekommt jede Zahl eine freie von `ZAHL_REIHEN` 4 Reihen, je 15 px höher. `beobachte(match, statistik)` hängt Statistik und Zahlen zugleich an `World.observer`. Zeichnen: `zeichneSchadenszahl` in `src/render/hud.ts`, aufgerufen in `MatchAnsicht.szene`.

### Leiste: Treibstoff unten, WAFFE und ITEMS klappen auf
- `src/render/panel.ts`: Balken Leben, Rüstung, Treibstoff links; Knöpfe `waffenKnopf`, `itemsKnopf` (230 × 62 wie FEUER). `waffenBereich` und `items` liegen über der Leiste. `panelTreffer(l, raster, offen, x, y)` trifft Raster und Items nur aufgeklappt; `imAufgeklappten` für Klicks daneben.
- Zustand `Spieler.leisteOffen` (`'waffen' | 'items' | null`). Zu klappen: Wahl, Klick daneben, Esc, Schuss. Die alte Treibstoffanzeige oben links (`zeichneTreibstoff`) ist weg.

## Welle 3 (10.12.)

### Lange Dateien aufgeteilt
- `sim/matchRegeln.ts` (Regeln aus den Optionen, `naechstesTeam`) und `sim/gleichzeitig.ts` aus `turn.ts`; `sim/treffer.ts` (Trefferfläche, Wand, Normale, Explosion) aus `projectile.ts`; `sim/worldTypen.ts` aus `world.ts`; `render/creatorLayout.ts` und `render/panelLayout.ts`. Die alten Dateien exportieren weiter.

### 2.11 Kisten
- `src/sim/kisten.ts`: Typen `Kiste`/`KistenInhalt`, `kistenNeueRunde` (aus `objekteNeueRunde`, `KISTE_CHANCE` 40, `KISTEN_MAX` 3, Inhalt beim Erscheinen gewürfelt), `kistenSchritt` (am Ende von `World.step`: Fallschirm sinkt `SCHIRM_SINKEN`, Drift `SCHIRM_DRIFT` je Wind, Aufsetzen, Nachfallen, Hochschieben, Abholen durch Fahren), `kistenExplosion` (aus `World.explodeAt`, nur mit `cause.shooter`), `inKiste` (Flug-Kollision in `stepProjectile`, Ergebnis `hit` ohne Panzer).
- Kisten liegen in `objekte.kisten` (Option `objekte.optionen.kisten`), damit Speichern, Prüfsumme und Bot-Vorausrechnung sie kennen. `SAVE_VERSION` 7.
- Anzeige: `render/kisten.ts`; Inhalt als Text über `WorldObserver.kiste` und `SchadenZahlen.kiste` (`kistenText`).
- Game Creator: Zeile KISTEN links unter ITEMS (`Einstellungen.kisten`, Standard an).
- Tests: `tests/kisten.test.ts`; der Determinismus-Test „Map-Objekte“ spielt mit Kisten (Map-Code `SCH-50-60-100-35-48215`, dort kommen Bumper, Portale und Kisten vor).
- Schadenszahlen: jeder Treffer einzeln, bis zu 4 Reihen (`ZAHL_REIHEN`, `ZAHL_BELEGT`), auf Wunsch des Nutzers am 10.12.

### 2.14 Bots werden schlauer
- `src/bot/` aufgeteilt: `bewertung.ts` (`evaluateShot` mit `Sicht` für x2 und Kisten, `KISTE_WERT` 25, `landePunkt`, Zielwahl, `botWaffen`), `plan.ts` (`planSchritte` als Generator, ein yield pro Probeschuss; `planShot` rechnet alles; Baumeister-Deckung `DECKUNG_ABSTAND` 70), `platz.ts` (`platzSchritte`, `probefahrt` auf einer Panzerkopie, `PLATZ_SCHWELLE` 8000), `persoenlichkeit.ts`, `bot.ts` (`BotPlayer` mit Phasen denken → platz → fahren → planen → zielen, `VERHALTEN` je Stufe, `itemWahl`, `SCHRITTE_PRO_TICK` 12, bei knapper Zugzeit rechnet er den Rest auf einmal).
- Gemessen vorher: `planShot` etwa 400 ms am Stück. Jetzt höchstens ein Bruchteil pro Tick (Test in `tests/botverhalten.test.ts`: unter 120 ms im langsamsten Tick, meist wenige ms).
- Bots setzen den Sprung und das Radar nicht ein.

## Etappe 3, Welle 1 (10.12.)

Vorbereitet vom Hauptagenten: `src/net/protokoll.ts` (Nachrichten, `NETZ_VERSION`), `src/net/transport.ts` (`Transport`, `LoopbackHub`), Paket `peerjs`.

### A Verbindung (3.1, 3.4)
- `src/net/peer.ts`: `hosten(name)`, `beitreten(code, name)`, `neuerCode()`, `NetzFehler { grund }`; Teile in `peer-host.ts`, `peer-gast.ts`, `peer-gemeinsam.ts`. Host-Peer-id `panzerschlacht-2d-<code>`, bis 5 neue Codes bei Kollision, STUN von Google.
- Draht: `{t:'n', von?, an?, n}` und `{t:'peers', liste}`. Der Host setzt `von` selbst, reicht weiter (erst weiterreichen, dann selbst verwenden: braucht der Lockstep) und schickt Peer-Listen.
- Handschlag: beide `hallo` mit `NETZ_VERSION`, sonst `abgelehnt` + `NetzFehler`. Zeitüberschreitung/unbekannter Code → `'host-weg'`. Gast verbindet sich 30 s lang selbst wieder (gleiche Peer-id).
- Tests: `tests/netz-peer.test.ts` mit PeerJS-Fake `tests/netz-fake.ts`; dieselben Verhaltenstests laufen gegen `LoopbackHub`.

### B Lockstep (3.3, 3.5 Simulation)
- `src/net/lockstep.ts` (`Lockstep`: `eingabe`, `aufgeben`, `takt`, `wartetAuf`, `zustand`, `grund`), `lockstepPruefen.ts`. `VERZOEGERUNG` 6, höchstens 4 Schritte pro `takt()`, Rückstand bis 30 Ticks, Eingaben höchstens 14 Ticks voraus.
- Prüfsumme nach jeder Runde und am Ende (n-te gegen n-te), sonst Abbruch `'pruefsumme'`; unmögliche Eingaben → `'eingabe'`; doppelte gleiche Eingaben werden ignoriert.
- Getrennt: nur der Host zählt 1800 `takt()`; Aufgabe an Tick A = letzter empfangener Tick + 1, Eingaben ab A verworfen; Gast ohne Host → `'host-weg'`.
- Simulation: `Input.aufgeben` (`src/sim/aufgeben.ts`, in `Match.step` zuerst): hp und Rüstung 0, ohne `hurt` und Punkte; beendet den Zug, wenn der einzige Aktive oder der Juggernaut aufgibt. Kein neuer Zustand.
- Tests: `tests/netz-lockstep.test.ts` (Stern nachgebaut, zufällige Verzögerung), `tests/aufgeben.test.ts`.

### C Lobby und Oberfläche (3.2, 3.6)
- `src/net/lobby.ts`: `LobbyHost`/`LobbyGast`, `baueMatch(start, peer)` (gleiches Match auf allen Browsern, Steuerer lokal/fern/bot), ohne Training und „Alle Waffen“. `src/net/code.ts`, `src/net/fabrik.ts` (`NetzFabrik`, `keineVerbindung`, `loopbackFabrik`), `src/net/chat.ts` (`ChatKanal`).
- Mehrere Menschen: `Spieler.lokal` (offline 0), Steuerer `fern`; Seite und Namen richten sich nach dem lokalen Panzer und den Lobby-Namen.
- Bildschirme: Home-Knopf ONLINE (Taste O), Online-Menü mit Code-Eingabe, Lobby (Einstellungen über `einstellungsZeilen(e, lesen)`). `?netz=loopback` zeigt die Online-Bildschirme mit Test-Gast ANNA; `tools/screenshot.mjs` kann `{ "adresse": "?netz=loopback" }`.
- Schnell-Chat: 8 Sätze in `src/i18n/online.ts`, Taste T, 1–8, Blase 3 s; offline aus.

## Etappe 3, Welle 2 (10.12.)

Zwei Sonnet-Agents parallel (A Zusammenbau, B Lobby-Fehler und Härtetest), zusammengeführt vom Hauptagenten.

### A Zusammenbau
- `src/ui/onlineMatch.ts` (`OnlineSpiel`): baut Match, Spieler, Statistik und Chat aus den Startdaten, gibt die lokale Eingabe je Tick per `lockstep.eingabe` ab (App ruft es 60-mal pro Sekunde). Nach `beendet` rechnet `match.step([])` aus, dann Ergebnis. `wiedereinstiegErlaubt(peer, name)`, `onlineMatchLaeuft()`.
- `src/ui/onlineAblauf.ts`: Menü, Fabrik, Lobby, Start. Beim Start setzt der Host `transport.annahme` auf Wiederkehrer dieses Matches (sonst „läuft“).
- `src/net/peerFabrik.ts`: echte Fabrik, PeerJS wird dynamisch geladen, `uebersetzeFehler`. Standard in `main.ts`; `?netz=loopback` nutzt `src/ui/loopbackTest.ts` (Test-Gast ANNA spielt per eigenem Lockstep mit).
- Lockstep aufgeteilt: `lockstep.ts` (Takt), `lockstepBasis.ts`, `lockstepTrennung.ts`, `lockstepStand.ts`, `lockstepSumme.ts`, `lockstepTypen.ts`. Konstruktor `new Lockstep(match, transport, menschen, bots, { botIds, hostGnade })`: mit `botIds` rechnet nur der Host Bots, ihre Eingaben gehen als seine übers Netz. `match` kann nach Wiedereinstieg ein neues Objekt sein (`beiMatchErsetzt`).
- Wiedereinstieg: Host hält Spielstand vom Rundenanfang (`saveMatch`) plus Eingabe-Log, schickt `stand` bei hallo eines bekannten Peers oder nach ≥ 2 s Trennung; der Gast lädt und rechnet nach (120 Ticks pro Takt). Gäste warten bis 30 s auf einen weggefallenen Host (`hostGnade`).
- Prüfsummen je Runde (Rundenanfang und Matchende getrennt), nicht nach Reihenfolge.
- Wartender Lockstep schickt alle 30 Takte seine Eingaben erneut, ab dem frühesten Tick, an dem ein anderer (nicht getrennter) Teilnehmer noch stehen kann (letzte Eingabe − VERZOEGERUNG). Nötig für Gäste, die nach dem Host starten (vom Hauptagenten nach Bs Dauertest ergänzt).
- Hinweise in `src/render/hinweis.ts`, Texte `MATCH_TEXTE`: „WARTE AUF …“ (ab 0,5 s, mit Sekunden bis zur Aufgabe), „VERBINDUNG ZUM HOST WEG“, „SPIELSTAND WIRD NACHGEHOLT“, Bildschirm `'abbruch'` mit Grund und Knopf ins Menü.
- Online-Menü im Match: Weiter und Aufgeben (`lockstep.aufgeben`), keine Pause, keine Auto-Pause bei blur.
- Aufgeteilt: `app.ts` 269, `eingabe.ts` 229 (+ `eingabeTasten.ts`, `eingabeMaus.ts`), `matchAnsicht.ts` 244 (+ `ergebnisAnsicht.ts`, `layouts.ts`). `spieler.ts` 309.
- Tests: `tests/netz-wiedereinstieg.test.ts`, `tests/netz-fabrik.test.ts`.

### B Lobby-Fehler und Härtetest
- Lobby aufgeteilt: `lobbyGemeinsam.ts`, `lobbyHost.ts`, `lobbyGast.ts`, `lobbyMatch.ts` (`lobby.ts` re-exportiert). Namen in `src/net/name.ts` (`bereinigeName`, `gespeicherterName`, localStorage `panzerschlacht-2d.name`).
- Ein Handschlag: Der Transport macht hallo (Version, Name); `LobbyGast` schickt keins, `LobbyHost` liest den Namen aus dem weitergereichten hallo. `src/net/loopbackHandschlag.ts` bildet das für Loopback nach (`loopbackHost`, `loopbackGast` mit `.handschlag`); `loopbackFabrik.beitreten` braucht `takt()`.
- Annahme-Rückruf: `Transport.annahme?: Annahme | null` (`(peer, hallo) => AbbruchGrund | null`), beim Host im Handschlag nach der Versionsprüfung gefragt, auch für Wiederkehrer; wer zuletzt setzt, gilt. `LobbyHost` setzt ihn (voll, läuft).
- Ein Code-Erzeuger: `zufallsCode` in `code.ts` (crypto), `peer-gemeinsam.ts` re-exportiert ihn als `neuerCode`.
- Namensfeld im Online-Menü (Stufen `wahl`/`name`, Bildschirm-Tastatur, bis 12 Zeichen), `menue.meinName()` geht an `hosten`/`beitreten`.
- `tests/netz-dauertest.test.ts`: Lobby, Start und Lockstep mit zufälliger Verzögerung für Host und 2 Gäste, mit und ohne Startschranke, dauerhafter Ausfall eines Gastes (Aufgabe nach 30 s bei allen gleich). Hilfsfunktion `baueLockstep`.
- `tools/zweiBrowser.mjs`: zwei Edge-Kontexte über echtes PeerJS (braucht Internet), Test-Hook `__panzerLobby` bei `?testhook`. Lauf am 10.12.: Code gefunden, Lobby gleich, beide im Match mit gleicher Karte und Uhr.

### Nach dem ersten Gerätetest (10.12.)
- Firefox auf PC und Tablet im selben WLAN: Verbindung blieb bei ICE „checking“ (Firefox verbirgt die LAN-Adresse per mDNS, der Router leitet die öffentliche Adresse nicht zurück). Lösung: TURN-Relais, `src/net/turn.ts` (`TURN` aus den Build-Secrets TURN_URL, TURN_USER, TURN_PASS, gedacht für ExpressTURN mit festen Zugangsdaten; `turnUrls` ergänzt „turn:“ und die TCP-Variante; ohne Eintrag nur STUN). Metered schied aus, weil die Anmeldung mit Proton Mail nicht ging. Drei STUN-Server.
- Fehler beim Beitreten genau benannt (`uebersetzeFehler` in peerFabrik.ts nach `NetzFehler.typ`): nicht gefunden, keine Direktverbindung (mit ICE-Zustand), Host hat beendet, kein Vermittler (mit PeerJS-Fehlertyp).
- Weniger Daten: Nachricht `eingaben` (`src/net/lockstepDraht.ts`) statt `eingabe` je Tick: Eingaben als Zahlenliste, Läufe gleicher Eingaben, gesammelt alle `SENDE_ALLE` = 4 Ticks, beim Warten sofort. `VERZOEGERUNG` 10, `VERLAUF` 30, `PROTOKOLL` 2. Gemessen im Dauertest: Gast 46 → 16 Nachrichten/s und 2,8 → 0,7 KB/s, Host 92 → 15 Nachrichten/s und 5,6 → 0,9 KB/s.

### Nach dem zweiten Gerätetest (11.12.)
- Online-Ruckeln beim Host: (1) Wer den anderen voraus ist und auf Eingaben wartet, holt danach nicht mehr mehrere Ticks auf einmal nach (`schuld` wird beim Warten auf 1 begrenzt, lockstep.ts). (2) Schuss und Item gehen beim Warten nicht mehr verloren (`eingabe()` behält ein noch nicht verschicktes confirm/item). (3) Bots rechnen online beim Host mit Zeitbudget statt fester Schrittzahl: `BOT_BUDGET_MS` = 3 für alle Bots zusammen (`BotPlayer.input(match, frist)`, `Spieler.botEingaben(…, frist)`), knapp 8 ms, erst bei Zugzeit ≤ AIM_TICKS alles auf einmal. Gemessen: Spitzen 54 → 12 bis 18 ms. Offline bleibt SCHRITTE_PRO_TICK (reproduzierbar).
- Leistung bei vielen Geschossen: Die Simulation ist billig (höchstens 3 ms pro Tick, 48 Geschosse im Mittel 0,1 ms). Teuer war das Zeichnen: Geschosse jetzt als vorgezeichnetes Bild (`geschossBild`, shot.ts), Explosionsring ohne shadowBlur, höchstens `LEUCHTEN_PRO_BILD` = 40 echte Leucht-Aufrufe pro Bild (neon.ts, `neuesBild()` in main.ts), Gelände höchstens alle `NEU_ABSTAND_MS` = 80 ms neu gezeichnet und die Bildfläche nur bei neuer Größe neu angelegt (terrainLayer.ts).
- Schussbahn: nur die eigene, grau (`SPUR_FARBE`) ohne Leuchten.
- Schwerkraft 203 → 254 (Bögen 20 % kleiner, Tempo gleich). PROTOKOLL 3, SAVE_VERSION 8.
- Kisten: KISTE_CHANCE 33, KISTEN_MAX 2. Arten `boden` (fällt ab y 20 bis 80 ins Bild) und `schwebe` (hängt fest bei y 160 bis 380, mindestens 110 über dem Boden, Propeller in render/kisten.ts). Durchflug: `stepProjectile(…, durch)` sammelt die ids, `World.step` ruft `kisteDurchflogen`; die Bot-Bewertung zählt sie ohne die Welt zu ändern. Fallschirm entfallen.

## Etappe 4, Welle 1 (11.12.)

Drei Sonnet-Agents parallel (A Profil und Fortschritt, B Tech-Tree, C Garage), zusammengeführt vom Hauptagenten. Beim Zusammenführen: alle Profilzugriffe auf das eine gemeinsame Profil (`src/profil/aktuell.ts`) umgestellt, sonst hätte das Verbuchen nach dem Match Garage und Tech-Tree überschrieben; `verfuegbarePunkte` von B durch As `prestigePunkte` ersetzt; PROTOKOLL 4.

### A Profil und Fortschritt (4.1, 4.2)
- Level-Kurve in `src/profil/level.ts`: Aufstieg von Level L kostet `100 × (⌊(L−1)/3⌋+1)` XP, Level 1 bei 0 XP, `prestigePunkte(profil)` = Aufstiege, höchstens 75 (Level 76 bei 97.500 XP). Getestet gegen die Tabelle im Dokument.
- Profil-Code in `src/profil/code.ts` (`PS1-` + Base64url des JSON + FNV-Prüfsumme Base36). Gemeinsames Profil in `src/profil/aktuell.ts` (`aktuellesProfil`, `setzeProfil`, `sichereProfil`): nie `ladeProfil()` direkt benutzen. `ProfilScreen` (ui/profilScreen.ts, render/profilBild.ts): Kopieren und Einfügen (Zwischenablage, Rückfall Anzeige/prompt, Strg+V), Import nur nach Rückfrage und gültigem Code.
- `Cause` hat das optionale Feld `weapon` (nur für Beobachter, alle Bausteine setzen es). `Statistik` merkt Waffenschaden und Runden mit Schaden; `src/app/fortschritt.ts` (`berechneFortschritt`, `verbuche`) rechnet Panzer-XP (= ausgeteilt), Waffen-XP (Schaden je Waffe, Wracks ohne), Münzen (1 je Runde mit Schaden, nicht gekürzt), Multiplikator 100 − 3 je ausgeschlossene Waffe (≥ 50), Training 0. Verbucht einmal beim Wechsel zum Ergebnis, nur für den eigenen Panzer, auch online; Abbruch gibt nichts.
- Anzeige: Home oben links Level mit XP-Leiste und Münzen (render/profilAnzeige.ts), Ergebnis-Streifen mit +XP, +Münzen, Waffen-XP und LEVEL UP.
- Name: `src/net/name.ts` liest/schreibt den Profilnamen, alter Schlüssel als Rückfall, `uebernehmeAltenNamen()` in main.ts.
- `tools/screenshot.mjs`: Schritt `speicherSetzen`.

### B Tech-Tree (4.4)
- `src/sim/techtree.ts`: Ast-Stand p (0 bis 25): Knoten min(p,6), clamp(p−8,0,6), clamp(p−16,0,6); Spezials ab p ≥ 8, 16, 25. K = Knotenpunkte (0 bis 18). Chassis: Start-Rüstung floor(maxHp · floor(40K/18) / 100), maxArmor mit Boni 40 % der maxHp; Spezials je eigener 5-%-Wurf pro eigenem Zug (`zugBonus` in `beginTurn`): +5 Rüstung, +5 Leben, beides. Ketten: maxClimb 400 + floor(400K/18) (40° bis 80°), fuelMax × (100 + höchster Spezial 10/20/30) %. Waffe: Krit-Chance 2 + K %, Krit-Faktor 150 + 10/15/25 %. Krit in `World.hurt` (`kritWurf`), nur Geschosse, nicht Wracks, Selbsttreffer oder Item Schild; ohne Boni kein Zufall.
- `TankSetup.boni`, neue Tank-Felder `fuelMax`, `critChance`, `critFaktor`, `chassisSpezial` (Prüfsumme, Speicherstand SAVE_VERSION 9, 8 ladbar). `WorldObserver.damage(…, krit)`, Schadenszahl „KRIT n“ in Pink.
- Einstellung `techtree` (Standard an), nie im Training, Bots ohne Punkte. Nachtrag (Entscheidung des Nutzers): Jeder Panzer bekommt Boni, ohne Punkte `KEINE_BONI` (sim/techtree.ts) = Grundwerte mit 2 % Krit ×1,5, auch bei Schalter aus und im Training; das schnelle Match vom Home nutzt die Profilpunkte. Online: `Platz.techtree`, Gast meldet per `lobbyWunsch`, Host prüft (0 bis 25, Summe ≤ 75).
- Bildschirm TECH-TREE (ui/techTree.ts, render/techTree.ts, Taste T): Klick auf einen Ast vergibt einen Punkt, ZURÜCKSETZEN kostenlos.

### C Garage (4.5)
- `render/aussehen.ts` (Farben, `bereinigeAussehen`, `schalteAussehen`, `botAussehen`, `istStandardAussehen`), `render/panzerFormen.ts` (Rümpfe, Rohre), `render/tank.ts` zeichnet nach `PanzerAnsicht.aussehen`. Varianten: Farbe 8 (TEAMFARBE, OLIV, SAND, STAHL, ORANGE, VIOLETT, GRÜN, ANTHRAZIT), Rumpf 4 (STANDARD, KEIL, KASTEN, JÄGER), Rohr 4 (STANDARD, KURZ, LANG MIT BREMSE, DOPPEL), Spur 4 (KEINE, STRICHE, PUNKTE, ZICKZACK). Index 0 = alter Look.
- Teamfarbe bleibt in Lebensleiste, Name, Sprechblase, Punktetafel, Kettenstreifen und Rohrspitze. Bots: Teamfarbe, Form nach id.
- `render/kettenspur.ts`: Marken alle 5 px aus den gezeichneten Positionen, 3,5 s sichtbar, höchstens 240.
- Bildschirm GARAGE (ui/garage.ts, render/garage.ts, Taste G). Online: `Platz.aussehen`, `lobbyWunsch.aussehen`, `baueMatch.aussehen`; nur Anzeige, nicht in der Prüfsumme. Nebenbei: `Spieler.ansicht` färbte online Panzer 0 als „du“ (behoben).

## Etappe 4, Welle 2 (17.12.)

Drei Sonnet-Agents (A Forschung, B Trickshots, C Karriere), am 12.12. unterbrochen, am 17.12. fortgesetzt und vom Hauptagenten zusammengeführt. Beim Zusammenführen: Missionen nutzen den eigenen Pool; `App.starten()` baut das schnelle Match mit demselben Seed neu (sonst galten eben verteilte Tech-Tree-Punkte erst im nächsten Match); Match-Bau in `src/ui/matchBau.ts` (`schnellesMatch`, `eigenesMatch`, `missionsMatch`); Ergebnis-Tabelle mit 7 Zeilen enger, Ergebnis-Streifen endet bei y 880; PROTOKOLL 5.

### A Forschung und Waffen-Tab (4.3)
- `src/profil/forschung.ts`: `waffenFamilien` (nach `stufe`, ids einer Familie liegen nicht immer hintereinander), `staerkeProzent` (Schaden Stufe I × Projektile / 30, auf 10 % gerundet, 50 bis 200), `xpSchwelle` (250/800/1500 × Faktor, Summe der Familien-XP), `schalteFrei`, `kaufStatus`, `kaufe` (100/200/300 Münzen), `schalteAusschluss`, `eigenerPool`, `poolDesProfils`. Stufe I ist frei, ohne in `profil.freigeschaltet` zu stehen. XP-Abzug nur für ausgeschlossene Waffen, die man hat.
- `verbuche` schaltet frei und füllt `FortschrittErgebnis.neu`; Anzeige „NEU: …“.
- Simulation: `TankSetup.pool` → `Tank.pool`, `ziehe(rng, pool?)`, `MIN_POOL` 8, `pruefePool`. Ohne Pool gleiche Zufallszahlen und Prüfsummen. SAVE_VERSION 10 (8 und 9 ladbar). Nur Menschen und nur bei Pool „eigen“; Bots und Kisten ziehen aus allen Waffen.
- Online: `Platz.pool`, `lobbyWunsch.pool` (einmal beim Beitritt), der Host prüft.
- Bildschirm FORSCHUNG (Taste F): ui/forschung.ts, render/forschung.ts, 2 Seiten, Kauf mit Rückfrage, Ausschließen per Schalter (Taste A) oder Rechtsklick.

### B Trickshots (4.7)
- `src/sim/trickshot.ts`: reine Beobachtung, nicht in der Prüfsumme. Merker `Projectile.trick` (Abpraller, Portal), Feld aus `boost`, Weite aus `startX` (`WEIT_AB` 1000, nicht nach einem Portal), Luftnummer aus `vy` des Ziels. Teile erben den Merker nicht (lieber verpassen als erfinden); Bodenabpraller zählen nicht. Gemeldet einmal je Geschoss und Gegner über `WorldObserver.trickshot`.
- Bonus in `src/app/trickshots.ts` (50 % je Art, Kombi 100 %), mit XP-Multiplikator, Training 0. Schriftzug: app/trickshotAnzeige.ts, render/trickshot.ts (110 Ticks, höchstens 4). Ergebnis: Zeile „Trickshots“ und „+n TRICKSHOT-XP“.

### C Karriere, Teil 1 (4.6)
- `src/karriere/missionen.ts` (3 × 5 Missionen aus Creator-Einstellungen, feste Map), `sterne.ts` (Sterne, Münzen, Freischaltung, `naechsteMission`), `tutorial.ts` (6 Hinweise, lesen die Eingabe nur mit). Profil-Feld `karriere` (Missions-id → beste Sterne).
- Sterne: gewonnen / mindestens halbe Leben / höchstens `runden3` Runden; Punkte-Missionen 1,5-fache und doppelte Punkte des besten Gegner-Teams. Aufgeben = verloren. Münzen 20/30/50 × Gebiet (1, 1,5, 2), nur für neue Sterne. 8 Sterne öffnen das nächste Gebiet, sonst je 1 Stern in der vorigen Mission.
- Bildschirm KARRIERE (Taste K): ui/karriere.ts, render/karriere.ts, lowpoly.ts, sterne.ts; Ergebnis-Feld render/karriereErgebnis.ts, WEITER führt zur Weltkarte. Match-Art `karriere`.
