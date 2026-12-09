/**
 * Waffen sind Daten plus Verhaltensbausteine, kein Sondercode pro Waffe.
 * Die Bausteine setzt projectile.ts um: Anzahl und Streuung, Salve, Schwerkraft, Wind,
 * Abpraller, Geländewirkung, Schaden nach Flugweite.
 * Schaden, Familie und Geländewirkung stammen aus dem Design-Dokument (Abschnitt Waffen),
 * die Radien sind eigene Werte nach der Faustregel „viele kleine Projektile, kleiner Radius“.
 */

/** Was der Aufschlag mit dem Gelände macht. */
export type TerrainEffect = 'destroy' | 'none' | 'build';

export interface WeaponDef {
  id: number;
  /** Anzeigename (deutsch, wie im Design-Dokument). */
  name: string;
  /** Projektile pro Schuss. */
  count: number;
  /** Winkelabstand zwischen den Projektilen in Zehntelgrad (fächerförmig um den Zielwinkel). */
  spread: number;
  /** Ticks zwischen den Projektilen; 0 = alle gleichzeitig, sonst eine Salve. */
  interval: number;
  /** Feste Geschwindigkeit in 1/4096 px pro Tick; 0 = aus der Kraft. */
  speed: number;
  gravity: boolean;
  windproof: boolean;
  /** Wie oft das Projektil harmlos abprallt, bevor es beim nächsten Bodenkontakt explodiert. */
  bounces: number;
  terrain: TerrainEffect;
  /**
   * Sprengwaffe: Trägt sie auch bei einem direkten Panzertreffer Gelände ab? Ohne (false) macht
   * ein Treffer am Panzer nur Schaden und gräbt ihn nicht ein; im Boden gibt es den Krater wie
   * immer. Wirkt nur bei terrain 'destroy'.
   */
  blastOnTank: boolean;
  /** Radius von Explosion und Krater oder Hügel, in Pixeln. */
  radius: number;
  /** Schaden pro Projektil. */
  damage: number;
  /**
   * Schaden nach Flugweite: Gibt es den Wert, steigt der Schaden von damage (Aufschlag direkt
   * vor dem Panzer) bis damageFar (ab FAR_DISTANCE Pixeln waagerecht entfernt).
   */
  damageFar?: number;
}

/** Ab dieser waagerechten Flugweite gibt es den vollen damageFar, in Pixeln. */
export const FAR_DISTANCE = 800;

const BASIS = {
  count: 1,
  spread: 0,
  interval: 0,
  speed: 0,
  gravity: true,
  windproof: false,
  bounces: 0,
  terrain: 'destroy' as TerrainEffect,
  blastOnTank: false,
};

/**
 * Die ersten fünf Waffen (je die erste Stufe), ausgewählt, damit viele Bausteine vorkommen.
 * Sprengwaffe (blastOnTank) ist davon nur der Hüpfer; die Beule baut ohnehin auf, die
 * Erbsenpistole lässt das Gelände ohnehin heil.
 */
export const WEAPONS: readonly WeaponDef[] = [
  // Einfacher Schuss
  { ...BASIS, id: 0, name: 'Knallerbse', radius: 18, damage: 10 },
  // Drei Projektile im Fächer; bei 45° landen die beiden äußeren am selben Punkt
  {
    ...BASIS,
    id: 1,
    name: 'Dreierpack',
    count: 3,
    spread: 50,
    radius: 14,
    damage: 8,
    damageFar: 20,
  },
  // Prallt einmal harmlos ab, explodiert beim nächsten Bodenkontakt; Sprengwaffe, sprengt auch am Panzer
  { ...BASIS, id: 2, name: 'Hüpfer', bounces: 1, blastOnTank: true, radius: 26, damage: 30 },
  // Schüttet einen Erdhügel auf und schadet allen darin
  { ...BASIS, id: 3, name: 'Beule', terrain: 'build', radius: 30, damage: 20 },
  // Drei gerade Schüsse ohne Schwerkraft, windfest, lassen das Gelände heil
  {
    ...BASIS,
    id: 4,
    name: 'Erbsenpistole',
    count: 3,
    interval: 8,
    speed: 14 * 4096,
    gravity: false,
    windproof: true,
    terrain: 'none',
    radius: 8,
    damage: 10,
  },
];

export function weapon(id: number): WeaponDef {
  return WEAPONS[id] ?? WEAPONS[0]!;
}
