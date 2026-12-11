/** Kleine Helfer für die Bausteine aus Paket 3 (Graben, Untergrund, Leuchtsignal). */
import { SUB_ONE, type Projectile } from '../projectile';
import { weapon } from '../weapons';
import type { World } from '../world';
import type { Effekt } from './typ';

export { bodenY, wert } from './p4hilfe';

/**
 * Eine Explosion eines Effekts (Graben, Untergrund …) mit Waffenradius und -schaden.
 * `keep` = true: Der Effekt stammt von einem direkten Panzertreffer einer Waffe, die keine
 * Sprengwaffe ist; dann gibt es Schaden, aber keinen Krater (wie World.impact).
 */
export function sprengen(
  welt: World,
  e: Effekt,
  keep: boolean,
  x: number,
  y: number,
  radius: number,
  schaden: number,
): void {
  const t = weapon(e.weapon).terrain;
  welt.explodeAt(
    { radius, damage: schaden * e.boost, terrain: keep && t === 'destroy' ? 'none' : t },
    x,
    y,
    { shooter: e.owner, weapon: e.weapon },
  );
}

/** Soll ein Effekt nach einem Aufschlag kratern? Nein bei Panzertreffer einer Nicht-Sprengwaffe. */
export function ohneKrater(p: Projectile, tank: boolean): number {
  return tank && p.terrain === 'destroy' && !weapon(p.weapon).blastOnTank ? 1 : 0;
}

/**
 * Neues Geschoss aus einem Effekt (Bombe vom Leuchtsignal): Position in ganzen Pixeln,
 * Geschwindigkeit in 1/4096 Pixel pro Tick, windfest, Schaden und Radius nach Vorgabe,
 * Gelände und Gravitation aus der Waffe. Erbt Besitzer, Waffe und boost des Effekts.
 */
export function geschossAusEffekt(
  e: Effekt,
  x: number,
  y: number,
  vx: number,
  vy: number,
  schaden: number,
  radius: number,
): Projectile {
  const w = weapon(e.weapon);
  return {
    owner: e.owner,
    weapon: e.weapon,
    x: x * SUB_ONE,
    y: y * SUB_ONE,
    vx,
    vy,
    wait: 0,
    age: 0,
    leftOwner: true,
    gravity: w.gravity,
    windproof: true,
    bouncesLeft: 0,
    startX: x,
    radius,
    damage: schaden,
    damageFar: schaden,
    terrain: w.terrain,
    boost: e.boost,
    st: {},
    trail: [x, y],
  };
}
