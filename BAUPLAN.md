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
- Optisch prüfen: `npm run build`, dann `node tools/screenshot.mjs <ablauf.json> <Ordner im Scratchpad>`. Das Skript startet selbst `vite preview` und Edge headless, spielt den Ablauf ab (Klicks, Tasten, Ziehen, Warten, Fotos) und räumt danach alles auf. Die Schritte sind oben im Skript beschrieben, `tools/ablauf-ui.json` ist eine Vorlage. Seiten-Koordinaten sind Welt-Koordinaten (1600 × 900).

**Kontext sparen** (jede Session startet ohne Vorwissen, jedes gelesene Zeichen kostet):
- Der Bauplan enthält nur die Entscheidungen, die Fallstricke und die offenen Schritte. Ist ein Schritt fertig, kommen seine Details (Dateien, Konstanten, Messwerte, Nachträge, ursprünglicher Auftrag) nach [docs/umgesetzt.md](docs/umgesetzt.md). Im Bauplan bleibt nur der Titel mit ✅ in der Liste der Etappe. `docs/umgesetzt.md` nie ganz lesen, sondern gezielt per Grep nach Schrittnummer oder Datei.
- Bildschirmfotos kosten viel. `tools/screenshot.mjs` macht sie halb so groß; für Details einen Ausschnitt in voller Größe (`ausschnitt`, `massstab: 1`) statt des ganzen Bildes. Nur die Bilder ansehen, die etwas Neues zeigen.
- Kommentare im Design-Artifact: Nach dem Umsetzen den Thread schließen (`resolve_comment`). Dann sind offene Threads die einzigen, um die man sich kümmern muss, und `read_comments` muss man nur auf neue oder offene Threads durchsehen.
- Dateien klein halten, damit man nur liest, was man ändert: Richtwert höchstens etwa 300 Zeilen pro Datei. Wird eine Datei größer, beim nächsten passenden Schritt aufteilen.
- Test- und Build-Ausgaben kürzen (`| Select-Object -Last 5`), nur bei Fehlern mehr ansehen.
- Eine Session pro Schritt. Am Ende eines Schritts einen Prompt für die nächste Session schreiben, wenn der Nutzer das möchte.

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

**Map-Objekte halten genau eine Runde** (10.12.): Jede Runde wird alles neu gewürfelt. Bumper: 3 Würfe zu je 50 %, halb Strich, halb Kreis (höchstens 3); Kreise sind größer als jeder Strich. Portal: 33 % auf ein Paar. x2/x3-Feld: 33 % auf eins.

**x2- und x3-Felder**
- Nur das Projektil, das durch das Feld fliegt, wird verstärkt. Teilt es sich am Ende seiner Flugbahn, erben die Teile den Bonus.
- Ein Feld erscheint in der Luft zwischen zwei Gegnern.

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

**Modi:** Alle gegen alle, Teams, Juggernaut (Vorschlag im Dokument), Punkte (niemand geht kaputt, jeder Treffer bringt seinen Schaden als Punkte), Training gegen Dummys (alle Waffen, niemand verliert Leben, kein Ende; keine XP und Münzen). Rundenlimit an/aus; ist es erreicht, gewinnen die meisten Rest-Leben. Spaßmodi kommen ganz am Ende.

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
    weapons/      Waffendaten je Paket (paket1.ts …)
    bausteine/    Verhaltensbausteine mit Haken, Regeln in typ.ts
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

## 3. Etappe 1: Kern (erstes Spielbares) ✅ fertig, abgenommen am 9.12.

Ziel: 1 gegen 1 gegen einen Bot, 5 Waffen, Wind, Fahren. Alles deterministisch, online spielbar über GitHub Pages.

- 1.1 Projektgerüst
- 1.2 Festkomma, Zufall, Prüfsumme
- 1.3 Gelände
- 1.4 Rendering im Grafikstil
- 1.5 Panzer und Fahren
- 1.6 Schießen und Flugbahn
- 1.7 Zugablauf
- 1.8 Fünf Waffen als Daten
- 1.9 Bot
- 1.10 Determinismus-Test
- 1.11 Minimal-Oberfläche
- 1.12 Abnahme mit dem Nutzer

Wie jeder Schritt umgesetzt ist (Dateien, Konstanten, Messwerte, Nachträge): [docs/umgesetzt.md](docs/umgesetzt.md). Nur bei Bedarf und gezielt lesen.

