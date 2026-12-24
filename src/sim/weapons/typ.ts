/** Typen und Grundwerte der Waffendaten. Eigene Datei, damit die Paket-Dateien sie ohne Kreisimport nutzen. */

/** Was der Aufschlag mit dem Gelände macht. */
export type TerrainEffect = 'destroy' | 'none' | 'build';

/**
 * Ein Verhaltensbaustein mit seinen Werten, z. B. { art: 'aufteilen', teile: 3 }.
 * Welche Werte es gibt, legt der Baustein selbst fest (sim/bausteine/<art>.ts).
 */
export interface BausteinRef {
  art: string;
  [wert: string]: number | string | boolean;
}

export interface WeaponDef {
  id: number;
  /** Anzeigename (deutsch, wie im Design-Dokument). */
  name: string;
  /** Familie, wie im Design-Dokument (Name der ersten Stufe). */
  familie: string;
  /** Stufe in der Familie, 1 bis 4. */
  stufe: number;
  /** Projektile pro Schuss. */
  count: number;
  /** Winkelabstand zwischen den Projektilen in Zehntelgrad (fächerförmig um den Zielwinkel). */
  spread: number;
  /**
   * Kraftfächer: Die Projektile ab Nummer `kraftAb` (Vorgabe 0) fliegen genau in Zielrichtung,
   * aber jedes um so viele Promille schneller als das vorige, symmetrisch um die gewählte Kraft.
   */
  kraftSpread?: number;
  kraftAb?: number;
  /** Wirkt sofort beim Abfeuern, ohne Geschoss (Haken `sofort` der Bausteine). */
  sofort?: boolean;
  /** Ticks zwischen den Projektilen; 0 = alle gleichzeitig, sonst eine Salve. */
  interval: number;
  /** So viele Projektile bilden eine Salve mit eigenem Fächer; ohne Wert ist alles eine Salve. */
  salve?: number;
  /** Pause zwischen zwei Salven in Ticks. */
  pause?: number;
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
  /** Zusätzliche Verhaltensbausteine, in dieser Reihenfolge gefragt. */
  bausteine?: BausteinRef[];
}

/** Waffendaten ohne id; die id vergibt WEAPONS. */
export type WaffenDaten = Omit<WeaponDef, 'id'>;

/** Ab dieser waagerechten Flugweite gibt es den vollen damageFar, in Pixeln. */
export const FAR_DISTANCE = 800;

/** Grundwerte, die jede Waffe überschreiben kann. */
export const BASIS = {
  stufe: 1,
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
