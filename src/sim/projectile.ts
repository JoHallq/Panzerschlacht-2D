/**
 * Geschosse: Flug mit Schwerkraft und Wind, Abprallwand links und rechts, Aufschlag auf Gelände
 * oder Panzer, Explosion mit voller Wirkung für jeden Panzer im Radius.
 * Was ein Geschoss kann, kommt aus den Waffendaten (weapons/index.ts): Anzahl und Streuung,
 * Salve, ohne Schwerkraft, windfest, Abpraller, Geländewirkung, Schaden nach Flugweite.
 * Alles Weitere steuern Verhaltensbausteine (sim/bausteine/) über ihre Haken abschuss, flug, boden.
 *
 * Geschosse rechnen feiner als der Rest von sim/: Position und Geschwindigkeit in 1/4096 Pixel
 * (SUB_ONE), damit auch schwacher Wind ganzzahlig wirkt. Nach außen gehen nur ganze Pixel.
 */
import { bausteineVon } from './bausteine';
import { objekteSchritt, type Objekte } from './objekte';
import { FP_ONE, clamp, isqrt, mulCos, mulSin, toFp } from './fixed';
import type { Hasher } from './hash';
import { schildPrallAb } from './schild';
import { TANK_HALF_W, tankCol, tankFoot, type Tank } from './tank';
import type { Terrain } from './terrain';
import type { BodenErgebnis } from './bausteine';
import { FAR_DISTANCE, weapon, type TerrainEffect, type WeaponDef } from './weapons';

export const SUB_ONE = 4096;
/** Schwerkraft in 1/4096 Pixel pro Tick² (etwa 0,05 px). Halbiert für doppelte Flugweite (Wunsch des Nutzers). */
export const GRAVITY = 203;
/** Geschwindigkeit pro Kraftpunkt in 1/4096 Pixel pro Tick. Kraft 100 = etwa 12,6 px pro Tick. */
export const SPEED_PER_POWER = 516;
/** Windbeschleunigung pro Windstufe in 1/4096 Pixel pro Tick². Mit der Schwerkraft halbiert. */
export const WIND_ACCEL = 1;
/** Höchste Windstärke (Betrag). Später im Game Creator einstellbar. */
export const WIND_MAX = 20;
/** So weit reicht die unsichtbare Abprallwand über das Gelände am Rand, in Pixeln. */
export const WALL_ABOVE = 140;
/** Nach so vielen Ticks verschwindet ein Geschoss spätestens (20 s). */
export const MAX_FLIGHT = 1200;
/** Beim Abprallen bleibt so viel Tempo übrig (Zähler/Nenner). */
const BOUNCE_KEEP_NUM = 3;
const BOUNCE_KEEP_DEN = 5;
/** Die Spur bekommt alle so viele Ticks einen Punkt. */
const TRAIL_EVERY = 2;

/** Abstand vom Fuß zum Drehpunkt des Rohrs (12,6 px) und Rohrlänge, Festkomma. Passt zu render/tank.ts. */
export const TURRET_HEIGHT = 3226;
export const BARREL_LENGTH = toFp(15);
/** Trefferfläche des Panzers um den Fuß, in Pixeln. */
export const HITBOX_HALF_W = TANK_HALF_W - 1;
export const HITBOX_H = 15;

/** Wirkung einer Explosion: Radius, Schaden für jeden Panzer im Radius, Geländewirkung. */
export interface Blast {
  radius: number;
  damage: number;
  terrain: TerrainEffect;
}

export interface Projectile {
  owner: number;
  weapon: number;
  /** Position und Geschwindigkeit in 1/4096 Pixel. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Ticks bis zum Abschuss (Salve); solange ruht das Geschoss in der Mündung. */
  wait: number;
  age: number;
  /** Hat das Geschoss den eigenen Panzer schon verlassen? Vorher trifft es ihn nicht. */
  leftOwner: boolean;
  gravity: boolean;
  windproof: boolean;
  bouncesLeft: number;
  /** Abschusspunkt waagerecht in Pixeln, für Schaden nach Flugweite. */
  startX: number;
  radius: number;
  damage: number;
  damageFar: number;
  terrain: TerrainEffect;
  /**
   * Verstärkung aus einem x2- oder x3-Feld (2.10): Faktor für den Schaden, 1 = keine.
   * Teile, die aus dem Geschoss entstehen, erben ihn.
   */
  boost: number;
  /** Zustand der Verhaltensbausteine, nur ganze Zahlen (siehe bausteine/typ.ts). */
  st: Record<string, number>;
  /** Flugbahn in ganzen Pixeln: x0, y0, x1, y1, … */
  trail: number[];
}

