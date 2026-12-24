/** Gemeinsame Hilfen für die Tests von Paket 4 (Waffen, Sonderfälle). */
import { expect } from 'vitest';
import { Rng } from '../src/sim/rng';
import { createTank } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

export const B = 1600;
export const H = 900;
export const BODEN = 700;

export function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

/** Welt auf ebenem Boden; jeder Panzer { col, team }. Rüstung null, damit der Verlust genau stimmt. */
export function welt(panzer: { col: number; team: number }[], terrain = eben()): World {
  const w = new World(
    1,
    terrain,
    panzer.map((p, i) => createTank(i, p.team, p.col, terrain)),
    new Rng(5),
  );
  w.wind = 0;
  for (const t of w.tanks) t.armor = 0;
  return w;
}

export interface Lauf {
  /** Alle Explosionen, die es gab (Ort und Radius). */
  explosionen: { x: number; y: number; r: number }[];
  /** Ticks, in denen Panzer 1 Leben verloren hat. */
  trefferTicks: number[];
  /** Leben, die Panzer 1 verloren hat. */
  verlust: number;
  /** Anzahl Ticks bis zur Ruhe. */
  ticks: number;
}

/**
 * Feuert die Waffe `name` mit Panzer 0 und lässt das Geschoss (falls sie eines hat) senkrecht auf (x, BODEN - 30)
 * fallen, dann läuft die Welt bis zur Ruhe. Beobachtet Panzer 1.
 */
export function schuss(w: World, name: string, x: number): Lauf {
  const wd = waffeNamens(name);
  w.step([{ tankId: 0, move: 0, angle: 600, power: 55, weaponId: wd.id, confirm: true }]);
  const p = w.projectiles[0];
  if (p) {
    p.x = x * 4096;
    p.y = (BODEN - 30) * 4096;
    p.vx = 0;
    p.vy = 0;
    p.leftOwner = true;
  }
  const gesehen = new Set(w.explosions);
  const start = w.tick;
  const ziel = w.tanks[1]!;
  const lauf: Lauf = { explosionen: [], trefferTicks: [], verlust: 0, ticks: 0 };
  let hp = ziel.hp;
  for (let i = 0; i < 6000 && !w.isQuiet(); i++) {
    w.step();
    for (const e of w.explosions) gesehen.add(e);
    if (ziel.hp < hp) lauf.trefferTicks.push(w.tick);
    lauf.verlust += hp - ziel.hp;
    hp = ziel.hp;
  }
  expect(w.isQuiet()).toBe(true);
  lauf.explosionen = [...gesehen].map((e) => ({ x: e.x, y: e.y, r: e.r }));
  lauf.ticks = w.tick - start;
  return lauf;
}

/** Wie rau ist das Gelände? Summe der Höhenunterschiede benachbarter Spalten im Bereich. */
export function rauheit(t: Terrain, x0: number, x1: number): number {
  let s = 0;
  for (let x = x0; x < x1; x++) s += Math.abs(t.surfaceY(x + 1) - t.surfaceY(x));
  return s;
}