## 4. Etappe 2: Modi und Map

Ziel: eigene Matches mit mehreren Panzern, Teams und Bots, allen 87 Waffenstufen, Map-Objekten, Kisten und Items. Weiterhin nur gegen Bots, Multiplayer kommt in Etappe 3. Alles bleibt deterministisch: Jeder Schritt, der die Simulation ändert, hält `tests/determinism.test.ts` grün und erweitert ihn, wenn neuer Zustand dazukommt (dann auch `src/sim/save.ts` und `SAVE_VERSION`).

Die offenen Fragen hat der Nutzer am 9.12. beantwortet, die Antworten stehen bei den Schritten unter „Entschieden“ und im Design-Dokument.

**Arbeit in Wellen** (vom Nutzer am 10.12. gewünscht): Die Schritte laufen parallel mit bis zu drei Subagents, je in einem eigenen Worktree. Der Hauptagent führt die Zweige zusammen, prüft Tests, Build und Determinismus, trägt Entscheidungen ins Design-Dokument ein und erhöht `SAVE_VERSION`. Der Nutzer sieht nach jeder Welle alles Neue auf einmal.
- Welle 1 ✅ (10.12.): A = 2.4 + 2.5, B = 2.7, C = 2.12 + 2.15.
- Welle 2 ✅ (10.12.): A = 2.6, B = 2.9 + 2.10 + 2.13, C = 2.8 + Items aus 2.11 (Vorrat, Leiste, Wirkung).
- Welle 3 ✅ (10.12.): Kisten (Rest von 2.11) und 2.14 Bots, nacheinander vom Hauptagenten. Offen: 2.16 Abnahme.
- Vorbereitet durch den „Umbau für parallele Arbeit“ (Details in docs/umgesetzt.md): Waffen je Paket in eigener Datei, Bausteine mit Haken in `src/sim/bausteine/`, Effekte, `World.hurt`.

### Umbau für parallele Arbeit ✅
### 2.0 Nachbesserungen aus der Abnahme von Etappe 1 ✅
- Umsetzung und Messwerte: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt 2.0.

### 2.1 Mehrere Panzer und Teams ✅
### 2.2 Zugsystem „gleichzeitig“ ✅
### 2.3 Game Creator, erste Fassung ✅
- Umsetzung zu 2.1 bis 2.3: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitte 2.1 bis 2.3.

### 2.4 Waffen, Paket 1: vorhandene Bausteine ✅
### 2.5 Waffen, Paket 2: Aufteilen und Rollen ✅
### 2.7 Waffen, Paket 4: Sonderfälle ✅
### 2.12 Juggernaut und Punkte-Modus ✅
### 2.15 Maps ✅
- Welle 1, Umsetzung: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt „Welle 1“.
- Alle 28 Familien mit 87 Stufen sind seit 2.6 (Welle 2) spielbar.

### 2.6 Waffen, Paket 3: Graben, Untergrund, Leuchtsignal ✅
### 2.8 Einmal-Waffen und Waffen-Einstellungen ✅
### 2.9 Bumper ✅
### 2.10 x2- und x3-Felder ✅
### 2.13 Portale ✅
- Welle 2, Umsetzung: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt „Welle 2“. Von 2.11 sind die Items fertig, die Kisten offen.
- Lange Dateien aufgeteilt (10.12.): `matchRegeln.ts` und `gleichzeitig.ts` aus `turn.ts`, `treffer.ts` aus `projectile.ts`, `worldTypen.ts` aus `world.ts`, `creatorLayout.ts` und `panelLayout.ts` aus `render/creator.ts` und `render/panel.ts`. Die alten Dateien exportieren alles weiter, Importe bleiben gültig.

### Nachbesserungen nach Welle 2 ✅ (10.12.)
- Map-Objekte je eine Runde mit neuen Chancen, Spielart Training gegen Dummys, Schadenszahlen, Leiste mit Treibstoff unten und aufklappbaren Knöpfen WAFFE und ITEMS. Umsetzung: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt „Nachbesserungen nach Welle 2“.
- Später (Wunsch des Nutzers): eigene Schuss-Animationen je Waffe, auch für neue Waffen. Die Ideen liefert der Nutzer.

