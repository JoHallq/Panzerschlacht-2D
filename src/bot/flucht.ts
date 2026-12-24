/**
 * Flucht vor der Lava (sim/lava.ts): Steht der Bot darin oder stünde er nach dem nächsten Anstieg
 * darin, probiert er auf einer Kopie des Panzers beide Richtungen aus und fährt zur nächsten
 * trockenen Stelle. Reicht der Treibstoff nicht bis dorthin, zum höchsten erreichbaren Punkt.
 */
import { inLava, lavaHoehe } from '../sim/lava';
import { applyGravity, drive, tankCol, tankFoot, type Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import type { World } from '../sim/world';

/** So viele Ticks fährt er auf der Kopie höchstens (Treibstoff reicht für weniger). */
const FAHRT_MAX = 600;

/** Spiegelhöhe, vor der er sich in Sicherheit bringt: die jetzige oder die der nächsten Runde. */
export function gefahrHoehe(match: Match): number {
  const lava = match.world.lava;
  return Math.max(lava.hoehe, lavaHoehe(lava.ab, match.round + 1));
}

/**
 * Wohin er vor einem Spiegel der Höhe hoehe fahren soll; null, wenn er trocken steht oder es
 * nirgends besser ist als hier.
 */
export function fluchtSpalte(world: World, tank: Tank, hoehe: number): number | null {
  if (!inLava(world, tank, hoehe)) return null;
  let trocken: { spalte: number; weg: number } | null = null;
  let hoch = { spalte: tankCol(tank), foot: tankFoot(tank) };
  for (const dir of [-1, 1]) {
    const t: Tank = { ...tank };
    for (let i = 0; i < FAHRT_MAX; i++) {
      const vorher = t.x;
      const fiel = applyGravity(t, world.terrain);
      if (!fiel && !drive(t, world.terrain, dir) && t.x === vorher) break;
      if (t.vy !== 0) continue;
      const weg = Math.abs(tankCol(t) - tankCol(tank));
      if (!inLava(world, t, hoehe)) {
        if (!trocken || weg < trocken.weg) trocken = { spalte: tankCol(t), weg };
        break;
      }
      if (tankFoot(t) < hoch.foot) hoch = { spalte: tankCol(t), foot: tankFoot(t) };
    }
  }
  if (trocken) return trocken.spalte;
  return hoch.spalte === tankCol(tank) ? null : hoch.spalte;
}
