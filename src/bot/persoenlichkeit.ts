/**
 * Persönlichkeiten der Bots (2.14). Jeder Bot bekommt eine, fest aus Seed der Welt und id, also
 * in jedem Match neu verteilt, aber reproduzierbar.
 * - Scharfschütze: mag Waffen mit einem Geschoss und hohe Plätze, fährt nicht auf den Gegner zu.
 * - Baumeister: mag hohe Plätze; kann er niemanden treffen, baut er mit einer Aufbau-Waffe
 *   (Beule, …) Deckung zwischen sich und den Gegner.
 * - Raufbold: mag Waffen mit vielen Geschossen und fährt auf den Gegner zu.
 */
import type { WeaponDef } from '../sim/weapons';

export type Persoenlichkeit = 'scharfschuetze' | 'baumeister' | 'raufbold';
export const PERSOENLICHKEITEN: readonly Persoenlichkeit[] = [
  'scharfschuetze',
  'baumeister',
  'raufbold',
];

export function persoenlichkeitVon(seed: number, tankId: number): Persoenlichkeit {
  const h = Math.imul((seed >>> 0) ^ Math.imul(tankId + 1, 0x9e3779b9), 0x85ebca6b) >>> 0;
  return PERSOENLICHKEITEN[(h >>> 16) % PERSOENLICHKEITEN.length]!;
}

/** Aufschlag auf einen guten Schuss in Prozent, je nach Waffe. */
export const WAFFEN_VORLIEBE = 15;

export function waffenVorliebe(p: Persoenlichkeit, w: WeaponDef): number {
  if (p === 'scharfschuetze' && w.count === 1) return WAFFEN_VORLIEBE;
  if (p === 'raufbold' && w.count > 1) return WAFFEN_VORLIEBE;
  return 0;
}

/** Wert eines Platzes je Pixel Höhengewinn und je Pixel, die er näher am Ziel ist (×1000 wie Schaden). */
export function platzVorliebe(p: Persoenlichkeit): { hoehe: number; naehe: number } {
  if (p === 'raufbold') return { hoehe: 0, naehe: 60 };
  return { hoehe: 150, naehe: 0 };
}
