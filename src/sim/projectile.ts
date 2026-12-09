/**
 * Geschosse: Flug mit Schwerkraft und Wind, Abprallwand links und rechts, Aufschlag auf Gelände
 * oder Panzer, Explosion mit Krater und Schaden nach Abstand.
 *
 * Geschosse rechnen feiner als der Rest von sim/: Position und Geschwindigkeit in 1/4096 Pixel
 * (SUB_ONE), damit auch schwacher Wind ganzzahlig wirkt. Nach außen gehen nur ganze Pixel.
 */
import { FP_ONE, clamp, isqrt, mulCos, mulSin, toFp } from './fixed';
import type { Hasher } from './hash';
import { TANK_HALF_W, tankCol, tankFoot, type Tank } from './tank';
import type { Terrain } from './terrain';

export const SUB_ONE = 4096;
/** Schwerkraft in 1/4096 Pixel pro Tick² (etwa 0,1 px). */
export const GRAVITY = 405;
/** Geschwindigkeit pro Kraftpunkt in 1/4096 Pixel pro Tick. Kraft 100 = etwa 12,6 px pro Tick. */
export const SPEED_PER_POWER = 516;
/** Windbeschleunigung pro Windstufe in 1/4096 Pixel pro Tick². */
export const WIND_ACCEL = 2;
/** Höchste Windstärke (Betrag). Später im Game Creator einstellbar. */
export const WIND_MAX = 20;
/** So weit reicht die unsichtbare Abprallwand über das Gelände am Rand, in Pixeln. */
export const WALL_ABOVE = 140;
/** Nach so vielen Ticks verschwindet ein Geschoss spätestens (20 s). */
export const MAX_FLIGHT = 1200;
/** Die Spur bekommt alle so viele Ticks einen Punkt. */
const TRAIL_EVERY = 2;

/** Abstand vom Fuß zum Drehpunkt des Rohrs (12,6 px) und Rohrlänge, Festkomma. Passt zu render/tank.ts. */
export const TURRET_HEIGHT = 3226;
export const BARREL_LENGTH = toFp(15);
/** Trefferfläche des Panzers um den Fuß, in Pixeln. */
export const HITBOX_HALF_W = TANK_HALF_W - 1;
export const HITBOX_H = 15;

/** Was ein Schuss beim Aufschlag macht. Ab Schritt 1.8 kommt das aus den Waffendaten. */
export interface ShotSpec {
  /** Radius von Explosion und Krater in Pixeln. */
  radius: number;
  /** Schaden bei Volltreffer. */
  damage: number;
}

/** Vorläufiger Standardschuss für Schritt 1.6. */
export const DEFAULT_SHOT: ShotSpec = { radius: 30, damage: 35 };

export interface Projectile {
  owner: number;
  /** Position und Geschwindigkeit in 1/4096 Pixel. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** Hat das Geschoss den eigenen Panzer schon verlassen? Vorher trifft es ihn nicht. */
  leftOwner: boolean;
  spec: ShotSpec;
  /** Flugbahn in ganzen Pixeln: x0, y0, x1, y1, … */
  trail: number[];
}

export interface Explosion {
  x: number;
  y: number;
  r: number;
  tick: number;
}

/** Ergebnis eines Flug-Ticks: weiterfliegen, verschwinden oder an (x, y) explodieren. */
export type FlightResult =
  { kind: 'fly' } | { kind: 'gone' } | { kind: 'hit'; x: number; y: number };

/** Mündung des Rohrs in Festkomma, aus Fuß, Neigung und Zielwinkel. */
export function muzzle(t: Tank): { x: number; y: number } {
  // Drehpunkt liegt TURRET_HEIGHT über dem Fuß, mit dem Rumpf geneigt
  const px = t.x - mulSin(TURRET_HEIGHT, t.tilt);
  const py = t.y - mulCos(TURRET_HEIGHT, t.tilt);
  return { x: px + mulCos(BARREL_LENGTH, t.angle), y: py - mulSin(BARREL_LENGTH, t.angle) };
}

/** Neues Geschoss aus der Mündung, mit Winkel und Kraft des Panzers. */
export function fire(t: Tank, spec: ShotSpec = DEFAULT_SHOT): Projectile {
  const m = muzzle(t);
  const speed = clamp(t.power, 0, 100) * SPEED_PER_POWER;
  const k = SUB_ONE / FP_ONE;
  const p: Projectile = {
    owner: t.id,
    x: m.x * k,
    y: m.y * k,
    vx: mulCos(speed, t.angle),
    vy: -mulSin(speed, t.angle),
    age: 0,
    leftOwner: false,
    spec,
    trail: [],
  };
  p.trail.push(subToPx(p.x), subToPx(p.y));
  return p;
}

