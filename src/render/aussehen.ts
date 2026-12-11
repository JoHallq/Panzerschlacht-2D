/**
 * Aussehen des Panzers (Garage, 4.5): reine Anzeige. Welche Farben und Formen es gibt, steht hier;
 * die Namen für die Garage in i18n/garage.ts, die Polygone in panzerFormen.ts. Die Simulation und die
 * Prüfsumme kennen das Aussehen nicht. Index 0 ist je Liste das Standardaussehen wie vor der Garage.
 */
import type { Aussehen } from '../profil/profil';

/** Rumpffarben; null = die Farbe der Seite (du blau, Team hellblau, Gegner rot) wie bisher. */
export const RUMPF_FARBEN: readonly (string | null)[] = [
  null,
  '#6b7a3a', // Oliv
  '#c9b27a', // Sand
  '#8a93a3', // Stahl
  '#e0832e', // Orange
  '#8a5bd0', // Violett
  '#2f8a4f', // Grün
  '#3a3d48', // Anthrazit
];

export const RUMPF_ANZAHL = 4;
export const ROHR_ANZAHL = 4;
export const SPUR_ANZAHL = 4;
export const FARBE_ANZAHL = RUMPF_FARBEN.length;

/** Anzahl der Möglichkeiten je Zeile der Garage, in der Reihenfolge farbe, rumpf, rohr, spur. */
export const AUSSEHEN_ANZAHL: Record<keyof Aussehen, number> = {
  farbe: FARBE_ANZAHL,
  rumpf: RUMPF_ANZAHL,
  rohr: ROHR_ANZAHL,
  spur: SPUR_ANZAHL,
};

export const AUSSEHEN_FELDER = ['farbe', 'rumpf', 'rohr', 'spur'] as const;

export function standardAussehen(): Aussehen {
  return { farbe: 0, rumpf: 0, rohr: 0, spur: 0 };
}

export function istStandardAussehen(a: Aussehen | undefined): boolean {
  return !a || AUSSEHEN_FELDER.every((f) => a[f] === 0);
}

/** Macht aus beliebigen Daten (Netz, Speicher) ein gültiges Aussehen: ungültige Indizes werden 0. */
export function bereinigeAussehen(roh: unknown): Aussehen {
  const a = standardAussehen();
  if (typeof roh !== 'object' || roh === null) return a;
  const r = roh as Partial<Record<keyof Aussehen, unknown>>;
  for (const f of AUSSEHEN_FELDER) {
    const v = r[f];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < AUSSEHEN_ANZAHL[f]) a[f] = v;
  }
  return a;
}

/** Eine Auswahl um dir (±1) weiterschalten, reihum. */
export function schalteAussehen(a: Aussehen, feld: keyof Aussehen, dir: number): Aussehen {
  const n = AUSSEHEN_ANZAHL[feld];
  return { ...a, [feld]: (a[feld] + dir + n) % n };
}

/**
 * Bots tragen die Teamfarbe (so bleiben Teams erkennbar), aber je nach id andere Formen, damit sie
 * sich unterscheiden. Der erste Panzer (id 0) bleibt im Standard.
 */
export function botAussehen(id: number): Aussehen {
  return { farbe: 0, rumpf: id % RUMPF_ANZAHL, rohr: (id >> 1) % ROHR_ANZAHL, spur: 0 };
}
