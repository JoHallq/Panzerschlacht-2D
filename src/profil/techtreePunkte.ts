/**
 * Prestige-Punkte für den Tech-Tree (4.4).
 *
 * TODO (Hauptagent beim Zusammenführen): `verfuegbarePunkte` auf `prestigePunkte(profil)` aus
 * Agent A (src/profil/…) umstellen und diese Rechnung löschen. Sie folgt der Level-Kurve des
 * Dokuments: Der erste Aufstieg kostet 100 XP, alle 3 Aufstiege kommen 100 XP dazu; jeder
 * Aufstieg gibt 1 Punkt, höchstens 75.
 */
import { PUNKTE_MAX } from '../sim/techtree';
import type { Profil } from './profil';

/** Alle Punkte, die die XP bisher gebracht haben (0 bis 75). */
export function verdientePunkte(xp: number): number {
  let summe = 0;
  for (let k = 1; k <= PUNKTE_MAX; k++) {
    summe += 100 * Math.ceil(k / 3);
    if (xp < summe) return k - 1;
  }
  return PUNKTE_MAX;
}

/** Punkte, die noch zu verteilen sind. */
export function verfuegbarePunkte(p: Profil): number {
  const t = p.techtree;
  return Math.max(0, verdientePunkte(p.xp) - (t.chassis + t.ketten + t.waffe));
}