### 2.11 Kisten und Items ✅ (Kisten 10.12., Welle 3)
- Umsetzung: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt „Welle 3“.

### 2.14 Bots werden schlauer ✅ (10.12., Welle 3)
- Umsetzung: [docs/umgesetzt.md](docs/umgesetzt.md), Abschnitt „Welle 3“.

### 2.16 Abnahme mit dem Nutzer
- Link schicken, Feedback einholen, Werte justieren, Entscheidungen ins Design-Dokument.

## 5. Etappe 3: Multiplayer (Peer-to-Peer)

Ziel: Privates Match per Code im Browser gegen Freunde, mit denselben Optionen wie der Game Creator. Freie Plätze füllen Bots. Jeder rechnet alles nach (Lockstep), Abweichungen beenden das Match.

Ursprüngliche Punkte: 1. WebRTC über einen kostenlosen Vermittler (PeerJS-Cloud) mit Match-Code und STUN. 2. Lobby mit den Optionen des Game Creators, freie Plätze mit Bots. 3. Lockstep: nur Eingaben, Prüfsumme nach jeder Runde, Abbruch bei Abweichung oder unmöglicher Eingabe. 4. Spielversion beim Verbinden vergleichen. 5. Verbindung weg: 30 s zum Wiederverbinden, danach verliert der Getrennte. 6. Schnell-Chat mit festen Sätzen. 7. Später: Lobby-Liste mit eigenem Vermittler (z. B. Cloudflare Workers) und TURN-Relais.