export interface Explosion {
  x: number;
  y: number;
  r: number;
  tick: number;
}

/**
 * Ergebnis eines Flug-Ticks: weiterfliegen, verschwinden oder an (x, y) explodieren.
 * wall: Das Geschoss ist in diesem Tick an der Randwand der Seite side (-1 links, 1 rechts)
 * in Höhe y abgeprallt (für das Aufleuchten der Wand).
 * tank: Der Aufschlag ist ein direkter Treffer an einem Panzer, nicht am Boden.
 */
export type FlightResult =
  | { kind: 'fly'; wall?: { side: number; y: number } }
  | { kind: 'gone' }
  | { kind: 'hit'; x: number; y: number; tank: boolean };

/** Mündung des Rohrs in Festkomma, aus Fuß, Neigung und Zielwinkel. */
export function muzzle(t: Tank): { x: number; y: number } {
  // Drehpunkt liegt TURRET_HEIGHT über dem Fuß, mit dem Rumpf geneigt
  const px = t.x - mulSin(TURRET_HEIGHT, t.tilt);
  const py = t.y - mulCos(TURRET_HEIGHT, t.tilt);
  return { x: px + mulCos(BARREL_LENGTH, t.angle), y: py - mulSin(BARREL_LENGTH, t.angle) };
}

