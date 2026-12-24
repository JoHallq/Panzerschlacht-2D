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
 * - krater (Mond): kleiner Schild; nach jedem zweiten eigenen Zug springt er an eine andere Stelle
 *   (sim/bossSprung.ts).
 * - nacht (Nacht): kleiner Schild; er heilt sich um die Hälfte des Schadens, den er Gegnern zufügt.
 */
export type BossArt = 'koloss' | 'frost' | 'lava' | 'krater' | 'nacht';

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
  /** Ist der Schild schon einmal zurückgekehrt? Danach kommt er nicht noch einmal. */
  zurueck: boolean;
  wut: boolean;
  /** Läuft gerade der Zusatzzug aus der Wut? */
  zusatzzug: boolean;
  /** Nur „krater“: beendete eigene Züge (für den Sprung nach jedem zweiten). */
  zuege?: number;
}

/** Zusätze zu einem Ereignis (nur Anzeige): Heilungsmenge oder Start und Ziel eines Sprungs. */
export interface BossInfo {
  menge?: number;
  von?: { x: number; y: number };
  nach?: { x: number; y: number };
}

/** Was der Beobachter erfährt (nur Anzeige). ziel ist nur bei 'frost' und 'heilung' gesetzt. */
export type BossEreignis =
  'schildTreffer' | 'schildWeg' | 'schildDa' | 'wut' | 'frost' | 'sprung' | 'heilung';
