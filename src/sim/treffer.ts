/**
 * Treffer und Explosionen (aus projectile.ts ausgelagert): Trefferfläche der Panzer, Abprallwand,
 * Bodennormale, Abstand zum Panzer und die Explosion mit Schaden und Geländewirkung.
 */
import { isqrt } from './fixed';
import type { Blast } from './projectile';
import { TANK_HALF_W, tankCol, tankFoot, type Tank } from './tank';
import type { Terrain } from './terrain';

/** So weit reicht die unsichtbare Abprallwand über das Gelände am Rand, in Pixeln. */
export const WALL_ABOVE = 140;
/** Trefferfläche des Panzers um den Fuß, in Pixeln. */
export const HITBOX_HALF_W = TANK_HALF_W - 1;
export const HITBOX_H = 15;

/** Liegt das Pixel (x, y) in der Trefferfläche des Panzers? */
export function inHitbox(t: Tank, x: number, y: number): boolean {
  const col = tankCol(t);
  const foot = tankFoot(t);
  return x >= col - HITBOX_HALF_W && x <= col + HITBOX_HALF_W && y >= foot - HITBOX_H && y < foot;
}

/** Oberkante der Abprallwand am Rand der Seite side (-1 links, 1 rechts), in Pixeln. */
export function wallTop(terrain: Terrain, side: number): number {
  return terrain.surfaceY(side < 0 ? 0 : terrain.width - 1) - WALL_ABOVE;
}

/**
 * Richtung weg vom Boden an (x, y), aus den festen Pixeln ringsum (ganzzahlig, nicht normiert).
 * Ohne erkennbare Richtung zeigt sie nach oben.
 */
export function surfaceNormal(terrain: Terrain, x: number, y: number): { nx: number; ny: number } {
  let nx = 0;
  let ny = 0;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 9) continue;
      if (terrain.isSolid(x + dx, y + dy)) {
        nx -= dx;
        ny -= dy;
      }
    }
  }
  if (nx === 0 && ny === 0) return { nx: 0, ny: -1 };
  return { nx, ny };
}

/** Kürzester Abstand vom Punkt (x, y) zur Trefferfläche des Panzers, in ganzen Pixeln. */
export function distanceToTank(t: Tank, x: number, y: number): number {
  const col = tankCol(t);
  const foot = tankFoot(t);
  const dx = Math.max(col - HITBOX_HALF_W - x, 0, x - (col + HITBOX_HALF_W));
  const dy = Math.max(foot - HITBOX_H - y, 0, y - (foot - 1));
  return isqrt(dx * dx + dy * dy);
}

/** Schaden: Erreicht die Explosion die Trefferfläche, gibt es den vollen Schaden, sonst keinen. */
export function damageAt(blast: Blast, distance: number): number {
  return distance < blast.radius ? blast.damage : 0;
}

/**
 * Explosion bei (x, y): Schaden für alle Panzer im Radius (auch den eigenen), dann Krater,
 * Hügel oder nichts, je nach Geländewirkung. Den Schaden macht hurt (World.hurt), damit es
 * nur eine Stelle gibt, an der Panzer Leben verlieren (Punkte-Modus, Statistik).
 */
export function explode(
  blast: Blast,
  x: number,
  y: number,
  terrain: Terrain,
  tanks: readonly Tank[],
  hurt: (t: Tank, damage: number) => void,
): void {
  for (const t of tanks) {
    if (t.hp <= 0) continue;
    const dmg = damageAt(blast, distanceToTank(t, x, y));
    if (dmg > 0) hurt(t, dmg);
  }
  if (blast.terrain === 'destroy') terrain.carve(x, y, blast.radius);
  else if (blast.terrain === 'build') terrain.fill(x, y, blast.radius);
}
