/**
 * Boss-Panzer (Etappe 4, Welle 3): gemeinsame Typen für Simulation, Karriere und Anzeige. Die
 * Regeln selbst stehen in sim/boss.ts. Grundgerüst vom Hauptagenten (17.12.).
 *
 * - koloss (Wüste): Schild aus Schildpunkten. Solange er steht, verliert der Boss keine Leben.
 *   Geknackt bleibt er einige eigene Züge weg und kommt dann halb so stark zurück.
 * - frost (Eisland): kleiner Schild; seine Treffer vereisen das Ziel, es hat im nächsten eigenen
 *   Zug nur den halben Treibstoff.
 * - lava (Vulkan): kleiner Schild; unter halben Leben gerät er in Wut: mehr Schaden und nach jedem
 *   eigenen Zug gleich noch einer.
 */
export type BossArt = 'koloss' | 'frost' | 'lava';

/** Aufbau eines Bosses (TankSetup.boss, Mission.boss). */
export interface BossSetup {
  art: BossArt;
  /** Höchste Leben; ersetzt die Leben aus den Einstellungen. */
  leben: number;
  /** Schildpunkte zum Start. */
  schild: number;
}

/** Zustand eines Bosses am Panzer (Tank.boss), Teil von Prüfsumme und Speicherstand. */
export interface BossZustand {
  art: BossArt;
  schild: number;
  schildMax: number;
  /** Eigene Züge, bis der geknackte Schild zurückkommt; 0 = kommt nicht (mehr). */
  schildIn: number;
  wut: boolean;
  /** Läuft gerade der Zusatzzug aus der Wut? */
  zusatzzug: boolean;
}

/** Was der Beobachter erfährt (nur Anzeige). ziel ist nur bei 'frost' gesetzt. */
export type BossEreignis = 'schildTreffer' | 'schildWeg' | 'schildDa' | 'wut' | 'frost';
