/**
 * Trickshot-Bonus (4.7): je Art ein Aufschlag auf die XP des Treffers, mehrere Arten addieren sich.
 * Rechnet nur aus Zahlen; die Erkennung steht in sim/trickshot.ts.
 */
import type { TrickArt } from '../sim/trickshot';

/** Bonus in Prozent der Treffer-XP je Art. Die Kombi (Feld plus Portal) zählt doppelt. */
export const TRICK_PROZENT: Record<TrickArt, number> = {
  abpraller: 50,
  feld: 50,
  portal: 50,
  kombi: 100,
  weit: 50,
  luft: 50,
};

/** Bonus-XP eines Treffers mit Schaden loss, vor dem XP-Multiplikator. */
export function trickBonus(arten: readonly TrickArt[], loss: number): number {
  const prozent = arten.reduce((n, a) => n + TRICK_PROZENT[a], 0);
  return Math.floor((loss * prozent) / 100);
}