**Annahmen** (vom Hauptagenten am 10.12. festgelegt, der Nutzer kann sie ändern):
- Stern um den Host: Gäste verbinden sich nur mit dem Host, sein Transport reicht Nachrichten weiter. Der Host verwaltet die Lobby und meldet Aufgaben.
- PeerJS-Cloud als Vermittler, STUN von Google. Match-Code: 5 Zeichen aus `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, Peer-id `panzerschlacht-2d-<code>`.
- Eingabeverzögerung 10 Ticks (167 ms, nach dem ersten Gerätetest von 6 erhöht, weil Eingaben jetzt gebündelt alle 4 Ticks gehen). Bots rechnet nur der Host; ihre Eingaben gehen wie die von Menschen durch den Lockstep (geändert nach Welle 1, sonst ginge der Wiedereinstieg nicht, weil halbfertige Bot-Planung nicht übertragbar ist).
- Online gibt es kein Training und nicht „Alle Waffen“ (das ist nur gegen Bots gedacht). Die Pause hält online nichts an; Aufgeben geht.
- Höchstens 8 Panzer wie im Game Creator. Namen „SPIELER 1“ usw., bis es Profile gibt (Etappe 4).
- Schnell-Chat-Sätze: „Viel Glück!“, „Guter Schuss!“, „Glück gehabt!“, „Oha!“, „Sorry!“, „Danke!“, „Gleich knallt’s!“, „Gutes Spiel!“.

**Vorbereitet** (Hauptagent, 10.12.): `src/net/protokoll.ts` (alle Nachrichten, `NETZ_VERSION`, Typen `Platz`, `LobbyZustand`, `StartDaten`), `src/net/transport.ts` (Interface `Transport`, `LoopbackHub` als Netz im Speicher für Tests), Paket `peerjs`.

**Wellen** (Wunsch des Nutzers: je 2 bis 3 Sonnet-Subagents, Arbeitsweise wie in Etappe 2):
- Welle 1 ✅ (10.12.), parallel (Umsetzung: docs/umgesetzt.md, „Etappe 3, Welle 1“):
  - A **Verbindung** (3.1, 3.4): `src/net/peer.ts`, Transport über PeerJS; Host öffnet mit Code, Gast tritt bei, Weiterreichen beim Host, Hallo mit Versionsvergleich, Verbindungsmeldungen. Ohne Oberfläche.
  - B **Lockstep** (3.3, 3.5 Simulation): `src/net/lockstep.ts`; Eingaben mit Verzögerung austauschen, warten wenn etwas fehlt, Prüfsumme je Runde, unmögliche Eingaben erkennen, Aufgabe als Eingabe in der Simulation (`Input.aufgeben`), Getrennte nach 30 s aufgeben lassen.
  - C **Lobby und Oberfläche** (3.2, 3.6): Lobby-Logik `src/net/lobby.ts`, Bildschirme ONLINE / Lobby, Schnell-Chat, „Mensch ist Panzer 0“ verallgemeinern (lokaler Panzer, Steuerer „fern“).
- Welle 2 ✅ (10.12.), parallel (Umsetzung: docs/umgesetzt.md, „Etappe 3, Welle 2“; zwei echte Browser über PeerJS liefen bis ins gemeinsame Match):
  - A **Zusammenbau**: PeerJS-Fabrik, Lockstep im Spielablauf (Home bis Ergebnis), Bots nur beim Host, Wiedereinstieg über Spielstand und Eingabe-Log vom Host, Hinweise für Warten und Abbruch, Aufgeben online. Teilt `app.ts`, `eingabe.ts`, `matchAnsicht.ts`, `lockstep.ts` auf.
  - B **Lobby-Fehler und Härtetest**: teilt `lobby.ts` auf, doppeltes Hallo weg, Host lehnt bei „voll“ oder „läuft“ ab, ein einziger Code-Erzeuger, Namensfeld, Dauertest Lobby → Match → Lockstep über den Fake mit Verzögerung und 3 Teilnehmern, Skript für zwei echte Browser in `tools/`.
- Abnahme am 11.12. an PC und Tablet: läuft (nach TURN über ExpressTURN, Bündeln der Eingaben, Bot-Zeitbudget). Offen: Wiedereinstieg nach WLAN-Abbruch am echten Gerät noch nicht ausdrücklich getestet; Punkt 7 (Lobby-Liste mit eigenem Vermittler) erst nach Rückfrage.

## 6. Etappe 4: Karriere und Fortschritt

1. Speicherstand im Browser, mit Export und Import als Code, damit nichts verloren geht.
2. Panzer-XP, Waffen-XP, Münzen und Level-Kurve. XP-Multiplikatoren, auch beim Ausschließen von Stufen.
3. Forschung: Waffen mit Münzen kaufen, Stufen per Münzen oder Waffen-XP. Waffen-Tab mit Stufen-Ausschluss.
4. Tech-Tree mit Chassis, Ketten und Waffe nach der Tabelle im Dokument.
5. Garage: Farbe, Rumpf, Rohr, Spur.
6. Karriere-Weltkarte mit Gebieten und Boss-Panzern. Die erste Mission ist das Tutorial.
7. Trickshot-Bonus-XP.

**Annahmen** (vom Hauptagenten am 11.12. festgelegt, der Nutzer kann sie ändern):
- Ein Profil pro Browser (`src/profil/profil.ts`, vorbereitet). Online zählt jeder seine XP und Münzen selbst; Peer-to-Peer lässt sich das nicht absichern (steht so im Dokument).
- Stufe I jeder Familie hat man von Anfang an. Höhere Stufen schaltet man frei: automatisch mit Waffen-XP der Familie (Stufe II 250, III 800, IV 1500 XP, mal Stärke-Faktor der Familie) oder vorher mit Münzen (II 100, III 200, IV 300). „Eigener Pool“ zieht nur Freigeschaltetes und nicht Ausgeschlossenes, „Ganzer Pool“ alles.
- Ausschließen kostet XP: je ausgeschlossene Waffe −3 % auf Panzer- und Waffen-XP, höchstens −50 %.
- Tech-Tree-Boni gelten in allen Matches außer Training, im Game Creator und in der Lobby abschaltbar. Bots haben keine Boni.
- Garage: Farbe, Rumpf, Rohr und „Spur“ = Kettenspur am Boden beim Fahren, je ein paar Varianten. Online sehen alle das Aussehen der anderen.
- Neue Waffen zum Kaufen kommen erst mit den Waffen-Ideen des Nutzers.

**Wellen** (je 2 bis 3 Sonnet-Subagents):
- Welle 1 ✅ (11.12.), parallel (Umsetzung: docs/umgesetzt.md, „Etappe 4, Welle 1“):
  - A **Profil und Fortschritt** (4.1, 4.2): Speichern, Export/Import als Code, Panzer-XP, Waffen-XP, Münzen, Level-Kurve, Prestige-Punkte, Anzeige auf Home und im Ergebnis (mit Aufstieg).
  - B **Tech-Tree** (4.4): Boni in der Simulation (pro Panzer in den Startdaten, auch online), Schalter im Game Creator und in der Lobby, Bildschirm zum Verteilen der Punkte.
  - C **Garage** (4.5): Varianten zeichnen, Garage-Bildschirm mit Vorschau, Aussehen im Profil und online in den Plätzen.
- Welle 2 ✅ (17.12.; Umsetzung: docs/umgesetzt.md, „Etappe 4, Welle 2“), parallel (Startmenü vorher vom Hauptagenten in render/home.ts ausgelagert, Knöpfe KARRIERE und FORSCHUNG liegen schon da):
  - A **Forschung und Waffen-Tab** (4.3): Stufen freischalten (Waffen-XP oder Münzen), Waffen ausschließen, eigener Pool pro Panzer in der Simulation, auch online.
  - B **Trickshots** (4.7): Abpraller, Treffer durch x2-Feld oder Portal, weite Treffer, Treffer aus der Luft; Schriftzug im Match, Bonus-XP, Anzeige im Ergebnis.
  - C **Karriere, Teil 1** (4.6): Weltkarte mit Gebieten, Missionen mit Sternen und Münzen, Tutorial als erste Mission.
- Annahmen für Welle 2: Stufen nur der Reihe nach (II vor III). Mindestens 8 Waffen bleiben im eigenen Pool. Trickshot-Bonus: +50 % der XP dieses Treffers, mehrere Arten addieren sich. Karriere Teil 1: 3 Gebiete (Wüste, Eis, Vulkan) mit je 5 Missionen; Sterne: 1 = gewonnen, 2 = mit mindestens halben Leben, 3 = in höchstens N Runden; Belohnung Münzen nur beim ersten Erreichen eines Sterns; ein Gebiet öffnet sich mit 8 Sternen im vorigen. Bosse und Mond/Nacht kommen in Welle 3 bzw. Etappe 5.
- Annahmen für Welle 3 (Hauptagent, 17.12.; der Nutzer kann sie ändern): Jedes Gebiet bekommt als 6. Mission einen Boss, spielbar mit 1 Stern in Mission 5. Das nächste Gebiet öffnet sich weiter ab 8 Sternen, auch ohne den Boss (niemand wird nachträglich ausgesperrt). Boss-Missionen: 1 gegen 1, Zugsystem einzeln, doppelte Stern-Münzen. Bosse: **Sandkoloss** (Wüste, Schild, der erst geknackt werden muss und halb so stark zurückkommt), **Frostriese** (Eisland, Treffer halbieren den Treibstoff im nächsten Zug), **Lavafürst** (Vulkan, unter halben Leben Wut: mehr Schaden und ein Zusatzzug). Gemeinsame Typen: `src/sim/bossTypen.ts`.
- Welle 3, parallel: A **Boss-Regeln** in der Simulation (`sim/boss.ts`), B **Boss-Missionen und Anzeige** (Daten, Weltkarte, Aussehen, Boss-Leiste, Effekte), C **Aufteilen und Balance** (`app.ts`, `eingabe.ts`; Missionen mit Bots durchspielen lassen, Rundenziele und Schwierigkeit anpassen). Danach Abnahme mit dem Nutzer.
- Ausgangslage vor Welle 3: Für Bosse fehlen in der Simulation: eigene Werte je Bot-Panzer (Leben, Rüstung, Schaden), Sonderregeln (Schild, mehrere Züge, eigene Waffen), eigenes Aussehen, Ziel „Boss besiegt“. Die 15 Missionen sind noch nicht auf Balance gespielt. `app.ts` (367 Zeilen) und `eingabe.ts` (333) beim nächsten Schritt aufteilen.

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
- **Subagents im Worktree** (`.claude/worktrees/…`): Dort fehlt `node_modules`. Im Worktree `cmd /c mklink /J node_modules F:\git\Tank-Shock\node_modules`, am Ende nur mit `cmd /c rmdir node_modules` lösen (nie rekursiv löschen, sonst ist das echte `node_modules` weg), dann `git worktree remove`. Der Worktree startet auf dem letzten Commit: Vorher committen, was er braucht. ESLint ignoriert `.claude/`.
- **Ablaufdateien für `tools/screenshot.mjs`** mit dem Write-Werkzeug anlegen; JSON direkt auf der PowerShell-Kommandozeile geht an den Anführungszeichen kaputt.