function subToPx(v: number): number {
  return Math.floor(v / SUB_ONE);
}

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
 * Ein Tick Flug. Bewegt das Geschoss in Schritten von höchstens einem Pixel, damit es weder
 * dünnes Gelände noch Panzer überspringt.
 */
export function stepProjectile(
  p: Projectile,
  terrain: Terrain,
  tanks: readonly Tank[],
  wind: number,
): FlightResult {
  p.vy += GRAVITY;
  p.vx += wind * WIND_ACCEL;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) / SUB_ONE));
  for (let i = 0; i < steps; i++) {
    // gleichmäßig aufteilen, ohne Rest zu verlieren
    const dx = Math.floor((p.vx * (i + 1)) / steps) - Math.floor((p.vx * i) / steps);
    const dy = Math.floor((p.vy * (i + 1)) / steps) - Math.floor((p.vy * i) / steps);
    p.x += dx;
    p.y += dy;
    let x = subToPx(p.x);
    const y = subToPx(p.y);

    // Abprallwand: links und rechts, aber nur bis WALL_ABOVE über dem Gelände am Rand
    if (x < 0 || x >= terrain.width) {
      const side = x < 0 ? -1 : 1;
      if (y >= wallTop(terrain, side)) {
        if (p.x - dx >= 0 && p.x - dx < terrain.width * SUB_ONE) {
          // eben erst hinausgeflogen: gespiegelt zurück
          const edge = side < 0 ? 0 : terrain.width * SUB_ONE - 1;
          p.x = 2 * edge - p.x;
          p.vx = -p.vx;
          x = subToPx(p.x);
        } else {
          // draußen über die Wand geflogen und dahinter heruntergefallen
          return { kind: 'gone' };
        }
      }
    }

    if (terrain.isSolid(x, y)) return { kind: 'hit', x, y };
    for (const t of tanks) {
      if (t.hp <= 0 || (t.id === p.owner && !p.leftOwner)) continue;
      if (inHitbox(t, x, y)) return { kind: 'hit', x, y };
    }
    const own = tanks.find((t) => t.id === p.owner);
    if (!p.leftOwner && (!own || !inHitbox(own, x, y))) p.leftOwner = true;
  }
  p.age++;
  if (p.age % TRAIL_EVERY === 0) p.trail.push(subToPx(p.x), subToPx(p.y));
  if (p.age >= MAX_FLIGHT) return { kind: 'gone' };
  return { kind: 'fly' };
}

/** Kürzester Abstand vom Punkt (x, y) zur Trefferfläche des Panzers, in ganzen Pixeln. */
export function distanceToTank(t: Tank, x: number, y: number): number {
  const col = tankCol(t);
  const foot = tankFoot(t);
  const dx = Math.max(col - HITBOX_HALF_W - x, 0, x - (col + HITBOX_HALF_W));
  const dy = Math.max(foot - HITBOX_H - y, 0, y - (foot - 1));
  return isqrt(dx * dx + dy * dy);
}

/** Schaden nach Abstand: voll bei Treffer, linear bis 0 am Rand des Radius. */
export function damageAt(spec: ShotSpec, distance: number): number {
  if (distance >= spec.radius) return 0;
  return Math.floor((spec.damage * (spec.radius - distance) + spec.radius - 1) / spec.radius);
}

/** Explosion bei (x, y): Krater sprengen und allen Panzern im Radius Schaden machen (auch dem eigenen). */
export function explode(
  spec: ShotSpec,
  x: number,
  y: number,
  terrain: Terrain,
  tanks: readonly Tank[],
): void {
  for (const t of tanks) {
    if (t.hp <= 0) continue;
    const dmg = damageAt(spec, distanceToTank(t, x, y));
    if (dmg > 0) t.hp = Math.max(0, t.hp - dmg);
  }
  terrain.carve(x, y, spec.radius);
}

export function addProjectileToHash(p: Projectile, h: Hasher): void {
  h.int(p.owner).int(p.x).int(p.y).int(p.vx).int(p.vy).int(p.age).bool(p.leftOwner);
  h.int(p.spec.radius).int(p.spec.damage);
}
