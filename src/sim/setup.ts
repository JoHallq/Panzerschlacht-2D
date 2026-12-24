/**
 * Startaufstellung: bis 8 Panzer, gleichmäßig über die Breite verteilt (2.1).
 * Teams stehen gemischt (A, B, A, B, …) oder in Blöcken (A, A, B, B).
 * Wer innerhalb eines Teams wo steht und welches Team links anfängt, entscheidet der Zufall
 * aus dem Seed: gleicher Seed, gleiche Aufstellung.
 */
import { Rng } from './rng';
import { WORLD_W } from './terrain';
import type { TankSetup } from './world';

export const MAX_TANKS = 8;
/** Abstand der äußeren Panzer zum Rand, als Anteil der Breite in Prozent. */
const MARGIN_PERCENT = 8;

export type Anordnung = 'gemischt' | 'bloecke';

/** Startspalten für n Panzer: gleichmäßig von 8 % bis 92 % der Breite, einer steht in der Mitte. */
export function startColumns(n: number, width = WORLD_W): number[] {
  const margin = Math.round((width * MARGIN_PERCENT) / 100);
  if (n <= 1) return [Math.round(width / 2)];
  const span = width - 2 * margin;
  return Array.from({ length: n }, (_, i) => margin + Math.round((span * i) / (n - 1)));
}

/**
 * Aufstellung für Panzer mit den Teams teams[id] (id = Index). Liefert die Setups in id-Reihenfolge.
 */
export function aufstellung(
  teams: readonly number[],
  anordnung: Anordnung,
  seed: number,
  width = WORLD_W,
): TankSetup[] {
  if (teams.length < 1 || teams.length > MAX_TANKS) {
    throw new RangeError(`Aufstellung: 1 bis ${MAX_TANKS} Panzer`);
  }
  // NaN ist nie gleich sich selbst: Die Panzer landeten in keiner Gruppe, die Schleife unten liefe endlos
  if (!teams.every((t) => Number.isInteger(t))) {
    throw new RangeError('Aufstellung: Teams müssen ganze Zahlen sein');
  }
  const rng = new Rng((seed ^ 0x2c1b3c6d) >>> 0);
  // Panzer je Team, in zufälliger Reihenfolge; die Teams selbst auch
  const teamIds = [...new Set(teams)].sort((a, b) => a - b);
  const gruppen = rng.shuffle(
    teamIds.map((team) =>
      rng.shuffle(teams.map((t, id) => (t === team ? id : -1)).filter((id) => id >= 0)),
    ),
  );
  const reihe: number[] = [];
  if (anordnung === 'bloecke') {
    for (const g of gruppen) reihe.push(...g);
  } else {
    // reihum aus jedem Team einen, solange noch welche da sind
    for (let k = 0; reihe.length < teams.length; k++) {
      for (const g of gruppen) if (k < g.length) reihe.push(g[k]!);
    }
  }
  const cols = startColumns(teams.length, width);
  const setups: TankSetup[] = teams.map((team) => ({ team, col: 0 }));
  reihe.forEach((id, platz) => (setups[id]!.col = cols[platz]!));
  return setups;
}