/** Alle Geschosse eines Schusses mit der Waffe w, aus Winkel und Kraft des Panzers. */
export function fire(t: Tank, w: WeaponDef): Projectile[] {
  const m = muzzle(t);
  const speed = w.speed > 0 ? w.speed : clamp(t.power, 0, 100) * SPEED_PER_POWER;
  const k = SUB_ONE / FP_ONE;
  const out: Projectile[] = [];
  for (let i = 0; i < w.count; i++) {
    // Fächer symmetrisch um den Zielwinkel
    const angle = t.angle + ((2 * i - (w.count - 1)) * w.spread) / 2;
    const p: Projectile = {
      owner: t.id,
      weapon: w.id,
      x: m.x * k,
      y: m.y * k,
      vx: mulCos(speed, Math.trunc(angle)),
      vy: -mulSin(speed, Math.trunc(angle)),
      wait: i * w.interval,
      age: 0,
      leftOwner: false,
      gravity: w.gravity,
      windproof: w.windproof,
      bouncesLeft: w.bounces,
      startX: Math.floor(m.x / FP_ONE),
      radius: w.radius,
      damage: w.damage,
      damageFar: w.damageFar ?? w.damage,
      terrain: w.terrain,
      boost: 1,
      st: {},
      trail: [],
    };
    for (const [b, ref] of bausteineVon(w.bausteine)) b.abschuss?.(p, ref, i, w);
    p.trail.push(subToPx(p.x), subToPx(p.y));
    out.push(p);
  }
  return out;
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

/** Spiegelt die Geschwindigkeit an der Bodennormale und bremst sie. */
function bounce(p: Projectile, nx: number, ny: number): void {
  const n2 = nx * nx + ny * ny;
  const dot = p.vx * nx + p.vy * ny;
  if (dot < 0) {
    p.vx -= Math.trunc((2 * dot * nx) / n2);
    p.vy -= Math.trunc((2 * dot * ny) / n2);
  } else {
    // streift nur: einfach nach oben abprallen
    p.vy = -Math.abs(p.vy);
  }
  p.vx = Math.trunc((p.vx * BOUNCE_KEEP_NUM) / BOUNCE_KEEP_DEN);
  p.vy = Math.trunc((p.vy * BOUNCE_KEEP_NUM) / BOUNCE_KEEP_DEN);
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
  objekte?: Objekte,
): FlightResult {
  if (p.wait > 0) {
    p.wait--;
    return { kind: 'fly' };
  }
  const haken = bausteineVon(weapon(p.weapon).bausteine);
  const umg = { terrain, tanks, wind };
  for (const [b, ref] of haken) {
    const r = b.flug?.(p, ref, umg);
    if (r) return r;
  }
  if (p.gravity) p.vy += GRAVITY;
  if (!p.windproof) p.vx += wind * WIND_ACCEL;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) / SUB_ONE));
  const vx = p.vx;
  const vy = p.vy;
  let wall: { side: number; y: number } | undefined;
  for (let i = 0; i < steps; i++) {
    // gleichmäßig aufteilen, ohne Rest zu verlieren
    const dx = Math.floor((vx * (i + 1)) / steps) - Math.floor((vx * i) / steps);
    const dy = Math.floor((vy * (i + 1)) / steps) - Math.floor((vy * i) / steps);
    p.x += dx;
    p.y += dy;
    if (objekte && objekteSchritt(p, objekte, dx, dy) === 'prall') {
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    const x = subToPx(p.x);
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
          wall = { side, y };
          break;
        }
        // draußen über die Wand geflogen und dahinter heruntergefallen
        return { kind: 'gone' };
      }
    }
    // ohne Schwerkraft kommt nichts zurück, was das Feld verlassen hat
    if (!p.gravity && (x < -64 || x >= terrain.width + 64 || y < -64)) return { kind: 'gone' };

    let abgeprallt = false;
    for (const t of tanks) {
      if (t.hp <= 0 || (t.id === p.owner && !p.leftOwner)) continue;
      if (!inHitbox(t, x, y)) continue;
      if (!t.schild) return { kind: 'hit', x, y, tank: true };
      abgeprallt = schildPrallAb(p, t, x, y, dx, dy) || abgeprallt; // Item Schild (2.11)
    }
    if (abgeprallt) {
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    if (terrain.isSolid(x, y)) {
      let boden: BodenErgebnis;
      for (const [b, ref] of haken) {
        boden = b.boden?.(p, ref, umg, x, y);
        if (boden) break;
      }
      if (boden === 'aufschlag') return { kind: 'hit', x, y, tank: false };
      if (boden === 'halt') {
        // der Baustein hat das Tempo neu gesetzt: zurück auf den letzten freien Punkt
        p.x -= dx;
        p.y -= dy;
        p.trail.push(subToPx(p.x), subToPx(p.y));
        break;
      }
      if (boden === 'durch') continue;
      if (p.bouncesLeft <= 0) return { kind: 'hit', x, y, tank: false };
      // harmlos abprallen: zurück auf den letzten freien Punkt, Tempo spiegeln
      p.bouncesLeft--;
      p.x -= dx;
      p.y -= dy;
      const n = surfaceNormal(terrain, x, y);
      bounce(p, n.nx, n.ny);
      p.trail.push(subToPx(p.x), subToPx(p.y));
      break;
    }
    const own = tanks.find((t) => t.id === p.owner);
    if (!p.leftOwner && (!own || !inHitbox(own, x, y))) p.leftOwner = true;
  }
  p.age++;
  if (p.age % TRAIL_EVERY === 0) p.trail.push(subToPx(p.x), subToPx(p.y));
  if (p.age >= MAX_FLIGHT) return { kind: 'gone' };
  return wall ? { kind: 'fly', wall } : { kind: 'fly' };
}

/** Schaden des Geschosses beim Aufschlag an Spalte x: mit damageFar steigt er mit der Flugweite. */
export function impactDamage(p: Projectile, x: number): number {
  if (p.damageFar === p.damage) return p.damage;
  const d = Math.min(Math.abs(x - p.startX), FAR_DISTANCE);
  return p.damage + Math.floor(((p.damageFar - p.damage) * d) / FAR_DISTANCE);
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

export function addProjectileToHash(p: Projectile, h: Hasher): void {
  h.int(p.owner).int(p.weapon).int(p.x).int(p.y).int(p.vx).int(p.vy).int(p.wait).int(p.age);
  h.bool(p.leftOwner).bool(p.gravity).bool(p.windproof).int(p.bouncesLeft).int(p.startX);
  h.int(p.radius).int(p.damage).int(p.damageFar).string(p.terrain).int(p.boost);
  addStateToHash(p.st, h);
}

/** Bausteinzustand in die Prüfsumme, Schlüssel sortiert (unabhängig von der Einfügereihenfolge). */
export function addStateToHash(st: Record<string, number>, h: Hasher): void {
  const keys = Object.keys(st).sort();
  h.int(keys.length);
  for (const k of keys) h.string(k).int(st[k]!);
}
